import { Companion } from '@/snitch/Companion'
import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import { Text } from '@/snitch/Typography'
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg'

import { feedback, feel } from './feedback'
import { SpotIcon } from './SpotIcon'
import { SPOTS, type SpotId } from './spots'
import { completeIntro, hideouts, saveHideouts, setOnboarded } from './storage'
import { F } from './theme'
import { errorText, isCancel, useWallet, walletAvailable } from './wallet'
import { BackIcon } from './BackIcon'

const ink = '#161714'
const yellow = '#FFD128'
const labels = ['Get started', 'Choose locations', 'Continue', 'Connect with Seeker']
const names: Record<SpotId, string> = {
  gallery: 'Photo gallery',
  notes: 'Notes',
  email: 'Email or drafts',
  messenger: 'Telegram',
  cloud: 'Cloud storage',
  computer: 'Computer',
  paper: 'Paper only',
}

export function Intro({ onFinish }: { onFinish: () => void }) {
  const inset = useSafeAreaInsets()
  const { height, width } = useWindowDimensions()
  const w = useWallet()
  const focused = useIsFocused()
  const reduced = useReducedMotion()
  const [page, setPage] = useState(0)
  const [backward, setBackward] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<SpotId[]>(() =>
    hideouts()
      .filter((h) => h.realWasThere === true)
      .map((h) => h.spot),
  )
  const [available, setAvailable] = useState<boolean | null>(null)
  const missing = page === 3 && !w.address && available === false
  useEffect(() => {
    if (page !== 3 || !focused || !w.ready || w.address) return
    let current = true
    const refresh = () => {
      void walletAvailable()
        .then((value) => {
          if (current) setAvailable(value)
        })
        .catch((e) => {
          if (current) setError(errorText(e))
        })
    }
    refresh()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh()
    })
    return () => {
      current = false
      sub.remove()
    }
  }, [page, focused, w.ready, w.address])
  const paper = picked.includes('paper')
  const disabled = busy || (page === 3 && !w.ready)
  const size = Math.min(width * 0.92, height * 0.43, 410)
  const go = (next: number) => {
    if (busy) return
    setError('')
    setBackward(next < page)
    setPage(next)
    feedback()
  }
  useEffect(() => {
    if (!focused || !page) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) {
        setError('')
        setBackward(true)
        setPage(page - 1)
      }
      return true
    })
    return () => sub.remove()
  }, [focused, page, busy])
  const toggle = (id: SpotId) => {
    feel()
    setPicked((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : id === 'paper'
          ? ['paper']
          : [...prev.filter((x) => x !== 'paper'), id],
    )
  }
  const finish = () => {
    saveHideouts(picked.map((spot) => ({ spot, realWasThere: true })))
    setOnboarded()
    completeIntro()
    feedback('chime')
    onFinish()
  }
  const retry = async () => {
    setBusy(true)
    setError('')
    try {
      const found = await walletAvailable()
      setAvailable(found)
      if (!found) setError('Still no compatible wallet found.')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const next = async () => {
    if (page < 3) {
      go(page + 1)
      return
    }
    setError('')
    setBusy(true)
    try {
      if (!w.address) await w.connect()
      finish()
    } catch (e) {
      if (!isCancel(e)) setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  const title = [
    'Meet Odo.',
    'How a decoy works.',
    'Where have you kept\nyour seed phrase?',
    missing ? 'Explore Odo' : paper ? 'Keep it offline.' : 'Your next step.',
  ][page]
  const body = [
    'Your wallet’s lookout. Odo alerts you when someone uses a decoy backup.',
    'A decoy looks like a real backup. If someone uses it to sign a transaction, Odo leaves the perch. Keep the app open for alerts.',
    'Select all that apply, including past copies. Only the location type is shared when you register a decoy.',
    missing
      ? 'No compatible wallet found. You can explore now and connect a Solana wallet later to activate a decoy.'
      : paper
        ? 'Keep your original on paper. Connect your wallet to set up a separate decoy.'
        : 'Keep the real phrase offline. Replace digital copies with decoys so you can tell which location leaked.',
  ][page]
  const transition = backward ? FadeInLeft : FadeInRight
  return (
    <View style={[s.root, { paddingTop: inset.top + 10, paddingBottom: inset.bottom + 12 }]}>
      {focused && <StatusBar style="dark" />}
      <View style={s.header}>
        <View style={s.logo}>
          <Svg width={27} height={27} viewBox="0 0 24 24">
            <Path fill={ink} d="M1 21l5-8C7 3 17 1 20 8l3 2-3 1q-2 8-11 7l-6 4z" />
            <Path stroke={yellow} strokeWidth={2} d="M15 8h2" />
          </Svg>
        </View>
        <Text style={s.brand}>Odo</Text>
        {page > 0 && <Text style={s.count}>{page + 1} / 4</Text>}
      </View>
      <View style={s.progress}>
        {labels.map((label, i) => (
          <View key={label} style={s.track}>
            {i <= page && (
              <Animated.View entering={FadeIn.duration(320).reduceMotion(ReduceMotion.System)} style={s.fill} />
            )}
          </View>
        ))}
      </View>
      <ScrollView key={page} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View
          entering={reduced ? undefined : (page === 0 && !backward ? FadeInUp : transition).duration(310)}
          style={[s.stage, page === 2 && { justifyContent: 'flex-start' }]}
        >
          {page !== 2 && (
            <View style={{ alignItems: 'center', justifyContent: 'center', height: page === 3 ? size * 0.67 : size }}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                  <RadialGradient id="sun" cx="50%" cy="55%" rx="50%" ry="47%">
                    <Stop offset="0" stopColor="#FFE595" stopOpacity={0.72} />
                    <Stop offset="1" stopColor="#FFE595" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Ellipse cx="50%" cy="55%" rx="50%" ry="47%" fill="url(#sun)" />
              </Svg>
              <Companion
                halo={false}
                lock={page !== 0}
                height={size * (page === 0 ? 0.95 : page === 3 ? 0.65 : 0.92)}
              />
            </View>
          )}
          <Animated.View entering={reduced ? undefined : FadeIn.delay(90).duration(280)} style={{ gap: 11 }}>
            <Text accessibilityRole="header" style={[s.title, page === 0 && s.hero]}>
              {title}
            </Text>
            <Text style={s.body}>{body}</Text>
          </Animated.View>
          {page === 2 && (
            <View style={{ marginTop: 16 }}>
              {SPOTS.map(({ id }) => {
                const checked = picked.includes(id)
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    testID={'spot-' + id}
                    onPress={() => toggle(id)}
                    style={s.option}
                  >
                    <SpotIcon id={id} />
                    <Text style={s.label}>{names[id]}</Text>
                    <View style={[s.box, checked && { backgroundColor: yellow, borderColor: yellow }]}>
                      {checked && (
                        <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}>
                          <Svg width={16} height={16}>
                            <Path d="M3 8l3 3 7-7" stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
                          </Svg>
                        </Animated.View>
                      )}
                    </View>
                  </Pressable>
                )
              })}
            </View>
          )}
          {page === 3 && <Text style={s.summary}>{picked.map((id) => names[id]).join('  ·  ')}</Text>}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
        </Animated.View>
      </ScrollView>
      <View style={s.actions}>
        {page > 0 && (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => go(page - 1)}
            style={s.back}
          >
            <BackIcon />
          </Pressable>
        )}
        <Pressable
          testID={missing ? 'explore' : ['welcome-next', 'explain-next', 'where-next', 'connect'][page]}
          accessibilityRole="button"
          disabled={disabled}
          onPress={missing ? finish : next}
          style={({ pressed }) => [s.action, { backgroundColor: disabled ? '#E7E6DF' : pressed ? '#EDBF00' : yellow }]}
        >
          {busy ? (
            <ActivityIndicator color={ink} />
          ) : (
            <>
              <Text style={s.cta}>
                {missing ? 'Explore without a wallet' : page === 3 && w.address ? 'Open Watch' : labels[page]}
              </Text>
              <Svg width={22} height={22}>
                <Path
                  d="M3 11h16m-7-7 7 7-7 7"
                  stroke={ink}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </>
          )}
        </Pressable>
      </View>
      {page === 1 || page === 2 || (page === 3 && !w.address) ? (
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          onPress={() =>
            page === 1 ? router.push('/judge') : page === 2 ? (setPicked([]), go(3)) : missing ? retry() : finish()
          }
          style={s.note}
        >
          <Text style={s.link}>
            {page === 1
              ? 'Try the 90-second demo'
              : page === 2
                ? 'Skip for now'
                : missing
                  ? 'Check for a wallet again'
                  : 'Explore without a wallet'}
          </Text>
        </Pressable>
      ) : (
        <View style={s.note}>
          <Text style={s.caption}>We never ask for your seed phrase.</Text>
        </View>
      )}
    </View>
  )
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAF6', paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  logo: {
    backgroundColor: yellow,
    borderRadius: 11,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { flex: 1, fontSize: 24, letterSpacing: -1.1, color: ink, fontFamily: F.uiBold },
  count: { fontSize: 14, fontFamily: F.ui, color: '#53534D', marginRight: __DEV__ ? 48 : 0 },
  progress: { flexDirection: 'row', gap: 6, marginVertical: 16 },
  track: { backgroundColor: '#E5E5DC', height: 5, borderRadius: 5, flex: 1 },
  fill: { flex: 1, borderRadius: 5, backgroundColor: yellow },
  scroll: { flexGrow: 1, paddingVertical: 10 },
  stage: { flexGrow: 1, justifyContent: 'center', gap: 14 },
  title: { fontFamily: F.uiBold, fontSize: 30, lineHeight: 34, color: ink, textAlign: 'center', letterSpacing: -1.2 },
  hero: { fontSize: 42, lineHeight: 48, letterSpacing: -2 },
  body: { color: '#545750', fontFamily: F.ui, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  option: {
    minHeight: 51,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#D6D7CC',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  label: { fontSize: 16, color: ink, fontFamily: F.uiBold, flex: 1 },
  box: {
    width: 23,
    height: 23,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#ACADA4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { textAlign: 'center', fontFamily: F.uiBold, color: ink, fontSize: 16 },
  error: { fontFamily: F.ui, color: '#9B2E18', fontSize: 15, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 10 },
  back: { width: 56, borderRadius: 17, backgroundColor: '#EDEDE6', alignItems: 'center', justifyContent: 'center' },
  action: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 56,
    borderRadius: 17,
    paddingHorizontal: 12,
  },
  cta: { color: ink, fontFamily: F.uiBold, fontSize: 17, flexShrink: 1 },
  note: { alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  caption: { color: '#62645E', fontFamily: F.ui, fontSize: 14 },
  link: { fontFamily: F.uiBold, fontSize: 15, color: ink },
})
