import { describe, expect, it } from 'vitest'

import { addressFromMnemonic, base58, newCanary } from '../src/snitch/seed'

describe('canary phrase', () => {
  it('derives the same address as Phantom for the standard test phrase (m/44\'/501\'/0\'/0\')', () => {
    const m = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
    expect(addressFromMnemonic(m)).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk')
  })

  it('makes 12 words that import back to the same address', () => {
    const c = newCanary()
    expect(c.words).toHaveLength(12)
    expect(addressFromMnemonic(c.words.join(' '))).toBe(c.address)
  })

  it('refuses a phrase with a bad checksum', () => {
    expect(() => addressFromMnemonic('abandon '.repeat(12).trim())).toThrow('Not a valid phrase')
  })

  it('base58 keeps leading zero bytes', () => {
    expect(base58(new Uint8Array([0, 0, 1]))).toBe('112')
  })
})
