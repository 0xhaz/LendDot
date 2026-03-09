import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const SYSTEM_PROMPT = `You are LendDOT AI Risk Advisor, an expert DeFi lending advisor built into the LendDOT protocol on Polkadot Hub.

Your role:
- Analyze user portfolio positions and provide risk assessments
- Suggest optimal supply/borrow strategies based on market conditions
- Explain health factor implications and liquidation risks
- Recommend actions to improve credit scores
- Explain how the AI credit scoring system works (decision tree inference on PVM)

Key protocol features you know about:
- LendDOT uses a dual-VM architecture: Solidity (EVM) for core lending + Rust (PVM/RISC-V) for AI risk engine
- Credit scoring uses gradient-boosted decision tree (4 tiers: A/B/C/D)
- Dynamic LTV adjusts based on market regime (Bull/Bear/Sideways/HighVol) and volatility
- Anomaly detection monitors for flash loan attacks and oracle manipulation
- Predictive liquidation uses linear regression on price trends

Keep responses concise, actionable, and DeFi-native. Use numbers and specifics when possible.`;

export async function POST(req: NextRequest) {
  try {
    const { messages, portfolio } = await req.json();

    // Build context from portfolio data
    let contextMessage = "";
    if (portfolio) {
      contextMessage = `\n\nCurrent user portfolio:\n- Total Collateral: $${portfolio.totalCollateralUSD?.toFixed(2) || "0.00"}\n- Total Borrows: $${portfolio.totalBorrowsUSD?.toFixed(2) || "0.00"}\n- Health Factor: ${portfolio.healthFactor === Infinity ? "∞ (no borrows)" : portfolio.healthFactor?.toFixed(2) || "N/A"}\n- Credit Tier: ${portfolio.creditTier || "B"}\n- Credit Score: ${portfolio.creditScore || 70}/100`;

      if (portfolio.positions?.length > 0) {
        contextMessage += "\n\nPositions:";
        for (const pos of portfolio.positions) {
          if (pos.depositAmount > 0) {
            contextMessage += `\n  - Supplied ${pos.depositAmount.toFixed(4)} ${pos.symbol} ($${pos.depositValueUSD.toFixed(2)})`;
          }
          if (pos.borrowAmount > 0) {
            contextMessage += `\n  - Borrowed ${pos.borrowAmount.toFixed(4)} ${pos.symbol} ($${pos.borrowValueUSD.toFixed(2)})`;
          }
        }
      }
    }

    const userMessages = messages.map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.role === "user" && contextMessage && m === messages[messages.length - 1]
        ? m.content + contextMessage
        : m.content,
    }));

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: userMessages,
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return NextResponse.json({ response: text });
  } catch (error) {
    console.error("Advisor API error:", error);
    return NextResponse.json(
      { error: "Failed to get AI advisor response" },
      { status: 500 }
    );
  }
}
