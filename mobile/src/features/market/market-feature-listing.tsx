import { useQuery, useQueryClient } from '@tanstack/react-query'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Link, router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { api, ApiError } from '@/api/client'
import { API_NETWORK, IS_MAINNET } from '@/api/config'
import { networkFeeOf } from '@/api/deployment'
import { explorerUrl } from '@/api/network'
import { buyCost, eventOf, itemName } from '@/features/catalog/catalog'
import { FIAT_SLACK, livePrice } from '@/features/catalog/live-price'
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
import { MarketFeatureOffer } from '@/features/market/market-feature-offer'
import { EXAMPLE_ADDRESS } from '@/features/pay/pay-estimate'
import { PayFeaturePreview } from '@/features/pay/pay-feature-preview'
import { EMAIL_RE, useProfile } from '@/features/profile/profile-data-access'
import { useModeration } from '@/features/market/market-ui-report'
import { openDm } from '@/features/profile/profile-messages'
import { listingDay } from '@/features/market/market-ui-listing-row'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { sendSigned } from '@/features/wallet/util/send-signed'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { WalletUiBlockedHelp } from '@/features/wallet/ui/wallet-ui-blocked-help'
import { isWalletCancelled, isWalletNotFound } from '@/features/wallet/util/wallet-errors'
import type { Listing } from '@/api/types'
import { useT } from '@/i18n/i18n'

const PAID_ALREADY = new Set(['already_paid', 'payment_confirming'])

export function MarketFeatureListing({ id, example = false }: { id: string; example?: boolean }) {
  const { listing, isLoading, isError, error, refetch, isFetching } = useListing(id)
  const t = useT()
  const rates = useRates()
  const cur = useCurrency()
  const deployment = useQuery({ queryKey: ['deployment'], queryFn: api.deployment, staleTime: 5 * 60_000 })
  const networkFee = networkFeeOf(deployment.data)

  if (!listing && isError) {
    return (
      <ShellUiPage>
        <DentroUiErrorState
          error={error}
          onRetry={() => void refetch()}
          retrying={isFetching}
          title={t('Listing unavailable')}
        />
      </ShellUiPage>
    )
  }
  if (!listing) {
    return (
      <ShellUiPage>
        <Text className="font-sans text-base text-neutral-700 dark:text-neutral-300">
          {isLoading ? t('Loading...') : t('No longer on sale')}
        </Text>
      </ShellUiPage>
    )
  }
  const e = eventOf(listing.event_id)
  const local = localPrice(listing, cur, rates.data)
  const price = livePrice(listing, rates.data?.usdc)
  const cost = buyCost(price, networkFee)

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
            label={listing.kind === 'qr' ? t('Guest-list QR') : t('Ticket transfer')}
            tone={listing.kind === 'qr' ? 'warn' : 'ok'}
          />
        </DentroUiEventBanner>
      </View>
      <DentroUiCard glow style={{ gap: 10, padding: 18 }}>
        <View className="flex-row items-center gap-3">
          <DentroUiDateStub day={listingDay(listing)} width={50} />
          <View className="flex-1">
            <DentroUiPrice size={34}>{local ?? usdc(price)}</DentroUiPrice>
            <Text className="font-mono text-xs text-neutral-500 dark:text-neutral-400">{usdc(price)}</Text>
          </View>
        </View>
        <View className="border-neutral-200 dark:border-neutral-800" style={{ borderTopWidth: 1, paddingTop: 6 }}>
          <CostRow label={t('Ticket')} value={usdc(price)} />
          <CostRow label={t('Dentro fee (2.5%)')} value={usdc(cost.fee)} />
          <CostRow label={t('Network fee')} value={usdc(cost.net)} />
          <CostRow strong label={t('You pay')} value={usdc(cost.tot)} />
        </View>
        {listing.currency && listing.price_fiat != null ? (
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Seller: {price} {currency} · live rate', {
              price: listing.price_fiat,
              currency: listing.currency,
            })}
          </Text>
        ) : null}
        <DentroUiAttribution />
      </DentroUiCard>
      <DentroUiCard style={{ gap: 10, padding: 16 }}>
        <View className="flex-row items-center gap-3">
          <DentroUiAvatar seller={listing.seller} size={40} />
          <View className="flex-1">
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
              {listing.seller?.name || t('Dentro user')}
            </Text>
            <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
              {listing.seller?.sales ? t('{n} sold on Dentro', { n: listing.seller.sales }) : t('Seller')}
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
            {IS_MAINNET ? t('Escrow until the event') : t('Escrow until the event · devnet')}
          </Text>
        </View>
      </DentroUiCard>
      {example ? (
        <Card className="gap-3 p-4">
          <Card.Body>
            <PayFeaturePreview address={EXAMPLE_ADDRESS} example need={cost.tot} />
          </Card.Body>
        </Card>
      ) : null}
      <SessionUiGate why={t('Wallet needed')}>
        <MarketFeatureBuyOrOwn listing={listing} networkFee={networkFee} price={price} total={cost.tot} />
      </SessionUiGate>
      <MarketFeatureMessageSeller listing={listing} />
      <MarketFeatureReportListing listing={listing} />
      <DentroUiOpenOnWeb label={t('Open on web')} path={`/?l=${listing.id}`} />
    </ShellUiPage>
  )
}

