<p align="center"><img src="docs/images/icon.svg" width="80" alt="Odo"></p>
<h1 align="center">Odo</h1>
<p align="center"><b>English</b> · <a href="README.pl.md">Polski</a></p>
<p align="center"><b>An early warning for your Solana wallet.</b><br>
Place a decoy backup. Get an alert when someone signs with it. Review a rescue plan using CoinGecko data.</p>
<p align="center">
  <a href="#what-it-looks-like">Try the rehearsal</a> ·
  <a href="#how-coingecko-api-is-used">CoinGecko data</a> ·
  <a href="#how-solana-mobile-is-used">Solana Mobile</a> ·
  <a href="#how-odo-decides">Decision rules</a> ·
  <a href="#what-it-did-on-devnet">On-chain proof</a> ·
  <a href="#install-the-android-app">Install the APK</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="https://github.com/ptakkakh/odo/releases">Releases</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Solana-Devnet-FFD128?style=for-the-badge" alt="Solana Devnet">
  <img src="https://img.shields.io/badge/Android-Expo-FFD128?style=for-the-badge" alt="Android with Expo">
  <a href="https://www.coingecko.com/en/api"><img src="https://img.shields.io/badge/Data-CoinGecko%20API-FFD128?style=for-the-badge" alt="CoinGecko API"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-FFD128?style=for-the-badge" alt="MIT License"></a>
</p>

<p align="center">
  <a href="docs/images/demo.gif"><img src="docs/images/demo.webp" alt="Animated Odo rehearsal showing the dashboard, alert, rescue plan, address check and safe wallet on Android." width="100%"></a>
</p>

## Install the Android app

