#!/bin/bash

# Sentinel Swarm - Quick Start Script
# This script helps you set up the NullShot framework

echo "🛡️  Sentinel Swarm - NullShot Setup"
echo "=================================="
echo ""

# Step 1: Check if we're in the right directory
if [ ! -f "README.md" ]; then
    echo "❌ Error: Please run this script from the swarm directory"
    exit 1
fi

echo "📁 Current directory: $(pwd)"
echo ""

# Step 2: Backup existing files
echo "📦 Backing up existing files..."
mkdir -p backup
cp -r shared backup/ 2>/dev/null || true
cp README.md PROJECT_STATUS.md SETUP_GUIDE.md .env.example backup/ 2>/dev/null || true
echo "✅ Backup complete (saved to backup/)"
echo ""

# Step 3: Check for pnpm
echo "🔍 Checking for pnpm..."
if ! command -v pnpm &> /dev/null; then
    echo "📥 Installing pnpm globally..."
    npm install -g pnpm
else
    echo "✅ pnpm is already installed"
fi
echo ""

# Step 4: Run NullShot CLI
echo "🚀 Running NullShot CLI..."
echo ""
echo "IMPORTANT: When prompted for directory name:"
echo "  - Press ENTER to use current directory, OR"
echo "  - Type 'src' to create in src/ folder"
echo ""
read -p "Press ENTER to continue..."

npx @nullshot/cli create agent

# Step 5: Post-setup instructions
echo ""
echo "✅ NullShot template generated!"
echo ""
echo "📋 Next Steps:"
echo "1. Install dependencies:"
echo "   pnpm install"
echo ""
echo "2. Add API keys to .dev.vars:"
echo "   - ANTHROPIC_API_KEY"
echo "   - THIRDWEB_CLIENT_ID"
echo "   - GRAPH_API_KEY"
echo "   - COVALENT_API_KEY"
echo ""
echo "3. Create Cloudflare KV namespace:"
echo "   wrangler kv:namespace create SWARM_KV"
echo "   wrangler kv:namespace create SWARM_KV --preview"
echo ""
echo "4. Update wrangler.toml with KV namespace IDs"
echo ""
echo "5. Run locally:"
echo "   pnpm dev"
echo ""
echo "6. Open another terminal and run:"
echo "   curl http://localhost:8787/"
echo ""
echo "🎉 You're ready to build Sentinel Swarm!"
echo ""
echo "📖 See NULLSHOT_SETUP.md for detailed instructions"
