/** The subset of Workers KV the Worker uses, so tests can pass a Map. */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Cloudflare's rate limiting binding: counts at the edge, with no KV write. */
export interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  /** CoinGecko responses, each kept far under the 24-hour limit (README, CoinGecko). */
  CACHE: KV;
  /** Nonces, sessions' devices, canaries, the registry, the Proof log, rate counters without bindings. */
  STATE: KV;
  CG_BASE: string;
  COINGECKO_API_KEY: string;
  SESSION_SECRET: string;
  /** Domain the app signs in to (SIWS `domain`). */
  SIWS_DOMAIN: string;
  RPC_MAINNET: string;
  RPC_DEVNET: string;
  /** Mainnet relayer that funds canaries (64-byte secret key as a JSON array). Without it, mainnet canaries wait unfunded. */
  RELAYER_KEY?: string;
  /** Devnet relayer for the judge demo and drills (64-byte secret key as a JSON array). */
  DEVNET_RELAYER_KEY?: string;
  /** Shared secret in the Authorization header of the Helius webhook. */
  HELIUS_WEBHOOK_SECRET?: string;
  /** Lets the owner register a public canary (the Sweep Clock) with a bearer secret. */
  ADMIN_SECRET?: string;
  /** Firebase service account JSON for FCM HTTP v1. Without it, no pushes: the app polls. */
  FCM_SERVICE_ACCOUNT?: string;
  RATE_CG?: RateLimit;
  RATE_RPC?: RateLimit;
  RATE_AUTH?: RateLimit;
  RATE_CANARY?: RateLimit;
  RATE_JUDGE?: RateLimit;
}
