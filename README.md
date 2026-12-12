<p align="center"><img src="apps/mobile/assets/images/icon.png" width="96" alt="Odo the canary"></p>

| | |
|---|---|
| **APK** | [GitHub Release v0.1.0](https://github.com/ptakkakh/snitchword/releases/latest): one universal APK for arm64-v8a and x86_64. SHA-256 is in the release notes. |
| **Demo video** | _(link added at submission)_ |
| **Template** | Built from `npx solana-mobile@latest create` (expo-kit-wallet). Scaffold commit: [`61d65a6`](https://github.com/ptakkakh/snitchword/commit/61d65a6) |
| **Networks** | Devnet (judge mode) and mainnet (real canaries) |
| **Data** | Data by [CoinGecko API](https://www.coingecko.com/en/api) |

# Snitchword

**Scanners check the transactions you sign. A thief with your seed signs his own. Snitchword sees the leak.**

You plant a fake backup phrase (a "canary") where real backups usually leak: your gallery,
Notes, Gmail drafts, Telegram Saved Messages. It controls a real wallet holding about $2.
Anyone who uses it has to sign with its key. When that happens, your Seeker raises the alarm.
CoinGecko data then builds a rescue plan, and one wallet signature moves what is worth saving
to your own vault.

The alarm is rare. The risk isn't.

<!-- screenshots: docs/screens/{home,alarm,plan,check}.png, added after the emulator run -->

## Judges start here (about 90 s, emulator + Fake Wallet)

1. Install the APK from the Release onto an emulator that has
   [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet)
   (any MWA wallet works).
2. On the first screen, tap **I am a judge: run the 90-second demo**. The app switches to **DRILL**
   (devnet) and never shows a seed phrase in this mode.
3. Tap **Connect with Seeker**, then approve in Fake Wallet.
4. Tap **Run judge demo**. The Worker creates a demo canary on devnet and funds it. After
   3 seconds it steals the canary with a real devnet transaction, signed by the canary's key.
   The app polls every 3 seconds and shows the alarm: *USED AT hh:mm*.
5. Tap **Move to safety**. The rescue plan uses live CoinGecko balances for a labeled sample
   mainnet wallet with 36 tokens (read only). You can paste any mainnet address instead.
   **Evacuate (rehearsal)** asks Fake Wallet to sign a real devnet transfer to a vault kept
   on the phone. The Worker sends devnet SOL for the fee first.

Optional: **Who took it** shows a taker profile from CoinGecko transfers and trades.
**Check** gives a verdict for any pasted address or token mint.

## What Snitchword can't do

- **It can't stop an attack that takes everything at once.** If an infostealer empties
  every wallet in the same second, or you type your real phrase into a phishing site,
  Snitchword won't stop it.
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

## The problem, the insight, how it works

**Problem.** People keep seed phrase backups where malware and account takeovers reach them.
Phrase-reading malware has been downloaded hundreds of thousands of times. Once a thief has
the phrase, no transaction scanner helps: the thief signs his own transactions.

**Insight.** A thief can't tell a fake backup from a real one until he uses it, and using it
means signing with that key. That signature is the alarm. It is a canary trap, the same idea
as honeytokens in enterprise security, moved onto a phone.

**How it works.**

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

**Data integrity.** Snitchword never calls an address a thief. Verdicts are **STOP**,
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

## Security model

> Snitchword never asks for your seed phrase and holds no keys. Even if our server is
> hacked, it cannot choose where your money goes: the evacuation is built on your phone,
> to a vault stored on your phone.

| Key | Custody | Can | Cannot |
|---|---|---|---|
| Your wallet | Seed Vault / your wallet app | Sign the evacuation | Be reached by Snitchword |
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

## Proof

Live table: `GET https://snitchword-worker.tellslip-worker.workers.dev/v1/proof`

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

## What is real and what is simplified

| Real | Simplified |
|---|---|
| Canary wallets, funding, theft and detection on chain (devnet in judge mode; mainnet path deployed) | Judge mode holds the demo canary's key on the server so it can steal it for you |
| CoinGecko balances, transfers, trades and token info, live through the proxy | The rescue plan in judge mode reads a labeled sample mainnet wallet, while the rehearsal transfer runs on devnet |
| SIWS verified in the Worker; SGT checked per mint | No push credentials in this build (polling covers it while the app is open) |
| Evacuation is one real signed transaction | Mainnet relayer funding needs the relayer wallet topped up |

## Run it yourself

```bash
# Worker
cd services/worker && npm install
cp .dev.vars.example .dev.vars   # fill in your own keys
npm test && npx wrangler dev

# App
cd apps/mobile && npm install
EXPO_PUBLIC_WORKER_URL=http://10.0.2.2:8787 npx expo run:android
```

Release APK: set the four `SNITCHWORD_*` variables from `.env.example`, then
`npx expo prebuild -p android` and
`cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64`.

## Business

Free: one funded canary per Seeker (SGT), plus Check and the rescue plan. Paid: extra
canaries and family seats. The registry of addresses that took canaries becomes a
pre-send warning feed (`GET /v1/address/{addr}`) that wallets can query. It contains only
our own facts, no CoinGecko-derived numbers.

## Reused from Tellslip

Snitchword reuses parts of the author's earlier project
[Tellslip](https://github.com/ptakkakh/tellslip) (MIT), adapted rather than copied whole:

- `services/worker/src/http.ts`, `devices.ts`, `rpc.ts`, `fcm.ts`: request helpers, push
  token registry, RPC relay, FCM HTTP v1.
- `services/worker/src/siws.ts`: SIWS nonce and verification, plus the SGT check.
- `services/worker/src/coingecko.ts`: KV-cached proxy and credit governor; the allowlist was
  rewritten for six on-chain paths.
- `apps/mobile/plugins/release-signing.js`: release signing from the environment.

Everything about canaries, detection, rescue planning, evacuation, the registry and judge mode is
new.

## License

[MIT](LICENSE). Not financial advice. Token data by CoinGecko API.
