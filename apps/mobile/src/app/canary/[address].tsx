import { HoldButton } from '@/snitch/HoldButton'
import { Companion } from '@/snitch/Companion'

import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'

import { explorer, explorerAccount, retireCanary } from '@/snitch/api'
import { spotLabel } from '@/snitch/spots'
import { Button, Notice, ErrorBox, H1, Muted, P, Screen } from '@/snitch/ui'
import { useCanaries } from '@/snitch/watch'

export default function CanaryScreen() {
  const { address } = useLocalSearchParams<{ address: string }>()
  const q = useCanaries()
  const [err, setErr] = useState<unknown>(null)
  const c = q.data?.canaries.find((x) => x.address === address)
  if (!c)
    return (
      <Screen back>
        <Muted>Loading…</Muted>
      </Screen>
    )

  return (
    <Screen back title="Decoy details">
      <Companion height={170} />
      <H1>{spotLabel(c.spot)}</H1>
      {c.state === 'in_place' && (
        <P style={{ textAlign: 'center' }}>
          Active since {new Date(c.fundedAt ?? c.createdAt).toLocaleDateString()}. No visitors.
        </P>
      )}
      {c.state === 'unfunded' && <P style={{ textAlign: 'center' }}>Monitoring active · Funding pending</P>}
      {c.state === 'visited' && c.visit && (
        <Notice title="Deposit detected">
          Someone sent {(Number(c.visit.solIn) / 1e9).toFixed(4)} SOL at{' '}
          {new Date(c.visit.at).toTimeString().slice(0, 5)}. Nothing has moved out yet. Bots send dust to test a wallet;
          stay alert.
        </Notice>
      )}
      <Muted>
        Decoy #{c.no} · {c.cluster}
      </Muted>
      <Button kind="ghost" onPress={() => Linking.openURL(explorerAccount(c.address, c.cluster))}>
        View wallet on Solscan ↗
      </Button>
      {c.fundSig && (
        <Button kind="ghost" onPress={() => Linking.openURL(explorer(c.fundSig!, c.cluster))}>
          Funding transaction
        </Button>
      )}
      <ErrorBox error={err} />
      {!c.demo && (
        <HoldButton
          danger
          label="stop monitoring"
          onConfirm={async () => {
            try {
              await retireCanary(c.address)
              await q.refetch()
              router.replace('/')
            } catch (e) {
              setErr(e)
            }
          }}
        />
      )}
    </Screen>
  )
}
