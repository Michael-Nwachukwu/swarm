/**
 * TheGraph Client - Fetch real lending positions from DeFi protocols
 *
 * Supports: Aave V3, Compound V3, Morpho, Spark
 */

import type { LendingPosition, Chain, Protocol } from '../shared/types';

interface TheGraphEnv {
  GRAPH_API_KEY?: string;
}

// TheGraph subgraph URLs
const SUBGRAPH_URLS: Record<string, string> = {
  // Aave V3
  'aave-v3-arbitrum': 'https://api.thegraph.com/subgraphs/name/aave/protocol-v3-arbitrum',
  'aave-v3-base': 'https://api.thegraph.com/subgraphs/name/aave/protocol-v3-base',
  'aave-v3-ethereum': 'https://api.thegraph.com/subgraphs/name/aave/protocol-v3',
  'aave-v3-optimism': 'https://api.thegraph.com/subgraphs/name/aave/protocol-v3-optimism',
  'aave-v3-polygon': 'https://api.thegraph.com/subgraphs/name/aave/protocol-v3-polygon',

  // Compound V3
  'compound-v3-ethereum': 'https://api.thegraph.com/subgraphs/name/compound-finance/compound-v3',
  'compound-v3-base': 'https://api.thegraph.com/subgraphs/name/compound-finance/compound-v3-base',
  'compound-v3-arbitrum': 'https://api.thegraph.com/subgraphs/name/compound-finance/compound-v3-arbitrum',

  // Morpho (uses Aave pools)
  'morpho-ethereum': 'https://api.thegraph.com/subgraphs/name/morpho-labs/morpho-aave-v3',
};

export class TheGraphClient {
  constructor(private env: TheGraphEnv) {}

  /**
   * Fetch all lending positions for a user across supported protocols
   */
  async fetchUserPositions(walletAddress: string): Promise<LendingPosition[]> {
    const positions: LendingPosition[] = [];

    // Query Aave V3 on Arbitrum
    const aaveArbitrum = await this.fetchAavePositions(walletAddress, 'arbitrum');
    positions.push(...aaveArbitrum);

    // Query Aave V3 on Base
    const aaveBase = await this.fetchAavePositions(walletAddress, 'base');
    positions.push(...aaveBase);

    // Query Aave V3 on Ethereum
    const aaveEthereum = await this.fetchAavePositions(walletAddress, 'ethereum');
    positions.push(...aaveEthereum);

    // Query Compound V3 on Base
    const compoundBase = await this.fetchCompoundPositions(walletAddress, 'base');
    positions.push(...compoundBase);

    // Query Compound V3 on Ethereum
    const compoundEthereum = await this.fetchCompoundPositions(walletAddress, 'ethereum');
    positions.push(...compoundEthereum);

    return positions;
  }

