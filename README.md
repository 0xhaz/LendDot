# LendDot — AI-Powered Lending on Polkadot Hub

> The first native lending protocol with on-chain AI risk scoring, deployed on Polkadot Hub using dual-VM architecture (EVM + PVM).

**Polkadot Solidity Hackathon 2026** — Track 1 (DeFi/EVM) + Track 2 (PVM/RISC-V Experiments)

---

## What is LendDot?

LendDot is a lending/borrowing protocol that brings **AI-powered risk management directly on-chain**. Unlike existing DeFi lending protocols that use static parameters, LendDot uses machine learning inference running on Polkadot's PVM (PolkaVM, RISC-V) to:

1. **Score users into risk tiers** (A/B/C/D) using a gradient-boosted decision tree
2. **Predict liquidations** before they happen using linear regression on price trends
3. **Dynamically adjust LTV and rates** based on market regime and volatility
4. **Detect anomalies** like flash loan attacks and oracle manipulation in real-time

---

## Architecture

```
┌──────────────────────────────────────────────-────────┐
│                    Frontend (Next.js 16)              │
│  Dashboard │ Lend │ Borrow │ Portfolio │ AI Advisor   │
└──────────────────────┬────────────────────────-───────┘
                       │
          ┌────────────┴────────────┐
          │                         │
┌─────────▼────────-──┐   ┌────────-▼-─────-───────┐
│   EVM Contracts     │   │   PVM Risk Engine      │
│   (Solidity)        │◄─►│   (Rust / RISC-V)      │
│                     │   │                        │
│ • LendingPool.sol   │   │ • credit_score.rs      │
│ • InterestRateModel │   │ • predictive_liq.rs    │
│ • PriceOracle.sol   │   │ • dynamic_ltv.rs       │
│ • LdToken.sol       │   │ • anomaly_detection.rs │
│                     │   │ • auto_gov.rs          │
│                     │   │ • liquidation.rs       │
└─────────────────────┘   └────────────────────────┘
```

---

## Data Flow Diagrams

### System Context (Level 0)

```mermaid
flowchart LR
    subgraph Actors
        User([User])
        Liq([Liquidator])
    end

    subgraph LendDot [LendDot Protocol]
        Frontend[Next.js Frontend]
        EVM["EVM Contracts<br/>Solidity"]
        PVM["PVM Risk Engine<br/>Rust RISC-V"]
        Oracle[(PriceOracle)]
    end

    Claude([Claude AI])

    User -- deposit / borrow / repay --> Frontend
    Liq -- liquidate --> EVM
    Frontend -- read & write txns --> EVM
    EVM -- cross-VM calls --> PVM
    PVM -- risk results --> EVM
    EVM -- price query --> Oracle
    Frontend -- portfolio context --> Claude
    Claude -- risk advice --> Frontend
```

### Core Lending Flow (Level 1)

```mermaid
flowchart LR
    subgraph Actions [User Actions]
        D[Deposit]
        W[Withdraw]
        B[Borrow]
        R[Repay]
    end

    subgraph Pool [LendingPool]
        AI["Accrue<br/>Interest"]
        HF["Health Factor<br/>Check"]
        TA["Token<br/>Transfer"]
        MP["Mint/Burn<br/>ldToken"]
    end

    D --> AI
    W --> AI
    B --> AI
    R --> AI
    AI --> HF
    HF --> TA
    TA --> MP

    Oracle[(PriceOracle)] -. getPrice .-> HF
    PVME[(PVM Engine)] -. healthFactor .-> HF
    IRM[(RateModel)] -. getBorrowRate .-> AI
    ERC20[(ERC20)] -. transfer .-> TA
```

### Deposit and Supply Flow

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant MetaMask
    participant ERC20
    participant LendingPool
    participant LdToken

    User->>Frontend: Enter amount, click Supply
    Frontend->>MetaMask: approve(LendingPool, amount)
    MetaMask->>ERC20: approve tx
    ERC20-->>MetaMask: Approved
    Frontend->>MetaMask: deposit(asset, amount)
    MetaMask->>LendingPool: deposit tx

    LendingPool->>LendingPool: accrueInterest
    LendingPool->>ERC20: transferFrom(user, pool, amount)
    LendingPool->>LdToken: mint(user, amount)
    LendingPool-->>Frontend: Deposit event

    Frontend->>Frontend: Refetch positions
    Frontend-->>User: Deposited! Balance updated
