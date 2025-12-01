"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"
import { Search, FileText, Eye, Download, Globe, Shield, AlertTriangle, Lock, Zap, Plus } from "lucide-react"
import { useActiveAccount } from "thirdweb/react"
import { ProtectionWizard } from "@/components/protection-wizard"
import type { LendingPosition, UserConfig } from "@/lib/types"

interface Report {
  id: string
  title: string
  classification: string
  source: string
  location: string
  date: string
  status: string
  threat: string
  summary: string
  tags: string[]
}

interface Protection {
  id: string
  position: string
  riskTolerance: string
  maxFee: number
  status: string
  hedgeCapacity: string
  sessionKey: string
  expires: string
  hedgesExecuted: number
  capitalSaved: string
}

export default function IntelligencePage() {
  const account = useActiveAccount()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [selectedProtection, setSelectedProtection] = useState<Protection | null>(null)
  const [riskTolerance, setRiskTolerance] = useState("moderate")
  const [showWizard, setShowWizard] = useState(false)
  const [positions, setPositions] = useState<LendingPosition[]>([])
  const [loading, setLoading] = useState(false)

  // Fetch user positions when wallet connects
  useEffect(() => {
    if (account?.address && showWizard) {
      setLoading(true)
      fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/positions?walletAddress=${account.address}`)
        .then(res => res.json())
        .then(data => setPositions(data.positions || []))
        .catch(err => console.error('Failed to fetch positions:', err))
        .finally(() => setLoading(false))
    }
  }, [account?.address, showWizard])

  const handleWizardComplete = (config: UserConfig) => {
    console.log('Protection activated:', config)
    setShowWizard(false)
    // Refresh protections list
    // TODO: Fetch updated protections from API
  }

  const reports: Report[] = [
    {
      id: "INT-2025-001",
      title: "CYBERCRIME NETWORK ANALYSIS",
      classification: "TOP SECRET",
      source: "SIGINT",
      location: "Eastern Europe",
      date: "2025-06-17",
      status: "verified",
      threat: "high",
      summary: "Detailed analysis of emerging cybercrime syndicate operating across multiple jurisdictions",
      tags: ["cybercrime", "international", "financial"],
    },
    {
      id: "INT-2025-002",
      title: "ROGUE AGENT COMMUNICATIONS",
      classification: "SECRET",
      source: "HUMINT",
      location: "Berlin",
      date: "2025-06-16",
      status: "pending",
      threat: "critical",
      summary: "Intercepted communications suggesting potential security breach in European operations",
      tags: ["internal", "security", "communications"],
    },
    {
      id: "INT-2025-003",
      title: "ARMS TRAFFICKING ROUTES",
      classification: "CONFIDENTIAL",
      source: "OSINT",
      location: "Middle East",
      date: "2025-06-15",
      status: "verified",
      threat: "medium",
      summary: "Updated intelligence on weapons smuggling corridors through Mediterranean region",
      tags: ["trafficking", "weapons", "maritime"],
    },
    {
      id: "INT-2025-004",
      title: "TERRORIST CELL SURVEILLANCE",
      classification: "TOP SECRET",
      source: "HUMINT",
      location: "North Africa",
      date: "2025-06-14",
      status: "active",
      threat: "critical",
      summary: "Ongoing surveillance of suspected terrorist cell planning coordinated attacks",
      tags: ["terrorism", "surveillance", "coordinated"],
    },
    {
      id: "INT-2025-005",
      title: "DIPLOMATIC INTELLIGENCE BRIEF",
      classification: "SECRET",
      source: "DIPLOMATIC",
      location: "Asia Pacific",
      date: "2025-06-13",
      status: "verified",
      threat: "low",
      summary: "Political developments affecting regional security and operational considerations",
      tags: ["diplomatic", "political", "regional"],
    },
  ]

  const protections: Protection[] = [
    {
      id: "PROT-001",
      position: "Aave V3 @ Arbitrum",
      riskTolerance: "moderate",
      maxFee: 200,
      status: "active",
      hedgeCapacity: "$50,000",
      sessionKey: "Active",
      expires: "2025-09-25",
      hedgesExecuted: 3,
      capitalSaved: "$12,450",
    },
    {
      id: "PROT-002",
      position: "Compound V3 @ Base",
      riskTolerance: "aggressive",
      maxFee: 100,
      status: "inactive",
      hedgeCapacity: "$30,000",
      sessionKey: "Not Granted",
      expires: "N/A",
      hedgesExecuted: 0,
      capitalSaved: "$0",
    },
    {
      id: "PROT-003",
      position: "Morpho @ Ethereum",
      riskTolerance: "conservative",
      maxFee: 300,
      status: "active",
      hedgeCapacity: "$75,000",
      sessionKey: "Active",
      expires: "2025-12-31",
      hedgesExecuted: 8,
      capitalSaved: "$32,800",
    },
  ]

  const getClassificationColor = (classification: string) => {
    switch (classification) {
      case "TOP SECRET":
        return "bg-red-500/20 text-red-500"
      case "SECRET":
        return "bg-orange-500/20 text-orange-500"
      case "CONFIDENTIAL":
        return "bg-neutral-500/20 text-neutral-300"
      default:
        return "bg-white/20 text-white"
    }
  }

  const getThreatColor = (threat: string) => {
    switch (threat) {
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "verified":
        return "bg-white/20 text-white"
      case "pending":
        return "bg-orange-500/20 text-orange-500"
      case "active":
        return "bg-white/20 text-white"
      default:
        return "bg-neutral-500/20 text-neutral-300"
    }
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "conservative":
        return "bg-white/20 text-white"
      case "moderate":
        return "bg-orange-500/20 text-orange-500"
      case "aggressive":
        return "bg-red-500/20 text-red-500"
      default:
        return "bg-neutral-500/20 text-neutral-300"
    }
  }

  const filteredReports = reports.filter(
    (report) =>
      report.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      report.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      report.tags.some((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase())),
  )

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-wider">INTELLIGENCE CENTER</h1>
          <p className="text-sm text-neutral-400">Classified reports and threat analysis</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setShowWizard(true)}
            disabled={!account}
            className="bg-orange-500 hover:bg-orange-600 text-black font-bold"
          >
            <Plus className="w-4 h-4 mr-2" />
            ACTIVATE PROTECTION
          </Button>
        </div>
      </div>

      {/* Stats and Search */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-2 bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <Input
                placeholder="Search intelligence reports..."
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
                <p className="text-xs text-neutral-400 tracking-wider">TOTAL REPORTS</p>
                <p className="text-2xl font-bold text-white font-mono">1,247</p>
              </div>
              <FileText className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">CRITICAL THREATS</p>
                <p className="text-2xl font-bold text-red-500 font-mono">12</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">ACTIVE SOURCES</p>
                <p className="text-2xl font-bold text-white font-mono">89</p>
              </div>
              <Globe className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">ACTIVE PROTECTIONS</p>
                <p className="text-2xl font-bold text-white font-mono">2</p>
              </div>
              <Shield className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">HEDGES EXECUTED</p>
                <p className="text-2xl font-bold text-orange-500 font-mono">11</p>
              </div>
              <Zap className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">TOTAL HEDGE CAPACITY</p>
                <p className="text-2xl font-bold text-white font-mono">$155K</p>
              </div>
              <Lock className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-700">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-neutral-400 tracking-wider">CAPITAL PROTECTED</p>
                <p className="text-2xl font-bold text-white font-mono">$45.25K</p>
              </div>
              <Eye className="w-8 h-8 text-white" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Intelligence Reports */}
      <Card className="bg-neutral-900 border-neutral-700">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-neutral-300 tracking-wider">INTELLIGENCE REPORTS</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredReports.map((report) => (
              <div
                key={report.id}
                className="border border-neutral-700 rounded p-4 hover:border-orange-500/50 transition-colors cursor-pointer"
                onClick={() => setSelectedReport(report)}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start gap-3">
                      <FileText className="w-5 h-5 text-neutral-400 mt-0.5" />
                      <div className="flex-1">
                        <h3 className="text-sm font-bold text-white tracking-wider">{report.title}</h3>
                        <p className="text-xs text-neutral-400 font-mono">{report.id}</p>
                      </div>
                    </div>

                    <p className="text-sm text-neutral-300 ml-8">{report.summary}</p>

                    <div className="flex flex-wrap gap-2 ml-8">
                      {report.tags.map((tag: string) => (
                        <Badge key={tag} className="bg-neutral-800 text-neutral-300 text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    <div className="flex flex-wrap gap-2">
                      <Badge className={getClassificationColor(report.classification)}>{report.classification}</Badge>
                      <Badge className={getThreatColor(report.threat)}>{report.threat.toUpperCase()}</Badge>
                      <Badge className={getStatusColor(report.status)}>{report.status.toUpperCase()}</Badge>
                    </div>

                    <div className="text-xs text-neutral-400 space-y-1">
                      <div className="flex items-center gap-2">
                        <Globe className="w-3 h-3" />
                        <span>{report.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Shield className="w-3 h-3" />
                        <span>{report.source}</span>
                      </div>
                      <div className="font-mono">{report.date}</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Protection Configurations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {protections.map((prot) => (
          <Card
            key={prot.id}
            className="bg-neutral-900 border-neutral-700 hover:border-orange-500/50 transition-colors cursor-pointer"
            onClick={() => setSelectedProtection(prot)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-white tracking-wider">{prot.position}</CardTitle>
                  <p className="text-xs text-neutral-400 font-mono">{prot.id}</p>
                </div>
                <Badge
                  className={
                    prot.status === "active" ? "bg-orange-500/20 text-orange-500" : "bg-neutral-500/20 text-neutral-300"
                  }
                >
                  {prot.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">RISK TOLERANCE</p>
                  <Badge className={getRiskColor(prot.riskTolerance)}>{prot.riskTolerance.toUpperCase()}</Badge>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">MAX FEE</p>
                  <p className="text-sm text-white font-mono">${prot.maxFee}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">HEDGES EXECUTED</p>
                  <p className="text-sm text-white font-mono">{prot.hedgesExecuted}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-400 tracking-wider mb-1">CAPITAL SAVED</p>
                  <p className="text-sm text-orange-500 font-mono">{prot.capitalSaved}</p>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-400">Session Key</span>
                  <span className="text-white">{prot.sessionKey}</span>
                </div>
                {prot.sessionKey === "Active" && (
                  <div className="flex justify-between text-xs">
                    <span className="text-neutral-400">Expires</span>
                    <span className="text-white font-mono">{prot.expires}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="bg-neutral-900 border-neutral-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-xl font-bold text-white tracking-wider">{selectedReport.title}</CardTitle>
                <p className="text-sm text-neutral-400 font-mono">{selectedReport.id}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedReport(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-2">CLASSIFICATION</h3>
                    <div className="flex gap-2">
                      <Badge className={getClassificationColor(selectedReport.classification)}>
                        {selectedReport.classification}
                      </Badge>
                      <Badge className={getThreatColor(selectedReport.threat)}>
                        THREAT: {selectedReport.threat.toUpperCase()}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-2">SOURCE DETAILS</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Source Type:</span>
                        <span className="text-white font-mono">{selectedReport.source}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Location:</span>
                        <span className="text-white">{selectedReport.location}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Date:</span>
                        <span className="text-white font-mono">{selectedReport.date}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Status:</span>
                        <Badge className={getStatusColor(selectedReport.status)}>
                          {selectedReport.status.toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-2">TAGS</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedReport.tags.map((tag: string) => (
                        <Badge key={tag} className="bg-neutral-800 text-neutral-300">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-2">THREAT ASSESSMENT</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-neutral-400">Threat Level</span>
                        <Badge className={getThreatColor(selectedReport.threat)}>
                          {selectedReport.threat.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="w-full bg-neutral-800 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 ${
                            selectedReport.threat === "critical"
                              ? "bg-red-500 w-full"
                              : selectedReport.threat === "high"
                                ? "bg-orange-500 w-3/4"
                                : selectedReport.threat === "medium"
                                  ? "bg-neutral-400 w-1/2"
                                  : "bg-white w-1/4"
                          }`}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-2">EXECUTIVE SUMMARY</h3>
                <p className="text-sm text-neutral-300 leading-relaxed">{selectedReport.summary}</p>
              </div>

              <div className="flex gap-2 pt-4 border-t border-neutral-700">
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">
                  <Eye className="w-4 h-4 mr-2" />
                  View Full Report
                </Button>
                <Button
                  variant="outline"
                  className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-300 bg-transparent"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
                <Button
                  variant="outline"
                  className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-300 bg-transparent"
                >
                  Share Intel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Protection Detail Modal */}
      {selectedProtection && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="bg-neutral-900 border-neutral-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-white tracking-wider">
                  {selectedProtection.position}
                </CardTitle>
                <p className="text-sm text-neutral-400 font-mono">{selectedProtection.id}</p>
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedProtection(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-3">PROTECTION SETTINGS</h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-neutral-400 tracking-wider mb-2">RISK TOLERANCE</p>
                    <div className="flex gap-2">
                      {["conservative", "moderate", "aggressive"].map((level) => (
                        <Button
                          key={level}
                          size="sm"
                          variant={riskTolerance === level ? "default" : "outline"}
                          onClick={() => setRiskTolerance(level)}
                          className={riskTolerance === level ? "bg-orange-500 text-black" : "border-neutral-700"}
                        >
                          {level.charAt(0).toUpperCase() + level.slice(1)}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-2">
                      <p className="text-xs text-neutral-400 tracking-wider">MAX PROTECTION FEE</p>
                      <span className="text-sm text-white font-mono">${selectedProtection.maxFee}</span>
                    </div>
                    <Slider defaultValue={[selectedProtection.maxFee]} max={500} step={10} className="w-full" />
                    <p className="text-xs text-neutral-500 mt-1">Monthly protection cost estimate: $50-150</p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-neutral-300 tracking-wider mb-3">SESSION KEY MANAGEMENT</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Status</span>
                    <Badge
                      className={
                        selectedProtection.sessionKey === "Active"
                          ? "bg-orange-500/20 text-orange-500"
                          : "bg-neutral-500/20 text-neutral-300"
                      }
                    >
                      {selectedProtection.sessionKey}
                    </Badge>
                  </div>
                  {selectedProtection.sessionKey === "Active" && (
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Expires</span>
                      <span className="text-white font-mono">{selectedProtection.expires}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Permissions</span>
                    <span className="text-white text-xs">Hedge, Rebalance</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t border-neutral-700">
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">
                  {selectedProtection.sessionKey === "Active" ? "Revoke" : "Grant"} Session Key
                </Button>
                <Button
                  variant="outline"
                  className="border-neutral-700 text-neutral-400 hover:bg-neutral-800 bg-transparent"
                >
                  View History
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Protection Wizard */}
      {showWizard && (
        <ProtectionWizard
          positions={positions}
          onClose={() => setShowWizard(false)}
          onComplete={handleWizardComplete}
        />
      )}
    </div>
  )
}
