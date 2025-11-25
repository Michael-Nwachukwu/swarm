/**
 * Shared utility functions for Sentinel Swarm
 */

import type {
  LendingPosition,
  RiskScore,
  PriceData,
  Chain,
  CHAIN_IDS,
} from './types';

// ============================================
// Health Factor Calculations
// ============================================

/**
 * Calculate health factor for a lending position
 * Formula: (collateral * price * liquidationThreshold) / debt
 */
export function calculateHealthFactor(
  collateralUsd: number,
  debtUsd: number,
  liquidationThreshold: number = 0.8 // 80% for most protocols
): number {
  if (debtUsd === 0) return Infinity;
  return (collateralUsd * liquidationThreshold) / debtUsd;
}

/**
 * Calculate liquidation price for a position
 * Price at which health factor drops to 1.0
 */
export function calculateLiquidationPrice(
  position: LendingPosition,
  liquidationThreshold: number = 0.8
): number {
  const { collateral, debt } = position;
  const collateralAmount = parseFloat(collateral.amount) / 1e18;
  const debtUsd = debt.amountUsd;

  // liquidationPrice * collateralAmount * liquidationThreshold = debtUsd
  return debtUsd / (collateralAmount * liquidationThreshold);
}

/**
 * Check if position is at risk of liquidation
 */
export function isPositionAtRisk(
  healthFactor: number,
  threshold: number = 1.3
): boolean {
  return healthFactor < threshold && healthFactor > 0;
}

// ============================================
// Price & Risk Calculations
// ============================================

/**
 * Calculate weighted average price from multiple sources
 */
export function calculateWeightedPrice(priceData: PriceData): number {
  const weights = {
    pyth: 0.5,
    chainlink: 0.3,
    'uniswap-twap': 0.2,
  };

  let totalWeightedPrice = 0;
  let totalWeight = 0;

  for (const source of priceData.sources) {
    const weight = weights[source.name] * source.confidence;
    totalWeightedPrice += source.price * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? totalWeightedPrice / totalWeight : 0;
}

/**
 * Detect price outliers (if one source differs >5% from others)
 */
export function detectPriceOutliers(priceData: PriceData): boolean {
  if (priceData.sources.length < 2) return false;

  const avgPrice = calculateWeightedPrice(priceData);
  const threshold = 0.05; // 5%

  for (const source of priceData.sources) {
    const deviation = Math.abs(source.price - avgPrice) / avgPrice;
    if (deviation > threshold) {
      return true;
    }
  }

  return false;
}

/**
 * Calculate price volatility (standard deviation of price changes)
 */
export function calculatePriceVolatility(
  prices: number[],
  timeWindow: number = 24 // hours
): number {
  if (prices.length < 2) return 0;

  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  }

  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / returns.length;

  return Math.sqrt(variance);
}

// ============================================
// Risk Scoring
// ============================================

/**
 * Simple logistic regression for liquidation probability
 * Features: health factor, price volatility, sentiment, MEV risk
 */
export function calculateLiquidationProbability(
  healthFactor: number,
  priceVolatility: number,
  sentiment: number,
  mevRisk: boolean
): { oneHour: number; fourHours: number; twentyFourHours: number } {
  // Normalize features to 0-1 range
  const healthScore = Math.max(0, Math.min(1, (2 - healthFactor) / 2));
  const volatilityScore = Math.min(1, priceVolatility * 10);
  const sentimentScore = (1 - sentiment) / 2; // -1 to +1 -> 1 to 0
  const mevScore = mevRisk ? 0.2 : 0;

  // Weighted combination (simple model for hackathon)
  const baseProb =
    healthScore * 0.5 + volatilityScore * 0.3 + sentimentScore * 0.15 + mevScore;

  // Time decay: probability increases over time if conditions persist
  return {
    oneHour: baseProb * 0.3,
    fourHours: baseProb * 0.6,
    twentyFourHours: baseProb * 0.9,
  };
}

/**
 * Convert probability to risk score (0-100)
 */
export function probabilityToRiskScore(probability: number): number {
  return Math.round(Math.min(100, Math.max(0, probability * 100)));
}

/**
 * Determine recommended action based on risk score
 */
export function getRiskAction(
  riskScore: number
): RiskScore['recommendation'] {
  if (riskScore < 30) return 'safe';
  if (riskScore < 60) return 'monitor';
  if (riskScore < 70) return 'prepare-hedge';
  if (riskScore < 80) return 'hedge-50';
  if (riskScore < 95) return 'hedge-80';
  return 'liquidate';
}

