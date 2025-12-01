"use client"

import { useState, useEffect } from "react"
import { ChevronRight, Eye, Brain, Shield, TrendingUp, Lock, Menu, X, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ConnectButton, useActiveAccount } from "thirdweb/react"
import { client, supportedChains, appMetadata } from "@/lib/thirdweb"
import { AiChat } from "@/components/ai-chat"
import DashboardPage from "./command-center/page"
import PositionsPage from "./agent-network/page"
import AlertsPage from "./operations/page"
import ProtectionPage from "./intelligence/page"
import SettingsPage from "./systems/page"

export default function TacticalDashboard() {
  const account = useActiveAccount()

  // Initialize from localStorage or default to "dashboard"
  const [activeSection, setActiveSection] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sentinel-active-section') || "dashboard"
    }
    return "dashboard"
  })

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('sentinel-sidebar-collapsed')
      return stored === 'true'
    }
    return false
  })

  const [showNav, setShowNav] = useState(false)
  const [showAiChat, setShowAiChat] = useState(false)
  const [aiChatMinimized, setAiChatMinimized] = useState(true)

  // Persist active section to localStorage
  useEffect(() => {
    localStorage.setItem('sentinel-active-section', activeSection)
  }, [activeSection])

  // Persist sidebar state to localStorage
  useEffect(() => {
    localStorage.setItem('sentinel-sidebar-collapsed', String(sidebarCollapsed))
  }, [sidebarCollapsed])

  const navItems = [
    { id: "dashboard", icon: Eye, label: "DASHBOARD" },
    { id: "positions", icon: TrendingUp, label: "POSITIONS" },
    { id: "alerts", icon: Shield, label: "ALERTS" },
    { id: "protection", icon: Brain, label: "PROTECTION" },
    { id: "settings", icon: Lock, label: "SETTINGS" },
  ]

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div
        className={`${sidebarCollapsed ? "w-16" : "w-70"} bg-neutral-900 border-r border-neutral-700 transition-all duration-300 fixed md:relative z-50 md:z-auto h-full overflow-y-auto`}
      >
        <div className="p-4 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between mb-8">
              <div className={`${sidebarCollapsed ? "hidden" : "block"}`}>
                <h1 className="text-orange-500 font-bold text-lg tracking-wider">SENTINEL SWARM</h1>
                <p className="text-neutral-500 text-xs">DeFi ORACLE v1.0</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="text-neutral-400 hover:text-orange-500"
              >
                <ChevronRight
                  className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform ${sidebarCollapsed ? "" : "rotate-180"}`}
                />
              </Button>
            </div>

            <nav className="space-y-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveSection(item.id)
                    setShowNav(false)
                  }}
                  className={`w-full flex items-center gap-3 p-3 rounded transition-colors ${activeSection === item.id
                      ? "bg-orange-500 text-white"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-800"
                    }`}
                >
                  <item.icon className="w-5 h-5 md:w-5 md:h-5 sm:w-6 sm:h-6" />
                  {!sidebarCollapsed && <span className="text-sm font-medium">{item.label}</span>}
                </button>
              ))}
            </nav>

            {!sidebarCollapsed && (
              <div className="mt-8 p-4 bg-neutral-800 border border-neutral-700 rounded">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
                  <span className="text-xs text-white">SYSTEM ONLINE</span>
                </div>
                <div className="text-xs text-neutral-500">
                  <div>AGENTS: 847 ACTIVE</div>
                  <div>MONITORING: REAL-TIME</div>
                  <div>STATUS: INITIALIZED</div>
                </div>
              </div>
            )}
          </div>

          {/* Wallet Connection - Footer */}
          <div className="mt-auto pt-4 border-t border-neutral-700">
            <ConnectButton
              client={client}
              appMetadata={appMetadata}
              chains={supportedChains}
              theme="dark"
              connectButton={{
                label: sidebarCollapsed ? "" : "CONNECT WALLET",
                className: sidebarCollapsed
                  ? "w-10 h-10 bg-orange-500 hover:bg-orange-600 rounded-full flex items-center justify-center"
                  : "w-full bg-orange-500 hover:bg-orange-600 text-black font-mono text-sm"
              }}
              connectModal={{
                title: "Connect to Sentinel Swarm",
                titleIcon: "https://sentinel-swarm.app/icon.png",
              }}
            />
          </div>
        </div>
      </div>

      {/* Mobile Overlay */}
      {!sidebarCollapsed && showNav && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setShowNav(false)} />
      )}

      {/* Main Content */}
      <div className={`flex-1 flex flex-col`}>
        {/* Top Toolbar */}
        <div className="h-16 bg-neutral-800 border-b border-neutral-700 flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden text-neutral-400"
              onClick={() => setShowNav(!showNav)}
            >
              {showNav ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
            <div className="text-sm text-neutral-400">
              SENTINEL SWARM / <span className="text-orange-500">{activeSection.toUpperCase()}</span>
            </div>
          </div>
          <div className="text-xs text-neutral-500">LAST UPDATE: {new Date().toLocaleString()}</div>
        </div>

        {/* Dashboard Content */}
        <div className="flex-1 overflow-auto">
          {activeSection === "dashboard" && <DashboardPage />}
          {activeSection === "positions" && <PositionsPage />}
          {activeSection === "alerts" && <AlertsPage />}
          {activeSection === "protection" && <ProtectionPage />}
          {activeSection === "settings" && <SettingsPage />}
        </div>
      </div>

      {/* AI Chat Assistant */}
      {showAiChat && (
        <AiChat
          minimized={aiChatMinimized}
          onToggleMinimize={() => setAiChatMinimized(!aiChatMinimized)}
          onClose={() => {
            setShowAiChat(false)
            setAiChatMinimized(true)
          }}
        />
      )}

      {/* AI Chat Floating Button */}
      {!showAiChat && (
        <AiChat
          minimized={true}
          onToggleMinimize={() => {
            setShowAiChat(true)
            setAiChatMinimized(false)
          }}
        />
      )}
    </div>
  )
}
