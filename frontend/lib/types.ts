/**
 * TypeScript Types - Matching Backend Schema
 * Copied from cool-service-csx3/shared/types.ts
 */

export type Chain = 'ethereum' | 'base' | 'arbitrum' | 'optimism' | 'polygon' | 'avalanche' | 'bsc' | 'sepolia'
export type Protocol = 'aave-v3' | 'compound-v3' | 'morpho' | 'spark' | 'benqi' | 'venus' | 'euler'

export interface Asset {
  symbol: string
  address: string
  amount: string // in wei
  amountUsd: number
  price: number
}

export interface LendingPosition {
  id: string
  userAddress: string
  protocol: Protocol
  chain: Chain
  collateral: Asset
  debt: Asset
  healthFactor: number
  liquidationPrice: number
  timestamp: number
}

export interface UserConfig {
  walletAddress: string
  chainId: number
  preferences: {
    riskTolerance: 'conservative' | 'moderate' | 'aggressive'
    maxProtectionFee: number
    notificationChannels: Array<'telegram' | 'discord' | 'email'>
  }
  sessionKey: {
    address: string
    permissions: string[]
    expiresAt: number
  }
  swarmId: string
  createdAt: number
  status: 'active' | 'inactive'
}

export interface RiskScore {
  positionId: string
  score: number // 0-100
  probability: {
    oneHour: number
    fourHours: number
    twentyFourHours: number
  }
  recommendation: 'monitor' | 'prepare-hedge' | 'hedge-25' | 'hedge-50' | 'hedge-75' | 'hedge-100'
  factors: {
    healthFactor: number
    priceVolatility: number
    sentiment: number
    mevRisk: number
    historicalLiquidations: number
  }
}

export interface SwarmStats {
  totalValueProtected: number
  totalSaved: number
  totalCost: number
  positionsMonitored: number
  hedgesExecuted: number
  successRate: number
  uptime: number
}

export interface NotificationRequest {
  swarmId: string
  type: 'risk-alert' | 'hedge-executed' | 'position-safe' | 'system-info' | 'error'
  urgency: 'low' | 'medium' | 'high' | 'critical'
  title: string
  message: string
  data?: Record<string, any>
  channels?: Array<'telegram' | 'discord' | 'email'>
}

export interface HedgeRequest {
  position: LendingPosition
  hedgeAmount: number
  urgency: 'low' | 'medium' | 'high' | 'critical'
  sessionKey: string
  swarmId: string
}

export interface ActivityLog {
  id: string
  swarmId: string
  timestamp: number
  agent: string
  action: string
  status: 'success' | 'error' | 'pending'
  details: Record<string, any>
}
