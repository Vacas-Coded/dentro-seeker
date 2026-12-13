# Dentro for Seeker (mobile)

Native Android app of [Dentro](https://dentro.cloud) for Solana Seeker, built with Expo / React Native.
It started from the official Solana Mobile template **expo-kit-wallet**:

```bash
npx solana-mobile@0.7.0 create mobile -t expo-kit-wallet --pm npm --skip-git --skip-install
```

- Connect and sign with **Mobile Wallet Adapter** (devnet). Home screen: connect, show the address, sign a test
  message, sign in to Dentro with the wallet (Sign In With Solana).
- Data comes only from the Dentro API (`expo.extra.apiBase` in `app.json`: `https://dentro.cloud/api`, with an automatic
  fallback to `https://sides-preview.vercel.app/api` when the own domain does not answer `/api/health` in 4 s), which calls CoinGecko server-side. **No API key is in the app.**
  Every screen with CoinGecko data shows "Data by CoinGecko API". Endpoints: [API-MAP.md](./API-MAP.md).
- The APK is built by GitHub Actions (`.github/workflows/android.yml`): `expo prebuild` + Gradle `assembleRelease`,
  signed with the upload keystore kept in repo secrets. Tags `v*` publish a GitHub Release with the APK.

---

This is an [Expo](https://expo.dev) development-client app template for Solana Mobile wallets. It uses
[@solana/kit](https://www.solanakit.com/) and [@wallet-ui/react-native-kit](https://wallet-ui.dev/) to connect to a
mobile wallet, read account state, and run example wallet actions.

## Technologies

- [@solana/kit](https://www.solanakit.com/)
- [@wallet-ui/react-native-kit](https://wallet-ui.dev/)
- [Expo](https://expo.dev)
- [HeroUI Native](https://heroui.com/docs/native)
- [Uniwind](https://uniwind.dev/) (Tailwind CSS for React Native)

## Included wallet flows

- Connect and disconnect a mobile wallet.
- Read the connected account balance and recent activity for the selected cluster.
- Show the connected wallet's primary `.skr` domain and a "Seeker verified" badge when it holds a Seeker Genesis Token.
- Sign a message with the connected account.
- Sign a memo transaction.
- Sign a Solana Sign-In payload.
- Sign and submit a memo transaction after checking the connected account can pay the transaction fee.

## Get started

1. Install dependencies.

   ```bash
   npm install
   ```

2. Build and run the Android development client.

   ```bash
   npm run android
   ```

This template depends on native modules and `expo-dev-client`, so use a development build instead of Expo Go.

You can start developing by editing the files inside the `src` directory. Expo Router routes live in `src/app`, and
feature code lives in `src/features`.

## Wallet and network notes

- Devnet and Testnet have default RPC URLs. Localhost and Mainnet are disabled until you add an RPC URL in
  Settings > Cluster.
- The `.skr` domain and Seeker Genesis Token lookups always read from mainnet through the public
  `https://api.mainnet-beta.solana.com` RPC, whichever cluster is selected.
- The app asks the selected mobile wallet to approve connection, message signing, sign-in, transaction signing, and
  transaction submission requests.
- The sign-and-send demo creates a Memo Program transaction with the text entered in the app. It checks the wallet
  balance for the estimated fee before submitting.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Solana documentation](https://solana.com/docs): Learn how to build on Solana.
- [Solana Kit documentation](https://www.solanakit.com/): Learn how to use the JavaScript SDK for Solana.
- [Uniwind documentation](https://uniwind.dev/): Learn how to style your app with Tailwind CSS.
- [Wallet UI documentation](https://wallet-ui.dev/): Learn how to build wallet-enabled Solana apps on web and mobile.
