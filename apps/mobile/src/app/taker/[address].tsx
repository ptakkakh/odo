// Transaction details: the receiving address, from the theft transaction at once,
// then CoinGecko's wallet transfers and trades for the last 30 days. Private
// to the victim; facts with a window, never the word "thief".
import { useQuery } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { Text } from '@/snitch/Typography'

import { coingecko, explorer, explorerAccount, lookupAddress, proof } from '@/snitch/api'
import { type Trade, type Transfer, walletFacts } from '@/snitch/facts'
import { C, F } from '@/snitch/theme'
import { Attribution, Button, Card, ErrorBox, H1, Hero, Muted, P, Screen } from '@/snitch/ui'

type List<T> = { data: { attributes: T }[] }
// CoinGecko wants from and to together, at most 30 days apart, never in the future.
const since = () => {
  const to = Math.floor(Date.now() / 60_000) * 60 - 60
  return `${to - 30 * 86_400 + 60}&to=${to}`
}

export default function Taker() {
  const params = useLocalSearchParams<{ address: string; cluster?: string; sig?: string }>()
  const [addr, setAddr] = useState(params.address)
  const [cluster, setCluster] = useState<'mainnet' | 'devnet'>(params.cluster === 'devnet' ? 'devnet' : 'mainnet')

  const q = useQuery({
    enabled: cluster === 'mainnet' && Boolean(addr),
    queryKey: ['taker', addr],
    queryFn: async () => {
      const day = since()
      const [inbound, outbound, trades, reg] = await Promise.all([
        coingecko<List<Transfer>>(
          `onchain/networks/solana/wallets/${addr}/transfers?direction=in&from=${day}&per_page=100`,
        ),
        coingecko<List<Transfer>>(
          `onchain/networks/solana/wallets/${addr}/transfers?direction=out&from=${day}&per_page=100`,
        ),
        coingecko<List<Trade>>(`onchain/networks/solana/wallets/${addr}/trades?per_page=100`).catch(() => null),
        lookupAddress(addr),
      ])
      return {
        facts: walletFacts(
          addr,
          inbound.data.data.map((x) => x.attributes),
          outbound.data.data.map((x) => x.attributes),
          (trades?.data.data ?? []).map((x) => x.attributes),
        ),
        reg,
        at: inbound.fetched_at,
      }
    },
  })

  const real = useQuery({ queryKey: ['proof'], queryFn: proof, enabled: cluster === 'devnet' })
  const mainnetCase = real.data?.proof.find((p) => p.cluster === 'mainnet' && p.taker)

  return (
    <Screen back title="Who took it">
      <H1>Recipient wallet</H1>
      <Text selectable style={st.addr}>
        {addr}
      </Text>
      {cluster === 'devnet' ? (
        <>
          <P>This is the demo’s taker on devnet. CoinGecko indexes mainnet, where real thefts happen.</P>
          {mainnetCase ? (
            <Button
              kind="ghost"
              onPress={() => {
                setCluster('mainnet')
                setAddr(mainnetCase.taker!)
              }}
            >
              See a real mainnet case from the Proof table
            </Button>
          ) : (
            <Muted>No mainnet case in the Proof table yet.</Muted>
          )}
        </>
      ) : q.isLoading ? (
        <Muted>Reading the last 30 days…</Muted>
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : q.data ? (
        <>
          <Card>
            <Muted>Last 30 days</Muted>
            <Hero style={{ fontSize: 52, lineHeight: 56 }}>{q.data.facts.senders}</Hero>
            <P>wallets sent something in · {q.data.facts.sentBack} got anything back</P>
            {q.data.facts.sells > 0 && (
              <P>
                Sold on DEXs: ${Math.round(q.data.facts.sellsUsd)} in {q.data.facts.sells} trades across{' '}
                {q.data.facts.pools} pools
              </P>
            )}
            {q.data.reg.facts > 0 && <P>Received funds from Odo decoys {q.data.reg.facts}×.</P>}
            <Muted>SPL token transfers only: CoinGecko does not index native SOL transfers.</Muted>
          </Card>
          <Attribution at={q.data.at} />
        </>
      ) : null}
      <Button kind="ghost" onPress={() => Linking.openURL(explorerAccount(addr, cluster))}>
        The address on Solscan
      </Button>
      {params.sig && (
        <Button
          kind="ghost"
          onPress={() => Linking.openURL(explorer(params.sig!, params.cluster === 'devnet' ? 'devnet' : 'mainnet'))}
        >
          The transaction
        </Button>
      )}
    </Screen>
  )
}

const st = StyleSheet.create({
  addr: {
    textAlign: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: C.coalDeep,
    color: C.text,
    fontFamily: F.ui,
    fontSize: 15,
  },
})
