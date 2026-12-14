import { createAudioPlayer, setAudioModeAsync } from 'expo-audio'
import * as Haptics from 'expo-haptics'
import { AppState } from 'react-native'

import { storage } from './storage'

const clips = {
  tap: require('../../assets/audio/tap.wav'),
  odo: require('../../assets/audio/odo.wav'),
  chime: require('../../assets/audio/chime.wav'),
  notice: require('../../assets/audio/notice.wav'),
}
type Cue = keyof typeof clips
type Player = ReturnType<typeof createAudioPlayer>
const players = new Map<Cue, Player>()
export const sounds = () => storage.getBoolean('ui-sounds') ?? true
export const vibrations = () => storage.getBoolean('ui-haptics') ?? true
let revision = 0

export function silence() {
  revision++
  for (const player of players.values()) player.pause()
}

export function prepareAudio() {
  let mounted = true
  void setAudioModeAsync({
    interruptionMode: 'mixWithOthers',
    playsInSilentMode: false,
    shouldPlayInBackground: false,
  })
    .then(() => {
      if (!mounted || !sounds()) return
      for (const cue of Object.keys(clips) as Cue[]) {
        if (!players.has(cue)) players.set(cue, createAudioPlayer(clips[cue]))
      }
    })
    .catch(() => {})
  const listener = AppState.addEventListener('change', (state) => {
    if (state !== 'active') silence()
  })
  return () => {
    mounted = false
    listener.remove()
    revision++
    for (const player of players.values()) player.remove()
    players.clear()
  }
}

async function play(cue: Cue) {
  const request = ++revision
  let player = players.get(cue)
  if (!player) {
    player = createAudioPlayer(clips[cue])
    players.set(cue, player)
  } else if (player.currentTime > 0) {
    await player.seekTo(0)
  }
  if (revision === request && AppState.currentState === 'active') player.play()
}

export function feel(cue: Cue = 'tap') {
  if (!vibrations() || AppState.currentState !== 'active') return
  const haptic =
    cue === 'tap'
      ? Haptics.selectionAsync()
      : cue === 'odo'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.notificationAsync(
            cue === 'notice' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
          )
  void haptic.catch(() => {})
}

export function feedback(cue: Cue = 'tap') {
  if (AppState.currentState !== 'active') return
  feel(cue)
  if (sounds()) void play(cue).catch(() => {})
}
