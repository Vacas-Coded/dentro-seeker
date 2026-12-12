# Dentro API map (for the mobile app)

Base URL: `https://sides-preview.vercel.app/api` (test app, devnet). In the app it comes from `expo.extra.apiBase`
in `app.json` (`src/api/config.ts`). The app never calls CoinGecko directly: `api/_coingecko.js` does it server-side,
so the CoinGecko key never ships in the APK. Typed client: `src/api/` (`client.ts`, `types.ts`, `wallet-auth.ts`).

## Conventions

- JSON in, JSON out. Success is `{ok:true, …}`; failure is `{ok:false, error:"<code>", reason?}` with an HTTP status.
  `500 internal_error`, `429 rate_limited` (+ `retry-after`). Body limit 2.5 MB.
- Auth: `Authorization: Bearer <token>`. Today the web uses a Privy JWT. The mobile app will use the wallet sign-in
  token `dw1.…` (see "Wallet sign-in" below). No cookies. Blocked accounts get `403 account_blocked` on writes.
- No CORS needed (native fetch). `/api/rpc` rejects native apps (origin-locked): use a public devnet RPC for reads.
- **Network split:** `/api/orders`, `/api/wallet`, `/api/listings` run on the deployment network (devnet on
  sides-preview). `/api/pay` (tokens, quote, swap), `/api/balance` and `/api/tx` always use **Solana mainnet**.
- CoinGecko attribution is not returned by the API: the client shows "Data by CoinGecko API" linking to
  coingecko.com wherever prices/rates appear (`COINGECKO_ATTRIBUTION` in `src/api/config.ts`). The web also shows
  "On-chain data by GeckoTerminal" next to pool data.

## Events (no endpoint)

The event catalogue is static: `api/_catalog.js` (what the server accepts) mirrors `EVENTS` in `web/app.js`
(names, dates, venue, sides). The app must bundle its own copy. IDs: `ethdenver27` (side events only), `token27`,
`breakpoint27`, `dasnyc27`, `ethcc27`, `hkweb3fest27`, `btcprague27`, `ethprague27`, `ethconf27`, `bitcoin27`,
`token2049sg27`, `devcon9`. Entry: `{name, sideOnly, city, start, end, tiers[], sides:{id:name}}`.

## Listings: `api/listings.js`

| Call                                                           | Auth   | Response                                                                                                                                  |
| -------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /listings[?event=<id>]`                                   | –      | `{listings: Listing[]}` (≤300, newest first, active only; cached 5 s)                                                                     |
| `GET /listings?mine=1`                                         | Bearer | `{listings}` + private fields (`draft, payout_wallet, has_qr, custody_*`, `ticket`, `collateral`, `luma`)                                 |
| `GET /listings?activity=1[&event=]`                            | –      | `{activity:[{t:"sale"\|"offer"\|"list", at, price, cur, fiat, ev, kind, side, tier, lid, from, to}]}`                                     |
| `POST /listings`                                               | Bearer | create: `{client_id?, event_id, kind:"qr"\|"transfer", side_id\|tier, price, currency?, note?, qr?, …}` → `201 {listing, review}`         |
| `POST /listings?check=1`                                       | Bearer | dry-run QR check `{event_id, side_id, qr, …}` → `{verdict, reason, evt}`                                                                  |
| `POST /listings?sample_qr=1`                                   | Bearer | test app only: `{event_id, side_id}` → `{text, qr:<PNG data URL>, sample:true}`; `409 no_sample_for_side` (used by Sell)                  |
| `PATCH /listings?id=`                                          | Bearer | `{price}` or `{publish:true, price, currency?, note?}` → `{listing}`                                                                      |
| `DELETE /listings?id=`                                         | Bearer | `{listing, returned, collateral}`                                                                                                         |
| `GET /listings?bids=1&event=[&tier=]`                          | –      | collection bids (sides-app#586): `{allowed, available, tiers, pay_minutes, bids:[{id, tier, amount, expires_at, bidder}]}`                |
| `GET /listings?bids=mine` / `?bids=seller`                     | Bearer | `{bids}` / `{listings:[{listing, bids, waiting}]}`                                                                                        |
| `POST /listings?bid=1` / `?bid=cancel` / `?bid=accept`         | Bearer | `{event_id, tier, amount, days?}` / `{bid_id}` / `{bid_id, listing_id}` → `{bid}`; Luma-transfer events only (`409 bids_not_allowed`)     |
| `POST /listings?offer=1` / `?offer=withdraw` / `?offer=decide` | Bearer | `{id, amount, ticket_email?}` → `{offer, order, tx, sign_with}` (sign, then `orders?action=submit`) / `{offer_id}` / `{offer_id, accept}` |
| `GET /me?inbox=1`                                              | Bearer | `{items:[{kind, title, offer?}], unread, my_offers}` (test app)                                                                           |

`Listing` (public): `{id, event_id, kind, side_id, tier, price_usdc, currency:"USD"|"EUR"|"AED"|"GBP"|null,
price_fiat, custody, status, note, created_at, qr_verdict, custody_flow, custody_platform,
seller:{id, name, since, u, d, sales}, luma?, collateral?}`.
`price_fiat`/`currency` is the seller's price; `price_usdc` is its USDC value from CoinGecko at publish time and is
recomputed live at purchase. Limits: 1–10,000 USDC.

## USDC rates: `GET /pay?rates=1` (CoinGecko)

No auth, cached 30 s. `{usdc:{usd, eur, aed, gbp}, updated_at:<unix s>, source:"coingecko", plan:"public"|"demo"|"pro",
mainnet_swap, max_swap_usd}` — value of 1 USDC in each currency (CoinGecko `simple/price?ids=usd-coin`).
Shown on the home screen with attribution.

## "What can pay": wallet token valuation (`api/pay.js`, mainnet)

- `GET /pay?tokens=1&address=<any address>&need=<usdc>` — no auth, works for any wallet.
  `{network:"solana-mainnet", address, need_usdc, rules:{minLiquidityUsd, maxShareOfPool, maxPriceGap, slippageBps,
maxPriceImpact, maxOverpay, minVolume24hUsd, solReserve, maxSwapUsd}, plan, sources, sol, sol_usd, tokens[], hidden,
onchain_error}`.
  Token: `{mint, amount, decimals, symbol, name, image, price_usd, price_source, onchain_price_usd,
aggregated_price_usd, liquidity_usd, volume_24h_usd, pool:{address,name,liquidity_usd}|null, value_usd, status,
reason, estimate_in, data_source, change_24h_pct}` (`change_24h_pct`: CoinGecko 24 h price change in %, for SOL and the
  6 most valuable tokens; from sides-app#574, absent on older deployments); `status` ∈ `usdc | ok | over_beta_limit | not_enough | low_liquidity |
