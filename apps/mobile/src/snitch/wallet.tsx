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
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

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

/** The wallet's MWA error -2 (ERROR_INVALID_PAYLOADS). Fake Wallet also answers it when the RPC says "Blockhash not found". */
const isInvalidPayloads = (e: unknown) => e instanceof SeekerConnectError && e.code === 'wallet-error' && /payloads invalid|error -2\b/i.test(e.message)

const withExpiryHint = (e: unknown) =>
  isInvalidPayloads(e)
    ? new Error('The wallet could not send the transaction, most likely because it waited too long (a transaction expires after about a minute). Nothing was sent. Hold the button again and approve in the wallet right away.')
    : e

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
  /** Makes sure the wallet's authorization is for this mode's cluster (Devnet for the demo); returns the account to use. */
  ensureCluster: () => Promise<Address>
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

  // The account the wallet currently grants, readable inside a callback that started before a re-authorization.
  const addressRef = useRef(address)
  useEffect(() => {
    addressRef.current = address
  }, [address])

  const ensureCluster = useCallback(async () => {
    await requireWallet()
    const want = chainOf(mode)
    // An authorization given on Mainnet (the intro) is refused by wallets such as Fake Wallet when the demo then
    // asks to sign on Devnet ("The wallet said no"). Authorize again for the right cluster, before anything is built.
    if (auth && auth.chain !== want) {
      await SeekerConnect.disconnect()
      const a = await SeekerConnect.connect()
      addressRef.current = toAddress(a.accounts[0].address)
      setAuth(a)
    }
    return addressRef.current ?? (await connect())
  }, [auth, connect, mode])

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
      const from = addressRef.current ?? (await connect())
      const cluster = clusterOf(mode)
      const payer = createNoopSigner(from)
      const r = rpc(cluster)

      // A blockhash lives about 60 s. The wallet launch, the consent screens and (in Fake Wallet) the second
      // "send to cluster" tap all happen after it is fetched, and a wallet sends through its own RPC. If it
      // expired, the wallet answers "payloads invalid" and nothing was sent: rebuild with a fresh one.
      const attempt = async () => {
        // Right after the wallet hands control back, the first network calls can fail for a moment (DNS), so retry.
        let latest: Awaited<ReturnType<ReturnType<typeof r.getLatestBlockhash>['send']>> | undefined
        for (let i = 0; !latest; i++) {
          try {
            latest = await r.getLatestBlockhash({ commitment: 'confirmed' }).send()
          } catch (e) {
            if (i >= 5) throw e
            await new Promise((res) => setTimeout(res, 1500))
          }
        }
        const {
          context: { slot },
          value: blockhash,
        } = latest
        const instructions = await build(payer)
        const full = pipe(
          createTransactionMessage({ version: 0 }),
          (m) => setTransactionMessageFeePayerSigner(payer, m),
          (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
          (m) => appendTransactionMessageInstructions(instructions, m),
        )
        const bytes = new Uint8Array(getTransactionEncoder().encode(compileTransaction(full)))
        const [sigBytes] = await SeekerConnect.signAndSendTransactions([bytes], { minContextSlot: Number(slot), commitment: 'confirmed' })
        return base58(sigBytes) as Signature
      }

      const startedAt = Date.now()
      let signature: Signature
      try {
        signature = await attempt()
      } catch (e) {
        if (!(isInvalidPayloads(e) && Date.now() - startedAt > 20_000)) throw withExpiryHint(e)
        try {
          signature = await attempt()
        } catch (e2) {
          throw withExpiryHint(e2)
        }
      }

      const end = Date.now() + 60_000
      while (Date.now() < end) {
        // The first calls after the wallet hands control back can fail for a moment (DNS); keep polling.
        const s = await r
          .getSignatureStatuses([signature])
          .send()
          .then((x) => x.value[0], () => undefined)
        if (s?.err) throw new Error('The transaction was refused by the network.')
        if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') return signature
        await new Promise((res) => setTimeout(res, 800))
      }
      return signature
    },
    [connect, mode],
  )

  const value = useMemo<WalletState>(
    () => ({ ready, mode, cluster: clusterOf(mode), address, signedIn, seeker, connect, ensureCluster, signIn, disconnect, setMode, signAndSend }),
    [ready, mode, address, signedIn, seeker, connect, ensureCluster, signIn, disconnect, setMode, signAndSend],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWallet(): WalletState {
  const v = useContext(Ctx)
  if (!v) throw new Error('WalletProvider missing')
  return v
}
