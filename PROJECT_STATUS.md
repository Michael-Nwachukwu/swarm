# Sentinel Swarm - Project Status

**Last Updated**: November 22, 2025

## ✅ Completed (Phase 1 - Infrastructure)

### 1. Project Structure
- ✅ NullShot CLI installed (v1.0.0)
- ✅ Project directories created (`agents/`, `frontend/`, `shared/`, `tools/`)
- ✅ TypeScript configuration ([tsconfig.json](tsconfig.json))
- ✅ Package.json with all dependencies ([package.json](package.json))
- ✅ Cloudflare Workers configuration ([wrangler.toml](wrangler.toml))

### 2. Environment Setup
- ✅ Environment variables template created ([.env.example](.env.example))
- ✅ API keys documentation (15+ services mapped)
- ✅ RPC endpoints for 6 chains (Ethereum, Base, Arbitrum, Optimism, Polygon, Avalanche)

### 3. Shared Libraries
- ✅ **Type definitions** ([shared/types.ts](shared/types.ts))
  - 20+ TypeScript interfaces
  - All agent communication types
  - DeFi position structures
  - MCP protocol types (x402)
  - Risk scoring models

- ✅ **Utility functions** ([shared/utils.ts](shared/utils.ts))
  - Health factor calculations
  - Price volatility calculations
  - Liquidation probability (simple ML model)
  - Risk scoring algorithms
  - Chain utilities
  - Financial calculations
  - Time/formatting helpers
  - Error handling (retry with backoff)

### 4. Master Sentinel Agent
- ✅ **Core orchestrator** ([agents/master-sentinel/index.ts](agents/master-sentinel/index.ts))
  - ✅ HTTP API endpoints:
    - `POST /api/swarm/create` - Onboard new users
    - `GET /api/swarm/status` - Get swarm status & positions
    - `POST /api/swarm/deactivate` - Deactivate swarm
    - `GET /api/swarm/logs` - Get activity logs
    - `GET /api/swarm/stats` - Get swarm statistics
    - `POST /agent/message` - Inter-agent communication
  - ✅ Cloudflare KV integration for state storage
  - ✅ CORS headers for frontend access
  - ✅ Activity logging system
  - ✅ Swarm instance management (one per wallet)

---

## 🚧 In Progress (Phase 2 - Core Agents)

### Watcher Agent
**Status**: Starting now
**Files to create**:
- `agents/watcher/index.ts` - Main Watcher agent
- `agents/watcher/integrations/thegraph.ts` - TheGraph subgraph queries
- `agents/watcher/integrations/covalent.ts` - Covalent API integration
- `agents/watcher/protocols/aave.ts` - Aave V3 position parsing
- `agents/watcher/protocols/compound.ts` - Compound V3 position parsing

**Tasks**:
1. Integrate TheGraph SDK for Aave V3 subgraphs (Ethereum, Arbitrum, Polygon, Base)
2. Integrate Covalent API for fallback data
3. Parse lending positions and calculate health factors
4. Store positions in Cloudflare KV
5. Trigger swarm when health factor < threshold

---

## 📋 Next Steps (Phase 2-6)

### Phase 2: Core Agents (Estimated: 2-3 days)
- [ ] Complete Watcher agent
- [ ] Build Price Oracle agent (Pyth + Chainlink + Uniswap TWAP)
- [ ] Test position monitoring on Base testnet

### Phase 3: Risk Intelligence (Estimated: 2-3 days)
- [ ] Build Sentiment & MEV agent (Twitter + Blocknative)
- [ ] Build Risk Scoring agent (ML model)
- [ ] Test risk scoring with historical data

### Phase 4: Edenlayer MCP Integration (Estimated: 2-3 days)
- [ ] Create mock external hedge agent (for testing)
- [ ] Build Hedge Discovery agent
- [ ] Implement x402 payment protocol
- [ ] Test agent discovery and micro-payments

### Phase 5: Execution & Notifications (Estimated: 2-3 days)
- [ ] Build Execution agent (Thirdweb session keys)
- [ ] Integrate Base DEX (Aerodrome or Uniswap V3)
- [ ] Integrate Arbitrum GMX (fallback)
- [ ] Build Telegram notification bot
- [ ] End-to-end testing

