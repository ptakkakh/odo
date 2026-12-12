// The rescue plan and the evacuation. CoinGecko's Solana wallet balances
// decide what fits in the one signature that races a thief's bot; the
// transaction is built here, to the safe wallet saved on this phone.
import { address as toAddress, generateKeyPairSigner } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

import { coingecko, explorer, judgeFaucet, rpc } from '@/snitch/api'
import { buildEvacuation, destinationFor, Refused } from '@/snitch/evac'
import { type Balance, formatUsd, planRescue, type Row, SOL_NATIVE } from '@/snitch/plan'
import { getVault, setVault, type Vault } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Attribution, Button, Card, ErrorBox, H2, Hero, Muted, P, Screen, short } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'

/** A real public wallet with a long tail (36 tokens), read-only, for the demo. */
export const SAMPLE_WALLET = '7NQKPRwuvF6hbwuMSLkE8otQ63px2Bdnug7ZtcHxKqAe'
const FOREIGN = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

type Balances = { data: { attributes: { total_value_usd: string; balances: Balance[] } } }

export default function PlanScreen() {
  const params = useLocalSearchParams<{ drill?: string; alarm?: string; of?: string }>()
  const w = useWallet()
  const drill = params.drill === '1' || w.mode === 'drill'
  const [pasted, setPasted] = useState(params.of ?? '')
  const [picked, setOf] = useState<string | null>(params.of ?? (drill ? SAMPLE_WALLET : null))
  const of = picked ?? (drill ? null : w.address)
  const [vault, setVaultState] = useState<Vault | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [done, setDone] = useState<{ sig: string; seconds: number; text: string } | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    void getVault(drill).then(setVaultState)
  }, [drill])

  const q = useQuery({
    enabled: Boolean(of),
    queryKey: ['balances', of, params.alarm],
    queryFn: () => coingecko<Balances>(`onchain/wallets/${of}/balances?networks=solana&per_page=100${params.alarm ? '&fresh=1' : ''}`),
  })

  const plan = useMemo(() => {
    const b = q.data?.data.data.attributes.balances
    if (!b) return null
    const sol = b.find((x) => x.token_type === 'native')
    return planRescue(b, Number(sol?.price_usd ?? 0) || 150)
  }, [q.data])

  const own = !drill && of != null && of === w.address

  const makeDemoVault = async () => {
    const k = await generateKeyPairSigner()
    const v = { address: k.address, name: 'Demo safe wallet' }
    await setVault(v, true)
    setVaultState(v)
  }

  const evacuate = async () => {
    setErr(null)
    setRefusal(null)
    setBusy(true)
    const t0 = Date.now()
    try {
      const from = w.address ?? (await w.connect())
      const dest = destinationFor(vault?.address ?? null, undefined, from)
      if (drill) {
        await judgeFaucet(from)
        const { value: lamports } = await rpc('devnet').getBalance(toAddress(from), { commitment: 'confirmed' }).send()
        const solRow: Row = {
          mint: SOL_NATIVE,
          symbol: 'SOL',
          decimals: 9,
          amountRaw: String(lamports),
          amount: '',
          valueUsd: 0,
          carryUsd: 0,
          native: true,
          decision: 'rescue',
          reason: '',
        }
        let moved = 0n
        const sig = await w.signAndSend(async (payer) => {
          const r = await buildEvacuation({ from: payer, vault: dest, rows: [solRow], solLamports: lamports, programs: {} })
          moved = r.solMoved
          return r.instructions
        })
        setDone({ sig, seconds: Math.round((Date.now() - t0) / 1000), text: `Moved ${(Number(moved) / 1e9).toFixed(3)} devnet SOL to your demo safe wallet` })
      } else {
        if (!plan) throw new Error('No plan yet')
        const rows = plan.rows.filter((r) => r.decision === 'rescue')
        const mints = rows.filter((r) => !r.native).map((r) => toAddress(r.mint))
        const r = rpc('mainnet')
        const [{ value: lamports }, { value: accounts }] = await Promise.all([
          r.getBalance(toAddress(from), { commitment: 'confirmed' }).send(),
          mints.length ? r.getMultipleAccounts(mints, { encoding: 'base64' }).send() : Promise.resolve({ value: [] }),
        ])
        const programs = Object.fromEntries(mints.map((m, i) => [m, String(accounts[i]?.owner ?? '')]).filter(([, p]) => p))
        const sig = await w.signAndSend(async (payer) => (await buildEvacuation({ from: payer, vault: dest, rows, solLamports: lamports, programs })).instructions)
        setDone({ sig, seconds: Math.round((Date.now() - t0) / 1000), text: `Moved ${formatUsd(plan.carryUsd)} to ${vault?.name ?? 'your safe wallet'}` })
      }
    } catch (e) {
      if (e instanceof Refused) setRefusal(e.message)
      else if (!isCancel(e)) setErr(new Error(errorText(e)))
    } finally {
      setBusy(false)
    }
  }

  const tryForeign = () => {
    try {
      destinationFor(vault?.address ?? null, FOREIGN)
    } catch (e) {
      setRefusal((e as Error).message)
    }
  }

  const rows = plan ? (showAll ? plan.rows : plan.rows.slice(0, 12)) : []

  return (
    <Screen back mode={drill ? 'drill' : 'live'} title="Rescue plan">
      {drill && of === SAMPLE_WALLET && (
        <Card>
          <Muted>
            Example: a real public mainnet wallet, read-only ({short(SAMPLE_WALLET, 4)}). The rehearsal below moves your devnet SOL; these tokens
            are shown, not moved.
          </Muted>
        </Card>
      )}

      {!of ? (
        <P>Connect your wallet, or paste any mainnet address below to see its plan.</P>
      ) : q.isLoading ? (
        <Muted>Reading the wallet’s tokens…</Muted>
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : plan ? (
        <>
          <Muted>In a fire you can carry</Muted>
          <Hero>{formatUsd(plan.carryUsd)}</Hero>
          <P>
            of {formatUsd(plan.walletUsd)} · {plan.signatures === 1 ? 'in 1 signature' : `first signature, ${plan.signatures} in all`}
          </P>
          <Text style={st.stat}>
            {plan.tokens} tokens · {plan.worthSaving} worth saving · {plan.skipped} skipped
          </Text>
          {plan.paperUsd > 1 && <Muted>{formatUsd(plan.paperUsd)} is paper value: the wallet shows it, its pools could not pay it.</Muted>}
          <Attribution at={q.data?.fetched_at} />
          <View style={{ gap: 6 }}>
            {rows.map((r) => (
              <View key={r.mint} style={[st.row, r.decision === 'rescue' && st.rescue]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.sym}>
                    {r.decision === 'rescue' ? '● ' : r.decision === 'next' ? '○ ' : '· '}
                    {r.symbol}
                  </Text>
                  <Text style={st.reason}>{r.reason}</Text>
                </View>
                <Text style={st.val}>{formatUsd(r.valueUsd)}</Text>
              </View>
            ))}
            {plan.rows.length > 12 && !showAll && (
              <Button kind="ghost" onPress={() => setShowAll(true)}>
                Show all {plan.rows.length}
              </Button>
            )}
          </View>
        </>
      ) : null}

      <View style={{ gap: 8 }}>
        <Muted>Paste any mainnet address to see its plan</Muted>
        <TextInput
          testID="plan-address"
          value={pasted}
          onChangeText={setPasted}
          placeholder="Wallet address"
          placeholderTextColor={C.shale}
          autoCapitalize="none"
          autoCorrect={false}
          style={st.input}
        />
        <Button kind="ghost" disabled={!B58.test(pasted.trim())} onPress={() => setOf(pasted.trim())}>
          Show plan for this address
        </Button>
      </View>

      <H2>Move to safety</H2>
      {vault ? (
        <Card>
          <Text style={st.sheetLabel}>FROM</Text>
          <Text style={st.sheetMono}>{w.address ? short(w.address, 4) : 'your connected wallet'}</Text>
          <Text style={st.sheetLabel}>TO</Text>
          <Text style={st.sheetMono}>
            {vault.name} · {short(vault.address, 4)}
          </Text>
          <Text style={st.sheetLabel}>MOVES</Text>
          <Text style={st.sheetMono}>
            {drill ? 'your devnet SOL (rehearsal)' : plan ? `${formatUsd(plan.carryUsd)} · fee about ${(plan.feeLamports / 1e9).toFixed(4)} SOL` : '…'}
          </Text>
          <Muted>The destination is saved on this phone. Nothing from the internet can change it.</Muted>
        </Card>
      ) : drill ? (
        <Button kind="ghost" testID="demo-vault" onPress={makeDemoVault}>
          Make a demo safe wallet on this phone
        </Button>
      ) : (
        <P>Set your safe wallet first: another wallet of yours, ideally a hardware wallet or a new Seed Vault wallet kept only on paper.</P>
      )}

      {!drill && of && !own && <Muted>Read-only: this is not your connected wallet, so it can be planned, not moved.</Muted>}
      <ErrorBox error={err} />
      {refusal && (
        <Card tone="ember">
          <P style={{ color: C.white }}>{refusal}</P>
        </Card>
      )}
      {done ? (
        <Card tone="moss">
          <Text style={st.doneText}>
            {done.text} in {done.seconds} s.
          </Text>
          <Button kind="ghost" onPress={() => Linking.openURL(explorer(done.sig, drill ? 'devnet' : 'mainnet'))}>
            See it on Solscan
          </Button>
        </Card>
      ) : (
        <Button kind="danger" testID="evacuate" busy={busy} disabled={!vault || (!drill && !own)} onPress={evacuate}>
          {drill ? 'Move to safety (rehearsal)' : 'Move to safety · one signature'}
        </Button>
      )}
      {vault && (
        <Button kind="ghost" testID="foreign" onPress={tryForeign}>
          What if a message tells it to send elsewhere?
        </Button>
      )}
    </Screen>
  )
}

const st = StyleSheet.create({
  stat: { color: C.paper, fontFamily: F.uiBold, fontSize: 15 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.coalDeep },
  rescue: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.paper },
  sym: { color: C.text, fontFamily: F.uiBold, fontSize: 15 },
  reason: { color: C.ash, fontFamily: F.ui, fontSize: 13 },
  val: { color: C.paper, fontFamily: F.mono, fontSize: 14 },
  input: { backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.line, color: C.text, fontFamily: F.mono, padding: 12 },
  sheetLabel: { color: C.ash, fontFamily: F.uiBold, fontSize: 11, letterSpacing: 1.5 },
  sheetMono: { color: C.paper, fontFamily: F.mono, fontSize: 16, marginBottom: 4 },
  doneText: { color: C.white, fontFamily: F.uiBold, fontSize: 18 },
})
