// Polls the Worker for this phone's canaries every 3 s while the app is open.
// The Worker reads the chain on each poll, so this works on an emulator with
// no push service. A canary seen as used fires the alarm once.
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { type Canary, listCanaries } from './api'
import { feedback } from './feedback'
import { notifyUsed } from './notify'
import { spotLabel } from './spots'
import { alarmed, markAlarmed, storage } from './storage'

export const hhmm = (c: Canary) => {
  const t = c.used?.blockTime ? new Date(c.used.blockTime * 1000) : new Date(c.used?.detectedAt ?? Date.now())
  return t.toTimeString().slice(0, 5)
}

export function useCanaries() {
  const q = useQuery({
    queryKey: ['canaries'],
    queryFn: listCanaries,
    refetchInterval: () => (AppState.currentState === 'active' ? 3000 : false),
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    const list = q.data?.canaries ?? []
    const seen = alarmed()
    // Screens share the query. Only signal each deposit once, and let alarms take priority.
    let visited = false
    for (const c of list) {
      if (c.state !== 'visited' || !c.visit || AppState.currentState !== 'active') continue
      const key = 'visit-' + c.address
      if (storage.getString(key) === c.visit.sig) continue
      storage.set(key, c.visit.sig)
      visited = true
    }
    for (const c of list) {
      if (c.state !== 'used' || seen.includes(c.address)) continue
      markAlarmed(c.address)
      void notifyUsed(c.no, spotLabel(c.spot), hhmm(c), c.address, Boolean(c.demo)).catch(() => feedback('notice'))
      router.push(`/alarm/${c.address}`)
      return
    }
    if (visited) feedback('notice')
  }, [q.data])

  return q
}
