import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native'
import { Text } from '@/snitch/Typography'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import { BackIcon } from './BackIcon'
import { feedback, feel } from './feedback'
import { C, F } from './theme'

export function Screen({ children, back, title }: { children: ReactNode; back?: boolean; title?: string }) {
  const insets = useSafeAreaInsets()
  const header = back || title
  return (
    <View style={{ flex: 1, backgroundColor: C.canvas }}>
      {header && (
        <View style={[s.bar, { paddingTop: insets.top + 8 }]}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => {
                feel()
                if (router.canGoBack()) router.back()
                else router.replace('/')
              }}
              hitSlop={12}
              style={s.back}
            >
              <BackIcon />
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
          {title ? <Text style={s.barTitle}>{title}</Text> : <View />}
          <View style={{ width: 44 }} />
        </View>
      )}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          padding: 24,
          paddingTop: header ? 8 : insets.top + 20,
          paddingBottom: insets.bottom + 32,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  )
}

export const H1 = ({ children, style }: { children: ReactNode; style?: TextStyle }) => (
  <Text style={[s.h1, style]}>{children}</Text>
)
export const H2 = ({ children, style }: { children: ReactNode; style?: TextStyle }) => (
  <Text style={[s.h2, style]}>{children}</Text>
)
export const P = ({ children, style }: { children: ReactNode; style?: TextStyle }) => (
  <Text style={[s.p, style]}>{children}</Text>
)
export const Muted = ({ children, style }: { children: ReactNode; style?: TextStyle }) => (
  <Text style={[s.muted, style]}>{children}</Text>
)
export const Hero = ({ children, color, style }: { children: ReactNode; color?: string; style?: TextStyle }) => (
  <Text style={[s.hero, color ? { color } : null, style]}>{children}</Text>
)
export const Mono = ({ children, style }: { children: ReactNode; style?: TextStyle }) => (
  <Text style={[s.address, style]}>{children}</Text>
)

export function Card({
  children,
  style,
  tone,
}: {
  children: ReactNode
  style?: ViewStyle
  tone?: 'ember' | 'moss' | 'canary' | 'paper'
}) {
  const bg =
    tone === 'ember' ? C.ember : tone === 'moss' ? C.moss : tone === 'paper' || tone === 'canary' ? C.paper : C.surface
  return <View style={[s.card, { backgroundColor: bg, borderColor: tone ? bg : C.line }, style]}>{children}</View>
}

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View
      style={{ borderRadius: 18, backgroundColor: '#FFF3C7', padding: 16, gap: 5 }}
      accessibilityLiveRegion="polite"
    >
      <Text style={{ fontFamily: F.uiBold, fontSize: 16, color: C.text }}>{title}</Text>
      <Text style={{ fontFamily: F.ui, fontSize: 15, lineHeight: 21, color: C.ash }}>{children}</Text>
    </View>
  )
}

export function Button({
  children,
  onPress,
  kind = 'primary',
  cue,
  busy,
  disabled,
  testID,
}: {
  children: ReactNode
  onPress: () => void
  kind?: 'primary' | 'danger' | 'ghost' | 'safe'
  cue?: 'silent'
  busy?: boolean
  disabled?: boolean
  testID?: string
}) {
  const bg = kind === 'primary' ? C.paper : kind === 'danger' ? C.ember : kind === 'safe' ? C.moss : 'transparent'
  const fg = kind === 'primary' ? C.coal : kind === 'ghost' ? C.text : C.white
  const off = disabled || busy
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={off}
      onPress={() => {
        if (cue !== 'silent') {
          if (kind !== 'ghost') feedback()
          else feel()
        }
        onPress()
      }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, transform: [{ scale: pressed ? 0.985 : 1 }], opacity: off ? 0.5 : pressed ? 0.85 : 1 },
        kind === 'ghost' && { minHeight: 48, borderRadius: 14, backgroundColor: C.coalDeep },
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{children}</Text>}
    </Pressable>
  )
}

