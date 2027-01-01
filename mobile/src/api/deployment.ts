// What this Dentro deployment has switched on. The web reads it from /api/config, a one-line script
// (`window.SIDES_NET=Object.freeze({…});`, sides-app api/health.js); the app reads the same line, so web and app agree.
// No imports: scripts/test-deployment.mjs runs this file with plain Node.

export type Deployment = {
  network?: string
  escrow?: boolean
  inbox?: boolean
  /** sides-app#743. Missing on servers without that switch: offers follow the inbox there. */
  offers?: boolean
  /** Fixed USDC charge per purchase (SIDES_NETWORK_FEE_USDC on the server, 0 to 1). */
  network_fee?: number
}

const DEFAULT_NETWORK_FEE = 0.05

/** The settings inside the /api/config script, or null if it isn't that script. Never evaluates it. */
export function parseDeployment(script: string): Deployment | null {
  const m = /window\.SIDES_NET\s*=\s*Object\.freeze\((\{[\s\S]*\})\)\s*;?\s*$/.exec(script.trim())
  if (!m) return null
  try {
    return JSON.parse(m[1]) as Deployment
  } catch {
    return null
  }
}

/** New offers allowed? Same rule as the web (visitor.js). Unknown (still loading, no answer) = yes: the API has the last word. */
export function offersOpen(d: Deployment | null | undefined): boolean {
  if (!d) return true
  return !!d.inbox && !!d.escrow && d.offers !== false
}

/** Network charge to show and to accept when signing. Same limits as the server (api/_net.js): whole cents, never over 1 USDC. */
export function networkFeeOf(d: Deployment | null | undefined): number {
  const fee = d?.network_fee
  if (typeof fee !== 'number' || !(fee >= 0 && fee <= 1)) return DEFAULT_NETWORK_FEE
  return Math.round(fee * 100) / 100
}
