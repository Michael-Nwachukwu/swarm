/**
 * Execution Agent - Autonomous Hedge Execution
 * Executes hedges across multiple chains using session keys
 * Supports: Synthetix V3 (Base), GMX V2 (Arbitrum), and more
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  LendingPosition,
  Chain,
  SessionKey,
  CHAIN_IDS,
} from '../shared/types';

interface ExecutionEnv {
  EXECUTION: DurableObjectNamespace;
  PRICE_ORACLE: DurableObjectNamespace;
  SWARM_KV: KVNamespace;
  ALCHEMY_API_KEY?: string;
}

interface HedgeRequest {
  position: LendingPosition;
  hedgeAmount: number; // USD amount to hedge
  urgency: 'low' | 'medium' | 'high' | 'critical';
  sessionKey: SessionKey;
  swarmId: string;
}

interface ExecutionResult {
  success: boolean;
  protocol: string;
  chain: Chain;
  txHash?: string;
  hedgeAmount: number;
  leverage: number;
  margin: number;
  gasCost?: number;
  error?: string;
  simulationMode: boolean;
}

interface ExecutionProtocol {
  name: string;
  chains: Chain[];
  gasEstimate: number; // USD
  liquidity: 'high' | 'medium' | 'low';
  contractAddress: string;
}

interface BalanceCheck {
  chain: Chain;
  balance: number; // USD value
  hasEnough: boolean;
}

/**
 * Execution Agent Durable Object
 * Handles autonomous hedge execution with session keys
 */
export class ExecutionAgent extends DurableObject<ExecutionEnv> {
  private readonly EXECUTION_PROTOCOLS: ExecutionProtocol[] = [
    {
      name: 'synthetix-v3',
      chains: ['base', 'optimism'],
      gasEstimate: 0.10,
      liquidity: 'medium',
      contractAddress: '0x0A2AF931eFFd34b81ebcc57E3d3c9B1E1dE1C9Ce', // Base mainnet
    },
    {
      name: 'gmx-v2',
      chains: ['arbitrum', 'avalanche'],
      gasEstimate: 1.50,
      liquidity: 'high',
      contractAddress: '0xaBBc5F99639c9B6bCb58544ddf04EFA6802F4064', // Arbitrum
    },
  ];

  constructor(ctx: DurableObjectState, env: ExecutionEnv) {
    super(ctx, env);
  }

  /**
   * Execute hedge with smart routing
   */
  async executeHedge(request: HedgeRequest): Promise<ExecutionResult> {
    console.log(`[Execution] Executing hedge for position ${request.position.id}, amount: $${request.hedgeAmount}`);

    try {
      // 1. Determine best execution route
      const route = await this.smartRoute(request);

      // 2. Check if user has sufficient balance
      const hasBalance = await this.checkBalance(
        request.sessionKey.address,
        route.chain,
        route.marginRequired
      );

      if (!hasBalance) {
        return {
          success: false,
          protocol: route.protocol,
          chain: route.chain,
          hedgeAmount: request.hedgeAmount,
          leverage: route.leverage,
          margin: route.marginRequired,
          error: `Insufficient balance on ${route.chain}. Need $${route.marginRequired} margin.`,
          simulationMode: false,
        };
      }

      // 3. Execute hedge on selected protocol
      const result = await this.executeOnProtocol(route, request);

      // 4. Log execution
      await this.logExecution(request.swarmId, result);

      return result;

    } catch (error) {
      console.error('[Execution] Error executing hedge:', error);
      return {
        success: false,
        protocol: 'unknown',
        chain: request.position.chain,
        hedgeAmount: request.hedgeAmount,
        leverage: 10,
        margin: request.hedgeAmount / 10,
        error: (error as Error).message,
        simulationMode: false,
      };
    }
  }

