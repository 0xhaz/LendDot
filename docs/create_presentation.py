#!/usr/bin/env python3
"""Generate LendDot Architecture Presentation (PPTX)"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

# ── Color palette ──
PINK = RGBColor(0xE6, 0x00, 0x7A)
DARK_BG = RGBColor(0x0F, 0x17, 0x2A)
DARK_CARD = RGBColor(0x1E, 0x29, 0x3B)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_GRAY = RGBColor(0xBB, 0xBB, 0xBB)
GREEN = RGBColor(0x22, 0xC5, 0x5E)
ORANGE = RGBColor(0xF9, 0x73, 0x16)
BLUE = RGBColor(0x38, 0xBD, 0xF8)
PURPLE = RGBColor(0xA7, 0x8B, 0xFA)
YELLOW = RGBColor(0xFA, 0xCC, 0x15)


def set_slide_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_text_box(slide, left, top, width, height, text, font_size=18, color=WHITE,
                 bold=False, alignment=PP_ALIGN.LEFT, font_name='Calibri'):
    txBox = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font_name
    p.alignment = alignment
    return txBox


def add_rounded_rect(slide, left, top, width, height, fill_color):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE,
        Inches(left), Inches(top), Inches(width), Inches(height)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.fill.background()
    shape.shadow.inherit = False
    return shape


def add_card(slide, left, top, width, height, title, body_lines, title_color=PINK, body_color=LIGHT_GRAY):
    rect = add_rounded_rect(slide, left, top, width, height, DARK_CARD)
    # Title
    txBox = slide.shapes.add_textbox(
        Inches(left + 0.3), Inches(top + 0.25), Inches(width - 0.6), Inches(0.5)
    )
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.size = Pt(16)
    p.font.color.rgb = title_color
    p.font.bold = True
    p.font.name = 'Calibri'
    # Body
    y_offset = 0.8
    for line in body_lines:
        txBox2 = slide.shapes.add_textbox(
            Inches(left + 0.3), Inches(top + y_offset), Inches(width - 0.6), Inches(0.35)
        )
        tf2 = txBox2.text_frame
        tf2.word_wrap = True
        p2 = tf2.paragraphs[0]
        p2.text = line
        p2.font.size = Pt(13)
        p2.font.color.rgb = body_color
        p2.font.name = 'Calibri'
        y_offset += 0.35
    return rect


def add_arrow(slide, left, top, width=0.8, height=0.01, color=PINK):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RIGHT_ARROW, Inches(left), Inches(top), Inches(width), Inches(0.35)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape


def add_down_arrow(slide, left, top, width=0.35, height=0.5, color=PINK):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.DOWN_ARROW, Inches(left), Inches(top), Inches(width), Inches(height)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape


# ═══════════════════════════════════════════════
# SLIDE 1: Title
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])  # blank
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 1.5, 1.5, 10, 1.2, 'LendDot', font_size=60, color=PINK, bold=True)
add_text_box(slide, 1.5, 2.8, 10, 0.8, 'AI-Powered Lending on Polkadot Hub', font_size=28, color=WHITE)
add_text_box(slide, 1.5, 3.8, 10, 0.6, 'On-Chain Machine Learning Credit Scoring via PVM (RISC-V)', font_size=18, color=LIGHT_GRAY)

add_text_box(slide, 1.5, 5.5, 10, 0.5, 'Polkadot Hackathon 2025', font_size=16, color=LIGHT_GRAY)
add_text_box(slide, 1.5, 6.0, 10, 0.5, 'Chain: Polkadot Hub Westend TestNet  |  Dual-VM: EVM + PVM', font_size=14, color=RGBColor(0x88, 0x88, 0x88))

# Speaker notes
slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Welcome everyone. Today I'm presenting LendDot — the first lending protocol "
    "to run machine learning inference directly on-chain using Polkadot Hub's PVM, "
    "which is their RISC-V based virtual machine. "
    "LendDot doesn't just lend and borrow — it scores users with an AI credit tier "
    "and adjusts rates dynamically, all verifiable on-chain. "
    "Let me walk you through the architecture."
)


# ═══════════════════════════════════════════════
# SLIDE 2: The Problem
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 1, 0.5, 11, 0.8, 'The Problem with DeFi Lending Today', font_size=36, color=PINK, bold=True)

problems = [
    ('One-Size-Fits-All Rates', 'Every borrower pays the same rate regardless of creditworthiness. A veteran with perfect repayment history pays the same as a brand-new wallet.', ORANGE),
    ('No On-Chain Identity', 'DeFi has no credit scoring. Off-chain solutions rely on oracles and centralized APIs — defeating the purpose of decentralization.', ORANGE),
    ('Reactive Liquidation', 'Current protocols only liquidate AFTER the threshold is breached. There\'s no predictive warning system for users.', ORANGE),
    ('Opaque Risk Models', 'Risk parameters are set by governance votes, not by data-driven models. No protocol adjusts terms based on individual user behavior.', ORANGE),
]

for i, (title, desc, color) in enumerate(problems):
    y = 1.7 + i * 1.3
    add_card(slide, 1, y, 11.3, 1.1, f'  {title}', [f'  {desc}'], title_color=color)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Current DeFi lending is fundamentally broken in four ways. "
    "First, everyone pays the same rate — there's no concept of creditworthiness. "
    "A wallet with 3 years of perfect repayment history gets the same terms as a brand-new address. "
    "Second, there's no on-chain identity or credit scoring — existing solutions rely on centralized oracles. "
    "Third, liquidation is reactive — users only find out they're at risk when it's too late. "
    "Fourth, risk parameters are set by human governance votes, not by data. "
    "LendDot solves ALL of these by running machine learning directly on-chain."
)


# ═══════════════════════════════════════════════
# SLIDE 3: The Solution — LendDot Overview
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 1, 0.5, 11, 0.8, 'The Solution: LendDot', font_size=36, color=PINK, bold=True)
add_text_box(slide, 1, 1.2, 11, 0.5, 'AI-Powered Lending with On-Chain Credit Scoring', font_size=18, color=LIGHT_GRAY)

features = [
    ('On-Chain AI Credit Scoring', 'ML decision tree runs as RISC-V\nbytecode on PVM. 8 features →\n4 tiers (A/B/C/D). Fully\ndeterministic & verifiable.', GREEN),
    ('Personalized Rates', 'Better credit = lower rates.\nTier A: 15% discount\nTier D: 50% premium\nRewards good behavior.', BLUE),
    ('Predictive Risk Alerts', 'Real-time health monitoring\nwith early warning system.\nAlerts BEFORE liquidation,\nnot after.', YELLOW),
    ('Dual-AI Architecture', 'On-chain PVM for scoring\n(fast, cheap, verifiable).\nOff-chain Claude for advice\n(nuanced, conversational).', PURPLE),
]

for i, (title, desc, color) in enumerate(features):
    x = 0.6 + i * 3.15
    add_rounded_rect(slide, x, 2.0, 2.95, 3.8, DARK_CARD)
    # Color bar at top
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(x), Inches(2.0), Inches(2.95), Inches(0.06)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = color
    bar.line.fill.background()

    add_text_box(slide, x + 0.2, 2.3, 2.55, 0.6, title, font_size=17, color=color, bold=True)
    add_text_box(slide, x + 0.2, 3.0, 2.55, 2.5, desc, font_size=13, color=LIGHT_GRAY)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: LendDot solves these problems with four key innovations. "
    "First, on-chain AI credit scoring — a gradient-boosted decision tree running as RISC-V bytecode "
    "on Polkadot's PVM. It analyzes 8 on-chain features and assigns users to one of four tiers. "
    "Second, personalized rates — Tier A users get a 15% rate discount, while Tier D pays a 50% premium. "
    "This creates a positive feedback loop: good behavior is rewarded with cheaper borrowing. "
    "Third, predictive risk alerts — we warn users BEFORE they hit liquidation, not after. "
    "Fourth, a dual-AI architecture combining on-chain PVM for fast deterministic scoring "
    "with off-chain Claude for nuanced, conversational risk advice."
)


# ═══════════════════════════════════════════════
# SLIDE 4: System Architecture
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'System Architecture', font_size=36, color=PINK, bold=True)

# Frontend box
add_card(slide, 0.5, 1.3, 3.5, 2.2, '  Frontend', [
    '  Next.js 16 + TypeScript',
    '  wagmi v3 / viem',
    '  shadcn/ui + Tailwind',
    '  Real-time contract reads',
], title_color=BLUE)

# Arrow from frontend
add_arrow(slide, 4.1, 2.2, 0.8, 0.01, BLUE)

# EVM box
add_card(slide, 5.0, 1.3, 3.5, 2.2, '  EVM Contracts (Solidity)', [
    '  LendingPool — core lending',
    '  PriceOracle — asset prices',
    '  InterestRateModel — rates',
    '  ERC-20 Mock Tokens (4)',
], title_color=GREEN)

# Arrow from EVM to PVM
add_arrow(slide, 8.6, 2.2, 0.8, 0.01, PURPLE)

# PVM box
add_card(slide, 9.5, 1.3, 3.5, 2.2, '  PVM Contract (Rust/RISC-V)', [
    '  AI Risk Engine — 2KB',
    '  ML Decision Tree (depth-4)',
    '  8 features → 4 tiers',
    '  ABI-compatible with EVM',
], title_color=PURPLE)

# AI Advisor box (bottom left)
add_card(slide, 0.5, 4.2, 3.5, 2.2, '  AI Risk Advisor', [
    '  Claude Sonnet (off-chain)',
    '  Portfolio context injection',
    '  Natural language analysis',
    '  Conversational risk advice',
], title_color=YELLOW)

# ML Pipeline box (bottom center)
add_card(slide, 5.0, 4.2, 3.5, 2.2, '  ML Training Pipeline', [
    '  LightGBM (off-chain)',
    '  10K synthetic DeFi profiles',
    '  Tree export → Rust encoding',
    '  93.4% accuracy (F1: 0.92)',
], title_color=ORANGE)

# Polkadot Hub box (bottom right)
add_card(slide, 9.5, 4.2, 3.5, 2.2, '  Polkadot Hub TestNet', [
    '  Chain ID: 420420421',
    '  Dual-VM: EVM + PVM',
    '  Shared address space',
    '  Single RPC endpoint',
], title_color=PINK)

# Connecting arrows
add_down_arrow(slide, 2.1, 3.6, 0.35, 0.5, YELLOW)
add_down_arrow(slide, 6.6, 3.6, 0.35, 0.5, ORANGE)
add_down_arrow(slide, 11.1, 3.6, 0.35, 0.5, PINK)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Here's the full system architecture. "
    "At the top left, our Next.js frontend talks to the blockchain via wagmi and viem. "
    "In the center, our Solidity EVM contracts handle the core DeFi logic — "
    "deposits, borrows, repays, price oracle, and interest rate calculations. "
    "On the right, and this is what's unique — our PVM contract. "
    "It's a Rust smart contract compiled to RISC-V bytecode, running a gradient-boosted decision tree "
    "that scores users into credit tiers. EVM and PVM share the same address space on Polkadot Hub, "
    "so the frontend calls both through a single RPC endpoint. "
    "At the bottom, we have the AI advisor powered by Claude for natural language risk analysis, "
    "the ML training pipeline that produced the decision tree, "
    "and the Polkadot Hub chain that ties it all together."
)


# ═══════════════════════════════════════════════
# SLIDE 5: Credit Scoring Deep Dive
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'On-Chain AI Credit Scoring', font_size=36, color=PINK, bold=True)
add_text_box(slide, 0.5, 1.0, 12, 0.5, 'Gradient-Boosted Decision Tree → RISC-V Bytecode → PVM Contract', font_size=16, color=LIGHT_GRAY)

# 8 Features (left)
add_rounded_rect(slide, 0.5, 1.7, 4, 5.0, DARK_CARD)
add_text_box(slide, 0.7, 1.8, 3.6, 0.4, '8 Input Features', font_size=18, color=GREEN, bold=True)

features_list = [
    ('wallet_age_blocks', '18%'),
    ('total_tx_count', '8%'),
    ('repayment_history_score', '28%'),
    ('collateral_diversity', '6%'),
    ('current_utilization_ratio', '14%'),
    ('asset_volatility_30d', '12%'),
    ('avg_position_duration', '5%'),
    ('historical_liquidation_count', '9%'),
]

for i, (feat, imp) in enumerate(features_list):
    y = 2.35 + i * 0.52
    add_text_box(slide, 0.7, y, 2.8, 0.4, feat, font_size=12, color=WHITE, font_name='Consolas')
    add_text_box(slide, 3.5, y, 0.8, 0.4, imp, font_size=12, color=LIGHT_GRAY, alignment=PP_ALIGN.RIGHT)

# Arrow
add_arrow(slide, 4.6, 3.9, 1.0, 0.01, GREEN)
add_text_box(slide, 4.6, 3.4, 1.0, 0.4, 'PVM\nCall', font_size=11, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

# Decision Tree (center)
add_rounded_rect(slide, 5.8, 1.7, 3.5, 5.0, DARK_CARD)
add_text_box(slide, 6.0, 1.8, 3.1, 0.4, 'Decision Tree (Depth-4)', font_size=18, color=PURPLE, bold=True)
tree_lines = [
    'if liquidations == 0:',
    '  if repayment > 60:',
    '    if wallet_age > 50K:',
    '      → Tier A (score 90)',
    '    else:',
    '      → Tier B (score 70)',
    '  else:',
    '    if volatility ≤ 0.20:',
    '      → Tier B',
    '    else:',
    '      → Tier C (score 50)',
    'else:',
    '  if repayment > 80:',
    '    if utilization ≤ 0.60:',
    '      → Tier C',
    '    else:',
    '      → Tier D (score 30)',
    '  else:',
    '    → Tier D',
]
for i, line in enumerate(tree_lines):
    y = 2.35 + i * 0.23
    c = GREEN if '→ Tier A' in line else BLUE if '→ Tier B' in line else YELLOW if '→ Tier C' in line else RGBColor(0xFF, 0x66, 0x66) if '→ Tier D' in line else LIGHT_GRAY
    add_text_box(slide, 6.0, y, 3.1, 0.3, line, font_size=10, color=c, font_name='Consolas')

# Arrow
add_arrow(slide, 9.4, 3.9, 1.0, 0.01, PURPLE)
add_text_box(slide, 9.4, 3.4, 1.0, 0.4, 'ABI\nEncode', font_size=11, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

# Output Tiers (right)
add_rounded_rect(slide, 10.5, 1.7, 2.5, 5.0, DARK_CARD)
add_text_box(slide, 10.7, 1.8, 2.1, 0.4, '4 Output Tiers', font_size=18, color=PINK, bold=True)

tiers = [
    ('Tier A', '90', '80%', '0.85x', GREEN),
    ('Tier B', '70', '70%', '1.00x', BLUE),
    ('Tier C', '50', '55%', '1.30x', YELLOW),
    ('Tier D', '30', '50%', '1.50x', RGBColor(0xFF, 0x66, 0x66)),
]

for i, (tier, score, ltv, rate, color) in enumerate(tiers):
    y = 2.4 + i * 1.05
    add_rounded_rect(slide, 10.7, y, 2.1, 0.9, RGBColor(0x15, 0x20, 0x33))
    add_text_box(slide, 10.8, y + 0.05, 1.0, 0.3, tier, font_size=16, color=color, bold=True)
    add_text_box(slide, 10.8, y + 0.35, 2.0, 0.2, f'Score: {score}  |  LTV: {ltv}', font_size=10, color=LIGHT_GRAY)
    add_text_box(slide, 10.8, y + 0.6, 2.0, 0.2, f'Rate: {rate}', font_size=10, color=WHITE)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Let me dive into the credit scoring model. "
    "On the left, 8 features are extracted from on-chain data — the most important being "
    "repayment history score at 28% importance, wallet age at 18%, and utilization ratio at 14%. "
    "These features are passed to our PVM contract via a standard ABI-encoded call. "
    "In the center, the decision tree — trained with LightGBM at 93.4% accuracy — "
    "evaluates the features through a depth-4 tree. The first split is on liquidation count: "
    "zero liquidations opens the path to Tier A or B, while any liquidations push toward C or D. "
    "On the right, the four output tiers. Tier A gets an 80% LTV with a 15% rate discount. "
    "Tier D gets a 50% LTV with a 50% rate premium. "
    "This entire inference runs in the PVM execution environment as 2 kilobytes of RISC-V bytecode."
)


# ═══════════════════════════════════════════════
# SLIDE 6: Dual-VM Architecture
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'Dual-VM: EVM + PVM on Polkadot Hub', font_size=36, color=PINK, bold=True)
add_text_box(slide, 0.5, 1.0, 12, 0.5, 'Same chain, same address space, same RPC — two virtual machines', font_size=18, color=LIGHT_GRAY)

# EVM side
add_rounded_rect(slide, 0.5, 1.8, 5.8, 4.8, DARK_CARD)
add_text_box(slide, 0.7, 1.9, 5.4, 0.5, 'EVM (Solidity)', font_size=24, color=GREEN, bold=True)
add_text_box(slide, 0.7, 2.5, 5.4, 0.4, 'Core DeFi Logic — Battle-tested, auditable', font_size=14, color=LIGHT_GRAY)

evm_items = [
    'LendingPool.sol — deposit, withdraw, borrow, repay',
    'PriceOracle.sol — asset price feeds',
    'InterestRateModel.sol — utilization-based rate curves',
    'ERC-20 Tokens — DOT, USDT, USDC, WETH',
    'Health Factor calculation & liquidation logic',
    '63 unit tests passing (Foundry)',
]
for i, item in enumerate(evm_items):
    add_text_box(slide, 1.0, 3.05 + i * 0.42, 5.0, 0.4, f'•  {item}', font_size=13, color=WHITE)

# PVM side
add_rounded_rect(slide, 7.0, 1.8, 5.8, 4.8, DARK_CARD)
add_text_box(slide, 7.2, 1.9, 5.4, 0.5, 'PVM (Rust / RISC-V)', font_size=24, color=PURPLE, bold=True)
add_text_box(slide, 7.2, 2.5, 5.4, 0.4, 'AI Inference — Performant, deterministic', font_size=14, color=LIGHT_GRAY)

pvm_items = [
    'AI Risk Engine — ML credit scoring on-chain',
    'Gradient-boosted decision tree (depth-4)',
    'Compiled to RISC-V via polkavm toolchain',
    'Contract size: ~2 KB (highly optimized)',
    'ABI-compatible — called like any EVM contract',
    '39 unit tests passing (cargo test)',
]
for i, item in enumerate(pvm_items):
    add_text_box(slide, 7.5, 3.05 + i * 0.42, 5.0, 0.4, f'•  {item}', font_size=13, color=WHITE)

# Shared layer
add_rounded_rect(slide, 0.5, 6.8, 12.3, 0.55, PINK)
add_text_box(slide, 0.7, 6.82, 12, 0.5, 'Polkadot Hub — Shared Address Space  |  Single RPC  |  Cross-VM Interop  |  Chain ID: 420420421',
             font_size=14, color=WHITE, bold=True, alignment=PP_ALIGN.CENTER)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: This is what makes Polkadot Hub special for our use case. "
    "On the left, our EVM contracts — standard Solidity, battle-tested patterns, "
    "handling deposits, borrows, repays, oracle prices, and interest rates. "
    "63 unit tests, deployed with Foundry. "
    "On the right, our PVM contract — Rust compiled to RISC-V bytecode. "
    "It runs the AI credit scoring model. Only 2 kilobytes. 39 unit tests. "
    "And here's the key insight: both VMs share the same address space on Polkadot Hub. "
    "The frontend makes a single RPC call to read from both. "
    "No bridges, no cross-chain messages, no oracles. "
    "EVM for proven DeFi logic, PVM for performant AI inference. Best of both worlds."
)


# ═══════════════════════════════════════════════
# SLIDE 7: Tech Stack
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'Technology Stack', font_size=36, color=PINK, bold=True)

# 3 columns
cols = [
    ('Frontend', BLUE, [
        ('Framework', 'Next.js 16'),
        ('Language', 'TypeScript'),
        ('Styling', 'TailwindCSS v4'),
        ('Components', 'shadcn/ui'),
        ('Wallet', 'wagmi v3 + viem'),
        ('AI Chat', 'Claude Sonnet API'),
    ]),
    ('Smart Contracts', GREEN, [
        ('EVM', 'Solidity 0.8.28'),
        ('PVM', 'Rust (no_std)'),
        ('Target', 'riscv64emac'),
        ('Toolchain', 'Foundry + polkatool'),
        ('Testing', '102 tests total'),
        ('Deploy', 'forge script'),
    ]),
    ('ML Pipeline', ORANGE, [
        ('Training', 'LightGBM'),
        ('Data', '10K synthetic profiles'),
        ('Model', 'Decision tree (depth-4)'),
        ('Accuracy', '93.4% (F1: 0.92)'),
        ('Export', 'JSON → Rust encoding'),
        ('Inference', 'On-chain (PVM)'),
    ]),
]

for i, (title, color, items) in enumerate(cols):
    x = 0.5 + i * 4.3
    add_rounded_rect(slide, x, 1.3, 3.9, 5.2, DARK_CARD)
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(1.3), Inches(3.9), Inches(0.06))
    bar.fill.solid()
    bar.fill.fore_color.rgb = color
    bar.line.fill.background()
    add_text_box(slide, x + 0.3, 1.6, 3.3, 0.5, title, font_size=22, color=color, bold=True)

    for j, (label, value) in enumerate(items):
        y = 2.3 + j * 0.65
        add_text_box(slide, x + 0.3, y, 1.5, 0.3, label, font_size=12, color=LIGHT_GRAY)
        add_text_box(slide, x + 0.3, y + 0.25, 3.0, 0.3, value, font_size=14, color=WHITE, bold=True)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Here's our full technology stack. "
    "The frontend is Next.js 16 with TypeScript, TailwindCSS, and shadcn/ui components. "
    "Wallet integration uses wagmi v3 and viem — standard Ethereum tooling that works "
    "seamlessly with Polkadot Hub's EVM. "
    "Smart contracts are written in Solidity for the core DeFi logic and Rust for the PVM risk engine. "
    "The Rust contract targets riscv64emac and is linked with polkatool v0.26. "
    "We have 102 tests total — 63 Solidity and 39 Rust. "
    "The ML pipeline uses LightGBM to train on 10,000 synthetic DeFi profiles, "
    "achieving 93.4% accuracy. The trained tree is exported to JSON, "
    "then manually encoded as Rust if/else branches for on-chain inference."
)


# ═══════════════════════════════════════════════
# SLIDE 8: User Flow
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'User Journey', font_size=36, color=PINK, bold=True)

flow_steps = [
    ('1', 'Connect\nWallet', BLUE, 'MetaMask on\nPolkadot Hub'),
    ('2', 'Get Test\nTokens', GREEN, 'Faucet mints\n10K each'),
    ('3', 'Supply\nCollateral', GREEN, 'Deposit DOT\nas collateral'),
    ('4', 'AI Credit\nScoring', PURPLE, 'PVM scores\nyour wallet'),
    ('5', 'Borrow at\nYour Rate', ORANGE, 'Personalized\nAPY by tier'),
    ('6', 'Monitor\nPortfolio', YELLOW, 'Health factor\n& alerts'),
    ('7', 'AI Risk\nAdvisor', YELLOW, 'Claude analyzes\nyour risk'),
]

for i, (num, title, color, desc) in enumerate(flow_steps):
    x = 0.4 + i * 1.82
    # Circle with number
    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x + 0.45), Inches(1.5), Inches(0.7), Inches(0.7))
    circle.fill.solid()
    circle.fill.fore_color.rgb = color
    circle.line.fill.background()
    tf = circle.text_frame
    tf.word_wrap = False
    p = tf.paragraphs[0]
    p.text = num
    p.font.size = Pt(24)
    p.font.color.rgb = WHITE
    p.font.bold = True
    p.alignment = PP_ALIGN.CENTER

    # Title
    add_text_box(slide, x, 2.4, 1.6, 0.8, title, font_size=15, color=WHITE, bold=True, alignment=PP_ALIGN.CENTER)
    # Description
    add_text_box(slide, x, 3.3, 1.6, 0.8, desc, font_size=11, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

    # Arrow between steps
    if i < len(flow_steps) - 1:
        add_arrow(slide, x + 1.55, 1.72, 0.3, 0.01, RGBColor(0x44, 0x44, 0x44))

# Bottom detail cards
add_card(slide, 0.5, 4.5, 3.8, 2.2, '  The AI Scoring Moment', [
    '  When you visit the Borrow page:',
    '  1. Frontend reads your positions',
    '  2. Computes 8 features from data',
    '  3. Calls PVM contract (eth_call)',
    '  4. Receives tier + rate modifier',
    '  5. Displays personalized rate',
], title_color=PURPLE)

add_card(slide, 4.8, 4.5, 3.8, 2.2, '  What Users See', [
    '  • Credit tier badge (A/B/C/D)',
    '  • Personalized borrow rate',
    '  • Adjusted max LTV',
    '  • Health factor visualization',
    '  • Liquidation alerts',
    '  • "Scored by PVM AI Risk Engine"',
], title_color=BLUE)

add_card(slide, 9.1, 4.5, 3.8, 2.2, '  What Happens On-Chain', [
    '  • EVM: deposit/borrow/repay txns',
    '  • PVM: credit score computation',
    '  • Oracle: price feed updates',
    '  • Interest: accrues per-block',
    '  • Health: checked before borrows',
    '  • All verifiable via block explorer',
], title_color=GREEN)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Here's the user journey through LendDot. "
    "Connect wallet, get test tokens from the faucet, supply collateral. "
    "Then the magic happens at step 4 — the PVM AI risk engine scores your wallet. "
    "This happens automatically when you visit the borrow page. "
    "The frontend reads your on-chain positions, extracts 8 features, "
    "calls the PVM contract, and receives your credit tier. "
    "Step 5 shows your personalized rate — Tier A gets a discount, Tier D pays a premium. "
    "Then you monitor your portfolio with health factor visualization and alerts, "
    "and optionally chat with Claude for detailed risk analysis."
)


# ═══════════════════════════════════════════════
# SLIDE 9: Deployed Contracts
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'Deployed & Verified', font_size=36, color=PINK, bold=True)
add_text_box(slide, 0.5, 1.0, 12, 0.5, 'Live on Polkadot Hub Westend TestNet — All contracts operational', font_size=18, color=LIGHT_GRAY)

# Contract table
contracts_data = [
    ('LendingPool', 'EVM', 'Solidity', '0xAB71884EB0Fda707c1B4C40874925801C739Cb65', GREEN),
    ('PriceOracle', 'EVM', 'Solidity', '0x72c7C0c2A3DAcDC1FcBe2F3fABc2450b10Cc8c85', GREEN),
    ('AI Risk Engine', 'PVM', 'Rust', '0xb9eed1261aba78e9b8e9fc2be542494372556e1c', PURPLE),
    ('DOT Token', 'EVM', 'Solidity', '0x9698E81F4314ADF1fE4E70F54907a869c25edB79', BLUE),
    ('USDT Token', 'EVM', 'Solidity', '0x2e7617bb67dB8d4f0D4A6115776255a742e8EAc3', BLUE),
    ('USDC Token', 'EVM', 'Solidity', '0xa624dA6FDc7E47cceAc2715300566Eb7bD7E450e', BLUE),
    ('WETH Token', 'EVM', 'Solidity', '0x2D8636b831bcC1ABB9D4Ad7c07156836CDC5edd3', BLUE),
]

# Header
add_rounded_rect(slide, 0.5, 1.7, 12.3, 0.5, PINK)
headers = [('Contract', 0.7, 2.5), ('VM', 3.5, 0.8), ('Lang', 4.5, 1.0), ('Address', 5.7, 7.0)]
for text, x, w in headers:
    add_text_box(slide, x, 1.72, w, 0.4, text, font_size=14, color=WHITE, bold=True)

for i, (name, vm, lang, addr, color) in enumerate(contracts_data):
    y = 2.3 + i * 0.55
    bg_color = DARK_CARD if i % 2 == 0 else RGBColor(0x16, 0x20, 0x32)
    add_rounded_rect(slide, 0.5, y, 12.3, 0.5, bg_color)
    add_text_box(slide, 0.7, y + 0.02, 2.5, 0.4, name, font_size=13, color=color, bold=True)
    add_text_box(slide, 3.5, y + 0.02, 0.8, 0.4, vm, font_size=13, color=WHITE)
    add_text_box(slide, 4.5, y + 0.02, 1.0, 0.4, lang, font_size=13, color=LIGHT_GRAY)
    add_text_box(slide, 5.7, y + 0.02, 7.0, 0.4, addr, font_size=11, color=LIGHT_GRAY, font_name='Consolas')

# Stats at bottom
stats = [
    ('Total Tests', '102', GREEN),
    ('Contract Size (PVM)', '~2 KB', PURPLE),
    ('Markets', '4 assets', BLUE),
    ('ML Accuracy', '93.4%', ORANGE),
]
for i, (label, value, color) in enumerate(stats):
    x = 0.5 + i * 3.2
    add_rounded_rect(slide, x, 6.2, 2.8, 0.9, DARK_CARD)
    add_text_box(slide, x + 0.2, 6.25, 2.4, 0.3, label, font_size=11, color=LIGHT_GRAY)
    add_text_box(slide, x + 0.2, 6.55, 2.4, 0.4, value, font_size=22, color=color, bold=True)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Everything is deployed and live on Polkadot Hub Westend TestNet. "
    "7 contracts total — notice the AI Risk Engine highlighted in purple. "
    "That's our PVM contract, written in Rust, only about 2 kilobytes. "
    "The rest are standard EVM Solidity contracts. "
    "We have 102 tests across both VMs, 4 active markets, "
    "and the ML model achieves 93.4% accuracy on our test set. "
    "All of this is verifiable on the block explorer."
)


# ═══════════════════════════════════════════════
# SLIDE 10: What Makes LendDot Unique
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

add_text_box(slide, 0.5, 0.3, 12, 0.8, 'What Makes LendDot Unique', font_size=36, color=PINK, bold=True)

unique_items = [
    ('First On-Chain ML on PVM', 'A real machine learning model (gradient-boosted tree) running as a PVM smart contract on Polkadot Hub. Not an oracle. Not off-chain. Actual inference on-chain.', PURPLE, '1'),
    ('Dual-VM Synergy', 'EVM for proven DeFi patterns + PVM for performant AI computation. One chain, one RPC, shared address space. No bridges or cross-chain complexity.', GREEN, '2'),
    ('Personalized DeFi', 'Every user gets a unique credit tier that determines their borrowing rate and LTV. Good behavior is rewarded. Risk is priced individually — not collectively.', BLUE, '3'),
    ('Dual-AI Architecture', 'Deterministic on-chain ML (PVM) for fast, verifiable scoring + reasoning-capable off-chain LLM (Claude) for nuanced risk advice. Best of both AI paradigms.', YELLOW, '4'),
    ('Fully Transparent', 'Credit scoring logic is on-chain and verifiable. Users can inspect the decision tree, understand their tier, and see exactly how their rate is calculated.', ORANGE, '5'),
]

for i, (title, desc, color, num) in enumerate(unique_items):
    y = 1.4 + i * 1.15
    add_rounded_rect(slide, 0.5, y, 12.3, 1.0, DARK_CARD)
    # Number circle
    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.8), Inches(y + 0.15), Inches(0.55), Inches(0.55))
    circle.fill.solid()
    circle.fill.fore_color.rgb = color
    circle.line.fill.background()
    tf = circle.text_frame
    p = tf.paragraphs[0]
    p.text = num
    p.font.size = Pt(20)
    p.font.color.rgb = WHITE
    p.font.bold = True
    p.alignment = PP_ALIGN.CENTER

    add_text_box(slide, 1.6, y + 0.05, 10.5, 0.35, title, font_size=17, color=color, bold=True)
    add_text_box(slide, 1.6, y + 0.45, 10.5, 0.5, desc, font_size=12, color=LIGHT_GRAY)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Five things that make LendDot stand out. "
    "First — we believe this is the first actual ML model running on PVM. Not a price oracle, "
    "not an off-chain computation — real gradient-boosted tree inference on-chain. "
    "Second — dual-VM synergy. EVM and PVM working together on one chain, no bridges needed. "
    "Third — personalized DeFi. Every user gets individual terms based on their on-chain behavior. "
    "Fourth — dual-AI. On-chain ML for deterministic scoring, off-chain Claude for conversational advice. "
    "Fifth — full transparency. The credit scoring logic is on-chain. Anyone can verify how tiers are assigned."
)


# ═══════════════════════════════════════════════
# SLIDE 11: Thank You / Demo
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, DARK_BG)

for _ in range(2):
    pass

add_text_box(slide, 1.5, 1.5, 10, 1.2, 'Thank You', font_size=56, color=PINK, bold=True, alignment=PP_ALIGN.CENTER)
add_text_box(slide, 1.5, 3.0, 10, 0.8, 'LendDot — AI-Powered Lending on Polkadot Hub', font_size=24, color=WHITE, alignment=PP_ALIGN.CENTER)

add_text_box(slide, 1.5, 4.2, 10, 0.5, 'Live Demo Available', font_size=20, color=GREEN, bold=True, alignment=PP_ALIGN.CENTER)
add_text_box(slide, 1.5, 4.8, 10, 0.5, 'Polkadot Hub Westend TestNet  |  Chain ID: 420420421', font_size=14, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

# Key metrics
metrics = [
    ('7', 'Deployed\nContracts'),
    ('102', 'Passing\nTests'),
    ('2 KB', 'PVM Contract\nSize'),
    ('93.4%', 'ML Model\nAccuracy'),
]

for i, (val, label) in enumerate(metrics):
    x = 1.8 + i * 2.7
    add_rounded_rect(slide, x, 5.5, 2.2, 1.3, DARK_CARD)
    add_text_box(slide, x, 5.6, 2.2, 0.6, val, font_size=30, color=PINK, bold=True, alignment=PP_ALIGN.CENTER)
    add_text_box(slide, x, 6.2, 2.2, 0.5, label, font_size=12, color=LIGHT_GRAY, alignment=PP_ALIGN.CENTER)

slide.notes_slide.notes_text_frame.text = (
    "DIALOG: Thank you for your attention. LendDot demonstrates that AI-powered DeFi "
    "is possible today on Polkadot Hub. 7 deployed contracts across two virtual machines, "
    "102 passing tests, a 2-kilobyte ML model running on-chain, and 93.4% accuracy "
    "on our credit scoring model. I'm happy to do a live demo or answer any questions."
)


# ── Save ──
output_path = '/Volumes/extreme/Projects/Hackathons/LendDOT/docs/LendDot_Architecture_Presentation.pptx'
prs.save(output_path)
print(f'Saved: {output_path}')
