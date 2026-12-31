import { getBase58Decoder, getCompiledTransactionMessageDecoder } from '@solana/kit'

// What the app agrees to send to the wallet. The server prepares every transaction; until now the phone passed it on
// unread, so a bug or a hacked server could have asked for any signature. The web has the same guard for its own wallet
// (sides-app privy-login/src/txguard.js, #103); this one is stricter: it also checks which instruction it is, who pays
// and how much. No app imports, only Kit: scripts/test-tx-guard.mjs runs this file with plain Node.

const DEVNET_ESCROW = '3cUVpJ7ArvAA6EuaLeT3mbeZcbrxecopTNFwykHZXrZH'
/**
 * Escrow programs the app may pay into, by network. It is compiled into the APK, so neither the server nor a variable can
 * change it. Mainnet is EMPTY on purpose: same list as APPROVED_MAINNET_PROGRAMS (sides-app api/_net.js) and
 * MAINNET_ESCROWS (txguard.js); an id is added by a PR once Redox and Vacas approve the program.
 */
export const APPROVED_ESCROWS: Readonly<Record<string, readonly string[]>> = {
  devnet: [DEVNET_ESCROW],
  mainnet: [],
}

const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'

// First 8 bytes of sha256("global:<name>"), hex (Anchor). The test recomputes them.
export const DISCRIMINATORS = {
  create_order: '8d3625cfedd2fad7',
  create_offer: 'ede9c0a8f807f9f1',
  lock_bond: '1e8e51b3fd406da2',
  open_dispute: '8919637717dfa12a',
} as const

/** What the user has on screen when asked to sign. Amounts in USDC. */
export type TxIntent =
  | {
      kind: 'buy' | 'offer'
      /** Ticket price or offer, without fees. */
      price: number
      /** Highest network charge shown. */
      networkFee: number
      /** Extra room over `price`, as a fraction: only for prices in EUR, GBP… (the server converts again when buying). */
      slack?: number
    }
  | { kind: 'complaint' }

const hex = (b: ArrayLike<number>) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
const u64 = (d: ArrayLike<number>, at: number) => {
  let n = 0n
  for (let i = 7; i >= 0; i--) n = n * 256n + BigInt(d[at + i])
  return n
}
// Same rounding as the server (api/_chain.js units): whole cents, 6 decimals.
const units = (usdc: number) => BigInt(Math.round(usdc * 100)) * 10_000n

const refuse = (): never => {
  throw new Error('tx_not_allowed')
}

/**
 * Throws `tx_not_allowed` (or `price_changed`) unless the message does exactly what the user was shown:
 *  - buy: one create_order paid by `account` at the price shown, plus at most one lock_bond (the seller's collateral,
 *    signed by the server) and one network charge.
 *  - offer: one create_offer, plus at most one network charge into that offer's own vault.
 *  - complaint: one open_dispute and nothing else (no money moves).
 */
export function assertServerTx(messageBytes: Uint8Array, account: string, network: string, intent: TxIntent) {
  const escrows = APPROVED_ESCROWS[network] ?? []
  let ixs: { program: string; accounts: string[]; data: Uint8Array }[]
  let payer: string
  try {
    const m = getCompiledTransactionMessageDecoder().decode(messageBytes) as unknown as {
      staticAccounts: string[]
      addressTableLookups?: unknown[]
      instructions: { programAddressIndex: number; accountIndices?: number[]; data?: Uint8Array }[]
    }
    // The server never uses lookup tables; with them the accounts below could not be read.
    if (m.addressTableLookups?.length) return refuse()
    payer = m.staticAccounts[0]
    ixs = m.instructions.map((ix) => ({
      program: m.staticAccounts[ix.programAddressIndex],
      accounts: (ix.accountIndices ?? []).map((i) => m.staticAccounts[i]),
      data: ix.data ?? new Uint8Array(),
    }))
  } catch {
    return refuse()
  }

  // Dentro pays the network: the user is never the fee payer.
  if (!payer || payer === account) refuse()
  if (ixs.some((ix) => !ix.program || ix.accounts.some((a) => !a))) refuse()

  const named = (name: keyof typeof DISCRIMINATORS) =>
    ixs.filter((ix) => escrows.includes(ix.program) && hex(ix.data.slice(0, 8)) === DISCRIMINATORS[name])

  if (intent.kind === 'complaint') {
    const d = named('open_dispute')
    if (ixs.length !== 1 || d.length !== 1 || d[0].accounts[0] !== account) refuse()
    return
  }

  const main = named(intent.kind === 'buy' ? 'create_order' : 'create_offer')
  const bonds = intent.kind === 'buy' ? named('lock_bond') : []
  const charges = ixs.filter((ix) => ix.program === TOKEN)
  if (main.length !== 1 || bonds.length > 1 || charges.length > 1) refuse()
  if (main.length + bonds.length + charges.length !== ixs.length) refuse()

  // Accounts: buyer, operator, config, mint, buyer's USDC, order, vault. Data: name, order number, seller, price, event end.
  const [{ accounts, data }] = main
  if (accounts.length < 7 || data.length < 64 || accounts[0] !== account) refuse()
  if (data.slice(16, 48).every((b) => b === 0) || getBase58Decoder().decode(data.slice(16, 48)) === account) refuse()
  const price = u64(data, 48)
  const max = units(intent.price * (1 + (intent.slack ?? 0)))
  if (price <= 0n) refuse()
  if (price > max || (!intent.slack && price !== max)) throw new Error('price_changed')

  // lock_bond is the server's business: the user's account must not be in it.
  if (bonds.some((b) => b.accounts.includes(account))) refuse()

  for (const c of charges) {
    // TransferChecked (12) with 6 decimals: from the buyer's USDC, same mint, signed by the buyer, never over what was shown.
    const ok =
      c.data.length === 10 &&
      c.data[0] === 12 &&
      c.data[9] === 6 &&
      c.accounts.length === 4 &&
      c.accounts[0] === accounts[4] &&
      c.accounts[1] === accounts[3] &&
      c.accounts[3] === account &&
      u64(c.data, 1) <= units(intent.networkFee) &&
      (intent.kind === 'buy' || c.accounts[2] === accounts[6])
    if (!ok) refuse()
  }
}
