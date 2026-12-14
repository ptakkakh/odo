import { Companion } from '@/snitch/Companion'
// The judge path, 90 seconds on a clean emulator with Fake Wallet: connect,
// a DEMO canary on devnet, a real devnet theft signed with its key, the alarm
// from the ordinary check, a CoinGecko plan, a rehearsal evacuation.
// Same code path as a real canary; only the key holder differs (Odo).
import { useQueryClient } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router, useIsFocused } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from '@/snitch/Typography'

import { type Canary, explorer, judgeStart, judgeTheft, listCanaries } from '@/snitch/api'
import { setOnboarded } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, ErrorBox, H1, Muted, P, Screen, short } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'
import { useCanaries } from '@/snitch/watch'
import { WalletConnectButton } from '@/snitch/WalletConnectButton'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Line = { at: number; text: string; detail?: string; sig?: string }

export default function Judge() {
  const w = useWallet()
  const qc = useQueryClient()
  useCanaries()
  const [showDetails, setShowDetails] = useState(false)
  const [lines, setLines] = useState<Line[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const t0 = useRef(0)

  const focused = useIsFocused()
  useEffect(() => {
    if (!focused) return
    setOnboarded()
    if (w.mode !== 'drill') void w.setMode('drill')
  }, [w, focused])

  const log = (text: string, detail?: string, sig?: string) =>
    setLines((l) => [...l, { at: Date.now() - t0.current, text, detail, sig }])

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
    setShowDetails(false)
    setLines([])
    setBusy(true)
    t0.current = Date.now()
    try {
      log('Create a test decoy')
      const { canary } = await judgeStart()
      log('Fund the decoy', `Decoy #${canary.no} · 0.02 Devnet SOL`, canary.fundSig)
      let c: Canary | undefined
      for (let i = 0; i < 30; i++) {
        c = (await listCanaries()).canaries.find((x) => x.address === canary.address)
        if (c?.state === 'in_place') break
        await wait(1500)
      }
      log('Simulate decoy use')
      await wait(3000)
      const t = await judgeTheft(canary.address)
      log('Wait for the alert', `Test transaction sent to ${short(t.taker)}`, t.signature)
      await qc.invalidateQueries({ queryKey: ['canaries'] })
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  const stage = !w.address ? 0 : lines.length && !err ? 2 : 1
  return (
    <Screen back title="Try an alert">
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{ flex: 1, height: 5, borderRadius: 5, backgroundColor: i <= stage ? C.paper : C.line }}
          />
        ))}
      </View>
      <Animated.View
        key={stage}
        entering={FadeInUp.duration(300).reduceMotion(ReduceMotion.System)}
        style={{ flexGrow: 1, justifyContent: 'center', gap: 12 }}
      >
        <Companion lock={stage === 1} height={stage === 2 ? 110 : 260} />
        <H1 style={{ textAlign: 'center' }}>
          {['See Odo in action.', 'Ready for a test?', 'Rehearsal in progress'][stage]}
        </H1>
        <P style={{ textAlign: 'center', color: C.ash }}>
          {
            [
              'Connect a wallet to try a 90-second rescue drill. You won’t need your seed phrase.',
              'We’ll create a test decoy and use it to sign a Devnet transaction. The alert will open automatically.',
              'When the alert opens, choose “Move to safety” to rehearse a rescue on Devnet.',
            ][stage]
          }
        </P>
        {w.address && <Muted style={{ textAlign: 'center' }}>Connected · {short(w.address, 6)}</Muted>}
      </Animated.View>
      {lines.length > 0 && (
        <View style={st.timeline}>
          {lines.map((line, index) => {
            const current = index === lines.length - 1
            return (
              <View key={line.text} style={st.step}>
                <Text accessible={false} style={[st.marker, current && { color: err ? C.ember : C.ochre }]}>
                  {current ? '●' : '✓'}
                </Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    style={[st.log, current && { fontFamily: F.uiBold }]}
                    accessibilityLiveRegion={current ? 'polite' : 'none'}
                  >
                    {line.text}
                  </Text>
                  {showDetails && (
                    <Muted>
                      {(line.at / 1000).toFixed(1)} s{line.detail ? ' · ' + line.detail : ''}
                    </Muted>
                  )}
                  {showDetails && line.sig && (
                    <Text
                      accessibilityRole="link"
                      style={st.link}
                      onPress={() => Linking.openURL(explorer(line.sig!, 'devnet'))}
                    >
                      View transaction ↗
                    </Text>
                  )}
                </View>
              </View>
            )
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showDetails }}
            onPress={() => setShowDetails(!showDetails)}
            style={st.details}
          >
            <Text style={st.link}>{showDetails ? 'Hide transaction details' : 'Show transaction details'}</Text>
          </Pressable>
        </View>
      )}
      <ErrorBox error={err} />

      {stage === 0 ? (
        <WalletConnectButton testID="judge-connect" onPress={() => void connect()} />
      ) : stage === 1 ? (
        <Button testID="judge-run" busy={busy} onPress={run}>
          Start the demo →
        </Button>
      ) : null}
      {w.address && !busy && (
        <Text accessibilityRole="button" style={st.secondary} onPress={() => router.push('/plan?drill=1')}>
          Preview the rescue plan
        </Text>
      )}
      <Button
        disabled={busy}
        kind="ghost"
        onPress={async () => {
          await w.setMode('live')
          router.replace('/')
        }}
      >
        Exit demo · Return to live
      </Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  secondary: { color: C.text, textAlign: 'center', paddingVertical: 12, fontFamily: F.uiBold, fontSize: 16 },
  log: { color: C.text, fontFamily: F.ui, fontSize: 14, lineHeight: 20 },
  timeline: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  step: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  marker: { color: C.moss, width: 20, textAlign: 'center', fontFamily: F.uiBold },
  details: { minHeight: 44, justifyContent: 'center', paddingLeft: 32 },
  link: { color: C.text, fontFamily: F.ui, fontSize: 13, textDecorationLine: 'underline' },
})
