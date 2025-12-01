"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Toggle } from "@/components/ui/toggle"
import { Settings, Bell, Lock, Eye, Radio, Mail } from "lucide-react"

export default function SettingsPage() {
  const [selectedTab, setSelectedTab] = useState("notifications")
  const [telegramConnected, setTelegramConnected] = useState(true)
  const [discordConnected, setDiscordConnected] = useState(false)
  const [emailNotifications, setEmailNotifications] = useState(true)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-wider">SETTINGS</h1>
          <p className="text-sm text-neutral-400">Configure account preferences and integrations</p>
        </div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white">
          <Settings className="w-4 h-4 mr-2" />
          Save Changes
        </Button>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-neutral-700 flex gap-4">
        {[
          { id: "notifications", label: "NOTIFICATIONS", icon: Bell },
          { id: "wallet", label: "WALLET", icon: Lock },
          { id: "risk", label: "RISK SETTINGS", icon: Eye },
        ].map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-colors text-sm font-medium tracking-wider ${
                selectedTab === tab.id
                  ? "border-orange-500 text-orange-500"
                  : "border-transparent text-neutral-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Notifications Tab */}
      {selectedTab === "notifications" && (
        <div className="space-y-6">
          {/* Telegram */}
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-white tracking-wider">TELEGRAM INTEGRATION</CardTitle>
                <Badge
                  className={
                    telegramConnected ? "bg-orange-500/20 text-orange-500" : "bg-neutral-500/20 text-neutral-300"
                  }
                >
                  {telegramConnected ? "CONNECTED" : "NOT CONNECTED"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {telegramConnected ? (
                <>
                  <div>
                    <p className="text-xs text-neutral-400 tracking-wider mb-2">CHAT ID</p>
                    <p className="text-sm text-white font-mono bg-neutral-800 px-3 py-2 rounded">123456789</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 bg-transparent"
                    >
                      Send Test
                    </Button>
                    <Button
                      size="sm"
                      className="bg-red-500 hover:bg-red-600 text-white"
                      onClick={() => setTelegramConnected(false)}
                    >
                      Disconnect
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-neutral-300">
                    Connect your Telegram to receive real-time alerts about position risks and hedges.
                  </p>
                  <ol className="text-xs text-neutral-400 space-y-1 list-decimal list-inside">
                    <li>Open @swarm_whisper_bot</li>
                    <li>Send /start</li>
                    <li>Click verify link</li>
                  </ol>
                  <Button
                    size="sm"
                    className="bg-orange-500 hover:bg-orange-600 text-white"
                    onClick={() => setTelegramConnected(true)}
                  >
                    Connect Telegram
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Discord */}
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-white tracking-wider">DISCORD INTEGRATION</CardTitle>
                <Badge
                  className={
                    discordConnected ? "bg-orange-500/20 text-orange-500" : "bg-neutral-500/20 text-neutral-300"
                  }
                >
                  {discordConnected ? "CONNECTED" : "NOT CONNECTED"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!discordConnected ? (
                <>
                  <p className="text-sm text-neutral-300">Connect Discord to receive alerts in your server.</p>
                  <Button
                    size="sm"
                    className="bg-orange-500 hover:bg-orange-600 text-white"
                    onClick={() => setDiscordConnected(true)}
                  >
                    Connect Discord
                  </Button>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs text-neutral-400 tracking-wider mb-2">WEBHOOK URL</p>
                    <p className="text-xs text-white font-mono bg-neutral-800 px-3 py-2 rounded truncate">
                      https://discord.com/api/webhooks/...
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="bg-red-500 hover:bg-red-600 text-white"
                    onClick={() => setDiscordConnected(false)}
                  >
                    Disconnect
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {/* Email Notifications */}
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white tracking-wider">EMAIL NOTIFICATIONS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-neutral-300">Enable email alerts</p>
                <Toggle
                  pressed={emailNotifications}
                  onPressedChange={setEmailNotifications}
                  className="data-[state=on]:bg-orange-500"
                >
                  <Mail className="w-4 h-4" />
                </Toggle>
              </div>
            </CardContent>
          </Card>

          {/* Notification Preferences */}
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white tracking-wider">NOTIFICATION PREFERENCES</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { id: "risk-alerts", label: "Risk Alerts (Critical/High)", enabled: true },
                { id: "hedges", label: "Hedges Executed", enabled: true },
                { id: "position-safe", label: "Position Health Restored", enabled: true },
                { id: "daily-summary", label: "Daily Summary", enabled: false },
                { id: "system-updates", label: "System Updates", enabled: false },
              ].map((notif) => (
                <div key={notif.id} className="flex items-center justify-between">
                  <p className="text-sm text-neutral-300">{notif.label}</p>
                  <Toggle pressed={notif.enabled} className="data-[state=on]:bg-orange-500">
                    <Radio className="w-4 h-4" />
                  </Toggle>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Wallet Tab */}
      {selectedTab === "wallet" && (
        <div className="space-y-6">
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white tracking-wider">CONNECTED WALLET</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">WALLET ADDRESS</p>
                <p className="text-sm text-white font-mono bg-neutral-800 px-3 py-2 rounded">
                  0x742d35Cc6634C0532925a3b844Bc9e7595f44e
                </p>
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">ENS NAME</p>
                <p className="text-sm text-white">sentinel.eth</p>
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">CONNECTED CHAINS</p>
                <div className="flex flex-wrap gap-2">
                  {["Arbitrum", "Base", "Ethereum", "Avalanche"].map((chain) => (
                    <Badge key={chain} className="bg-neutral-800 text-neutral-300">
                      {chain}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">TOTAL GAS SPENT</p>
                <p className="text-sm text-white font-mono">$45.32</p>
              </div>
              <Button className="bg-red-500 hover:bg-red-600 text-white">Disconnect Wallet</Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Risk Settings Tab */}
      {selectedTab === "risk" && (
        <div className="space-y-6">
          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white tracking-wider">DEFAULT RISK SETTINGS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">DEFAULT RISK TOLERANCE</p>
                <div className="flex gap-2">
                  {["Conservative", "Moderate", "Aggressive"].map((level) => (
                    <Button
                      key={level}
                      size="sm"
                      variant="outline"
                      className="border-neutral-700 text-neutral-400 bg-transparent"
                    >
                      {level}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">AUTO-PROTECT NEW POSITIONS</p>
                <Toggle className="data-[state=on]:bg-orange-500" />
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">PREFERRED PROTOCOLS</p>
                <div className="flex flex-wrap gap-2">
                  {["Synthetix V3", "GMX V2", "Uniswap V3"].map((proto) => (
                    <Badge key={proto} className="bg-orange-500/20 text-orange-500">
                      {proto}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-neutral-900 border-neutral-700">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-white tracking-wider">HEDGE PREFERENCES</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">MAX SLIPPAGE TOLERANCE</p>
                <div className="flex items-center gap-3">
                  <input type="range" min="0.1" max="2" step="0.1" defaultValue="0.5" className="flex-1" />
                  <span className="text-sm text-white font-mono min-w-fit">0.5%</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Data Export */}
      <Card className="bg-neutral-900 border-neutral-700">
        <CardHeader>
          <CardTitle className="text-sm font-bold text-white tracking-wider">DATA EXPORT</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-neutral-300">Export your activity history and settings</p>
          <Button variant="outline" className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 bg-transparent">
            Export Activity (CSV)
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
