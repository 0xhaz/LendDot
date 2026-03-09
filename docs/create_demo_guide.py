#!/usr/bin/env python3
"""Generate LendDot Demo Navigation Guide (DOCX)"""

from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT

doc = Document()

# ── Styles ──
style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(11)
style.paragraph_format.space_after = Pt(6)

# ── Title Page ──
for _ in range(6):
    doc.add_paragraph()

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run('LendDot')
run.font.size = Pt(40)
run.font.color.rgb = RGBColor(0xE6, 0x00, 0x7A)
run.bold = True

subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = subtitle.add_run('Demo Navigation Guide')
run.font.size = Pt(24)
run.font.color.rgb = RGBColor(0x66, 0x66, 0x66)

tagline = doc.add_paragraph()
tagline.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = tagline.add_run('AI-Powered Lending on Polkadot Hub')
run.font.size = Pt(14)
run.font.color.rgb = RGBColor(0x99, 0x99, 0x99)
run.italic = True

info = doc.add_paragraph()
info.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = info.add_run('\nPolkadot Hackathon 2025\nChain: Polkadot Hub Westend TestNet (420420421)')
run.font.size = Pt(11)
run.font.color.rgb = RGBColor(0x99, 0x99, 0x99)

doc.add_page_break()

# ── Table of Contents ──
doc.add_heading('Table of Contents', level=1)
toc_items = [
    '1. Pre-Demo Setup',
    '2. Step 1 — Connect Wallet',
    '3. Step 2 — Get Test Tokens (Faucet)',
    '4. Step 3 — Explore Dashboard',
    '5. Step 4 — Supply Collateral (Lend)',
    '6. Step 5 — Borrow Assets',
    '7. Step 6 — Review Portfolio',
    '8. Step 7 — AI Risk Advisor',
    '9. Step 8 — Demonstrate Risk Scenarios',
    '10. Closing & Q&A Talking Points',
    'Appendix A — Deployed Contract Addresses',
    'Appendix B — Troubleshooting',
]
for item in toc_items:
    p = doc.add_paragraph(item)
    p.paragraph_format.space_after = Pt(2)

doc.add_page_break()

# ── Pre-Demo Setup ──
doc.add_heading('1. Pre-Demo Setup', level=1)
doc.add_heading('Checklist', level=2)

checklist = [
    ('MetaMask Installed', 'Ensure MetaMask browser extension is installed and unlocked.'),
    ('Westend Network Added', 'Add custom network:\n  • Network Name: Polkadot Hub Westend\n  • RPC URL: https://westend-asset-hub-eth-rpc.polkadot.io\n  • Chain ID: 420420421\n  • Currency Symbol: WND\n  • Block Explorer: https://westend-asset-hub-eth-blockscout.parity-chains.parity.io'),
    ('WND for Gas', 'Get testnet WND from the Polkadot faucet (https://faucet.polkadot.io/westend) — you need a small amount for transaction fees.'),
    ('Frontend Running', 'Run: cd frontend && pnpm dev\nOpen: http://localhost:3000'),
    ('Browser Ready', 'Use Chrome/Brave with MetaMask. Clear any previous demo state if needed.'),
    ('Anthropic API Key', 'Ensure frontend/.env.local has ANTHROPIC_API_KEY set for AI Advisor to work.'),
]

for title_text, desc in checklist:
    p = doc.add_paragraph()
    run = p.add_run(f'☐  {title_text}')
    run.bold = True
    run.font.size = Pt(11)
    p2 = doc.add_paragraph(desc)
    p2.paragraph_format.left_indent = Cm(1)
    p2.paragraph_format.space_after = Pt(8)

doc.add_page_break()

