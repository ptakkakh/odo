import { useIsFocused } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Alert, AppState, Pressable, StyleSheet, View } from 'react-native'
import { Text } from '@/snitch/Typography'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  Easing,
  withSpring,
} from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { feel } from './feedback'
import { C, F } from './theme'

const duration = 1400
const stages = [430, 790, 1060, 1250]
export function HoldButton({
  label,
  onConfirm,
  danger = false,
  disabled = false,
  testID,
}: {
  label: string
  onConfirm: () => Promise<void>
  danger?: boolean
  disabled?: boolean
  testID?: string
}) {
  const focused = useIsFocused()
  const [reader, setReader] = useState(false)
  const [phase, setPhase] = useState(0)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const origin = useRef({ x: 0, y: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const progress = useSharedValue(0)
  const reduced = useReducedMotion()
  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    progress.set(withTiming(0, { duration: reduced ? 0 : 210 }))
    setPhase(0)
  }, [progress, reduced])
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader)
    const readerSub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader)
    const state = AppState.addEventListener('change', clear)
    const blur = AppState.addEventListener('blur', clear)
    return () => {
      readerSub.remove()
      state.remove()
      blur.remove()
      clear()
    }
  }, [clear])
  useEffect(() => {
    if (focused && !disabled) return clear
  }, [focused, disabled, clear])
  const confirm = async () => {
    if (running.current || disabled || !focused || AppState.currentState !== 'active') return
    running.current = true
    clear()
    setBusy(true)
    progress.set(1)
    feel('chime')
    try {
      await onConfirm()
    } catch {
      Alert.alert('Could not complete this action', 'Check the details and try again.')
    } finally {
      running.current = false
      progress.set(withTiming(0, { duration: reduced ? 0 : 210 }))
      setBusy(false)
    }
  }
  const start = () => {
    if (reader || running.current || disabled) return
    clear()
    progress.set(0)
    setPhase(1)
    feel()
    progress.set(withTiming(1, { duration, easing: Easing.linear }))
    timers.current = stages.map((ms, i) =>
      setTimeout(() => {
        setPhase(i + 2)
        feel(i < 2 ? 'tap' : 'odo')
      }, ms),
    )
  }
  const fill = useAnimatedStyle(() => ({ width: (progress.get() * 100 + '%') as `${number}%` }))
  const pulse = useAnimatedStyle(() => ({
    transform: [
      { scale: reduced ? 1 : withSpring(phase > 0 ? 1 + phase * 0.055 : 1, { damping: 12, stiffness: 240 }) },
    ],
  }))
  const color = danger ? C.white : C.text
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Confirm this action"
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPressIn={({ nativeEvent }) => {
        origin.current = { x: nativeEvent.pageX, y: nativeEvent.pageY }
        start()
      }}
      onTouchMove={({ nativeEvent }) => {
        // Match Pressability's long-press cancellation radius.
        if (
          timers.current.length &&
          Math.hypot(nativeEvent.pageX - origin.current.x, nativeEvent.pageY - origin.current.y) > 10
        )
          clear()
      }}
      onPressOut={() => {
        if (!running.current) clear()
      }}
      onTouchCancel={() => {
        if (!running.current) clear()
      }}
      delayLongPress={duration}
      onLongPress={
        reader
          ? undefined
          : () => {
              if (timers.current.length) void confirm()
            }
      }
      onPress={
        reader
          ? () =>
              Alert.alert(label, 'Confirm this action?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Confirm', onPress: () => void confirm() },
              ])
          : undefined
      }
      style={{
        backgroundColor: danger ? C.ember : C.paper,
        opacity: disabled ? 0.5 : 1,
        borderRadius: 17,
        overflow: 'hidden',
        minHeight: 56,
        justifyContent: 'center',
      }}
    >
      {!reduced && (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { right: undefined, backgroundColor: danger ? '#63000066' : '#ECAB00' },
            fill,
          ]}
        />
      )}
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        >
          <Animated.View style={pulse}>
            <Svg width={28} height={28} viewBox="-4 -4 32 32">
              {phase > 0 && (
                <Circle
                  cx={12}
                  cy={12}
                  r={14}
                  stroke={color}
                  fill="none"
                  strokeOpacity={0.75}
                  strokeWidth={1.5}
                  strokeDasharray={88}
                  strokeDashoffset={88 - phase * 17.6}
                  rotation={-90}
                  originX={12}
                  originY={12}
                />
              )}
              <Path
                d="M3 11a9 9 0 0 1 18 0M6 14v-3a6 6 0 0 1 12 0q0 6-2 10M8 20q1-3 1-9a3 3 0 0 1 6 0q0 6-2 11M12 11q0 6-1 8"
                stroke={color}
                fill="none"
                strokeWidth={1.7}
                strokeLinecap="round"
              />
            </Svg>
          </Animated.View>
          <Text style={{ color, fontFamily: F.uiBold, fontSize: 16, textAlign: 'center', flexShrink: 1 }}>
            {reader ? label : phase >= 4 ? 'Almost there…' : phase > 0 ? 'Keep holding…' : 'Hold to ' + label}
          </Text>
        </View>
      )}
    </Pressable>
  )
}
