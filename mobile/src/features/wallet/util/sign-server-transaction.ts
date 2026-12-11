import { getBase64Encoder, getBase64Decoder, getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import type { useMobileWallet } from '@wallet-ui/react-native-kit'

type Wallet = ReturnType<typeof useMobileWallet>

/**
 * Signs a transaction prepared by the Dentro API (base64 wire format, legacy message, fee payer = Dentro operator,
 * already partially signed by the server). The wallet only adds the buyer's signature through MWA signTransactions;
 * the result keeps the operator's signature and goes back to the API as base64 (nothing is sent from the phone).
 */
export async function signServerTransaction({
  base64Tx,
  signWith,
  account,
  signTransactions,
}: {
  base64Tx: string
  signWith: string
  account: string
  signTransactions: Wallet['signTransactions']
}) {
  if (signWith !== account) {
    throw new Error(`This payment must be approved by ${signWith}, but the connected wallet is ${account}.`)
  }
  const bytes = getBase64Encoder().encode(base64Tx)
  const tx = getTransactionDecoder().decode(bytes)
  const signed = await signTransactions(tx)
  if (!signed.signatures[account as keyof typeof signed.signatures]) {
    throw new Error('The wallet did not sign the payment.')
  }
  return getBase64Decoder().decode(getTransactionEncoder().encode(signed))
}
