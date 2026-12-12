// Funding canaries. The money never comes from the user's wallet: a
// Snitchword relayer pays, after a random delay and with a jittered amount,
// so the chain shows no link from a canary to its owner.
import { address, lamports } from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';

import { get } from './canaries';
import { type Cluster, send, signerFromSecret } from './chain';
import { cg } from './coingecko';
import type { Env } from './env';

export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';
const SKR_DECIMALS = 6;
/** What a canary holds: about 2 USD of SKR, so it is worth a bot's time and costs little. */
export const CANARY_USD = 2;
/** SOL left in a canary so it looks like a live wallet. */
const CANARY_LAMPORTS = 1_500_000;

type Job = { address: string; cluster: Cluster; due: number };

const jitter = (n: number, spread = 0.15) => Math.round(n * (1 - spread + Math.random() * 2 * spread));

/** Queues a canary for funding in 1 to 4 minutes. */
export async function enqueue(env: Env, canary: string, cluster: Cluster, now = Date.now()) {
  const q = JSON.parse((await env.STATE.get('fundq')) ?? '[]') as Job[];
  q.push({ address: canary, cluster, due: now + 60_000 + Math.floor(Math.random() * 180_000) });
  await env.STATE.put('fundq', JSON.stringify(q));
}

/** SKR units for CANARY_USD at the CoinGecko price, with a fallback when the price is missing. */
export async function skrAmount(env: Env): Promise<bigint> {
  try {
    const r = await cg<{ data: { attributes: { token_prices: Record<string, string> } } }>(env, `onchain/simple/networks/solana/token_price/${SKR_MINT}`);
    const price = Number(r.data.data.attributes.token_prices[SKR_MINT]);
    if (price > 0) return BigInt(jitter((CANARY_USD / price) * 10 ** SKR_DECIMALS));
  } catch {
    /* fall through */
  }
  return BigInt(jitter(200 * 10 ** SKR_DECIMALS));
}

/** One mainnet funding: SKR into the canary's token account and a little SOL. */
export async function fundMainnet(env: Env, canary: string): Promise<string> {
  const relayer = await signerFromSecret(env.RELAYER_KEY);
  const owner = address(canary);
  const mint = address(SKR_MINT);
  const [source] = await findAssociatedTokenPda({ owner: relayer.address, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const [destination] = await findAssociatedTokenPda({ owner, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  return send(env, 'mainnet', relayer, [
    await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: relayer, owner, mint }),
    getTransferCheckedInstruction({ source, mint, destination, authority: relayer, amount: await skrAmount(env), decimals: SKR_DECIMALS }),
    getTransferSolInstruction({ source: relayer, destination: owner, amount: lamports(BigInt(jitter(CANARY_LAMPORTS))) }),
  ]);
}

/** Devnet has no SKR: a devnet canary holds devnet SOL only. */
export async function fundDevnet(env: Env, canary: string, lamportsOut = 20_000_000): Promise<string> {
  const relayer = await signerFromSecret(env.DEVNET_RELAYER_KEY);
  return send(env, 'devnet', relayer, [getTransferSolInstruction({ source: relayer, destination: address(canary), amount: lamports(BigInt(lamportsOut)) })]);
}

/** Runs from the cron: funds the jobs that are due, records the signature on the canary. */
export async function drain(env: Env, now = Date.now()): Promise<number> {
  const q = JSON.parse((await env.STATE.get('fundq')) ?? '[]') as Job[];
  if (q.length === 0) return 0;
  const due = q.filter((j) => j.due <= now);
  if (due.length === 0) return 0;
  let done = 0;
  const left: Job[] = q.filter((j) => j.due > now);
  for (const j of due) {
    try {
      const sig = j.cluster === 'mainnet' ? await fundMainnet(env, j.address) : await fundDevnet(env, j.address);
      const c = await get(env.STATE, j.address);
      if (c) await env.STATE.put(`canary:${c.address}`, JSON.stringify({ ...c, fundSig: sig }));
      done++;
    } catch (e) {
      console.error('funding failed', j.address, e);
      left.push({ ...j, due: now + 120_000 });
    }
  }
  await env.STATE.put('fundq', JSON.stringify(left));
  return done;
}
