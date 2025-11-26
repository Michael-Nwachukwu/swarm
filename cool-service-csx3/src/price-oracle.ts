/**
 * Price Oracle Agent - Multi-Source Price Aggregation
 * Fetches prices from Pyth, Chainlink, and Uniswap TWAP
 * Provides weighted price feeds with confidence scores
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  PriceData,
  PriceSource,
  Chain,
  CHAIN_IDS,
} from '../shared/types';

interface PriceOracleEnv {
  PRICE_ORACLE: DurableObjectNamespace;
  SWARM_KV: KVNamespace;
  PYTH_API_KEY?: string;
  ALCHEMY_API_KEY?: string;
}

interface PriceCacheEntry {
  priceData: PriceData;
  expiresAt: number;
}

interface AssetPriceRequest {
  asset: string; // Symbol like 'ETH', 'USDC', 'WBTC'
  chain: Chain;
}

/**
 * Price Oracle Durable Object
 * Aggregates prices from multiple sources and caches them
 */
export class PriceOracleAgent extends DurableObject<PriceOracleEnv> {
  private priceCache: Map<string, PriceCacheEntry> = new Map();
  private readonly CACHE_TTL = 60000; // 60 seconds
  private readonly CONFIDENCE_THRESHOLD = 0.8; // Minimum confidence for valid price

  constructor(ctx: DurableObjectState, env: PriceOracleEnv) {
    super(ctx, env);
  }

  /**
   * Get price for an asset with multi-source aggregation
   */
  async getPrice(asset: string, chain: Chain): Promise<PriceData> {
    const cacheKey = `${asset}-${chain}`;

    // Check cache first
    const cached = this.priceCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      console.log(`[Price Oracle] Cache hit for ${cacheKey}`);
      return cached.priceData;
    }

    console.log(`[Price Oracle] Fetching fresh price for ${asset} on ${chain}`);

    // Fetch from multiple sources in parallel (Pyth + Chainlink only - both real data)
    const [pythPrice, chainlinkPrice] = await Promise.allSettled([
      this.fetchPythPrice(asset, chain),
      this.fetchChainlinkPrice(asset, chain),
    ]);

    // Aggregate prices
    const sources: PriceSource[] = [];

    if (pythPrice.status === 'fulfilled' && pythPrice.value) {
      sources.push(pythPrice.value);
    }
    if (chainlinkPrice.status === 'fulfilled' && chainlinkPrice.value) {
      sources.push(chainlinkPrice.value);
    }

    // Calculate weighted average price
    const priceData = this.calculateWeightedPrice(asset, sources);

    // Cache the result
    this.priceCache.set(cacheKey, {
      priceData,
      expiresAt: Date.now() + this.CACHE_TTL,
    });

    // Store in KV for other agents
    await this.env.SWARM_KV.put(
      `price:${cacheKey}`,
      JSON.stringify(priceData),
      { expirationTtl: 120 } // 2 minutes
    );

