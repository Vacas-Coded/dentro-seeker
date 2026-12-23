import { useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Text } from 'react-native'

import { api } from '@/api/client'
import type { Order } from '@/api/types'
import { errorText } from '@/features/dentro/dentro-errors'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { WalletUiBlockedHelp } from '@/features/wallet/ui/wallet-ui-blocked-help'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { isWalletCancelled } from '@/features/wallet/util/wallet-errors'
import { useT } from '@/i18n/i18n'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Status = { status: 'success' | 'danger'; title: string; description: string } | null

/**
 * sides-app#665: someone else paid first and this payment still reached the escrow (state refund_due). One signature
 * (open_dispute) lets Dentro's arbiter send it all back at once.
 */
export function TicketsFeatureRefund({ order }: { order: Order }) {
  const t = useT()
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [walletClosed, setWalletClosed] = useState(false)

  if (order.role !== 'buyer' || order.state !== 'refund_due') return null
  const race = order.race as { refund?: string | null } | undefined

  async function refund() {
    if (!address) return
    setResult(null)
    setWalletClosed(false)
    try {
      setStep(t('Preparing refund...'))
      const r = await api.refundOrder(order.id)
      let state = r.state ?? order.state
      if (r.tx) {
        setStep(t('Approve in wallet...'))
        const signed = await signServerTransaction({
          base64Tx: r.tx,
          signWith: r.sign_with ?? '',
          account: address,
          intent: { kind: 'complaint' },
          signTransactions: wallet.signTransactions,
        })
        setStep(t('Refunding...'))
        state = (await api.submitOrder(order.id, signed)).state
        for (let i = 0; state === 'confirming' && i < 24; i++) {
          await sleep(2500)
          const g = await api.order(order.id)
          if (!g.order.confirming) state = g.order.state
        }
      }
      void qc.invalidateQueries({ queryKey: ['dentro'] })
      setResult(
        state === 'refunded'
          ? { status: 'success', title: t('Refunded'), description: t('Back in your wallet') }
          : { status: 'success', title: t('Refund pending'), description: t('Dentro sends it back') },
      )
    } catch (e) {
      setWalletClosed(isWalletCancelled(e))
      setResult({
        status: 'danger',
        title: t('Refund not started'),
        description: isWalletCancelled(e) ? t('Not approved') : errorText(e),
      })
    } finally {
      setStep(null)
    }
  }

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-base font-bold">{t('Someone paid first')}</Card.Title>
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {race?.refund === 'arbiter' ? t('Frozen for you · Dentro refunds') : t('Your money is safe in escrow')}
        </Text>
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        {walletClosed && !step ? <WalletUiBlockedHelp /> : null}
        {race?.refund === 'arbiter' ? null : (
          <Button isDisabled={!!step} onPress={() => void refund()}>
            {step ?? t('Get my money back')}
          </Button>
        )}
      </Card.Body>
    </Card>
  )
}
