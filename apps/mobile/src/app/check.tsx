// Check an address before paying it, or a token before buying it. Three
// sources: Odo's registry of emptied decoys (the only source of STOP),
// CoinGecko's wallet transfers and trades as dry facts, and the addresses you
// paid before (address poisoning).
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Text, TextInput } from '@/snitch/Typography'

import { coingecko, lookupAddress } from '@/snitch/api'
import {
  checkVerdict,
  diffPositions,
  fakeOf,
  lookalike,
  type TokenInfo,
  type Trade,
  type Transfer,
  walletFacts,
} from '@/snitch/facts'
import { C, F } from '@/snitch/theme'
import { Attribution, Button, Card, ErrorBox, H1, Muted, P } from '@/snitch/ui'
import { Icon, usePalette, Workspace } from '@/snitch/Workspace'
import { useWallet } from '@/snitch/wallet'

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
type List<T> = { data: { attributes: T }[] }

// CoinGecko wants from and to together, at most 30 days apart, never in the future.
const since = () => {
  const to = Math.floor(Date.now() / 60_000) * 60 - 60
  return `${to - 30 * 86_400 + 60}&to=${to}`
}

export default function Check() {
  const { ink, muted } = usePalette()
  const w = useWallet()
  const [addr, setAddr] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const [out, setOut] = useState<{
    verdict: ReturnType<typeof checkVerdict>
    token?: { fake: string | null; info: TokenInfo }
    like?: string | null
    at?: string
  } | null>(null)

  const run = async () => {
    const a = addr.trim()
    setErr(null)
    setOut(null)
    if (!B58.test(a)) return setErr(new Error('That is not a Solana address.'))
    setBusy(true)
    try {
      // A token mint? CoinGecko knows it by its info.
      const info = await coingecko<{ data: { attributes: TokenInfo } }>(
        `onchain/networks/solana/tokens/${a}/info`,
      ).catch(() => null)
      if (info) {
        const t = info.data.data.attributes
        const fake = fakeOf({ ...t, address: a })
        setOut({
          verdict: {
            level: fake ? 'stop' : 'clear',
            word: fake ? `NOT THE REAL ${fake}` : 'A TOKEN',
            lines: [
              `${t.name ?? 'Unnamed'} (${t.symbol ?? '?'})`,
              ...(fake ? [`The real ${fake} is a different mint. This one only uses the name.`] : []),
              ...(t.mint_authority ? ['Its creator can still mint more.'] : []),
              ...(t.freeze_authority ? ['Its creator can freeze holders.'] : []),
            ],
          },
          token: { fake, info: t },
          at: info.fetched_at,
        })
        return
      }
      const day = since()
      const [reg, inbound, outbound, trades, mine] = await Promise.all([
        lookupAddress(a),
        coingecko<List<Transfer>>(
          `onchain/networks/solana/wallets/${a}/transfers?direction=in&from=${day}&per_page=100`,
        ).catch(() => null),
        coingecko<List<Transfer>>(
          `onchain/networks/solana/wallets/${a}/transfers?direction=out&from=${day}&per_page=100`,
        ).catch(() => null),
        coingecko<List<Trade>>(`onchain/networks/solana/wallets/${a}/trades?per_page=100`).catch(() => null),
        w.address
          ? coingecko<List<Transfer>>(
              `onchain/networks/solana/wallets/${w.address}/transfers?direction=out&per_page=100`,
            ).catch(() => null)
          : Promise.resolve(null),
      ])
      const facts =
        inbound || outbound
          ? walletFacts(
              a,
              (inbound?.data.data ?? []).map((x) => x.attributes),
              (outbound?.data.data ?? []).map((x) => x.attributes),
              (trades?.data.data ?? []).map((x) => x.attributes),
            )
          : null
      const known = [...new Set((mine?.data.data ?? []).map((x) => x.attributes.to_address))]
      const like = lookalike(a, known)
      setOut({ verdict: checkVerdict({ registry: reg, facts, lookalikeOf: like }), like, at: inbound?.fetched_at })
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  const color = out?.verdict.level === 'stop' ? C.ember : out?.verdict.level === 'careful' ? C.canary : C.moss

  return (
    <Workspace tab="Check">
      <View style={st.intro}>
        <View style={{ alignSelf: 'center', padding: 18, borderRadius: 38, backgroundColor: '#FFF0AE' }}>
          <Icon name="Check" size={34} color={C.text} />
        </View>
        <H1 style={{ color: ink, fontSize: 30, letterSpacing: -1.2, textAlign: 'center' }}>Check an address</H1>
        <Muted style={{ color: muted, textAlign: 'center', fontSize: 17, lineHeight: 24 }}>
          Review a Solana wallet or token before sending funds.
        </Muted>
      </View>
      <Card style={st.form}>
        <Text style={st.label}>Solana address</Text>
        <View style={st.field}>
          <TextInput
            editable={!busy}
            testID="check-address"
            value={addr}
            onChangeText={(value) => {
              setAddr(value)
              setErr(null)
              setOut(null)
            }}
            accessibilityLabel="Wallet address or token mint"
            placeholder="Wallet address or token mint"
            selectionColor={C.ochre}
            placeholderTextColor={C.shale}
            autoCapitalize="none"
            autoCorrect={false}
            style={st.input}
          />
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            style={st.paste}
            onPress={async () => {
              setOut(null)
              setErr(null)
              setAddr((await Clipboard.getStringAsync()).trim())
            }}
          >
            <Text style={{ color: ink, fontFamily: F.uiBold }}>Paste</Text>
          </Pressable>
        </View>
        <Button testID="check-run" disabled={!addr.trim()} busy={busy} onPress={run}>
          Check address
        </Button>
      </Card>
      <ErrorBox error={err} />
      {out && (
        <>
          <Card style={{ borderColor: color, borderWidth: 1 }}>
            <Text
              style={[
                st.word,
                {
                  color: out.verdict.level === 'careful' ? C.ochre : out.verdict.level === 'stop' ? C.ember : C.moss,
                },
              ]}
            >
              {out.verdict.word}
            </Text>
            {out.verdict.lines.map((l, i) => (
              <P key={i}>{l}</P>
            ))}
          </Card>
          {out.like && (
            <Card>
              <Muted>Different characters, highlighted:</Muted>
              <Text style={st.address}>
                {addr
                  .trim()
                  .split('')
                  .map((ch, i) => (
                    <Text
                      key={i}
                      style={
                        diffPositions(addr.trim(), out.like!).includes(i) ? { color: C.ember, fontFamily: F.ui } : null
                      }
                    >
                      {ch}
                    </Text>
                  ))}
              </Text>
              <Text style={[st.address, { color: C.ash }]}>{out.like}</Text>
            </Card>
          )}
          <Muted style={{ color: muted }}>
            Facts, not a guarantee. Odo says STOP only when its own decoys were emptied into this address.
          </Muted>
          <Attribution at={out.at} />
        </>
      )}
    </Workspace>
  )
}

const st = StyleSheet.create({
  intro: { gap: 10, paddingVertical: 8, paddingHorizontal: 10 },
  form: { gap: 12, marginTop: 4 },
  label: { color: C.text, fontFamily: F.uiBold, fontSize: 16 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: C.canvas,
  },
  input: { flex: 1, minWidth: 0, minHeight: 52, color: C.text, fontFamily: F.ui, fontSize: 16, paddingHorizontal: 12 },
  paste: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  word: { fontFamily: F.hero, fontSize: 40, lineHeight: 44 },
  address: { color: C.text, fontFamily: F.ui, fontSize: 13 },
})