export function Attribution({ at, plain = false }: { at?: string; plain?: boolean }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => Linking.openURL('https://www.coingecko.com/en/api?utm_source=snitchword&utm_medium=referral')}
      style={plain ? { paddingVertical: 8 } : s.attr}
    >
      <Text style={s.attrText}>
        Data by <Text style={{ textDecorationLine: 'underline', color: C.text }}>CoinGecko API</Text>
        {at ? ` · ${new Date(at).toTimeString().slice(0, 5)}` : ''}
      </Text>
    </Pressable>
  )
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <Card style={{ borderColor: C.ember }}>
      <Text style={[s.p, { color: C.ember }]}>{error instanceof Error ? error.message : String(error)}</Text>
    </Card>
  )
}

export const short = (a: string, n = 4) => `${a.slice(0, n)}…${a.slice(-n)}`

/** Odo, the canary. Its pose is the canary's on-chain state, nothing else. */
export function Odo({
  state = 'perch',
  size = 96,
}: {
  state?: 'perch' | 'doze' | 'alert' | 'flown' | 'home' | 'drill'
  size?: number
}) {
  const body = state === 'doze' ? '#A9A53A' : C.canary
  const flown = state === 'flown'
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`Odo the canary: ${state}`}>
      <Line x1="14" y1="78" x2="86" y2="78" stroke={C.ash} strokeWidth="4" strokeLinecap="round" />
      <Line x1="50" y1="78" x2="50" y2="94" stroke={C.ash} strokeWidth="4" strokeLinecap="round" />
      {flown ? (
        <Path
          d="M62 22 q8 -10 16 0 q-8 -4 -16 0 M70 22 q2 6 -4 10"
          stroke={C.canary}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      ) : (
        <>
          <Path
            d={
              state === 'doze'
                ? 'M30 62 Q30 40 50 40 Q66 40 68 54 L76 56 L68 60 Q66 76 48 76 Q32 76 30 62 Z'
                : 'M30 60 Q30 30 52 32 Q66 34 68 46 L78 48 L68 52 Q66 76 48 76 Q32 76 30 60 Z'
            }
            fill={body}
          />
          <Path d="M34 64 Q44 58 56 66" stroke={C.coal} strokeWidth="3" fill="none" strokeLinecap="round" />
          {state === 'doze' ? (
            <Line x1="56" y1="48" x2="62" y2="48" stroke={C.coal} strokeWidth="3" strokeLinecap="round" />
          ) : (
            <Circle cx={58} cy={42} r={3.5} fill={C.coal} />
          )}
          {state === 'alert' && <Circle cx={86} cy={70} r={3} fill={C.paper} />}
          {state === 'drill' && <Circle cx={22} cy={30} r={9} stroke={C.paper} strokeWidth="3" fill="none" />}
          {state === 'home' && <Path d="M20 82 h60 v10 h-60 z" fill={C.moss} />}
        </>
      )}
    </Svg>
  )
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    gap: 8,
    minHeight: 56,
    paddingBottom: 8,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.coalDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barTitle: {
    color: C.ash,
    fontFamily: F.uiBold,
    fontSize: 17,
    flexShrink: 1,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  h1: { textAlign: 'center', color: C.text, fontFamily: F.uiBold, fontSize: 30, letterSpacing: -1.2, lineHeight: 35 },
  h2: { color: C.text, fontFamily: F.uiBold, fontSize: 19, lineHeight: 25 },
  p: { color: C.text, fontFamily: F.ui, fontSize: 17, lineHeight: 24 },
  muted: { color: C.ash, fontFamily: F.ui, fontSize: 14, lineHeight: 20 },
  hero: { color: C.text, fontFamily: F.uiBold, letterSpacing: -2, fontSize: 44, lineHeight: 52 },
  address: { color: C.text, fontFamily: F.ui, fontSize: 14 },
  card: { borderRadius: 20, padding: 18, borderWidth: 1, gap: 8 },
  btn: { minHeight: 56, borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnText: { textAlign: 'center', paddingVertical: 8, fontFamily: F.uiBold, fontSize: 17 },
  attr: {
    backgroundColor: C.coalDeep,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'stretch',
  },
  attrText: { color: C.ash, fontFamily: F.ui, fontSize: 12 },
})
