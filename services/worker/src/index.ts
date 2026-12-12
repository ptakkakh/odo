// Snitchword Worker: the only server the app talks to. It holds every key,
// so the APK holds none.
import { isAddress } from '@solana/kit';

import { type Canary, check, lookup, ofOwner, type Proof, register, retire, SPOTS, type Spot, sweep } from './canaries';
import { governor, proxy } from './coingecko';
import { register as registerDevice, unregister } from './devices';
import type { Env } from './env';
import { helius } from './hooks';
import { HttpError, installId, json, readJson, same } from './http';
import { faucet, start, theft } from './judge';
import { limit } from './limits';
import { drain, enqueue } from './relayer';
import { relay } from './rpc';
import { maybeSession, nonce, session, verify } from './siws';

export type { Env } from './env';

const CORS = { 'access-control-allow-origin': '*' };

/** What the app sees of a canary: everything but its owner. */
const view = (c: Canary) => {
  const { owner: _owner, voter: _voter, ...rest } = c;
  return rest;
};

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const p = url.pathname;
  const m = req.method;

  if (p === '/health') return json({ ok: true, time: new Date().toISOString() });

  // Public, read-only: the Proof table and the public canaries (Sweep Clock).
  if (m === 'GET' && p === '/v1/proof') {
    const proof = JSON.parse((await env.STATE.get('proof')) ?? '[]') as Proof[];
    return json({ proof }, 200, CORS);
  }
  if (m === 'GET' && p === '/v1/public') {
    return json({ canaries: (await ofOwner(env, 'public')).map(view) }, 200, CORS);
  }

  // Server-to-server.
  if (m === 'POST' && p === '/v1/hooks/helius') return helius(env, req);
  if (m === 'POST' && p === '/v1/admin/canary') {
    if (!env.ADMIN_SECRET || !same(req.headers.get('authorization') ?? '', `Bearer ${env.ADMIN_SECRET}`)) throw new HttpError(401, 'No');
    const b = await readJson<{ address: string; cluster?: 'mainnet' | 'devnet' }>(req);
    return json(view(await register(env, { address: b.address, owner: 'public', spot: 'public', cluster: b.cluster ?? 'mainnet' })));
  }

  const install = installId(req);

  if (m === 'GET' && p.startsWith('/v1/cg/')) {
    await limit(env, install, 'cg', 60);
    return proxy(env, p.slice('/v1/cg/'.length), url.searchParams);
  }
  if (m === 'POST' && p.startsWith('/v1/rpc/')) {
    await limit(env, install, 'rpc', 120);
    return relay(env, p.slice('/v1/rpc/'.length), req);
  }
  if (m === 'GET' && p === '/v1/auth/nonce') {
    await limit(env, install, 'auth', 10);
    return json(await nonce(env));
  }
  if (m === 'POST' && p === '/v1/auth/verify') {
    await limit(env, install, 'auth', 10);
    return json(await verify(env, await readJson(req)));
  }

  // Canaries: the signed-in wallet's, plus this install's demo canaries.
  if (p === '/v1/canaries' && m === 'GET') {
    await limit(env, install, 'canary', 40);
    const wallet = await maybeSession(env, req);
    const list = [...(wallet ? await ofOwner(env, wallet) : []), ...(await ofOwner(env, `install:${install}`))];
    const fresh = await Promise.all(list.map((c) => check(env, c).catch(() => c)));
    return json({ canaries: fresh.map(view), checkedAt: new Date().toISOString() });
  }
  if (p === '/v1/canaries' && m === 'POST') {
    await limit(env, install, 'canary', 10);
    const wallet = await session(env, req);
    const b = await readJson<{ address: string; spot: Spot }>(req);
    if (!SPOTS.includes(b.spot) || b.spot === 'demo' || b.spot === 'public') throw new HttpError(400, 'Unknown hiding spot');
    if (b.address === wallet) throw new HttpError(400, 'A canary must be a new wallet, never your own');
    const voter = await env.STATE.get(`sgt:${wallet}`);
    const c = await register(env, { address: b.address, owner: wallet, spot: b.spot, cluster: 'mainnet', voter });
    const funded = Boolean(voter && env.RELAYER_KEY);
    if (funded) await enqueue(env, c.address, 'mainnet');
    return json({ canary: view(c), funding: funded ? 'queued' : voter ? 'relayer_offline' : 'needs_seeker' });
  }
  if (p.startsWith('/v1/canaries/') && m === 'DELETE') {
    const wallet = await session(env, req);
    await retire(env, wallet, p.slice('/v1/canaries/'.length));
    return json({ ok: true });
  }

  // The registry: facts about an address, for Check and for wallets (B2B).
  if (m === 'GET' && p.startsWith('/v1/address/')) {
    await limit(env, install, 'canary', 40);
    return json(await lookup(env, p.slice('/v1/address/'.length)));
  }

  // Judge demo and drills (devnet).
  if (m === 'POST' && p === '/v1/judge/start') {
    await limit(env, install, 'judge', 6);
    return json({ canary: view(await start(env, install)) });
  }
  if (m === 'POST' && p === '/v1/judge/theft') {
    await limit(env, install, 'judge', 6);
    const b = await readJson<{ address: string }>(req);
    return json(await theft(env, install, b.address));
  }
  if (m === 'POST' && p === '/v1/judge/faucet') {
    await limit(env, install, 'judge', 6);
    const b = await readJson<{ wallet: string }>(req);
    if (!isAddress(b.wallet)) throw new HttpError(400, 'Bad wallet');
    return json(await faucet(env, install, b.wallet));
  }

  if (p === '/v1/devices') {
    const wallet = await session(env, req);
    if (m === 'POST') {
      const { fcmToken } = await readJson<{ fcmToken?: string | null }>(req);
      if (fcmToken != null && (typeof fcmToken !== 'string' || fcmToken.length > 4096)) throw new HttpError(400, 'Bad token');
      return json(await registerDevice(env, wallet, install, fcmToken ?? null));
    }
    if (m === 'DELETE') {
      await unregister(env, install);
      return json({ ok: true });
    }
  }
  throw new HttpError(404, 'Not found');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await route(req, env);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong on our side' }, 500);
    }
  },
  async scheduled(event: { scheduledTime: number }, env: Env): Promise<void> {
    await drain(env).catch((e) => console.error('drain', e));
    await sweep(env).catch((e) => console.error('sweep', e));
    if (new Date(event.scheduledTime).getUTCMinutes() % 10 === 0) await governor(env).catch(() => undefined);
  },
};
