// Check an address before paying it, or a token before buying it. Three
// sources: Snitchword's registry of emptied decoys (the only source of STOP),
// CoinGecko's wallet transfers and trades as dry facts, and the addresses you
// paid before (address poisoning).
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

import { coingecko, lookupAddress } from '@/snitch/api'
import { checkVerdict, diffPositions, fakeOf, lookalike, type TokenInfo, type Trade, type Transfer, walletFacts } from '@/snitch/facts'
import { C, F } from '@/snitch/theme'
import { Attribution, Button, Card, ErrorBox, H1, Muted, P, Screen } from '@/snitch/ui'
import { useWallet } from '@/snitch/wallet'

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
type List<T> = { data: { attributes: T }[] }

// CoinGecko wants from and to together, at most 30 days apart, never in the future.
const since = () => {
  const to = Math.floor(Date.now() / 60_000) * 60 - 60
  return `${to - 30 * 86_400 + 60}&to=${to}`
}

export default function Check() {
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
      const info = await coingecko<{ data: { attributes: TokenInfo } }>(`onchain/networks/solana/tokens/${a}/info`).catch(() => null)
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
        coingecko<List<Transfer>>(`onchain/networks/solana/wallets/${a}/transfers?direction=in&from=${day}&per_page=100`).catch(() => null),
        coingecko<List<Transfer>>(`onchain/networks/solana/wallets/${a}/transfers?direction=out&from=${day}&per_page=100`).catch(() => null),
        coingecko<List<Trade>>(`onchain/networks/solana/wallets/${a}/trades?per_page=100`).catch(() => null),
        w.address
          ? coingecko<List<Transfer>>(`onchain/networks/solana/wallets/${w.address}/transfers?direction=out&per_page=100`).catch(() => null)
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
    <Screen back mode={w.mode} title="Check">
      <H1>Before you send, check the address</H1>
      <TextInput
        testID="check-address"
        value={addr}
        onChangeText={setAddr}
        placeholder="Address or token mint"
        placeholderTextColor={C.shale}
        autoCapitalize="none"
        autoCorrect={false}
        style={st.input}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button kind="ghost" onPress={async () => setAddr((await Clipboard.getStringAsync()).trim())}>
            Paste
          </Button>
        </View>
        <View style={{ flex: 1 }}>
          <Button testID="check-run" busy={busy} onPress={run}>
            Check
          </Button>
        </View>
      </View>
      <ErrorBox error={err} />
      {out && (
        <>
          <Card style={{ borderColor: color, borderWidth: 2 }}>
            <Text style={[st.word, { color: out.verdict.level === 'careful' ? C.canary : out.verdict.level === 'stop' ? '#F2A493' : '#9CCB9F' }]}>
              {out.verdict.word}
            </Text>
            {out.verdict.lines.map((l, i) => (
              <P key={i}>{l}</P>
            ))}
          </Card>
          {out.like && (
            <Card>
              <Muted>Different characters, highlighted:</Muted>
              <Text style={st.mono}>
                {addr
                  .trim()
                  .split('')
                  .map((ch, i) => (
                    <Text key={i} style={diffPositions(addr.trim(), out.like!).includes(i) ? { color: C.ember, fontFamily: F.mono } : null}>
                      {ch}
                    </Text>
                  ))}
              </Text>
              <Text style={[st.mono, { color: C.ash }]}>{out.like}</Text>
            </Card>
          )}
          <Muted>Facts, not a guarantee. Snitchword says STOP only when its own decoys were emptied into this address.</Muted>
          <Attribution at={out.at} />
        </>
      )}
    </Screen>
  )
}

const st = StyleSheet.create({
  input: { backgroundColor: C.surface, borderRadius: 10, borderWidth: 1, borderColor: C.line, color: C.text, fontFamily: F.mono, fontSize: 14, padding: 12 },
  word: { fontFamily: F.hero, fontSize: 40, lineHeight: 44 },
  mono: { color: C.paper, fontFamily: F.mono, fontSize: 13 },
})
