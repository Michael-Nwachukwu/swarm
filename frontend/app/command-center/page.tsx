"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Lock } from "lucide-react"
import { ConnectButton, useActiveAccount } from "thirdweb/react"
import { client, supportedChains, appMetadata } from "@/lib/thirdweb"

export default function DashboardPage() {
  const account = useActiveAccount()
  const walletConnected = !!account
  const [swarmStatus, setSwarmStatus] = useState<any>(null)

  // Fetch swarm status when wallet connects
  useEffect(() => {
    if (account?.address) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/swarm/status?walletAddress=${account.address}`)
        .then(res => res.json())
        .then(data => setSwarmStatus(data))
        .catch(err => console.error('Failed to fetch swarm:', err))
    }
  }, [account?.address])

  if (!walletConnected) {
    return (
      <div className="p-6 h-full flex items-center justify-center">
        <div className="max-w-md text-center">
          <div className="mb-6 flex justify-center">
            <div className="w-16 h-16 bg-neutral-800 rounded flex items-center justify-center">
              <Lock className="w-8 h-8 text-neutral-500" />
            </div>
          </div>

          <h2 className="text-2xl font-bold mb-2 tracking-wider">CONNECT WALLET</h2>
          <p className="text-neutral-400 mb-6">
            Connect your wallet to monitor your DeFi positions and activate protection
          </p>

          <div className="mb-8 w-full">
            <ConnectButton
              client={client}
              appMetadata={appMetadata}
              chains={supportedChains}
              theme="dark"
              connectButton={{
                label: "CONNECT WALLET",
                className: "w-full bg-orange-500 text-black hover:bg-orange-600 font-mono"
              }}
            />
          </div>

          <div className="space-y-3 text-left">
            {[
              "Monitor positions across 20+ protocols",
              "Real-time liquidation risk tracking",
              "Autonomous hedge execution",
              "Telegram alerts",
            ].map((feature, idx) => (
              <div key={idx} className="flex items-center gap-3 text-sm text-neutral-400">
                <div className="w-4 h-4 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0">
                  <div className="w-2 h-2 rounded-full bg-black"></div>
                </div>
                {feature}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Portfolio Overview */}
        <Card className="lg:col-span-3 bg-neutral-900 border-neutral-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">PORTFOLIO STATUS</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-white font-mono">5</div>
                <div className="text-xs text-neutral-500">POSITIONS</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-500 font-mono">2</div>
                <div className="text-xs text-neutral-500">PROTECTED</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-white font-mono">3</div>
                <div className="text-xs text-neutral-500">MONITORING</div>
              </div>
            </div>

            <div className="space-y-2">
              {[
                { protocol: "AAVE V3", chain: "Arbitrum", status: "protected" },
                { protocol: "COMPOUND", chain: "Base", status: "monitoring" },
                { protocol: "MORPHO", chain: "Ethereum", status: "protected" },
              ].map((pos, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 bg-neutral-800 rounded hover:bg-neutral-700 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs text-white font-mono">{pos.protocol}</div>
                    <div className="text-xs text-neutral-500">{pos.chain}</div>
                  </div>
                  <div
                    className={`w-2 h-2 rounded-full ${
                      pos.status === "protected" ? "bg-orange-500 animate-pulse" : "bg-yellow-500"
                    }`}
                  ></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Risk Alerts */}
        <Card className="lg:col-span-3 bg-neutral-900 border-neutral-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">ACTIVE ALERTS</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {[
                {
                  time: "2 mins ago",
                  alert: "High Risk Detected",
                  position: "Aave V3 @ Arbitrum",
                  severity: "high",
                },
                {
                  time: "15 mins ago",
                  alert: "Health Factor Dropped",
                  position: "Compound V3 @ Base",
                  severity: "medium",
                },
                {
                  time: "1 hour ago",
                  alert: "Liquidation Probability Increased",
                  position: "Morpho @ Ethereum",
                  severity: "high",
                },
              ].map((alert, idx) => (
                <div
                  key={idx}
                  className="text-xs border-l-2 border-orange-500 pl-3 hover:bg-neutral-800 p-2 rounded transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-neutral-500 font-mono text-xs">{alert.time}</div>
                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        alert.severity === "high" ? "border-red-500 text-red-400" : "border-yellow-500 text-yellow-400"
                      }`}
                    >
                      {alert.severity.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="text-white font-mono">{alert.alert}</div>
                  <div className="text-neutral-500 mt-1">{alert.position}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Swarm Status */}
        <Card className="lg:col-span-3 bg-neutral-900 border-neutral-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">SWARM STATUS</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <div className="relative w-32 h-32 mb-4">
              <div className="absolute inset-0 border-2 border-orange-500 rounded-full opacity-60 animate-pulse"></div>
              <div className="absolute inset-2 border border-orange-500 rounded-full opacity-40"></div>
              <div className="absolute inset-4 border border-orange-500 rounded-full opacity-20"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-full h-px bg-orange-500 opacity-30"></div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-px h-full bg-orange-500 opacity-30"></div>
              </div>
            </div>

            <div className="text-xs text-neutral-500 space-y-1 w-full font-mono text-center">
              <div>// AGENTS: 847 ACTIVE</div>
              <div className="text-orange-500">// MONITORING: REAL-TIME</div>
              <div className="text-white">// STATUS: INITIALIZED</div>
              <div className="text-neutral-400">// HEDGE CAPACITY: $50M</div>
            </div>
          </CardContent>
        </Card>

        {/* Position Performance Chart */}
        <Card className="lg:col-span-6 bg-neutral-900 border-neutral-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">RISK SCORE TREND</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48 relative">
              <div className="absolute inset-0 grid grid-cols-8 grid-rows-6 opacity-20">
                {Array.from({ length: 48 }).map((_, i) => (
                  <div key={i} className="border border-neutral-700"></div>
                ))}
              </div>

              <svg className="absolute inset-0 w-full h-full">
                <polyline
                  points="0,120 50,100 100,110 150,90 200,95 250,85 300,100 350,80"
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="2"
                />
                <polyline
                  points="0,140 50,135 100,130 150,125 200,130 250,135 300,125 350,120"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeDasharray="5,5"
                />
              </svg>

              <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-neutral-500 -ml-5 font-mono">
                <span>100</span>
                <span>75</span>
                <span>50</span>
                <span>25</span>
              </div>

              <div className="absolute bottom-0 left-0 w-full flex justify-between text-xs text-neutral-500 -mb-6 font-mono">
                <span>24h</span>
                <span>7d</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Key Metrics */}
        <Card className="lg:col-span-6 bg-neutral-900 border-neutral-700">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">PORTFOLIO METRICS</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                  <span className="text-xs text-white font-medium">Total Value Locked</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Current</span>
                    <span className="text-white font-bold font-mono">$450,000</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Protected</span>
                    <span className="text-orange-500 font-bold font-mono">$320,000</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Average HF</span>
                    <span className="text-white font-bold font-mono">1.45</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-xs text-green-400 font-medium">Saved from Liquidation</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">This Month</span>
                    <span className="text-white font-bold font-mono">$45,200</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Growth Rate</span>
                    <span className="text-green-500 font-bold font-mono">+12.3%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Hedges Executed</span>
                    <span className="text-white font-bold font-mono">12</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
