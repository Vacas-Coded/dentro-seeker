// TEST-ONLY wallet for the CI emulator E2E (.github/workflows/e2e-payments.yml). NEVER part of the release APK:
// metro.config.js points '@wallet-ui/react-native-kit' here only when the build runs with DENTRO_E2E=1, and nothing in
// the app imports this file, so a normal build does not even bundle it.
//
// It is the real @wallet-ui/react-native-kit with the wallet half replaced by a local devnet keypair (the TEST wallet
// whose 64 secret bytes come from the CI secret through EXPO_PUBLIC_DENTRO_E2E_WALLET at build time). connect / signIn /
// signTransactions / signMessages answer at once with the same shapes MWA returns, so the app code above it (SIWS,
// signServerTransaction, offers, report) runs unchanged.
import { useStore } from '@nanostores/react'
import { ed25519 } from '@noble/curves/ed25519.js'
import { getAddressDecoder, getBase58Decoder, getBase64Decoder, type Transaction } from '@solana/kit'
import * as Real from '@wallet-ui/react-native-kit'
import { atom } from 'nanostores'
import { useMemo } from 'react'

// Everything the app imports from the library (multi-line imports too), unchanged except useMobileWallet below.
// A new import of the library in the app must be added here, or the TEST build fails at start.
export {
  createSolanaDevnet,
  createSolanaLocalnet,
  createSolanaMainnet,
  createSolanaTestnet,
  getExplorerUrl,
  MobileWalletProvider,
} from '@wallet-ui/react-native-kit'
export type {
  Account,
  AppIdentity,
  SignInOutput,
  SignInPayload,
  SolanaCluster,
  SolanaClusterId,
} from '@wallet-ui/react-native-kit'

type Account = NonNullable<ReturnType<typeof Real.useMobileWallet>['account']>

/** Also the marker CI looks for: it must be in the TEST bundle and never in the release APK (android.yml). */
const LOG_TAG = 'DENTRO-E2E-WALLET'

const RAW = process.env.EXPO_PUBLIC_DENTRO_E2E_WALLET ?? ''

function keys() {
  const bytes = Uint8Array.from(JSON.parse(RAW || '[]') as number[])
  if (bytes.length !== 64) throw new Error('E2E wallet: EXPO_PUBLIC_DENTRO_E2E_WALLET must be 64 bytes')
  return { secret: bytes.slice(0, 32), publicKey: bytes.slice(32) }
}

const b64 = getBase64Decoder()
let cached: { secret: Uint8Array; account: Account } | null = null
function wallet() {
  if (!cached) {
    const { secret, publicKey } = keys()
    const account = {
      address: getAddressDecoder().decode(publicKey),
      addressBase64: b64.decode(publicKey),
      label: 'TEST e2e wallet',
    } as Account
    cached = { secret, account }
  }
  return cached
}

const $account = atom<Account | undefined>(undefined)

// SIWS text a wallet builds from the MWA signIn payload (wallet-standard createSignInMessage; no uri in our payload).
function siwsText(p: Real.SignInPayload, address: string) {
  const lines = [`${p.domain} wants you to sign in with your Solana account:`, address]
  if (p.statement) lines.push('', p.statement)
  lines.push('')
  if (p.uri) lines.push(`URI: ${p.uri}`)
  if (p.version) lines.push(`Version: ${p.version}`)
  if (p.chainId) lines.push(`Chain ID: ${p.chainId}`)
  if (p.nonce) lines.push(`Nonce: ${p.nonce}`)
  if (p.issuedAt) lines.push(`Issued At: ${p.issuedAt}`)
  if (p.expirationTime) lines.push(`Expiration Time: ${p.expirationTime}`)
  return lines.join('\n')
}

function signTx(tx: Transaction): Transaction {
  const { secret, account } = wallet()
  const sig = ed25519.sign(new Uint8Array(tx.messageBytes), secret)
  // The id the transaction will have on devnet = the fee payer's signature, already put there by the server. Public data:
  // scripts/e2e-payments-devnet.mjs looks these ids up on the network. The app only gets here after tx-guard.ts said yes.
  const id = Object.values(tx.signatures)[0]
  console.log(`${LOG_TAG} signed ${id ? getBase58Decoder().decode(id) : 'without-server-signature'}`)
  return { ...tx, signatures: { ...tx.signatures, [account.address]: sig } } as Transaction
}

export function useMobileWallet() {
  const real = Real.useMobileWallet()
  const account = useStore($account)
  return useMemo(() => {
    const connect = async () => {
      const a = wallet().account
      $account.set(a)
      return a
    }
    const signTransactions = async <T extends Transaction | Transaction[]>(t: T): Promise<T> =>
      (Array.isArray(t) ? t.map(signTx) : signTx(t as Transaction)) as T
    const signMessages = async <K extends Uint8Array | Uint8Array[]>(m: K): Promise<K> => {
      const one = (x: Uint8Array) => ed25519.sign(x, wallet().secret)
      return (Array.isArray(m) ? m.map(one) : one(m as Uint8Array)) as K
    }
    return {
      ...real,
      account,
      accounts: account ? [account] : null,
      connect,
      disconnect: async () => $account.set(undefined),
      signIn: async (payload: Real.SignInPayload) => {
        const a = await connect()
        const message = new TextEncoder().encode(siwsText(payload, a.address))
        const signature = ed25519.sign(message, wallet().secret)
        // Like @wallet-ui: the base64 strings MWA returns, turned into bytes with TextEncoder (see api/mwa-encoding.ts).
        const enc = new TextEncoder()
        return {
          account: a,
          signedMessage: enc.encode(b64.decode(message)),
          signature: enc.encode(b64.decode(signature)),
        } as unknown as Real.SignInOutput
      },
      signTransactions,
      signTransaction: signTransactions,
      signMessages,
      signMessage: signMessages,
    } as ReturnType<typeof Real.useMobileWallet>
  }, [real, account])
}
