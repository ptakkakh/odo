// The safe wallet: another wallet of the owner's, saved in the Android
// Keystore. It is the only place an evacuation can send money.
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput } from 'react-native'

import { getVault, setVault, type Vault } from '@/snitch/storage'
import { C, F } from '@/snitch/theme'
import { Button, Card, ErrorBox, H1, Muted, P, Screen } from '@/snitch/ui'
import { useWallet } from '@/snitch/wallet'
import { useCanaries } from '@/snitch/watch'

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export default function VaultScreen() {
  const w = useWallet()
  const q = useCanaries()
  const [saved, setSaved] = useState<Vault | null>(null)
  const [addr, setAddr] = useState('')
  const [name, setName] = useState('My safe wallet')
  const [err, setErr] = useState<unknown>(null)

  useEffect(() => {
    void getVault().then(setSaved)
  }, [])

  const save = async () => {
    setErr(null)
    const a = addr.trim()
    if (!B58.test(a)) return setErr(new Error('That is not a Solana address.'))
    if (a === w.address) return setErr(new Error('That is the wallet you would be moving. Use a different wallet.'))
    if (q.data?.canaries.some((c) => c.address === a)) return setErr(new Error('That is one of your canaries.'))
    const v = { address: a, name: name.trim() || 'My safe wallet' }
    await setVault(v)
    setSaved(v)
    setAddr('')
  }

  return (
    <Screen back mode={w.mode} title="Safe wallet">
      <H1>Where your money goes in an emergency</H1>
      <P>Use a wallet whose phrase has never been in a photo, a note or an email: a hardware wallet, or a new Seed Vault wallet written only on paper.</P>
      {saved && (
        <Card tone="moss">
          <Muted style={{ color: '#D7E6DA' }}>Saved on this phone</Muted>
          <Text style={st.name}>{saved.name}</Text>
          <Text style={st.addr}>
            {saved.address.slice(0, 4)} … {saved.address.slice(-4)}
          </Text>
          <Muted style={{ color: '#D7E6DA' }}>Compare the first 4 and last 4 characters with the wallet app before you rely on it.</Muted>
        </Card>
      )}
      <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={C.shale} style={st.input} />
      <TextInput
        testID="vault-address"
        value={addr}
        onChangeText={setAddr}
        placeholder="Safe wallet address"
        placeholderTextColor={C.shale}
        autoCapitalize="none"
        autoCorrect={false}
        style={[st.input, { fontFamily: F.mono }]}
      />
      <Button kind="ghost" onPress={async () => setAddr((await Clipboard.getStringAsync()).trim())}>
        Paste
      </Button>
      <ErrorBox error={err} />
      <Button testID="vault-save" disabled={!addr.trim()} onPress={save}>
        {saved ? 'Replace safe wallet' : 'Save safe wallet'}
      </Button>
      {saved && (
        <Button kind="ghost" onPress={() => router.back()}>
          Done
        </Button>
      )}
    </Screen>
  )
}

const st = StyleSheet.create({
  input: { backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.line, color: C.text, fontFamily: F.ui, fontSize: 15, padding: 12 },
  name: { color: C.white, fontFamily: F.uiBold, fontSize: 18 },
  addr: { color: C.white, fontFamily: F.mono, fontSize: 22 },
})