# ── Step-by-step sections ──
steps = [
    {
        'heading': '2. Step 1 — Connect Wallet',
        'page': 'Any Page (Navbar)',
        'time': '~30 seconds',
        'dialog': (
            '"Let\'s start by connecting our wallet. LendDot runs on Polkadot Hub\'s Westend TestNet — '
            'this is Polkadot\'s EVM-compatible layer that also supports a second virtual machine called PVM, '
            'which we\'ll see in action shortly."'
        ),
        'actions': [
            'Click the "Connect Wallet" button in the top-right corner of the navbar.',
            'MetaMask will pop up — approve the connection.',
            'Your wallet address will appear in the navbar, confirming you\'re connected.',
            'If prompted to switch networks, approve switching to Polkadot Hub Westend.',
        ],
        'talking_points': [
            'LendDot uses wagmi + viem for wallet integration — standard EVM tooling.',
            'The chain supports both Solidity (EVM) and Rust (PVM) contracts at the same address space.',
            'All transactions use legacy format (no EIP-1559) as required by Polkadot Hub.',
        ],
    },
    {
        'heading': '3. Step 2 — Get Test Tokens (Faucet)',
        'page': 'Faucet (/faucet)',
        'time': '~1 minute',
        'dialog': (
            '"Before we can lend or borrow, we need test tokens. LendDot supports four assets: '
            'DOT, USDT, USDC, and WETH. Our faucet mints 10,000 of each with one click — '
            'these are mock ERC-20 tokens deployed specifically for this testnet demo."'
        ),
        'actions': [
            'Navigate to the Faucet page using the navbar.',
            'You\'ll see four token cards, each showing your current balance.',
            'Click "Mint 10,000 DOT" — wait for the transaction to confirm (~6 seconds).',
            'A green toast notification confirms the mint succeeded.',
            'Repeat for USDT (or skip — DOT is enough for the core demo).',
            'Point out the updated balance showing 10,000 DOT.',
        ],
        'talking_points': [
            'Each token is a standard ERC-20 deployed via our Foundry deploy script.',
            'The faucet calls the mint() function directly — no rate limits for testnet.',
            'Prices are set by our PriceOracle: DOT=$7, USDT=$1, USDC=$1, WETH=$2,500.',
        ],
    },
    {
        'heading': '4. Step 3 — Explore Dashboard',
        'page': 'Dashboard (/)',
        'time': '~1 minute',
        'dialog': (
            '"This is the LendDot dashboard. It shows protocol-wide statistics and all available markets. '
            'Notice the \'PVM Status: Active\' indicator — this confirms our Rust-based AI risk engine '
            'is deployed and responding on-chain. The three feature cards highlight what makes LendDot unique: '
            'on-chain AI credit scoring, predictive liquidation protection, and dynamic risk parameters."'
        ),
        'actions': [
            'Point to the protocol stats: TVL, Total Borrows, Active Markets (4), PVM Status.',
            'Scroll to the feature cards — briefly explain each one.',
            'Show the Market Table with real-time rates for all 4 assets.',
            'Highlight the difference between Supply APY (green) and Borrow APY (orange).',
            'Optionally click "Supply" on DOT to transition to the Lend page.',
        ],
        'talking_points': [
            'TVL and borrows are read live from the LendingPool smart contract via multicall.',
            'APYs are computed client-side from the InterestRateModel parameters.',
            'The PVM Status badge calls the Risk Engine contract to verify it\'s responsive.',
        ],
    },
    {
        'heading': '5. Step 4 — Supply Collateral (Lend)',
        'page': 'Lend (/lend)',
        'time': '~2 minutes',
        'dialog': (
            '"Now let\'s supply DOT as collateral. This is the core lending action — '
            'by depositing DOT, we earn interest AND unlock borrowing power. '
            'The amount we can borrow depends on our AI credit tier, which we\'ll see next."'
        ),
        'actions': [
            'Ensure "Supply" mode is selected (toggle at top).',
            'Select DOT from the asset dropdown.',
            'Enter an amount — e.g., "1000" DOT.',
            'Point out the USD conversion ($7,000) and the market info panel (Supply APY, LTV, etc.).',
            'Click "Supply DOT" — MetaMask will pop up with TWO transactions:',
            '  1. First: ERC-20 Approve (allow LendingPool to spend your DOT)',
            '  2. Second: Deposit (actual supply transaction)',
            'Wait for both to confirm. Toast notifications will show progress.',
            'Point out "Your Position" card updating with the deposited amount.',
        ],
        'talking_points': [
            'The two-step approve → deposit is standard DeFi UX (ERC-20 allowance pattern).',
            'LTV of 65% for DOT means $7,000 collateral → ~$4,550 max borrow power.',
            'But with AI credit scoring, your actual LTV may be higher (up to 80% for Tier A).',
            'Interest accrues per-block using a utilization-based rate curve.',
        ],
    },
    {
        'heading': '6. Step 5 — Borrow Assets',
        'page': 'Borrow (/borrow)',
        'time': '~2 minutes',
        'dialog': (
            '"This is where LendDot\'s AI shines. Watch the credit score badge — '
            'our PVM Risk Engine just analyzed this wallet on-chain using a machine learning '
            'decision tree compiled to RISC-V bytecode. Based on 8 features, it assigned us a credit tier '
            'that determines our borrowing rate and maximum LTV."'
        ),
        'actions': [
            'Navigate to the Borrow page.',
            'PAUSE here — point to the AI Credit Score Badge on the right side.',
            '  • Show the tier letter (likely B for a new wallet)',
            '  • Score: 70/100',
            '  • Adjusted LTV: 70%',
            '  • Rate Modifier: 1.0x (standard)',
            'Select USDT as the borrow asset.',
            'Enter a borrow amount — e.g., "500" USDT.',
            'Point out the "Borrow Info" showing your PERSONALIZED rate (base APY × rate modifier).',
            'Show the Health Factor in the Account Overview — it updates in real-time.',
            'Click "Borrow USDT" — confirm in MetaMask.',
            'Wait for confirmation. Health factor drops from ∞ to a finite number.',
        ],
        'talking_points': [
            'The credit score is computed ON-CHAIN by a PVM (RISC-V) smart contract.',
            'It\'s a gradient-boosted decision tree trained on 10,000 synthetic DeFi profiles.',
            'The 8 features: wallet age, tx count, repayment history, collateral diversity, '
            'utilization ratio, asset volatility, position duration, liquidation count.',
            'Tier A users get 15% rate DISCOUNT — rewarding good behavior.',
            'Tier D users pay 50% PREMIUM — pricing in higher risk.',
            'This is fundamentally different from TradFi credit scores — it\'s transparent, '
            'deterministic, and verifiable on-chain.',
        ],
    },
    {
        'heading': '7. Step 6 — Review Portfolio',
        'page': 'Portfolio (/portfolio)',
        'time': '~2 minutes',
        'dialog': (
            '"The Portfolio page gives a complete overview of our positions. '
            'We can see net worth, total supplied, total borrowed, and most importantly — '
            'the health factor, which tells us how safe our position is from liquidation."'
        ),
        'actions': [
            'Navigate to the Portfolio page.',
            'Walk through the 4 summary cards at the top:',
            '  • Net Worth = Supplied - Borrowed (in USD)',
            '  • Total Supplied: $7,000 (1000 DOT)',
            '  • Total Borrowed: $500 (500 USDT)',
            '  • Health Factor: should be well above 1.0 (safe)',
            'Point to the Health Status bar — green means safe.',
            'Show the AI Credit Score Badge — same tier as borrow page.',
            'Walk through Risk Analysis:',
            '  • Borrow Capacity Used (small percentage)',
            '  • Max Borrow Power (based on credit tier LTV)',
            '  • Available to Borrow (remaining capacity)',
            '  • Safety Buffer (how far from liquidation)',
            'Scroll to Supply Positions — shows DOT with APY.',
            'Scroll to Borrow Positions — shows USDT with personalized rate.',
            'Show the Market Rates table at the bottom — your personalized rate vs. base rate.',
        ],
        'talking_points': [
            'Health Factor = (Collateral × Liquidation Threshold) / Borrows.',
            'HF < 1.0 means you can be liquidated.',
            'The AI credit tier affects your Max Borrow Power — better tier = more borrowing capacity.',
            'All data is read directly from smart contracts — nothing is cached or mocked.',
        ],
    },
    {
        'heading': '8. Step 7 — AI Risk Advisor',
        'page': 'AI Advisor (/advisor)',
        'time': '~2 minutes',
        'dialog': (
            '"LendDot also includes an AI-powered risk advisor. This combines two layers of intelligence: '
            'the on-chain ML model (PVM) for deterministic scoring, and Claude for natural language '
            'risk analysis and personalized advice. Let me ask it about our portfolio."'
        ),
        'actions': [
            'Navigate to the AI Advisor page.',
            'Point out the context panel on the right showing live portfolio data:',
            '  • Credit Tier, Score, Health Factor, Collateral, Borrows',
            'Click one of the quick prompts — e.g., "How is my portfolio health?"',
            'Wait for Claude\'s response (~3-5 seconds).',
            'Read key parts of the response — it will reference your actual positions.',
            'Try another prompt: "What should I do to improve my credit score?"',
            'Show how Claude gives actionable advice based on the tier system.',
            'Point out the "How It Works" section explaining the dual-AI architecture.',
        ],
        'talking_points': [
            'Claude receives your real-time portfolio context — positions, health factor, credit tier.',
            'The system prompt explains LendDot\'s architecture so Claude can give informed advice.',
            'This is a dual-AI approach: deterministic on-chain ML + reasoning-capable off-chain LLM.',
            'On-chain: fast, verifiable, low-cost scoring. Off-chain: nuanced, conversational advice.',
        ],
    },
    {
        'heading': '9. Step 8 — Demonstrate Risk Scenarios (Optional)',
        'page': 'Various',
        'time': '~2 minutes',
        'dialog': (
            '"Let me show what happens when a position becomes risky. '
            'If we borrow more, the health factor drops and the UI starts showing warnings."'
        ),
        'actions': [
            'Go to Borrow page — borrow a larger amount (e.g., 3000 more USDT).',
            'Watch the health factor drop significantly.',
            'Go to Portfolio — the health bar turns yellow/orange.',
            'If HF < 1.5, the Liquidation Alert banner appears with warnings.',
            'Show three severity levels:',
            '  • Yellow (HF < 1.5): "Low Health Factor Warning"',
            '  • Orange (HF < 1.2): "Position At Risk"',
            '  • Red (HF < 1.0): "Liquidation Risk — Immediate Action Required"',
            'Go to AI Advisor — ask "Is it safe to borrow more?"',
            'Claude will warn about the low health factor and suggest adding collateral.',
            'Demonstrate recovery: go to Lend → supply more DOT → health factor improves.',
        ],
        'talking_points': [
            'The liquidation alert component uses predictive analysis, not just current state.',
            'It warns users BEFORE they hit liquidation threshold.',
            'Real protocol would have keeper bots executing liquidations at HF < 1.0.',
            'The AI advisor complements the on-chain engine by explaining WHY you\'re at risk.',
        ],
    },
]