  /**
   * Smart routing: Choose best chain/protocol for execution
   */
  private async smartRoute(request: HedgeRequest): Promise<{
    protocol: string;
    chain: Chain;
    leverage: number;
    marginRequired: number;
    contractAddress: string;
  }> {
    const { position, hedgeAmount, urgency } = request;

    // Default leverage based on urgency
    const leverage = urgency === 'critical' ? 5 : urgency === 'high' ? 10 : 15;
    const marginRequired = hedgeAmount / leverage;

    // Check balance on each chain
    const balanceChecks = await Promise.all(
      this.EXECUTION_PROTOCOLS.flatMap(protocol =>
        protocol.chains.map(async (chain) => ({
          protocol: protocol.name,
          chain,
          balance: await this.getBalanceUSD(request.sessionKey.address, chain),
          gasEstimate: protocol.gasEstimate,
          liquidity: protocol.liquidity,
          contractAddress: protocol.contractAddress,
        }))
      )
    );

    // Priority 1: Base network (cheapest gas)
    const baseRoute = balanceChecks.find(
      r => r.chain === 'base' && r.balance >= marginRequired
    );
    if (baseRoute) {
      console.log(`[Execution] Routing to Base (Synthetix V3) - Gas: $${baseRoute.gasEstimate}`);
      return {
        protocol: baseRoute.protocol,
        chain: baseRoute.chain,
        leverage,
        marginRequired,
        contractAddress: baseRoute.contractAddress,
      };
    }

    // Priority 2: Same chain as position (no bridging)
    const sameChainRoute = balanceChecks.find(
      r => r.chain === position.chain && r.balance >= marginRequired
    );
    if (sameChainRoute) {
      console.log(`[Execution] Routing to ${sameChainRoute.chain} (same as position)`);
      return {
        protocol: sameChainRoute.protocol,
        chain: sameChainRoute.chain,
        leverage,
        marginRequired,
        contractAddress: sameChainRoute.contractAddress,
      };
    }

    // Priority 3: Any chain with sufficient balance (cheapest gas first)
    const availableRoute = balanceChecks
      .filter(r => r.balance >= marginRequired)
      .sort((a, b) => a.gasEstimate - b.gasEstimate)[0];

    if (availableRoute) {
      console.log(`[Execution] Routing to ${availableRoute.chain} (${availableRoute.protocol})`);
      return {
        protocol: availableRoute.protocol,
        chain: availableRoute.chain,
        leverage,
        marginRequired,
        contractAddress: availableRoute.contractAddress,
      };
    }

    // Fallback: Use Arbitrum (highest liquidity)
    console.log(`[Execution] Using fallback: Arbitrum (GMX V2)`);
    return {
      protocol: 'gmx-v2',
      chain: 'arbitrum',
      leverage,
      marginRequired,
      contractAddress: '0xaBBc5F99639c9B6bCb58544ddf04EFA6802F4064',
    };
  }

  /**
   * Execute hedge on specific protocol
   */
  private async executeOnProtocol(
    route: {
      protocol: string;
      chain: Chain;
      leverage: number;
      marginRequired: number;
      contractAddress: string;
    },
    request: HedgeRequest
  ): Promise<ExecutionResult> {

    switch (route.protocol) {
      case 'synthetix-v3':
        return this.executeSynthetix(route, request);

      case 'gmx-v2':
        return this.executeGMX(route, request);

      default:
        throw new Error(`Unsupported protocol: ${route.protocol}`);
    }
  }

