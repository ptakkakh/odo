// The rescue plan: which of a wallet's tokens fit in the one signature that
// races a thief's bot, and why each other token stays. CoinGecko's wallet
// balances supply value and pool reserves; every row carries its reason.

export type Balance = {
  address: string
  token_type: 'native' | 'spl' | string
  name: string | null
  symbol: string | null
  decimals: number
  balance_raw: string
  balance: string
  price_usd: string | null
  value_usd: string | null
  total_reserve_in_usd: string | null
}

export type Row = {
  mint: string
  symbol: string
  decimals: number
  amountRaw: string
  amount: string
  valueUsd: number
  /** What it could fetch: the pool behind it caps a "paper" value. */
  carryUsd: number
  native: boolean
  decision: 'rescue' | 'next' | 'skip'
  reason: string
}

export type Plan = {
  rows: Row[]
  tokens: number
  worthSaving: number
  skipped: number
  walletUsd: number
  /** What the first signature moves. */
  carryUsd: number
  /** Value the wallet shows that its pools could not pay out. */
  paperUsd: number
  signatures: number
  feeLamports: number
}

export const SOL_NATIVE = '11111111111111111111111111111111'
/** A token account in the safe wallet, created if missing. */
export const ATA_RENT_LAMPORTS = 2_039_280
export const BASE_FEE_LAMPORTS = 5_000
export const PRIORITY_LAMPORTS = 25_000
/** Token transfers in one transaction: each brings two accounts and two instructions. */
export const SLOTS = 4
/** Held value above this share of the pool's liquidity is "paper". */
const PAPER_SHARE = 0.5

const usd = (n: number) => (n >= 100 ? `$${Math.round(n)}` : n >= 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(n >= 0.01 ? 2 : 4)}`)

export function planRescue(balances: Balance[], solPriceUsd: number): Plan {
  const moveCostUsd = (ATA_RENT_LAMPORTS / 1e9) * solPriceUsd
  const rows: Row[] = balances.map((b) => {
    const value = Number(b.value_usd ?? 0)
    const reserve = b.total_reserve_in_usd == null ? null : Number(b.total_reserve_in_usd)
    const native = b.token_type === 'native' || b.address === SOL_NATIVE
    const carry = reserve != null && value > reserve * PAPER_SHARE ? reserve * PAPER_SHARE : value
    const base = {
      mint: b.address,
      symbol: b.symbol ?? (b.decimals === 0 && b.balance_raw === '1' ? 'Collectible' : `${b.address.slice(0, 4)}…`),
      decimals: b.decimals,
      amountRaw: b.balance_raw,
      amount: b.balance,
      valueUsd: value,
      carryUsd: carry,
      native,
    }
    if (native) return { ...base, decision: 'rescue' as const, reason: 'SOL moves first and pays the fee' }
    if (b.price_usd == null || b.value_usd == null) {
      return { ...base, carryUsd: 0, decision: 'skip' as const, reason: b.decimals === 0 ? 'collectible, not in this plan' : 'no price: probably dead' }
    }
    if (value < moveCostUsd) return { ...base, decision: 'skip' as const, reason: `dust: worth ${usd(value)}, moving costs ${usd(moveCostUsd)}` }
    return { ...base, decision: 'next' as const, reason: '' }
  })

  const candidates = rows.filter((r) => r.decision === 'next').sort((a, b) => b.carryUsd - a.carryUsd || b.valueUsd - a.valueUsd)
  candidates.forEach((r, i) => {
    const paper = r.carryUsd < r.valueUsd
    const note = paper ? `paper value: ${usd(r.valueUsd)} held, its pool could pay about ${usd(r.carryUsd)}` : ''
    if (i < SLOTS) {
      r.decision = 'rescue'
      r.reason = note || `${usd(r.valueUsd)}, slot ${i + 1} of ${SLOTS}`
    } else {
      r.reason = note || `${usd(r.valueUsd)}, needs a second signature`
    }
  })

  const order = { rescue: 0, next: 1, skip: 2 }
  rows.sort((a, b) => order[a.decision] - order[b.decision] || Number(b.native) - Number(a.native) || b.carryUsd - a.carryUsd)
  const rescue = rows.filter((r) => r.decision === 'rescue')
  const next = rows.filter((r) => r.decision === 'next')
  const spl = rescue.filter((r) => !r.native).length
  return {
    rows,
    tokens: rows.length,
    worthSaving: rescue.length + next.length,
    skipped: rows.length - rescue.length - next.length,
    walletUsd: rows.reduce((s, r) => s + r.valueUsd, 0),
    carryUsd: rescue.reduce((s, r) => s + r.carryUsd, 0),
    paperUsd: rows.filter((r) => r.decision !== 'skip').reduce((s, r) => s + (r.valueUsd - r.carryUsd), 0),
    signatures: 1 + Math.ceil(next.length / SLOTS),
    feeLamports: BASE_FEE_LAMPORTS + PRIORITY_LAMPORTS + spl * ATA_RENT_LAMPORTS,
  }
}

export const formatUsd = usd
