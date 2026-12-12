#!/usr/bin/env node
// Renders the dApp Store listing graphics (icon, banner, feature graphic) and the Android adaptive icon layers from
// the Dentro logo (web/icons/logo.svg geometry) with headless Chromium. No network, no secrets.
// Usage: PLAYWRIGHT_CORE=/path/to/playwright-core CHROMIUM=/path/to/chrome node dapp-store/tools/render-assets.js
const path = require('path')
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')

const ROOT = path.join(__dirname, '..', '..')
const OUT = path.join(ROOT, 'dapp-store')
const MOBILE = path.join(ROOT, 'mobile', 'assets', 'images')

const GRAD = '<linearGradient id="g" x1="0" y1="512" x2="512" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#66A2FB"/><stop offset="1" stop-color="#A08EF9"/></linearGradient>'
// Ticket centred on (0,0), 512-unit logo scale.
const TICKET = (fill = '#141416') =>
  `<g transform="rotate(-12)"><mask id="t" maskUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="400"><rect x="-153.3" y="-101.35" width="306.6" height="202.7" rx="32" fill="#fff"/><circle cx="-153.3" cy="0" r="34.5" fill="#000"/><circle cx="153.3" cy="0" r="34.5" fill="#000"/><line x1="44.1" y1="-71.2" x2="44.1" y2="72" stroke="#000" stroke-width="10.6" stroke-linecap="round" stroke-dasharray="11 22"/></mask><rect x="-170" y="-120" width="340" height="240" fill="${fill}" mask="url(#t)"/></g>`

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${GRAD}</defs>${body}</svg>`

// Store icon: full-bleed square (the store asks for no transparency; it rounds the corners itself).
const icon = svg(512, 512, `<rect width="512" height="512" fill="url(#g)"/><g transform="translate(256 256)">${TICKET()}</g>`)

// Adaptive icon: background = gradient, foreground = ticket inside the 66/108 safe circle.
const adaptiveBg = svg(1024, 1024, `<g transform="scale(2)"><rect width="512" height="512" fill="url(#g)"/></g>`)
const adaptiveFg = svg(1024, 1024, `<g transform="translate(512 512) scale(1.42)">${TICKET()}</g>`)
// Splash: rounded logo on the dark splash background (transparent around it).
const splash = svg(
  1024,
  1024,
  `<g transform="scale(2)"><rect width="512" height="512" rx="112" fill="url(#g)"/><g transform="translate(256 256)">${TICKET()}</g></g>`,
)

const page = (w, h, inner) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:${w}px;height:${h}px;overflow:hidden;font-family:Inter,Roboto,"Segoe UI",Arial,sans-serif;background:#0B0B12;color:#fff}
.bg{position:absolute;inset:0;background:radial-gradient(1200px 600px at 85% -10%,rgba(160,142,249,.55),transparent 60%),radial-gradient(900px 600px at -10% 110%,rgba(102,162,251,.45),transparent 60%),#0B0B12}
.logo{border-radius:22%;box-shadow:0 20px 60px rgba(0,0,0,.45)}
h1{font-weight:800;letter-spacing:-.02em}
.pill{display:inline-flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);border-radius:999px;padding:10px 18px;font-size:22px;color:#E6E6EA}
.dot{width:10px;height:10px;border-radius:50%;background:#A08EF9}
.mut{color:#B9BAC8}
</style></head><body><div class="bg"></div>${inner}</body></html>`

const logoTag = (size) =>
  `<img class="logo" width="${size}" height="${size}" src="data:image/svg+xml;base64,${Buffer.from(
    svg(512, 512, `<rect width="512" height="512" rx="112" fill="url(#g)"/><g transform="translate(256 256)">${TICKET()}</g>`),
  ).toString('base64')}">`

const banner = page(
  1200,
  600,
  `<div style="position:absolute;inset:0;display:flex;align-items:center;gap:56px;padding:0 80px">
    ${logoTag(240)}
    <div style="display:flex;flex-direction:column;gap:22px">
      <h1 style="font-size:96px;line-height:1">Dentro</h1>
      <div style="font-size:36px;line-height:1.25;max-width:720px">Resell crypto event tickets.<br><span class="mut">Money waits in escrow until you're in.</span></div>
      <div style="display:flex;gap:14px;flex-wrap:wrap">
        <span class="pill"><span class="dot"></span>Escrow on Solana</span>
        <span class="pill"><span class="dot" style="background:#8DC63F"></span>Prices by CoinGecko</span>
      </div>
    </div>
  </div>`,
)

const feature = page(
  1200,
  1200,
  `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center;padding:80px">
    ${logoTag(360)}
    <h1 style="font-size:132px;line-height:1">Dentro</h1>
    <div style="font-size:46px;line-height:1.3">Resell crypto event tickets.<br><span class="mut">Money waits in escrow until you're in.</span></div>
    <div style="display:flex;gap:16px"><span class="pill" style="font-size:28px"><span class="dot"></span>Escrow on Solana</span><span class="pill" style="font-size:28px"><span class="dot" style="background:#8DC63F"></span>Prices by CoinGecko</span></div>
  </div>`,
)

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const shot = async (html, w, h, file, transparent = false) => {
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await p.setContent(html)
    await p.screenshot({ path: file, omitBackground: transparent })
    await p.close()
    console.log('wrote', path.relative(ROOT, file))
  }
  const raw = (s) => `<!doctype html><html><body style="margin:0;background:transparent">${s}</body></html>`
  await shot(raw(icon), 512, 512, path.join(OUT, 'icon-512.png'))
  await shot(banner, 1200, 600, path.join(OUT, 'banner-1200x600.png'))
  await shot(feature, 1200, 1200, path.join(OUT, 'feature-graphic-1200x1200.png'))
  await shot(raw(adaptiveBg), 1024, 1024, path.join(MOBILE, 'android-icon-background.png'))
  await shot(raw(adaptiveFg), 1024, 1024, path.join(MOBILE, 'android-icon-foreground.png'), true)
  await shot(raw(splash), 1024, 1024, path.join(MOBILE, 'splash-icon.png'), true)
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
