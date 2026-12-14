import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, AppState, Easing, Image, Pressable, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { feedback } from './feedback'
import { C } from './theme'

const motes = [
  [12, 72],
  [22, 38],
  [69, 26],
  [77, 52],
  [90, 43],
  [29, 66],
  [56, 23],
  [82, 77],
]
const hour = () => new Date().getHours()

export function Perch({
  alarm = false,
  compact = false,
  cover = false,
  light = false,
}: {
  cover?: boolean
  light?: boolean
  alarm?: boolean
  compact?: boolean
}) {
  const [time, setTime] = useState(hour)
  const [active, setActive] = useState(AppState.currentState === 'active')
  const [reduce, setReduce] = useState(true)
  const focused = useIsFocused()
  const [drift] = useState(() => new Animated.Value(0))
  const [glow] = useState(() => new Animated.Value(0))
  const frame = alarm ? 2 : cover ? (light ? 0 : 1) : time < 7 || time >= 19 ? 1 : 0
  useEffect(() => {
    let mounted = true
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduce(value)
    })
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce)
    const app = AppState.addEventListener('change', (state) => {
      setActive(state === 'active')
      if (state === 'active') setTime(hour())
    })
    return () => {
      mounted = false
      motion.remove()
      app.remove()
    }
  }, [])
  useEffect(() => {
    if (!active || !focused) return
    const timer = setInterval(() => setTime(hour()), 60000)
    return () => clearInterval(timer)
  }, [active, focused])
  useEffect(() => {
    if (!active || !focused || reduce) return
    const loop = Animated.loop(
      Animated.timing(drift, {
        toValue: 1,
        duration: 7200,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    )
    loop.start()
    return () => {
      loop.stop()
      glow.stopAnimation()
      glow.setValue(0)
    }
  }, [active, drift, focused, glow, reduce])
  const sing = () => {
    feedback('odo')
    if (reduce) return
    glow.setValue(0)
    Animated.timing(glow, { toValue: 1, duration: 680, useNativeDriver: true }).start()
  }
  return (
    <View
      style={{
        overflow: 'hidden',
        aspectRatio: compact ? 2.45 : cover ? 1 : 1.18,
        marginHorizontal: cover ? -22 : -20,
      }}
    >
      <View
        style={{ width: '100%', aspectRatio: 1, position: 'absolute', top: compact ? '-48%' : cover ? '0%' : '-9%' }}
      >
        <Image
          accessible={false}
          source={require('../../assets/images/perch.png')}
          resizeMode="stretch"
          style={{ width: '300%', height: '100%', left: frame === 2 ? '-200%' : frame === 1 ? '-100%' : '0%' }}
        />
        {!reduce &&
          motes.map(([x, y], i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left: `${x}%`,
                top: `${y}%`,
                width: 2 + (i % 3),
                height: 2 + (i % 3),
                borderRadius: 4,
                backgroundColor: '#fff1ab',
                opacity: drift.interpolate({
                  inputRange: [0, 0.25, 0.5, 0.75, 1],
                  outputRange: [0, i % 2 ? 0.75 : 0.1, 0.32, i % 2 ? 0.12 : 0.8, 0],
                }),
                transform: [
                  { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [12, -22 - i * 3] }) },
                  { translateX: drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? -8 : 9, 3] }) },
                ],
              }}
            />
          ))}
        <Animated.View
          style={{
            position: 'absolute',
            left: '36%',
            top: '22%',
            width: '28%',
            aspectRatio: 1,
            borderRadius: 200,
            borderWidth: 1.5,
            borderColor: '#fff4b1',
            opacity: glow.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }),
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2] }) }],
          }}
        />
      </View>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.coal} stopOpacity={cover ? 0.8 : 0.38} />
            <Stop offset="20%" stopColor={C.coal} stopOpacity="0" />
            <Stop offset="77%" stopColor={C.coal} stopOpacity="0" />
            <Stop offset="1" stopColor={C.canvas} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
      {!alarm && (
        <Pressable
          testID="odo"
          accessibilityRole="button"
          accessibilityLabel="Hear Odo chirp"
          style={StyleSheet.absoluteFill}
          onPress={sing}
        />
      )}
    </View>
  )
}
