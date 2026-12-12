// Canaries: decoy wallets whose phrase sits where a real backup would leak.
// The Worker knows each canary's address, its hiding spot and its owner's
// wallet (to alarm them), never its phrase. Every state comes from the chain.
import { isAddress } from '@solana/kit';

import { type Cluster, rpc } from './chain';
import { classify, type ParsedTx, type TokenMove } from './detect';
import { tokensOf } from './devices';
import type { Env, KV } from './env';
import { push } from './fcm';
import { hmac, HttpError } from './http';

export const SPOTS = ['gallery', 'notes', 'email', 'messenger', 'cloud', 'computer', 'paper', 'demo', 'public'] as const;
export type Spot = (typeof SPOTS)[number];

export const SPOT_LABEL: Record<Spot, string> = {
  gallery: 'Gallery photo',
  notes: 'Notes app',
  email: 'Email draft',
  messenger: 'Telegram Saved',
  cloud: 'Cloud drive',
  computer: 'File on a computer',
  paper: 'Paper',
  demo: 'Judge demo',
  public: 'Public on GitHub',
};

export type Used = {
  sig: string;
  blockTime: number | null;
  detectedAt: string;
  takers: string[];
  solOut: string;
  tokensOut: TokenMove[];
  failed: boolean;
};

export type Canary = {
  no: string;
  address: string;
  owner: string;
  spot: Spot;
  cluster: Cluster;
  createdAt: string;
  state: 'unfunded' | 'in_place' | 'visited' | 'used';
  demo?: boolean;
  /** A per-owner key for the registry: the SGT mint when there is one, hashed. */
  voter?: string;
  fundSig?: string;
  fundedAt?: string;
  lastSig?: string;
  visit?: { at: string; sig: string; solIn: string };
  used?: Used;
};

const MAX_PER_OWNER = 5;

export const get = async (kv: KV, address: string) => {
  const raw = await kv.get(`canary:${address}`);
  return raw ? (JSON.parse(raw) as Canary) : null;
};
const save = (kv: KV, c: Canary) => kv.put(`canary:${c.address}`, JSON.stringify(c));
const listOf = async (kv: KV, key: string) => JSON.parse((await kv.get(key)) ?? '[]') as string[];

export async function ofOwner(env: Env, owner: string): Promise<Canary[]> {
  const list = await Promise.all((await listOf(env.STATE, `owner:${owner}`)).map((a) => get(env.STATE, a)));
  return list.filter((c): c is Canary => c !== null);
}

async function nextNo(kv: KV): Promise<string> {
  const n = Number((await kv.get('seq')) ?? '0') + 1;
  await kv.put('seq', String(n));
  return String(n).padStart(4, '0');
}

export async function register(
  env: Env,
  input: { address: string; owner: string; spot: Spot; cluster: Cluster; demo?: boolean; voter?: string | null; fundSig?: string },
): Promise<Canary> {
  if (!isAddress(input.address)) throw new HttpError(400, 'Bad canary address');
  if (!SPOTS.includes(input.spot)) throw new HttpError(400, 'Unknown hiding spot');
  if (await get(env.STATE, input.address)) throw new HttpError(409, 'This canary is already registered');
  const mine = await listOf(env.STATE, `owner:${input.owner}`);
  if (!input.demo && mine.length >= MAX_PER_OWNER) throw new HttpError(429, `At most ${MAX_PER_OWNER} canaries per wallet`);
  const c: Canary = {
    no: await nextNo(env.STATE),
    address: input.address,
    owner: input.owner,
    spot: input.spot,
    cluster: input.cluster,
    createdAt: new Date().toISOString(),
    state: 'unfunded',
    demo: input.demo,
    voter: input.voter ? (await hex(env, `voter:${input.voter}`)).slice(0, 16) : undefined,
    fundSig: input.fundSig,
  };
  await save(env.STATE, c);
  await env.STATE.put(`owner:${input.owner}`, JSON.stringify([c.address, ...mine]));
  await env.STATE.put('active', JSON.stringify([c.address, ...(await listOf(env.STATE, 'active'))].slice(0, 500)));
  return c;
}

export async function retire(env: Env, owner: string, address: string) {
  const c = await get(env.STATE, address);
  if (!c || c.owner !== owner) throw new HttpError(404, 'No such canary');
  await env.STATE.delete(`canary:${address}`);
  await env.STATE.put(`owner:${owner}`, JSON.stringify((await listOf(env.STATE, `owner:${owner}`)).filter((a) => a !== address)));
  await env.STATE.put('active', JSON.stringify((await listOf(env.STATE, 'active')).filter((a) => a !== address)));
}