unreliable | no_liquidity_data | no_price` (sorted in that order), `reason` is plain English.
- `GET /pay?quote=1&mint=&usdc=` — no auth. Jupiter ExactOut quote checked against CoinGecko:
  `{router:"jupiter", quote:{mint, symbol, usdc_out, in_amount, in_max, price_impact, cost_usd, overpay, route, ok,
reason, …}}`; `409 {error:<status>, reason}` when it can't pay.
- `POST /pay {action:"build", mode:"real", mint, usdc, listing_id?}` (Bearer) → `{tx:<base64 VersionedTransaction,
unsigned>, sign_with, simulation, quote, expires_at (90 s), ticket}`; then
  `POST /pay {action:"send", mode:"real", tx:<signed base64>, ticket}` → `{sig, explorer}`;
  `GET /pay?swap=<sig>` (Bearer) → `{state:"pending"|"confirmed"|"failed", usdc_received}`. Mainnet only.

## Orders and escrow: `api/orders.js` (devnet on the test app)

| Call                                                                             | Auth   | Body → Response                                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /orders`                                                                    | Bearer | `{orders: Order[]}` (as buyer and seller)                                                                                                                                                                 |
| `GET /orders?id=[&qr=1]`                                                         | Bearer | `{order: Order + {qr?:dataURL, rated, opens, claims}}`                                                                                                                                                    |
| `POST /orders`                                                                   | Bearer | `{listing_id, ticket_email?}` → `201 {order:{id, state:"pending", price, fee_buyer, fee_network, total, currency, price_fiat, network, escrow_order, expires_at, release_at}, tx, sign_with, collateral}` |
| `POST /orders?action=submit`                                                     | Bearer | `{id, tx:<signed base64>}` → `200 {state, sig, url}` or `202 {state:"confirming"}` (poll `GET /orders?id=` until `confirming:false`)                                                                      |
| `POST /orders?action=cancel`                                                     | Bearer | `{id}` → `{state}` (call it if the user rejects signing)                                                                                                                                                  |
| `POST /orders?action=report`                                                     | Bearer | buyer "Report a problem" `{id, reason, detail?}` → `{tx\|null, sign_with, op:"report"}`; sign like the purchase, then `?action=submit`                                                                    |
| `POST /orders?action=prepare`                                                    | Bearer | `{id, op:"confirm"\|"dispute", reason?, detail?}` → `{tx\|null, sign_with, op}`                                                                                                                           |
| `POST /orders?action=issue` / `report` / `evidence` / `qr_open` / `ticket_email` | Bearer | see `api/orders.js`                                                                                                                                                                                       |

