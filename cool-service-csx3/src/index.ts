/**
 * Sentinel Swarm - Master Sentinel Agent
 *
 * A decentralized, real-time DeFi risk oracle powered by AI agents
 * Built with NullShot Agent Framework
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { ToolboxService } from '@nullshot/agent';
import { stepCountIs, type LanguageModel, type Provider } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGroq } from '@ai-sdk/groq';
import { AiSdkAgent, AIUISDKMessage } from '@nullshot/agent';
import mcpConfig from '../mcp.json';

// Import our Sentinel Swarm types and utilities
import type {
  UserConfig,
  LendingPosition,
  SwarmStats,
  ActivityLog,
} from '../shared/types';
import { createLog, isValidAddress } from '../shared/utils';

// Import specialized agents
export { WatcherAgent } from './watcher-simple';

// Cloudflare Workers environment
interface Env {
  // Durable Object bindings
  AGENT: DurableObjectNamespace;
  WATCHER: DurableObjectNamespace;

  // KV Storage for swarm state
  SWARM_KV: KVNamespace;

  // AI Provider settings (from wrangler.jsonc vars)
  AI_PROVIDER: string;
  MODEL_ID: string;
  AI_PROVIDER_API_KEY: string;
  ANTHROPIC_API_KEY?: string;
  GROQ_API_KEY?: string;

  // External services
  THIRDWEB_CLIENT_ID?: string;
  THIRDWEB_SECRET_KEY?: string;
  GRAPH_API_KEY?: string;
  COVALENT_API_KEY?: string;
  THEGRAPH_API_KEY?: string;
  ALCHEMY_API_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
}

// ============================================
// HTTP APPLICATION (Hono)
// ============================================

const app = new Hono<{ Bindings: Env }>();

// CORS for web applications
app.use(
  '*',
  cors({
    origin: '*', // TODO: Restrict in production
    allowMethods: ['POST', 'GET', 'OPTIONS', 'PUT', 'DELETE'],
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['X-Session-Id'],
    maxAge: 86400, // 24 hours
  }),
);

// Health check endpoint
app.get('/', (c) => {
  return c.json({
    status: 'ok',
    service: 'Sentinel Swarm - Master Sentinel',
    version: '0.1.0',
    timestamp: Date.now(),
  });
});

// ============================================
// SWARM MANAGEMENT ENDPOINTS
// ============================================

/**
 * Create a new swarm instance for a user
 * POST /api/swarm/create
 *
 * Body: {
 *   walletAddress: string,
 *   chainId: number,
 *   preferences: UserPreferences,
 *   sessionKey: SessionKey
 * }
 */
