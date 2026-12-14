// The wallet, through Seeker Connect: on a Seeker it launches Seed Vault
// directly; on any other Android phone or an emulator it reaches the installed
// Mobile Wallet Adapter wallet (Fake Wallet for judges). Every call is its own
// short session. Sign-in is SIWS, verified by the Worker.
import { SeekerConnect, SeekerConnectError, type StoredAuthorization } from '@solana-mobile/seeker-connect-react-native'
import {
  type Address,
  address as toAddress,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  getTransactionEncoder,
  type Instruction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Signature,
  type TransactionSigner,
} from '@solana/kit'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { type Cluster, rpc, worker } from './api'
import { base58 } from './seed'
import { getSession, type Mode, mode as storedMode, setMode as storeMode, setSession, storage } from './storage'

export const IDENTITY = { name: 'Odo', uri: 'https://snitchword.app', icon: 'favicon.png' }

const chainOf = (m: Mode) => (m === 'drill' ? 'solana:devnet' : 'solana:mainnet')
export const clusterOf = (m: Mode): Cluster => (m === 'drill' ? 'devnet' : 'mainnet')

function b64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

export const isCancel = (e: unknown) => e instanceof SeekerConnectError && e.code === 'cancelled'

export const walletAvailable = async () => (await SeekerConnect.walletAvailability()) !== 'none'

async function requireWallet() {
  if (!(await walletAvailable())) throw new SeekerConnectError('no-wallet-found', 'No compatible wallet found.')
}

export function errorText(e: unknown): string {
  if (e instanceof SeekerConnectError) {
    switch (e.code) {
      case 'no-wallet-found':
        return 'No compatible wallet found. Install a Solana wallet that supports Mobile Wallet Adapter, then try again.'
      case 'authorization-declined':
      case 'request-declined':
        return 'The wallet said no. Nothing was signed.'
      case 'session-closed':
        return 'The wallet session ended. If you approved a transaction, check it before trying again.'
      case 'not-configured':
        return 'Wallet module not ready. Restart the app.'
      default:
        return e.message
    }
  }
  return e instanceof Error ? e.message : String(e)
}

type WalletState = {
  ready: boolean
  mode: Mode
  cluster: Cluster
  address: Address | null
  /** Signed in to the Worker (SIWS): needed to plant mainnet canaries. */
  signedIn: boolean
  seeker: boolean
  connect: () => Promise<Address>
  signIn: () => Promise<{ seeker: boolean }>
  disconnect: () => Promise<void>
  setMode: (m: Mode) => Promise<void>
  /** Builds on the phone, the wallet signs and sends, the app waits for confirmation. */
  signAndSend: (instructions: (payer: TransactionSigner) => Promise<Instruction[]>) => Promise<Signature>
}

const Ctx = createContext<WalletState | null>(null)

export function WalletProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [mode, setModeState] = useState<Mode>(storedMode())
  const [auth, setAuth] = useState<StoredAuthorization | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [seeker, setSeeker] = useState(storage.getBoolean('seeker') === true)

  useEffect(() => {
    let live = true
    ;(async () => {
      await SeekerConnect.configure({ identity: IDENTITY, chain: chainOf(mode) })
      const restored = await SeekerConnect.restore().catch(() => null)
      const session = await getSession()
      if (!live) return
      setAuth(restored)
      setSignedIn(Boolean(session))
      setReady(true)
    })().catch(() => setReady(true))
    return () => {
      live = false
    }
  }, [mode])

  const address = auth?.accounts[0] ? toAddress(auth.accounts[0].address) : null

  const connect = useCallback(async () => {
    await requireWallet()
    const a = await SeekerConnect.connect()
    setAuth(a)
    return toAddress(a.accounts[0].address)
  }, [])

  const signIn = useCallback(async () => {
    await requireWallet()
    const n = await worker<{ domain: string; nonce: string; issuedAt: string; expirationTime: string; statement: string }>('/v1/auth/nonce', {
      auth: false,
    })
    const r = await SeekerConnect.signIn({
      domain: n.domain,
      statement: n.statement,
      nonce: n.nonce,
      issuedAt: n.issuedAt,
      expirationTime: n.expirationTime,
      uri: IDENTITY.uri,
      version: '1',
      chainId: chainOf(mode),
    })
    const v = await worker<{ token: string; seeker: boolean }>('/v1/auth/verify', {
      auth: false,
      body: { address: r.address, signedMessage: b64(r.signedMessage), signature: b64(r.signature) },
    })
    await setSession(v.token)
    storage.set('seeker', v.seeker)
    setSeeker(v.seeker)
    setSignedIn(true)
    setAuth(await SeekerConnect.restore())
    return { seeker: v.seeker }
  }, [mode])

  const disconnect = useCallback(async () => {
    await SeekerConnect.disconnect()
    await setSession(null)
    setAuth(null)
    setSignedIn(false)
  }, [])

  const setMode = useCallback(async (m: Mode) => {
    storeMode(m)
    setReady(false)
    setModeState(m)
  }, [])

  const signAndSend = useCallback(
    async (build: (payer: TransactionSigner) => Promise<Instruction[]>) => {
      const from = address ?? (await connect())
      const cluster = clusterOf(mode)
      const payer = createNoopSigner(from)
      const r = rpc(cluster)
      const {
        context: { slot },
        value: blockhash,
      } = await r.getLatestBlockhash({ commitment: 'confirmed' }).send()
      const instructions = await build(payer)
      const full = pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayerSigner(payer, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
        (m) => appendTransactionMessageInstructions(instructions, m),
      )
      const bytes = new Uint8Array(getTransactionEncoder().encode(compileTransaction(full)))
      const [sigBytes] = await SeekerConnect.signAndSendTransactions([bytes], { minContextSlot: Number(slot), commitment: 'confirmed' })
      const signature = base58(sigBytes) as Signature
      const end = Date.now() + 60_000
      while (Date.now() < end) {
        const { value } = await r.getSignatureStatuses([signature]).send()
        const s = value[0]
        if (s?.err) throw new Error('The transaction was refused by the network.')
        if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') return signature
        await new Promise((res) => setTimeout(res, 800))
      }
      return signature
    },
    [address, connect, mode],
  )

  const value = useMemo<WalletState>(
    () => ({ ready, mode, cluster: clusterOf(mode), address, signedIn, seeker, connect, signIn, disconnect, setMode, signAndSend }),
    [ready, mode, address, signedIn, seeker, connect, signIn, disconnect, setMode, signAndSend],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWallet(): WalletState {
  const v = useContext(Ctx)
  if (!v) throw new Error('WalletProvider missing')
  return v
}