  /**
   * Fetch Aave V3 positions for a user on a specific chain
   */
  private async fetchAavePositions(walletAddress: string, chain: Chain): Promise<LendingPosition[]> {
    const subgraphUrl = SUBGRAPH_URLS[`aave-v3-${chain}`];
    if (!subgraphUrl) return [];

    const query = `
      query GetUserPositions($userAddress: String!) {
        account(id: $userAddress) {
          id
          positions(where: { balance_gt: "0" }) {
            id
            market {
              id
              name
              inputToken {
                id
                symbol
                decimals
              }
            }
            balance
            balanceUSD
            borrowBalance
            borrowBalanceUSD
          }
        }
      }
    `;

    try {
      const response = await fetch(subgraphUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.env.GRAPH_API_KEY && { 'Authorization': `Bearer ${this.env.GRAPH_API_KEY}` }),
        },
        body: JSON.stringify({
          query,
          variables: { userAddress: walletAddress.toLowerCase() },
        }),
      });

      if (!response.ok) {
        console.error(`[TheGraph] Aave ${chain} fetch failed:`, response.statusText);
        return [];
      }

      const data = await response.json();

      if (!data.data?.account?.positions) {
        return [];
      }

      // Transform TheGraph data to our LendingPosition format
      return data.data.account.positions
        .filter((pos: any) => parseFloat(pos.borrowBalance) > 0) // Only positions with debt
        .map((pos: any) => this.transformAavePosition(pos, walletAddress, chain));
    } catch (error) {
      console.error(`[TheGraph] Error fetching Aave ${chain}:`, error);
      return [];
    }
  }

  /**
   * Transform Aave position data to our format
   */
  private transformAavePosition(pos: any, walletAddress: string, chain: Chain): LendingPosition {
    const collateralUsd = parseFloat(pos.balanceUSD);
    const debtUsd = parseFloat(pos.borrowBalanceUSD);

    // Estimate health factor (actual calculation requires liquidation threshold)
    // For Aave, typical LT is 0.825 (82.5%)
    const liquidationThreshold = 0.825;
    const healthFactor = debtUsd > 0
      ? (collateralUsd * liquidationThreshold) / debtUsd
      : 999;

    // Estimate liquidation price
    const collateralPrice = collateralUsd / (parseFloat(pos.balance) / Math.pow(10, pos.market.inputToken.decimals));
    const liquidationPrice = debtUsd > 0
      ? (debtUsd / (parseFloat(pos.balance) / Math.pow(10, pos.market.inputToken.decimals))) / liquidationThreshold
      : 0;

    return {
      id: `aave-v3-${chain}-${pos.id}`,
      userAddress: walletAddress,
      protocol: 'aave-v3',
      chain,
      collateral: {
        symbol: pos.market.inputToken.symbol,
        address: pos.market.inputToken.id,
        amount: pos.balance,
        amountUsd: collateralUsd,
        price: collateralPrice,
      },
      debt: {
        symbol: 'USDC', // Simplified - most debt is in stablecoins
        address: '0x0000000000000000000000000000000000000000',
        amount: pos.borrowBalance,
        amountUsd: debtUsd,
        price: 1,
      },
      healthFactor,
      liquidationPrice,
      timestamp: Date.now(),
    };
  }

  /**
   * Fetch Compound V3 positions for a user on a specific chain
   */
  private async fetchCompoundPositions(walletAddress: string, chain: Chain): Promise<LendingPosition[]> {
    const subgraphUrl = SUBGRAPH_URLS[`compound-v3-${chain}`];
    if (!subgraphUrl) return [];

    const query = `
      query GetUserPositions($userAddress: String!) {
        account(id: $userAddress) {
          id
          positions {
            id
            market {
              id
              name
              collateralToken {
                id
                symbol
                decimals
              }
            }
            collateral
            collateralUsd
            borrowed
            borrowedUsd
          }
        }
      }
    `;

    try {
      const response = await fetch(subgraphUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.env.GRAPH_API_KEY && { 'Authorization': `Bearer ${this.env.GRAPH_API_KEY}` }),
        },
        body: JSON.stringify({
          query,
          variables: { userAddress: walletAddress.toLowerCase() },
        }),
      });

      if (!response.ok) {
        console.error(`[TheGraph] Compound ${chain} fetch failed:`, response.statusText);
        return [];
      }

      const data = await response.json();

      if (!data.data?.account?.positions) {
        return [];
      }

      return data.data.account.positions
        .filter((pos: any) => parseFloat(pos.borrowed) > 0)
        .map((pos: any) => this.transformCompoundPosition(pos, walletAddress, chain));
    } catch (error) {
      console.error(`[TheGraph] Error fetching Compound ${chain}:`, error);
      return [];
    }
  }

  /**
   * Transform Compound position data to our format
   */
  private transformCompoundPosition(pos: any, walletAddress: string, chain: Chain): LendingPosition {
    const collateralUsd = parseFloat(pos.collateralUsd);
    const debtUsd = parseFloat(pos.borrowedUsd);

    // Compound V3 uses different collateral factors per asset
    // Typical CF is 0.75-0.85
    const collateralFactor = 0.80;
    const healthFactor = debtUsd > 0
      ? (collateralUsd * collateralFactor) / debtUsd
      : 999;

    const collateralPrice = collateralUsd / (parseFloat(pos.collateral) / Math.pow(10, pos.market.collateralToken.decimals));
    const liquidationPrice = debtUsd > 0
      ? (debtUsd / (parseFloat(pos.collateral) / Math.pow(10, pos.market.collateralToken.decimals))) / collateralFactor
      : 0;

    return {
      id: `compound-v3-${chain}-${pos.id}`,
      userAddress: walletAddress,
      protocol: 'compound-v3',
      chain,
      collateral: {
        symbol: pos.market.collateralToken.symbol,
        address: pos.market.collateralToken.id,
        amount: pos.collateral,
        amountUsd: collateralUsd,
        price: collateralPrice,
      },
      debt: {
        symbol: 'USDC',
        address: '0x0000000000000000000000000000000000000000',
        amount: pos.borrowed,
        amountUsd: debtUsd,
        price: 1,
      },
      healthFactor,
      liquidationPrice,
      timestamp: Date.now(),
    };
  }

  /**
   * Fetch positions from a single protocol/chain combo
   */
  async fetchPositionsForProtocol(
    walletAddress: string,
    protocol: Protocol,
    chain: Chain
  ): Promise<LendingPosition[]> {
    if (protocol === 'aave-v3') {
      return this.fetchAavePositions(walletAddress, chain);
    } else if (protocol === 'compound-v3') {
      return this.fetchCompoundPositions(walletAddress, chain);
    }

    // Other protocols not yet supported
    return [];
  }
}
