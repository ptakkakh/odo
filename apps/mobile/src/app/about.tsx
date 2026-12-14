import { Companion } from '@/snitch/Companion'
import * as Linking from 'expo-linking'
import { StyleSheet, View } from 'react-native'
import { Text } from '@/snitch/Typography'
import { C, F } from '@/snitch/theme'

import { Attribution, Button, Card, H1, H2, Muted, Screen } from '@/snitch/ui'
import { useWallet } from '@/snitch/wallet'

const REPO = 'https://github.com/ptakkakh/odo'

export default function About() {
  const w = useWallet()
  return (
    <Screen back title="How it works">
      <View style={styles.intro}>
        <Companion height={138} />
        <H1>How Odo spots a leak</H1>
        <Muted style={styles.summary}>Odo alerts you when someone signs a transaction with your decoy backup.</Muted>
      </View>
      <Card style={styles.section}>
        {[
          [
            'Place a decoy',
            'Leave the backup of a separate wallet in a location you want to monitor. Keep your real phrase offline.',
          ],
          ['Get an alert', 'If anyone signs a transaction with the decoy, Odo flags the location.'],
          ['Review your rescue plan', 'Check the destination and amounts in your wallet before signing.'],
        ].map(([title, detail], index) => (
          <View key={title} style={[styles.step, index > 0 && styles.divider]}>
            <Text style={styles.number}>{index + 1}</Text>
            <View style={styles.stepText}>
              <H2>{title}</H2>
              <Muted>{detail}</Muted>
            </View>
          </View>
        ))}
      </Card>
      <Card style={styles.section}>
        <H2>Limits of protection</H2>
        <Muted>
          Odo can’t stop phishing or malware. If someone ignores the decoy and uses your real backup, Odo may get no
          warning.
        </Muted>
        <Muted>
          Keep your safe wallet off the device you monitor. Without push notifications, keep Odo open to see alerts.
        </Muted>
      </Card>
      <Attribution />
      <Button kind="ghost" onPress={() => Linking.openURL(`${REPO}/blob/main/PRIVACY.md`)}>
        Privacy policy
      </Button>
      <Button kind="ghost" onPress={() => Linking.openURL(REPO)}>
        Source code
      </Button>
      {w.address && (
        <Button kind="ghost" onPress={() => void w.disconnect()}>
          Disconnect wallet
        </Button>
      )}
      <Button kind="ghost" onPress={() => void w.setMode(w.mode === 'live' ? 'drill' : 'live')}>
        {w.mode === 'live' ? 'Enter demo · Devnet' : 'Exit demo · Mainnet'}
      </Button>
    </Screen>
  )
}
const styles = StyleSheet.create({
  intro: { alignItems: 'center', gap: 8, paddingBottom: 8 },
  summary: { textAlign: 'center', maxWidth: 340, fontSize: 16, lineHeight: 23 },
  section: { gap: 12 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepText: { flex: 1, gap: 4 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line, paddingTop: 12 },
  number: {
    backgroundColor: '#FFF0AE',
    color: C.text,
    fontFamily: F.uiBold,
    minWidth: 30,
    paddingVertical: 5,
    paddingHorizontal: 6,
    textAlign: 'center',
    borderRadius: 15,
  },
})
