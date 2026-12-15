# Dentro for Seeker — resell side-event tickets with an on-chain escrow, priced in your currency by CoinGecko

**Dentro for Seeker** is a native Android app (Expo / React Native, built from the official Solana Mobile template) for people at
crypto events: sell the Luma QR of a side event you can't go to, or buy one from someone else. The buyer pays USDC into a Solana
escrow, the seller is paid after the event, and every price is shown in your own currency with live CoinGecko rates.

**Bounty track:** Long Tail — *Seeker Mobile Apps with CoinGecko Data* (Solana Mobile × CoinGecko × Superteam). One project, one track.

**Download the APK:** current release **v0.7.2**, marked *Latest* ([direct APK download](https://github.com/Vacas-Coded/dentro-seeker/releases/download/v0.7.2/dentro-seeker-0.7.2-0231dab.apk),
[release page](https://github.com/Vacas-Coded/dentro-seeker/releases/tag/v0.7.2); signed with the release key). This is the build we submit. Older builds and release
candidates: [GitHub Releases](https://github.com/Vacas-Coded/dentro-seeker/releases). Runs on **Solana devnet** with free
test USDC: no real money moves.

**Demo video:** [youtu.be/HvJYbAUcEhE](https://youtu.be/HvJYbAUcEhE)

## Try it in 2 minutes (judges)

1. Install the APK on a Seeker or any Android phone with a Mobile Wallet Adapter wallet (Seed Vault, Phantom, Solflare, or the
   [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/tree/main/android/fakewallet) for testing), set to **devnet**.
2. **Profile** → **Wallet** → **Connect Wallet** (MWA) → **Sign in with wallet** (Sign In With Solana; nothing is paid).
3. **Profile** → **Wallet** → **Get 100 test USDC** (devnet faucet run by the server: you need no SOL).
4. **Market** (prices in the currency you picked at first run: USD / EUR / GBP / AED; change it in **Profile** → **Settings**)
   → open an event → open a listing → **Pay** → approve in the wallet.
   The payment is locked in the escrow on devnet; the ticket QR appears in **Tickets** and stays there offline;
   your own listings are under **Tickets** → **My listings**.
5. **Market** → **Sell a side-event ticket** → pick a side event → **Use a sample QR** (or scan / pick a screenshot of a real Luma QR)
   → type a price in your currency (you see the USDC value from CoinGecko) → **Put it on sale**.
6. **Profile** → **Wallet** → **What can pay**: every token in any Solana wallet valued by CoinGecko (price, 24 h change, liquidity), and which
   ones could pay and why. A fresh devnet wallet has no mainnet tokens: tap **Example wallet** or paste any address.
7. **Market** → **Market stats** (volume, sales, floor, 24 h / 7 d change) → open an event: its **Stats** with volume per day, 👍 / 👎
   on the event, and the event **Chat** (sign in to write; long-press a message to report it). Tap a name in the chat to write to that
   person in private (**Chats** tab).
8. **Profile** → **Points**: claim the daily points; you also get points when an order you bought or sold is released (1 per USDC)
   and once per event you went to. Points have no cash value.

The whole app is in **English and Spanish** (pick the language at first run or in Settings).

No wallet app yet? Market, listings, stats, prices in 4 currencies and What can pay (example wallet) work without one; the app explains
how to get a Mobile Wallet Adapter wallet when you tap Connect.

## Screenshots

_Taken by CI from the v0.6.3 APK on an Android emulator (1080x1920), see `dapp-store/screenshots/`; before/after of every screen for the UI copy diet in [`docs/screenshots/ui-conciso/`](docs/screenshots/ui-conciso/); real-phone shots from the team will be added._

| Market in your currency | Listing → pay into escrow with MWA | What can pay (CoinGecko) | Price, 24 h change, liquidity, why not |
|---|---|---|---|
| ![](dapp-store/screenshots/01-market-in-your-currency.png) | ![](dapp-store/screenshots/02-listing-escrow.png) | ![](dapp-store/screenshots/03-what-can-pay.png) | ![](dapp-store/screenshots/04-what-can-pay-tokens.png) |

## How CoinGecko API is used

CoinGecko is where every price in the app comes from. **The app never calls CoinGecko and contains no API key:** it calls the Dentro
API (`https://dentro.cloud/api`; the app falls back to `https://sides-preview.vercel.app/api` if the own domain does not answer), whose server-side module [`api/_coingecko.js`](api/_coingecko.js) calls CoinGecko with the key
from the server's environment (`COINGECKO_API_KEY`, see [`.env.example`](.env.example)) and caches the answers. Every screen that shows
CoinGecko data carries **"Data by CoinGecko API"** linking to coingecko.com ([`DentroUiAttribution`](mobile/src/features/dentro/dentro-ui-attribution.tsx)).

| Where in the app | Dentro API call | CoinGecko endpoint (server-side) |
|---|---|---|
| Market, event list, listing, price alerts: prices in USD/EUR/GBP/AED; Sell: "€25 ≈ 27.16 USDC" while typing | `GET /api/pay?rates=1` | `GET /simple/price?ids=usd-coin&vs_currencies=usd,eur,aed,gbp&include_last_updated_at=true` |
| Sell → publish: the listing's USDC price is fixed from your currency at the live rate (recomputed when someone pays) | `POST /api/listings` | same `simple/price` (usd-coin) |
| **What can pay**: value and 24 h change of each token in a wallet, cross-check against DEX prices | `GET /api/pay?tokens=1&address=…` | `GET /simple/token_price/solana?contract_addresses=…&vs_currencies=usd&include_24hr_change=true` |
| What can pay: SOL value and 24 h change | same | `GET /simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true` |
| What can pay: liquidity, 24 h volume, deepest pool, on-chain price, logo (decides "can pay" / "too little liquidity") | same | `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |

Safety rules applied to that data (`api/pay.js`): a token can pay only if CoinGecko prices it, the DEX price is within 10% of CoinGecko's,
liquidity ≥ $25k with recent volume, and the payment is < 2% of the deepest pool; otherwise the app says why in plain English.

## How Solana Mobile is used

- **Template:** started from the official `expo-kit-wallet` template (`npx solana-mobile@0.7.0 create`), Solana Kit + `@wallet-ui/react-native-kit`.
- **Mobile Wallet Adapter — connect:** `MobileWalletProvider` with the app identity (`Dentro`), devnet chain
  ([`app-providers.tsx`](mobile/src/features/core/data-access/app-providers.tsx)).
- **Sign In With Solana via MWA `signIn`:** the server issues a stateless SIWS challenge (`POST /api/me {action:"wallet_challenge"}`),
  the wallet signs it in the same MWA session, the server verifies the ed25519 signature and returns a 30-day session token
  ([`wallet-auth.ts`](mobile/src/api/wallet-auth.ts), server [`api/_walletauth.js`](https://github.com/Redox-Coding/sides-app/blob/main/api/_walletauth.js) in the live backend repo). Your wallet *is* your Dentro account.
- **MWA `signTransactions` for the escrow:** buying and "Report a problem" use transactions **built and partially signed by the server**
  (fee payer = Dentro operator, so the user needs no SOL). The wallet adds only the user's signature; the app keeps the server's
  signature, refuses a transaction the wallet modified, and returns it to the API, which checks it is byte-identical and sends it
  ([`sign-server-transaction.ts`](mobile/src/features/wallet/util/sign-server-transaction.ts)).
- **Escrow program (devnet):** [`programa/programs/sides_escrow`](programa/programs/sides_escrow), program id
  `3cUVpJ7ArvAA6EuaLeT3mbeZcbrxecopTNFwykHZXrZH`; test USDC mint `4fWtuA3Cu2GCezvQXS8ec7BK2VQUs5ikfB638BquRtTn`.
  Payment → vault, automatic release to the seller 24 h after the event, disputes frozen on-chain.
- **Phone-only features:** camera QR scan (check a Luma QR before buying/selling, and sell it), photo picker for ticket screenshots,
  local notifications for price alerts, tickets stored on the phone so the QR opens offline at the door, `.skr` domain and Seeker Genesis
  Token badge from the template.
- **Solana dApp Store:** release APK signed with Dentro's own key (not debug), `versionCode` bumped per release, listing kit
  (icon, banner, screenshots, texts, reviewer notes) and a step-by-step guide for the publisher account in [`dapp-store/`](dapp-store/).

## Setup

```bash
git clone https://github.com/Vacas-Coded/dentro-seeker && cd dentro-seeker
cd mobile && npm ci && npx expo run:android     # needs Android SDK + a device/emulator with an MWA wallet
```

- The app needs **no environment variables and no keys**: the API base is `expo.extra.apiBase` in [`mobile/app.json`](mobile/app.json)
  (`https://dentro.cloud/api`, Dentro's own domain; at start the app checks `/api/health` there and falls back to
  `https://sides-preview.vercel.app/api` if it does not answer in 4 s, see [`mobile/src/api/host-pick.ts`](mobile/src/api/host-pick.ts)). API reference for the app: [`mobile/API-MAP.md`](mobile/API-MAP.md).
- To run your own backend instead, copy [`.env.example`](.env.example) to `.env` (no real keys in the repo) and see
  "Dentro web app" below; then point `apiBase` at it.
- Release APK: built by GitHub Actions ([`.github/workflows/android.yml`](.github/workflows/android.yml): `expo prebuild` + Gradle
  `assembleRelease`, signed with an upload key kept in repo secrets). Tags `v*` publish the APK as a GitHub Release.

## Built during the hackathon (since 1 Dec 2026)

- **Mobile app (11–15 Dec, this repo, `mobile/`):** template scaffold + CI APK (#2); market with CoinGecko local-currency prices, buy into
  the escrow with MWA, What can pay, offline tickets, test-USDC faucet, camera QR check, price alerts (#3); SIWS domain/chain fixes and
  server-signature handling (#5); sell a side-event QR, Report a problem, "Open on web" (#6); first-run intro, "Network: Devnet" badge,
  What can pay with CoinGecko 24 h change / liquidity / example wallet, offline and error states, wallet-missing / cancel / expired-session
  handling (#8); Solana dApp Store listing kit in [`dapp-store/`](dapp-store/) (#9); Dentro look (theme, fonts, pixel posters) (#14);
  Profile tab, currency + language (EN/ES), buy with linked Luma, in-app feedback (#22); wallet "Scam site detected" help (#23);
  Redox's 13-Dec feedback: offers in the app, keyboard, own listing, short onboarding with the official CoinGecko symbol (#24);
  signed-in API E2E on devnet in CI (#25); event 👍 / 👎 and «Most wanted» sort (#36); market and event stats (#37); points with a
  daily claim (#38) and for going to an event (#42); event chat (#39); private 1:1 chats (#43); Dentro's own domain `dentro.cloud`
  with automatic fallback (#44); polish rounds from the testing loop (#26, #28, #29, #40, #41, #46, #49 Papito batch, #52 normal tickets in Sell).
- **Shared backend for the app:** Sign In With Solana for MWA wallets (Redox-Coding/sides-app#475), CoinGecko 24 h change in What can pay
  (sides-app#574), Privacy/Terms covering the Android app (sides-app#573).
- **Everything the app relies on was also built since 1 Dec** in the Dentro web app (local-currency prices, "what can pay", escrow
  release/disputes, QR reviewer, offers): see the web section below. The marketplace idea, escrow program skeleton and login predate it.

## Limitations (honest)

- **Devnet only.** The main app on mainnet shows payments as "Coming soon" until the escrow is audited; this APK points at the test API.
- **Offers** are in the app (make / withdraw an offer on a listing, money locked in the escrow, v0.5.2). **Chat** is in the app since
  v0.5.6: one public room per event and private 1:1 chats. Writing to a seller from a listing opens that private chat inside the app
  (#46, since v0.5.8); the Dentro web app keeps its own sign-in (email or wallet via Privy), separate from the wallet-signed-in app account.
- **Selling** is for side-event Luma QRs only (main-event ticket transfers stay on the web). Real Luma QRs are checked by the server's
  QR reviewer; a manual-review verdict means Dentro checks it by hand before it goes live.
- **Price alerts** are checked every minute while the app is running (local notification); no server push yet.
- **"What can pay"** values mainnet tokens (CoinGecko prices real assets); paying with a non-USDC token is a web-only beta on mainnet.
- **Seed Vault on a real Seeker** blocked payments from the old `*.vercel.app` address as "Scam site detected". Since v0.5.7 the app
  signs in and pays under Dentro's own domain `dentro.cloud`; Redox tested v0.7.2 on a physical Seeker and sign-in and payments with
  Seed Vault worked. Phantom or Solflare on devnet work too.
- Tested by CI (typecheck, lint, secret scan, signed APK build, screenshots of the release APK on an emulator in EN and ES, signed-in
  API E2E on devnet) and offline unit checks, plus a manual test of v0.7.2 on a physical Seeker by Redox (everything worked).

---

## Dentro web app (shared backend of the Seeker app)

Dentro is a mobile-first web app for people going to crypto events: hand over a side-event QR you can't use (or resell a main ticket),
with the buyer's money held in a Solana escrow until they confirm they got in.

> **Name:** the app was renamed from *Sides* to **Dentro** on 4 Dec 2026. Only the visible name changed: the repo (`sides-app`), Vercel projects/domains (`sides-preview`, `sides-main`), env vars (`SIDES_*`), database tables, browser storage keys and program ids keep the old name on purpose.

The web app and its API are the backend of Dentro for Seeker; the hackathon submission is the Seeker app above (one project, one track).
Test app: https://dentro.cloud (also https://sides-preview.vercel.app; browse without an account; to buy or sell, tap "Sign in or create an account": email code or a Solana wallet).

**Try it in 60 s:** open the test app → **Sign in or create an account** (email code) → Account › **Get 100 test USDC** → open any listing → **Pay**. All on devnet, free test money.

> Status, honestly: same code, two Vercel projects ([docs/test-vs-real.md](docs/test-vs-real.md)).
> **Test app** (`sides-preview`): Solana **devnet**, free test USDC ("Get 100 test USDC"), no real money. "Pay with any token" reads your
> wallet and shows the real CoinGecko valuation and Jupiter quote, but it is a **preview**: it never builds or sends a swap.
> **Main app** (`sides-main`): Solana **mainnet**; the swap to USDC is ready (beta cap $50), and payments say **"Coming soon"** until the
> escrow program is audited.

### What was built from 1 Dec 2026

Everything below is new for the hackathon (the marketplace, escrow program, login and chats existed before 1 Dec):

1. **Prices in your own currency** (issue #3). Sellers price in **USD, EUR, AED or GBP**. Buyers see the price in that currency plus the live
   USDC equivalent, using CoinGecko's USDC rates. The amount locked in escrow is recomputed at the live rate when the order is created,
   so a "€25" listing always costs €25 worth of USDC.
2. **Pay with any token: checkout** (issue #1). At checkout Dentro reads the buyer's Solana wallet, values every token with CoinGecko,
   checks on-chain liquidity, and says in plain words which tokens can pay (e.g. *"You can pay with USDC, SOL"*) and why others can't
   (*"Only $928 of liquidity. Swapping could lose you money."*, *"CoinGecko has no price for this token"*). Tapping a token shows a quote:
   how many tokens, what you get, what it's worth according to CoinGecko, price impact and a 1% margin.
3. **Swap to USDC on mainnet** (issue #2, in progress). One tap builds a Jupiter swap for the buyer's own wallet (Privy embedded wallet or
   Phantom/Solflare/Backpack), **simulates it on mainnet first**, then asks the wallet to approve. The server only forwards the exact
   transaction it built (HMAC ticket + message hash + ed25519 signature check). Then the buyer locks the payment in the escrow (devnet, beta).
4. **CoinGecko attribution** wherever prices are shown (issue #6): market, listing, sell form, checkout and wallet view, with the
   wording the listing asks for: "Data by CoinGecko API" (#407).
5. **Wallet view** (issue #4). The account sheet shows the tokens in your Solana wallet (mainnet), each valued with CoinGecko in
   USD, EUR, AED or GBP, the total, and in plain words which ones can pay ("You can pay with USDC, SOL"). Read-only, nothing is signed.
6. **Read-only wallet preview**: anyone can paste a Solana address at checkout and see which of its tokens could pay, without signing in a wallet.

Around the CoinGecko feature, the rest of the app was rebuilt in the same two weeks (~375 commits on `main` since 1 Dec; PR numbers in brackets):

- **Offers like OpenSea**: the offer's money is locked in the escrow, accepting it is the sale, otherwise it's refunded; Withdraw and a bell with notifications (#267).
- **Seller collateral**: optional bond locked by the seller, "🛡️ Collateral" badge, filter and sort, visible also signed out (#211, #217).
- **Ticket custody, Luma only**: two flows (transfer the ticket to Dentro on Luma, or upload the Luma QR / Wallet pass), per-event ticket profiles,
  Luma link optional to publish, and a QR reviewer that blocks duplicates and QRs of other events (#66, #202, #204, #257).
- **Escrow program**: automatic release after the event, disputes frozen on-chain, full refund if a dispute isn't decided in 30 days, payouts
  only to the parties' USDC accounts, daily executor cron (#56, #58, #231). Test app on devnet and main app on mainnet ("Coming soon") (#101).
- **My tickets**: QR full screen and saved on the phone so it opens offline at the door, the escrow steps as a plain-language timeline,
  report a problem (#45, #65).
- **Market**: OpenSea-style filters and an Activity tab with real sales (#284), a map of side events by day (#275), shareable listing,
  profile and event links with link previews (#46, #347), seller trust signals (#42 → #50).
- **Quality**: mobile passes on iPhone, Android and 320 px; accessibility (keyboard, screen readers, high contrast; #51, #214, #224);
  CI with secret scanner, syntax checks and a full-order E2E on devnet (#245); an in-app feedback tool with screenshots and voice notes (#396).

### How CoinGecko API is used (web)

CoinGecko is the source of every price, value and liquidity check in the feature. All calls are server-side (`api/_coingecko.js`), cached
for 60 s, and the key never reaches the browser.

| What the user sees | CoinGecko endpoint |
|---|---|
| "€25 ≈ 27.16 USDC", escrow amount for local-currency listings | `GET /simple/price?ids=usd-coin&vs_currencies=usd,eur,aed,gbp&include_last_updated_at=true` |
| Value of each token in the buyer's wallet, cross-check of DEX prices | `GET /simple/token_price/solana?contract_addresses=…&vs_currencies=usd&include_last_updated_at=true` |
| SOL value and network-fee hint | `GET /simple/price?ids=solana&vs_currencies=usd` |
| Liquidity, 24 h volume, deepest pool, on-chain price, token logo | `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |

Where users see CoinGecko data, each with the "Data by CoinGecko API" attribution (`web/pay.js`):

- **Market**: cards of local-currency listings show "≈ USDC" at the live rate; attribution under the grid.
- **Listing sheet**: the converted price next to the seller's price.
- **Sell form**: "today €25 ≈ 27.16 USDC" while you type the price.
- **Checkout · Pay with any token**: value of each token, which ones can pay and why, the quote (plus GeckoTerminal on-chain data and the Jupiter route).
- **Wallet view** (Account): each token and the total valued in USD, EUR, AED or GBP.

Safety rules applied with that data (`api/pay.js`): a token can pay only if CoinGecko prices it; DEX price and CoinGecko aggregated price
differ by less than 10%; total liquidity ≥ $25k and some volume in the last 24 h; the payment is under 2% of the deepest pool; and Jupiter's
quote costs at most 5% more than the CoinGecko value with price impact under 2%. Otherwise the token is blocked with a plain-language reason.

API plans: set `COINGECKO_API_KEY` and `COINGECKO_PLAN=demo|pro` (header `x-cg-demo-api-key` or `x-cg-pro-api-key`). Without a key the app
uses CoinGecko's public API for prices and GeckoTerminal's public API (CoinGecko's on-chain data, same schema) for pools.

### How Solana is used (web)

- **Wallets**: Privy embedded Solana wallet (email login) or Phantom / Solflare / Backpack.
- **Balances**: SPL Token and Token-2022 accounts + SOL read from mainnet RPC (Helius).
- **Swap**: Jupiter Swap API (ExactOut to USDC), versioned transaction, simulated with `simulateTransaction` before the user signs, sent by the server only if it is byte-identical to what it built.
- **Escrow**: minimal Anchor program `programa/programs/sides_escrow` (devnet `3cUVpJ7ArvAA6EuaLeT3mbeZcbrxecopTNFwykHZXrZH`): pay into an order vault, auto release to the seller 24 h after the event, dispute → arbiter split (or the buyer withdraws), full refund if a dispute is not decided in 30 days. USDC fixed in the binary. See docs/escrow-minimo.md.
- **Luma only (5-dic-2026)**: Dentro only takes events that work with Luma. The custody flow follows the event's public Luma page (ticket transfer on → the seller transfers it to Dentro, which accepts it and checks it shows in its Luma account; off → the seller uploads the Luma QR / Wallet pass, checked against that event and rebuilt clean). See docs/luma.md and docs/eventos-luma.md.

### Architecture

```
web/            vanilla JS PWA (index.html, app.js demo, real.js accounts, pay.js "Pay with any token")
privy-login/    small React bundle for Privy login + signing (built to web/privy/)
api/            Vercel serverless functions (Node): pay.js (CoinGecko + Jupiter), listings, orders (escrow), wallet, chat…
programa/       Anchor escrow program + tests
supabase/       SQL schema (RLS on, service role only)
tools/          local dev server, API + mobile browser tests, secret scanner
```

### Run it

```
cp .env.example .env    # fill what you have; see comments in api/_coingecko.js and api/_chain.js
npm ci && (cd privy-login && npm ci && npm run build)
node tools/dev_server.js            # http://127.0.0.1:18795
node tools/probar_api_v12.js        # API tests for this feature (real CoinGecko, Jupiter, mainnet simulation; nothing signed)
python3 tools/probar_real_v12.py    # mobile browser E2E (Playwright), screenshots in referencia/
node tools/escanear_secretos.js     # secret scanner (no keys in the repo)
python3 tools/probar_modo_v13.py    # test app vs main app checks (no secrets needed)
```

### Screenshots

Test app (https://sides-preview.vercel.app) on an iPhone 13, 11 Dec 2026. Signed-in state simulated (no real account, nothing signed); listings, events and CoinGecko prices are live; wallet balances are sample values.

| Market: events + side-event QRs | Listing: what was checked, who sells | Pay with any token (CoinGecko prices) |
|---|---|---|
| ![](docs/screenshots/dec11/market.png) | ![](docs/screenshots/dec11/sheet.png) | ![](docs/screenshots/dec11/tokens.png) |

| My tickets: protected until the event | Your QR, saved offline | Your Dentro wallet + tokens |
|---|---|---|
| ![](docs/screenshots/dec11/tickets.png) | ![](docs/screenshots/dec11/ticket.png) | ![](docs/screenshots/dec11/wallet.png) |

| Sell a side-event QR (Luma) | Map of side events | Make an offer: the money is locked in escrow |
|---|---|---|
| ![](docs/screenshots/dec11/sell.png) | ![](docs/screenshots/dec11/map.png) | ![](docs/screenshots/dec11/offer.png) |

| Bell: your offers + offers on your tickets | Demo video script | |
|---|---|---|
| ![](docs/screenshots/dec11/offers.png) | [docs/demo-video-script.md](docs/demo-video-script.md) | |

### Attribution

Data by [CoinGecko API](https://www.coingecko.com/?utm_source=sides&utm_medium=referral) · On-chain data by
[GeckoTerminal](https://www.geckoterminal.com/?utm_source=sides&utm_medium=referral) · Swap routes by [Jupiter](https://jup.ag).
