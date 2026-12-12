// The canary's phrase: an ordinary 12-word BIP39 phrase on Phantom's path,
// m/44'/501'/0'/0' (SLIP-0010, ed25519). It is made on the phone, shown once,
// and only its address ever leaves the phone. Nothing marks it as a decoy:
// a thief who could tell would leave it alone.
import { ed25519 } from '@noble/curves/ed25519.js'
import { hmac } from '@noble/hashes/hmac.js'
import { sha512 } from '@noble/hashes/sha2.js'
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'

export const PHANTOM_PATH = [44, 501, 0, 0]
const HARDENED = 0x80000000

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

export function base58(bytes: Uint8Array): string {
  let n = 0n
  for (const b of bytes) n = n * 256n + BigInt(b)
  let s = ''
  while (n > 0n) {
    s = B58[Number(n % 58n)] + s
    n /= 58n
  }
  for (const b of bytes) {
    if (b !== 0) break
    s = '1' + s
  }
  return s
}

/** SLIP-0010 ed25519 derivation: every level hardened. Returns the 32-byte private key. */
export function deriveEd25519(seed: Uint8Array, path: number[] = PHANTOM_PATH): Uint8Array {
  let I = hmac(sha512, new TextEncoder().encode('ed25519 seed'), seed)
  let key = I.slice(0, 32)
  let chain = I.slice(32)
  for (const index of path) {
    const data = new Uint8Array(37)
    data.set(key, 1)
    new DataView(data.buffer).setUint32(33, (index | HARDENED) >>> 0)
    I = hmac(sha512, chain, data)
    key = I.slice(0, 32)
    chain = I.slice(32)
  }
  return key
}

export function addressFromMnemonic(mnemonic: string): string {
  if (!validateMnemonic(mnemonic, wordlist)) throw new Error('Not a valid phrase')
  return base58(ed25519.getPublicKey(deriveEd25519(mnemonicToSeedSync(mnemonic))))
}

/** A new canary: 12 words and their Phantom address. The caller drops the words after showing them once. */
export function newCanary(): { words: string[]; address: string } {
  const mnemonic = generateMnemonic(wordlist, 128)
  return { words: mnemonic.split(' '), address: addressFromMnemonic(mnemonic) }
}
