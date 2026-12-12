import type { Env } from './env';
import { HttpError } from './http';

const BINDING = { cg: 'RATE_CG', rpc: 'RATE_RPC', auth: 'RATE_AUTH', canary: 'RATE_CANARY', judge: 'RATE_JUDGE' } as const;
export type Bucket = keyof typeof BINDING;

/**
 * A soft per-install limit per minute. Deployed, Cloudflare's rate limiting
 * binding counts it, so a poll every 3 s costs no KV write. Without the
 * binding (local runs), KV counts; a failed KV write lets the request through.
 */
export async function limit(env: Env, install: string, bucket: Bucket, perMinute: number, now = Date.now()) {
  const edge = env[BINDING[bucket]];
  if (edge) {
    if (!(await edge.limit({ key: install })).success) throw new HttpError(429, 'Too many requests');
    return;
  }
  const key = `rl:${bucket}:${install}:${Math.floor(now / 60_000)}`;
  const n = Number((await env.STATE.get(key)) ?? '0');
  if (n >= perMinute) throw new HttpError(429, 'Too many requests');
  await env.STATE.put(key, String(n + 1), { expirationTtl: 120 }).catch(() => undefined);
}
