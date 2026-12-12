// Hiding spots, ordered by how often backups leak from them, and what to do
// when a canary planted there is used.
export type SpotId = 'gallery' | 'notes' | 'email' | 'messenger' | 'cloud' | 'computer' | 'paper'

export type Spot = {
  id: SpotId
  label: string
  /** The risk, in one sentence, for the first screen. */
  risk: string
  /** What the alarm tells you to treat as read by someone else. */
  compromised: string
  /** Steps after an alarm, most urgent first. */
  steps: string[]
}

export const SPOTS: Spot[] = [
  {
    id: 'gallery',
    label: 'Photo in my gallery',
    risk: 'Malware that reads photos of seed phrases has been downloaded over 242,000 times. Cloud photo backups copy the picture too.',
    compromised: "Treat this phone's photos and its photo backup as read by someone else.",
    steps: ['Move money from every wallet whose phrase was ever photographed.', 'Change your Google or iCloud password and sign out other sessions.', 'Uninstall apps you do not recognise.'],
  },
  {
    id: 'notes',
    label: 'Notes app',
    risk: 'Notes sync to the cloud and are read by any app or account that gets in.',
    compromised: "Treat this phone's notes and the account they sync to as read by someone else.",
    steps: ['Move money from every wallet whose phrase was ever in your notes.', 'Change the password of the account your notes sync to.', 'Check which apps can read your notes.'],
  },
  {
    id: 'email',
    label: 'Email or a draft',
    risk: 'A taken-over email account gives a thief every draft and attachment at once.',
    compromised: 'Treat this email account as read by someone else.',
    steps: ['Sign out every other session in your Google account security page.', 'Change the password and turn on a passkey.', 'Move money from wallets whose phrase was ever emailed.'],
  },
  {
    id: 'messenger',
    label: 'Telegram Saved Messages',
    risk: 'Saved Messages sync to every device logged in to your account.',
    compromised: 'Treat your Telegram account as read by someone else.',
    steps: ['Settings → Devices → terminate all other sessions.', 'Turn on two-step verification.', 'Move money from wallets whose phrase was ever saved there.'],
  },
  {
    id: 'cloud',
    label: 'Google Drive or iCloud',
    risk: 'Cloud drives are the first thing a stolen session token opens.',
    compromised: 'Treat this cloud drive as read by someone else.',
    steps: ['Sign out other sessions and change the password.', 'Remove files with any phrase.', 'Move money from wallets whose phrase was ever stored there.'],
  },
  {
    id: 'computer',
    label: 'File on a computer',
    risk: 'Infostealers copy wallet files and text files in seconds, and logs are sold for years.',
    compromised: 'Treat this computer as infected.',
    steps: ['Move money from browser wallets on that computer first.', 'Do not type any phrase on it again.', 'Reinstall the system before using it for crypto.'],
  },
  {
    id: 'paper',
    label: 'Only on paper',
    risk: 'Paper offline is the right place. A canary there tells you if someone found the paper.',
    compromised: 'Someone has seen the place where you keep paper backups.',
    steps: ['Move money from the wallet whose paper was kept there.', 'Keep the new paper somewhere else.'],
  },
]

export const spot = (id: string): Spot | undefined => SPOTS.find((s) => s.id === id)
export const spotLabel = (id: string) => spot(id)?.label ?? (id === 'demo' ? 'Judge demo' : id === 'public' ? 'Public on GitHub' : id)
