/**
 * Shared TypeScript types for Sentinel Swarm
 * Used across all agents and frontend
 */

// ============================================
// User & Swarm Configuration
// ============================================

export interface UserConfig {
  walletAddress: string;
  chainId: number;
  preferences: UserPreferences;
  sessionKey: SessionKey;
  swarmId: string;
  createdAt: number;
  status: SwarmStatus;
}

export interface UserPreferences {
  maxProtectionFee: number; // e.g., 0.003 for 0.3%
  riskTolerance: RiskTolerance;
  notificationChannels: NotificationChannel[];
  telegramChatId?: string;
  discordWebhook?: string;
  email?: string;
}

export type RiskTolerance = 'conservative' | 'balanced' | 'aggressive';

export const RISK_THRESHOLDS: Record<RiskTolerance, number> = {
  conservative: 1.5, // liquidation at 1.0, trigger at 1.5 (50% buffer)
  balanced: 1.3,     // liquidation at 1.0, trigger at 1.3 (30% buffer)
  aggressive: 1.15,  // liquidation at 1.0, trigger at 1.15 (15% buffer)
};

export interface SessionKey {
  address: string;
  permissions: string[];
  maxAmount: string; // in wei
  expiresAt: number;
  approved: boolean;
}

export type SwarmStatus = 'active' | 'monitoring' | 'inactive' | 'error';

export type NotificationChannel = 'telegram' | 'discord' | 'email' | 'push';

// ============================================
// DeFi Position Data
// ============================================

export interface LendingPosition {
  id: string;
  userAddress: string;
  protocol: Protocol;
  chain: Chain;
  collateral: Asset;
  debt: Asset;
  healthFactor: number;
  liquidationPrice: number;
  timestamp: number;
}

export interface Asset {
  symbol: string;
  address: string;
  amount: string; // in wei
  amountUsd: number;
  price: number;
}

export type Protocol =
  | 'aave-v3'
  | 'compound-v3'
  | 'morpho'
  | 'spark'
  | 'benqi'
  | 'venus'
  | 'euler';

export type Chain =
  | 'ethereum'
  | 'base'
  | 'arbitrum'
  | 'optimism'
  | 'polygon'
  | 'avalanche'
  | 'bsc'
  | 'sepolia'; // Testnet

export const CHAIN_IDS: Record<Chain, number> = {
  ethereum: 1,
  base: 8453,
  arbitrum: 42161,
  optimism: 10,
  polygon: 137,
  avalanche: 43114,
  bsc: 56,
  sepolia: 11155111, // Ethereum Sepolia Testnet
};

// ============================================
// Agent Communication
// ============================================

export interface AgentMessage {
  from: AgentType;
  to: AgentType;
  type: MessageType;
  data: any;
  timestamp: number;
  swarmId: string;
}

export type AgentType =
  | 'master-sentinel'
  | 'watcher'
  | 'price-oracle'
  | 'sentiment-mev'
  | 'risk-scoring'
  | 'hedge-discovery'
  | 'execution'
  | 'notification';

export type MessageType =
  | 'spawn-swarm'
  | 'position-update'
  | 'risk-alert'
  | 'price-update'
  | 'sentiment-update'
  | 'risk-score'
  | 'hedge-request'
  | 'hedge-found'
  | 'execute-hedge'
  | 'execution-result'
  | 'notification-sent';

// ============================================
// Risk Intelligence
// ============================================

export interface PriceData {
  asset: string;
  price: number;
  sources: PriceSource[];
  confidence: number; // 0-1
  timestamp: number;
}

export interface PriceSource {
  name: 'pyth' | 'chainlink' | 'uniswap-twap';
  price: number;
  confidence: number;
}

export interface SentimentData {
  asset: string;
  score: number; // -1 (bearish) to +1 (bullish)
  sources: SentimentSource[];
  mevRisk: boolean;
  timestamp: number;
}

export interface SentimentSource {
  platform: 'twitter' | 'whale-alert' | 'blocknative';
  sentiment: number;
  events: string[];
}

export interface RiskScore {
  positionId: string;
  score: number; // 0-100
  probability: {
    oneHour: number;
    fourHours: number;
    twentyFourHours: number;
  };
  recommendation: RiskAction;
  factors: RiskFactors;
  timestamp: number;
}

