// "Who took it" and Check, from CoinGecko's wallet transfers and trades:
// dry facts with a time window, never a label. The word STOP comes only from
// Snitchword's own registry of emptied decoys.

export type Transfer = {
  from_address: string
  to_address: string
  token_address: string
  symbol: string | null
  amount: string
  block_timestamp: string
  direction?: 'in' | 'out'
}

export type Trade = {
  kind: 'buy' | 'sell' | string
  volume_in_usd: string | null
  pool_address: string
  block_timestamp: string
  from_token_address?: string
}

export type Facts = {
  /** Different wallets that sent something to this address in the window. */
  senders: number
  /** Of those, how many ever got anything back from it. */
  sentBack: number
  transfersIn: number
  transfersOut: number
  sells: number
  sellsUsd: number
  pools: number
  firstSeen: string | null
}

export function walletFacts(address: string, inbound: Transfer[], outbound: Transfer[], trades: Trade[]): Facts {
  const senders = new Set(inbound.map((t) => t.from_address).filter((a) => a && a !== address))
  const paid = new Set(outbound.map((t) => t.to_address))
  const sells = trades.filter((t) => t.kind === 'sell')
  const times = [...inbound, ...outbound]
    .map((t) => t.block_timestamp)
    .filter(Boolean)
    .sort()
  return {
    senders: senders.size,
    sentBack: [...senders].filter((s) => paid.has(s)).length,
    transfersIn: inbound.length,
    transfersOut: outbound.length,
    sells: sells.length,
    sellsUsd: sells.reduce((s, t) => s + Number(t.volume_in_usd ?? 0), 0),
    pools: new Set(sells.map((t) => t.pool_address)).size,
    firstSeen: times[0] ?? null,
  }
}

/** Positions where two addresses differ; empty when equal. */
export function diffPositions(a: string, b: string): number[] {
  const out: number[] = []
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push(i)
  return out
}

/**
 * Address poisoning: an address that starts and ends like one you paid
 * before but is a different address.
 */
export function lookalike(address: string, known: string[]): string | null {
  for (const k of known) {
    if (k === address) continue
    if (k.slice(0, 3) === address.slice(0, 3) && k.slice(-3) === address.slice(-3)) return k
  }
  return null
}

/** Canonical mints of tokens people get fakes of. */
export const CANONICAL: Record<string, string> = {
  SKR: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  JUP: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  BONK: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  WIF: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  JTO: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2KyM9C',
}

export type TokenInfo = {
  address: string
  symbol: string | null
  name: string | null
  gt_score?: number | null
  mint_authority?: string | null
  freeze_authority?: string | null
}

/** "Not the real SKR": a token that uses a known symbol from a different mint. */
export function fakeOf(info: TokenInfo): string | null {
  const sym = (info.symbol ?? '').toUpperCase().replace(/^\$/, '')
  const real = CANONICAL[sym]
  return real && real !== info.address ? sym : null
}

export type Verdict = { level: 'stop' | 'careful' | 'clear'; word: string; lines: string[] }

export function checkVerdict(i: {
  registry: { level: 'stop' | 'decoy' | 'none'; facts: number }
  facts: Facts | null
  lookalikeOf: string | null
  now?: number
}): Verdict {
  const lines: string[] = []
  let level: Verdict['level'] = 'clear'
  if (i.registry.level === 'stop') {
    level = 'stop'
    lines.push('Received funds from Snitchword decoys planted by two or more different Seeker owners.')
  } else if (i.registry.level === 'decoy') {
    level = 'careful'
    lines.push(`Received funds from a Snitchword decoy (${i.registry.facts}×). Whoever holds it used a stolen phrase.`)
  }
  if (i.lookalikeOf) {
    if (level === 'clear') level = 'careful'
    lines.push(
      `Starts and ends like ${i.lookalikeOf.slice(0, 4)}…${i.lookalikeOf.slice(-4)}, which you paid before, but it is a different address.`,
    )
  }
  if (i.facts) {
    const f = i.facts
    if (f.firstSeen) {
      const days = Math.floor(((i.now ?? Date.now()) - Date.parse(f.firstSeen)) / 86_400_000)
      if (days < 2) {
        if (level === 'clear') level = 'careful'
        lines.push(`First activity ${days === 0 ? 'today' : 'yesterday'}.`)
      }
    } else {
      lines.push('No token transfers in the last 30 days.')
    }
    if (f.senders > 0) lines.push(`Last 30 days: ${f.senders} wallets sent in, ${f.sentBack} got anything back.`)
    if (f.sells > 0) lines.push(`Sold on DEXs: $${Math.round(f.sellsUsd)} in ${f.sells} trades.`)
  }
  const word = level === 'stop' ? 'STOP' : level === 'careful' ? 'LOOK TWICE' : 'NO RED FLAGS FOUND'
  return { level, word, lines }
}