    return priceData;
  }

  /**
   * Fetch price from Pyth Network
   * Pyth provides real-time price feeds for crypto assets
   */
  private async fetchPythPrice(asset: string, chain: Chain): Promise<PriceSource | null> {
    try {
      // Pyth price feed IDs (mainnet)
      const pythPriceIds: Record<string, string> = {
        'ETH': '0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
        'WETH': '0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
        'BTC': '0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
        'WBTC': '0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
        'USDC': '0xeaa020c61cc479712813461ce153894a96a6c00b21ed0cfc2798d1f9a9e9c94a',
        'USDT': '0x2b89b9dc8fdf9f34709a5b106b472f0f39bb6ca9ce04b0fd7f2e971688e2e53b',
        'DAI': '0xb0948a5e5313200c632b51bb5ca32f6de0d36e9950a942d19751e833f70dabfd',
      };

      const priceId = pythPriceIds[asset.toUpperCase()];
      if (!priceId) {
        console.log(`[Price Oracle] No Pyth price ID for ${asset}`);
        return null;
      }

      // Pyth Hermes API (price service)
      const response = await fetch(
        `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${priceId}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Pyth API error: ${response.statusText}`);
      }

      const data = await response.json() as any;
      const priceInfo = data.parsed?.[0]?.price;

      if (!priceInfo) {
        throw new Error('Invalid Pyth response format');
      }

      // Pyth returns price with exponent (e.g., price * 10^expo)
      const price = parseFloat(priceInfo.price) * Math.pow(10, priceInfo.expo);
      const confidence = parseFloat(priceInfo.conf) * Math.pow(10, priceInfo.expo);

      // Calculate confidence as a ratio (0-1)
      const confidenceRatio = Math.max(0, 1 - (confidence / price));

      return {
        name: 'pyth',
        price: price,
        confidence: confidenceRatio,
      };
    } catch (error) {
      console.error(`[Price Oracle] Pyth error for ${asset}:`, error);
      return null;
    }
  }

  /**
   * Fetch price from Chainlink
   * Using Chainlink price feeds via RPC calls
   */
  private async fetchChainlinkPrice(asset: string, chain: Chain): Promise<PriceSource | null> {
    try {
      // Chainlink price feed addresses per chain
      const chainlinkFeeds: Record<Chain, Record<string, string>> = {
        ethereum: {
          'ETH': '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419',
          'BTC': '0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c',
          'USDC': '0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6',
        },
        arbitrum: {
          'ETH': '0x639Fe6ab55C921f74e7fac1ee960C0B6293ba612',
          'BTC': '0x6ce185860a4963106506C203335A2910413708e9',
          'USDC': '0x50834F3163758fcC1Df9973b6e91f0F0F0434aD3',
        },
        base: {
          'ETH': '0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70',
          'BTC': '0x64c911996D3c6aC71f9b455B1E8E7266BcbD848F',
          'USDC': '0x7e860098F58bBFC8648a4311b374B1D669a2bc6B',
        },
        polygon: {
          'ETH': '0xF9680D99D6C9589e2a93a78A04A279e509205945',
          'BTC': '0xc907E116054Ad103354f2D350FD2514433D57F6f',
          'USDC': '0xfE4A8cc5b5B2366C1B58Bea3858e81843581b2F7',
        },
        optimism: {
          'ETH': '0x13e3Ee699D1909E989722E753853AE30b17e08c5',
          'BTC': '0xD702DD976Fb76Fffc2D3963D037dfDae5b04E593',
          'USDC': '0x16a9FA2FDa030272Ce99B29CF780dFA30361E0f3',
        },
        avalanche: {
          'ETH': '0x976B3D034E162d8bD72D6b9C989d545b839003b0',
          'BTC': '0x2779D32d5166BAaa2B2b658333bA7e6Ec0C65743',
          'USDC': '0xF096872672F44d6EBA71458D74fe67F9a77a23B9',
        },
        bsc: {
          'ETH': '0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e',
          'BTC': '0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf',
          'USDC': '0x51597f405303C4377E36123cBc172b13269EA163',
        },
      };

      const feedAddress = chainlinkFeeds[chain]?.[asset.toUpperCase()];
      if (!feedAddress) {
        console.log(`[Price Oracle] No Chainlink feed for ${asset} on ${chain}`);
        return null;
      }

      if (!this.env.ALCHEMY_API_KEY) {
        console.log(`[Price Oracle] Alchemy API key not configured, skipping Chainlink for ${asset}`);
        return null;
      }

      // Get RPC URL for the chain
      const rpcUrls: Record<Chain, string> = {
        ethereum: `https://eth-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        arbitrum: `https://arb-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        optimism: `https://opt-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        polygon: `https://polygon-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        base: `https://base-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        avalanche: `https://avax-mainnet.g.alchemy.com/v2/${this.env.ALCHEMY_API_KEY}`,
        bsc: '', // Alchemy doesn't support BSC
      };

      const rpcUrl = rpcUrls[chain];
      if (!rpcUrl) {
        console.log(`[Price Oracle] No RPC URL for chain ${chain}`);
        return null;
      }

      // Call Chainlink aggregator latestRoundData() function
      // Function signature: latestRoundData() returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)
      const latestRoundDataSelector = '0xfeaf968c'; // latestRoundData()

      const rpcPayload = {
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_call',
        params: [
          {
            to: feedAddress,
            data: latestRoundDataSelector,
          },
          'latest',
        ],
      };

      const response = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rpcPayload),
      });

      if (!response.ok) {
        throw new Error(`RPC request failed: ${response.statusText}`);
      }

      const rpcResult = await response.json() as any;

      if (rpcResult.error) {
        throw new Error(`RPC error: ${rpcResult.error.message}`);
      }

      const resultData = rpcResult.result;

      // Parse the result (ABI encoded data)
      // latestRoundData returns 5 values, we need the second one (answer/price)
      // Each value is 32 bytes (64 hex chars), starting after '0x'
      const hexData = resultData.slice(2); // Remove '0x'

      // Skip first 64 chars (roundId), take next 64 chars (answer)
      const answerHex = hexData.slice(64, 128);

      // Convert hex to decimal (price is in 8 decimals for most Chainlink feeds)
      const answerBigInt = BigInt('0x' + answerHex);
      const price = Number(answerBigInt) / 1e8; // Chainlink uses 8 decimals

      console.log(`[Price Oracle] Chainlink ${asset} on ${chain}: $${price}`);

      return {
        name: 'chainlink',
        price: price,
        confidence: 0.95, // Chainlink has high confidence
      };
    } catch (error) {
      console.error(`[Price Oracle] Chainlink error for ${asset}:`, error);
      return null;
    }
  }

  /**
   * Calculate weighted average price from multiple sources
   */
  private calculateWeightedPrice(asset: string, sources: PriceSource[]): PriceData {
    if (sources.length === 0) {
      throw new Error(`No price sources available for ${asset}`);
    }

    // Calculate weighted average based on confidence
    let totalWeight = 0;
    let weightedSum = 0;

    for (const source of sources) {
      totalWeight += source.confidence;
      weightedSum += source.price * source.confidence;
    }

    const averagePrice = weightedSum / totalWeight;
    const overallConfidence = totalWeight / sources.length; // Average confidence

    // Calculate price deviation to assess reliability
    const maxDeviation = Math.max(
      ...sources.map(s => Math.abs(s.price - averagePrice) / averagePrice)
    );

    // Reduce confidence if sources disagree significantly
    const adjustedConfidence = maxDeviation > 0.05
      ? overallConfidence * 0.7 // 5% deviation -> reduce confidence
      : overallConfidence;

    return {
      asset,
      price: averagePrice,
      sources,
      confidence: Math.min(adjustedConfidence, 1),
      timestamp: Date.now(),
    };
  }

  /**
   * Get prices for multiple assets in batch
   */
  async getBatchPrices(requests: AssetPriceRequest[]): Promise<PriceData[]> {
    const prices = await Promise.all(
      requests.map(req => this.getPrice(req.asset, req.chain))
    );
    return prices;
  }

  /**
   * Clear expired cache entries
   */
  private cleanCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.priceCache.entries()) {
      if (entry.expiresAt < now) {
        this.priceCache.delete(key);
      }
    }
  }

  /**
   * HTTP fetch handler
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/price': {
        // GET /price?asset=ETH&chain=arbitrum
        const asset = url.searchParams.get('asset');
        const chain = url.searchParams.get('chain') as Chain;

        if (!asset || !chain) {
          return Response.json({ error: 'Missing asset or chain parameter' }, { status: 400 });
        }

        try {
          const priceData = await this.getPrice(asset, chain);
          return Response.json(priceData);
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/batch': {
        // POST /batch with body: { requests: [{ asset, chain }, ...] }
        if (request.method !== 'POST') {
          return new Response('Method Not Allowed', { status: 405 });
        }

        try {
          const body = await request.json() as { requests: AssetPriceRequest[] };
          const prices = await this.getBatchPrices(body.requests);
          return Response.json({ prices });
        } catch (error) {
          return Response.json({ error: (error as Error).message }, { status: 500 });
        }
      }

      case '/cache-clear': {
        this.cleanCache();
        return Response.json({ success: true, message: 'Cache cleared' });
      }

      default:
        return new Response('Not Found', { status: 404 });
    }
  }
}
