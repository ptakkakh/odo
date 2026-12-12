import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'

import { explorer, explorerAccount, retireCanary } from '@/snitch/api'
import { spotLabel } from '@/snitch/spots'
import { Button, Card, ErrorBox, H1, Muted, Odo, P, Screen } from '@/snitch/ui'
import { useWallet } from '@/snitch/wallet'
import { useCanaries } from '@/snitch/watch'

export default function CanaryScreen() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const w = useWallet()
  const q = useCanaries()
  const [err, setErr] = useState<unknown>(null)
  const c = q.data?.canaries.find((x) => x.address === address)
  if (!c) return <Screen back><Muted>Loading…</Muted></Screen>

  return (
    <Screen back mode={c.demo ? 'drill' : w.mode}>
      <Odo state={c.state === 'visited' ? 'alert' : c.demo ? 'drill' : 'perch'} size={100} />
      <H1>
        Canary No. {c.no} · {spotLabel(c.spot)}
      </H1>
      {c.state === 'in_place' && <P>In place since {new Date(c.fundedAt ?? c.createdAt).toLocaleDateString()}. No visitors.</P>}
      {c.state === 'unfunded' && <P>Watched. Waiting for its $2.</P>}
      {c.state === 'visited' && c.visit && (
        <Card tone="canary">
          <P style={{ color: '#2B2520' }}>
            Someone sent {(Number(c.visit.solIn) / 1e9).toFixed(4)} SOL at {new Date(c.visit.at).toTimeString().slice(0, 5)}. Nothing has moved
            out yet. Bots send dust to test a wallet; stay alert.
          </P>
        </Card>
      )}
      <Muted>Every canary is a real wallet. Its state is its on-chain state.</Muted>
      <Button kind="ghost" onPress={() => Linking.openURL(explorerAccount(c.address, c.cluster))}>
        See it on Solscan
      </Button>
      {c.fundSig && (
        <Button kind="ghost" onPress={() => Linking.openURL(explorer(c.fundSig!, c.cluster))}>
          Funding transaction
        </Button>
      )}
      <ErrorBox error={err} />
      {!c.demo && (
        <Button
          kind="ghost"
          onPress={async () => {
            try {
              await retireCanary(c.address)
              await q.refetch()
              router.replace('/')
            } catch (e) {
              setErr(e)
            }
          }}
        >
          Stop watching this canary
        </Button>
      )}
    </Screen>
  )
}