for step in steps:
    doc.add_page_break()
    doc.add_heading(step['heading'], level=1)

    # Meta info
    meta = doc.add_paragraph()
    run = meta.add_run(f"Page: ")
    run.bold = True
    meta.add_run(step['page'])
    meta.add_run(f"    |    ")
    run = meta.add_run(f"Estimated Time: ")
    run.bold = True
    meta.add_run(step['time'])

    # Dialog box
    doc.add_heading('Presenter Dialog', level=2)
    dialog_p = doc.add_paragraph()
    dialog_p.paragraph_format.left_indent = Cm(0.5)
    dialog_p.paragraph_format.space_before = Pt(6)
    dialog_p.paragraph_format.space_after = Pt(12)
    run = dialog_p.add_run(step['dialog'])
    run.italic = True
    run.font.size = Pt(11)
    run.font.color.rgb = RGBColor(0x1A, 0x56, 0xDB)

    # Actions
    doc.add_heading('Actions (Step-by-Step)', level=2)
    for i, action in enumerate(step['actions'], 1):
        p = doc.add_paragraph()
        run = p.add_run(f'{i}. ')
        run.bold = True
        p.add_run(action)
        p.paragraph_format.space_after = Pt(4)

    # Talking points
    doc.add_heading('Key Talking Points', level=2)
    for point in step['talking_points']:
        p = doc.add_paragraph(point, style='List Bullet')
        p.paragraph_format.space_after = Pt(3)

