import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'

import { api } from '@/api/client'
import { buyCost, eventOf, itemName } from '@/features/catalog/catalog'
import { localPrice, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiOpenOnWeb } from '@/features/dentro/dentro-ui-open-on-web'
import { useListing } from '@/features/market/market-data-access'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { showWalletMissing } from '@/features/wallet/ui/wallet-ui-missing'
import { signServerTransaction } from '@/features/wallet/util/sign-server-transaction'
import { isWalletCancelled, isWalletNotFound } from '@/features/wallet/util/wallet-errors'
import type { Listing } from '@/api/types'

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
        <Text className="text-base text-neutral-700 dark:text-neutral-300">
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
      <View className="gap-1 pt-2">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{itemName(listing)}</Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {e ? `${e.name} · ${e.city}` : listing.event_id}
        </Text>
      </View>
      <Card className="gap-2 p-4">
        <Card.Body className="gap-2">
          <Text className="text-3xl font-bold text-neutral-900 dark:text-white">
            {local ?? usdc(listing.price_usdc)}
          </Text>
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">
            {usdc(listing.price_usdc)} · you pay {usdc(cost.tot)} with the 2.5% Dentro fee ({usdc(cost.fee)}) and{' '}
            {usdc(cost.net)} for the network
          </Text>
          {listing.currency && listing.price_fiat != null ? (
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">
              Seller&apos;s price: {listing.price_fiat} {listing.currency}. The USDC amount is recalculated with the
              live rate when you pay.
            </Text>
          ) : null}
          <DentroUiAttribution />
        </Card.Body>
      </Card>
      <Card className="gap-1 p-4">
        <Card.Body className="gap-1">
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">
            Seller: {listing.seller?.name || 'Dentro user'}
            {listing.seller?.sales ? ` · ${listing.seller.sales} sold` : ''}
          </Text>
          {listing.note ? (
            <Text className="text-sm text-neutral-600 dark:text-neutral-400">“{listing.note}”</Text>
          ) : null}
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">
            Your payment waits in an on-chain escrow until the event is over. Test app: Solana devnet with test USDC, no
            real money moves.
          </Text>
        </Card.Body>
      </Card>
      <SessionUiGate why="Buying needs your wallet: you approve the payment in it, in one step.">
        <MarketFeatureBuy listing={listing} total={cost.tot} />
      </SessionUiGate>
      <DentroUiOpenOnWeb
        label="Make a lower offer or message the seller on the Dentro web app"
        path={`/?l=${listing.id}`}
      />
    </ShellUiPage>
  )
}

type Status = { status: 'success' | 'danger'; title: string; description: string } | null

function MarketFeatureBuy({ listing, total }: { listing: Listing; total: number }) {
  const { wallet, address } = useSession()
  const qc = useQueryClient()
  const balance = useQuery({ queryKey: ['dentro', 'wallet'], queryFn: api.wallet, staleTime: 10_000 })
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [email, setEmail] = useState('')
  const needsEmail = listing.custody_flow === 'platform'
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
      const created = await api.createOrder(listing.id, needsEmail ? email.trim() : undefined)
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
        <Text className="text-sm text-neutral-600 dark:text-neutral-300">
          Your devnet wallet: {balance.isLoading ? '...' : usdc(have)}
        </Text>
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
        {step ? <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{step}</Text> : null}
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
          className="text-xs text-neutral-500 underline dark:text-neutral-400"
          onPress={() => void Linking.openURL('https://explorer.solana.com/?cluster=devnet')}
        >
          Payments run on Solana devnet
        </Text>
      </Card.Body>
    </Card>
  )
}
