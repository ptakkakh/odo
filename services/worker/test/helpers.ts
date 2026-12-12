import type { Env, KV } from '../src/env';

export function memoryKv(): KV & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get: async (k) => map.get(k) ?? null,
    put: async (k, v) => void map.set(k, v),
    delete: async (k) => void map.delete(k),
  };
}

export function env(over: Partial<Env> = {}): Env {
  return {
    CACHE: memoryKv(),
    STATE: memoryKv(),
    CG_BASE: 'https://cg.test/api/v3',
    COINGECKO_API_KEY: 'test-key',
    SESSION_SECRET: 'test-secret-test-secret-test-secret',
    SIWS_DOMAIN: 'snitchword.app',
    RPC_MAINNET: 'https://rpc.test/mainnet',
    RPC_DEVNET: 'https://rpc.test/devnet',
    ...over,
  };
}

export const CANARY = '7nYBp1yQX2bLFVHmXq8pYFv1cFnS2d8tGq8jzv3QbJ1A';
export const THIEF = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
export const FUNDER = 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH';
export const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';
export const ATA = 'Fq2zv3Gn6XQWQ2zW6vY5xB4L3mBtFGLy3m6uE1nTbPpK';
export const THIEF_ATA = 'Cx3Wq5yGkLmR4vB2sN8tPq7uE1nTbPpKFq2zv3Gn6XQW';

/** A transfer out of the canary, signed by the canary key; the thief pays the fee. */
export function theftTx(sig = 'theft1') {
  return {
    blockTime: 1_797_000_000,
    meta: {
      err: null,
      preBalances: [50_000_000, 1_500_000, 2_039_280, 0],
      postBalances: [49_995_000, 0, 2_039_280, 2_039_280],
      preTokenBalances: [{ accountIndex: 2, mint: SKR, owner: CANARY, uiTokenAmount: { amount: '234000000', decimals: 6 } }],
      postTokenBalances: [
        { accountIndex: 2, mint: SKR, owner: CANARY, uiTokenAmount: { amount: '0', decimals: 6 } },
        { accountIndex: 3, mint: SKR, owner: THIEF, uiTokenAmount: { amount: '234000000', decimals: 6 } },
      ],
    },
    transaction: {
      signatures: [sig],
      message: {
        accountKeys: [
          { pubkey: THIEF, signer: true },
          { pubkey: CANARY, signer: true },
          { pubkey: ATA, signer: false },
          { pubkey: THIEF_ATA, signer: false },
        ],
      },
    },
  };
}

/** A deposit into the canary: not signed by it. */
export function depositTx(sig = 'dust1', lamports = 2_000_000) {
  return {
    blockTime: 1_796_000_000,
    meta: { err: null, preBalances: [10_000_000, 0], postBalances: [10_000_000 - lamports - 5000, lamports], preTokenBalances: [], postTokenBalances: [] },
    transaction: {
      signatures: [sig],
      message: { accountKeys: [{ pubkey: FUNDER, signer: true }, { pubkey: CANARY, signer: false }] },
    },
  };
}