**Transaction model:** `tx` is a **legacy `Transaction`, base64**, fee payer = Dentro operator, already
`partialSign`ed by the server. The buyer only adds the `sign_with` signature (no SOL needed) → with MWA use
`signTransactions` (not sign-and-send), re-serialize the full tx to base64 and `POST ?action=submit`. Blockhash +
reservation live 150 s. The server checks the message hash, fee payer, signatures and the 0.05 USDC network fee.
Errors: `402 insufficient_funds {need, have}`, `409 no_wallet | listing_unavailable | ticket_not_in_custody |
over_order_limit`, `503 escrow_coming_soon | payments_paused`.

`Order`: `{id, role, state, price, currency, price_fiat, fee_buyer, fee_seller, fee_network, created_at, paid_at,
network, tx_sig, escrow_order, issue_at, dispute_at, release_at, closed_at, confirming, sigs:[{k,sig,url}],
listing:{id, event_id, kind, side_id, tier, note, custody}, other:{id,name,…}, collateral, rated}`.

## Faucet and devnet wallet: `api/wallet.js`

- `GET /wallet` (Bearer) → `{network, address, usdc, sol, mint}` (test USDC on devnet).
- `POST /wallet {action:"faucet"}` (Bearer, test app only) → mints 100 test USDC to the profile wallet, server signs
  everything: `{network:"devnet", sig, url, usdc, confirming}`. Limits: 3/day; `409 enough_test_funds` (≥1000),
  `409 no_wallet`; main app `403 faucet_unavailable`.

## Wallet sign-in: `/api/me` (Redox-Coding/sides-app#475)

No auth header on these two calls:

1. `POST /me {action:"wallet_challenge", domain?}` → `{message|null, fields:{domain, statement, version:"1",
chainId:"devnet", nonce, issuedAt, expirationTime}, expires_at}`. Pass `fields` as the MWA `signIn` payload; the app sends
   `chainId` as `solana:devnet` (both accepted) and asks for `domain: "sides-preview.vercel.app"` (its MWA identity host, allowed
   since sides-app#556; older deployments ignore it and answer `dentro-seeker`).
2. `POST /me {action:"wallet_login", signedMessage:<base64>, signature:<base64>, publicKey:<base58|base64>}`
   (MWA `signIn` output) or `{action:"wallet_login", message, signature, address}` →
   `{token:"dw1.…", token_type:"Bearer", expires_at, address, profile, …}`.

Then `Authorization: Bearer dw1.…` on every authenticated call (30 days). Errors: `400 bad_message | wrong_domain |
bad_address | address_mismatch | wrong_network`, `401 challenge_expired | bad_nonce | bad_signature`,
`403 account_blocked`, `429`. Implemented in `src/api/wallet-auth.ts`. `wallet_challenge` already answers on
sides-preview (checked 11-Dec); if a deployment lacks the actions, the API answers with a Privy-auth error and the
app shows "Not available yet".

Existing `/me` (Privy): `GET|POST` → `{profile:{id, privy_did, email, solana_address, display_name, created_at,
last_login_at, blocked_at}, wallet_kind, admin, blocked}`; `PATCH {display_name}`; `GET ?inbox=1`.

## Health and config

- `GET /health` → `{ok, provider:"helius", configured, reachable, slot, escrow_lib, network, escrow}`.
- `GET /config` returns **JavaScript**: `window.SIDES_NET=Object.freeze({network, escrow, program_id, usdc_mint,
faucet, label, cluster, max_order, network_fee, treasury, …})` — strip the prefix to parse.

## Devnet constants (`api/_net.js` defaults; Vercel env can override)

| Item           | Value                                                 |
| -------------- | ----------------------------------------------------- |
| Escrow program | `3cUVpJ7ArvAA6EuaLeT3mbeZcbrxecopTNFwykHZXrZH`        |
| Test USDC mint | `4fWtuA3Cu2GCezvQXS8ec7BK2VQUs5ikfB638BquRtTn`        |
| Treasury       | `BzuJxxQiaJ9oN1TCPXiKnRovHMP1GnAmP2mo5e6nyEmj`        |
| Network fee    | 0.05 USDC per purchase                                |
| Explorer       | `https://explorer.solana.com/tx/<sig>?cluster=devnet` |