// ============================================
// Chain & Address Utilities
// ============================================

/**
 * Get chain ID from chain name
 */
export function getChainId(chain: Chain): number {
  const chainIds: Record<Chain, number> = {
    ethereum: 1,
    base: 8453,
    arbitrum: 42161,
    optimism: 10,
    polygon: 137,
    avalanche: 43114,
    bsc: 56,
  };
  return chainIds[chain];
}

/**
 * Get chain name from chain ID
 */
export function getChainName(chainId: number): Chain | undefined {
  const chains: Record<number, Chain> = {
    1: 'ethereum',
    8453: 'base',
    42161: 'arbitrum',
    10: 'optimism',
    137: 'polygon',
    43114: 'avalanche',
    56: 'bsc',
  };
  return chains[chainId];
}

/**
 * Validate Ethereum address
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Shorten address for display (0x1234...5678)
 */
export function shortenAddress(address: string, chars: number = 4): string {
  if (!isValidAddress(address)) return address;
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

// ============================================
// Financial Calculations
// ============================================

/**
 * Calculate hedge size based on position and risk tolerance
 */
export function calculateHedgeSize(
  positionSizeUsd: number,
  riskScore: number
): number {
  if (riskScore < 70) return 0;
  if (riskScore < 80) return positionSizeUsd * 0.5; // 50% hedge
  if (riskScore < 95) return positionSizeUsd * 0.8; // 80% hedge
  return positionSizeUsd * 0.95; // 95% hedge (leave some for slippage)
}

/**
 * Calculate protection fee (0.3% of saved amount)
 */
export function calculateProtectionFee(
  savedAmount: number,
  feePercentage: number = 0.003
): number {
  return savedAmount * feePercentage;
}

/**
 * Calculate estimated saved amount
 * (position size at risk - hedge cost)
 */
export function estimateSavedAmount(
  positionSizeUsd: number,
  hedgeCost: number,
  liquidationPenalty: number = 0.1 // 10% liquidation penalty typical
): number {
  const potentialLoss = positionSizeUsd * liquidationPenalty;
  const netSaved = potentialLoss - hedgeCost;
  return Math.max(0, netSaved);
}

// ============================================
// Time & Formatting
// ============================================

/**
 * Format timestamp to readable date
 */
export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Get relative time (e.g., "2 minutes ago")
 */
export function getRelativeTime(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

/**
 * Format USD amount ($1,234.56)
 */
export function formatUsd(amount: number, decimals: number = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

/**
 * Format percentage (12.34%)
 */
export function formatPercentage(value: number, decimals: number = 2): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

// ============================================
// Data Validation
// ============================================

/**
 * Validate position data
 */
export function isValidPosition(position: Partial<LendingPosition>): boolean {
  return !!(
    position.userAddress &&
    isValidAddress(position.userAddress) &&
    position.collateral?.amountUsd &&
    position.collateral.amountUsd > 0 &&
    position.debt?.amountUsd !== undefined &&
    position.debt.amountUsd >= 0 &&
    position.healthFactor &&
    position.healthFactor > 0
  );
}

/**
 * Validate risk score
 */
export function isValidRiskScore(score: Partial<RiskScore>): boolean {
  return !!(
    score.score !== undefined &&
    score.score >= 0 &&
    score.score <= 100 &&
    score.recommendation
  );
}

// ============================================
// Error Handling
// ============================================

/**
 * Safe JSON parse (returns null on error)
 */
export function safeJsonParse<T>(json: string): T | null {
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

/**
 * Retry async function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (i < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, i);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError!;
}

// ============================================
// Logging
// ============================================

/**
 * Create structured log entry
 */
export function createLog(
  agent: string,
  action: string,
  status: 'pending' | 'success' | 'error',
  details?: any
) {
  return {
    timestamp: Date.now(),
    agent,
    action,
    status,
    details: details || {},
  };
}

/**
 * Format log for console output
 */
export function formatLog(log: ReturnType<typeof createLog>): string {
  const emoji =
    log.status === 'success' ? '✅' : log.status === 'error' ? '❌' : '⏳';
  const time = formatTimestamp(log.timestamp);
  return `${emoji} [${time}] ${log.agent} - ${log.action}`;
}
function setTimeout(resolve: (value: unknown) => void, delay: number): void {
  throw new Error('Function not implemented.');
}

