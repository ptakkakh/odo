import { Companion } from '@/snitch/Companion'
import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Text } from '@/snitch/Typography'

import type { Canary } from '@/snitch/api'
import { feel } from '@/snitch/feedback'
import { Intro } from '@/snitch/Intro'
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated'

import { spotLabel } from '@/snitch/spots'
import { introComplete, onboarded } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, short } from '@/snitch/ui'
import { errorText, isCancel, useWallet } from '@/snitch/wallet'
import { hhmm, useCanaries } from '@/snitch/watch'
import { Icon, Workspace } from '@/snitch/Workspace'

function status(c: Canary) {
  switch (c.state) {
    case 'used':
      return 'Used · ' + hhmm(c)
    case 'visited':
      return 'Deposit'
    case 'in_place':
      return 'Active'
    default:
      return 'Pending'
  }
}
export default function Home() {
  const w = useWallet()
  const q = useCanaries()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [explore, setExplore] = useState(introComplete)
  const { height } = useWindowDimensions()
  if (!onboarded()) return <Redirect href="/welcome" />
  const list = q.data?.canaries ?? []
  const drill = w.mode === 'drill'
  const rows = list.filter((c) => Boolean(c.demo) === drill)
  const alarm = list.find((c) => !c.demo && c.state === 'used') ?? rows.find((c) => c.state === 'used')

  const ink = C.text
  const muted = C.ash
  const active = rows.filter((c) => c.state === 'in_place').length
  const visited = rows.some((c) => c.state === 'visited')
  const empty = !rows.length
  const sync = q.data?.checkedAt
  const connect = async () => {
    setErr('')
    setBusy(true)
    try {
      await w.connect()
    } catch (e) {
      if (!isCancel(e)) setErr(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  if (!w.address && !drill && empty && !alarm && !explore) {
    return <Intro onFinish={() => setExplore(true)} />
  }
  const checking = !!w.address && !drill && q.isPending
  const failed = !!w.address && !drill && q.isError
  const title = alarm
    ? alarm.demo
      ? 'Test alert'
      : 'Decoy used'
    : visited
      ? 'Deposit detected'
      : active
        ? 'Odo is watching.'
        : !empty
          ? 'Waiting for funding'
          : drill
            ? 'Try a practice alert'
            : checking
              ? 'Checking your decoys…'
              : failed
                ? 'Sync unavailable'
                : w.address
                  ? 'Create your first decoy'
                  : 'Set up your lookout'
  const description = alarm
    ? spotLabel(alarm.spot) + ' · ' + hhmm(alarm)
    : visited
      ? 'A decoy received a deposit. Check the location below.'
      : !empty
        ? failed
          ? 'Sync unavailable. Status may be outdated.'
          : 'Keep Odo open to receive alerts.'
        : drill
          ? 'See what happens when someone uses a test decoy. This exercise runs on Devnet.'
          : checking
            ? 'Looking for existing locations.'
            : failed
              ? 'Reconnect to check your existing locations.'
              : w.address
                ? 'Choose where to leave a decoy backup. Odo will alert you if someone uses it.'
                : 'Connect your wallet, then create a decoy to watch for leaks.'
  const add = () => router.push(drill ? '/judge' : '/plant')
  return (
    <Workspace tab="Watch">
      <Animated.View
        entering={FadeInUp.duration(320).reduceMotion(ReduceMotion.System)}
        style={{ flexGrow: empty && !alarm ? 1 : 0, alignItems: 'center', justifyContent: 'center', gap: 10 }}
      >
        {!alarm && <Companion height={empty ? Math.min(height * 0.28, 270) : 135} />}
        <Text
          accessibilityRole="header"
          style={{
            color: alarm ? C.ember : ink,
            fontFamily: F.uiBold,
            fontSize: 31,
            letterSpacing: -1.3,
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          style={{ color: muted, fontFamily: F.ui, fontSize: 17, lineHeight: 24, textAlign: 'center', maxWidth: 360 }}
        >
          {description}
        </Text>
      </Animated.View>
      {empty && !alarm && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[0, 1].map((i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 5,
                  borderRadius: 5,
                  backgroundColor: i === 0 || w.address ? C.paper : C.line,
                }}
              />
            ))}
          </View>
          {['Connect wallet', drill ? 'Simulate an alert' : 'Create a decoy'].map((label, i) => {
            const done = i === 0 && !!w.address
            const current = i === (w.address ? 1 : 0)
            return (
              <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 38 }}>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: current ? C.paper : done ? '#DAEDDC' : C.coalDeep,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontFamily: F.uiBold, color: ink }}>{done ? '✓' : i + 1}</Text>
                </View>
                <Text style={{ flex: 1, fontFamily: F.uiBold, color: current ? ink : muted, fontSize: 16 }}>
                  {done ? 'Wallet connected' : label}
                </Text>
                {done && w.address && <Text style={{ color: muted, fontFamily: F.ui }}>{short(w.address, 4)}</Text>}
              </View>
            )
          })}
        </View>
      )}
      {!!err && (
        <Text accessibilityRole="alert" style={{ color: C.ember }}>
          {err}
        </Text>
      )}
      {alarm ? (
        <Button testID="review" onPress={() => router.push(`/alarm/${alarm.address}`)}>
          Review alert →
        </Button>
      ) : failed ? (
        <Button onPress={() => void q.refetch()}>Retry sync</Button>
      ) : empty && !checking ? (
        !w.address ? (
          <Button testID="connect" disabled={!w.ready} busy={busy} onPress={connect}>
            Connect with Seeker →
          </Button>
        ) : (
          <Button testID="plant" onPress={add}>
            {drill ? 'Continue demo →' : 'Choose location →'}
          </Button>
        )
      ) : null}
      {!empty && (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: ink, fontFamily: F.uiBold, fontSize: 21 }}>Locations</Text>
            {!alarm && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add decoy"
                testID="plant"
                style={{ padding: 12, marginRight: -12 }}
                onPress={() => {
                  feel()
                  add()
                }}
              >
                <Icon name="plus" color={ink} />
              </Pressable>
            )}
          </View>
          {rows.map((c) => (
            <Pressable
              accessibilityRole="button"
              key={c.address}
              testID={'canary-' + c.no}
              onPress={() => {
                feel()
                router.push(c.state === 'used' ? `/alarm/${c.address}` : `/canary/${c.address}`)
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                minHeight: 62,
                borderBottomWidth: 1,
                borderColor: C.line,
              }}
            >
              <Icon name={c.spot === 'gallery' ? 'gallery' : c.spot === 'email' ? 'email' : 'notes'} color={ink} />
              <Text style={{ flex: 1, color: ink, fontFamily: F.uiBold, fontSize: 17 }}>{spotLabel(c.spot)}</Text>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: c.state === 'used' ? '#EC5945' : c.state === 'in_place' ? '#11B987' : '#E3A435',
                }}
              />
              <Text style={{ color: muted, fontFamily: F.ui }}>{status(c)}</Text>
              <Icon name="next" size={16} color={ink} />
            </Pressable>
          ))}
          <Text style={{ marginTop: 16, color: muted, fontFamily: F.ui }}>
            {sync ? 'Last check · ' + new Date(sync).toTimeString().slice(0, 5) : 'Waiting for sync'}
          </Text>
        </View>
      )}
    </Workspace>
  )
}
