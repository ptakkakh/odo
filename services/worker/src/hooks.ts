// Helius webhook: any transaction touching a watched canary triggers the same
// check the cron and the app's polling run. The webhook only speeds it up;
// the chain, read again here, decides.
import { check, get } from './canaries';
import type { Env } from './env';
import { HttpError, json, same } from './http';

type HeliusTx = {
  signature?: string;
  accountData?: { account?: string }[];
  nativeTransfers?: { fromUserAccount?: string; toUserAccount?: string }[];
  tokenTransfers?: { fromUserAccount?: string; toUserAccount?: string }[];
};

export function touched(txs: HeliusTx[]): string[] {
  const out = new Set<string>();
  for (const tx of txs) {
    for (const a of tx.accountData ?? []) if (a.account) out.add(a.account);
    for (const t of [...(tx.nativeTransfers ?? []), ...(tx.tokenTransfers ?? [])]) {
      if (t.fromUserAccount) out.add(t.fromUserAccount);
      if (t.toUserAccount) out.add(t.toUserAccount);
    }
  }
  return [...out];
}

export async function helius(env: Env, req: Request): Promise<Response> {
  if (!env.HELIUS_WEBHOOK_SECRET) throw new HttpError(503, 'Helius hook not configured');
  if (!same(req.headers.get('authorization') ?? '', env.HELIUS_WEBHOOK_SECRET)) throw new HttpError(401, 'Bad secret');
  const body = (await req.json()) as HeliusTx[];
  let used = 0;
  for (const a of touched(Array.isArray(body) ? body : []).slice(0, 64)) {
    const c = await get(env.STATE, a);
    if (c && c.state !== 'used' && (await check(env, c)).state === 'used') used++;
  }
  return json({ used });
}
