import { generateKeyPairSigner } from '@solana/kit'
import { describe, expect, it } from 'vitest'

import { buildEvacuation, destinationFor, Refused } from '../src/snitch/evac'
import type { Row } from '../src/snitch/plan'

const VAULT = 'HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk'
const OTHER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'

const tok = (mint: string, symbol: string): Row => ({
  mint,
  symbol,
  decimals: 6,
  amountRaw: '5000000',
  amount: '5',
  valueUsd: 5,
  carryUsd: 5,
  native: false,
  decision: 'rescue',
  reason: '',
})
const sol: Row = { ...tok('11111111111111111111111111111111', 'SOL'), native: true, decimals: 9 }

describe('evacuation destination (security invariant)', () => {
  it('server_supplied_destination_is_rejected', () => {
    expect(() => destinationFor(VAULT, OTHER)).toThrow(Refused)
    expect(() => destinationFor(VAULT, OTHER)).toThrow(/not your safe wallet/)
  })

  it('uses only the safe wallet saved on the phone', () => {
    expect(destinationFor(VAULT)).toBe(VAULT)
    expect(destinationFor(VAULT, VAULT)).toBe(VAULT)
  })

  it('refuses without a saved safe wallet, and refuses moving a wallet into itself', () => {
    expect(() => destinationFor(null)).toThrow('Set your safe wallet first')
    expect(() => destinationFor(VAULT, null, VAULT)).toThrow(/being moved/)
  })
})

describe('evacuation transaction', () => {
  it('moves SOL minus fee, rent and a small reserve, and each token with its account created idempotently', async () => {
    const from = await generateKeyPairSigner()
    const { instructions, solMoved } = await buildEvacuation({
      from,
      vault: VAULT,
      rows: [sol, tok('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'USDC')],
      solLamports: 100_000_000n,
      programs: {},
    })
    // compute limit, compute price, create ATA, transferChecked, SOL transfer
    expect(instructions).toHaveLength(5)
    expect(solMoved).toBe(100_000_000n - 5_000n - 25_000n - 1_000_000n - 2_039_280n)
  })

  it('refuses an empty plan', async () => {
    const from = await generateKeyPairSigner()
    await expect(buildEvacuation({ from, vault: VAULT, rows: [sol], solLamports: 10_000n, programs: {} })).rejects.toThrow('Nothing')
  })
})
