import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { api } from '@/api/client'
import { networkFeeOf, offersOpen } from '@/api/deployment'
import type { Listing } from '@/api/types'
import { buyCost } from '@/features/catalog/catalog'
import { fiat, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { EMAIL_RE, useProfile } from '@/features/profile/profile-data-access'
import { useSession } from '@/features/session/use-session'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { sendSigned } from '@/features/wallet/util/send-signed'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { isWalletCancelled, isWalletNotFound } from '@/features/wallet/util/wallet-errors'
import { useT } from '@/i18n/i18n'

const r2 = (n: number) => Math.round(n * 100) / 100

type Status = { status: 'success' | 'danger'; title: string; description: string } | null

/**
 * Listing screen: "Make an offer" in the app (feedback 2f1b8992: the link sent people to the web). Same API as the web
 * (sides-app api/_offers.js): the offer + 2.5 % fee + network charge are locked in the escrow when you offer; if the
 * seller accepts it is a sale, otherwise (declined, withdrawn, 24 h) everything comes back. Amounts are USDC, like the
 * listing price. Minimal version of PR #21's offer card, with EN + ES copy.
 * Offers switched off on the server (sides-app#743): no card, except to withdraw an offer you already made.
 */
export function MarketFeatureOffer({ listing }: { listing: Listing }) {
  const t = useT()
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const cur = useCurrency()
  const rates = useRates()
  const inbox = useQuery({ queryKey: ['dentro', 'inbox'], queryFn: api.inbox, staleTime: 10_000 })
  const deployment = useQuery({ queryKey: ['deployment'], queryFn: api.deployment, staleTime: 5 * 60_000 })
  const networkFee = networkFeeOf(deployment.data)
  const { linked } = useProfile()
  const [amount, setAmount] = useState('')
  const [typedEmail, setEmail] = useState<string | null>(null)
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)

  const price = listing.price_usdc
  const min = r2(price / 2)
  const value = r2(Number(amount.replace(',', '.')))
  const valid = Number.isFinite(value) && value >= Math.max(1, min) && value < price
  const needsEmail = listing.custody_flow === 'platform'
  const email = typedEmail ?? linked?.unproven ?? ''
  const ticketEmail = linked?.luma_email ?? email.trim()
  const mine = inbox.data?.my_offers.find((o) => o.listing === listing.id)
  const rate = rates.data?.usdc[cur.toLowerCase() as 'usd' | 'eur' | 'gbp' | 'aed']
  const lockTotal = valid ? buyCost(value, networkFee).tot : null

  async function offer() {
    if (!address || !valid) return
    setResult(null)
    try {
      setStep(t('Preparing your offer...'))
      const made = await api.makeOffer(listing.id, value, needsEmail ? ticketEmail : undefined)
      setStep(t('Approve in wallet...'))
      const signed = await signServerTransaction({
        base64Tx: made.tx,
        signWith: made.sign_with,
        account: address,
        intent: { kind: 'offer', price: value, networkFee },
        signTransactions: wallet.signTransactions,
      })
      setStep(t('Locking in escrow...'))
      const state = await sendSigned({
        submit: () => api.submitOrder(made.order.id, signed),
        read: async () => (await api.order(made.order.id)).order,
      })
      if (state === 'expired') throw new Error('tx_failed')
      setAmount('')
      setResult({
        status: 'success',
        title: state === 'confirming' ? t('Sent · confirming') : t('Offer sent'),
        description: t('{total} locked · 24 h', {
          total: usdc(made.offer.total),
        }),
      })
      void qc.invalidateQueries({ queryKey: ['dentro'] })
    } catch (e) {
      if (isWalletNotFound(e)) showWalletMissing()
      setResult({
        status: 'danger',
        title: t('Offer not sent'),
        description: isWalletCancelled(e) ? t('Not approved · nothing locked') : errorText(e),
      })
    } finally {
      setStep(null)
    }
  }

  async function withdraw(id: string) {
    setResult(null)
    setStep(t('Withdrawing...'))
    try {
      const { offer: w } = await api.withdrawOffer(id)
      setResult({
        status: 'success',
        title: w.status === 'withdrawing' ? t('Sent · confirming') : t('Offer withdrawn'),
        // held: their USDC account can't receive money, so the contract left it with Dentro (sides-app#759)
        description:
          w.status === 'held'
            ? t('Dentro holds your money · write to us')
            : w.status === 'withdrawing'
              ? t('Refund on its way')
              : t('Refunded'),
      })
      void qc.invalidateQueries({ queryKey: ['dentro'] })
    } catch (e) {
      setResult({ status: 'danger', title: t('Could not withdraw'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  const open = offersOpen(deployment.data)
  if (!open && !mine && !result) return null

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-base font-bold">{t('Make an offer')}</Card.Title>
        {mine ? (
          <View className="gap-2">
            <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
              {mine.locked
                ? t('Your offer: {amount} · {locked} locked', {
                    amount: usdc(mine.amount),
                    locked: usdc(mine.locked),
                  })
                : t('Your offer: {amount}.', { amount: usdc(mine.amount) })}
            </Text>
            <Button isDisabled={!!step} variant="outline" onPress={() => void withdraw(mine.id)}>
              {t('Withdraw offer')}
            </Button>
          </View>
        ) : open ? (
          <>
            <Input
              accessibilityLabel={t('Your offer in USDC')}
              keyboardType="decimal-pad"
              onChangeText={setAmount}
              placeholder={t('{min} to <{price}', { min: usdc(min), price: usdc(price) })}
              value={amount}
            />
            {needsEmail && !linked?.luma_email ? (
              <Input
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder={t('Transfer email')}
                value={email}
              />
            ) : null}
            <Text className="font-sans text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              {lockTotal != null
                ? t('{total} locked (offer + 2.5% + network)', { total: usdc(lockTotal) })
                : t('Offer + 2.5% + network locked')}{' '}
              {rate && valid && cur !== 'USD' ? `≈ ${fiat(value * rate, cur)}. ` : ''}
              {t('24 h · no answer = refund')}
            </Text>
            <Button
              isDisabled={!!step || !valid || (needsEmail && !EMAIL_RE.test(ticketEmail))}
              variant="outline"
              onPress={() => void offer()}
            >
              {valid ? t('Make offer · {amount}', { amount: usdc(value) }) : t('Make offer')}
            </Button>
          </>
        ) : null}
        {step ? <Text className="font-sans text-sm font-semibold text-brand">{step}</Text> : null}
        {result ? <ToolsUiStatusAlert {...result} /> : null}
      </Card.Body>
    </Card>
  )
}
