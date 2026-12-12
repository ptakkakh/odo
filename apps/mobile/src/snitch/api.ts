// The app talks only to the Snitchword Worker; it holds every key (CoinGecko,
// RPC). Nothing secret ships in this APK.
import { createDefaultRpcTransport, createSolanaRpcFromTransport, type Rpc, type SolanaRpcApi } from '@solana/kit'

import { getSession, installId } from './storage'

export const WORKER_URL = process.env.EXPO_PUBLIC_WORKER_URL ?? 'https://snitchword-worker.tellslip-worker.workers.dev'

export class WorkerError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function worker<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const session = init.auth === false ? null : await getSession()
  const res = await fetch(`${WORKER_URL}${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: {
      'x-install-id': installId(),
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(session ? { authorization: `Bearer ${session}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  })
  const text = await res.text()
  let data: unknown = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new WorkerError(res.status, 'Our server answered with something unexpected. Try again.')
  }
  if (!res.ok) throw new WorkerError(res.status, (data as { error?: string }).error ?? `Server error ${res.status}`)
  return data as T
}

/** A CoinGecko fact always comes with its time and source. */
export type Fact<T> = { data: T; fetched_at: string; attribution: string; cached: boolean }
export const coingecko = <T>(path: string) => worker<Fact<T>>(`/v1/cg/${path}`, { auth: false })

export type Cluster = 'mainnet' | 'devnet'

const rpcs: Partial<Record<Cluster, Rpc<SolanaRpcApi>>> = {}
/** JSON-RPC through the Worker, so no RPC key is in the APK. */
export function rpc(cluster: Cluster): Rpc<SolanaRpcApi> {
  rpcs[cluster] ??= createSolanaRpcFromTransport(
    createDefaultRpcTransport({ url: `${WORKER_URL}/v1/rpc/${cluster}`, headers: { 'x-install-id': installId() } }),
  )
  return rpcs[cluster]!
}

// ---- shapes the Worker returns

export type TokenMove = { mint: string; amount: string; decimals: number }

export type Canary = {
  no: string
  address: string
  spot: string
  cluster: Cluster
  createdAt: string
  state: 'unfunded' | 'in_place' | 'visited' | 'used'
  demo?: boolean
  fundSig?: string
  fundedAt?: string
  visit?: { at: string; sig: string; solIn: string }
  used?: {
    sig: string
    blockTime: number | null
    detectedAt: string
    takers: string[]
    solOut: string
    tokensOut: TokenMove[]
    failed: boolean
  }
}

export type Proof = {
  no: string
  cluster: Cluster
  spot: string
  canary: string
  taker: string | null
  sig: string
  blockTime: number | null
  detectedAt: string
  detectSeconds: number | null
}

export const listCanaries = () => worker<{ canaries: Canary[]; checkedAt: string }>('/v1/canaries')
export const registerCanary = (address: string, spot: string) =>
  worker<{ canary: Canary; funding: 'queued' | 'relayer_offline' | 'needs_seeker' }>('/v1/canaries', { body: { address, spot } })
export const retireCanary = (address: string) => worker<{ ok: true }>(`/v1/canaries/${address}`, { method: 'DELETE' })
export const lookupAddress = (address: string) =>
  worker<{ address: string; level: 'stop' | 'decoy' | 'none'; facts: number; voters: number; events: { at: string; sig: string }[] }>(
    `/v1/address/${address}`,
  )
export const judgeStart = () => worker<{ canary: Canary }>('/v1/judge/start', { body: {} })
export const judgeTheft = (address: string) => worker<{ signature: string; taker: string }>('/v1/judge/theft', { body: { address } })
export const judgeFaucet = (wallet: string) => worker<{ signature: string | null; lamports: number }>('/v1/judge/faucet', { body: { wallet } })
export const proof = () => worker<{ proof: Proof[] }>('/v1/proof', { auth: false })

export const explorer = (sig: string, cluster: Cluster) => `https://solscan.io/tx/${sig}${cluster === 'devnet' ? '?cluster=devnet' : ''}`
export const explorerAccount = (a: string, cluster: Cluster) => `https://solscan.io/account/${a}${cluster === 'devnet' ? '?cluster=devnet' : ''}`
