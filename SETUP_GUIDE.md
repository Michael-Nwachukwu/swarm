# Sentinel Swarm - Setup Guide

**Quick reference for getting started with development**

---

## ✅ What's Been Completed (Phase 1)

### Project Infrastructure
1. ✅ **NullShot CLI** installed globally (v1.0.0)
2. ✅ **Project structure** created:
   ```
   swarm/
   ├── agents/              # AI agents (Cloudflare Workers)
   │   └── master-sentinel/ # Orchestrator agent (✅ DONE)
   ├── frontend/            # Next.js dashboard (pending)
   ├── shared/              # Shared types & utilities (✅ DONE)
   │   ├── types.ts         # TypeScript interfaces
   │   └── utils.ts         # Helper functions
   └── tools/               # Dev tools & scripts
   ```

3. ✅ **Configuration files**:
   - [package.json](package.json) - Dependencies
   - [tsconfig.json](tsconfig.json) - TypeScript config
   - [wrangler.toml](wrangler.toml) - Cloudflare Workers
   - [.env.example](.env.example) - Environment template
   - [.gitignore](.gitignore) - Git ignore rules

4. ✅ **Master Sentinel Agent** (Orchestrator):
   - HTTP API endpoints for swarm management
   - Cloudflare KV integration
   - Inter-agent communication
   - Activity logging system

5. ✅ **Shared Libraries**:
   - 20+ TypeScript interfaces
   - 30+ utility functions
   - Health factor calculations
   - Risk scoring algorithms
   - Price aggregation logic

---

## 🚀 Next Steps (Start Here)

### Step 1: Install Dependencies

```bash
cd /Users/mac/Documents/projects/swarm
npm install
```

This will install:
- `@nullshot/agent-sdk` - NullShot agent runtime
- `@nullshot/ai-sdk` - AI/LLM integration
- `@thirdweb-dev/sdk` - Smart wallet SDK
- `viem` & `ethers` - Ethereum libraries
- `typescript` - TypeScript compiler
- `wrangler` - Cloudflare Workers CLI

### Step 2: Get API Keys

You'll need these API keys to proceed:

#### Required for Phase 2 (Watcher Agent)
1. **TheGraph API Key**
   - Sign up: https://thegraph.com/studio/
   - Create API key
   - Copy to `.env`

2. **Covalent API Key**
   - Sign up: https://www.covalenthq.com/platform/
   - Get free tier key (100k credits)
   - Copy to `.env`

3. **Thirdweb Client ID & Secret**
   - Sign up: https://thirdweb.com/dashboard
   - Create project
   - Get client ID & secret key
   - Copy to `.env`

#### Optional (Can add later)
4. **OpenAI API Key** - For LLM-powered agents ($5 free credit)
5. **Cloudflare Account** - For deployment (free tier)
6. **Telegram Bot Token** - For notifications (create via @BotFather)

### Step 3: Set Up Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and fill in your API keys:

```env
# Required for Phase 2
GRAPH_API_KEY=your_graph_api_key_here
COVALENT_API_KEY=your_covalent_api_key_here
THIRDWEB_CLIENT_ID=your_client_id_here
THIRDWEB_SECRET_KEY=your_secret_key_here

# Optional (add later)
OPENAI_API_KEY=your_openai_api_key_here
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
```

### Step 4: Create Cloudflare KV Namespace (For Deployment)

```bash
# Login to Cloudflare
wrangler login

# Create KV namespace for production
wrangler kv:namespace create SWARM_KV

# Create KV namespace for preview/dev
wrangler kv:namespace create SWARM_KV --preview
```

Copy the generated IDs to [wrangler.toml](wrangler.toml):

```toml
[[kv_namespaces]]
binding = "SWARM_KV"
id = "your-kv-namespace-id-here"          # Production ID
preview_id = "your-preview-kv-namespace-id-here"  # Preview ID
```

### Step 5: Set Cloudflare Secrets (For Deployment)

```bash
# Set secrets (won't be in git)
wrangler secret put THIRDWEB_CLIENT_ID
wrangler secret put THIRDWEB_SECRET_KEY
wrangler secret put GRAPH_API_KEY
wrangler secret put COVALENT_API_KEY
wrangler secret put OPENAI_API_KEY
```

---

## 🛠️ Development Workflow

### Run Locally

```bash
# Start local development server
npm run dev

# Or use NullShot CLI directly
nullshot dev
```

This starts:
- Master Sentinel agent on `http://localhost:8787`
- Hot reload on file changes
- Local KV storage simulation

### Test API Endpoints

```bash
# Test Master Sentinel health check
curl http://localhost:8787/api/swarm/status?walletAddress=0x742d35Cc6634C0532925a3b844Bc454e4438f44e

# Create a swarm (example)
curl -X POST http://localhost:8787/api/swarm/create \
  -H "Content-Type: application/json" \
  -d '{
    "walletAddress": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
    "chainId": 8453,
    "preferences": {
      "maxProtectionFee": 0.003,
      "riskTolerance": "balanced",
      "notificationChannels": ["telegram"]
    },
    "sessionKey": {
      "address": "0x...",
      "permissions": ["execute-hedge"],
      "maxAmount": "100000000000000000",
      "expiresAt": 1735776000,
      "approved": true
    }
  }'
```

### Deploy to Production