```

### Borrow Flow

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant LendingPool
    participant Oracle
    participant PVM as PVM Risk Engine
    participant ERC20

    User->>Frontend: Select asset, enter amount
    Frontend->>LendingPool: borrow(asset, amount)

    LendingPool->>LendingPool: accrueInterest
    LendingPool->>LendingPool: Check available liquidity
    LendingPool->>LendingPool: Update user borrow index

    LendingPool->>Oracle: getPrice(collateral)
    LendingPool->>Oracle: getPrice(borrowAsset)
    LendingPool->>PVM: computeHealthFactor(user)
    PVM-->>LendingPool: healthFactor

    alt HF is healthy
        LendingPool->>ERC20: transfer(user, amount)
        LendingPool-->>Frontend: Borrow event
        Frontend-->>User: Borrowed successfully!
    else HF too low
        LendingPool-->>Frontend: Revert InsufficientCollateral
        Frontend-->>User: Exceeds borrow capacity
    end
```

### Liquidation Flow

```mermaid
sequenceDiagram
    actor Liquidator
    participant LendingPool
    participant Oracle
    participant DebtToken as Debt Token
    participant CollToken as Collateral Token

    Note over Liquidator: Detects HF below 1.0

    Liquidator->>LendingPool: liquidate(user, debt, collateral)
    LendingPool->>LendingPool: accrueInterest both markets
    LendingPool->>Oracle: getPrice(debtAsset)
    LendingPool->>Oracle: getPrice(collateralAsset)
    LendingPool->>LendingPool: Verify HF below 1.0

    LendingPool->>LendingPool: Calculate debt to repay (50% max)
    LendingPool->>LendingPool: Calculate collateral to seize

    LendingPool->>DebtToken: transferFrom(liquidator, pool)
    LendingPool->>CollToken: transfer(liquidator, seized)

    Note over Liquidator: Receives collateral + 5-10% bonus
    Note over LendingPool: User debt reduced, collateral seized
```

### AI Credit Scoring Flow

```mermaid
flowchart TD
    Features["8 On-Chain Features:<br/>Wallet Age, Tx Count, Repayment Score,<br/>Collateral Diversity, Utilization,<br/>Volatility, Position Duration, Liquidations"]

    Features --> R{"Liquidation<br/>Count = 0?"}

    R -->|Yes| N1{"Repayment<br/>Score >= 60?"}
    R -->|No| N4{"Repayment<br/>Score > 80?"}

    N1 -->|Yes| N2{"Wallet Age<br/>> 50k blocks?"}
    N1 -->|No| N3{"Volatility<br/><= 20%?"}

    N4 -->|Yes| N5{"Utilization<br/><= 60%?"}
    N4 -->|No| TD2

    N2 -->|Yes| TA["Tier A<br/>Score 90<br/>LTV 80%<br/>Rate 0.85x"]
    N2 -->|No| TB1["Tier B<br/>Score 70<br/>LTV 70%<br/>Rate 1.0x"]
    N3 -->|Yes| TB2["Tier B<br/>Score 70<br/>LTV 70%<br/>Rate 1.0x"]
    N3 -->|No| TC1["Tier C<br/>Score 50<br/>LTV 60%<br/>Rate 1.2x"]
    N5 -->|Yes| TC2["Tier C<br/>Score 50<br/>LTV 60%<br/>Rate 1.2x"]
    N5 -->|No| TD1["Tier D<br/>Score 30<br/>LTV 50%<br/>Rate 1.5x"]
    TD2["Tier D<br/>Score 30<br/>LTV 50%<br/>Rate 1.5x"]

    style TA fill:#22c55e,color:#000
    style TB1 fill:#3b82f6,color:#fff
    style TB2 fill:#3b82f6,color:#fff
    style TC1 fill:#eab308,color:#000
    style TC2 fill:#eab308,color:#000
    style TD1 fill:#ef4444,color:#fff
    style TD2 fill:#ef4444,color:#fff
```

### Interest Rate Model

```mermaid
flowchart TD
    U["Utilization = totalBorrows / totalSupply"] --> Check{"Below Optimal<br/>Utilization?"}

    Check -->|Yes| Low["Borrow Rate =<br/>baseRate + util/optimal * slope1"]
    Check -->|No| High["Borrow Rate =<br/>baseRate + slope1 + excess * slope2"]

    Low --> SR["Supply Rate =<br/>borrow rate * utilization * (1 - reserveFactor)"]
    High --> SR
```

