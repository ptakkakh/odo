// CoinGecko proxy: the app never sees the key. Only six on-chain paths, only
// network `solana`, each with checked query parameters. Responses are cached
// in KV far under the 24-hour limit and always carry their time and source.
import type { Env } from './env';
import { HttpError, json } from './http';

const B58 = '[1-9A-HJ-NP-Za-km-z]{32,44}';
const ISO = /^(\d{10}|\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?Z?)?)$/;
const INT = (max: number) => (v: string) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max;
const NUM = (v: string) => /^\d+(\.\d+)?$/.test(v);
const re = (r: RegExp) => (v: string) => r.test(v);
const CURSOR = re(/^[A-Za-z0-9_=+/-]{1,300}$/);

export type Route = {
  name: string;
  path: RegExp;
  query: Record<string, (v: string) => boolean>;
  required?: string[];
  /** Seconds in KV: at least 60 (the KV minimum), far under 24 hours. 0 = never cached. */
  ttl: number;
};

/** The four decisions in README "How CoinGecko API is used", and the paths each needs. */
export const ROUTES: Route[] = [
  // 1. What to rescue, in what order: the wallet's long tail with prices and pool reserves.
  {
    name: 'wallet_balances',
    path: new RegExp(`^onchain/wallets/${B58}/balances$`),
    query: {
      networks: re(/^solana$/),
      token_type: re(/^(native|non_native)$/),
      value_usd_min: NUM,
      page: INT(20),
      per_page: INT(100),
      fresh: re(/^1$/),
    },
    required: ['networks'],
    ttl: 60,
  },
  // 2. Who took it, 3. is this address safe to pay: transfers in and out.
  {
    name: 'wallet_transfers',
    path: new RegExp(`^onchain/networks/solana/wallets/${B58}/transfers$`),
    query: {
      token: re(new RegExp(`^${B58}$`)),
      from: re(ISO),
      to: re(ISO),
      direction: re(/^(in|out)$/),
      per_page: INT(100),
      cursor: CURSOR,
    },
    ttl: 60,
  },
  // 2. What the taker sold on DEXs.
  {
    name: 'wallet_trades',
    path: new RegExp(`^onchain/networks/solana/wallets/${B58}/trades$`),
    query: { per_page: INT(100), cursor: CURSOR, from: re(ISO), to: re(ISO) },
    ttl: 60,
  },
  // 4. Is this token the real one.
  { name: 'token_info', path: new RegExp(`^onchain/networks/solana/tokens/${B58}/info$`), query: {}, ttl: 3600 },
  // Prices for the canary's value and the weekly check.
  {
    name: 'token_price',
    path: new RegExp(`^onchain/simple/networks/solana/token_price/${B58}(,${B58}){0,29}$`),
    query: { include_24hr_price_change: re(/^(true|false)$/), include_total_reserve_in_usd: re(/^(true|false)$/) },
    ttl: 60,
  },
  // A pool's liquidity behind a token's "paper value".
  {
    name: 'pool',
    path: new RegExp(`^onchain/networks/solana/pools/${B58}$`),
    query: { include: re(/^(base_token|quote_token|dex)(,(base_token|quote_token|dex)){0,2}$/) },
    ttl: 60,
  },
];

export const ATTRIBUTION = 'Data by CoinGecko API';

/** The route and the canonical query string, or an error the app can show. */
export function check(path: string, params: URLSearchParams): { route: Route; query: string; fresh: boolean } {
  const route = ROUTES.find((r) => r.path.test(path));
  if (!route) throw new HttpError(404, 'Not an allowed CoinGecko path');
  const keys = [...new Set(params.keys())].sort();
  for (const k of keys) {
    const v = params.getAll(k);
    const ok = route.query[k];
    if (!ok || v.length !== 1 || !ok(v[0])) throw new HttpError(400, `Query parameter not allowed: ${k}`);
  }
  for (const k of route.required ?? []) if (!params.has(k)) throw new HttpError(400, `Missing ${k}`);
  const upstream = keys.filter((k) => k !== 'fresh');
  return {
    route,
    query: upstream.map((k) => `${k}=${encodeURIComponent(params.get(k)!)}`).join('&'),
    fresh: params.get('fresh') === '1',
  };
}

type Entry = { data: unknown; fetched_at: string };

/** One CoinGecko call through the cache; `fresh` skips the cache (balances at the moment of an alarm). */
export async function cg<T = unknown>(env: Env, path: string, params = new URLSearchParams()): Promise<Entry & { data: T; cached: boolean }> {
  const { route, query, fresh } = check(path, params);
  const key = `cg:${path}?${query}`;
  if (!fresh) {
    const cached = await env.CACHE.get(key);
    if (cached) return { ...(JSON.parse(cached) as Entry & { data: T }), cached: true };
  }
  if (await env.STATE.get('cg:paused')) throw new HttpError(503, 'CoinGecko data paused: monthly credits nearly used');
  const res = await fetch(`${env.CG_BASE}/${path}${query ? `?${query}` : ''}`, {
    headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY, accept: 'application/json' },
  });
  if (res.status === 404) throw new HttpError(404, 'CoinGecko has no data for this yet');
  if (res.status === 429) throw new HttpError(503, 'CoinGecko is busy, try again in a minute');
  if (!res.ok) throw new HttpError(502, `CoinGecko answered ${res.status}`);
  const entry = { data: (await res.json()) as T, fetched_at: new Date().toISOString() };
  await env.CACHE.put(key, JSON.stringify(entry), { expirationTtl: route.ttl });
  return { ...entry, cached: false };
}

export async function proxy(env: Env, path: string, params: URLSearchParams): Promise<Response> {
  return json({ ...(await cg(env, path, params)), attribution: ATTRIBUTION });
}

/**
 * Runs from the cron trigger: reads the key's usage and pauses fresh calls
 * when under 5% of the monthly credits remain. Cached data is still served.
 */
export async function governor(env: Env): Promise<{ paused: boolean }> {
  const res = await fetch(`${env.CG_BASE}/key`, { headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY } });
  if (!res.ok) return { paused: Boolean(await env.STATE.get('cg:paused')) };
  const k = (await res.json()) as { monthly_call_credit?: number; current_remaining_monthly_calls?: number };
  const credit = k.monthly_call_credit ?? 0;
  const left = k.current_remaining_monthly_calls ?? credit;
  const paused = credit > 0 && left < credit * 0.05;
  if (paused) await env.STATE.put('cg:paused', '1', { expirationTtl: 900 });
  else if (await env.STATE.get('cg:paused')) await env.STATE.delete('cg:paused');
  return { paused };
}
