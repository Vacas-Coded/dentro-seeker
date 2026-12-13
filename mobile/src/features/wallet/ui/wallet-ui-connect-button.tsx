import { Button, type ButtonRootProps } from 'heroui-native/button'
import { useToast } from 'heroui-native/toast'
import { type PropsWithChildren, useEffect, useState } from 'react'

import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { formatError } from '@/features/wallet/util/format-error'
import { isWalletCancelled, isWalletNotFound, isWalletTimeout } from '@/features/wallet/util/wallet-errors'
import { useT } from '@/i18n/i18n'

const WALLET_CONNECT_TOAST_ID = 'wallet-connect-error'
/** A cancel is the user's own choice: a short notice that goes away by itself, not a sticky banner over the tab bar. */
const CANCELED_TOAST_MS = 5000

export function WalletUiConnectButton({
  children,
  connect,
  size,
}: PropsWithChildren<{ connect: () => Promise<unknown>; size?: ButtonRootProps['size'] }>) {
  const t = useT()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  // The toast text is fixed when it is shown: drop it on a language change and when this button goes away.
  useEffect(() => () => toast.hide(WALLET_CONNECT_TOAST_ID), [t, toast])

  async function handleConnect() {
    setBusy(true)
    try {
      toast.hide(WALLET_CONNECT_TOAST_ID)
      await connect()
    } catch (error) {
      if (isWalletNotFound(error)) {
        showWalletMissing()
        return
      }
      const isCanceled = isWalletCancelled(error)
      toast.show({
        actionLabel: t('Try again'),
        description: isCanceled
          ? t('You closed the wallet before approving. Nothing was shared or signed.')
          : isWalletTimeout(error)
            ? t('The wallet took too long to answer. Open it and try again.')
            : formatError(error),
        duration: isCanceled ? CANCELED_TOAST_MS : 'persistent',
        id: WALLET_CONNECT_TOAST_ID,
        label: isCanceled ? t('Wallet connection canceled') : t('Could not connect wallet'),
        onActionPress: ({ hide }) => {
          hide(WALLET_CONNECT_TOAST_ID)
          void handleConnect()
        },
        placement: 'bottom',
        variant: isCanceled ? 'warning' : 'danger',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button isDisabled={busy} size={size} onPress={() => void handleConnect()}>
      {busy ? t('Opening your wallet...') : (children ?? t('Connect wallet'))}
    </Button>
  )
}
