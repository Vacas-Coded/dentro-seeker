// The one setting that decides which Solana network this build uses: app.json › extra.network. No imports, so
// scripts/test-network.mjs runs it with plain Node.

export type Network = 'devnet' | 'mainnet'

/** Anything that isn't exactly "mainnet" is the test network: a typo can never turn real money on. */
export function networkOf(value: unknown): Network {
  return value === 'mainnet' ? 'mainnet' : 'devnet'
}

/**
 * True when this build runs on another network than the last one opened on this phone. Every build before this setting
 * existed was devnet and saved nothing, so «nothing saved» counts as devnet.
 */
export function networkChanged(saved: string | undefined, now: Network) {
  return networkOf(saved) !== now
}

/** Solana Explorer page (`tx/…`, `address/…` or nothing) on this build's network. */
export function explorerUrl(network: Network, path = '') {
  return `https://explorer.solana.com/${path}${network === 'mainnet' ? '' : '?cluster=devnet'}`
}

/** Public RPC of each network. Only the wallet balance and activity screens read it; payments go through the Dentro API. */
export const PUBLIC_RPC: Readonly<Record<Network, string>> = {
  devnet: 'https://api.devnet.solana.com',
  mainnet: 'https://api.mainnet-beta.solana.com',
}
