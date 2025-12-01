/**
 * DeFi Data Client - Fetch real lending positions from DeFi protocols
 *
 * Uses Aave V3 Official GraphQL API + TheGraph for other protocols
 */

import type { LendingPosition, Chain, Protocol } from '../shared/types';

interface TheGraphEnv {
  GRAPH_API_KEY?: string;
}

// Aave V3 Official GraphQL API
const AAVE_GRAPHQL_API = 'https://api.v3.aave.com/graphql';

// Chain ID mapping for Aave API
const AAVE_CHAIN_IDS: Record<string, number> = {
  ethereum: 1,
  base: 8453,
  arbitrum: 42161,
  optimism: 10,
  polygon: 137,
  avalanche: 43114,
  // Note: Ethereum Sepolia (11155111) is NOT supported by Aave official API
  // Only Base Sepolia is available for testnet
  sepolia: 84532, // Base Sepolia for testnet
};

// Aave V3 Pool addresses per chain
const AAVE_POOL_ADDRESSES: Record<number, string> = {
  1: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2', // Ethereum
  8453: '0xA238Dd80C259a72e81d7e4664a9801593F98d1c5', // Base
  42161: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', // Arbitrum
  10: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', // Optimism
  137: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', // Polygon
  43114: '0x794a61358D6845594F94dc1DB02A252b5b4814aD', // Avalanche
  84532: '0x8bAB6d1b75f19e9eD9fCe8b9BD338844fF79aE27', // Base Sepolia
};

