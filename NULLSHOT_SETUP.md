# NullShot Framework Setup Guide

**Goal**: Set up Sentinel Swarm using NullShot's official CLI and framework

---

## Step 1: Generate NullShot Template

The NullShot CLI will create a complete project with all necessary dependencies.

```bash
# Run this command in your terminal:
cd /Users/mac/Documents/projects/swarm

# Create the NullShot template (it will create files in current directory)
npx @nullshot/cli create agent
```

**When prompted**:
- Directory name: Just press Enter (use current directory)
- This will scaffold the project with:
  - `src/index.ts` - SimplePromptAgent template
  - `package.json` - Correct NullShot dependencies
  - `wrangler.toml` - Cloudflare Workers config
  - `.dev.vars` - Environment variables

---

## Step 2: What the CLI Will Create

Expected project structure:
```
swarm/
├── src/
│   └── index.ts          # NullShot SimplePromptAgent template
├── package.json          # With @nullshot/agent dependency
├── wrangler.toml         # Cloudflare Workers config
├── .dev.vars             # Local environment variables
├── tsconfig.json         # TypeScript config
└── README.md             # NullShot template README
```

---

## Step 3: Install Dependencies

After the CLI generates the template:

```bash
# NullShot uses pnpm (faster than npm)
pnpm install

# If you don't have pnpm:
npm install -g pnpm
pnpm install
```

This will install:
- `@nullshot/agent` - NullShot agent framework (from their private registry or GitHub)
- `hono` - Web framework
- `@ai-sdk/anthropic` - Anthropic Claude integration
- `ai` - Vercel AI SDK
- Other Cloudflare Workers dependencies

---

## Step 4: Merge Our Existing Code

Our `shared/` folder contains all the DeFi-specific logic (100% reusable!):

```bash
# Our shared folder is already in the project, so we're good!
# Just need to import it in src/index.ts

# Verify shared code exists:
ls shared/
# Should show: types.ts, utils.ts
```

---

## Step 5: Update src/index.ts

The generated `src/index.ts` will look like this:

```typescript
import { Hono } from "hono";
import { cors } from "hono/cors";
import { SimplePromptAgent } from "@nullshot/agent/agents";
import { anthropic } from "@ai-sdk/anthropic";

// We'll import our shared types and utilities
import type { UserConfig, LendingPosition } from "../shared/types";
import { createLog } from "../shared/utils";

// ... rest of the template
```

**We'll extend it with**:
- Swarm management endpoints (`POST /api/swarm/create`, etc.)
- KV storage for user configs
- Multi-agent coordination logic

---

## Step 6: Configure Environment Variables

Edit `.dev.vars` (created by CLI):

```bash
# Add your API keys
ANTHROPIC_API_KEY=your_key_here
THIRDWEB_CLIENT_ID=your_key_here
THIRDWEB_SECRET_KEY=your_key_here
GRAPH_API_KEY=your_key_here
COVALENT_API_KEY=your_key_here
```

---

## Step 7: Create Cloudflare KV Namespace

```bash
# Login to Cloudflare
wrangler login

# Create KV namespace for production
wrangler kv:namespace create SWARM_KV

# Create KV namespace for development
wrangler kv:namespace create SWARM_KV --preview
```

**Copy the IDs to wrangler.toml**:
```toml
[[kv_namespaces]]
binding = "SWARM_KV"
id = "paste_production_id_here"
preview_id = "paste_preview_id_here"
```

---

## Step 8: Run Locally

```bash
pnpm dev
```

This starts the development server at `http://localhost:8787`

**Test it**:
```bash
# Health check
curl http://localhost:8787/

# Chat with the agent (NullShot template feature)
curl -X POST http://localhost:8787/agent/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hello!"}]}'

# Our custom endpoints (we'll add these)
curl -X POST http://localhost:8787/api/swarm/create \
  -H "Content-Type: application/json" \
  -d '{"walletAddress":"0x123...","chainId":8453,...}'
```

---

## Step 9: Deploy to Production

```bash
# Deploy to Cloudflare Workers
pnpm deploy

# Your agent will be live at:
# https://sentinel-swarm.YOUR_SUBDOMAIN.workers.dev
```

---

## Troubleshooting

### Issue: "Cannot find module '@nullshot/agent'"

**Solution**: The CLI should handle this automatically. If not:
```bash
# Check if the template generated correctly
cat package.json | grep nullshot

# Try regenerating in a fresh directory
cd /Users/mac/Documents/projects
npx @nullshot/cli create agent
# Enter: sentinel-swarm-fresh
```

### Issue: "pnpm not found"

**Solution**:
```bash
npm install -g pnpm
```

### Issue: CLI prompts for directory name

**Solution**:
- Press Enter to use current directory, OR
- Type a custom name like "sentinel-swarm-nullshot"

### Issue: Dependencies fail to install

**Solution**:
```bash
# Clear cache and retry
pnpm store prune
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

---

## What's Next

After setup is complete, we'll:

1. ✅ Adapt the generated template to include our swarm logic
2. ✅ Add custom HTTP endpoints for swarm management
3. ✅ Integrate KV storage for user configs
4. ✅ Build the Watcher agent (second Durable Object)
5. ✅ Test locally with mock data
6. ✅ Deploy to Cloudflare Workers

**Let me know when the CLI finishes generating the template!**

Then I'll help you adapt `src/index.ts` to include all our Sentinel Swarm features.