```bash
# Build and deploy to Cloudflare Workers
npm run deploy

# Or use wrangler directly
wrangler deploy
```

Your agent will be live at: `https://sentinel-swarm.your-subdomain.workers.dev`

---

## 📋 Phase 2: Building the Watcher Agent

**Goal**: Create an agent that scans lending positions on multiple chains

### Tasks
1. Create `agents/watcher/index.ts` (main Watcher agent)
2. Create `agents/watcher/integrations/thegraph.ts` (TheGraph queries)
3. Create `agents/watcher/integrations/covalent.ts` (Covalent API)
4. Create `agents/watcher/protocols/aave.ts` (Aave V3 parser)
5. Create `agents/watcher/protocols/compound.ts` (Compound V3 parser)

### Key Files to Create

#### 1. Watcher Agent (`agents/watcher/index.ts`)
- Cloudflare Worker with cron trigger (every 60 seconds)
- Fetch user config from KV
- Query TheGraph subgraphs for positions
- Calculate health factors
- Store positions in KV
- Trigger Master Sentinel if risk detected

#### 2. TheGraph Integration (`agents/watcher/integrations/thegraph.ts`)
- Query Aave V3 subgraph:
  ```graphql
  query GetUserPositions($userAddress: String!) {
    userReserves(where: { user: $userAddress }) {
      reserve {
        symbol
        liquidationThreshold
        price
      }
      currentATokenBalance
      currentStableDebt
      currentVariableDebt
    }
  }
  ```

#### 3. Covalent Integration (`agents/watcher/integrations/covalent.ts`)
- Fallback data source for chains without TheGraph
- API: `https://api.covalenthq.com/v1/{chainId}/address/{address}/balances_v2/`

### Testing Strategy
1. Test with real wallet on **Base testnet** (Sepolia)
2. Deposit small amount in Aave V3 Base testnet
3. Verify Watcher detects position
4. Verify health factor calculation matches Aave UI

---

## 🎯 Development Phases

### Phase 1: Infrastructure (✅ DONE)
- [x] Project setup
- [x] Master Sentinel agent
- [x] Shared types & utils

### Phase 2: Core Agents (🚧 NEXT - 2-3 days)
- [ ] Watcher agent (TheGraph + Covalent)
- [ ] Price Oracle agent (Pyth + Chainlink + TWAP)
- [ ] Test on Base testnet

### Phase 3: Risk Intelligence (2-3 days)
- [ ] Sentiment & MEV agent
- [ ] Risk Scoring agent (ML model)
- [ ] Test with historical data

### Phase 4: Edenlayer MCP (2-3 days)
- [ ] Mock external hedge agent
- [ ] Hedge Discovery agent
- [ ] x402 payment integration

### Phase 5: Execution & Notifications (2-3 days)
- [ ] Execution agent (Thirdweb session keys)
- [ ] Base DEX integration (Aerodrome)
- [ ] Telegram notifications
- [ ] End-to-end testing

### Phase 6: Frontend & Demo (3-4 days)
- [ ] Next.js frontend
- [ ] Onboarding flow
- [ ] Dashboard
- [ ] Demo video
- [ ] Hackathon submission

**Total Timeline**: 2-3 weeks

---

## 📚 Useful Resources

### NullShot Framework
- Docs: https://nullshot.ai/en/docs
- GitHub: https://github.com/null-shot/typescript-agent-framework
- Examples: Check `examples/` in NullShot repo

### TheGraph
- Docs: https://thegraph.com/docs
- Aave V3 Subgraph: https://thegraph.com/explorer/subgraphs/...
- GraphQL Playground: https://thegraph.com/studio

### Cloudflare Workers
- Docs: https://developers.cloudflare.com/workers
- KV Storage: https://developers.cloudflare.com/kv
- Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers

### Thirdweb
- Docs: https://thirdweb.com/docs
- Smart Wallets: https://thirdweb.com/smart-wallet
- Session Keys: https://thirdweb.com/session-keys

---

## 🐛 Troubleshooting

### Issue: "Module not found: @nullshot/agent-sdk"
**Solution**: Run `npm install` to install dependencies

### Issue: "Wrangler command not found"
**Solution**: Run `npm install -g wrangler` or use `npx wrangler`

### Issue: "KV namespace not found"
**Solution**: Create KV namespace with `wrangler kv:namespace create SWARM_KV`

### Issue: "API key invalid"
**Solution**: Check `.env` file and verify API keys are correct

### Issue: "CORS error when calling from frontend"
**Solution**: Check CORS headers in [agents/master-sentinel/index.ts](agents/master-sentinel/index.ts)

---

## 💡 Tips

1. **Use free tiers**: All services have generous free tiers for development
2. **Test on testnet first**: Use Base Sepolia testnet before mainnet
3. **Log everything**: Use `console.log()` liberally during development
4. **Check KV storage**: Use `wrangler kv:key list --namespace-id=<id>` to debug
5. **Monitor Workers logs**: `wrangler tail` shows live logs from deployed workers
6. **Version control**: Commit frequently to track progress

---

## 🚀 Ready to Build!

You now have everything set up to start building the Watcher agent.

**Next command to run**:

```bash
npm install
```

Then proceed to Phase 2: Build the Watcher Agent!

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for detailed progress tracking.

---

**Need help?** Check the troubleshooting section or open an issue on GitHub.

Good luck with the hackathon! 🏆