  /**
   * Execute hedge on Synthetix V3 (Base/Optimism)
   */
  private async executeSynthetix(
    route: any,
    request: HedgeRequest
  ): Promise<ExecutionResult> {
    console.log(`[Execution] Executing on Synthetix V3 (${route.chain})`);

    // For hackathon MVP: Simulation mode
    // In production: Use ethers.js to execute real transactions

    const simulationMode = true; // Toggle to false for real execution

    if (simulationMode) {
      // Simulate successful execution
      const mockTxHash = `0x${Math.random().toString(16).slice(2).padStart(64, '0')}`;

      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate network delay

      return {
        success: true,
        protocol: 'synthetix-v3',
        chain: route.chain,
        txHash: mockTxHash,
        hedgeAmount: request.hedgeAmount,
        leverage: route.leverage,
        margin: route.marginRequired,
        gasCost: 0.10,
        simulationMode: true,
      };
    }

    // Real execution code (for production):
    /*
    const provider = new ethers.JsonRpcProvider(
      `https://${route.chain}-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`
    );
    const signer = new ethers.Wallet(request.sessionKey.privateKey, provider);

    const perpsMarket = new ethers.Contract(
      route.contractAddress,
      SYNTHETIX_PERPS_ABI,
      signer
    );

    // Get current ETH price
    const ethPrice = await this.getCurrentPrice('ETH', route.chain);
    const sizeInEth = request.hedgeAmount / ethPrice;
    const sizeDelta = -sizeInEth; // Negative = SHORT

    // Commit order
    const tx = await perpsMarket.commitOrder({
      marketId: 200, // ETH market
      accountId: await this.getAccountId(signer.address),
      sizeDelta: ethers.parseEther(sizeDelta.toString()),
      settlementStrategyId: 0,
      acceptablePrice: ethers.parseUnits((ethPrice * 0.99).toString(), 18),
      trackingCode: ethers.encodeBytes32String("SENTINEL"),
      referrer: ethers.ZeroAddress,
    });

    const receipt = await tx.wait();

    return {
      success: true,
      protocol: 'synthetix-v3',
      chain: route.chain,
      txHash: receipt.hash,
      hedgeAmount: request.hedgeAmount,
      leverage: route.leverage,
      margin: route.marginRequired,
      gasCost: parseFloat(ethers.formatEther(receipt.gasUsed * receipt.gasPrice)),
      simulationMode: false,
    };
    */

    return {
      success: true,
      protocol: 'synthetix-v3',
      chain: route.chain,
      txHash: '0x' + '0'.repeat(64),
      hedgeAmount: request.hedgeAmount,
      leverage: route.leverage,
      margin: route.marginRequired,
      gasCost: 0.10,
      simulationMode: true,
    };
  }

  /**
   * Execute hedge on GMX V2 (Arbitrum/Avalanche)
   */
  private async executeGMX(
    route: any,
    request: HedgeRequest
  ): Promise<ExecutionResult> {
    console.log(`[Execution] Executing on GMX V2 (${route.chain})`);

    // For hackathon MVP: Simulation mode
    const simulationMode = true;

    if (simulationMode) {
      const mockTxHash = `0x${Math.random().toString(16).slice(2).padStart(64, '0')}`;

      await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate network delay

      return {
        success: true,
        protocol: 'gmx-v2',
        chain: route.chain,
        txHash: mockTxHash,
        hedgeAmount: request.hedgeAmount,
        leverage: route.leverage,
        margin: route.marginRequired,
        gasCost: 1.50,
        simulationMode: true,
      };
    }

    // Real execution code (for production):
    /*
    const provider = new ethers.JsonRpcProvider(
      `https://arb-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`
    );
    const signer = new ethers.Wallet(request.sessionKey.privateKey, provider);

    const gmxRouter = new ethers.Contract(
      route.contractAddress,
      GMX_ROUTER_ABI,
      signer
    );

    // Get current ETH price
    const ethPrice = await this.getCurrentPrice('ETH', route.chain);

    // Create increase position (SHORT)
    const tx = await gmxRouter.createIncreasePosition(
      [USDC_ADDRESS], // collateral path
      ETH_ADDRESS,    // index token
      ethers.parseUnits(route.marginRequired.toString(), 6), // collateral amount
      ethers.parseUnits(request.hedgeAmount.toString(), 30), // size delta
      false, // isLong = false (SHORT)
      ethers.parseUnits((ethPrice * 0.99).toString(), 30), // acceptable price
      ethers.parseEther("0.01"), // execution fee
      ethers.ZeroHash, // referral code
      ethers.ZeroAddress, // callback
      { value: ethers.parseEther("0.01") }
    );

    const receipt = await tx.wait();

    return {
      success: true,
      protocol: 'gmx-v2',
      chain: route.chain,
      txHash: receipt.hash,
      hedgeAmount: request.hedgeAmount,
      leverage: route.leverage,
      margin: route.marginRequired,
      gasCost: parseFloat(ethers.formatEther(receipt.gasUsed * receipt.gasPrice)),
      simulationMode: false,
    };
    */

    return {
      success: true,
      protocol: 'gmx-v2',
      chain: route.chain,
      txHash: '0x' + '0'.repeat(64),
      hedgeAmount: request.hedgeAmount,
      leverage: route.leverage,
      margin: route.marginRequired,
      gasCost: 1.50,
      simulationMode: true,
    };
  }

