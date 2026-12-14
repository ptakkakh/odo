import { Companion } from '@/snitch/Companion'
import { useState } from 'react'
import { Switch, View } from 'react-native'

import { feedback, feel, silence, sounds, vibrations } from '@/snitch/feedback'

import { storage } from '@/snitch/storage'
import { C } from '@/snitch/theme'
import { Button, Card, H2, Muted, Screen } from '@/snitch/ui'

export default function Experience() {
  const [sound, setSound] = useState(sounds)
  const [haptic, setHaptic] = useState(vibrations)
  return (
    <Screen back title="Sound & touch">
      <Companion height={210} />
      <Card style={{ gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <H2>App sounds</H2>
          <Switch
            accessibilityLabel="App sounds"
            trackColor={{ false: C.line, true: C.canary }}
            thumbColor={sound ? '#A87600' : C.white}
            ios_backgroundColor={C.line}
            value={sound}
            onValueChange={(value) => {
              storage.set('ui-sounds', value)
              setSound(value)
              if (value) feedback('odo')
              else silence()
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <H2>Haptics</H2>
          <Switch
            accessibilityLabel="Haptics"
            trackColor={{ false: C.line, true: C.canary }}
            thumbColor={haptic ? '#A87600' : C.white}
            ios_backgroundColor={C.line}
            value={haptic}
            onValueChange={(value) => {
              storage.set('ui-haptics', value)
              setHaptic(value)
              if (value) feel('odo')
            }}
          />
        </View>
      </Card>
      <Muted style={{ textAlign: 'center' }}>
        Tap Odo to hear a chirp. Manage alarm notifications in your phone settings.
      </Muted>
      <View style={{ flexGrow: 1 }} />
      <Button cue="silent" disabled={!sound && !haptic} onPress={() => feedback('chime')}>
        Preview confirmation
      </Button>
    </Screen>
  )
}
