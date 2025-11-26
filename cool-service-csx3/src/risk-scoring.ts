/**
 * Risk Scoring Agent - ML-Based Risk Assessment
 * Calculates liquidation probability using multiple risk factors
 * Provides actionable recommendations for position protection
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  LendingPosition,
  RiskScore,
  Chain,
  Protocol,
} from '../shared/types';
import {
  calculateHealthFactor,
  calculateLiquidationProbability,
  getRiskAction,
} from '../shared/utils';

interface RiskScoringEnv {
  RISK_SCORING: DurableObjectNamespace;
  PRICE_ORACLE: DurableObjectNamespace;
  SWARM_KV: KVNamespace;
}

interface RiskAnalysisRequest {
  position: LendingPosition;
  timeHorizon?: number; // Hours to predict, default 24
}

interface RiskAnalysisResult {
  position: LendingPosition;
  riskScore: RiskScore;
  recommendedAction: string;
  hedgeAmount?: number;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  timeToLiquidation?: number; // Estimated hours
}

interface MarketConditions {
  volatility: number; // 0-1 scale
  trend: 'bullish' | 'bearish' | 'neutral';
  liquidityScore: number; // 0-1 scale
  correlationFactor: number; // How correlated is collateral with debt
}

/**
 * Risk Scoring Durable Object
 * Analyzes lending positions and calculates liquidation risk
 */
export class RiskScoringAgent extends DurableObject<RiskScoringEnv> {
  constructor(ctx: DurableObjectState, env: RiskScoringEnv) {
    super(ctx, env);
  }

  /**
   * Analyze risk for a lending position
   */
  async analyzeRisk(request: RiskAnalysisRequest): Promise<RiskAnalysisResult> {
    const { position, timeHorizon = 24 } = request;

    console.log(`[Risk Scoring] Analyzing risk for position ${position.id}`);

    // Get current market conditions
    const marketConditions = await this.getMarketConditions(position);

    // Calculate liquidation probability using ML-based model
    const liquidationProb = this.calculateLiquidationProbability(
      position,
      marketConditions,
      timeHorizon
    );

    // Determine risk level
    const riskLevel = this.getRiskLevel(liquidationProb, position.healthFactor);

    // Calculate risk factors
    const riskFactors = this.calculateRiskFactors(position, marketConditions);

    // Get recommended action
    const recommendation = this.getRecommendationFromLevel(riskLevel, position);

    // Build risk score
    const riskScore: RiskScore = {
      positionId: position.id,
      score: liquidationProb * 100, // Convert to 0-100 scale
      probability: {
        oneHour: this.calculateLiquidationProbability(position, marketConditions, 1),
        fourHours: this.calculateLiquidationProbability(position, marketConditions, 4),
        twentyFourHours: liquidationProb,
      },
      recommendation: recommendation.action as any,
      factors: riskFactors,
      timestamp: Date.now(),
    };

    // Calculate time to liquidation
    const timeToLiquidation = this.estimateTimeToLiquidation(
      position,
      marketConditions
    );

    return {
      position,
      riskScore,
      recommendedAction: recommendation.action,
      hedgeAmount: recommendation.hedgeAmount,
      urgency: recommendation.urgency,
      timeToLiquidation,
    };
  }

  /**
   * Get current market conditions for the collateral asset
   */
  private async getMarketConditions(position: LendingPosition): Promise<MarketConditions> {
    // For MVP, use heuristic-based volatility
    // In production, fetch from historical price data
    const volatilityMap: Record<string, number> = {
      'ETH': 0.65,
      'WETH': 0.65,
      'BTC': 0.60,
      'WBTC': 0.60,
      'USDC': 0.02,
      'USDT': 0.02,
      'DAI': 0.05,
      'MATIC': 0.75,
      'AVAX': 0.80,
    };

    const collateralVolatility = volatilityMap[position.collateral.symbol] || 0.70;

    // Determine trend based on current price vs liquidation price
    const priceDiff = position.collateral.price - position.liquidationPrice;
    const priceMargin = priceDiff / position.collateral.price;

    let trend: 'bullish' | 'bearish' | 'neutral' = 'neutral';
    if (priceMargin > 0.15) trend = 'bullish'; // Price 15%+ above liquidation
    else if (priceMargin < 0.05) trend = 'bearish'; // Price close to liquidation

    // Liquidity score based on protocol and chain
    const liquidityScores: Record<Protocol, number> = {
      'aave-v3': 0.95,
      'compound-v3': 0.90,
      'morpho': 0.85,
      'spark': 0.80,
      'benqi': 0.75,
      'venus': 0.70,
      'euler': 0.85,
    };

    const liquidityScore = liquidityScores[position.protocol] || 0.75;

    // Correlation factor (ETH/stablecoin has low correlation)
    const isStablecoinDebt = ['USDC', 'USDT', 'DAI'].includes(position.debt.symbol);
    const correlationFactor = isStablecoinDebt ? 0.1 : 0.7;

    return {
      volatility: collateralVolatility,
      trend,
      liquidityScore,
      correlationFactor,
    };
  }

