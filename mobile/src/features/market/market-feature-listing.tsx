import { useQuery, useQueryClient } from '@tanstack/react-query'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { api } from '@/api/client'
import { BidsFeatureOffer } from '@/features/bids/bids-feature-offer'
import { buyCost, eventOf, itemName } from '@/features/catalog/catalog'
import { localPrice, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import {
  DentroUiAvatar,
  DentroUiCard,
  DentroUiChip,
  DentroUiDateStub,
  DentroUiEventBanner,
  DentroUiKicker,
  DentroUiPrice,
  DentroUiTitle,
} from '@/features/dentro/dentro-ui-kit'
import { DentroUiOpenOnWeb } from '@/features/dentro/dentro-ui-open-on-web'
import { useListing } from '@/features/market/market-data-access'
import { listingDay } from '@/features/market/market-ui-listing-row'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { isWalletCancelled, isWalletNotFound } from '@/features/wallet/util/wallet-errors'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function MarketFeatureListing({ id }: { id: string }) {
  const { listing, isLoading, isError, error, refetch, isFetching } = useListing(id)
  const rates = useRates()
  const cur = useCurrency()

  if (!listing && isError) {
    return (
      <ShellUiPage>
        <DentroUiErrorState
          error={error}
          onRetry={() => void refetch()}
          retrying={isFetching}
          title="Couldn't load this listing"
        />
      </ShellUiPage>
    )
  }
  if (!listing) {
    return (
      <ShellUiPage>
        <Text className="font-sans text-base text-neutral-700 dark:text-neutral-300">
          {isLoading ? 'Loading...' : "This listing isn't on sale any more."}
        </Text>
      </ShellUiPage>
    )
  }
  const e = eventOf(listing.event_id)
  const local = localPrice(listing, cur, rates.data)
  const cost = buyCost(listing.price_usdc)

  return (
    <ShellUiPage>
      <View className="pt-2">
        <DentroUiEventBanner eventId={listing.event_id} height={150} ticket={false}>
          <DentroUiKicker color="rgba(255,255,255,0.75)">
            {e ? `${e.name} · ${e.city}` : listing.event_id}
          </DentroUiKicker>
          <DentroUiTitle color="#ffffff" size={26}>
            {itemName(listing)}
          </DentroUiTitle>
          <DentroUiChip
            icon={listing.kind === 'qr' ? 'qr-code-outline' : 'swap-horizontal-outline'}
            label={listing.kind === 'qr' ? 'Guest-list QR' : 'Ticket transfer'}
            tone={listing.kind === 'qr' ? 'warn' : 'ok'}
          />
        </DentroUiEventBanner>
      </View>
      <DentroUiCard glow style={{ gap: 10, padding: 18 }}>
        <View className="flex-row items-center gap-3">
          <DentroUiDateStub day={listingDay(listing)} width={50} />
          <View className="flex-1">
            <DentroUiPrice size={34}>{local ?? usdc(listing.price_usdc)}</DentroUiPrice>
            <Text className="font-mono text-xs text-neutral-500 dark:text-neutral-400">{usdc(listing.price_usdc)}</Text>
          </View>
        </View>
        <View className="border-neutral-200 dark:border-neutral-800" style={{ borderTopWidth: 1, paddingTop: 6 }}>
          <CostRow label="Ticket" value={usdc(listing.price_usdc)} />
          <CostRow label="Dentro fee (2.5%)" value={usdc(cost.fee)} />
          <CostRow label="Network" value={usdc(cost.net)} />
          <CostRow strong label="You pay" value={usdc(cost.tot)} />
        </View>
        {listing.currency && listing.price_fiat != null ? (
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            Seller&apos;s price: {listing.price_fiat} {listing.currency}. The USDC amount is recalculated with the live
            rate when you pay.
          </Text>
        ) : null}
        <DentroUiAttribution />
      </DentroUiCard>
      <DentroUiCard style={{ gap: 10, padding: 16 }}>
        <View className="flex-row items-center gap-3">
          <DentroUiAvatar seller={listing.seller} size={40} />
          <View className="flex-1">
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
              {listing.seller?.name || 'Dentro user'}
            </Text>
            <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
              {listing.seller?.sales ? `${listing.seller.sales} sold on Dentro` : 'Seller'}
            </Text>
          </View>
        </View>
        {listing.note ? (
          <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">“{listing.note}”</Text>
        ) : null}
        <View
          style={{
            backgroundColor: 'rgba(251,191,36,0.07)',
            borderColor: 'rgba(251,191,36,0.22)',
            borderRadius: 12,
            borderWidth: 1,
            flexDirection: 'row',
            gap: 8,
            paddingHorizontal: 12,
            paddingVertical: 9,
          }}
        >
          <Ionicons color={colors.warnSoft} name="shield-checkmark-outline" size={16} style={{ marginTop: 1 }} />
          <Text className="flex-1 font-sans text-xs leading-5" style={{ color: colors.warnSoft }}>
            Your payment waits in an on-chain escrow until the event is over. Test app: Solana devnet with test USDC, no
            real money moves.
          </Text>
        </View>
      </DentroUiCard>
      <SessionUiGate why="Buying needs your wallet: you approve the payment in it, in one step.">
        <MarketFeatureBuy listingId={listing.id} needsEmail={listing.custody_flow === 'platform'} total={cost.tot} />
        <BidsFeatureOffer listing={listing} />
      </SessionUiGate>
      <DentroUiOpenOnWeb label="Message the seller on the Dentro web app" path={`/?l=${listing.id}`} />
    </ShellUiPage>
  )
}

/** One line of the price breakdown (web .row / .row.t). */
function CostRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between gap-3" style={{ paddingVertical: 5 }}>
      <Text
        className={
          strong
            ? 'font-sans text-sm font-bold text-neutral-900 dark:text-white'
            : 'font-sans text-sm text-neutral-500 dark:text-neutral-400'
        }
      >
        {label}
      </Text>
      <Text
        className={
          strong
            ? 'font-mono text-sm font-bold text-neutral-900 dark:text-white'
            : 'font-mono text-sm text-neutral-700 dark:text-neutral-300'
        }
      >
        {value}
      </Text>
    </View>
  )
}

