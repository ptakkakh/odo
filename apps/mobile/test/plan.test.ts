import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { type Balance, planRescue } from '../src/snitch/plan'

const sample = JSON.parse(readFileSync(new URL('../../../fixtures/balances-7NQKPRwuvF6hbwuMSLkE8otQ63px2Bdnug7ZtcHxKqAe.json', import.meta.url), 'utf8'))
  .data.attributes.balances as Balance[]

const row = (over: Partial<Balance>): Balance => ({
  address: 'Mint' + Math.random().toString(36).slice(2, 8),
  token_type: 'spl',
  name: 'T',
  symbol: 'T',
  decimals: 6,
  balance_raw: '1000000',
  balance: '1',
  price_usd: '1',
  value_usd: '1',
  total_reserve_in_usd: '1000000',
  ...over,
})

describe('rescue plan on a real long-tail wallet (fixture, 12 Dec)', () => {
  const plan = planRescue(sample, 57.26)

  it('fits SOL and the four most valuable tokens in one signature and skips the dust', () => {
    expect(plan.tokens).toBe(36)
    const rescue = plan.rows.filter((r) => r.decision === 'rescue').map((r) => r.symbol)
    expect(rescue).toEqual(['SOL', 'USDC', 'UMBRA', 'PSOL', 'SKR'])
    expect(plan.rows.find((r) => r.symbol === 'JitoSOL')!.decision).toBe('next')
    expect(plan.signatures).toBe(2)
    expect(plan.skipped).toBe(30)
    expect(plan.carryUsd).toBeGreaterThan(1100)
  })

  it('gives every skipped token a reason with numbers', () => {
    for (const r of plan.rows.filter((x) => x.decision === 'skip')) expect(r.reason).toMatch(/dust: worth \$|no price|collectible/)
  })
})

describe('rescue plan rules', () => {
  it('skips a token worth less than the rent of its account in the safe wallet', () => {
    const p = planRescue([row({ symbol: 'DUST', value_usd: '0.05' })], 60)
    expect(p.rows[0]).toMatchObject({ decision: 'skip' })
    expect(p.rows[0].reason).toContain('moving costs $0.12')
  })

  it('marks paper value when the pool could not pay out what the wallet shows', () => {
    const p = planRescue([row({ symbol: 'THIN', value_usd: '180', total_reserve_in_usd: '40' })], 60)
    expect(p.rows[0].decision).toBe('rescue')
    expect(p.rows[0].carryUsd).toBe(20)
    expect(p.rows[0].reason).toContain('paper value')
    expect(p.paperUsd).toBe(160)
  })

  it('orders by what a token could fetch, not by what the wallet shows', () => {
    const p = planRescue(
      [
        row({ symbol: 'PAPER', value_usd: '500', total_reserve_in_usd: '10' }),
        row({ symbol: 'REAL', value_usd: '50' }),
      ],
      60,
    )
    expect(p.rows.map((r) => r.symbol)).toEqual(['REAL', 'PAPER'])
  })

  it('a small wallet fits in one signature', () => {
    const p = planRescue([row({ token_type: 'native', address: '11111111111111111111111111111111', symbol: 'SOL', value_usd: '30' }), row({ symbol: 'USDC', value_usd: '12' })], 60)
    expect(p.signatures).toBe(1)
    expect(p.worthSaving).toBe(2)
  })
})
