import { describe, expect, it } from 'vitest'

import { checkVerdict, diffPositions, fakeOf, lookalike, walletFacts } from '../src/snitch/facts'

const T = (from: string, to: string, at = '2026-12-10T00:00:00Z') => ({
  from_address: from,
  to_address: to,
  token_address: 'm',
  symbol: 'X',
  amount: '1',
  block_timestamp: at,
})

describe('who took it', () => {
  it('counts different senders and how many got anything back', () => {
    const f = walletFacts('THIEF', [T('a', 'THIEF'), T('b', 'THIEF'), T('b', 'THIEF'), T('c', 'THIEF')], [T('THIEF', 'b')], [
      { kind: 'sell', volume_in_usd: '12.5', pool_address: 'p1', block_timestamp: '' },
      { kind: 'sell', volume_in_usd: '7.5', pool_address: 'p2', block_timestamp: '' },
      { kind: 'buy', volume_in_usd: '100', pool_address: 'p1', block_timestamp: '' },
    ])
    expect(f).toMatchObject({ senders: 3, sentBack: 1, sells: 2, sellsUsd: 20, pools: 2 })
  })
})

describe('Check', () => {
  it('flags an address that only looks like one you paid', () => {
    expect(lookalike('9xQabcdefZZZFin', ['9xQ123456789Fin', 'other'])).toBe('9xQ123456789Fin')
    expect(lookalike('9xQ123456789Fin', ['9xQ123456789Fin'])).toBeNull()
    expect(diffPositions('abc', 'abd')).toEqual([2])
  })

  it('knows a fake SKR from the real one', () => {
    expect(fakeOf({ address: 'Fake1111', symbol: 'SKR', name: 'Seeker' })).toBe('SKR')
    expect(fakeOf({ address: 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3', symbol: 'SKR', name: 'Seeker' })).toBeNull()
  })

  it('says STOP only on registry evidence, never from CoinGecko patterns alone', () => {
    const facts = { senders: 41, sentBack: 0, transfersIn: 60, transfersOut: 3, sells: 9, sellsUsd: 800, pools: 3, firstSeen: '2026-12-01T00:00:00Z' }
    expect(checkVerdict({ registry: { level: 'none', facts: 0 }, facts, lookalikeOf: null, now: Date.parse('2026-12-12') }).level).toBe('clear')
    expect(checkVerdict({ registry: { level: 'stop', facts: 2 }, facts, lookalikeOf: null }).word).toBe('STOP')
    expect(checkVerdict({ registry: { level: 'decoy', facts: 1 }, facts: null, lookalikeOf: null }).word).toBe('LOOK TWICE')
  })

  it('never says "safe"', () => {
    const v = checkVerdict({ registry: { level: 'none', facts: 0 }, facts: null, lookalikeOf: null })
    expect(v.word.toLowerCase()).not.toContain('safe')
  })
})
