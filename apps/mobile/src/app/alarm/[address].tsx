// The alarm says what is compromised and what to do for that hiding spot.
// "Move to safety" appears only where a real phrase once was (or the owner
// does not know), because a canary that replaced nothing protects nothing
// by moving money: it tells you which account leaked.
import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated'
import { Companion } from '@/snitch/Companion'
import { Text } from '@/snitch/Typography'

import { explorer } from '@/snitch/api'

import { spot, spotLabel } from '@/snitch/spots'
import { realWasThere } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, H1, H2, Muted, P, Screen, short } from '@/snitch/ui'
import { hhmm, useCanaries } from '@/snitch/watch'

export default function Alarm() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const q = useCanaries()
  const c = q.data?.canaries.find((x) => x.address === address)
  if (!c || !c.used) {
    return (
      <Screen back title="Alert">
        <Animated.View
          entering={FadeInUp.duration(320).reduceMotion(ReduceMotion.System)}
          style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}
        >
          <Companion height={155} />
          <H1>
            {q.isError ? 'Alert unavailable' : !q.isFetching && q.isSuccess ? 'Alert not found' : 'Loading the alert'}
          </H1>
          {q.isError || (!q.isFetching && q.isSuccess) ? (
            <Button kind="ghost" onPress={() => void q.refetch()}>
              Check again
            </Button>
          ) : (
            <ActivityIndicator accessibilityLabel="Loading alert" color={C.ochre} />
          )}
        </Animated.View>
      </Screen>
    )
  }
  const u = c.used
  const s = spot(c.spot)
  const delay = u.blockTime ? Math.max(0, Math.round(Date.parse(u.detectedAt) / 1000 - u.blockTime)) : null
  const canMove = c.demo || realWasThere(c.spot)

  return (
    <Screen back title="Alert">
      <Animated.View entering={FadeInUp.duration(320).reduceMotion(ReduceMotion.System)} style={styles.hero}>
        <Companion height={128} />
        <H1>{c.demo ? 'Decoy used in rehearsal' : 'Decoy used'}</H1>
        <P style={styles.subtitle}>
          {c.demo ? 'Test decoy' : spotLabel(c.spot)} · {hhmm(c)}
        </P>
      </Animated.View>
      {canMove ? (
        <Button testID="move" onPress={() => router.push(c.demo ? '/plan?drill=1&alarm=1' : '/plan?alarm=1')}>
          {c.demo ? 'Review rehearsal plan →' : 'Review rescue plan →'}
        </Button>
      ) : (
        <Muted>You marked this location as decoy only. Review its security below.</Muted>
      )}
      <View style={styles.section}>
        <H2>What to do now</H2>
        <Muted>
          {c.demo
            ? 'In a real alert, review access to the location where you left the decoy.'
            : (s?.compromised ?? 'Someone has the fake backup.')}
        </Muted>
        {(s?.steps ?? []).map((step, i) => (
          <View key={step} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Text
              style={{
                fontFamily: F.uiBold,
                color: C.text,
                width: 26,
                lineHeight: 26,
                textAlign: 'center',
                borderRadius: 13,
                backgroundColor: C.coalDeep,
              }}
            >
              {i + 1}
            </Text>
            <P style={{ flex: 1 }}>{step}</P>
          </View>
        ))}
      </View>
      <View style={styles.section}>
        <H2>Transaction details</H2>
        {delay != null && <Muted>Detected {delay} s after the transaction</Muted>}
        {u.takers[0] && (
          <Pressable
            accessibilityRole="button"
            testID="who"
            style={styles.row}
            onPress={() => router.push(`/taker/${u.takers[0]}?cluster=${c.cluster}&sig=${u.sig}`)}
          >
            <Text style={{ color: C.text, fontFamily: F.uiBold, paddingVertical: 12 }}>
              Recipient · {short(u.takers[0], 6)} →
            </Text>
          </Pressable>
        )}
        <Pressable
          style={styles.row}
          accessibilityRole="link"
          onPress={() => Linking.openURL(explorer(u.sig, c.cluster))}
        >
          <Text style={{ color: C.text, fontFamily: F.uiBold, paddingVertical: 12 }}>View on Solscan ↗</Text>
        </Pressable>
      </View>
    </Screen>
  )
}
const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  subtitle: { color: C.ash, textAlign: 'center' },
  section: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line, paddingTop: 16, gap: 8 },
  row: { minHeight: 48, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.line },
})
