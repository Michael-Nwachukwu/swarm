/**
 * Watcher Agent - Simplified MVP Version
 * Monitors lending positions with mock data for hackathon demo
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  LendingPosition,
  Chain,
  Protocol,
  UserConfig,
  RiskScore,
  RISK_THRESHOLDS,
} from '../shared/types';
import {
  calculateHealthFactor,
} from '../shared/utils';
import { TheGraphClient } from './thegraph-client';

interface WatcherEnv {
  WATCHER: DurableObjectNamespace;
  SWARM_KV: KVNamespace;
  GRAPH_API_KEY?: string;
}

interface MonitoringState {
  swarmId: string;
  walletAddress: string;
  positions: LendingPosition[];
  lastUpdate: number;
  isMonitoring: boolean;
  updateInterval: number;
}

/**
 * Watcher Durable Object
 * One instance per swarm, monitors all positions for a user
 */
export class WatcherAgent extends DurableObject<WatcherEnv> {
  private state: MonitoringState;
  private monitoringTimer: number | null = null;

  constructor(ctx: DurableObjectState, env: WatcherEnv) {
    super(ctx, env);
    this.state = {
      swarmId: '',
      walletAddress: '',
      positions: [],
      lastUpdate: 0,
      isMonitoring: false,
      updateInterval: 30000, // 30 seconds
    };
  }

  /**
   * Initialize watcher with user config
   */
  async initialize(config: UserConfig): Promise<void> {
    this.state = {
      swarmId: config.swarmId,
      walletAddress: config.walletAddress,
      positions: [],
      lastUpdate: Date.now(),
      isMonitoring: true,
      updateInterval: config.preferences.riskTolerance === 'conservative' ? 15000 : 30000,
    };

    await this.ctx.storage.put('state', this.state);
    await this.startMonitoring();

    // Set up Cloudflare Alarm for autonomous operation
    // This ensures Watcher runs even when app is closed
    const nextAlarm = Date.now() + this.state.updateInterval;
    await this.ctx.storage.setAlarm(nextAlarm);

    console.log(`[Watcher] Initialized for swarm ${config.swarmId}`);
    console.log(`[Watcher] Alarm set for: ${new Date(nextAlarm).toISOString()}`);
  }

  /**
   * Start monitoring positions
   */
  private async startMonitoring(): Promise<void> {
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
    }

    // Initial scan
    await this.scanPositions();

    // Periodic scanning
    this.monitoringTimer = setInterval(async () => {
      await this.scanPositions();
    }, this.state.updateInterval) as unknown as number;

