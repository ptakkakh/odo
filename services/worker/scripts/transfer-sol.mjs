// Moves SOL between two of your own keys. Usage:
//   RPC=<url> node scripts/transfer-sol.mjs <from-keyfile.json> <to-address> <sol>
import { readFileSync } from 'node:fs';

import {
  address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  getBase64EncodedWireTransaction, lamports, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';

const [from, to, sol] = process.argv.slice(2);
const rpc = createSolanaRpc(process.env.RPC);
const signer = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(from, 'utf8'))));
const { value: bh } = await rpc.getLatestBlockhash().send();
const msg = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(signer, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m),
  (m) => appendTransactionMessageInstructions([getTransferSolInstruction({ source: signer, destination: address(to), amount: lamports(BigInt(Math.round(Number(sol) * 1e9))) })], m),
);
const wire = getBase64EncodedWireTransaction(await signTransactionMessageWithSigners(msg));
console.log(await rpc.sendTransaction(wire, { encoding: 'base64' }).send());
