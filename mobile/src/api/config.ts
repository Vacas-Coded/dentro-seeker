import Constants from 'expo-constants'

// The app only ever talks to the Dentro API, which proxies CoinGecko server-side.
// No API keys live in the app: the CoinGecko key stays in the API's environment.
const DEFAULT_API_BASE = 'https://sides-preview.vercel.app/api'

type DentroExtra = { apiBase?: string; network?: string; identityUri?: string }

const extra = (Constants.expoConfig?.extra ?? {}) as DentroExtra

export const API_BASE = (extra.apiBase || DEFAULT_API_BASE).replace(/\/$/, '')
// The Dentro web app on the same deployment (offers and chat still live there).
export const WEB_BASE = API_BASE.replace(/\/api$/, '')
export const API_NETWORK = extra.network || 'devnet'
/** MWA chain of the escrow rail. Never mixed with the mainnet swap rail (that one stays on the web app). */
export const DENTRO_CLUSTER = `solana:${API_NETWORK}` as `solana:${string}`
export const NETWORK_LABEL = API_NETWORK.charAt(0).toUpperCase() + API_NETWORK.slice(1)

// MWA app identity. Its host is also the SIWS sign-in domain, so wallets see a matching domain (no mismatch warning).
// Seed Vault Wallet blocks payments from *.vercel.app identities ("Scam site detected"): once Dentro has its own domain,
// set `extra.identityUri` in app.json (the API must accept that host as SIWS domain first). Until then, see
// features/wallet/data-access/wallet-identity.ts (compatibility mode).
export const APP_IDENTITY_URI = (extra.identityUri || 'https://sides-preview.vercel.app').replace(/\/$/, '')
export const APP_DOMAIN = APP_IDENTITY_URI.replace(/^https?:\/\//, '').replace(/\/.*$/, '')

// Public pages for the store listing and the Settings screen.
export const PRIVACY_URL = `${WEB_BASE}/privacy`
export const TERMS_URL = `${WEB_BASE}/terms`
export const SUPPORT_EMAIL = 'send.dentro@gmail.com'
export const SOURCE_URL = 'https://github.com/Vacas-Coded/dentro-seeker'

// Attribution required wherever CoinGecko data is shown.
export const COINGECKO_ATTRIBUTION = {
  label: 'Data by CoinGecko API',
  url: 'https://www.coingecko.com/?utm_source=dentro-seeker&utm_medium=referral',
} as const
