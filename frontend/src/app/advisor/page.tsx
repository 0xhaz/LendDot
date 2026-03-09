"use client";

import { useState, useRef, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePositions } from "@/hooks/usePositions";
import { useCreditScore } from "@/hooks/useCreditScore";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "How is my portfolio health?",
  "What should I do to improve my credit score?",
  "Is it safe to borrow more?",
  "Explain the risk tiers",
];

export default function AdvisorPage() {
  const { positions, healthFactor, totalCollateralUSD, totalBorrowsUSD } =
    usePositions();
  const creditScore = useCreditScore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (content: string) => {
    if (!content.trim() || loading) return;

    const userMsg: Message = { role: "user", content: content.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          portfolio: {
            totalCollateralUSD,
            totalBorrowsUSD,
            healthFactor,
            creditTier: creditScore.tier,
            creditScore: creditScore.score,
            positions,
          },
        }),
      });

      const data = await res.json();
      if (data.response) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.response },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Sorry, I encountered an error. Please try again.",
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Failed to connect to the AI advisor. Make sure the ANTHROPIC_API_KEY is set.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">AI Risk Advisor</h1>
        <p className="text-muted-foreground mt-1">
          Powered by Claude + PVM on-chain risk engine
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Chat Panel */}
        <div className="md:col-span-2">
          <Card className="flex flex-col h-[600px]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Chat with AI Advisor</CardTitle>
              <CardDescription>
                Ask about your portfolio, risk management, or DeFi strategies
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0">
              {/* Messages */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2"
              >
                {messages.length === 0 && (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center space-y-4">
                      <p className="text-muted-foreground text-sm">
                        Ask me anything about your LendDOT positions, risk
                        management, or DeFi strategies.
                      </p>
                      <div className="flex flex-wrap gap-2 justify-center">
                        {QUICK_PROMPTS.map((prompt) => (
                          <Button
                            key={prompt}
                            variant="outline"
                            size="sm"
                            onClick={() => sendMessage(prompt)}
                          >
                            {prompt}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-lg px-4 py-2 text-sm">
                      <span className="animate-pulse">Thinking...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="flex gap-2">
                <Input
                  placeholder="Ask about your portfolio risk..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(input);
                    }
                  }}
                  disabled={loading}
                />
                <Button
                  onClick={() => sendMessage(input)}
                  disabled={!input.trim() || loading}
                >
                  Send
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Context Panel */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Your Context</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Credit Tier</span>
                <span className="font-mono font-bold">
                  Tier {creditScore.tier}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Score</span>
                <span className="font-mono">{creditScore.score}/100</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Health Factor</span>
                <span className="font-mono">
                  {isFinite(healthFactor) ? healthFactor.toFixed(2) : "\u221E"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Collateral</span>
                <span className="font-mono">
                  ${totalCollateralUSD.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Borrows</span>
                <span className="font-mono">
                  ${totalBorrowsUSD.toFixed(2)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">How It Works</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p>
                The AI Advisor combines Claude&apos;s intelligence with LendDOT&apos;s
                on-chain PVM risk engine data.
              </p>
              <p>
                It sees your real-time portfolio, credit score, and market
                conditions to give personalized advice.
              </p>
              <p className="text-xs">
                Risk engine inference runs on Polkadot PVM (RISC-V) for
                trustless, verifiable AI decisions.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
