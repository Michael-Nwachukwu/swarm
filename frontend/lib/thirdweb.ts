/**
 * Thirdweb SDK v5 Configuration
 * Wallet connection + Smart Account setup for Sentinel Swarm
 */

import { createThirdwebClient } from "thirdweb"
import { arbitrum, base, mainnet, optimism, polygon, avalanche, sepolia } from "thirdweb/chains"

// Thirdweb client ID from environment
const clientId = process.env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID

if (!clientId) {
  throw new Error("Missing NEXT_PUBLIC_THIRDWEB_CLIENT_ID")
}

// Create Thirdweb client
export const client = createThirdwebClient({
  clientId,
})

// Supported chains for DeFi positions
export const supportedChains = [
  arbitrum,
  base,
  mainnet,
  optimism,
  polygon,
  avalanche,
  sepolia,
]

// App metadata for wallet connection
export const appMetadata = {
  name: "Sentinel Swarm",
  description: "AI-powered DeFi Risk Oracle - Protect your lending positions from liquidation",
  url: "https://sentinel-swarm.app",
  icons: ["https://sentinel-swarm.app/icon.png"],
}
