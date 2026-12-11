import { useStore } from '@nanostores/react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback } from 'react'

import { walletSignIn } from '@/api/wallet-auth'
import { $session, $sessionLoaded, clearSession, saveSession } from '@/features/session/session-store'

/** Dentro session of the connected wallet. A session for another address counts as signed out. */
export function useSession() {
  const wallet = useMobileWallet()
  const stored = useStore($session)
  const loaded = useStore($sessionLoaded)
  const connected = wallet.account?.address
  // Offline / after a restart the wallet may not be connected yet: the stored session still identifies the user
  // (tickets open offline). A session for another address than the connected wallet counts as signed out.
  const session = stored && (!connected || stored.address === connected) ? stored : null
  const address: string | undefined = connected ?? session?.address
  const { signIn: mwaSignIn } = wallet

  const signIn = useCallback(async () => {
    const s = await walletSignIn(mwaSignIn)
    await saveSession(s)
    return s
  }, [mwaSignIn])

  return { wallet, address, session, loaded, signIn, signOut: clearSession }
}
