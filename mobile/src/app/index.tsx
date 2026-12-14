import { Redirect } from 'expo-router'

// Wallet left the tab bar (feedback bca2474b): the app opens on the Market, the wallet lives in Profile › Wallet.
export default function Index() {
  return <Redirect href="/market" />
}
