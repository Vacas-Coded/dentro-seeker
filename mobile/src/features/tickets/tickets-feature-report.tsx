import { useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Order } from '@/api/types'
import { errorText } from '@/features/dentro/dentro-errors'
import { WalletUiBlockedHelp } from '@/features/wallet/ui/wallet-ui-blocked-help'
import { isWalletCancelled } from '@/features/wallet/util/wallet-errors'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { sendSigned } from '@/features/wallet/util/send-signed'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { tk, useT } from '@/i18n/i18n'

// Same reasons as api/orders.js REPORT_REASONS (web "Report a problem" in My tickets). Sent in English; shown translated.
const REASONS = [
  tk('QR rejected at the door'),
  tk('Ticket was already used'),
  tk('Unreadable or fake QR'),
  tk('Wrong event or type'),
  tk('Event cancelled or moved'),
  tk("Seller isn't answering"),
  tk('Other'),
]

type Status = { status: 'success' | 'danger'; title: string; description: string } | null

/** Buyer: freeze the payment in the escrow (open_dispute, signed with MWA like the purchase) and ask Dentro to decide. */
export function TicketsFeatureReport({ order }: { order: Order }) {
  const t = useT()
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [detail, setDetail] = useState('')
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [walletClosed, setWalletClosed] = useState(false)

  if (order.role !== 'buyer' || !['paid', 'issue'].includes(order.state)) return null

  async function report() {
    if (!reason || !address) return
    setResult(null)
    setWalletClosed(false)
    try {
      setStep(t('Preparing the report...'))
      let state = 'dispute'
      const r = await api.reportOrder(order.id, reason, detail.trim() || undefined)
      if (r.tx) {
        setStep(t('Approve freeze in wallet...'))
        const signed = await signServerTransaction({
          base64Tx: r.tx,
          signWith: r.sign_with ?? '',
          account: address,
          intent: { kind: 'complaint' },
          signTransactions: wallet.signTransactions,
        })
        setStep(t('Freezing...'))
        state = await sendSigned({
          submit: () => api.submitOrder(order.id, signed),
          read: async () => (await api.order(order.id)).order,
        })
      }
      void qc.invalidateQueries({ queryKey: ['dentro'] })
      if (state === 'paid') {
        // The freeze never landed: the seller would still be paid. Never say it is frozen.
        setResult({ status: 'danger', title: t('Report not sent'), description: t('Not frozen · retry') })
        return
      }
      setOpen(false)
      setResult(
        state === 'confirming'
          ? { status: 'success', title: t('Sent · confirming'), description: t('Check it in a minute') }
          : { status: 'success', title: t('Payment frozen'), description: t('Seller unpaid until review · ≤72 h') },
      )
    } catch (e) {
      setWalletClosed(isWalletCancelled(e))
      setResult({
        status: 'danger',
        title: t('Report not sent'),
        description: isWalletCancelled(e) ? t('Not approved · not frozen') : errorText(e),
      })
    } finally {
      setStep(null)
    }
  }

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        {walletClosed && !step ? <WalletUiBlockedHelp /> : null}
        {!open ? (
          <Button testID="ticket-report" variant="danger-soft" onPress={() => setOpen(true)}>
            {t('Report a problem')}
          </Button>
        ) : (
          <>
            <Card.Title className="font-sans text-base font-bold">{t('What went wrong?')}</Card.Title>
            <View className="gap-2" accessibilityRole="radiogroup">
              {REASONS.map((r) => (
                <Pressable
                  key={r}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: r === reason }}
                  disabled={!!step}
                  onPress={() => setReason(r)}
                  className={
                    r === reason
                      ? 'rounded-xl border border-[#5b4ca0] bg-brand/15 px-3 py-2'
                      : 'rounded-xl border border-neutral-300 px-3 py-2 dark:border-neutral-700'
                  }
                >
                  <Text
                    className={
                      r === reason
                        ? 'font-sans text-sm font-semibold text-[#5b3fd0] dark:text-[#ede9fe]'
                        : 'font-sans text-sm text-neutral-700 dark:text-neutral-300'
                    }
                  >
                    {t(r)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Input
              editable={!step}
              maxLength={1000}
              multiline
              onChangeText={setDetail}
              placeholder={t('Details (optional)')}
              value={detail}
            />
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Freezes payment · review ≤7 days')}
            </Text>
            {step ? (
              <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">{step}</Text>
            ) : null}
            <Button isDisabled={!reason || !!step} variant="danger" onPress={() => void report()}>
              {t('Freeze & report')}
            </Button>
            <Button isDisabled={!!step} variant="ghost" onPress={() => setOpen(false)}>
              {t('Back')}
            </Button>
          </>
        )}
      </Card.Body>
    </Card>
  )
}