export interface RiskFactors {
  healthFactor: number;
  priceVolatility: number;
  sentiment: number;
  mevRisk: boolean;
  historicalLiquidations: number;
}

export type RiskAction =
  | 'safe'
  | 'monitor'
  | 'prepare-hedge'
  | 'hedge-50'
  | 'hedge-80'
  | 'liquidate';

export const RISK_THRESHOLDS_SCORE = {
  safe: 30,
  monitor: 60,
  'prepare-hedge': 70,
  'hedge-50': 80,
  'hedge-80': 90,
  liquidate: 95,
};

// ============================================
// Hedge Discovery (Edenlayer MCP)
// ============================================

export interface HedgeAgent {
  id: string;
  name: string;
  endpoint: string;
  capabilities: HedgeCapability[];
  fee: number; // e.g., 0.0008 for 0.08%
  reputation: number; // 0-5 stars
  executionChain: Chain;
  authToken?: string;
}

export interface HedgeCapability {
  type: 'perp-short' | 'perp-long' | 'options-put' | 'options-call' | 'insurance';
  minSize: number; // USD
  maxSize: number; // USD
  protocols: string[]; // e.g., ['gmx', 'aerodrome', 'uniswap-v3']
}

export interface HedgeRequest {
  asset: string;
  size: number; // USD
  direction: 'short' | 'long';
  chain: Chain;
  maxFee: number;
}

export interface HedgeResult {
  success: boolean;
  hedgeAgent: HedgeAgent;
  transaction: HedgeTransaction;
  cost: HedgeCost;
}

export interface HedgeTransaction {
  hash: string;
  chain: Chain;
  protocol: string;
  type: HedgeCapability['type'];
  size: number;
  leverage?: number;
  timestamp: number;
}

export interface HedgeCost {
  gas: number; // USD
  protocolFee: number; // USD
  agentFee: number; // USD
  total: number; // USD
}

// ============================================
// Execution
// ============================================

export interface ExecutionRequest {
  type: ExecutionType;
  position: LendingPosition;
  hedge: HedgeAgent;
  amount: number; // USD
  userConfig: UserConfig;
}

export type ExecutionType =
  | 'open-hedge'
  | 'close-hedge'
  | 'safe-liquidate'
  | 'rebalance';

export interface ExecutionResult {
  success: boolean;
  transaction?: HedgeTransaction;
  cost?: HedgeCost;
  error?: string;
  newHealthFactor?: number;
  savedAmount?: number; // USD
}

// ============================================
// Notifications
// ============================================

export interface Notification {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data: any;
  channels: NotificationChannel[];
  sent: boolean;
  timestamp: number;
}

export type NotificationType =
  | 'swarm-activated'
  | 'risk-alert'
  | 'hedge-opened'
  | 'hedge-closed'
  | 'position-saved'
  | 'error';

// ============================================
// Activity Logs
// ============================================

export interface ActivityLog {
  id: string;
  swarmId: string;
  timestamp: number;
  agent: AgentType;
  action: string;
  status: 'pending' | 'success' | 'error';
  details: any;
}

// ============================================
// MCP Protocol Types (x402)
// ============================================

export interface MCPPayment {
  amount: number;
  currency: 'USDC' | 'EDEN';
  chain: Chain;
  transactionHash: string;
  recipient: string;
  timestamp: number;
}

export interface MCPResponse {
  statusCode: number; // 200 = success, 402 = payment required
  paymentRequired?: boolean;
  paymentDetails?: {
    amount: number;
    currency: string;
    address: string;
  };
  authToken?: string;
  data?: any;
}

// ============================================
// Analytics & Stats
// ============================================

export interface SwarmStats {
  totalValueProtected: number; // USD
  totalSaved: number; // USD
  totalCost: number; // USD
  positionsMonitored: number;
  hedgesExecuted: number;
  successRate: number; // 0-1
  uptime: number; // seconds
}

export interface PositionStats {
  positionId: string;
  healthFactorHistory: HealthFactorDataPoint[];
  riskScoreHistory: RiskScoreDataPoint[];
  hedges: HedgeTransaction[];
}

export interface HealthFactorDataPoint {
  timestamp: number;
  value: number;
}

export interface RiskScoreDataPoint {
  timestamp: number;
  score: number;
  action: RiskAction;
}
