import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSequence,
  withDelay,
  cancelAnimation,
} from 'react-native-reanimated'
import Svg, { ClipPath, Defs, Image, Path, Ellipse, LinearGradient, Stop } from 'react-native-svg'

// Coordinates in the original 1280 × 1280 illustration.
const source = require('../../assets/images/odo-letter.png')
const body = 'M0 1280V630H350L398 592L414 437L504 320L586 285L829 300L874 327L1000 330V1280Z'
const head = 'M300 0H990V333L878 333Q855 365 815 375L709 403L663 374Q585 388 499 322H300Z'
const wing = 'M318 635L305 582L374 508Q430 407 546 373Q634 352 650 425Q638 528 540 568L402 612Z'
function Layer({ path, id }: { path: string; id: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1280 1280">
      <Defs>
        <ClipPath id={id}>
          <Path d={path} />
        </ClipPath>
      </Defs>
      <Image href={source} width={1280} height={1280} clipPath={'url(#' + id + ')'} />
    </Svg>
  )
}
function Lid({ right, blink }: { right?: boolean; blink: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }))
  return (
    <View
      style={{
        position: 'absolute',
        left: right ? '56.45%' : '46.25%',
        top: right ? '10.8%' : '18.35%',
        width: right ? '4.2%' : '5.35%',
        height: '5.2%',
        transform: [{ rotate: '-36deg' }],
      }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg width="100%" height="100%" viewBox="0 0 72 72" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lid" x1="0" y1="0" x2="0" y2="100%">
              <Stop offset="0" stopColor={right ? '#ffdc70' : '#d98a09'} />
              <Stop offset="1" stopColor={right ? '#e89919' : '#bc6905'} />
            </LinearGradient>
          </Defs>
          <Ellipse cx="36" cy="36" rx="36" ry="36" fill="url(#lid)" />
          <Path d="M7 34 Q36 55 65 34" stroke="#542805" strokeWidth="6" strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  )
}
export function Odo({
  awake,
  tilt,
  wingLift,
}: {
  awake: boolean
  tilt: SharedValue<number>
  wingLift: SharedValue<number>
}) {
  const blink = useSharedValue(0)
  const glance = useSharedValue(0)
  useEffect(() => {
    if (!awake) return
    let timer: ReturnType<typeof setTimeout>
    const look = () => {
      const close = () =>
        withSequence(withTiming(1, { duration: 85 }), withTiming(1, { duration: 65 }), withTiming(0, { duration: 110 }))
      blink.set(Math.random() < 0.25 ? withSequence(close(), withDelay(120, close())) : close())
      glance.set(
        withSequence(
          withTiming(Math.random() > 0.5 ? 6 : -5, { duration: 440 }),
          withDelay(750, withTiming(0, { duration: 640 })),
        ),
      )
      if (Math.random() < 0.45)
        wingLift.set(withSequence(withTiming(10, { duration: 210 }), withTiming(0, { duration: 380 })))
      timer = setTimeout(look, 3100 + Math.random() * 2900)
    }
    timer = setTimeout(look, 1350)
    return () => {
      clearTimeout(timer)
      cancelAnimation(blink)
      cancelAnimation(glance)
      cancelAnimation(wingLift)
      blink.set(0)
      glance.set(0)
      wingLift.set(0)
    }
  }, [awake, blink, glance, wingLift])
  const nod = useAnimatedStyle(() => ({
    transformOrigin: '53% 27%',
    transform: [{ rotate: Math.max(-8, Math.min(8, glance.get() + tilt.get())) + 'deg' }],
  }))
  const flap = useAnimatedStyle(() => ({ transformOrigin: '47% 33%', transform: [{ rotate: wingLift.get() + 'deg' }] }))
  return (
    <View pointerEvents="none" style={{ width: '100%', aspectRatio: 1, marginVertical: 'auto' }}>
      <Layer id="body" path={body} />
      <Animated.View style={[StyleSheet.absoluteFill, nod]}>
        <Layer id="head" path={head} />
        <Lid blink={blink} />
        <Lid right blink={blink} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, flap]}>
        <Layer id="wing" path={wing} />
      </Animated.View>
    </View>
  )
}
