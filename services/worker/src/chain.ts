// Solana from the Worker: raw JSON-RPC for reads, Solana Kit for the few
// transactions the Worker signs (funding canaries, the devnet demo theft).
import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createKeyPairSignerFromPrivateKeyBytes,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  type Instruction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type TransactionSigner,
} from '@solana/kit';

import type { Env } from './env';
import { HttpError } from './http';

export type Cluster = 'mainnet' | 'devnet';

export function rpcUrl(env: Env, cluster: Cluster): string {
  return cluster === 'mainnet' ? env.RPC_MAINNET : env.RPC_DEVNET;
}

export async function rpc<T>(env: Env, cluster: Cluster, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(env, cluster), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) throw new HttpError(502, `RPC answered ${res.status}`);
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new HttpError(502, `RPC: ${body.error.message}`);
  return body.result as T;
}

export async function signerFromSecret(secret: string | undefined): Promise<TransactionSigner> {
  if (!secret) throw new HttpError(503, 'Relayer not configured');
  return createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(secret) as number[]));
}

export function signerFromSeed(seed: Uint8Array): Promise<TransactionSigner> {
  return createKeyPairSignerFromPrivateKeyBytes(seed);
}

/** Builds, signs and sends one transaction; returns its signature. */
export async function send(env: Env, cluster: Cluster, payer: TransactionSigner, instructions: Instruction[]): Promise<string> {
  const { value: blockhash } = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>(env, cluster, 'getLatestBlockhash', [
    { commitment: 'confirmed' },
  ]);
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) =>
      setTransactionMessageLifetimeUsingBlockhash(
        { blockhash: blockhash.blockhash as never, lastValidBlockHeight: BigInt(blockhash.lastValidBlockHeight) },
        m,
      ),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  const signed = await signTransactionMessageWithSigners(message);
  const wire = getBase64EncodedWireTransaction(signed);
  return rpc<string>(env, cluster, 'sendTransaction', [wire, { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 3 }]);
}

export const lamportsOf = async (env: Env, cluster: Cluster, address: string) =>
  (await rpc<{ value: number }>(env, cluster, 'getBalance', [address, { commitment: 'confirmed' }])).value;