### AI Advisor Flow

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant API as /api/advisor
    participant Claude as Claude Sonnet

    User->>Frontend: Am I at risk of liquidation?
    Frontend->>Frontend: Gather portfolio context
    Note over Frontend: HF, collateral, borrows, credit tier

    Frontend->>API: POST message + portfolio
    API->>API: Build system prompt + inject data
    API->>Claude: messages.create streaming

    loop Streaming Response
        Claude-->>API: Token chunk
        API-->>Frontend: SSE chunk
        Frontend-->>User: Render incrementally
    end

    Note over User: Your HF 2.67 is safe...
```

### Full System DFD (Level 2)

```mermaid
flowchart LR
    User([User])

    subgraph FE [Frontend]
        direction TB
        Dashboard[Dashboard]
        Lend[Lend]
        Borrow[Borrow]
        Portfolio[Portfolio]
        Advisor[AI Advisor]
        Faucet[Faucet]
    end

    subgraph HK [Hooks]
        direction TB
        useMarkets[useMarkets]
        usePositions[usePositions]
        useCreditScore[useCreditScore]
    end

    subgraph EVM [EVM - Solidity]
        direction TB
        LP[LendingPool]
        IRM[InterestRateModel]
        Oracle[PriceOracle]
        LdToken[LdToken]
        Tokens[ERC20 Tokens]
    end

    subgraph PVM [PVM - Rust]
        direction TB
        CS[Credit Score]
        PL[Predictive Liq]
        DL[Dynamic LTV]
        AD[Anomaly Detect]
    end

    Claude([Claude API])

    User --> FE
    Dashboard --> useMarkets
    Lend --> usePositions
    Borrow --> usePositions
    Borrow --> useCreditScore
    Portfolio --> usePositions
    Advisor --> Claude

    useMarkets --> LP
    useMarkets --> Oracle
    usePositions --> LP
    useCreditScore --> CS

    LP --> IRM
    LP --> Oracle
    LP --> LdToken
    LP --> Tokens
    LP --> CS
    LP --> PL
    LP --> DL
    LP --> AD
    Faucet --> Tokens
```

---

## Key Features

| Feature | Description | Where |
|---------|-------------|-------|
| Deposit & Earn | Supply DOT, USDT, USDC, WETH and earn yield | EVM |
| Borrow | Borrow against collateral with personalized rates | EVM |
| AI Credit Scoring | Decision tree classifies users into risk tiers | PVM |
| Predictive Liquidation | Linear regression forecasts health factor trends | PVM |
| Dynamic LTV | Market regime detection adjusts risk parameters | PVM |
| Anomaly Detection | Flash loan and oracle manipulation guards | PVM |
| AI Risk Advisor | Claude-powered chat for portfolio analysis | Frontend |
| Auto Governance | AI proposes parameter adjustments | PVM |

---

## Deployed Contracts (Polkadot Hub TestNet — Chain 420420417)

| Contract | VM | Address |
|----------|-----|---------|
| LendingPool | EVM | `0xAB71884EB0Fda707c1B4C40874925801C739Cb65` |
| PriceOracle | EVM | `0x72c7C0c2A3DAcDC1FcBe2F3fABc2450b10Cc8c85` |
| **AI Risk Engine** | **PVM** | `0xb9eed1261aba78e9b8e9fc2be542494372556e1c` |
| DOT (Mock) | EVM | `0x9698E81F4314ADF1fE4E70F54907a869c25edB79` |
| USDT (Mock) | EVM | `0x2e7617bb67dB8d4f0D4A6115776255a742e8EAc3` |
| USDC (Mock) | EVM | `0xa624dA6FDc7E47cceAc2715300566Eb7bD7E450e` |
| WETH (Mock) | EVM | `0x2D8636b831bcC1ABB9D4Ad7c07156836CDC5edd3` |

**RPC:** `https://eth-rpc-testnet.polkadot.io`

> The AI Risk Engine is a **Rust smart contract compiled to RISC-V** and deployed as PolkaVM bytecode (2,049 bytes). EVM and PVM contracts share the same address space — the frontend calls the PVM contract via standard `eth_call` just like any EVM contract.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Smart Contracts (EVM) | Solidity 0.8.24, Foundry |
| Smart Contracts (PVM) | Rust, `pallet-revive-uapi`, `polkavm-derive`, RISC-V target |
| PVM Toolchain | Nightly Rust, `polkatool` v0.26 linker, `riscv64emac-unknown-none-polkavm` target |
| Frontend | Next.js 16, TypeScript, TailwindCSS v4, shadcn/ui |
| Chain Interaction | Viem, Wagmi |
| AI (On-chain) | Gradient-boosted decision tree (LightGBM-trained, Rust inference) |
| AI (Off-chain) | Claude API (Sonnet) for portfolio advisor |
| ML Pipeline | Python (LightGBM, scikit-learn) for training, JSON export, Rust encoding |
| Testing | Foundry (63 tests), Cargo (39 tests) |