### Phase 6: Frontend & Demo (Estimated: 3-4 days)
- [ ] Create Next.js frontend with Thirdweb Connect
- [ ] Build onboarding flow (5-step wizard)
- [ ] Build dashboard (positions table + activity log)
- [ ] Add celebration animations (confetti + memes)
- [ ] Create landing page
- [ ] Deploy to Cloudflare Pages
- [ ] Record 3-minute demo video
- [ ] Submit to NullShot Hacks

---

## 🎯 Current Goal

**Complete Phase 2** (Master Sentinel + Watcher) to demonstrate:
1. User can onboard via API
2. Watcher scans positions on 3+ chains
3. Health factors calculated correctly
4. Logs streamed to dashboard

**Target Completion**: November 24, 2025

---

## 🏗️ Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER (Frontend)                          │
│                  sentinel-swarm.nullshot.app                    │
└────────────┬────────────────────────────────────────────────────┘
             │
             │ HTTP API
             │
┌────────────▼────────────────────────────────────────────────────┐
│                   MASTER SENTINEL AGENT                         │
│                  (Cloudflare Worker)                            │
│  • Orchestrates swarm                                           │
│  • Manages user configs (KV storage)                            │
│  • Routes messages between agents                               │
└─────┬──────┬──────┬──────┬──────┬──────┬──────────────────────┘
      │      │      │      │      │      │
      │      │      │      │      │      │
┌─────▼──┐ ┌─▼───┐ ┌─▼──┐ ┌─▼──┐ ┌─▼──┐ ┌─▼──────┐
│ Watcher│ │Price│ │Sent│ │Risk│ │Hedge│ │Execution│
│        │ │Oracle│ │MEV │ │Score│ │Disc│ │        │
│ • Scan │ │     │ │    │ │    │ │    │ │ • Hedge │
│ chains │ │Multi│ │Twit│ │ ML │ │Eden│ │ • Thirdweb│
│ • Aave │ │-src │ │Blok│ │Model│ │layer│ │ • Base  │
│ • Comp │ │Price│ │MEV │ │    │ │MCP │ │ • GMX   │
└────────┘ └─────┘ └────┘ └────┘ └────┘ └─────────┘
     │         │      │      │      │         │
     │         │      │      │      │         │
     └─────────┴──────┴──────┴──────┴─────────┘
                       │
                       │ Triggers when risk detected
                       │
              ┌────────▼────────┐
              │  NOTIFICATION   │
              │  • Telegram     │
              │  • Push Protocol│
              └─────────────────┘
