import { getBase64Decoder, getBase64Encoder, getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import type { Transaction } from '@solana/kit'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'

import { API_NETWORK } from '@/api/config'
import { assertServerTx, type TxIntent } from '@/features/wallet/util/tx-guard'

type Wallet = ReturnType<typeof useMobileWallet>

function sameBytes(a: ArrayLike<number>, b: ArrayLike<number>) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/**
 * Puts the server's signatures back next to the wallet's one. MWA wallets should return the transaction with every
 * existing signature kept, but some only fill their own slot and zero the rest; the message is identical, so the
 * server's signature (fee payer = Dentro operator) is still valid and can be restored. Exported for tests.
 */
export function mergeSignatures(original: Transaction, signed: Transaction, account: string): Transaction {
  if (!sameBytes(original.messageBytes, signed.messageBytes)) {
    // The wallet changed the payment (e.g. added instructions): the server would reject it, so stop here.
    throw new Error('wallet_changed_tx')
  }
  const own = signed.signatures[account as keyof typeof signed.signatures]
  if (!own) throw new Error('The wallet did not sign the payment.')
  const signatures = { ...original.signatures } as Record<string, typeof own | null>
  for (const [k, v] of Object.entries(signed.signatures)) if (v) signatures[k] = v
  return { messageBytes: original.messageBytes, signatures } as Transaction
}

/**
 * Signs a transaction prepared by the Dentro API (base64 wire format, legacy or v0 message, fee payer = Dentro
 * operator, already partially signed by the server). The wallet only adds the buyer's signature through MWA
 * signTransactions; the message bytes are sent to the wallet untouched (Kit keeps `messageBytes`), the server's
 * signature is kept, and the result goes back to the API as base64 (nothing is sent to the network from the phone).
 */
export async function signServerTransaction({
  base64Tx,
  signWith,
  account,
  intent,
  signTransactions,
}: {
  base64Tx: string
  signWith: string
  account: string
  /** What the user was shown. The wallet only opens if the transaction does exactly that (tx-guard.ts). */
  intent: TxIntent
  signTransactions: Wallet['signTransactions']
}) {
  if (signWith !== account) {
    throw new Error(`This payment must be approved by ${signWith}, but the connected wallet is ${account}.`)
  }
  const bytes = getBase64Encoder().encode(base64Tx)
  const tx = getTransactionDecoder().decode(bytes)
  assertServerTx(new Uint8Array(tx.messageBytes), account, API_NETWORK, intent)
  const signed = await signTransactions(tx)
  const merged = mergeSignatures(tx, signed, account)
  return getBase64Decoder().decode(getTransactionEncoder().encode(merged))
}
