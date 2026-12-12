// The judge path, 90 seconds on a clean emulator with Fake Wallet: connect,
// a DEMO canary on devnet, a real devnet theft signed with its key, the alarm
// from the ordinary check, a CoinGecko plan, a rehearsal evacuation.
// Same code path as a real canary; only the key holder differs (Snitchword).
import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { useQueryClient } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { type Canary, explorer, judgeStart, judgeTheft, listCanaries } from '@/snitch/api'
import { setOnboarded } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, ErrorBox, H1, Muted, Odo, P, Screen, short } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'
import { useCanaries } from '@/snitch/watch'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Line = { at: number; text: string; sig?: string }

export default function Judge() {
  const w = useWallet()
  const qc = useQueryClient()
  useCanaries()
  const [lines, setLines] = useState<Line[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const t0 = useRef(0)

  useEffect(() => {
    setOnboarded()
    if (w.mode !== 'drill') void w.setMode('drill')
  }, [w])

  const log = (text: string, sig?: string) => setLines((l) => [...l, { at: Date.now() - t0.current, text, sig }])

  const connect = async () => {
    setErr(null)
    try {
      await w.connect()
    } catch (e) {
      if (!isCancel(e)) setErr(new Error(errorText(e)))
    }
  }

  const run = async () => {
    setErr(null)
    setLines([])
    setBusy(true)
    t0.current = Date.now()
    try {
      log('Making a DEMO canary on devnet. Its key is held by Snitchword, so it can be stolen on cue.')
      const { canary } = await judgeStart()
      log(`Canary No. ${canary.no} funded with 0.02 devnet SOL`, canary.fundSig)
      let c: Canary | undefined
      for (let i = 0; i < 30; i++) {
        c = (await listCanaries()).canaries.find((x) => x.address === canary.address)
        if (c?.state === 'in_place') break
        await wait(1500)
      }
      log('Odo is on the perch. Stealing it in 3 s…')
      await wait(3000)
      const t = await judgeTheft(canary.address)
      log(`Theft signed with the canary's own key, to ${short(t.taker)}`, t.signature)
      log('Watching the chain every 3 s…')
      await qc.invalidateQueries({ queryKey: ['canaries'] })
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen back mode="drill" title="Judge demo">
      <View style={{ alignItems: 'center' }}>
        <Odo state="drill" size={96} />
      </View>
      <H1>Judges, start here</H1>
      <P>Three taps, about 90 seconds, all on devnet. Nothing here shows a seed phrase.</P>

      <Card>
        <Text style={st.n}>1</Text>
        <P>Connect a wallet (Fake Wallet on an emulator works).</P>
        {w.address ? (
          <Text style={st.ok}>Connected: {short(w.address, 6)}</Text>
        ) : (
          <SeekerConnectButton testID="judge-connect" theme="dark" style={{ height: 56 }} onPress={() => void connect()} />
        )}
      </Card>

      <Card>
        <Text style={st.n}>2</Text>
        <P>A DEMO canary is planted, then stolen with a real devnet transaction. The alarm opens by itself.</P>
        <Button testID="judge-run" busy={busy} onPress={run}>
          Run judge demo
        </Button>
      </Card>

      {lines.length > 0 && (
        <Card>
          {lines.map((l, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Text style={st.log}>
                <Text style={st.t}>{(l.at / 1000).toFixed(1)} s </Text>
                {l.text}
              </Text>
              {l.sig && (
                <Text style={st.link} onPress={() => Linking.openURL(explorer(l.sig!, 'devnet'))}>
                  tx {short(l.sig, 6)} ↗
                </Text>
              )}
            </View>
          ))}
        </Card>
      )}
      <ErrorBox error={err} />

      <Card>
        <Text style={st.n}>3</Text>
        <P>On the alarm, tap “Move to safety (rehearsal)”: a live CoinGecko plan for a real 36-token wallet, then your wallet signs a devnet move.</P>
        <Button kind="ghost" onPress={() => router.push('/plan?drill=1')}>
          Open the rescue plan directly
        </Button>
      </Card>
      <Muted>Also try: Check an address, from the home screen. Back to live mode: home → this badge, or Settings.</Muted>
      <Button
        kind="ghost"
        onPress={async () => {
          await w.setMode('live')
          router.replace('/')
        }}
      >
        Leave the drill (switch to live)
      </Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  n: { color: C.paper, fontFamily: F.hero, fontSize: 34, lineHeight: 36 },
  ok: { color: '#9CCB9F', fontFamily: F.uiBold, fontSize: 15 },
  log: { color: C.text, fontFamily: F.ui, fontSize: 14, lineHeight: 20 },
  t: { color: C.canary, fontFamily: F.mono },
  link: { color: C.paper, fontFamily: F.mono, fontSize: 13, textDecorationLine: 'underline' },
})
