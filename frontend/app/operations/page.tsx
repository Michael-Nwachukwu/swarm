"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, CheckCircle, Bell, Filter } from "lucide-react"

export default function AlertsPage() {
  const [selectedAlert, setSelectedAlert] = useState(null)
  const [filterType, setFilterType] = useState("all")

  const alerts = [
    {
      id: "ALERT-001",
      type: "risk-alert",
      title: "High Risk Detected",
      message: "Aave V3 position health factor dropped to 1.15",
      urgency: "critical",
      protocol: "Aave V3",
      chain: "Arbitrum",
      timestamp: "2 mins ago",
      status: "active",
    },
    {
      id: "ALERT-002",
      type: "hedge-executed",
      title: "Hedge Executed",
      message: "$30,000 hedge on Base (Synthetix V3)",
      urgency: "high",
      protocol: "Compound V3",
      chain: "Base",
      timestamp: "15 mins ago",
      status: "completed",
    },
    {
      id: "ALERT-003",
      type: "position-safe",
      title: "Position Restored to Safe",
      message: "Health factor recovered to 1.52 - Morpho @ Ethereum",
      urgency: "medium",
      protocol: "Morpho",
      chain: "Ethereum",
      timestamp: "1 hour ago",
      status: "resolved",
    },
    {
      id: "ALERT-004",
      type: "risk-alert",
      title: "Liquidation Probability Increased",
      message: "Spark position liquidation risk now at 41% in 1 hour",
      urgency: "critical",
      protocol: "Spark",
      chain: "Mainnet",
      timestamp: "3 hours ago",
      status: "active",
    },
    {
      id: "ALERT-005",
      type: "system-info",
      title: "Daily Summary Report",
      message: "Swarm monitored 5 positions. 1 hedge executed. Capital saved: $12,450",
      urgency: "low",
      protocol: "System",
      chain: "All",
      timestamp: "1 day ago",
      status: "archived",
    },
  ]

  const getUrgencyColor = (urgency) => {
    switch (urgency) {
      case "critical":
        return "bg-red-500/20 text-red-500"
      case "high":
        return "bg-orange-500/20 text-orange-500"
      case "medium":
        return "bg-neutral-500/20 text-neutral-300"
      case "low":
        return "bg-white/20 text-white"
      default:
        return "bg-neutral-500/20 text-neutral-300"
    }
  }

  const getStatusIcon = (type) => {
    switch (type) {
      case "risk-alert":
        return <AlertTriangle className="w-4 h-4" />
      case "hedge-executed":
        return <CheckCircle className="w-4 h-4" />
      case "position-safe":
        return <CheckCircle className="w-4 h-4" />
      default:
        return <Bell className="w-4 h-4" />
    }
  }

  const filteredAlerts = filterType === "all" ? alerts : alerts.filter((a) => a.type === filterType)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-wider">ALERTS & NOTIFICATIONS</h1>
          <p className="text-sm text-neutral-400">Historical alerts and risk notifications</p>
        </div>
        <Button className="bg-orange-500 hover:bg-orange-600 text-white">
          <Filter className="w-4 h-4 mr-2" />
          Export
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">TOTAL ALERTS</p>
                <p className="text-2xl font-bold text-white font-mono">{alerts.length}</p>
              </div>
              <Bell className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">ACTIVE</p>
                <p className="text-2xl font-bold text-red-500 font-mono">2</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">HEDGES EXECUTED</p>
                <p className="text-2xl font-bold text-white font-mono">12</p>
              </div>
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">CAPITAL SAVED</p>
                <p className="text-2xl font-bold text-white font-mono">$45.2K</p>
              </div>
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "all", label: "All" },
          { id: "risk-alert", label: "Risk Alerts" },
          { id: "hedge-executed", label: "Hedges Executed" },
          { id: "position-safe", label: "Position Safe" },
        ].map((filter) => (
          <Button
            key={filter.id}
            size="sm"
            variant={filterType === filter.id ? "default" : "outline"}
            onClick={() => setFilterType(filter.id)}
            className={filterType === filter.id ? "bg-orange-500 text-black" : "border-neutral-700"}
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {/* Alerts List */}
      <Card className="bg-neutral-900 border-neutral-700">
        <CardContent className="p-0">
          <div className="space-y-0">
            {filteredAlerts.map((alert, idx) => (
              <div
                key={alert.id}
                className={`border-b border-neutral-800 p-4 hover:bg-neutral-800 transition-colors cursor-pointer ${
                  idx === 0 ? "" : ""
                }`}
                onClick={() => setSelectedAlert(alert)}
              >
                <div className="flex items-start gap-4">
                  <div className="mt-1">{getStatusIcon(alert.type)}</div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="text-sm font-bold text-white tracking-wider">{alert.title}</h3>
                        <p className="text-xs text-neutral-500 font-mono">{alert.timestamp}</p>
                      </div>
                      <Badge className={getUrgencyColor(alert.urgency)}>{alert.urgency.toUpperCase()}</Badge>
                    </div>
                    <p className="text-sm text-neutral-300 mb-2">{alert.message}</p>
                    <div className="flex gap-2 text-xs text-neutral-500">
                      <span>{alert.protocol}</span>
                      <span>•</span>
                      <span>{alert.chain}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Alert Detail Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="bg-neutral-900 border-neutral-700 w-full max-w-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-white tracking-wider">{selectedAlert.title}</CardTitle>
                <p className="text-sm text-neutral-400 font-mono">{selectedAlert.id}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedAlert(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">PROTOCOL</p>
                  <p className="text-sm text-white">{selectedAlert.protocol}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">CHAIN</p>
                  <p className="text-sm text-white">{selectedAlert.chain}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">URGENCY</p>
                  <Badge className={getUrgencyColor(selectedAlert.urgency)}>
                    {selectedAlert.urgency.toUpperCase()}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">TIMESTAMP</p>
                  <p className="text-sm text-white">{selectedAlert.timestamp}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-neutral-400 tracking-wider mb-2">MESSAGE</p>
                <p className="text-sm text-neutral-300">{selectedAlert.message}</p>
              </div>
              <div className="flex gap-2 pt-4">
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">View Position</Button>
                <Button
                  variant="outline"
                  className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 bg-transparent"
                >
                  View Transaction
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
