// The judge demo and drills, on devnet, on the same code path as a real
// canary: Snitchword holds the demo canary's key (it is labelled so), funds
// it, then spends it from that key, and the ordinary check raises the alarm.
import { address, lamports } from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';

import { type Canary, get, register } from './canaries';
import { lamportsOf, send, signerFromSecret, signerFromSeed } from './chain';
import type { Env } from './env';
import { b64, HttpError } from './http';
import { fundDevnet } from './relayer';

const DAY = 86_400;
const FEE = 5_000;

/** The demo's "someone": a fixed devnet wallet derived from a public label, so anyone can look it up. */
export async function demoTaker(): Promise<string> {
  const seed = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('snitchword demo taker')));
  return (await signerFromSeed(seed)).address;
}

async function daily(env: Env, key: string, max: number) {
  const n = Number((await env.STATE.get(key)) ?? '0');
  if (n >= max) throw new HttpError(429, 'Daily demo limit reached for this install');
  await env.STATE.put(key, String(n + 1), { expirationTtl: DAY });
}

/** A new demo canary for this install: key made and kept here, funded from the devnet relayer. */
export async function start(env: Env, install: string): Promise<Canary> {
  await daily(env, `judge:n:${install}`, 20);
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const signer = await signerFromSeed(seed);
  await env.STATE.put(`demokey:${signer.address}`, b64.encode(seed), { expirationTtl: 7 * DAY });
  const fundSig = await fundDevnet(env, signer.address);
  return register(env, { address: signer.address, owner: `install:${install}`, spot: 'demo', cluster: 'devnet', demo: true, fundSig });
}

/** Spends the demo canary from its own key, as a thief with the phrase would. */
export async function theft(env: Env, install: string, canary: string): Promise<{ signature: string; taker: string }> {
  const c = await get(env.STATE, canary);
  if (!c || c.owner !== `install:${install}` || !c.demo) throw new HttpError(404, 'No such demo canary');
  const seed = await env.STATE.get(`demokey:${canary}`);
  if (!seed) throw new HttpError(410, 'Demo key expired');
  const signer = await signerFromSeed(b64.decode(seed));
  const balance = await lamportsOf(env, 'devnet', canary);
  if (balance <= FEE) throw new HttpError(409, 'The demo canary is not funded yet, try again in a few seconds');
  const taker = await demoTaker();
  const signature = await send(env, 'devnet', signer, [
    getTransferSolInstruction({ source: signer, destination: address(taker), amount: lamports(BigInt(balance - FEE)) }),
  ]);
  await env.STATE.delete(`demokey:${canary}`);
  return { signature, taker };
}

/** Devnet SOL for the connected wallet, so the rehearsal evacuation can pay its fee. */
export async function faucet(env: Env, install: string, wallet: string): Promise<{ signature: string | null; lamports: number }> {
  const have = await lamportsOf(env, 'devnet', wallet).catch(() => 0);
  if (have >= 10_000_000) return { signature: null, lamports: have };
  await daily(env, `judge:f:${install}`, 5);
  const relayer = await signerFromSecret(env.DEVNET_RELAYER_KEY);
  const signature = await send(env, 'devnet', relayer, [
    getTransferSolInstruction({ source: relayer, destination: address(wallet), amount: lamports(50_000_000n) }),
  ]);
  return { signature, lamports: have + 50_000_000 };
}
