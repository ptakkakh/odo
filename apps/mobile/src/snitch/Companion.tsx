import { F } from './theme'
import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AppState, Pressable, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { Odo } from './Odo'
import { feedback } from './feedback'

export function Companion({ height, lock = false, halo = true }: { height: number; lock?: boolean; halo?: boolean }) {
  const focused = useIsFocused()
  const [active, setActive] = useState(AppState.currentState === 'active')
  const reduced = useReducedMotion()
  const wingLift = useSharedValue(0)
  const breath = useSharedValue(0)
  const tilt = useSharedValue(0)
  const pop = useSharedValue(0)
  const sparkle = useSharedValue(1)
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setActive(state === 'active'))
    return () => listener.remove()
  }, [])
  useEffect(() => {
    if (lock && focused && active && !reduced)
      breath.value = withRepeat(withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) }), -1, true)
    return () => cancelAnimation(breath)
  }, [active, focused, reduced, breath, lock])
  const art = useAnimatedStyle(() => ({
    transformOrigin: '50% 88%',
    transform: [{ rotate: tilt.value + 'deg' }, { scale: 1 + pop.value + breath.value * 0.008 }],
  }))
  const burst = useAnimatedStyle(() => ({
    opacity: 1 - sparkle.value,
    transform: [
      { translateY: -height * 0.18 * sparkle.value },
      { translateX: height * 0.08 * sparkle.value },
      { scale: 0.8 + sparkle.value },
    ],
  }))
  return (
    <View style={{ height, width: '100%', alignItems: 'center', justifyContent: 'center' }}>
      {halo && (
        <View
          style={{ position: 'absolute', height: '84%', aspectRatio: 1, borderRadius: 240, backgroundColor: '#FFF2BD' }}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lock ? 'Play a chime' : 'Hear Odo chirp'}
        style={({ pressed }) => ({ height, width: height, maxWidth: '100%', opacity: pressed && lock ? 0.87 : 1 })}
        onPressIn={() => {
          if (lock && !reduced) pop.value = withTiming(-0.04, { duration: 100 })
        }}
        onTouchMove={(e) => {
          if (!reduced) tilt.value = Math.max(-8, Math.min(8, (e.nativeEvent.locationX / height - 0.5) * 18))
        }}
        onPressOut={() => {
          tilt.value = withSpring(0)
          pop.value = withSpring(0)
        }}
        onPress={() => {
          feedback(lock ? 'chime' : 'odo')
          if (reduced) return
          sparkle.value = 0
          sparkle.value = withTiming(1, { duration: 740 })
          tilt.value = withSequence(withTiming(lock ? -6 : 4, { duration: 95 }), withSpring(0, { damping: 8 }))
          if (!lock)
            wingLift.set(
              withSequence(
                withTiming(23, { duration: 145 }),
                withTiming(3, { duration: 120 }),
                withTiming(18, { duration: 120 }),
                withSpring(0, { overshootClamping: true }),
              ),
            )
          else pop.value = withSequence(withTiming(0.055, { duration: 95 }), withSpring(0))
        }}
      >
        {lock ? (
          <Animated.Image
            pointerEvents="none"
            style={[{ width: '100%', height }, art]}
            resizeMode="contain"
            source={require('../../assets/images/decoy-lock.png')}
          />
        ) : (
          <Odo awake={active && focused && !reduced} tilt={tilt} wingLift={wingLift} />
        )}
        <Animated.Text
          pointerEvents="none"
          style={[
            { position: 'absolute', right: '17%', top: '17%', fontFamily: F.ui, fontSize: 24, color: '#915D00' },
            burst,
          ]}
        >
          {lock ? '✦' : '♫'}
        </Animated.Text>
      </Pressable>
    </View>
  )
}