async function hex(env: Env, data: string) {
  return [...(await hmac(env.SESSION_SECRET, data))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

type Sig = { signature: string; blockTime: number | null; err: unknown };

/**
 * Reads the canary's new transactions, oldest first, and moves its state.
 * Writes to KV only when something changed, so polling every 3 s is cheap.
 */
export async function check(env: Env, c: Canary, now = new Date()): Promise<Canary> {
  if (c.state === 'used') return c;
  const sigs = await rpc<Sig[]>(env, c.cluster, 'getSignaturesForAddress', [
    c.address,
    { limit: 20, commitment: 'confirmed', ...(c.lastSig ? { until: c.lastSig } : {}) },
  ]);
  if (sigs.length === 0) return c;
  let changed = false;
  for (const s of [...sigs].reverse()) {
    const tx = await rpc<ParsedTx | null>(env, c.cluster, 'getTransaction', [
      s.signature,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' },
    ]);
    if (!tx) break; // not readable yet: try again on the next check, from here
    const v = classify(tx, c.address);
    c.lastSig = s.signature;
    changed = true;
    if (v.kind === 'used') {
      c.state = 'used';
      c.used = {
        sig: s.signature,
        blockTime: tx.blockTime ?? s.blockTime ?? null,
        detectedAt: now.toISOString(),
        takers: v.takers,
        solOut: v.solOut,
        tokensOut: v.tokensOut,
        failed: v.failed,
      };
      await save(env.STATE, c);
      await onUsed(env, c);
      return c;
    }
    if (v.kind === 'visit') {
      if (c.state === 'unfunded') {
        c.state = 'in_place';
        c.fundedAt = new Date((tx.blockTime ?? now.getTime() / 1000) * 1000).toISOString();
      } else if (s.signature !== c.fundSig) {
        c.state = 'visited';
        c.visit = { at: new Date((tx.blockTime ?? now.getTime() / 1000) * 1000).toISOString(), sig: s.signature, solIn: v.solIn };
      }
    }
  }
  if (changed) await save(env.STATE, c);
  return c;
}

/** The alarm: a push to the owner's phones, a Proof row, and registry facts. */
async function onUsed(env: Env, c: Canary) {
  const u = c.used!;
  await env.STATE.put('active', JSON.stringify((await listOf(env.STATE, 'active')).filter((a) => a !== c.address)));
  const at = u.blockTime ? new Date(u.blockTime * 1000) : new Date(u.detectedAt);
  const hhmm = at.toISOString().slice(11, 16);
  if (!c.owner.startsWith('install:') && c.owner !== 'public') {
    await push(env, await tokensOf(env, c.owner), {
      title: `Canary No. ${c.no} was used at ${hhmm} UTC`,
      body: `Someone has the fake backup from: ${SPOT_LABEL[c.spot]}. Open Snitchword.`,
      data: { type: 'used', address: c.address },
    }).catch(() => 0);
  }
  const proof = JSON.parse((await env.STATE.get('proof')) ?? '[]') as Proof[];
  proof.unshift({
    no: c.no,
    cluster: c.cluster,
    spot: c.spot,
    canary: c.address,
    taker: u.takers[0] ?? null,
    fundedAt: c.fundedAt ?? null,
    sig: u.sig,
    blockTime: u.blockTime,
    detectedAt: u.detectedAt,
    detectSeconds: u.blockTime ? Math.max(0, Math.round(Date.parse(u.detectedAt) / 1000 - u.blockTime)) : null,
  });
  await env.STATE.put('proof', JSON.stringify(proof.slice(0, 200)));
  if (c.cluster === 'mainnet' && !c.demo && c.owner !== 'public') {
    for (const taker of u.takers) {
      const facts = JSON.parse((await env.STATE.get(`taker:${taker}`)) ?? '[]') as Fact[];
      facts.unshift({ at: u.detectedAt, sig: u.sig, voter: c.voter ?? null, canaryAgeDays: ageDays(c, at) });
      await env.STATE.put(`taker:${taker}`, JSON.stringify(facts.slice(0, 50)), { expirationTtl: 90 * 86400 });
    }
  }
}

const ageDays = (c: Canary, at: Date) => Math.floor((at.getTime() - Date.parse(c.fundedAt ?? c.createdAt)) / 86_400_000);

export type Proof = {
  no: string;
  cluster: Cluster;
  spot: Spot;
  canary: string;
  taker: string | null;
  fundedAt: string | null;
  sig: string;
  blockTime: number | null;
  detectedAt: string;
  detectSeconds: number | null;
};

export type Fact = { at: string; sig: string; voter: string | null; canaryAgeDays: number };

/**
 * What the registry says about an address. Facts, not accusations: STOP only
 * when two different Seeker owners' canaries, each planted for 7+ days, paid
 * this address. One fact is "received funds from a Snitchword decoy".
 */
export function verdict(facts: Fact[]): { level: 'stop' | 'decoy' | 'none'; facts: number; voters: number } {
  const strong = new Set(facts.filter((f) => f.voter && f.canaryAgeDays >= 7).map((f) => f.voter));
  return { level: strong.size >= 2 ? 'stop' : facts.length > 0 ? 'decoy' : 'none', facts: facts.length, voters: strong.size };
}

export async function lookup(env: Env, address: string) {
  if (!isAddress(address)) throw new HttpError(400, 'Bad address');
  const facts = JSON.parse((await env.STATE.get(`taker:${address}`)) ?? '[]') as Fact[];
  return { address, ...verdict(facts), events: facts.map((f) => ({ at: f.at, sig: f.sig })) };
}

/** The cron's sweep: checks up to `max` watched canaries. */
export async function sweep(env: Env, max = 40): Promise<number> {
  const active = await listOf(env.STATE, 'active');
  let used = 0;
  for (const a of active.slice(0, max)) {
    const c = await get(env.STATE, a);
    if (!c) continue;
    try {
      if ((await check(env, c)).state === 'used') used++;
    } catch (e) {
      console.error('check failed', a, e);
    }
  }
  return used;
}