app.post('/api/swarm/create', async (c) => {
  try {
    const body = await c.req.json();

    // Validate input
    if (!body.walletAddress || !body.chainId || !body.preferences || !body.sessionKey) {
      return c.json({ error: 'Missing required fields' }, 400);
    }

    if (!isValidAddress(body.walletAddress)) {
      return c.json({ error: 'Invalid wallet address' }, 400);
    }

    // Generate unique swarm ID
    const swarmId = `swarm-${body.walletAddress.toLowerCase()}-${Date.now()}`;

    // Create user config
    const userConfig: UserConfig = {
      walletAddress: body.walletAddress.toLowerCase(),
      chainId: body.chainId,
      preferences: body.preferences,
      sessionKey: body.sessionKey,
      swarmId,
      createdAt: Date.now(),
      status: 'active',
    };

    // Store in KV
    await c.env.SWARM_KV.put(
      `swarm:${swarmId}`,
      JSON.stringify(userConfig),
      { expirationTtl: 60 * 60 * 24 * 365 } // 1 year
    );

    // Index by wallet address for easy lookup
    await c.env.SWARM_KV.put(
      `wallet:${userConfig.walletAddress}`,
      swarmId,
      { expirationTtl: 60 * 60 * 24 * 365 }
    );

    // Create initial activity log
    const log = createLog('master-sentinel', 'Swarm activated', 'success', {
      swarmId,
      walletAddress: userConfig.walletAddress,
    });
    await addActivityLog(c.env, swarmId, log);

    // Initialize Watcher Agent - Start monitoring positions
    try {
      const watcherId = c.env.WATCHER.idFromName(swarmId);
      const watcherStub = c.env.WATCHER.get(watcherId);

      // Initialize the watcher with user config
      await watcherStub.fetch('http://internal/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userConfig),
      });

      const watcherLog = createLog('watcher-agent', 'Watcher agent initialized and monitoring started', 'success', {
        swarmId,
      });
      await addActivityLog(c.env, swarmId, watcherLog);
    } catch (error) {
      console.error('Error initializing watcher:', error);
      const errorLog = createLog('watcher-agent', 'Failed to initialize watcher', 'error', {
        error: (error as Error).message,
      });
      await addActivityLog(c.env, swarmId, errorLog);
    }

    return c.json({
      success: true,
      swarmId,
      status: 'active',
      message: 'Sentinel Swarm activated successfully! 🛡️',
    });
  } catch (error) {
    console.error('Error creating swarm:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Get swarm status and current positions
 * GET /api/swarm/status?walletAddress=0x...
 */
app.get('/api/swarm/status', async (c) => {
  try {
    const walletAddress = c.req.query('walletAddress')?.toLowerCase();

    if (!walletAddress) {
      return c.json({ error: 'Missing walletAddress parameter' }, 400);
    }

    // Get swarm ID from wallet address
    const swarmId = await c.env.SWARM_KV.get(`wallet:${walletAddress}`);

    if (!swarmId) {
      return c.json({ error: 'Swarm not found for this wallet' }, 404);
    }

    // Get swarm config
    const configStr = await c.env.SWARM_KV.get(`swarm:${swarmId}`);
    if (!configStr) {
      return c.json({ error: 'Swarm configuration not found' }, 404);
    }

    const config = JSON.parse(configStr) as UserConfig;

    // Get current positions
    const positionsStr = await c.env.SWARM_KV.get(`positions:${swarmId}`);
    const positions: LendingPosition[] = positionsStr ? JSON.parse(positionsStr) : [];

    // Get recent logs
    const logsStr = await c.env.SWARM_KV.get(`logs:${swarmId}`);
    const logs: ActivityLog[] = logsStr ? JSON.parse(logsStr) : [];

    return c.json({
      swarmId,
      status: config.status,
      positions,
      recentLogs: logs.slice(-20), // Last 20 logs
      config: {
        riskTolerance: config.preferences.riskTolerance,
        maxProtectionFee: config.preferences.maxProtectionFee,
        notificationChannels: config.preferences.notificationChannels,
      },
    });
  } catch (error) {
    console.error('Error getting swarm status:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Deactivate swarm (revoke protection)
 * POST /api/swarm/deactivate
 *
 * Body: { walletAddress: string }
 */
app.post('/api/swarm/deactivate', async (c) => {
  try {
    const body = await c.req.json();
    const walletAddress = body.walletAddress?.toLowerCase();

    if (!walletAddress) {
      return c.json({ error: 'Missing walletAddress' }, 400);
    }

    const swarmId = await c.env.SWARM_KV.get(`wallet:${walletAddress}`);
    if (!swarmId) {
      return c.json({ error: 'Swarm not found' }, 404);
    }

    // Update status to inactive
    const configStr = await c.env.SWARM_KV.get(`swarm:${swarmId}`);
    if (configStr) {
      const config = JSON.parse(configStr) as UserConfig;
      config.status = 'inactive';
      await c.env.SWARM_KV.put(`swarm:${swarmId}`, JSON.stringify(config));
    }

    // Log deactivation
    const log = createLog('master-sentinel', 'Swarm deactivated', 'success', { swarmId });
    await addActivityLog(c.env, swarmId, log);

    return c.json({
      success: true,
      message: 'Swarm deactivated successfully'
    });
  } catch (error) {
    console.error('Error deactivating swarm:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Get swarm activity logs
 * GET /api/swarm/logs?swarmId=...
 */
app.get('/api/swarm/logs', async (c) => {
  try {
    const swarmId = c.req.query('swarmId');

    if (!swarmId) {
      return c.json({ error: 'Missing swarmId parameter' }, 400);
    }

    const logsStr = await c.env.SWARM_KV.get(`logs:${swarmId}`);
    const logs: ActivityLog[] = logsStr ? JSON.parse(logsStr) : [];

    return c.json({ logs });
  } catch (error) {
    console.error('Error getting logs:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Get swarm statistics
 * GET /api/swarm/stats?swarmId=...
 */
app.get('/api/swarm/stats', async (c) => {
  try {
    const swarmId = c.req.query('swarmId');

    if (!swarmId) {
      return c.json({ error: 'Missing swarmId parameter' }, 400);
    }

    const statsStr = await c.env.SWARM_KV.get(`stats:${swarmId}`);
    const stats: SwarmStats = statsStr
      ? JSON.parse(statsStr)
      : {
          totalValueProtected: 0,
          totalSaved: 0,
          totalCost: 0,
          positionsMonitored: 0,
          hedgesExecuted: 0,
          successRate: 0,
          uptime: 0,
        };

    return c.json(stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

// ============================================
// WATCHER AGENT ENDPOINTS
// ============================================

/**
 * Get Watcher agent status for a swarm
 * GET /api/watcher/status?swarmId=...
 */
app.get('/api/watcher/status', async (c) => {
  try {
    const swarmId = c.req.query('swarmId');

    if (!swarmId) {
      return c.json({ error: 'Missing swarmId parameter' }, 400);
    }

    // Get Watcher Durable Object
    const watcherId = c.env.WATCHER.idFromName(swarmId);
    const watcherStub = c.env.WATCHER.get(watcherId);

    // Forward request to Watcher
    const response = await watcherStub.fetch('http://internal/status');
    const status = await response.json() as Record<string, unknown>;

    return c.json(status);
  } catch (error) {
    console.error('Error getting watcher status:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Manually trigger position scan
 * POST /api/watcher/scan
 * Body: { swarmId: string }
 */
app.post('/api/watcher/scan', async (c) => {
  try {
    const body = await c.req.json();
    const swarmId = body.swarmId;

    if (!swarmId) {
      return c.json({ error: 'Missing swarmId' }, 400);
    }

    // Get Watcher Durable Object
    const watcherId = c.env.WATCHER.idFromName(swarmId);
    const watcherStub = c.env.WATCHER.get(watcherId);

    // Trigger manual scan
    const response = await watcherStub.fetch('http://internal/scan', {
      method: 'POST',
    });
    const result = await response.json() as Record<string, unknown>;

    // Log the manual scan
    const log = createLog('watcher-agent', 'Manual position scan triggered', 'success', {
      swarmId,
    });
    await addActivityLog(c.env, swarmId, log);

    return c.json(result);
  } catch (error) {
    console.error('Error triggering scan:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

/**
 * Stop Watcher monitoring
 * POST /api/watcher/stop
 * Body: { swarmId: string }
 */
app.post('/api/watcher/stop', async (c) => {
  try {
    const body = await c.req.json();
    const swarmId = body.swarmId;

    if (!swarmId) {
      return c.json({ error: 'Missing swarmId' }, 400);
    }

    // Get Watcher Durable Object
    const watcherId = c.env.WATCHER.idFromName(swarmId);
    const watcherStub = c.env.WATCHER.get(watcherId);

    // Stop monitoring
    const response = await watcherStub.fetch('http://internal/stop', {
      method: 'POST',
    });
    const result = await response.json() as Record<string, unknown>;

    // Log the stop action
    const log = createLog('watcher-agent', 'Monitoring stopped', 'success', {
      swarmId,
    });
    await addActivityLog(c.env, swarmId, log);

    return c.json(result);
  } catch (error) {
    console.error('Error stopping watcher:', error);
    return c.json({ error: (error as Error).message }, 500);
  }
});

// ============================================
// AI CHAT ENDPOINT (NullShot Agent)
// ============================================

/**
 * Chat with the Master Sentinel AI
 * POST /agent/chat/:sessionId?
 *
 * The AI agent can answer questions about DeFi positions, risk analysis, etc.
 */
app.all('/agent/chat/:sessionId?', async (c) => {
  const { AGENT } = c.env;
  let sessionIdStr = c.req.param('sessionId');

  if (!sessionIdStr || sessionIdStr === '') {
    sessionIdStr = crypto.randomUUID();
  }

  const id = AGENT.idFromName(sessionIdStr);

  const forwardRequest = new Request('https://internal.com/agent/chat/' + sessionIdStr, {
    method: c.req.method,
    body: c.req.raw.body,
  });

  // Forward to Durable Object and get response
  return await AGENT.get(id).fetch(forwardRequest);
});

// ============================================
// MASTER SENTINEL AGENT (Durable Object)
// ============================================

/**
 * Master Sentinel Agent - The brain of the swarm
 *
 * Extends NullShot's AiSdkAgent to provide:
 * - AI-powered conversation about DeFi positions
 * - Risk analysis and recommendations
 * - Swarm coordination and management
 */
export class SimplePromptAgent extends AiSdkAgent<Env> {
  constructor(state: DurableObjectState, env: Env) {
    // Initialize AI model
    let provider: Provider;
    let model: LanguageModel;

    switch (env.AI_PROVIDER) {
      case 'anthropic':
        provider = createAnthropic({
          apiKey: env.AI_PROVIDER_API_KEY || env.ANTHROPIC_API_KEY,
        });
        model = provider.languageModel(env.MODEL_ID);
        break;
      case 'groq':
        provider = createGroq({
          apiKey: env.GROQ_API_KEY,
        });
        model = provider.languageModel(env.MODEL_ID);
        break;
      default:
        throw new Error(`Unsupported AI provider: ${env.AI_PROVIDER}`);
    }

    // Initialize with MCP tools
    super(state, env, model, [new ToolboxService(env, mcpConfig)]);
  }

  /**
   * Process AI conversation messages
   * The agent can discuss DeFi positions, explain risks, and provide recommendations
   */
  async processMessage(sessionId: string, messages: AIUISDKMessage): Promise<Response> {
    // Use the streamTextWithMessages method from base class
    const result = await this.streamTextWithMessages(
      sessionId,
      messages.messages,
      {
        system: `You are the Master Sentinel, an AI agent that protects DeFi lending positions.

You have deep knowledge of:
- DeFi protocols (Aave, Compound, Morpho, etc.)
- Risk management and liquidation mechanics
- Health factors and collateralization ratios
- Multi-chain DeFi strategies
- Hedging techniques

Your role is to:
- Help users understand their DeFi positions
- Explain risks clearly and concisely
- Recommend protective actions when needed
- Answer questions about the Sentinel Swarm system

Be helpful, professional, and focused on protecting user assets.`,
        maxSteps: 10,
        stopWhen: stepCountIs(10),
        experimental_toolCallStreaming: true,
        onError: (error: unknown) => {
          console.error('Error processing message', error);
        },
      }
    );

    return result.toTextStreamResponse();
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Add activity log entry to KV storage
 */
async function addActivityLog(
  env: Env,
  swarmId: string,
  log: ReturnType<typeof createLog>
): Promise<void> {
  const logsStr = await env.SWARM_KV.get(`logs:${swarmId}`);
  const logs: ActivityLog[] = logsStr ? JSON.parse(logsStr) : [];

  logs.push({
    id: `log-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    swarmId,
    timestamp: log.timestamp,
    agent: log.agent as any,
    action: log.action,
    status: log.status,
    details: log.details,
  });

  // Keep only last 1000 logs (prevent KV from growing too large)
  if (logs.length > 1000) {
    logs.splice(0, logs.length - 1000);
  }

  await env.SWARM_KV.put(`logs:${swarmId}`, JSON.stringify(logs));
}

// ============================================
// EXPORT WORKER
// ============================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