  /**
   * Calculate liquidation probability using ML-inspired model
   * Based on: Health Factor, Volatility, Time Horizon, Market Conditions
   */
  private calculateLiquidationProbability(
    position: LendingPosition,
    market: MarketConditions,
    timeHorizon: number
  ): number {
    const { healthFactor } = position;

    // Base probability from health factor
    // HF < 1.0 = liquidation, HF > 2.0 = very safe
    let baseProbability: number;
    if (healthFactor < 1.0) {
      baseProbability = 0.95; // Already at liquidation threshold
    } else if (healthFactor < 1.1) {
      baseProbability = 0.70;
    } else if (healthFactor < 1.3) {
      baseProbability = 0.40;
    } else if (healthFactor < 1.5) {
      baseProbability = 0.15;
    } else if (healthFactor < 2.0) {
      baseProbability = 0.05;
    } else {
      baseProbability = 0.01;
    }

    // Adjust for volatility (higher volatility = higher risk)
    const volatilityMultiplier = 1 + (market.volatility * 0.5);

    // Adjust for time horizon (longer time = higher cumulative risk)
    const timeMultiplier = Math.sqrt(timeHorizon / 24); // Square root for time scaling

    // Adjust for market trend
    const trendMultiplier = market.trend === 'bearish' ? 1.3 : market.trend === 'bullish' ? 0.7 : 1.0;

    // Adjust for liquidity (lower liquidity = higher risk)
    const liquidityMultiplier = 2 - market.liquidityScore; // 0.95 -> 1.05, 0.70 -> 1.30

    // Calculate final probability
    let probability = baseProbability * volatilityMultiplier * timeMultiplier * trendMultiplier * liquidityMultiplier;

    // Cap at 99%
    probability = Math.min(probability, 0.99);

    return probability;
  }

  /**
   * Determine risk level from probability and health factor
   */
  private getRiskLevel(probability: number, healthFactor: number): 'safe' | 'moderate' | 'high' | 'critical' {
    if (healthFactor < 1.1 || probability > 0.60) return 'critical';
    if (healthFactor < 1.3 || probability > 0.30) return 'high';
    if (healthFactor < 1.5 || probability > 0.10) return 'moderate';
    return 'safe';
  }

  /**
   * Calculate detailed risk factors
   */
  private calculateRiskFactors(
    position: LendingPosition,
    market: MarketConditions
  ): RiskScore['factors'] {
    return {
      healthFactor: position.healthFactor,
      priceVolatility: market.volatility,
      sentiment: market.trend === 'bullish' ? 0.8 : market.trend === 'bearish' ? 0.2 : 0.5,
      mevRisk: position.healthFactor < 1.2, // MEV risk when close to liquidation
      historicalLiquidations: 0, // Would track historical liquidations in production
    };
  }

  /**
   * Get recommended action based on risk level
   */
  private getRecommendationFromLevel(
    level: 'safe' | 'moderate' | 'high' | 'critical',
    position: LendingPosition
  ): { action: string; hedgeAmount?: number; urgency: 'low' | 'medium' | 'high' | 'critical' } {

    // Calculate hedge amount as percentage of debt
    let hedgePercentage = 0;
    let action = 'monitor';
    let urgency: 'low' | 'medium' | 'high' | 'critical' = 'low';

    if (level === 'critical') {
      hedgePercentage = 0.80; // Hedge 80% of debt
      action = 'hedge-80';
      urgency = 'critical';
    } else if (level === 'high') {
      hedgePercentage = 0.50; // Hedge 50% of debt
      action = 'hedge-50';
      urgency = 'high';
    } else if (level === 'moderate') {
      hedgePercentage = 0.30; // Hedge 30% of debt
      action = 'prepare-hedge';
      urgency = 'medium';
    } else {
      action = 'monitor';
      urgency = 'low';
    }

    const hedgeAmount = hedgePercentage > 0
      ? position.debt.amountUsd * hedgePercentage
      : undefined;

    return { action, hedgeAmount, urgency };
  }

  /**
   * Estimate time to liquidation in hours
   * Based on current health factor and expected price movement
   */
  private estimateTimeToLiquidation(
    position: LendingPosition,
    market: MarketConditions
  ): number | undefined {
    const { healthFactor, collateral, liquidationPrice } = position;

    // If already at risk, return immediate
    if (healthFactor < 1.1) return 0;

    // If very safe, return undefined (very unlikely)
    if (healthFactor > 2.0) return undefined;

    // Calculate price drop needed to reach liquidation
    const currentPrice = collateral.price;
    const priceDropNeeded = currentPrice - liquidationPrice;
    const priceDropPercent = priceDropNeeded / currentPrice;

    // Estimate based on volatility
    // Assuming normal distribution: 1 std dev = daily volatility
    const dailyVolatility = market.volatility;

    // Hours for price to drop by required amount
    // Using a simplified model: time = (% drop needed) / (hourly volatility * 2)
    const hourlyVolatility = dailyVolatility / Math.sqrt(24);
    const estimatedHours = (priceDropPercent / hourlyVolatility) / 2;

    return Math.max(1, Math.round(estimatedHours));
  }

  /**
   * Batch analyze multiple positions
   */
  async analyzeBatch(positions: LendingPosition[], timeHorizon?: number): Promise<RiskAnalysisResult[]> {
    const results = await Promise.all(
      positions.map(position => this.analyzeRisk({ position, timeHorizon }))
    );

    // Sort by risk level (critical first)
    const riskOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    return results.sort((a, b) => riskOrder[a.urgency] - riskOrder[b.urgency]);
  }

  /**
   * HTTP fetch handler
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/analyze': {
        // POST /analyze with body: { position: LendingPosition, timeHorizon?: number }
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as RiskAnalysisRequest;
          const result = await this.analyzeRisk(body);
          return Response.json(result);
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/batch': {
        // POST /batch with body: { positions: LendingPosition[], timeHorizon?: number }
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as { positions: LendingPosition[]; timeHorizon?: number };
          const results = await this.analyzeBatch(body.positions, body.timeHorizon);
          return Response.json({ results });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      default:
        return new Response('Not Found', { status: 404 });
    }
  }
}
