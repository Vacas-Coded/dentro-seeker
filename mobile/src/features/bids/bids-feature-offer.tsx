import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Listing } from '@/api/types'
import { bidErrorText, timeLeft } from '@/features/bids/bids-util'
import { buyCost } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { useSession } from '@/features/session/use-session'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { isWalletCancelled, isWalletNotFound } from '@/features/wallet/util/wallet-errors'

/**
 * Listing screen: "Make an offer" below the price. Like the web (sides-app api/_offers.js): the offer + 2.5 % fee
 * + network charge are locked in the escrow; accepted = sold, otherwise everything comes back.
 */
export function BidsFeatureOffer({ listing }: { listing: Listing }) {
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const inbox = useQuery({ queryKey: ['dentro', 'inbox'], queryFn: api.inbox, staleTime: 10_000 })
  const [amount, setAmount] = useState('')
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const price = listing.price_usdc
  const value = Math.round(Number(amount.replace(',', '.')) * 100) / 100
  const valid = value >= Math.round((price / 2) * 100) / 100 && value < price && value >= 1
  const needsEmail = listing.custody_flow === 'platform'
  const mine = inbox.data?.my_offers.find((o) => o.listing === listing.id)

  async function offer() {
    if (!address) return
    setMsg(null)
    try {
      setStep('Preparing your offer...')
      const made = await api.makeOffer(listing.id, value, needsEmail ? email.trim() : undefined)
      setStep('Approve locking the offer in your wallet...')
      const signed = await signServerTransaction({
        base64Tx: made.tx,
        signWith: made.sign_with,
        account: address,
        signTransactions: wallet.signTransactions,
      })
      setStep('Locking the test USDC in the escrow (Solana devnet)...')
      const r = await api.submitOrder(made.order.id, signed)
      setAmount('')
      setMsg({
        ok: true,
        text: `${r.state === 'confirming' ? 'Offer sent · confirming' : 'Offer sent'}: ${usdc(made.offer.total)} locked. The seller has 24 h; if they don't accept, it all comes back.`,
      })
      void qc.invalidateQueries({ queryKey: ['dentro'] })
    } catch (e) {
      if (isWalletNotFound(e)) showWalletMissing()
      setMsg({ ok: false, text: isWalletCancelled(e) ? 'Cancelled · nothing was locked.' : bidErrorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function withdraw(id: string) {
    setStep('Withdrawing · your money comes back...')
    setMsg(null)
    try {
      await api.withdrawOffer(id)
      setMsg({ ok: true, text: 'Offer withdrawn · everything is back in your wallet.' })
      void qc.invalidateQueries({ queryKey: ['dentro'] })
    } catch (e) {
      setMsg({ ok: false, text: bidErrorText(e) })
    } finally {
      setStep(null)
    }
  }

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-base font-bold">Make an offer</Card.Title>
        {mine ? (
          <View className="gap-2">
            <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
              Your offer: {usdc(mine.amount)}
              {mine.locked ? ` · ${usdc(mine.locked)} locked` : ''} · ends {timeLeft(mine.expires_at)}.
            </Text>
            <Button isDisabled={!!step} variant="outline" onPress={() => void withdraw(mine.id)}>
              Withdraw offer
            </Button>
          </View>
        ) : (
          <>
            <Input
              keyboardType="decimal-pad"
              onChangeText={setAmount}
              placeholder={`From ${usdc(Math.round((price / 2) * 100) / 100)} to under ${usdc(price)}`}
              value={amount}
            />
            {needsEmail ? (
              <Input
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="Email for the ticket transfer"
                value={email}
              />
            ) : null}
            <Text className="font-sans text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              {valid
                ? `${usdc(buyCost(value).tot)} is locked in the escrow now (offer + 2.5% fee + network). `
                : 'Your offer + 2.5% fee + network are locked in the escrow. '}
              If the seller accepts, it&apos;s a sale; if not, or after 24 h, everything comes back.
            </Text>
            <Button
              isDisabled={!!step || !valid || (needsEmail && !email.includes('@'))}
              variant="outline"
              onPress={() => void offer()}
            >
              {valid ? `Make an offer · ${usdc(value)}` : 'Make an offer'}
            </Button>
          </>
        )}
        {step ? <Text className="font-sans text-sm font-semibold text-brand">{step}</Text> : null}
        {msg ? <Text className={`font-sans text-sm ${msg.ok ? 'text-brand' : 'text-red-600'}`}>{msg.text}</Text> : null}
      </Card.Body>
    </Card>
  )
}