type Status = { status: 'success' | 'danger'; title: string; description: string } | null

/** Pay a listing into the escrow (also used for a listing a seller accepted my bid with: Bids & offers). */
export function MarketFeatureBuy({
  listingId,
  needsEmail,
  total,
}: {
  listingId: string
  needsEmail: boolean
  total: number
}) {
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const balance = useQuery({ queryKey: ['dentro', 'wallet'], queryFn: api.wallet, staleTime: 10_000 })
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [email, setEmail] = useState('')
  const have = balance.data?.usdc ?? 0
  const enough = have + 1e-9 >= total

  async function faucet() {
    setStep('Minting 100 test USDC to your wallet...')
    setResult(null)
    try {
      await api.faucet()
      await balance.refetch()
      setResult({ status: 'success', title: '+100 test USDC', description: 'Free test money, nothing real.' })
    } catch (e) {
      setResult({ status: 'danger', title: 'Could not get test USDC', description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function buy() {
    if (!address) return
    setResult(null)
    let orderId: string | null = null
    try {
      setStep('Reserving the listing...')
      const created = await api.createOrder(listingId, needsEmail ? email.trim() : undefined)
      orderId = created.order.id
      setStep('Approve the payment in your wallet...')
      let signed: string
      try {
        signed = await signServerTransaction({
          base64Tx: created.tx,
          signWith: created.sign_with,
          account: address,
          signTransactions: wallet.signTransactions,
        })
      } catch (e) {
        await api.cancelOrder(orderId).catch(() => undefined)
        throw e
      }
      setStep('Locking the test USDC in the escrow (Solana devnet)...')
      let state = (await api.submitOrder(orderId, signed)).state
      for (let i = 0; state === 'confirming' && i < 24; i++) {
        await sleep(2500)
        const g = await api.order(orderId)
        if (!g.order.confirming) state = g.order.state === 'pending' ? 'failed' : g.order.state
      }
      if (state === 'failed') throw new Error('tx_failed')
      void qc.invalidateQueries({ queryKey: ['dentro'] })
      setResult({
        status: 'success',
        title: state === 'confirming' ? 'Payment sent · confirming on devnet' : 'Paid · QR unlocked',
        description: 'Find it in My tickets.',
      })
      if (state !== 'confirming') router.push({ pathname: '/tickets/[id]', params: { id: orderId } })
    } catch (e) {
      const cancelled = isWalletCancelled(e)
      if (isWalletNotFound(e)) showWalletMissing()
      setResult({
        status: 'danger',
        title: cancelled ? 'Payment cancelled' : 'Payment not completed',
        description: cancelled
          ? 'You closed the wallet without approving. The listing was released and nothing was paid.'
          : errorText(e),
      })
      void balance.refetch()
    } finally {
      setStep(null)
    }
  }

  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">Your devnet wallet</Text>
          <Text className="font-mono text-sm font-bold text-neutral-900 dark:text-white">
            {balance.isLoading ? '...' : usdc(have)}
          </Text>
        </View>
        {needsEmail ? (
          <Input
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Email for the ticket transfer"
            value={email}
          />
        ) : null}
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        {step ? <Text className="font-sans text-sm font-semibold text-brand">{step}</Text> : null}
        {enough ? (
          <Button isDisabled={!!step || (needsEmail && !email.includes('@'))} onPress={() => void buy()}>
            {`Pay ${usdc(total)}`}
          </Button>
        ) : (
          <Button isDisabled={!!step || balance.isLoading} onPress={() => void faucet()}>
            {`Get 100 test USDC to pay ${usdc(total)}`}
          </Button>
        )}
        <Link asChild href={{ pathname: '/pay', params: { need: String(total) } }}>
          <Button variant="ghost">See which of your tokens could pay</Button>
        </Link>
        <Text
          className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
          onPress={() => void Linking.openURL('https://explorer.solana.com/?cluster=devnet')}
        >
          Payments run on Solana devnet
        </Text>
      </Card.Body>
    </Card>
  )
}