---

## Quick Start

### Prerequisites

- Rust 1.70+ (`rustup`)
- Node.js 20+ / pnpm
- Foundry (`curl -L https://foundry.paradigm.xyz | bash && foundryup`)

### 1. Clone & Install

```bash
git clone https://github.com/user/LendDOT.git
cd LendDOT
```

### 2. Contracts (Solidity)

```bash
cd contracts
forge install
forge build
forge test
```

### 3. Risk Engine Library (Rust)

```bash
cd rust/risk-engine
cargo test     # 39 tests — credit scoring, health factor, predictive liq, etc.
```

### 4. PVM Contract (Rust → RISC-V → PolkaVM)

```bash
cd rust/pvm-contract

# Prerequisites
rustup install nightly
rustup component add rust-src --toolchain nightly
cargo install polkatool --version 0.26.0

# Build
rustup override set nightly
make                          # Builds contract.polkavm (2 KB)

# Deploy to Polkadot Hub TestNet
export ETH_RPC_URL=https://eth-rpc-testnet.polkadot.io
PAYLOAD=$(xxd -p -c 99999 contract.polkavm)
cast send --gas-price 1100gwei --private-key $PRIVATE_KEY --json --create "$PAYLOAD"

# Verify (call with test features — should return Tier A)
cast call $CONTRACT_ADDRESS \
  "computeCreditScore(uint64,uint64,uint8,uint8,uint128,uint128,uint64,uint32)(uint8,uint8,uint128,uint128,uint128)" \
  100000 500 95 3 400000000000000000 100000000000000000 50000 0
```

> **Note:** `polkatool` version must match the on-chain PolkaVM runtime. The testnet currently runs polkavm v0.26 — using a newer polkatool will produce `CodeRejected` errors.

### 5. ML Training Pipeline (Optional)

```bash
cd rust/risk-engine/models
pip install lightgbm scikit-learn
python train_credit_model.py   # Trains decision tree, exports to credit_tree.json
```

The exported tree is manually encoded as Rust constants in `credit_score.rs` and `pvm-contract/src/main.rs`.

### 6. Frontend

```bash
cd frontend
pnpm install
cp .env.example .env.local  # Add your ANTHROPIC_API_KEY
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

### 7. Connect Wallet

Add the Polkadot Hub TestNet to MetaMask:

| Field | Value |
|-------|-------|
| Network Name | Polkadot Hub TestNet |
| RPC URL | `https://eth-rpc-testnet.polkadot.io` |
| Chain ID | `420420417` |
| Currency Symbol | `PAS` |
| Block Explorer | `https://blockscout-testnet.polkadot.io` |

---

## Test Results

### Solidity (63 tests)

```
┌─────────────────────────┬────────┬────────┬─────────┐
│ Test Suite              │ Passed │ Failed │ Skipped │
├─────────────────────────┼────────┼────────┼─────────┤
│ InterestRateModelTest   │ 14     │ 0      │ 0       │
│ LendingPoolTest         │ 27     │ 0      │ 0       │
│ LendingPoolAdvancedTest │ 22     │ 0      │ 0       │
└─────────────────────────┴────────┴────────┴─────────┘
```

Includes fuzz tests for deposit/withdraw roundtrips, borrow/repay roundtrips, and health factor invariants.

### Rust PVM (39 tests)

All modules: health_factor, credit_score, predictive_liquidation, dynamic_ltv, anomaly_detection, auto_gov, liquidation — 39/39 passing.

---

## Project Structure

