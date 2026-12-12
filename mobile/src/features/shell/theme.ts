import type { ImageSourcePropType } from 'react-native'

/**
 * Dentro design tokens, taken from the web app (web/index.html :root + the 9-10 Dec redesign) so the Seeker app
 * looks like https://sides-preview.vercel.app. Uniwind classes get the same values from src/global.css
 * (bg-brand, text-ok, font-display, the retuned neutral ramp and the HeroUI variables).
 */
export const colors = {
  bg: '#0d0d12',
  bg2: '#16161e',
  bg3: '#20202a',
  card: '#17171f',
  bd: '#262632',
  bd2: '#373746',
  tx: '#f5f5f0',
  mut: '#a1a1aa',
  acc: '#a78bfa',
  acc2: '#60a5fa',
  accSoft: '#c4b5fd',
  accInk: '#141416',
  ok: '#5eead4',
  neg: '#f87171',
  warn: '#fbbf24',
  warnSoft: '#fde68a',
  sample: '#e8e08a',
} as const

export const gradients = {
  /** Brand: buttons, logo tile, prices (web --grad). */
  brand: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
  /** Card body (web .card.lst.tkt). */
  card: 'linear-gradient(180deg, #191922, #15151c)',
  /** Ticket stub / date block (web .tkt .stub, .sdt). */
  stub: 'linear-gradient(170deg, rgba(167,139,250,0.22), rgba(96,165,250,0.08))',
  stubOk: 'linear-gradient(170deg, rgba(94,234,212,0.16), rgba(96,165,250,0.08))',
  /** Hero scrim over the pixel art (web .hero-in). */
  scrim: 'linear-gradient(180deg, rgba(9,8,20,0) 0%, rgba(9,8,20,0.35) 45%, rgba(9,8,20,0.88) 100%)',
  /** Empty-state icon tile (web .empty .eic). */
  tile: 'linear-gradient(45deg, rgba(96,165,250,0.18), rgba(167,139,250,0.24))',
} as const

export const radii = { sm: 12, md: 16, lg: 18, xl: 24, pill: 999 } as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const

/** Font families registered natively by the expo-font plugin (app.json). */
export const fonts = { display: 'Righteous', body: 'Inter', mono: 'JetBrainsMono' } as const

export const shadows = {
  glow: '0 10px 30px -12px rgba(124,108,255,0.45)',
  button: '0 8px 22px -12px rgba(140,120,255,0.8)',
  logo: '0 4px 14px -4px rgba(140,120,255,0.6)',
} as const

/** Per-event accent (web app.js HACC), used for the hero corner brackets and kicker. */
export const EVENT_ACCENT: Record<string, string> = {
  ethdenver27: 'rgb(110,120,255)',
  token27: 'rgb(240,143,94)',
  dasnyc27: 'rgb(201,151,74)',
  ethconf27: 'rgb(47,181,201)',
  ethcc27: 'rgb(255,140,110)',
  hkweb3fest27: 'rgb(236,72,153)',
  btcprague27: 'rgb(247,147,26)',
  ethprague27: 'rgb(58,166,160)',
  bitcoin27: 'rgb(226,115,58)',
  breakpoint27: 'rgb(153,69,255)',
  token2049sg27: 'rgb(255,107,107)',
  devcon9: 'rgb(246,185,138)',
}

/** Pixel-art banners from web/pixelhero.js, rendered by scripts/render-web-art.js. */
export const EVENT_ART: Record<string, ImageSourcePropType> = {
  ethdenver27: require('../../../assets/web/event-ethdenver27.png'),
  token27: require('../../../assets/web/event-token27.png'),
  dasnyc27: require('../../../assets/web/event-dasnyc27.png'),
  ethconf27: require('../../../assets/web/event-ethconf27.png'),
  ethcc27: require('../../../assets/web/event-ethcc27.png'),
  hkweb3fest27: require('../../../assets/web/event-hkweb3fest27.png'),
  btcprague27: require('../../../assets/web/event-btcprague27.png'),
  ethprague27: require('../../../assets/web/event-ethprague27.png'),
  bitcoin27: require('../../../assets/web/event-bitcoin27.png'),
  breakpoint27: require('../../../assets/web/event-breakpoint27.png'),
  token2049sg27: require('../../../assets/web/event-token2049sg27.png'),
  devcon9: require('../../../assets/web/event-devcon9.png'),
}

export const ART = {
  logoBar: require('../../../assets/web/logo-bar.png') as ImageSourcePropType,
  logoMark: require('../../../assets/web/logo-mark.png') as ImageSourcePropType,
  pixelTicket: require('../../../assets/web/pixel-ticket.png') as ImageSourcePropType,
}
