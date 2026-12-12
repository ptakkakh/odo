// The alarm says what is compromised and what to do for that hiding spot.
// "Move to safety" appears only where a real phrase once was (or the owner
// does not know), because a canary that replaced nothing protects nothing
// by moving money: it tells you which account leaked.
import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

import { explorer } from '@/snitch/api'
import { spot, spotLabel } from '@/snitch/spots'
import { realWasThere } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, H2, Muted, Odo, P, Screen, short } from '@/snitch/ui'
import { hhmm, useCanaries } from '@/snitch/watch'

export default function Alarm() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const q = useCanaries()
  const c = q.data?.canaries.find((x) => x.address === address)
  if (!c || !c.used) {
    return (
      <Screen back>
        <Muted>Loading the alarm…</Muted>
      </Screen>
    )
  }
  const u = c.used
  const s = spot(c.spot)
  const delay = u.blockTime ? Math.max(0, Math.round(Date.parse(u.detectedAt) / 1000 - u.blockTime)) : null
  const canMove = c.demo || realWasThere(c.spot)

  return (
    <Screen back mode={c.demo ? 'drill' : 'live'}>
      <View style={st.bar}>
        <Text style={st.barText}>USED AT</Text>
        <Text style={st.time}>{hhmm(c)}</Text>
      </View>
      <H2>
        {c.demo ? 'Drill: ' : ''}Canary No. {c.no} ({spotLabel(c.spot)}) was used.
      </H2>
      {delay != null && (
        <Muted>
          Block time {new Date(u.blockTime! * 1000).toTimeString().slice(0, 8)} · this phone knew {delay} s later
        </Muted>
      )}
      <Card tone="paper">
        <P style={{ color: C.coal, fontFamily: F.uiBold }}>
          {c.demo ? 'In a real alarm: someone has read the place where this fake backup was.' : (s?.compromised ?? 'Someone has the fake backup.')}
        </P>
        {(s?.steps ?? ['Move money from wallets whose phrase was ever kept in that place.']).map((step, i) => (
          <Text key={i} style={st.step}>
            {i + 1}. {step}
          </Text>
        ))}
      </Card>

      {canMove ? (
        <Button kind="danger" testID="move" onPress={() => router.push(c.demo ? '/plan?drill=1&alarm=1' : '/plan?alarm=1')}>
          {c.demo ? 'Move to safety (rehearsal)' : 'Move to safety'}
        </Button>
      ) : (
        <Muted>Your real phrase was never there, so your money is not in reach of whoever has this one. The plan above is what matters.</Muted>
      )}

      <Button kind="ghost" testID="who" onPress={() => router.push(`/taker/${u.takers[0] ?? ''}?cluster=${c.cluster}&sig=${u.sig}`)}>
        Who took it
      </Button>
      <View style={{ alignItems: 'center' }}>
        <Odo state="flown" size={64} />
      </View>
      <Muted>
        {u.takers.length ? `Went to ${short(u.takers[0], 6)}. ` : ''}Signed with the canary’s own key: only someone with the 12 words can do that.
      </Muted>
      <Button kind="ghost" onPress={() => Linking.openURL(explorer(u.sig, c.cluster))}>
        The transaction on Solscan
      </Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  bar: { backgroundColor: C.ember, borderRadius: 14, padding: 16, alignItems: 'center' },
  barText: { color: C.white, fontFamily: F.uiBold, letterSpacing: 2, fontSize: 13 },
  time: { color: C.white, fontFamily: F.hero, fontSize: 88, lineHeight: 92 },
  step: { color: C.coal, fontFamily: F.ui, fontSize: 15, lineHeight: 22 },
})