```
LendDOT/
├── contracts/                 # Solidity (Foundry) — EVM
│   ├── src/
│   │   ├── LendingPool.sol   # Core lending protocol
│   │   ├── InterestRateModel.sol
│   │   ├── PriceOracle.sol
│   │   ├── LdToken.sol       # Receipt token
│   │   ├── mocks/ERC20Mock.sol
│   │   └── interfaces/
│   ├── test/                  # 63 tests
│   └── script/Deploy.s.sol
├── rust/
│   ├── risk-engine/           # Risk Engine Library (Rust)
│   │   ├── src/
│   │   │   ├── credit_score.rs    # ML decision tree (depth 4, 8 features)
│   │   │   ├── health_factor.rs
│   │   │   ├── predictive_liquidation.rs
│   │   │   ├── dynamic_ltv.rs     # Market regime detection
│   │   │   ├── anomaly_detection.rs
│   │   │   ├── auto_gov.rs
│   │   │   └── liquidation.rs
│   │   └── models/
│   │       ├── credit_tree.json       # Exported decision tree structure
│   │       └── train_credit_model.py  # LightGBM training pipeline
│   └── pvm-contract/          # PVM Smart Contract (Rust → RISC-V)
│       ├── src/main.rs        # On-chain ML inference (2 KB bytecode)
│       ├── IRiskEngine.sol    # Solidity interface for cross-VM calls
│       ├── Cargo.toml         # polkavm-derive + pallet-revive-uapi
│       ├── Makefile           # cargo build + polkatool link
│       └── riscv64emac-unknown-none-polkavm.json  # RISC-V target spec
├── frontend/                  # Next.js 16 App
│   └── src/
│       ├── app/               # Pages (dashboard, lend, borrow, portfolio, advisor, faucet)
│       ├── components/        # UI components
│       ├── hooks/
│       │   ├── useMarkets.ts      # Market data from EVM contracts
│       │   ├── usePositions.ts    # User positions + deposit/borrow/repay
│       │   └── useCreditScore.ts  # Calls PVM Risk Engine for AI credit tier
│       └── config/            # wagmi, contracts (EVM + PVM addresses), markets
└── docs/                      # Documentation
```

---

## What Makes LendDot Unique

1. **On-Chain ML Inference on PVM**: Credit scoring runs as a Rust smart contract compiled to RISC-V and deployed on PolkaVM — not off-chain oracles. The 2 KB contract processes 8 on-chain features through a gradient-boosted decision tree and returns risk tiers in a single `eth_call`. Results are verifiable, deterministic, and trustless.

2. **Dual-VM Architecture (EVM + PVM)**: Leverages Polkadot Hub's unique coexistence of two VMs on the same chain with a shared address space. Core DeFi logic lives in Solidity (proven, auditable) while the AI risk engine runs in Rust on PVM (performant, expressive). The frontend calls both VMs transparently via the same RPC.

3. **Full ML Pipeline**: Training happens off-chain with LightGBM on synthetic DeFi wallet data (93.4% accuracy). The decision tree is exported to JSON and manually encoded as Rust constants for deterministic on-chain inference. The entire pipeline is reproducible: `train_credit_model.py` → `credit_tree.json` → `credit_score.rs` → `contract.polkavm`.

4. **Proactive Risk Management**: Instead of waiting for positions to become unhealthy, the predictive engine identifies at-risk users before liquidation — enabling preemptive warnings and smoother markets.

5. **Personalized DeFi**: Every user gets a unique credit tier (A/B/C/D) from the PVM risk engine, affecting their LTV limits (50-80%) and interest rates (0.85x-1.5x). Good behavior is rewarded with better terms.

---

## PVM Contract Details

The AI Risk Engine is deployed as a native PolkaVM (RISC-V) smart contract:

| Property | Value |
|----------|-------|
| Language | Rust (`#![no_std]`, `#![no_main]`) |
| Target | `riscv64emac-unknown-none-polkavm` |
| Bytecode Size | 2,049 bytes |
| Dependencies | `pallet-revive-uapi` v0.6, `polkavm-derive` v0.26 |
| Linker | `polkatool` v0.26 |
| Entry Points | `deploy()` (constructor), `call()` (runtime) |
| ABI | Solidity-compatible (4-byte selectors, ABI-encoded params) |

**Function signature:**
```solidity
function computeCreditScore(
    uint64 walletAgeBlocks,
    uint64 totalTxCount,
    uint8 repaymentHistoryScore,
    uint8 collateralDiversity,
    uint128 utilizationRatio,       // 1e18 scaled
    uint128 assetVolatility30d,     // 1e18 scaled
    uint64 avgPositionDuration,
    uint32 liquidationCount
) external pure returns (
    uint8 tier,                     // 0=A, 1=B, 2=C, 3=D
    uint8 score,                    // 90, 70, 50, 30
    uint128 maxLtv,                 // basis points (8000 = 80%)
    uint128 rateMultiplier,         // 1e18 scaled (0.85e18 = 15% discount)
    uint128 liquidationBuffer       // basis points
);
```

---

## License

MIT
