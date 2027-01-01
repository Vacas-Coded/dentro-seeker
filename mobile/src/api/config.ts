import Constants from 'expo-constants'

import { networkOf } from '@/api/network'

// The app only ever talks to the Dentro API, which proxies CoinGecko server-side.
// No API keys live in the app: the CoinGecko key stays in the API's environment.
const DEFAULT_API_BASE = 'https://sides-preview.vercel.app/api'

type DentroExtra = { apiBase?: string; network?: string; identityUri?: string }

const extra = (Constants.expoConfig?.extra ?? {}) as DentroExtra

// 14-Dec: app.json points at the own domain (https://dentro.cloud). These are only the *preferred* host: the host
// actually used (API base, web base, MWA identity uri, SIWS domain) is chosen at start by api/host.ts, which falls back
// to sides-preview.vercel.app when the own domain does not answer Dentro's /api/health within 4 s.
export const PRIMARY_API_BASE = (extra.apiBase || DEFAULT_API_BASE).replace(/\/$/, '')
export const PRIMARY_WEB_BASE = (extra.identityUri || PRIMARY_API_BASE.replace(/\/api$/, '')).replace(/\/$/, '')
export const API_NETWORK = networkOf(extra.network)
export const IS_MAINNET = API_NETWORK === 'mainnet'
/** MWA chain of the escrow rail. Never mixed with the mainnet swap rail (that one stays on the web app). */
export const DENTRO_CLUSTER = `solana:${API_NETWORK}` as `solana:${string}`
export const NETWORK_LABEL = API_NETWORK.charAt(0).toUpperCase() + API_NETWORK.slice(1)

// Public pages for the store listing and the Settings screen: `${host.web}/privacy` and `${host.web}/terms`
// (api/host.ts), so they open on whichever host is live.
export const SUPPORT_EMAIL = 'send.dentro@gmail.com'
export const SOURCE_URL = 'https://github.com/Vacas-Coded/dentro-seeker'

// Attribution required wherever CoinGecko data is shown.
export const COINGECKO_ATTRIBUTION = {
  label: 'Data by CoinGecko API',
  url: 'https://www.coingecko.com/?utm_source=dentro-seeker&utm_medium=referral',
} as const
