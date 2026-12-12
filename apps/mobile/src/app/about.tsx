import * as Linking from 'expo-linking'

import { Attribution, Button, Card, H1, H2, Muted, P, Screen } from '@/snitch/ui'
import { useWallet } from '@/snitch/wallet'

const REPO = 'https://github.com/snitchword/snitchword'

export default function About() {
  const w = useWallet()
  return (
    <Screen back mode={w.mode} title="How it works">
      <H1>Scanners check transactions you sign. A thief with your seed signs his own. Snitchword sees the leak.</H1>
      <Card>
        <P>
          Snitchword never asks for your seed phrase and holds no keys. Even if our server is hacked, it cannot choose where your money goes:
          the move is built on your phone, to a safe wallet stored on your phone.
        </P>
      </Card>
      <H2>How it works</H2>
      <P>1. A fake backup goes where real backups leak: a photo, a note, an email draft.</P>
      <P>2. It is a real wallet with about $2, funded by Snitchword so nothing links it to you.</P>
      <P>3. Any transaction signed with its 12 words raises the alarm. Nobody honest knows them.</P>
      <P>4. CoinGecko data decides what is worth moving; one signature moves it to your safe wallet.</P>
      <H2>What Snitchword can’t do</H2>
      <Muted>It cannot stop phishing, where you type your real phrase into a fake site.</Muted>
      <Muted>A thief who recognises a decoy will leave it alone; it looks like any backup to make that unlikely.</Muted>
      <Muted>Malware that empties every wallet in the same second can beat any alarm.</Muted>
      <Muted>A canary in this phone’s own gallery: keep the safe wallet off this phone, the phone itself may be taken over.</Muted>
      <Muted>Without a push service (an emulator, a phone without Google Play), the alarm reaches you while Snitchword is open; the server keeps watching either way.</Muted>
      <Attribution />
      <Button kind="ghost" onPress={() => Linking.openURL(`${REPO}/blob/main/PRIVACY.md`)}>
        Privacy policy
      </Button>
      <Button kind="ghost" onPress={() => Linking.openURL(REPO)}>
        Source code
      </Button>
      {w.address && (
        <Button kind="ghost" onPress={() => void w.disconnect()}>
          Disconnect wallet
        </Button>
      )}
      <Button kind="ghost" onPress={() => void w.setMode(w.mode === 'live' ? 'drill' : 'live')}>
        {w.mode === 'live' ? 'Switch to drill mode (devnet)' : 'Switch to live mode (mainnet)'}
      </Button>
    </Screen>
  )
}
