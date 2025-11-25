# Correct Setup Commands for Wrangler v4

The wrangler CLI has been updated. Here are the correct commands:

## Create KV Namespaces

```bash
# Create production KV namespace
wrangler kv namespace create SWARM_KV

# Create preview KV namespace
wrangler kv namespace create SWARM_KV --preview
```

**Note**: It's `namespace` (singular) not `kv:namespace`

---

## After Running Commands

You'll get output like:

```
🌀 Creating namespace with title "sentinel-swarm-SWARM_KV"
✨ Success!
Add the following to your configuration file in your kv_namespaces array:
{ binding = "SWARM_KV", id = "abc123def456..." }
```

**Copy the ID** and update `wrangler.jsonc`:

```jsonc
"kv_namespaces": [
  {
    "binding": "SWARM_KV",
    "id": "paste_the_id_here",
    "preview_id": "paste_preview_id_here"
  }
]
```

---

## Full Setup Sequence

```bash
# 1. You're already logged in ✅
wrangler whoami  # Verify login

# 2. Create KV namespaces
wrangler kv namespace create SWARM_KV
wrangler kv namespace create SWARM_KV --preview

# 3. Update wrangler.jsonc with the IDs (manual step)

# 4. Install dependencies
pnpm install

# 5. Run dev server
pnpm dev
```

---

## Quick Test

Once `pnpm dev` is running, test in another terminal:

```bash
curl http://localhost:8787/
```

Expected response:
```json
{
  "status": "ok",
  "service": "Sentinel Swarm - Master Sentinel",
  "version": "0.1.0",
  "timestamp": 1732291234567
}
```
