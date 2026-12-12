// Home: Odo's state is the canaries' on-chain state. The best day with
// Snitchword is one where nothing happens.
import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import type { Canary } from '@/snitch/api'
import { spotLabel } from '@/snitch/spots'
import { onboarded } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, ErrorBox, H2, ModeBadge, Muted, Odo, P, Screen, short } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'
import { hhmm, useCanaries } from '@/snitch/watch'

function ago(iso: string | undefined) {
  if (!iso) return ''
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`
}

function daysSince(ms: number) {
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000))
}

function stateLine(c: Canary): { text: string; color: string } {
  switch (c.state) {
    case 'used':
      return { text: `USED AT ${hhmm(c)}`, color: '#F2A493' }
    case 'visited':
      return { text: 'SOMEONE SENT SOMETHING · NOTHING MOVED', color: C.canary }
    case 'in_place':
      return { text: 'IN PLACE', color: '#9CCB9F' }
    default:
      return { text: 'WAITING FOR ITS $2', color: C.ash }
  }
}

export default function Home() {
  const w = useWallet()
  const q = useCanaries()
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  if (!onboarded()) return <Redirect href="/welcome" />

  const canaries = q.data?.canaries ?? []
  const live = canaries.filter((c) => !c.demo)
  const used = canaries.find((c) => c.state === 'used' && !c.demo)
  const since = live.map((c) => Date.parse(c.fundedAt ?? c.createdAt)).sort()[0]
  const days = since ? daysSince(since) : 0
  const odo = used ? 'flown' : live.some((c) => c.state === 'visited') ? 'alert' : live.length ? 'perch' : 'doze'

  const run = async (f: () => Promise<unknown>) => {
    setErr(null)
    setBusy(true)
    try {
      await f()
    } catch (e) {
      if (!isCancel(e)) setErr(new Error(errorText(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <View style={st.head}>
        <Text style={st.word}>SNITCHWORD</Text>
        <ModeBadge mode={w.mode} />
      </View>

      <View style={st.odoRow}>
        <Odo state={odo} size={110} />
        <View style={{ flex: 1, gap: 4 }}>
          {live.length > 0 ? (
            <>
              <Text style={st.big}>{days}</Text>
              <Muted>{days === 1 ? 'day' : 'days'} Odo has been on watch. No visitors.</Muted>
            </>
          ) : (
            <P>No canary planted yet. Odo is waiting for a perch.</P>
          )}
        </View>
      </View>

      {!w.address ? (
        <Card>
          <H2>Connect your wallet</H2>
          <Muted>Snitchword reads your wallet to plan a rescue. It never asks for your phrase.</Muted>
          <SeekerConnectButton testID="connect" theme="dark" style={{ height: 56 }} onPress={() => void run(w.connect)} />
        </Card>
      ) : (
        <Card>
          <Muted>Connected wallet</Muted>
          <Text style={st.mono}>{short(w.address, 6)}</Text>
          {w.seeker && <Muted>Seeker Genesis Token found: your first canary is free.</Muted>}
        </Card>
      )}
      <ErrorBox error={err} />

      {canaries.length > 0 && (
        <View style={{ gap: 10 }}>
          <H2>Your canaries</H2>
          {canaries.map((c) => {
            const s = stateLine(c)
            return (
              <Pressable
                key={c.address}
                testID={`canary-${c.no}`}
                onPress={() => router.push(c.state === 'used' ? `/alarm/${c.address}` : `/canary/${c.address}`)}
                style={[st.canary, c.state === 'used' && { borderColor: C.ember }]}
              >
                <Odo state={c.state === 'used' ? 'flown' : c.state === 'visited' ? 'alert' : c.demo ? 'drill' : 'perch'} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={st.canaryTitle}>
                    {c.demo ? 'DEMO · ' : ''}No. {c.no} · {spotLabel(c.spot)}
                  </Text>
                  <Text style={[st.canaryState, { color: s.color }]}>{s.text}</Text>
                  <Muted>checked {ago(q.data?.checkedAt)}</Muted>
                </View>
              </Pressable>
            )
          })}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <Button testID="plant" busy={busy} onPress={() => router.push('/plant')}>
          Put a fake backup somewhere
        </Button>
        <Button kind="ghost" testID="plan" onPress={() => router.push('/plan')}>
          My rescue plan
        </Button>
        <Button kind="ghost" testID="check" onPress={() => router.push('/check')}>
          Check an address before paying
        </Button>
        <Button kind="ghost" testID="vault" onPress={() => router.push('/vault')}>
          My safe wallet
        </Button>
        <Button kind="ghost" testID="judge" onPress={() => router.push('/judge')}>
          Run a drill (judge demo)
        </Button>
        <Button kind="ghost" onPress={() => router.push('/about')}>
          How it works · what it can’t do
        </Button>
      </View>
    </Screen>
  )
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  word: { color: C.paper, fontFamily: F.hero, fontSize: 30, letterSpacing: 2 },
  odoRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  big: { color: C.paper, fontFamily: F.hero, fontSize: 56, lineHeight: 58 },
  mono: { color: C.paper, fontFamily: F.mono, fontSize: 16 },
  canary: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    padding: 12,
  },
  canaryTitle: { color: C.text, fontFamily: F.uiBold, fontSize: 16 },
  canaryState: { fontFamily: F.uiBold, fontSize: 13, letterSpacing: 0.5, marginTop: 2 },
})
