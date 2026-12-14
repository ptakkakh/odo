import { HoldButton } from '@/snitch/HoldButton'
// The safe wallet: another wallet of the owner's, saved in the Android
// Keystore. It is the only place an evacuation can send money.
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text, TextInput } from '@/snitch/Typography'

import { getVault, setVault, type Vault } from '@/snitch/storage'
import { feedback } from '@/snitch/feedback'
import { C, F } from '@/snitch/theme'
import { Button, ErrorBox, H1, Muted, P } from '@/snitch/ui'
import { Icon, usePalette, Workspace } from '@/snitch/Workspace'
import { useWallet } from '@/snitch/wallet'
import { useCanaries } from '@/snitch/watch'

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export default function VaultScreen() {
  const { ink, muted, field } = usePalette()
  const w = useWallet()
  const q = useCanaries()
  const [showAddress, setShowAddress] = useState(false)
  const [editing, setEditing] = useState(false)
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
    feedback('chime')
    setShowAddress(false)
    setEditing(false)
    setSaved(v)
    setAddr('')
  }

  return (
    <Workspace tab="Vault">
      <View style={{ alignSelf: 'center', padding: 18, borderRadius: 38, backgroundColor: '#FFF0AE' }}>
        <Icon name="Vault" size={34} color={C.text} />
      </View>
      <H1 style={{ color: ink, fontSize: 30, letterSpacing: -1.2, textAlign: 'center' }}>Safe wallet</H1>
      <P style={{ color: muted, textAlign: 'center', fontSize: 17, lineHeight: 24 }}>
        Choose a separate wallet with an offline backup as your rescue destination.
      </P>
      {saved && (
        <View style={st.walletCard}>
          <View style={st.cardTop}>
            <View style={st.walletMark}>
              <Icon name="Vault" size={22} color={C.text} />
            </View>
            <Text style={st.cardLabel}>Rescue destination</Text>
          </View>
          <View style={{ gap: 5 }}>
            <Text style={st.name}>{saved.name}</Text>
            <Text style={st.addr}>
              {saved.address.slice(0, 4)} ···· {saved.address.slice(-4)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showAddress }}
            onPress={() => setShowAddress(!showAddress)}
            style={st.addressToggle}
          >
            <Text style={st.toggleText}>{showAddress ? 'Hide full address' : 'View full address'}</Text>
            <Icon name="next" size={16} color={C.paper} />
          </Pressable>
          {showAddress && (
            <View style={st.addressPanel}>
              <Text selectable style={st.fullAddress}>
                {saved.address}
              </Text>
              <Muted style={{ color: '#CFD9CD' }}>Compare the full address with your wallet app before using it.</Muted>
            </View>
          )}
        </View>
      )}
      {saved && !editing ? (
        <Pressable onPress={() => setEditing(true)}>
          <Text style={{ color: ink, fontFamily: F.uiBold, paddingVertical: 14 }}>Change destination</Text>
        </Pressable>
      ) : (
        <>
          <Text style={{ color: ink, fontFamily: F.uiBold }}>Wallet name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Hardware wallet"
            placeholderTextColor={C.shale}
            style={[st.input, field]}
          />
          <Text style={{ color: ink, fontFamily: F.uiBold }}>Destination address</Text>
          <View>
            <TextInput
              testID="vault-address"
              value={addr}
              onChangeText={(value) => {
                setAddr(value)
                setErr(null)
              }}
              placeholder="Solana address"
              placeholderTextColor={C.shale}
              autoCapitalize="none"
              autoCorrect={false}
              style={[st.input, field, { fontFamily: F.ui, paddingRight: 82, minHeight: 56 }]}
            />
            <Pressable
              style={{ position: 'absolute', right: 0, padding: 18 }}
              onPress={async () => setAddr((await Clipboard.getStringAsync()).trim())}
            >
              <Text style={{ color: ink, fontFamily: F.uiBold }}>Paste</Text>
            </Pressable>
          </View>
          <ErrorBox error={err} />
          {saved ? (
            <HoldButton
              key={addr + ':' + name}
              testID="vault-save"
              disabled={!addr.trim()}
              onConfirm={save}
              label="replace safe wallet"
            />
          ) : (
            <Button testID="vault-save" disabled={!addr.trim()} onPress={save}>
              Save safe wallet
            </Button>
          )}
        </>
      )}
      <Pressable
        testID="plan"
        style={{
          borderTopWidth: 1,
          borderColor: field.borderColor,
          paddingVertical: 20,
          flexDirection: 'row',
          gap: 12,
        }}
        onPress={() => router.push(w.mode === 'drill' ? '/plan?drill=1' : '/plan')}
      >
        <Icon name="wallet" color={ink} />
        <Text style={{ flex: 1, fontFamily: F.uiBold, color: ink, fontSize: 17 }}>Rescue plan</Text>
        <Icon name="next" color={ink} />
      </Pressable>
    </Workspace>
  )
}

const st = StyleSheet.create({
  input: {
    backgroundColor: C.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    color: C.text,
    fontFamily: F.ui,
    fontSize: 15,
    padding: 12,
  },
  walletCard: { backgroundColor: '#22382C', borderRadius: 26, padding: 22, gap: 18 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  walletMark: {
    backgroundColor: C.paper,
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { flex: 1, color: '#CFD9CD', fontFamily: F.uiBold, fontSize: 15 },
  addressToggle: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: '#63796A',
    paddingTop: 14,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleText: { color: C.paper, fontFamily: F.uiBold, fontSize: 15, flexShrink: 1 },
  addressPanel: { backgroundColor: '#17291F', padding: 12, borderRadius: 12, gap: 8 },
  fullAddress: { color: C.white, fontFamily: F.ui, fontSize: 16 },
  name: { color: C.white, fontFamily: F.uiBold, fontSize: 24 },
  addr: { color: C.white, fontFamily: F.ui, fontSize: 21, letterSpacing: 1.4 },
})
