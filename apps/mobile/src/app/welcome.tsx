// First run: what Snitchword is, then "Where is your seed written down?".
// The answer becomes where canaries go, and tells the app where a real
// phrase once was, which is what makes an evacuation worth doing later.
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { SPOTS, type SpotId } from '@/snitch/spots'
import { type Hideout, saveHideouts, setOnboarded } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, H1, H2, Muted, Odo, P, Screen } from '@/snitch/ui'

export default function Welcome() {
  const [step, setStep] = useState<'intro' | 'where' | 'result'>('intro')
  const [picked, setPicked] = useState<SpotId[]>([])

  const toggle = (id: SpotId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const risky = picked.filter((p) => p !== 'paper')

  const finish = () => {
    const list: Hideout[] = picked.map((spot) => ({ spot, realWasThere: true }))
    saveHideouts(list)
    setOnboarded()
    router.replace('/')
  }

  if (step === 'intro') {
    return (
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <Odo size={140} />
        </View>
        <H1>Snitchword is a theft alarm for your crypto wallet.</H1>
        <P>
          A thief with your seed phrase signs an ordinary transfer, so wallet scanners never see it. Snitchword puts a $2 fake backup where real
          backups leak. Nobody honest will ever use it. If someone does, your phone knows which hiding spot leaked, and one signature moves
          your money to safety.
        </P>
        <Card>
          <Text style={st.promise}>Snitchword never asks for your seed phrase and holds no keys.</Text>
        </Card>
        <Button testID="welcome-next" onPress={() => setStep('where')}>
          Start
        </Button>
        <Button kind="ghost" onPress={() => router.replace('/judge')}>
          I am a judge: run the 90-second demo
        </Button>
      </Screen>
    )
  }

  if (step === 'where') {
    return (
      <Screen>
        <H1>Where is your seed phrase written down?</H1>
        <Muted>Pick every place it is now, or ever was. Nothing you pick leaves this phone.</Muted>
        <View style={{ gap: 10 }}>
          {SPOTS.map((s) => {
            const on = picked.includes(s.id)
            return (
              <Pressable
                key={s.id}
                testID={`spot-${s.id}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(s.id)}
                style={[st.option, on && st.optionOn]}
              >
                <Text style={[st.optionText, on && { color: C.coal }]}>{s.label}</Text>
                <Text style={[st.check, on && { color: C.coal }]}>{on ? '✓' : ''}</Text>
              </Pressable>
            )
          })}
        </View>
        <Button testID="where-next" disabled={picked.length === 0} onPress={() => setStep('result')}>
          Next
        </Button>
      </Screen>
    )
  }

  return (
    <Screen>
      {risky.length > 0 ? (
        <>
          <H1>Your phrase is at risk in {risky.length === 1 ? 'one place' : `${risky.length} places`}.</H1>
          {risky.map((id) => {
            const s = SPOTS.find((x) => x.id === id)!
            return (
              <Card key={id}>
                <H2>{s.label}</H2>
                <Muted>{s.risk}</Muted>
              </Card>
            )
          })}
          <Card tone="paper">
            <Text style={[st.stepText, { color: C.coal }]}>Step 1. Move your real phrase to paper, kept offline.</Text>
            <Text style={[st.stepText, { color: C.coal }]}>Step 2. Delete it from {risky.length === 1 ? 'there' : 'those places'}.</Text>
            <Text style={[st.stepText, { color: C.coal }]}>Step 3. Put a fake backup in its place. If anyone uses it, you will know.</Text>
          </Card>
          <Muted>
            The fake goes instead of the real one, never next to it: a thief who reads one would read both. Snitchword remembers that a real
            phrase was there once, so if a canary there is used, it offers to move your money.
          </Muted>
        </>
      ) : (
        <>
          <H1>Paper only. Good.</H1>
          <P>A canary next to your paper tells you if someone ever finds it.</P>
        </>
      )}
      <Button testID="welcome-done" onPress={finish}>
        Continue
      </Button>
    </Screen>
  )
}

const st = StyleSheet.create({
  promise: { color: C.paper, fontFamily: F.uiBold, fontSize: 17, lineHeight: 24 },
  option: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionOn: { backgroundColor: C.paper, borderColor: C.paper },
  optionText: { color: C.text, fontFamily: F.uiBold, fontSize: 16 },
  check: { color: C.paper, fontFamily: F.uiBold, fontSize: 18 },
  stepText: { fontFamily: F.uiBold, fontSize: 16, lineHeight: 23 },
})
