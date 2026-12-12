# Snitchword privacy policy

Last updated: 12 December 2026.

Snitchword never asks for your real seed phrase and never holds keys to your wallet.

## What stays on your phone

- **The fake backup's 12 words.** They are made on the phone, shown once, then
  dropped from memory. The server never receives them.
- **Your vault (safe wallet) address.** Kept in Android Keystore through
  `expo-secure-store`. The server never sees it and cannot change it.
- **Your answers about where you keep backups.** Kept in local app storage.
- **Your sign-in token.** Kept in Android Keystore.

## What the server (a Cloudflare Worker) stores

- **Your wallet address**, after you sign in with Solana. It is used to list your
  canaries.
- **Each canary's public address, hiding-spot label, number and state.** The
  hiding-spot label is a word such as "Notes".
- **An HMAC of your Seeker Genesis Token mint.** It allows one free canary and one
  vote in the registry per device. The mint itself is not published.
- **A random install id.** It is used for rate limits and for the judge demo.
- **A push token**, only if you allow notifications. Firebase Cloud Messaging
  uses it to deliver the alarm.
- **When a canary is used:** the transaction signature, the receiving address and
  the time. Receiving addresses are kept for 90 days in the registry that the
  Check screen reads.

## Who else sees requests

- **CoinGecko.** The addresses you look at go to CoinGecko through the Worker,
  so CoinGecko sees the Worker, not your phone.
- **Solana RPC providers.** Your transactions go to them, also through the Worker.
- **Firebase Cloud Messaging.** It delivers push alarms.

There is no analytics SDK, no advertising id and no tracking.

## Permissions

The app asks only for notifications. It does not read your photos, camera,
microphone or files, and it does not draw over other apps.

## Deleting your data

Retire a canary in the app to delete its record. To delete everything else,
open an issue at https://github.com/ptakkakh/snitchword/issues and include your
wallet address. Registry facts expire on their own after 90 days.