# ── Closing ──
doc.add_page_break()
doc.add_heading('10. Closing & Q&A Talking Points', level=1)

doc.add_heading('Closing Dialog', level=2)
closing = doc.add_paragraph()
closing.paragraph_format.left_indent = Cm(0.5)
run = closing.add_run(
    '"To summarize: LendDot demonstrates that AI-powered DeFi is possible today on Polkadot Hub. '
    'We have a machine learning model running on-chain as RISC-V bytecode via PVM, deterministically '
    'scoring users and adjusting their lending terms. Combined with Claude for conversational risk advice, '
    'this creates a lending experience that\'s smarter, fairer, and more transparent than anything '
    'in traditional finance. The credit score is verifiable, the rates are personalized, and everything '
    'runs on Polkadot\'s shared security model. Thank you."'
)
run.italic = True
run.font.color.rgb = RGBColor(0x1A, 0x56, 0xDB)

doc.add_heading('Anticipated Q&A', level=2)
qa = [
    ('Q: How is the credit score computed on-chain?',
     'A: It\'s a depth-4 gradient-boosted decision tree (trained with LightGBM) hardcoded into a Rust smart contract compiled to RISC-V. The PVM contract takes 8 features as input and returns a tier (A/B/C/D) with associated risk parameters. The inference is purely deterministic — same inputs always produce the same output.'),
    ('Q: Why PVM instead of EVM for the risk engine?',
     'A: PVM runs RISC-V bytecode, which is more efficient for computation-heavy tasks like ML inference. The contract is only 2KB. PVM and EVM share the same address space on Polkadot Hub, so the frontend calls both through the same RPC endpoint.'),
    ('Q: Is the ML model really running on-chain?',
     'A: Yes. The decision tree is encoded as Rust if/else branches compiled to RISC-V. You can verify by calling the contract directly with cast call. There\'s no off-chain oracle or API — the inference happens in the PVM execution environment.'),
    ('Q: How would this work in production?',
     'A: The training pipeline would run off-chain on real historical data. Periodically (e.g., monthly), a new tree would be trained and a governance vote would approve deploying the updated model. The on-chain contract would be upgraded with the new tree parameters.'),
    ('Q: What\'s the role of Claude in this architecture?',
     'A: Claude provides the conversational layer — explaining credit scores, suggesting strategies, and analyzing portfolio risk in natural language. The on-chain PVM model handles the deterministic scoring (fast, cheap, verifiable), while Claude handles the reasoning and explanation (nuanced, contextual).'),
    ('Q: Can users game the credit score?',
     'A: The features are derived from on-chain history — wallet age, transaction count, repayment track record. Gaming would require maintaining good behavior over time, which is exactly the incentive structure we want. The model also factors in liquidation history, making it costly to act recklessly.'),
]

