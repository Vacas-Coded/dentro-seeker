// Step 1 of Sell: which item is on and which choices are shown (Redox feedback 15-dic, 17:07 UTC: going from the event
// ticket to a side event and back made the event ticket vanish). Pure, no React: `npm test` runs
// scripts/test-sell-pick.mjs on it.

export type SellItem = { kind: 'qr' | 'transfer'; id: string }

/** The seller's pick, or the first side event while the event's tickets are not open (feedback 132eca80). */
export function sellItem(picked: SellItem, ticketsClosed: boolean, firstSide?: string): SellItem {
  return ticketsClosed && picked.kind === 'transfer' && firstSide ? { kind: 'qr', id: firstSide } : picked
}

/**
 * What step 1 lists: the event's tickets (rows, or «Tickets not open») and its side events. A pending ticket draft no
 * longer hides them, so the seller can always switch between the event ticket and a side event.
 */
export function sellChoices(o: { tiers: number; sides: number; ticketsClosed: boolean }) {
  return {
    tickets: o.tiers ? (o.ticketsClosed ? ('closed' as const) : ('rows' as const)) : null,
    sides: o.sides > 0,
  }
}
