import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { type ReactNode, useState } from 'react'
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Text } from '@/snitch/Typography'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, {
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated'
import { feel } from './feedback'
import { C, F } from './theme'
import { short } from './ui'
import { useWallet } from './wallet'

const glyphs = {
  Watch: 'M2 12Q12 -4 22 12Q12 28 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  Check: 'M17 17l5 5M19 11a8 8 0 1 1-16 0a8 8 0 1 1 16 0M7 11l3 3 5-6',
  Vault: 'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0M6 9v6M15 12h3',
  menu: 'M3 8h18M8 16h13',
  next: 'M9 5l7 7-7 7',
  plus: 'M4 12h16M12 4v16',
  gallery: 'M3 3h18v18H3z M3 17l7-7 5 5 2-2 4 4M16 7h.5',
  notes: 'M5 3h14v14l-4 4H5z M9 8h6M9 12h6M9 16h3',
  email: 'M2 5h20v14H2zM2 6l10 7L22 6',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14q0 2 2 2h15V7M21 11h-5a3 3 0 0 0 0 6h5z',
  audio: 'M3 10v4M8 5v14M13 2v20M18 7v10M22 10v4',
  demo: 'M6 3l14 9-14 9z',
  help: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17v.2',
}
type Glyph = keyof typeof glyphs
export function Icon({ name, color = C.text, size = 23 }: { name: Glyph; color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={glyphs[name]}
        stroke={color}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.9}
      />
    </Svg>
  )
}
const tabs = { Watch: '/', Check: '/check', Vault: '/vault' } as const
const items = [
  ['Vault', 'Rescue plan', '/plan'],
  ['demo', 'Try the demo', '/judge'],
  ['audio', 'Sound & touch', '/experience'],
  ['help', 'How it works', '/about'],
] as const
export function usePalette() {
  return { ink: C.text, muted: C.ash, field: { color: C.text, backgroundColor: C.surface, borderColor: C.line } }
}
export function Workspace({ tab, children }: { tab: keyof typeof tabs; children: ReactNode }) {
  const inset = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const offset = useSharedValue(0)
  const height = useSharedValue(500)
  const reduced = useReducedMotion()
  const hide = () => setOpen(false)
  const close = (after?: () => void) => {
    const finish = () => {
      hide()
      after?.()
    }
    offset.set(
      withTiming(height.get(), { duration: reduced ? 0 : 190 }, (done) => {
        if (done) runOnJS(finish)()
      }),
    )
  }
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }))
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - offset.get() / height.get()) }))
  const drag = PanResponder.create({
    onStartShouldSetPanResponder: (e) => e.nativeEvent.locationY < 32,
    onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 5 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_, g) => offset.set(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > height.get() * 0.25 || g.vy > 0.8) close()
      else offset.set(withSpring(0, { damping: 25, stiffness: 300, overshootClamping: true }))
    },
    onPanResponderTerminate: () => offset.set(withTiming(0)),
  })
  const w = useWallet()
  const focused = useIsFocused()
  const bg = C.canvas
  const ink = C.text
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {focused && <StatusBar style="dark" />}
      <View style={[s.row, { paddingTop: inset.top + 10, paddingHorizontal: 24, paddingBottom: 12 }]}>
        <View style={s.mark}>
          <Svg width={25} height={25} viewBox="0 0 24 24">
            <Path fill="#151414" d="M1 21l5-8C7 3 17 1 20 8l3 2-3 1q-2 8-11 7l-6 4z" />
            <Path stroke={C.paper} strokeWidth="2" d="M15 8h2" />
          </Svg>
        </View>
        <Text
          style={{
            fontFamily: F.uiBold,
            fontSize: 23,
            letterSpacing: -1,
            color: ink,
            flex: 1,
          }}
        >
          Odo
        </Text>
        <Pressable
          testID="menu"
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          onPress={() => {
            feel()
            offset.set(height.get())
            setOpen(true)
          }}
          style={s.menu}
        >
          <Icon name="menu" color={ink} />
        </Pressable>
      </View>
      {w.mode === 'drill' && (
        <View
          style={[s.row, { backgroundColor: '#FFF2BC', marginHorizontal: 24, paddingHorizontal: 14, borderRadius: 14 }]}
        >
          <Text style={[s.label, { fontSize: 15 }]}>Demo · Devnet</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              feel()
              void w.setMode('live')
            }}
            style={{ paddingVertical: 14 }}
          >
            <Text style={{ color: ink, fontFamily: F.uiBold, fontSize: 15, textDecorationLine: 'underline' }}>
              Exit demo
            </Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingVertical: 16 }}
      >
        <View style={{ flexGrow: 1, gap: 14 }}>{children}</View>
      </ScrollView>
      <View
        accessibilityRole="tablist"
        style={[
          s.row,
          {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderColor: C.line,
            gap: 0,
            paddingHorizontal: 12,
            paddingBottom: inset.bottom + 6,
            paddingTop: 10,
          },
        ]}
      >
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((name) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: name === tab }}
            testID={name.toLowerCase()}
            style={{ flex: 1, alignItems: 'center', gap: 4 }}
            onPress={() => {
              if (name === tab) return
              feel()
              if (name === 'Watch') router.dismissTo('/')
              else if (tab === 'Watch') router.push(tabs[name])
              else router.replace(tabs[name])
            }}
          >
            <View
              style={{
                backgroundColor: name === tab ? C.paper : 'transparent',
                paddingHorizontal: 19,
                paddingVertical: 5,
                borderRadius: 20,
              }}
            >
              <Icon name={name} color={name === tab ? C.coal : C.ash} size={22} />
            </View>
            <Text
              style={{ color: name === tab ? ink : C.ash, fontFamily: name === tab ? F.uiBold : F.ui, fontSize: 13 }}
            >
              {name === 'Watch' ? 'Home' : name === 'Check' ? 'Check' : 'Vault'}
            </Text>
          </Pressable>
        ))}
      </View>
      <Modal
        transparent
        statusBarTranslucent
        visible={open}
        onShow={() => {
          offset.set(withTiming(0, { duration: reduced ? 0 : 260 }))
        }}
        onRequestClose={() => close()}
      >
        <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#15171066' }, shade]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close menu"
              onPress={() => close()}
              style={{ flex: 1 }}
            />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            onLayout={(e) => {
              height.set(e.nativeEvent.layout.height)
            }}
            style={[
              {
                maxHeight: '90%',
                backgroundColor: C.canvas,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                paddingHorizontal: 24,
                paddingBottom: inset.bottom + 12,
              },
              sheetStyle,
            ]}
          >
            <View {...drag.panHandlers} collapsable={false} style={{ paddingTop: 10 }}>
              <View
                style={{ width: 44, height: 5, backgroundColor: '#C6C7BD', borderRadius: 4, alignSelf: 'center' }}
              />
              <View style={[s.row, { marginVertical: 12 }]}>
                <Text style={[s.label, { fontSize: 26, letterSpacing: -1 }]}>Menu</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={() => close()}
                  style={[s.menu, { width: 40, height: 40 }]}
                >
                  <Text style={{ fontSize: 24, color: ink }}>×</Text>
                </Pressable>
              </View>
              <View style={[s.row, { marginBottom: 16, backgroundColor: '#FFF2BD', borderRadius: 18, padding: 14 }]}>
                <Icon name="wallet" />
                <Text style={s.label}>{w.address ? short(w.address, 5) : 'Wallet not connected'}</Text>
                <Text style={{ color: C.ochre, fontFamily: F.ui, fontSize: 15 }}>
                  {w.mode === 'live' ? 'Mainnet' : 'Devnet'}
                </Text>
              </View>
            </View>

            <ScrollView bounces={false}>
              {items.map(([icon, label, path]) => (
                <Pressable
                  accessibilityRole="button"
                  key={path}
                  testID={path.slice(1)}
                  style={[s.row, s.item]}
                  onPress={() => {
                    feel()
                    close(() => router.push(path === '/plan' && w.mode === 'drill' ? '/plan?drill=1' : path))
                  }}
                >
                  <Icon name={icon} />
                  <Text style={s.label}>{path === '/judge' && w.mode === 'drill' ? 'Resume demo' : label}</Text>
                  <Icon name="next" size={16} />
                </Pressable>
              ))}
            </ScrollView>
          </Animated.View>
        </GestureHandlerRootView>
      </Modal>
    </View>
  )
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: C.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: C.coalDeep,
  },
  label: { fontFamily: F.uiBold, color: C.text, fontSize: 17, flex: 1 },
  item: { minHeight: 60, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line },
})
