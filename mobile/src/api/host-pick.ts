// Which Dentro host the app talks to (14-Dec, own domain dentro.cloud). Pure logic, no React Native imports, so
// scripts/test-host.mjs can run it in node.
//
// The APK must work before and after the DNS of the own domain points at Vercel: at start the app asks
// `<primary>/api/health` and only uses the primary host when it answers Dentro's health JSON ({ ok: true, network })
// for the same network within 4 s. Otherwise (no DNS, parked page, timeout, other network) it uses the fallback
// (sides-preview.vercel.app). The chosen host is the API base, the web base, the MWA identity uri and the SIWS domain,
// so the wallet always sees one matching host.

export type AppHost = {
  /** Web origin, no trailing slash, e.g. https://dentro.cloud */
  web: string
  /** API base, no trailing slash, e.g. https://dentro.cloud/api */
  api: string
  /** Host part of `web`: the MWA identity host and the SIWS domain. */
  domain: string
  /** True for a domain we own (not a shared *.vercel.app subdomain, which Seed Vault Wallet blocks). */
  own: boolean
}

export const FALLBACK_WEB = 'https://sides-preview.vercel.app'
export const PROBE_TIMEOUT_MS = 4000

const trim = (s: string) => s.trim().replace(/\/+$/, '')

export function makeHost(web: string, api?: string): AppHost {
  const w = trim(web)
  const domain = w
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .toLowerCase()
  return { web: w, api: trim(api || `${w}/api`), domain, own: !/(^|\.)vercel\.app$/.test(domain) }
}

/** Dentro's /api/health answer: JSON with ok === true and, when present, the same network as the app. */
export function isDentroHealth(json: unknown, network: string): boolean {
  if (!json || typeof json !== 'object') return false
  const j = json as { ok?: unknown; network?: unknown }
  if (j.ok !== true) return false
  return j.network === undefined || j.network === network
}

type FetchLike = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{ ok: boolean; json: () => Promise<unknown> }>

/** Primary if it answers healthy within `timeoutMs`, else fallback. Never throws. */
export async function pickHost(
  primary: AppHost,
  fallback: AppHost,
  network: string,
  fetchFn: FetchLike,
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<AppHost> {
  if (primary.api === fallback.api) return primary
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      ctrl.abort()
      resolve(false)
    }, timeoutMs)
  })
  const probe = (async () => {
    try {
      const res = await fetchFn(`${primary.api}/health`, {
        headers: { accept: 'application/json' },
        signal: ctrl.signal,
      })
      if (!res.ok) return false
      return isDentroHealth(await res.json(), network)
    } catch {
      return false
    }
  })()
  try {
    return (await Promise.race([probe, timeout])) ? primary : fallback
  } finally {
    if (timer) clearTimeout(timer)
  }
}
