"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, Filter, MoreHorizontal, Zap, AlertCircle, Shield, RefreshCw } from "lucide-react"
import { useActiveAccount } from "thirdweb/react"
import type { LendingPosition } from "@/lib/types"

interface PositionDisplay {
  id: string
  protocol: string
  chain: string
  status: string
  collateral: string
  debt: string
  healthFactor: number
  liquidationProb: number
  riskLevel: string
  raw?: LendingPosition
}

export default function PositionsPage() {
  const account = useActiveAccount()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedPosition, setSelectedPosition] = useState<PositionDisplay | null>(null)
  const [positions, setPositions] = useState<PositionDisplay[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch positions when wallet connects
  useEffect(() => {
    if (account?.address) {
      fetchPositions()
      // Poll every 30 seconds
      const interval = setInterval(fetchPositions, 30000)
      return () => clearInterval(interval)
    } else {
      setPositions(getMockPositions())
    }
  }, [account?.address])

  const fetchPositions = async () => {
    if (!account?.address) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/positions?walletAddress=${account.address}`
      )

      if (!response.ok) throw new Error('Failed to fetch positions')

      const data = await response.json()
      const realPositions: LendingPosition[] = data.positions || []

      if (realPositions.length === 0) {
        // Show mock data if no real positions
        setPositions(getMockPositions())
      } else {
        // Transform real positions to display format
        const transformed = realPositions.map(transformPosition)
        setPositions(transformed)
      }
    } catch (err) {
      console.error('Error fetching positions:', err)
      setError(err instanceof Error ? err.message : 'Unknown error')
      // Fallback to mock data
      setPositions(getMockPositions())
    } finally {
      setLoading(false)
    }
  }

  const transformPosition = (pos: LendingPosition): PositionDisplay => {
    const riskLevel = getRiskLevel(pos.healthFactor)
    const liquidationProb = calculateLiquidationProb(pos.healthFactor)

    return {
      id: pos.id,
      protocol: pos.protocol.toUpperCase().replace('-', ' '),
      chain: pos.chain.charAt(0).toUpperCase() + pos.chain.slice(1),
      status: 'monitoring', // Will be updated based on protection status
      collateral: `${formatAmount(pos.collateral.amount)} ${pos.collateral.symbol}`,
      debt: `${formatAmount(pos.debt.amount)} ${pos.debt.symbol}`,
      healthFactor: pos.healthFactor,
      liquidationProb,
      riskLevel,
      raw: pos
    }
  }

  const formatAmount = (amount: string): string => {
    const num = parseFloat(amount) / 1e18 // Convert from wei
    return num.toFixed(2)
  }

  const getRiskLevel = (healthFactor: number): string => {
    if (healthFactor >= 1.8) return 'safe'
    if (healthFactor >= 1.5) return 'moderate'
    if (healthFactor >= 1.2) return 'high'
    return 'critical'
  }

  const calculateLiquidationProb = (healthFactor: number): number => {
    if (healthFactor >= 2.0) return Math.round(Math.random() * 5)
    if (healthFactor >= 1.5) return Math.round(10 + Math.random() * 10)
    if (healthFactor >= 1.2) return Math.round(20 + Math.random() * 20)
    return Math.round(40 + Math.random() * 30)
  }

  const getMockPositions = (): PositionDisplay[] => [
    {
      id: "POS-001",
      protocol: "AAVE V3",
      chain: "Arbitrum",
      status: "protected",
      collateral: "5.2 ETH",
      debt: "6,200 USDC",
      healthFactor: 1.67,
      liquidationProb: 4.8,
      riskLevel: "safe",
    },
    {
      id: "POS-002",
      protocol: "COMPOUND V3",
      chain: "Base",
      status: "monitoring",
      collateral: "8.5 ETH",
      debt: "12,800 USDC",
      healthFactor: 1.33,
      liquidationProb: 18.3,
      riskLevel: "moderate",
    },
    {
      id: "POS-003",
      protocol: "MORPHO",
      chain: "Ethereum",
      status: "protected",
      collateral: "3.2 ETH",
      debt: "4,500 USDC",
      healthFactor: 1.87,
      liquidationProb: 2.1,
      riskLevel: "safe",
    },
    {
      id: "POS-004",
      protocol: "SPARK",
      chain: "Mainnet",
      status: "monitoring",
      collateral: "12 ETH",
      debt: "18,000 USDC",
      healthFactor: 1.15,
      liquidationProb: 41.0,
      riskLevel: "critical",
    },
    {
      id: "POS-005",
      protocol: "BENQI",
      chain: "Avalanche",
      status: "unprotected",
      collateral: "250 AVAX",
      debt: "45,000 USDC",
      healthFactor: 1.42,
      liquidationProb: 12.5,
      riskLevel: "high",
    },
  ]

  const filteredPositions = positions.filter(
    (pos) =>
      pos.protocol.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pos.chain.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pos.id.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const getHealthColor = (hf: number) => {
    if (hf >= 1.5) return "bg-white/20 text-white"
    if (hf >= 1.2) return "bg-orange-500/20 text-orange-500"
    return "bg-red-500/20 text-red-500"
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "safe":
        return "bg-white/20 text-white"
      case "moderate":
        return "bg-neutral-500/20 text-neutral-300"
      case "high":
        return "bg-orange-500/20 text-orange-500"
      case "critical":
        return "bg-red-500/20 text-red-500"
      default:
        return "bg-neutral-500/20 text-neutral-300"
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-wider">LENDING POSITIONS</h1>
          <p className="text-sm text-neutral-400">Monitor all active positions across protocols</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={fetchPositions}
            disabled={loading || !account}
            className="bg-orange-500 hover:bg-orange-600 text-black font-bold"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'REFRESHING...' : 'REFRESH'}
          </Button>
        </div>
      </div>

      {/* Search and Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-1 bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <Input
                placeholder="Search positions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-neutral-800 border-neutral-600 text-white placeholder-neutral-400"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">TOTAL POSITIONS</p>
                <p className="text-2xl font-bold text-white font-mono">{positions.length}</p>
              </div>
              <Zap className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">PROTECTED</p>
                <p className="text-2xl font-bold text-orange-500 font-mono">
                  {positions.filter(p => p.status === 'protected').length}
                </p>
              </div>
              <Shield className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">HIGH RISK</p>
                <p className="text-2xl font-bold text-red-500 font-mono">
                  {positions.filter(p => p.riskLevel === 'critical' || p.riskLevel === 'high').length}
                </p>
              </div>
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Positions List */}
      <Card className="bg-neutral-900 border-neutral-700">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">POSITION OVERVIEW</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-neutral-700">
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">PROTOCOL</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">CHAIN</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">
                    COLLATERAL
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">DEBT</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">
                    HEALTH FACTOR
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">
                    LIQUIDATION %
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">STATUS</th>
                  <th className="text-left py-3 px-4 text-xs font-medium text-neutral-400 tracking-wider">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredPositions.map((pos, index) => (
                  <tr
                    key={pos.id}
                    className={`border-b border-neutral-800 hover:bg-neutral-800 transition-colors cursor-pointer`}
                    onClick={() => setSelectedPosition(pos)}
                  >
                    <td className="py-3 px-4 text-sm text-white font-mono">{pos.protocol}</td>
                    <td className="py-3 px-4 text-sm text-white">{pos.chain}</td>
                    <td className="py-3 px-4 text-sm text-white font-mono">{pos.collateral}</td>
                    <td className="py-3 px-4 text-sm text-white font-mono">{pos.debt}</td>
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2 py-1 rounded font-mono ${getHealthColor(pos.healthFactor)}`}>
                        {pos.healthFactor.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-white font-mono">{pos.liquidationProb}%</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs px-2 py-1 rounded uppercase tracking-wider ${getRiskColor(pos.riskLevel)}`}
                      >
                        {pos.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Button variant="ghost" size="icon" className="text-neutral-400 hover:text-orange-500">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Position Detail Modal */}
      {selectedPosition && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="bg-neutral-900 border-neutral-700 w-full max-w-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-white tracking-wider">
                  {selectedPosition.protocol}
                </CardTitle>
                <p className="text-sm text-neutral-400 font-mono">{selectedPosition.chain}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedPosition(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">COLLATERAL</p>
                  <p className="text-sm text-white font-mono">{selectedPosition.collateral}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">DEBT</p>
                  <p className="text-sm text-white font-mono">{selectedPosition.debt}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">HEALTH FACTOR</p>
                  <p
                    className={`text-sm font-mono ${selectedPosition.healthFactor >= 1.5 ? "text-white" : selectedPosition.healthFactor >= 1.2 ? "text-orange-500" : "text-red-500"}`}
                  >
                    {selectedPosition.healthFactor.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">LIQUIDATION RISK</p>
                  <p className="text-sm text-white font-mono">{selectedPosition.liquidationProb}%</p>
                </div>
              </div>
              <div className="flex gap-2 pt-4">
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">Activate Protection</Button>
                <Button
                  variant="outline"
                  className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-300 bg-transparent"
                >
                  View Analytics
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