1. Download [`odo-v0.1.0.apk`](https://github.com/ptakkakh/odo/releases/download/v0.1.0/odo-v0.1.0.apk) from the [release page](https://github.com/ptakkakh/odo/releases/tag/v0.1.0) (about 85 MB, release build, no dev server needed). The SHA-256 is on the release page.
2. Install it on a Solana Mobile Seeker, an Android phone or an Android emulator (allow installs from this source if asked).
3. Odo works with any Mobile Wallet Adapter wallet. On an emulator, install the [Solana Mobile Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter) first.
4. Open Odo, choose **Connect with Seeker**, authorize in the wallet, then **Try the demo** (Devnet, test funds only). The demo raises a test alert, opens a rescue plan built from CoinGecko data and signs a rehearsal evacuation to a demo safe wallet.

On a slow emulator, approve the signing request in the wallet within about 30 seconds of pressing and holding the button; if the first attempt reports a stale blockhash or a network error, hold again.

## What it looks like

<table>
  <tr>
    <td width="50%"><img src="docs/images/home.webp" alt="Dashboard"></td>
    <td width="50%"><img src="docs/images/alert.webp" alt="Alert"></td>
  </tr>
  <tr>
    <td><b>Dashboard.</b> See which monitored decoys were used.</td>
    <td><b>Alert.</b> Review the alert and open the rehearsal plan.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/plan.webp" alt="Rescue plan"></td>
    <td width="50%"><img src="docs/images/vault.webp" alt="Safe wallet"></td>
  </tr>
  <tr>
    <td><b>Rescue plan.</b> See which assets the plan would move first.</td>
    <td><b>Safe wallet.</b> Verify the saved rescue destination.</td>
  </tr>
</table>

1. Build the Android app locally and open it on a device with a Mobile Wallet Adapter wallet. On an emulator, use [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet).
2. Choose **Try the demo** in the menu and connect the test wallet.
3. Start the demo. The Worker funds a test decoy on Devnet, then signs a transaction with it so Odo can show the alert.
4. Open **Review rehearsal plan**. The balances are read-only CoinGecko data from a sample Mainnet address. Confirming the rehearsal transfers Devnet SOL to the demo safe wallet.

## What it did on devnet

| No. | Network | Event | Signature | Detected after |
|---|---|---|---|---|
| 0001 | devnet | demo canary used | [`35VCE7Ly…Ncb6KBqa`](https://solscan.io/tx/35VCE7LysThakFgo2QZvJRD7nMkVLtNoXFbzEAibg4mpuRSJ9zDRhiwQbhcUbgaXYu1SXSi9VZEg4b8rNcb6KBqa?cluster=devnet) | 3 s after block time |

Method: `detectSeconds = detectedAt − blockTime`, where detectedAt is when the Worker
classified the transaction.

**Verify without trusting this README:**

```bash
curl -s https://api.devnet.solana.com -H 'content-type: application/json' -d \
 '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["35VCE7LysThakFgo2QZvJRD7nMkVLtNoXFbzEAibg4mpuRSJ9zDRhiwQbhcUbgaXYu1SXSi9VZEg4b8rNcb6KBqa",{"maxSupportedTransactionVersion":0}]}' \
 | jq '.result.transaction.message.accountKeys[0], .result.blockTime'
```

The first account key is the canary `3oPHkJap…bUuh3L`, which signed its own theft.

## How it works

```mermaid
flowchart TD
  A[Place a decoy backup] --> B[Worker monitors signatures]
  B --> C[Decoy signs a transaction]
  C --> D[Odo shows an alert]
  D --> E[Review the rescue plan]
  E --> F[Sign in your wallet]
```


1. **Where is your seed phrase written down?** Your answer chooses the hiding spot and
   records whether your real phrase was there, which is what makes **Move to safety**
   available later.
2. **Plant.** The phone generates a BIP39 phrase (Phantom path `m/44'/501'/0'/0'`, checked
   against Phantom's test vector). It shows the 12 words once, with screenshots blocked
   (FLAG_SECURE). Only the public address goes to the server. A relayer funds the canary
   with about $2 of SKR plus rent, after a random 1–4 minute delay, so the canary is not
   linked on-chain to your wallet.
3. **Watch.** The Worker checks each canary's signatures on a cron, on a Helius webhook,
   and whenever the app asks. Rule: **a transaction signed by the canary's key means it was
   used**, even if the transaction failed. A deposit without that signature is only a visit
   (yellow).
4. **Alarm.** A push notification, or in-app polling, opens the alarm screen. It shows the
   time, what that hiding spot means (for example: "Gmail: sign out every session") and
   the steps to take.
5. **Rescue plan (CoinGecko).** Balances and prices rank tokens by value. Each token gets
   a reason: rescue, next signature, or skip ("dust: worth $0.12, moving costs $0.38").
6. **Evacuate.** One transaction moves SOL plus up to 4 SPL tokens, creating each
   destination token account if needed. It goes to a vault address kept only on the phone.
   One `signAndSendTransactions` call.

## How CoinGecko API is used

> Solana RPC tells us that something happened. CoinGecko tells us what it means and what
> to do.

Every call goes through the Worker (`services/worker/src/coingecko.ts`), which allows only
the six paths below. Everything else returns 403. The key is a Worker secret. It is never
in the APK or the repo.

| Endpoint (Pro API, on-chain) | Used in | Screen | Decision it drives | Cache |
|---|---|---|---|---|
| `onchain/wallets/{addr}/balances?networks=solana` | `apps/mobile/src/app/plan.tsx`, `src/snitch/plan.ts` | Rescue plan | Which tokens are worth a slot in the evacuation transaction, which are dust, which are "paper value" (pool reserve too thin to sell) | 60 s; bypassed at alarm time |
| `onchain/networks/solana/wallets/{addr}/transfers` | `src/app/taker/[address].tsx`, `src/app/check.tsx` | Who took it, Check | Inbound and outbound pattern over 30 days ("41 wallets sent in, 0 sent back"); look-alike recipient warning | 60 s |
| `onchain/networks/solana/wallets/{addr}/trades` | same | Who took it, Check | DEX selling right after receiving | 60 s |
| `onchain/networks/solana/tokens/{mint}/info` | `src/app/check.tsx` | Check | Fake-token check ("Not the real SKR") | 1 h |
| `onchain/simple/networks/solana/token_price/{mint}` | `services/worker/src/relayer.ts` | (server) | How much SKR makes a $2 canary | 60 s |
| `onchain/networks/solana/pools/{pool}` | allowlisted, not called yet | n/a | Reserved for per-pool liquidity detail | 60 s |

Rescue thresholds in `planRescue()` (unit-tested against a real 36-token wallet in
`fixtures/`):

| Rule | Threshold |
|---|---|
| Skip as dust | value < token account rent (0.00203928 SOL) × SOL price |
| Skip as collectible | decimals 0 and balance 1 |
| Skip, no price | CoinGecko has no price for the token |
| Paper value | value > 50% of `total_reserve_in_usd`; counted at 50% of reserve |
| One signature | native SOL plus the top 4 SPL tokens; the rest go to a second signature |

Every screen that shows CoinGecko data shows **Data by CoinGecko API** with a link.

**Data integrity.** Odo never calls an address a thief. Verdicts are **STOP**,
**LOOK TWICE** and **NO RED FLAGS FOUND**, never "safe". STOP comes only from our own registry: at least two
different Seeker owners' canaries, each planted for 7 days or more, paid that address.
CoinGecko-derived numbers are shown live in the app only. The public registry feed
(`GET /v1/address/{addr}`) contains only our own facts.

**API feedback.** Native SOL is missing from `/transfers`. There is no stream of wallet
balance changes. Indexing delay is undocumented. Responses captured on 12 Dec 2026 are in
`fixtures/`.

## How Solana Mobile is used

| Piece | Where | What it does |
|---|---|---|
| Template | `npx solana-mobile@latest create`, commit `61d65a6` | Expo SDK 58, React Native 0.88, @solana/kit |
| Seeker Connect | `@solana-mobile/seeker-connect-react-native`, `apps/mobile/src/snitch/wallet.tsx` | Official **Connect with Seeker** button; works with any MWA wallet, including Fake Wallet |
| Sign in with Solana | `wallet.tsx` → `services/worker/src/siws.ts` | Server nonce, signature verified in the Worker, session token |
| Seeker Genesis Token | `siws.ts` | Checked per mint: one free funded canary and one registry vote per device |
| `signAndSendTransactions` | `wallet.tsx`, `src/snitch/evac.ts` | The evacuation: one v0 transaction with a compute budget, idempotent token-account creation, `transferChecked` per token and a SOL transfer |
| Notifications | `src/snitch/notify.ts` | `alarms` channel with maximum importance, visible on the lock screen |
| Permissions | `app.json` | Only `POST_NOTIFICATIONS` and `VIBRATE`; camera, media, storage and overlay permissions are blocked explicitly |

## How Odo decides

> Odo never asks for your seed phrase and holds no keys. Even if our server is
> hacked, it cannot choose where your money goes: the evacuation is built on your phone,
> to a vault stored on your phone.

| Key | Custody | Can | Cannot |
|---|---|---|---|
| Your wallet | Seed Vault / your wallet app | Sign the evacuation | Be reached by Odo |
| Canary key (real) | Only the 12 words you hide; never stored | Move the ~$2 in the canary | Touch anything else |
| Canary key (judge demo, devnet) | Worker KV, 7 days | Steal the demo canary on devnet | Exist on mainnet |
| Relayer (mainnet / devnet) | Worker secret | Fund canaries | Sign for users, pick destinations |
| CoinGecko key | Worker secret | Read CoinGecko | Leave the Worker |
| Vault address | Android Keystore (`expo-secure-store`) | Be the only evacuation destination | Be set by the server |

**Worst cases.**

- **A canary is emptied.** You lose about $2 (the relayer pays for the first one) and you
  learn which hiding spot leaked.
- **A hacked server sends a false alarm.** At worst you move your funds to your own vault
  and pay a fee of about $0.01.
- **A canary sits in this phone's gallery.** The phone itself may be compromised, so keep
  the vault off this phone: another device or a hardware wallet.

**Invariants, named as tests.**

- `server_supplied_destination_is_rejected` (apps/mobile/test/evac.test.ts)
- deposit without the canary's signature is a visit, not an alarm (services/worker/test/detect.test.ts)
- failed transaction signed by the canary is still an alarm (detect.test.ts)
- proxy refuses paths outside the allowlist (coingecko.test.ts)
- BIP39 → Phantom address vector (apps/mobile/test/seed.test.ts)

```
cd services/worker && npm test     # 14 tests
cd apps/mobile && npx vitest run   # 20 tests
```

## Run it locally

```bash
# Worker
cd services/worker && npm ci
cp .dev.vars.example .dev.vars   # fill in your own keys
npm test && npx wrangler dev

# App, from the repository root in another terminal
cd apps/mobile && npm install
EXPO_PUBLIC_WORKER_URL=http://10.0.2.2:8787 npx expo run:android
```

Release APK: set the four `SNITCHWORD_*` variables from `.env.example`, then
`npx expo prebuild -p android` and
`cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64`.

### Tests

From the repository root:

```bash
(cd apps/mobile && npx vitest run)
npm --prefix services/worker test
```

### Environment

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_WORKER_URL` | Worker URL reachable from Android |
| `COINGECKO_API_KEY` | CoinGecko access in the Worker |
| `SESSION_SECRET` | Worker session signing |
| `RPC_MAINNET`, `RPC_DEVNET` | Solana RPC endpoints |
| `RELAYER_KEY`, `DEVNET_RELAYER_KEY` | Optional funding keys for the corresponding network |

See [Worker environment template](services/worker/.dev.vars.example) for the full list and [.env.example](.env.example) for Android release signing.

## Limitations

- **It can't stop an attack that takes everything at once.** If an infostealer empties
  every wallet in the same second, or you type your real phrase into a phishing site,
  Odo won't stop it.
- **It can't catch a thief who skips the bait.** A thief who recognizes the canary and
  never touches it never sets off the alarm.
- **It only rescues if your real phrase was in the same place.** If the real phrase was
  never where the canary was, there is nothing to evacuate. You still learn which hiding
  spot leaked.
- **Alarms need the app open until push is set up.** Without push credentials, the alarm
  reaches you only while the app is open (polling every 3 s); the server keeps watching
  either way. The push path is wired (FCM HTTP v1, a high-importance channel, lock-screen
  visible). This build ships without Firebase credentials.
- **CoinGecko doesn't index native SOL transfers.** Taker profiles count SPL transfers
  only, which is why canaries hold SKR.

## Repository

| Path | Contents |
| --- | --- |
| `apps/mobile` | Android app, onboarding, monitoring and rescue flow |
| `services/worker` | API, funding and transaction monitoring |
| `fixtures` | Sample wallet balances |
| `.github` | CI, tag-based releases and Dependabot |

## License

[MIT](LICENSE). Not financial advice. Token data by CoinGecko API.