```

---

## 📊 Tech Stack Summary

| Component | Technology | Status |
|-----------|-----------|--------|
| **Agent Runtime** | NullShot TypeScript Framework | ✅ Set up |
| **Serverless Platform** | Cloudflare Workers | ✅ Configured |
| **Storage** | Cloudflare KV | ✅ Configured |
| **Smart Wallets** | Thirdweb SDK | ⏳ Pending |
| **Frontend** | Next.js 14 | ⏳ Pending |
| **Multi-Chain Data** | TheGraph + Covalent | 🚧 In progress |
| **Price Feeds** | Pyth + Chainlink | ⏳ Pending |
| **Agent Discovery** | Edenlayer MCP | ⏳ Pending |
| **Payments** | x402 Protocol (USDC on Base) | ⏳ Pending |
| **Execution** | Base (Aerodrome) + GMX | ⏳ Pending |
| **Notifications** | Telegram Bot API | ⏳ Pending |

---

## 🔑 Required API Keys (To Get Before Testing)

### High Priority (Needed for Phase 2)
1. **TheGraph API Key** - [Get here](https://thegraph.com/studio/apikeys/)
2. **Covalent API Key** - [Get here](https://www.covalenthq.com/platform/)
3. **Thirdweb Client ID** - [Get here](https://thirdweb.com/dashboard)

### Medium Priority (Needed for Phase 3-4)
4. **Pyth Network** - No API key, just RPC endpoints
5. **OpenAI API Key** - For NullShot agents ($5 free credit)
6. **Twitter API** or Nitter instance (free scraping)
7. **Blocknative API Key** - [Get here](https://www.blocknative.com/)

### Low Priority (Needed for Phase 5-6)
8. **Telegram Bot Token** - Create via @BotFather
9. **Cloudflare Account** - [Sign up](https://dash.cloudflare.com/)
10. **Edenlayer Agent ID** - [Register](https://edenlayer.com/)

---

## 📝 Installation Instructions

### 1. Clone and Install Dependencies
```bash
cd /Users/mac/Documents/projects/swarm
npm install
```

### 2. Set Up Environment Variables
```bash
cp .env.example .env
# Edit .env and fill in your API keys
```

### 3. Create Cloudflare KV Namespace
```bash
wrangler login
wrangler kv:namespace create SWARM_KV
wrangler kv:namespace create SWARM_KV --preview
# Copy the IDs to wrangler.toml
```

### 4. Set Cloudflare Secrets
```bash
wrangler secret put THIRDWEB_CLIENT_ID
wrangler secret put THIRDWEB_SECRET_KEY
wrangler secret put GRAPH_API_KEY
wrangler secret put COVALENT_API_KEY
wrangler secret put OPENAI_API_KEY
```

### 5. Run Locally
```bash
npm run dev
# Or: nullshot dev
```

### 6. Deploy to Cloudflare Workers
```bash
npm run deploy
# Or: wrangler deploy
```

---

## 🧪 Testing Plan

### Unit Tests (Phase 2)
- Test health factor calculations
- Test price aggregation logic
- Test risk scoring model
- Test liquidation probability

### Integration Tests (Phase 3-4)
- Test TheGraph subgraph queries
- Test Covalent API integration
- Test agent-to-agent communication
- Test KV storage operations

### End-to-End Tests (Phase 5)
- Test full swarm workflow:
  1. User onboards via frontend
  2. Watcher detects position
  3. Risk scoring triggers hedge
  4. Hedge Discovery finds agent
  5. Execution opens hedge
  6. Notification sent to user

### Demo Scenario (Phase 6)
- Create test wallet with small position on Base testnet
- Simulate price crash
- Show swarm responding in real-time
- Record video for hackathon submission

---

## 🎬 Demo Video Script (3 minutes)

**0:00-0:30**: Problem Statement
- "DeFi liquidations cost users $10+ billion annually"
- "Current oracles are slow, reactive, and chain-siloed"
- "Users wake up to liquidated positions — too late to react"

**0:30-1:00**: Solution Overview
- "Sentinel Swarm: An autonomous AI agent swarm"
- "Monitors 20+ lending protocols across 10 chains"
- "Predicts liquidations 1-24h in advance"
- "Executes protective hedges — no user signature needed"

**1:00-2:00**: Live Demo
- Show user onboarding (2-minute setup)
- Show dashboard with real-time positions
- Simulate price crash
- Show swarm detecting risk
- Show Hedge Discovery querying Edenlayer MCP
- Show Execution Agent opening hedge on Base
- Show Telegram notification
- Show celebration modal: "Saved you $18,437!"

**2:00-2:30**: Technical Architecture
- Show agent swarm diagram
- Highlight innovations:
  - Agentic economy (agents pay each other via MCP)
  - Cross-chain (monitor everywhere, execute on cheapest chain)
  - Fully autonomous (session keys)
  - Composable (external agents can join)

**2:30-3:00**: Impact & Business Model
- "Target: Aave, Morpho, Euler partnerships"
- "Revenue: 0.3% of saved amount = sustainable"
- "Example: Save $1M → earn $3k"
- "Join the agentic economy revolution"
- CTA: "Try it at sentinel-swarm.nullshot.app"

---

## 🏆 Hackathon Submission Checklist

### Required Deliverables
- [ ] Live web app deployed to `sentinel-swarm.nullshot.app`
- [ ] GitHub repository (public)
- [ ] 3-minute demo video (YouTube)
- [ ] 200-word project description
- [ ] Screenshots (dashboard, celebration modal)

### Judging Criteria (Track 1)
- [x] Uses NullShot TypeScript Framework
- [ ] Deployed as web app
- [ ] Showcases agentic economy (MCP integration)
- [ ] Real-world utility
- [ ] Technical depth
- [ ] Beautiful UI

### Bonus Points
- [ ] Multi-chain support
- [ ] Revenue model
- [ ] Composability (external agents)
- [ ] Live demo with real transactions

---

## 📞 Support & Resources

- **NullShot Docs**: https://nullshot.ai/en/docs
- **Edenlayer**: https://edenlayer.com
- **Thirdweb**: https://thirdweb.com/docs
- **TheGraph**: https://thegraph.com/docs
- **Cloudflare Workers**: https://developers.cloudflare.com/workers

---

## 🚀 Let's Build This!

**Current Phase**: Phase 2 (Watcher Agent)
**Next Milestone**: Demonstrate position monitoring on 3+ chains
**Timeline**: 2-3 weeks to hackathon submission

**Questions or blockers?** Create an issue or update this document.
