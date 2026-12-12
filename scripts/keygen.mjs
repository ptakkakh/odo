// Makes a Solana keypair file (64-byte secret as a JSON array) and prints its address.
// Usage: node scripts/keygen.mjs keys/relayer-mainnet.json
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const out = process.argv[2];
if (!out) throw new Error('usage: keygen.mjs <file>');
if (existsSync(out)) throw new Error(`${out} exists, refusing to overwrite`);
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32);
const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
writeFileSync(out, JSON.stringify([...seed, ...pub]), { mode: 0o600 });

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
let n = BigInt('0x' + Buffer.from(pub).toString('hex'));
let s = '';
while (n > 0n) { s = ALPHABET[Number(n % 58n)] + s; n /= 58n; }
for (const b of pub) { if (b === 0) s = '1' + s; else break; }
console.log(s);