    console.log(`[Watcher] Monitoring started with ${this.state.updateInterval}ms interval`);
  }

  /**
   * Stop monitoring
   */
  async stopMonitoring(): Promise<void> {
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
      this.monitoringTimer = null;
    }
    this.state.isMonitoring = false;
    await this.ctx.storage.put('state', this.state);
    console.log(`[Watcher] Stopped monitoring`);
  }

  /**
   * Scan positions - Fetch REAL positions from TheGraph
   */
  private async scanPositions(): Promise<void> {
    console.log(`[Watcher] Scanning positions for ${this.state.walletAddress}...`);

    try {
      // Use TheGraph to fetch real positions
      const graphClient = new TheGraphClient(this.env);
      const realPositions = await graphClient.fetchUserPositions(this.state.walletAddress);

      if (realPositions.length === 0) {
        console.log(`[Watcher] No active positions found for ${this.state.walletAddress}`);

        // FALLBACK: Use mock data for demo if no real positions exist
        const mockPositions: LendingPosition[] = [
          {
            id: `aave-arbitrum-${this.state.walletAddress}`,
            userAddress: this.state.walletAddress,
            protocol: 'aave-v3',
            chain: 'arbitrum',
            collateral: {
              symbol: 'ETH',
              address: '0x0000000000000000000000000000000000000000',
              amount: '250000000000000000000', // 250 ETH in wei
              amountUsd: 500000,
              price: 2000,
            },
            debt: {
              symbol: 'USDC',
              address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
              amount: '300000000000',
              amountUsd: 300000,
              price: 1,
            },
            healthFactor: 1.67,
            liquidationPrice: 1440,
            timestamp: Date.now(),
          },
          {
            id: `compound-base-${this.state.walletAddress}`,
            userAddress: this.state.walletAddress,
            protocol: 'compound-v3',
            chain: 'base',
            collateral: {
              symbol: 'WETH',
              address: '0x4200000000000000000000000000000000000006',
              amount: '50000000000000000000',
              amountUsd: 100000,
              price: 2000,
            },
            debt: {
              symbol: 'USDC',
              address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
              amount: '60000000000',
              amountUsd: 60000,
              price: 1,
            },
            healthFactor: 1.33,
            liquidationPrice: 1600,
            timestamp: Date.now(),
          },
        ];

        this.state.positions = mockPositions;
        await this.checkRisksAndAlert(mockPositions);
        console.log(`[Watcher] Using mock data: ${mockPositions.length} positions`);
      } else {
        // Use real positions from TheGraph
        this.state.positions = realPositions;
        await this.checkRisksAndAlert(realPositions);
        console.log(`[Watcher] Real positions fetched: ${realPositions.length} found`);
      }

      // Store state
      this.state.lastUpdate = Date.now();
      await this.ctx.storage.put('state', this.state);

      console.log(`[Watcher] Scan complete: ${this.state.positions.length} positions monitored`);
    } catch (error) {
      console.error(`[Watcher] Error scanning positions:`, error);
    }
  }

  /**
   * Check positions for risks and send alerts
   */
  private async checkRisksAndAlert(positions: LendingPosition[]): Promise<void> {
    for (const position of positions) {
      // Determine risk level based on health factor
      let riskLevel: 'safe' | 'moderate' | 'high' | 'critical' = 'safe';
      let action: string = 'monitor';

      if (position.healthFactor < 1.1) {
        riskLevel = 'critical';
        action = 'hedge-80'; // Hedge 80% of position
      } else if (position.healthFactor < 1.3) {
        riskLevel = 'high';
        action = 'hedge-50'; // Hedge 50% of position
      } else if (position.healthFactor < 1.5) {
        riskLevel = 'moderate';
        action = 'prepare-hedge';
      }

      if (riskLevel !== 'safe') {
        console.log(
          `[Watcher] ALERT: ${position.protocol} on ${position.chain} - ` +
          `Health Factor: ${position.healthFactor.toFixed(2)}, ` +
          `Risk: ${riskLevel}, Action: ${action}`
        );

        // Send alert to Master Sentinel via KV
        await this.sendAlert(position, riskLevel, action);
      }
    }
  }

  /**
   * Send alert to Master Sentinel
   */
  private async sendAlert(position: LendingPosition, riskLevel: string, action: string): Promise<void> {
    const alertKey = `alert:${this.state.swarmId}:${position.id}:${Date.now()}`;
    const alert = {
      swarmId: this.state.swarmId,
      positionId: position.id,
      protocol: position.protocol,
      chain: position.chain,
      healthFactor: position.healthFactor,
      riskLevel,
      action,
      timestamp: Date.now(),
      processed: false,
    };

    await this.env.SWARM_KV.put(alertKey, JSON.stringify(alert), {
      expirationTtl: 3600, // 1 hour
    });

    console.log(`[Watcher] Alert sent: ${alertKey}`);
  }

  /**
   * Get monitoring status
   */
  async getStatus(): Promise<MonitoringState> {
    // Load from storage if not in memory
    if (!this.state.swarmId) {
      const stored = await this.ctx.storage.get<MonitoringState>('state');
      if (stored) {
        this.state = stored;
      }
    }
    return this.state;
  }

  /**
   * Cloudflare Alarm Handler - Runs autonomously even when app is closed
   * This is called by Cloudflare at scheduled intervals
   */
  async alarm(): Promise<void> {
    console.log(`[Watcher] Alarm triggered at ${new Date().toISOString()}`);

    // Load state from storage
    const stored = await this.ctx.storage.get<MonitoringState>('state');
    if (stored) {
      this.state = stored;
    }

    // Only run if monitoring is active
    if (this.state.isMonitoring) {
      // Scan positions
      await this.scanPositions();

      // Schedule next alarm
      const nextAlarm = Date.now() + this.state.updateInterval;
      await this.ctx.storage.setAlarm(nextAlarm);
      console.log(`[Watcher] Next alarm scheduled for: ${new Date(nextAlarm).toISOString()}`);
    } else {
      console.log(`[Watcher] Monitoring is disabled, alarm not rescheduled`);
    }
  }

  /**
   * HTTP fetch handler
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/initialize': {
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }
        const config = await request.json() as UserConfig;
        await this.initialize(config);
        return Response.json({ success: true, message: 'Watcher initialized' });
      }

      case '/status':
        return Response.json(await this.getStatus());

      case '/stop': {
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }
        await this.stopMonitoring();
        return Response.json({ success: true, message: 'Monitoring stopped' });
      }

      case '/scan': {
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }
        await this.scanPositions();
        return Response.json({ success: true, message: 'Manual scan triggered' });
      }

      default:
        return new Response('Not Found', { status: 404 });
    }
  }
}
