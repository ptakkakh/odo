// The evacuation: one transaction, built on this phone, from the connected
// wallet to the safe wallet stored on this phone. Nothing that arrives from
// the network can choose where the money goes.
import { type Address, address, type Instruction, lamports, type TransactionSigner } from '@solana/kit'
import { getSetComputeUnitLimitInstruction, getSetComputeUnitPriceInstruction } from '@solana-program/compute-budget'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import { ATA_RENT_LAMPORTS, BASE_FEE_LAMPORTS, PRIORITY_LAMPORTS, type Row } from './plan'

export const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EHFzwsif8yJ8sP7hLzZ1d'
/** SOL left behind so the wallet stays usable after the move. */
const KEEP_LAMPORTS = 1_000_000
const CU_LIMIT = 260_000

export class Refused extends Error {}

/**
 * Where an evacuation may go: only the safe wallet saved on this phone.
 * A destination named by anyone else (a server, a push, a link) is refused.
 */
export function destinationFor(localVault: string | null, requested?: string | null, from?: string): string {
  if (!localVault) throw new Refused('Set your safe wallet first.')
  if (requested != null && requested !== localVault) {
    throw new Refused(`Refused: ${requested.slice(0, 4)}…${requested.slice(-4)} is not your safe wallet. Snitchword only moves money to the address saved on this phone.`)
  }
  if (from && from === localVault) throw new Refused('Your safe wallet is the wallet being moved. Choose another one.')
  return localVault
}

export type EvacInput = {
  from: TransactionSigner
  vault: string
  /** The plan's rescue rows (SOL and at most four tokens). */
  rows: Row[]
  /** The wallet's SOL balance right now, in lamports. */
  solLamports: bigint
  /** Each token's program (classic or Token-2022), read from its mint account. */
  programs: Record<string, string>
}

export async function buildEvacuation(i: EvacInput): Promise<{ instructions: Instruction[]; solMoved: bigint }> {
  const vault = address(i.vault)
  const tokens = i.rows.filter((r) => !r.native && r.decision === 'rescue')
  const ixs: Instruction[] = [
    getSetComputeUnitLimitInstruction({ units: CU_LIMIT }),
    getSetComputeUnitPriceInstruction({ microLamports: BigInt(Math.floor((PRIORITY_LAMPORTS * 1e6) / CU_LIMIT)) }),
  ]
  for (const t of tokens) {
    const mint = address(t.mint)
    const tokenProgram = address(i.programs[t.mint] ?? TOKEN_PROGRAM_ADDRESS) as Address
    const [source] = await findAssociatedTokenPda({ owner: i.from.address, mint, tokenProgram })
    const [destination] = await findAssociatedTokenPda({ owner: vault, mint, tokenProgram })
    ixs.push(
      getCreateAssociatedTokenIdempotentInstruction(
        { payer: i.from, ata: destination, owner: vault, mint, tokenProgram },
        { programAddress: ASSOCIATED_TOKEN_PROGRAM_ADDRESS },
      ),
      getTransferCheckedInstruction(
        { source, mint, destination, authority: i.from, amount: BigInt(t.amountRaw), decimals: t.decimals },
        { programAddress: tokenProgram },
      ),
    )
  }
  const reserve = BigInt(BASE_FEE_LAMPORTS + PRIORITY_LAMPORTS + KEEP_LAMPORTS + tokens.length * ATA_RENT_LAMPORTS)
  const solMoved = i.rows.some((r) => r.native) && i.solLamports > reserve ? i.solLamports - reserve : 0n
  if (solMoved > 0n) ixs.push(getTransferSolInstruction({ source: i.from, destination: vault, amount: lamports(solMoved) }))
  if (ixs.length === 2) throw new Refused('Nothing in this plan can be moved.')
  return { instructions: ixs, solMoved }
}