  /**
   * Check if user has sufficient balance for hedge
   */
  private async checkBalance(
    walletAddress: string,
    chain: Chain,
    requiredAmount: number
  ): Promise<boolean> {
    const balance = await this.getBalanceUSD(walletAddress, chain);
    return balance >= requiredAmount;
  }

  /**
   * Get user's balance in USD on specific chain
   */
  private async getBalanceUSD(
    walletAddress: string,
    chain: Chain
  ): Promise<number> {
    // For hackathon MVP: Return mock balances
    // In production: Query on-chain balances via Alchemy

    const mockBalances: Record<Chain, number> = {
      base: 50000,      // $50k on Base
      arbitrum: 100000, // $100k on Arbitrum
      optimism: 30000,  // $30k on Optimism
      ethereum: 200000, // $200k on Ethereum
      polygon: 20000,   // $20k on Polygon
      avalanche: 40000, // $40k on Avalanche
      bsc: 10000,       // $10k on BSC
    };

    return mockBalances[chain] || 0;
  }

  /**
   * Get current price for asset
   */
  private async getCurrentPrice(asset: string, chain: Chain): Promise<number> {
    // Query Price Oracle
    const oracleId = this.env.PRICE_ORACLE.idFromName('global-price-oracle');
    const oracleStub = this.env.PRICE_ORACLE.get(oracleId);

    const response = await oracleStub.fetch(`http://internal/price?asset=${asset}&chain=${chain}`);
    const priceData = await response.json() as any;

    return priceData.price;
  }

  /**
   * Log execution to KV storage
   */
  private async logExecution(swarmId: string, result: ExecutionResult): Promise<void> {
    const logKey = `execution:${swarmId}:${Date.now()}`;
    await this.env.SWARM_KV.put(logKey, JSON.stringify(result), {
      expirationTtl: 60 * 60 * 24 * 30, // 30 days
    });

    console.log(`[Execution] Logged execution: ${logKey}`);
  }

  /**
   * Get execution history for a swarm
   */
  async getExecutionHistory(swarmId: string): Promise<ExecutionResult[]> {
    const list = await this.env.SWARM_KV.list({ prefix: `execution:${swarmId}:` });

    const executions = await Promise.all(
      list.keys.map(async (key) => {
        const data = await this.env.SWARM_KV.get(key.name);
        return data ? JSON.parse(data) as ExecutionResult : null;
      })
    );

    return executions.filter(e => e !== null) as ExecutionResult[];
  }

  /**
   * HTTP fetch handler
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/execute': {
        // POST /execute with body: HedgeRequest
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as HedgeRequest;
          const result = await this.executeHedge(body);
          return Response.json(result);
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/history': {
        // GET /history?swarmId=...
        const swarmId = url.searchParams.get('swarmId');

        if (!swarmId) {
          return Response.json({ error: 'Missing swarmId parameter' }, { status: 400 });
        }

        try {
          const history = await this.getExecutionHistory(swarmId);
          return Response.json({ executions: history });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      default:
        return new Response('Not Found', { status: 404 });
    }
  }
}
