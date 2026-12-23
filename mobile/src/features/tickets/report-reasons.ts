// Why a buyer reports a ticket. `send` is the exact text the server accepts (REPORT_REASONS in sides-app api/orders.js; any
// other text is refused with bad_reason and the payment is NOT frozen). `label` is what the app shows, translated.
// Until 24-Dec one text did both jobs, and shortening two labels (#57) broke those two reports.
// No imports: scripts/test-report-reasons.mjs runs it with plain Node.
const tk = (s: string) => s // same mark as i18n.ts: test-i18n.mjs asks for a translation of each label

export const REPORT_REASONS = [
  { send: 'QR rejected at the door', label: tk('QR rejected at the door') },
  { send: 'Ticket was already used', label: tk('Ticket was already used') },
  { send: 'QR is unreadable or looks fake', label: tk('Unreadable or fake QR') },
  { send: 'Wrong event or ticket type', label: tk('Wrong event or type') },
  { send: 'Event cancelled or moved', label: tk('Event cancelled or moved') },
  { send: "Seller isn't answering", label: tk("Seller isn't answering") },
  { send: 'Other', label: tk('Other') },
] as const
