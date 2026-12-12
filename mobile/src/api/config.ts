import Constants from 'expo-constants'

// The app only ever talks to the Dentro API, which proxies CoinGecko server-side.
// No API keys live in the app: the CoinGecko key stays in the API's environment.
const DEFAULT_API_BASE = 'https://sides-preview.vercel.app/api'

type DentroExtra = { apiBase?: string; network?: string }

const extra = (Constants.expoConfig?.extra ?? {}) as DentroExtra

export const API_BASE = (extra.apiBase || DEFAULT_API_BASE).replace(/\/$/, '')
// The Dentro web app on the same deployment (offers and chat still live there).
export const WEB_BASE = API_BASE.replace(/\/api$/, '')
export const API_NETWORK = extra.network || 'devnet'

// MWA app identity. Its host is also the SIWS sign-in domain, so wallets see a matching domain (no mismatch warning).
export const APP_IDENTITY_URI = 'https://sides-preview.vercel.app'
export const APP_DOMAIN = APP_IDENTITY_URI.replace(/^https?:\/\//, '').replace(/\/.*$/, '')

// Attribution required wherever CoinGecko data is shown.
export const COINGECKO_ATTRIBUTION = {
  label: 'Data by CoinGecko API',
  url: 'https://www.coingecko.com/?utm_source=dentro-seeker&utm_medium=referral',
} as const