for q, a in qa:
    p = doc.add_paragraph()
    run = p.add_run(q)
    run.bold = True
    p2 = doc.add_paragraph(a)
    p2.paragraph_format.left_indent = Cm(0.5)
    p2.paragraph_format.space_after = Pt(10)

# ── Appendix A ──
doc.add_page_break()
doc.add_heading('Appendix A — Deployed Contract Addresses', level=1)

table = doc.add_table(rows=8, cols=3)
table.style = 'Light Grid Accent 1'
table.alignment = WD_TABLE_ALIGNMENT.CENTER

headers = ['Contract', 'VM', 'Address']
for i, h in enumerate(headers):
    cell = table.rows[0].cells[i]
    cell.text = h
    for p in cell.paragraphs:
        for r in p.runs:
            r.bold = True

contracts = [
    ('LendingPool', 'EVM', '0xAB71884EB0Fda707c1B4C40874925801C739Cb65'),
    ('PriceOracle', 'EVM', '0x72c7C0c2A3DAcDC1FcBe2F3fABc2450b10Cc8c85'),
    ('AI Risk Engine', 'PVM', '0xb9eed1261aba78e9b8e9fc2be542494372556e1c'),
    ('DOT (Mock)', 'EVM', '0x9698E81F4314ADF1fE4E70F54907a869c25edB79'),
    ('USDT (Mock)', 'EVM', '0x2e7617bb67dB8d4f0D4A6115776255a742e8EAc3'),
    ('USDC (Mock)', 'EVM', '0xa624dA6FDc7E47cceAc2715300566Eb7bD7E450e'),
    ('WETH (Mock)', 'EVM', '0x2D8636b831bcC1ABB9D4Ad7c07156836CDC5edd3'),
]

