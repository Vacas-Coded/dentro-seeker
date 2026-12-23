// Linking an email with the 6-digit code (sides-app#585, api/_link.js). Tickets are transferred to the linked address, so
// only an address whose owner sent the code back counts. Type imports only: scripts/test-profile-link.mjs runs this file with plain Node.
import type { MeResponse, PendingLink } from '@/api/types'

export type Linked = { email: string | null; luma_email: string | null }
export type LinkedState = Linked & {
  /** The Dentro account has it (false: a server without the code step, the values live on this phone). */
  synced: boolean
  /** Typed on this phone before the code existed: only offered as text to confirm, never used by itself. */
  unproven: string | null
}

export const CODE_LENGTH = 6
const RESEND_MS = 60_000

/** What counts as linked. Once the server answers `linked`, only the server decides. */
export function mergeLinked(me: MeResponse | undefined, local: Linked): LinkedState {
  const server = me?.linked
  if (!server) return { ...local, email: me?.profile?.email ?? local.email, synced: false, unproven: null }
  const unproven = server.luma_email ? null : (local.luma_email ?? local.email)
  return { ...server, synced: true, unproven: unproven === server.email ? null : unproven }
}

/**
 * The link request failed: keep the address on the phone, as before the code step? Only with a server that doesn't have
 * that step. `known`: the server already answered `linked`, so it has it.
 */
export function keepOnPhone(error: { code?: string; status?: number } | null, known: boolean): boolean {
  if (known) return false
  if (!error) return true
  const refused = [
    'bad_email',
    'one_address',
    'link_code_off',
    'luma_link_unavailable',
    'code_not_sent',
    'email_from_login',
  ]
  return !refused.includes(error.code ?? '') && error.status !== 401 && error.status !== 429
}

/** Only the digits, at most six: people paste "123 456" or the whole line of the email. */
export function cleanCode(text: string): string {
  return text.replace(/\D/g, '').slice(0, CODE_LENGTH)
}

/** When another code can be asked for, in the phone's own time: at most 60 s from `now`, however wrong its clock is. */
export function resendAt(p: PendingLink, now: number): number {
  const ms = Date.parse(p.resend_at) - now
  return now + (Number.isFinite(ms) ? Math.min(RESEND_MS, Math.max(0, ms)) : 0)
}