/** Write to the seller in the app (1:1 chat, #31), not on the web. Hidden on your own listing. */
function MarketFeatureMessageSeller({ listing }: { listing: Listing }) {
  const t = useT()
  const toast = useToast().toast
  const signedIn = !!useSession().session
  const { profile } = useProfile()
  const seller = listing.seller
  if (!seller?.id || (profile && seller.id === profile.id)) return null
  return (
    <Button
      accessibilityHint={t('Private chat')}
      onPress={() => {
        if (!signedIn) {
          toast.show({ id: 'message-seller', label: t('Sign in first'), placement: 'bottom' })
          return
        }
        openDm({ id: seller.id, name: seller.name || t('Dentro user') })
      }}
      variant="outline"
    >
      <View className="flex-row items-center justify-center gap-2">
        <Ionicons color={colors.acc} name="chatbubbles-outline" size={18} />
        <Button.Label>{t('Message the seller')}</Button.Label>
      </View>
    </Button>
  )
}

/** Report a listing to Dentro (same as the web). Hidden on your own listing. */
function MarketFeatureReportListing({ listing }: { listing: Listing }) {
  const t = useT()
  const mod = useModeration('report-listing')
  const { profile } = useProfile()
  if (profile && listing.seller?.id === profile.id) return null
  return (
    <Button size="sm" variant="ghost" onPress={() => mod.report('listing', listing.id, t('Report this listing?'))}>
      {t('Report this listing')}
    </Button>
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

/** `price` and `networkFee` are the ones on screen: the wallet only opens for exactly those (tx-guard.ts). */
type BuyProps = { listing: Listing; networkFee: number; price: number; total: number }

/**
 * Your own listing (feedback b6677425): no Pay and no offer, just say so. The API refuses it too (orders and offers
 * answer own_listing), this only stops the wallet round trip. Otherwise: Pay, then Make an offer.
 */
function MarketFeatureBuyOrOwn({ listing, networkFee, price, total }: BuyProps) {
  const t = useT()
  const { profile, isLoading } = useProfile()
  // Profile still loading: don't show Pay yet for a listing that may be yours (on error, Pay shows; the API still refuses).
  if (isLoading) return <Text className="font-sans text-sm text-neutral-500">{t('Loading...')}</Text>
  if (profile && listing.seller?.id === profile.id) {
    return (
      <Card className="gap-2 p-4">
        <Card.Body className="gap-2">
          <View className="flex-row items-center gap-2">
            <Ionicons color={colors.accSoft} name="pricetag-outline" size={18} />
            <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">
              {t('This is your listing')}
            </Text>
          </View>
        </Card.Body>
      </Card>
    )
  }
  return (
    <>
      <MarketFeatureBuy listing={listing} networkFee={networkFee} price={price} total={total} />
      <MarketFeatureOffer listing={listing} />
    </>
  )
}

function MarketFeatureBuy({ listing, networkFee, price, total }: BuyProps) {
  const t = useT()
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const balance = useQuery({ queryKey: ['dentro', 'wallet'], queryFn: api.wallet, staleTime: 10_000 })
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  // The wallet closed without signing: maybe Seed Vault's "Scam site detected" block (it arrives as a cancel).
  const [walletClosed, setWalletClosed] = useState(false)
  const [typedEmail, setEmail] = useState<string | null>(null)
  const needsEmail = listing.custody_flow === 'platform'
  // Issue #17: with a Luma account linked in Profile, the ticket goes there and the email field is not shown.
  const { linked } = useProfile()
  const lumaEmail = linked?.luma_email ?? null
  // An address never confirmed with the code is only a suggestion the buyer sees and can change.
  const email = typedEmail ?? linked?.unproven ?? ''
  const ticketEmail = lumaEmail ?? email.trim()
  const have = balance.data?.usdc ?? 0
  const enough = have + 1e-9 >= total

  async function faucet() {
    setStep(t('Minting 100 test USDC...'))
    setResult(null)
    try {
      await api.faucet()
      await balance.refetch()
      setResult({ status: 'success', title: t('+100 test USDC'), description: t('Test money') })
    } catch (e) {
      setResult({ status: 'danger', title: t('Could not get test USDC'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function buy() {
    if (!address) return
    setResult(null)
    setWalletClosed(false)
    let orderId: string | null = null
    try {
      setStep(t('Reserving the listing...'))
      const created = await api.createOrder(listing.id, total, needsEmail ? ticketEmail : undefined)
      orderId = created.order.id
      setStep(t('Approve in wallet...'))
      let signed: string
      try {
        signed = await signServerTransaction({
          base64Tx: created.tx,
          signWith: created.sign_with,
          account: address,
          intent: {
            kind: 'buy',
            price,
            networkFee,
            slack: listing.currency ? FIAT_SLACK : 0,
          },
          signTransactions: wallet.signTransactions,
        })
      } catch (e) {
        await api.cancelOrder(orderId).catch(() => undefined)
        throw e
      }
      setStep(t('Locking in escrow...'))
      const id = orderId
      const state = await sendSigned({
        submit: () => api.submitOrder(id, signed),
        read: async () => (await api.order(id)).order,
        onBusy: () => setStep(t('Someone is paying · wait')),
      })
      if (state === 'pending' || state === 'expired') throw new Error('tx_failed')
      void qc.invalidateQueries({ queryKey: ['dentro'] })
      if (state === 'refund_due') {
        // Paid after someone else: no ticket, the money comes back from the order screen (tickets-feature-refund.tsx).
        setResult({
          status: 'danger',
          title: t('Someone paid first'),
          description: t('Your money is safe in escrow'),
        })
      } else {
        setResult({
          status: 'success',
          title: state === 'confirming' ? t('Sent · confirming') : t('Paid · QR unlocked'),
          description: state === 'confirming' ? t("Don't pay again · see My tickets") : t('In My tickets'),
        })
      }
      if (state !== 'confirming')
        router.push({ pathname: '/tickets/[id]', params: { id: orderId } }, { withAnchor: true })
    } catch (e) {
      const cancelled = isWalletCancelled(e)
      setWalletClosed(cancelled)
      if (isWalletNotFound(e)) showWalletMissing()
      // An earlier payment of theirs for this ticket landed, or is still confirming: open it, never charge twice.
      const paidId = e instanceof ApiError && PAID_ALREADY.has(e.code) ? e.body?.order_id : undefined
      if (typeof paidId === 'string') {
        void qc.invalidateQueries({ queryKey: ['dentro'] })
        setResult({ status: 'success', title: t('In My tickets'), description: errorText(e) })
        router.push({ pathname: '/tickets/[id]', params: { id: paidId } }, { withAnchor: true })
        return
      }
      const sold = e instanceof ApiError && e.code === 'listing_sold'
      const changed =
        (e instanceof ApiError && e.code === 'collateral_changed') ||
        (e instanceof Error && e.message === 'price_changed')
      if (sold || changed) void qc.invalidateQueries({ queryKey: ['dentro'] })
      setResult({
        status: 'danger',
        title: cancelled ? t('Payment cancelled') : sold ? t('Sold') : t('Payment not completed'),
        description: cancelled ? t('Not approved · nothing paid') : errorText(e),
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
          <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
            {IS_MAINNET ? t('Your wallet') : t('Your devnet wallet')}
          </Text>
          <Text className="font-mono text-sm font-bold text-neutral-900 dark:text-white">
            {balance.isLoading ? '...' : usdc(have)}
          </Text>
        </View>
        {needsEmail && lumaEmail ? (
          <View
            style={{
              alignItems: 'center',
              backgroundColor: 'rgba(94,234,212,0.07)',
              borderColor: 'rgba(94,234,212,0.25)',
              borderRadius: 12,
              borderWidth: 1,
              flexDirection: 'row',
              gap: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          >
            <Ionicons color={colors.ok} name="calendar-outline" size={18} />
            <View className="flex-1">
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('To your Luma')}</Text>
              <Text className="font-mono text-xs text-neutral-600 dark:text-neutral-300" numberOfLines={1}>
                {lumaEmail}
              </Text>
            </View>
            <Text className="font-sans text-xs text-brand underline" onPress={() => router.navigate('/profile')}>
              {t('Change')}
            </Text>
          </View>
        ) : needsEmail ? (
          <View className="gap-1">
            <Input
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder={t('Transfer email')}
              value={email}
            />
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Link Luma in Profile')}
            </Text>
          </View>
        ) : null}
        {/* Feedback Redox 15-dic (8): pick a mainnet token and see the estimate; the payment itself stays USDC in the escrow. */}
        {address ? (
          <View className="border-neutral-200 dark:border-neutral-800" style={{ borderTopWidth: 1, paddingTop: 12 }}>
            <PayFeaturePreview address={address} need={total} />
          </View>
        ) : null}
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        {walletClosed && !step ? <WalletUiBlockedHelp /> : null}
        {step ? <Text className="font-sans text-sm font-semibold text-brand">{step}</Text> : null}
        {enough ? (
          <Button isDisabled={!!step || (needsEmail && !EMAIL_RE.test(ticketEmail))} onPress={() => void buy()}>
            {t('Pay {amount}', { amount: usdc(total) })}
          </Button>
        ) : IS_MAINNET ? (
          <Button isDisabled>{balance.isLoading ? '...' : t('Not enough USDC')}</Button>
        ) : (
          <Button isDisabled={!!step || balance.isLoading} onPress={() => void faucet()}>
            {t('Get test USDC · {amount}', { amount: usdc(total) })}
          </Button>
        )}
        <Link asChild href={{ pathname: '/market/pay', params: { need: String(total) } }}>
          <Button variant="ghost">{t('What can pay')}</Button>
        </Link>
        <Text
          className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
          onPress={() => void Linking.openURL(explorerUrl(API_NETWORK))}
        >
          {IS_MAINNET ? t('Solana Explorer') : t('Solana devnet')}
        </Text>
      </Card.Body>
    </Card>
  )
}
