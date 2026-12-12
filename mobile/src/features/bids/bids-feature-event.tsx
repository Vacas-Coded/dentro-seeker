import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Bid } from '@/api/types'
import { bidErrorText, timeLeft } from '@/features/bids/bids-util'
import { buyCost } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'

const DAYS = [1, 3, 7, 30]

/**
 * Event screen: the collection bids ("any <tier> ticket") of this event, highest first, and "Place a bid".
 * Only Luma events with ticket transfer take bids (sides-app api/_bids.js); elsewhere the card points to per-listing offers.
 */
export function BidsFeatureEvent({ eventId }: { eventId: string }) {
  const book = useQuery({ queryKey: ['dentro', 'bids', eventId], queryFn: () => api.bids(eventId), staleTime: 10_000 })
  const [tier, setTier] = useState<string | null>(null)
  const b = book.data
  if (!b) return null
  if (!b.allowed || !b.available) {
    return (
      <Card className="gap-2 p-4">
        <Card.Body className="gap-2">
          <Card.Title className="font-sans text-base font-bold">Bids</Card.Title>
          <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
            {b.allowed
              ? 'Bids for this event are coming soon on the test app.'
              : 'Bids are only for Luma events where Dentro holds the ticket through a Luma transfer. Here, open a listing and make an offer: your money waits in the escrow until the seller answers.'}
          </Text>
        </Card.Body>
      </Card>
    )
  }
  const t = tier ?? b.tiers[0]
  const list = b.bids.filter((x) => x.tier === t)
  return (
    <Card className="gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-base font-bold">Bids · any ticket of a type</Card.Title>
        <View className="flex-row flex-wrap gap-2">
          {b.tiers.map((x) => (
            <Pressable accessibilityRole="button" key={x} onPress={() => setTier(x)}>
              <DentroUiChip label={x} tone={x === t ? 'brand' : 'neutral'} />
            </Pressable>
          ))}
        </View>
        {list.length ? (
          list.slice(0, 8).map((x) => <BidRow bid={x} key={x.id} />)
        ) : (
          <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">No bids for {t} yet.</Text>
        )}
        <SessionUiGate why="Bidding needs your wallet: Dentro checks you could pay the bid.">
          <PlaceBid eventId={eventId} payMinutes={b.pay_minutes} tier={t} />
        </SessionUiGate>
      </Card.Body>
    </Card>
  )
}

function BidRow({ bid }: { bid: Bid }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="font-mono text-sm font-bold text-neutral-900 dark:text-white">{usdc(bid.amount)}</Text>
      <Text className="flex-1 font-sans text-sm text-neutral-600 dark:text-neutral-300" numberOfLines={1}>
        {bid.bidder?.name || 'Dentro user'}
      </Text>
      <Text className="font-sans text-xs text-neutral-500">ends {timeLeft(bid.expires_at)}</Text>
    </View>
  )
}

function PlaceBid({ eventId, tier, payMinutes }: { eventId: string; tier: string; payMinutes: number }) {
  const { session } = useSession()
  const qc = useQueryClient()
  const mine = useQuery({ queryKey: ['dentro', 'my-bids'], queryFn: api.myBids, enabled: !!session, staleTime: 10_000 })
  const [amount, setAmount] = useState('')
  const [days, setDays] = useState(7)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const value = Math.round(Number(amount.replace(',', '.')) * 100) / 100
  const live = mine.data?.bids.find(
    (x) => x.event_id === eventId && x.tier === tier && (x.status === 'active' || x.status === 'accepted'),
  )

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      setAmount('')
      await qc.invalidateQueries({ queryKey: ['dentro'] })
    } catch (e) {
      setError(bidErrorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (live) {
    return (
      <View className="gap-2">
        <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
          {live.status === 'accepted'
            ? `A seller accepted your ${usdc(live.amount)} bid · pay ${timeLeft(live.pay_until)} in Bids & offers.`
            : `Your bid: ${usdc(live.amount)} · ends ${timeLeft(live.expires_at)}.`}
        </Text>
        {error ? <Text className="font-sans text-sm text-red-600">{error}</Text> : null}
        <View className="flex-row gap-2">
          <Link asChild href="/market/bids">
            <Button size="sm" variant="outline">
              Bids & offers
            </Button>
          </Link>
          <Button isDisabled={busy} size="sm" variant="ghost" onPress={() => void run(() => api.cancelBid(live.id))}>
            Cancel bid
          </Button>
        </View>
      </View>
    )
  }
  return (
    <View className="gap-2">
      <Input
        keyboardType="decimal-pad"
        onChangeText={setAmount}
        placeholder={`Your bid for any ${tier}, in USDC`}
        value={amount}
      />
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="font-sans text-xs text-neutral-500">Ends in</Text>
        {DAYS.map((d) => (
          <Pressable accessibilityRole="button" key={d} onPress={() => setDays(d)}>
            <DentroUiChip label={`${d} d`} tone={d === days ? 'brand' : 'neutral'} />
          </Pressable>
        ))}
      </View>
      <Text className="font-sans text-xs leading-5 text-neutral-500 dark:text-neutral-400">
        Nothing is locked now. If a seller accepts, you have {payMinutes} min to pay
        {value >= 1 ? ` ${usdc(buyCost(value).tot)} (bid + fees)` : ' the bid + fees'} into the escrow. Not paying an
        accepted bid twice in 30 days pauses your bids.
      </Text>
      {error ? <Text className="font-sans text-sm text-red-600">{error}</Text> : null}
      <Button
        isDisabled={busy || !(value >= 1)}
        onPress={() => void run(() => api.placeBid({ event_id: eventId, tier, amount: value, days }))}
      >
        {value >= 1 ? `Place a bid · ${usdc(value)}` : 'Place a bid'}
      </Button>
    </View>
  )
}
