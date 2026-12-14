import { HoldButton } from '@/snitch/HoldButton'
import { SpotIcon } from '@/snitch/SpotIcon'
import { Companion } from '@/snitch/Companion'
// Planting a canary: the phone makes an ordinary 12-word phrase, shows it
// once with screenshots blocked, and sends only its address. The phrase is
// never stored, never sent, and looks like any real backup.
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import * as ScreenCapture from 'expo-screen-capture'
import { useEffect, useState } from 'react'
import { Pressable, useWindowDimensions, StyleSheet, View } from 'react-native'
import { Text } from '@/snitch/Typography'

import { registerCanary } from '@/snitch/api'
import { newCanary } from '@/snitch/seed'
import { SPOTS, type SpotId, spot as spotOf } from '@/snitch/spots'
import { hideouts } from '@/snitch/storage'
import { feedback, feel } from '@/snitch/feedback'
import { C, F } from '@/snitch/theme'
import { Button, Notice, ErrorBox, H1, P, Screen } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'

type Step = 'signin' | 'where' | 'words' | 'done'

export default function Plant() {
  const w = useWallet()
  const { width, fontScale } = useWindowDimensions()
  const [copied, setCopied] = useState(false)
  const first = hideouts().find((h) => h.spot !== 'paper')?.spot ?? 'notes'
  const [step, setStep] = useState<Step>(w.signedIn ? 'where' : 'signin')
  const [where, setWhere] = useState<SpotId>(first)
  const [canary, setCanary] = useState<{ words: string[]; address: string } | null>(null)
  const [result, setResult] = useState<{ no: string; funding: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)

  // Screenshots and screen recording are blocked while the words are on screen.
  useEffect(() => {
    if (step !== 'words') return
    void ScreenCapture.preventScreenCaptureAsync('words')
    return () => {
      void ScreenCapture.allowScreenCaptureAsync('words')
    }
  }, [step])

  // Leaving the screen forgets the words.
  useEffect(() => () => setCanary(null), [])

  const signIn = async () => {
    setErr(null)
    setBusy(true)
    try {
      await w.signIn()
      setStep('where')
    } catch (e) {
      if (!isCancel(e)) setErr(new Error(errorText(e)))
    } finally {
      setBusy(false)
    }
  }

  const plant = async () => {
    if (!canary) return
    setErr(null)
    setBusy(true)
    try {
      const r = await registerCanary(canary.address, where)
      setCanary(null)
      setResult({ no: r.canary.no, funding: r.funding })
      setStep('done')
      feedback('chime')
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  if (w.mode === 'drill') {
    return (
      <Screen back>
        <H1>You’re in demo mode.</H1>
        <P>
          Real canaries live on mainnet. Switch back to live mode, or run the alert demo, which plants a devnet canary
          for you.
        </P>
        <Button onPress={() => void w.setMode('live')}>Switch to live</Button>
        <Button kind="ghost" onPress={() => router.replace('/judge')}>
          Try the demo
        </Button>
      </Screen>
    )
  }

  if (step === 'signin') {
    return (
      <Screen back title="New decoy">
        <View style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingVertical: 24 }}>
          <Companion lock height={210} />
          <H1>Verify your wallet</H1>
          <P style={{ color: C.ash, textAlign: 'center', maxWidth: 340 }}>
            Sign a message to confirm you own this wallet. This won’t authorize a transaction.
          </P>
        </View>
        <ErrorBox error={err} />
        <Button testID="signin" busy={busy} onPress={signIn}>
          Sign message in wallet
        </Button>
      </Screen>
    )
  }

  if (step === 'where') {
    const s = spotOf(where)!
    return (
      <Screen back title="New decoy">
        <H1>Choose a location</H1>
        <View accessibilityRole="radiogroup" accessibilityLabel="Decoy location">
          {SPOTS.map((x) => (
            <Pressable
              key={x.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: where === x.id }}
              onPress={() => {
                feel()
                setWhere(x.id)
              }}
              style={[st.option, where === x.id && st.optionOn]}
            >
              <SpotIcon id={x.id} />
              <Text style={st.optionText}>{x.label}</Text>
              <View style={[st.radio, where === x.id && { backgroundColor: C.paper, borderColor: C.paper }]}>
                {where === x.id && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.text }} />}
              </View>
            </Pressable>
          ))}
        </View>
        <View style={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <Notice title="Keep your real phrase offline">{s.risk} Store only the decoy here.</Notice>
        </View>
        <Button
          testID="make-words"
          onPress={() => {
            setCanary(newCanary())
            setStep('words')
          }}
        >
          Create decoy backup →
        </Button>
      </Screen>
    )
  }

  if (step === 'words' && canary) {
    const s = spotOf(where)!
    return (
      <Screen back title="New decoy">
        <View style={{ gap: 8 }}>
          <H1>Your decoy backup</H1>
          <P style={st.center}>Save all 12 words in order. You’ll only see them once.</P>
        </View>
        <View style={st.grid}>
          {canary.words.map((word, i) => (
            <View
              key={i}
              style={[
                st.word,
                {
                  flexBasis: (width - 48) / fontScale >= 360 ? '32%' : (width - 48) / fontScale >= 240 ? '49%' : '100%',
                },
              ]}
            >
              <Text style={st.wordNo}>{i + 1}</Text>
              <Text style={st.wordText}>{word}</Text>
            </View>
          ))}
        </View>
        {s.id !== 'paper' && s.id !== 'gallery' && (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={st.copy}
            onPress={async () => {
              try {
                setErr(null)
                const ok = await Clipboard.setStringAsync(canary.words.join(' '))
                if (!ok) throw new Error()
                feel()
                setCopied(true)
              } catch {
                setCopied(false)
                setErr(new Error('Could not copy. Save the words manually.'))
              }
            }}
          >
            <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.uiBold, fontSize: 16, color: C.text }}>
              {copied ? 'Copied ✓' : 'Copy 12 words'}
            </Text>
          </Pressable>
        )}
        <View style={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <Notice title={'Save to · ' + s.label}>
            Keep this decoy separate from your real phrase. Odo saves only the address. Screenshots are blocked.
          </Notice>
        </View>
        <ErrorBox error={err} />
        <HoldButton testID="planted" disabled={busy} onConfirm={plant} label="confirm backup saved" />
      </Screen>
    )
  }

  return (
    <Screen>
      <View style={{ flexGrow: 1, justifyContent: 'center', gap: 12 }}>
        <Companion height={190} />
        <H1>Decoy #{result?.no} is in place.</H1>
        <P style={st.center}>
          Odo will alert you if someone signs a transaction with this decoy. Keep the app open for alerts.
        </P>
      </View>
      {result?.funding === 'queued' && (
        <Notice title="Funding pending">Odo will send about $2 in SKR to this decoy.</Notice>
      )}
      {result?.funding === 'needs_seeker' && (
        <Notice title="Monitoring without funding">
          Free funding is limited to one decoy per Seeker Genesis Token. Sending funds from your own wallet would link
          it to the decoy.
        </Notice>
      )}
      {result?.funding === 'relayer_offline' && (
        <Notice title="Funding paused">Monitoring is active. Funding will resume later.</Notice>
      )}
      <Button onPress={() => router.replace('/')}>Done</Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  option: {
    minHeight: 52,
    gap: 12,
    borderRadius: 14,

    borderColor: C.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    justifyContent: 'space-between',
  },
  optionOn: { backgroundColor: C.coalDeep },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#ADAEA4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { color: C.text, fontFamily: F.uiBold, fontSize: 16, flex: 1 },
  center: { textAlign: 'center', color: C.ash },
  copy: {
    alignSelf: 'center',
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    backgroundColor: C.coalDeep,
    borderRadius: 24,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 7,
  },
  wordNo: { color: C.shale, fontFamily: F.ui, fontSize: 13 },
  wordText: { flexShrink: 1, color: C.coal, fontFamily: F.uiBold, fontSize: 15 },
})
