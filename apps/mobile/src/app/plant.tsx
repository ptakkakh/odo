// Planting a canary: the phone makes an ordinary 12-word phrase, shows it
// once with screenshots blocked, and sends only its address. The phrase is
// never stored, never sent, and looks like any real backup.
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import * as ScreenCapture from 'expo-screen-capture'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { registerCanary } from '@/snitch/api'
import { newCanary } from '@/snitch/seed'
import { SPOTS, type SpotId, spot as spotOf } from '@/snitch/spots'
import { hideouts } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, ErrorBox, H1, H2, Muted, P, Screen } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'

type Step = 'signin' | 'where' | 'words' | 'done'

export default function Plant() {
  const w = useWallet()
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
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  if (w.mode === 'drill') {
    return (
      <Screen back mode="drill">
        <H1>You are in drill mode.</H1>
        <P>Real canaries live on mainnet. Switch back to live mode, or run the judge demo, which plants a devnet canary for you.</P>
        <Button onPress={() => void w.setMode('live')}>Switch to live</Button>
        <Button kind="ghost" onPress={() => router.replace('/judge')}>
          Judge demo
        </Button>
      </Screen>
    )
  }

  if (step === 'signin') {
    return (
      <Screen back mode={w.mode}>
        <H1>Sign in first</H1>
        <P>Your wallet signs a message, not a transaction. It proves the canary is yours, so its alarm reaches only your phone.</P>
        <ErrorBox error={err} />
        <Button testID="signin" busy={busy} onPress={signIn}>
          Sign in with your wallet
        </Button>
      </Screen>
    )
  }

  if (step === 'where') {
    const s = spotOf(where)!
    return (
      <Screen back mode={w.mode}>
        <H1>Where will this fake backup live?</H1>
        <View style={{ gap: 8 }}>
          {SPOTS.map((x) => (
            <Pressable key={x.id} onPress={() => setWhere(x.id)} style={[st.option, where === x.id && st.optionOn]}>
              <Text style={[st.optionText, where === x.id && { color: C.coal }]}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
        <Muted>{s.risk}</Muted>
        <Card>
          <P>Put it instead of your real phrase, never next to it. Your real phrase belongs on paper, offline.</P>
        </Card>
        <Button
          testID="make-words"
          onPress={() => {
            setCanary(newCanary())
            setStep('words')
          }}
        >
          Make the fake backup
        </Button>
      </Screen>
    )
  }

  if (step === 'words' && canary) {
    const s = spotOf(where)!
    return (
      <Screen back mode={w.mode}>
        <H2>Shown once. Screenshots are blocked.</H2>
        <View style={st.grid}>
          {canary.words.map((word, i) => (
            <View key={i} style={st.word}>
              <Text style={st.wordNo}>{i + 1}</Text>
              <Text style={st.wordText}>{word}</Text>
            </View>
          ))}
        </View>
        <Card>
          <P>Write these 12 words in: {s.label}. Make it look like your real backup did. Do not write “fake” next to them.</P>
          <Muted>Snitchword keeps only the wallet address. If you lose these words, nothing is lost: plant a new one.</Muted>
        </Card>
        {s.id !== 'paper' && s.id !== 'gallery' && (
          <Button
            kind="ghost"
            onPress={() => {
              void Clipboard.setStringAsync(canary.words.join(' '))
            }}
          >
            Copy the words
          </Button>
        )}
        <ErrorBox error={err} />
        <Button testID="planted" busy={busy} onPress={plant}>
          I have put it there
        </Button>
      </Screen>
    )
  }

  return (
    <Screen mode={w.mode}>
      <H1>Canary No. {result?.no} is in place.</H1>
      {result?.funding === 'queued' && (
        <P>Snitchword sends it about $2 in SKR in the next few minutes, from its own wallet, so nothing on-chain links it to you.</P>
      )}
      {result?.funding === 'needs_seeker' && (
        <P>
          Free canaries are for Seeker owners (one per Seeker Genesis Token). This canary is watched now; send it a small amount yourself from
          an exchange or another app, never from your own wallet, so it cannot be linked to you.
        </P>
      )}
      {result?.funding === 'relayer_offline' && <P>Funding is paused right now; it is watched and will be funded later.</P>}
      <Muted>From now on, any transaction signed with those 12 words raises the alarm on this phone.</Muted>
      <Button onPress={() => router.replace('/')}>Done</Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  option: { minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 14, justifyContent: 'center' },
  optionOn: { backgroundColor: C.paper, borderColor: C.paper },
  optionText: { color: C.text, fontFamily: F.uiBold, fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  word: { width: '31%', flexDirection: 'row', gap: 6, backgroundColor: C.white, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 8 },
  wordNo: { color: C.shale, fontFamily: F.mono, fontSize: 13 },
  wordText: { color: C.coal, fontFamily: F.mono, fontSize: 15 },
})
