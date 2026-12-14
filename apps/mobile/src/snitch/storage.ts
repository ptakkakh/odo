// What stays on this phone. The safe wallet's address lives in the Android
// Keystore (expo-secure-store); preferences and the onboarding answers in
// MMKV. A canary's phrase is never stored anywhere.
import * as SecureStore from 'expo-secure-store'
import { createMMKV } from 'react-native-mmkv'

import type { SpotId } from './spots'

export const storage = createMMKV({ id: 'snitchword' })

/** A random id made on first start; the Worker limits requests per install. */
export function installId(): string {
  let id = storage.getString('install-id')
  if (!id) {
    const b = new Uint8Array(16)
    crypto.getRandomValues(b)
    b[6] = (b[6] & 0x0f) | 0x40
    b[8] = (b[8] & 0x3f) | 0x80
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
    id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
    storage.set('install-id', id)
  }
  return id
}

// ---- onboarding: where the real phrase is (or was) kept

export type Hideout = { spot: SpotId; realWasThere: boolean | 'unknown' }

export const introComplete = () => storage.getBoolean('intro-complete') === true
export const completeIntro = () => storage.set('intro-complete', true)
export const onboarded = () => storage.getBoolean('onboarded') === true
export const setOnboarded = () => storage.set('onboarded', true)

export function hideouts(): Hideout[] {
  return JSON.parse(storage.getString('hideouts') ?? '[]') as Hideout[]
}
export function saveHideouts(list: Hideout[]) {
  storage.set('hideouts', JSON.stringify(list))
}
/** Evacuate shows only where a real phrase once was, or when the owner does not know. */
export function realWasThere(spot: string): boolean {
  const h = hideouts().find((x) => x.spot === spot)
  return h ? h.realWasThere !== false : true
}

// ---- the safe wallet: only this phone decides where money goes

const VAULT_KEY = 'safe-wallet'
const VAULT_DEMO_KEY = 'safe-wallet-demo'

export type Vault = { address: string; name: string }

export async function getVault(demo = false): Promise<Vault | null> {
  const raw = await SecureStore.getItemAsync(demo ? VAULT_DEMO_KEY : VAULT_KEY)
  return raw ? (JSON.parse(raw) as Vault) : null
}
export async function setVault(v: Vault, demo = false) {
  await SecureStore.setItemAsync(demo ? VAULT_DEMO_KEY : VAULT_KEY, JSON.stringify(v))
}

// ---- session with the Worker

export const getSession = () => SecureStore.getItemAsync('session')
export const setSession = (s: string | null) => (s ? SecureStore.setItemAsync('session', s) : SecureStore.deleteItemAsync('session'))

// ---- canaries seen as used, so an alarm fires once per canary

export function alarmed(): string[] {
  return JSON.parse(storage.getString('alarmed') ?? '[]') as string[]
}
export function markAlarmed(address: string) {
  storage.set('alarmed', JSON.stringify([address, ...alarmed()].slice(0, 100)))
}

export type Mode = 'live' | 'drill'
export const mode = (): Mode => (storage.getString('mode') as Mode) ?? 'live'
export const setMode = (m: Mode) => storage.set('mode', m)
