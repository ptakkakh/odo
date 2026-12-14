import { Pressable, StyleSheet } from 'react-native'
import { Text } from '@/snitch/Typography'

import { feedback } from './feedback'
import { C, F } from './theme'

// Seeker's ComposeView can be measured while a stack screen is detached.
// Keep the wallet SDK connection in the caller and use a React Native control.
export function WalletConnectButton({ testID, onPress }: { testID: string; onPress: () => void }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
      onPress={() => {
        feedback()
        onPress()
      }}
    >
      <Text style={styles.label}>Connect with Seeker</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 16, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  label: { color: C.coal, fontFamily: F.uiBold, fontSize: 18 },
})