// TheGraph subgraph URLs (for non-Aave protocols)
const SUBGRAPH_URLS: Record<string, string> = {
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
  async fetchUserPositions(walletAddress: string, includeTestnets = true): Promise<LendingPosition[]> {
    const positions: LendingPosition[] = [];

    // Fetch Aave V3 positions across ALL supported chains using official API
    const aavePositions = await this.fetchAaveV3Positions(walletAddress, includeTestnets);
    positions.push(...aavePositions);

    // Query Compound V3 on Base
    const compoundBase = await this.fetchCompoundPositions(walletAddress, 'base');
    positions.push(...compoundBase);

    // Query Compound V3 on Ethereum
    const compoundEthereum = await this.fetchCompoundPositions(walletAddress, 'ethereum');
    positions.push(...compoundEthereum);

    return positions;
  }

  /**
   * Fetch Aave V3 positions using official Aave GraphQL API
   */
  private async fetchAaveV3Positions(walletAddress: string, includeTestnets: boolean): Promise<LendingPosition[]> {
    const chains = includeTestnets
      ? ['ethereum', 'arbitrum', 'base', 'optimism', 'polygon', 'sepolia']
      : ['ethereum', 'arbitrum', 'base', 'optimism', 'polygon'];

    // Correct Aave API query structure with request parameter
    const suppliesQuery = `
      query UserSupplies($request: UserSuppliesRequest!) {
        userSupplies(request: $request) {
          currency {
            symbol
            address
            decimals
            name
          }
          balance {
            amount {
              value
            }
            usd
          }
          apy {
            value
          }
          isCollateral
        }
      }
    `;

    const borrowsQuery = `
      query UserBorrows($request: UserBorrowsRequest!) {
        userBorrows(request: $request) {
          currency {
            symbol
            address
            decimals
            name
          }
          balance {
            amount {
              value
            }
            usd
          }
          apy {
            value
          }
        }
      }
    `;

    const marketStateQuery = `
      query UserMarketState($request: UserMarketStateRequest!) {
        userMarketState(request: $request) {
          healthFactor {
            value
          }
        }
      }
    `;

    try {
      const allPositions: any[] = [];

      // Query each chain separately
      for (const chain of chains) {
        const chainId = AAVE_CHAIN_IDS[chain];
        const poolAddress = AAVE_POOL_ADDRESSES[chainId];

        if (!chainId || !poolAddress) {
          console.log(`[Aave API] No pool address for ${chain} (${chainId})`);
          continue;
        }

        // Fetch supplies
        const suppliesResponse = await fetch(AAVE_GRAPHQL_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: suppliesQuery,
            variables: {
              request: {
                markets: [{ address: poolAddress, chainId: chainId }],
                user: walletAddress,
                collateralsOnly: false,
                orderBy: { balance: 'DESC' }
              }
            },
          }),
        });

        if (!suppliesResponse.ok) {
          console.error(`[Aave API] Supplies fetch failed for ${chain}:`, suppliesResponse.statusText);
          continue;
        }

        const suppliesData = await suppliesResponse.json() as any;

        // Log response for debugging
        console.log(`[Aave API] Supplies for ${chain}:`, JSON.stringify(suppliesData, null, 2));

        if (suppliesData.errors) {
          console.error(`[Aave API] Supplies errors for ${chain}:`, suppliesData.errors);
          continue;
        }

        // Fetch borrows
        const borrowsResponse = await fetch(AAVE_GRAPHQL_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: borrowsQuery,
            variables: {
              request: {
                markets: [{ address: poolAddress, chainId: chainId }],
                user: walletAddress,
                orderBy: { balance: 'DESC' }
              }
            },
          }),
        });

        const borrowsData = await borrowsResponse.json() as any;
        console.log(`[Aave API] Borrows for ${chain}:`, JSON.stringify(borrowsData, null, 2));

        const supplies = suppliesData.data?.userSupplies || [];
        const borrows = borrowsData.data?.userBorrows || [];

        console.log(`[Aave API] ${chain}: ${supplies.length} supplies, ${borrows.length} borrows`);

        if (supplies.length > 0 || borrows.length > 0) {
          // Fetch health factor if user has borrows
          let healthFactor = '999';
          if (borrows.length > 0) {
            const stateResponse = await fetch(AAVE_GRAPHQL_API, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: marketStateQuery,
                variables: {
                  request: {
                    market: poolAddress,
                    user: walletAddress,
                    chainId: chainId
                  }
                },
              }),
            });

            const stateData = await stateResponse.json() as any;
            healthFactor = stateData.data?.userMarketState?.healthFactor?.value || '999';
          }

          allPositions.push({
            chainId: chainId,
            chain: chain,
            supplyPositions: supplies,
            borrowPositions: borrows,
            healthFactor: healthFactor,
          });
        }
      }

      if (allPositions.length === 0) {
        console.log(`[Aave API] No positions found for ${walletAddress}`);
        return [];
      }

      // Transform Aave API response to our format
      return this.transformAaveV3Positions(allPositions, walletAddress);
    } catch (error) {
      console.error(`[Aave API] Error fetching positions:`, error);
      return [];
    }
  }

  /**
   * Transform Aave V3 API response to our LendingPosition format
   */
  private transformAaveV3Positions(chainPositions: any[], walletAddress: string): LendingPosition[] {
    const positions: LendingPosition[] = [];

    for (const chainData of chainPositions) {
      const { chainId, supplyPositions, borrowPositions, healthFactor } = chainData;

      // Get chain name from chainId
      const chain = Object.keys(AAVE_CHAIN_IDS).find(
        key => AAVE_CHAIN_IDS[key] === chainId
      ) as Chain || 'ethereum';

      // Create positions for supply + borrow combinations, or supply-only if no borrows
      if (supplyPositions.length > 0) {
        if (borrowPositions.length > 0) {
          // User has both supply and borrow - create position for each debt
          const primaryCollateral = supplyPositions[0];
          borrowPositions.forEach((debt: any) => {
            const collateralAmount = parseFloat(primaryCollateral.balance.amount.value);
            const collateralUsd = primaryCollateral.balance.usd;
            const debtAmount = parseFloat(debt.balance.amount.value);
            const debtUsd = debt.balance.usd;

            const position: LendingPosition = {
              id: `aave-v3-${chain}-${walletAddress}-${Date.now()}`,
              userAddress: walletAddress,
              protocol: 'aave-v3',
              chain,
              collateral: {
                symbol: primaryCollateral.currency.symbol,
                address: primaryCollateral.currency.address,
                amount: primaryCollateral.balance.amount.value,
                amountUsd: collateralUsd,
                price: collateralAmount > 0 ? collateralUsd / collateralAmount : 0,
              },
              debt: {
                symbol: debt.currency.symbol,
                address: debt.currency.address,
                amount: debt.balance.amount.value,
                amountUsd: debtUsd,
                price: debtAmount > 0 ? debtUsd / debtAmount : 0,
              },
              healthFactor: parseFloat(healthFactor) || 999,
              liquidationPrice: this.calculateLiquidationPrice(
                collateralUsd,
                debtUsd,
                collateralAmount
              ),
              timestamp: Date.now(),
            };

            positions.push(position);
          });
        } else {
          // User only has supply positions (no borrows yet)
          supplyPositions.forEach((supply: any) => {
            const supplyAmount = parseFloat(supply.balance.amount.value);
            const supplyUsd = supply.balance.usd;

            const position: LendingPosition = {
              id: `aave-v3-${chain}-${walletAddress}-${Date.now()}`,
              userAddress: walletAddress,
              protocol: 'aave-v3',
              chain,
              collateral: {
                symbol: supply.currency.symbol,
                address: supply.currency.address,
                amount: supply.balance.amount.value,
                amountUsd: supplyUsd,
                price: supplyAmount > 0 ? supplyUsd / supplyAmount : 0,
              },
              debt: {
                symbol: 'NONE',
                address: '0x0000000000000000000000000000000000000000',
                amount: '0',
                amountUsd: 0,
                price: 0,
              },
              healthFactor: 999, // No debt = maximum health
              liquidationPrice: 0, // No liquidation risk without debt
              timestamp: Date.now(),
            };

            positions.push(position);
          });
        }
      }
    }

    console.log(`[Aave API] Found ${positions.length} positions for ${walletAddress}`);
    return positions;
  }

  /**
   * Calculate liquidation price for a position
   */
  private calculateLiquidationPrice(collateralUsd: number, debtUsd: number, collateralAmount: number): number {
    const liquidationThreshold = 0.825; // 82.5% typical for Aave
    if (collateralAmount === 0) return 0;

    // Price at which HF = 1.0
    return (debtUsd / liquidationThreshold) / collateralAmount;
  }

  /**
   * Transform Aave position data from TheGraph to our format (legacy, not used for Aave V3)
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
      // Use the unified Aave V3 API instead of per-chain queries
      return this.fetchAaveV3Positions(walletAddress, true);
    } else if (protocol === 'compound-v3') {
      return this.fetchCompoundPositions(walletAddress, chain);
    }

    // Other protocols not yet supported
    return [];
  }
}
