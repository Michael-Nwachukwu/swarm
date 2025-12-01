"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Send, Bot, User, X, Minimize2, Maximize2, Loader2 } from "lucide-react"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: number
}

interface AiChatProps {
  onClose?: () => void
  minimized?: boolean
  onToggleMinimize?: () => void
}

export function AiChat({ onClose, minimized = false, onToggleMinimize }: AiChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "I'm Sentinel AI, your DeFi risk oracle assistant. I can help you understand your positions, analyze risks, and answer questions about liquidation protection. What would you like to know?",
      timestamp: Date.now(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      timestamp: Date.now(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setIsLoading(true)

    try {
      // Call backend AI agent endpoint
      const response = await fetch("http://localhost:8787/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: "user", content: userMessage.content },
          ],
        }),
      })

      if (!response.ok) throw new Error("Failed to get AI response")

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let assistantMessage = ""

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value)
          assistantMessage += chunk

          // Update message as it streams in
          setMessages((prev) => {
            const lastMsg = prev[prev.length - 1]
            if (lastMsg && lastMsg.role === "assistant" && lastMsg.id === "streaming") {
              return [
                ...prev.slice(0, -1),
                {
                  ...lastMsg,
                  content: assistantMessage,
                },
              ]
            } else {
              return [
                ...prev,
                {
                  id: "streaming",
                  role: "assistant",
                  content: assistantMessage,
                  timestamp: Date.now(),
                },
              ]
            }
          })
        }
      }

      // Finalize message
      setMessages((prev) => {
        const lastMsg = prev[prev.length - 1]
        if (lastMsg && lastMsg.id === "streaming") {
          return [
            ...prev.slice(0, -1),
            {
              ...lastMsg,
              id: Date.now().toString(),
            },
          ]
        }
        return prev
      })
    } catch (error) {
      console.error("AI Chat error:", error)

      // Fallback to mock response
      const mockResponse: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: getMockResponse(userMessage.content),
        timestamp: Date.now(),
      }
      setMessages((prev) => [...prev, mockResponse])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={onToggleMinimize}
          className="h-14 w-14 rounded-full bg-orange-500 hover:bg-orange-600 shadow-lg"
        >
          <Bot className="w-6 h-6" />
        </Button>
      </div>
    )
  }

  return (
    <Card className="fixed bottom-4 right-4 w-96 h-[600px] bg-neutral-900 border-neutral-700 shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <CardHeader className="pb-3 border-b border-neutral-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
              <Bot className="w-5 h-5 text-black" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-white tracking-wider">SENTINEL AI</CardTitle>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                <span className="text-xs text-neutral-400">Online</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {onToggleMinimize && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleMinimize}
                className="text-neutral-400 hover:text-white h-8 w-8"
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            )}
            {onClose && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-neutral-400 hover:text-white h-8 w-8"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {/* Messages */}
      <CardContent className="flex-1 p-0 overflow-hidden">
        <ScrollArea className="h-full p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "assistant" && (
                  <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <Bot className="w-4 h-4 text-orange-500" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] rounded-lg p-3 ${
                    message.role === "user"
                      ? "bg-orange-500 text-black"
                      : "bg-neutral-800 text-white border border-neutral-700"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <span className="text-xs opacity-60 mt-2 block">
                    {new Date(message.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {message.role === "user" && (
                  <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <User className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-orange-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-orange-500" />
                </div>
                <div className="bg-neutral-800 rounded-lg p-3 border border-neutral-700">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>

      {/* Input */}
      <div className="p-4 border-t border-neutral-700">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about your positions..."
            className="bg-neutral-800 border-neutral-600 text-white placeholder-neutral-400"
            disabled={isLoading}
          />
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="bg-orange-500 hover:bg-orange-600 text-black"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-neutral-500 mt-2">
          Powered by <span className="text-orange-500">Groq AI</span> • Press Enter to send
        </p>
      </div>
    </Card>
  )
}

// Mock AI responses for demo
function getMockResponse(userInput: string): string {
  const input = userInput.toLowerCase()

  if (input.includes("health factor") || input.includes("hf")) {
    return `Health Factor is the ratio of your collateral value to your debt. Here's what the levels mean:

**Safe (≥1.5):** Your position is healthy. Low liquidation risk.
**Moderate (1.2-1.5):** Watch closely. Consider adding collateral.
**High Risk (1.1-1.2):** Liquidation risk increasing. Hedge recommended.
**Critical (<1.1):** Immediate action needed. Risk of liquidation.

Your Aave position has HF: 1.67 (Safe)
Your Compound position has HF: 1.33 (Moderate)

Would you like me to analyze liquidation probabilities?`
  }

  if (input.includes("liquidat") || input.includes("risk")) {
    return `Based on current market conditions, here's your liquidation risk analysis:

**Aave V3 @ Arbitrum:**
- Current HF: 1.67
- 1 hour risk: 4.8%
- 24 hour risk: 12.3%
- Recommendation: Monitor

**Compound V3 @ Base:**
- Current HF: 1.33
- 1 hour risk: 18.3%
- 24 hour risk: 35.7%
- Recommendation: Consider hedging 25-50%

The Risk Scoring Agent uses ML models that factor in:
- Price volatility
- Market sentiment
- Historical liquidations
- MEV risk

Want me to explain hedging strategies?`
  }

  if (input.includes("hedge") || input.includes("protect")) {
    return `Sentinel Swarm uses autonomous hedging to protect your positions:

**How it works:**
1. Watcher Agent detects high risk (HF < 1.3)
2. Risk Scoring Agent calculates liquidation probability
3. Execution Agent opens perp short position (hedge)
4. If collateral price drops, hedge gains offset losses

**Execution:**
- Uses Synthetix V3 on Base (cheapest gas: $0.10)
- Leveraged hedges (10-15x) require minimal capital
- Session keys = no manual signatures needed

**Example:**
If ETH drops 20%, your $100k collateral loses $20k, but your $100k short hedge gains $20k = net neutral.

Would you like to activate protection?`
  }

  if (input.includes("activate") || input.includes("enable")) {
    return `To activate protection:

1. Go to **Intelligence** tab
2. Select positions to protect
3. Choose risk tolerance:
   - Conservative: Hedge at HF 1.5
   - Moderate: Hedge at HF 1.3
   - Aggressive: Hedge at HF 1.1

4. Grant session key (one-time)
5. Set max protection fee per hedge

**Cost estimate:**
- Monthly: $50-150 (varies with volatility)
- Per hedge: $2-5 gas + 0.1% fee

Protection activates in ~30 seconds!`
  }

  if (input.includes("how") || input.includes("work")) {
    return `Sentinel Swarm uses 6 specialized AI agents:

**1. Master Sentinel (me!)** - Orchestrates everything
**2. Watcher Agent** - Monitors positions every 30s
**3. Price Oracle** - Pyth + Chainlink price feeds
**4. Risk Scoring** - ML-based liquidation predictions
**5. Execution Agent** - Autonomous hedge execution
**6. Notification Agent** - Telegram alerts

All running on Cloudflare Workers (edge-native, ultra-fast).

The swarm works 24/7, even when you're offline!`
  }

  // Default response
  return `I can help you with:

• **Position Analysis** - "What's my health factor?"
• **Risk Assessment** - "What's my liquidation risk?"
• **Protection Setup** - "How do I activate protection?"
• **Hedging Strategy** - "Explain hedging"
• **System Info** - "How does this work?"

Try asking: "What's my health factor?" or "How risky is my Compound position?"`
}
