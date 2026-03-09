import { http, createConfig } from "wagmi";
import { defineChain, parseGwei } from "viem";

// PolkaVM only supports legacy (type 0) transactions.
// EIP-1559 type 2 transactions revert silently.
export const polkadotHub = defineChain({
  id: 420420417,
  name: "Polkadot Hub TestNet",
  nativeCurrency: {
    name: "Paseo Token",
    symbol: "PAS",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [
        process.env.NEXT_PUBLIC_RPC_URL ||
          "https://eth-rpc-testnet.polkadot.io",
      ],
    },
  },
  blockExplorers: {
    default: {
      name: "Blockscout",
      url: "https://blockscout-testnet.polkadot.io",
    },
  },
  testnet: true,
  fees: {
    estimateFeesPerGas: async () => ({
      gasPrice: parseGwei("1100"),
    }),
  },
});

export const config = createConfig({
  chains: [polkadotHub],
  transports: {
    [polkadotHub.id]: http(),
  },
});