for i, (name, vm, addr) in enumerate(contracts):
    row = table.rows[i + 1]
    row.cells[0].text = name
    row.cells[1].text = vm
    row.cells[2].text = addr

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(12)
p.add_run('Chain: ').bold = True
p.add_run('Polkadot Hub Westend TestNet (Chain ID: 420420421)')
p = doc.add_paragraph()
p.add_run('RPC: ').bold = True
p.add_run('https://westend-asset-hub-eth-rpc.polkadot.io')

# ── Appendix B ──
doc.add_page_break()
doc.add_heading('Appendix B — Troubleshooting', level=1)

issues = [
    ('MetaMask shows wrong chain',
     'Manually add the Polkadot Hub Westend network with Chain ID 420420421 and RPC https://westend-asset-hub-eth-rpc.polkadot.io.'),
    ('Transaction stuck / pending',
     'Polkadot Hub can be slow. Wait up to 30 seconds. If stuck, try resetting MetaMask nonce: Settings → Advanced → Clear Activity & Nonce Data.'),
    ('Faucet mint fails',
     'Ensure you have WND for gas. Get WND from https://faucet.polkadot.io/westend.'),
    ('"Insufficient allowance" error',
     'The approve transaction may not have confirmed yet. Wait a few seconds and retry.'),
    ('AI Advisor returns error',
     'Check that frontend/.env.local has a valid ANTHROPIC_API_KEY. The advisor uses Claude Sonnet via API.'),
    ('Health Factor shows Infinity',
     'This is correct — it means you have no borrows. Health factor is only meaningful when borrowing.'),
    ('Credit Score stuck on Tier B',
     'Default tier B is shown when wallet is not connected or PVM call fails. Ensure wallet is connected and you have positions.'),
]

for title_text, fix in issues:
    p = doc.add_paragraph()
    run = p.add_run(f'Issue: {title_text}')
    run.bold = True
    p2 = doc.add_paragraph(f'Fix: {fix}')
    p2.paragraph_format.left_indent = Cm(0.5)
    p2.paragraph_format.space_after = Pt(10)

# ── Save ──
output_path = '/Volumes/extreme/Projects/Hackathons/LendDOT/docs/LendDot_Demo_Guide.docx'
doc.save(output_path)
print(f'Saved: {output_path}')
