import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { api } from '@/api/client'
import type { Bid, Listing } from '@/api/types'
import { bidErrorText, confirmAction, isAhead, timeLeft } from '@/features/bids/bids-util'
import { buyCost, eventOf, itemName } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiChip, DentroUiSectionTitle } from '@/features/dentro/dentro-ui-kit'
import { MarketFeatureBuy } from '@/features/market/market-feature-listing'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const STATUS: Record<string, { label: string; tone: 'brand' | 'ok' | 'warn' | 'neg' | 'neutral' }> = {
  active: { label: 'Live', tone: 'brand' },
  accepted: { label: 'Accepted · pay now', tone: 'warn' },
  filled: { label: 'Bought', tone: 'ok' },
  lapsed: { label: 'Not paid', tone: 'neg' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  expired: { label: 'Ended', tone: 'neutral' },
}
const ticketName = (event_id: string, tier: string | null) =>
  itemName({ event_id, kind: 'transfer', side_id: null, tier })

/** Market › Bids & offers: what I bid / offered, and the bids and offers on the tickets I sell. */
export function BidsFeatureHub() {
  return (
    <ShellUiPage>
      <SessionUiGate why="Your bids and the bids on your tickets are tied to your wallet.">
        <Hub />
      </SessionUiGate>
    </ShellUiPage>
  )
}

function Hub() {
  const qc = useQueryClient()
  const mine = useQuery({ queryKey: ['dentro', 'my-bids'], queryFn: api.myBids, refetchInterval: 30_000 })
  const seller = useQuery({ queryKey: ['dentro', 'seller-bids'], queryFn: api.sellerBids, refetchInterval: 30_000 })
  const inbox = useQuery({ queryKey: ['dentro', 'inbox'], queryFn: api.inbox, refetchInterval: 30_000 })
  const myListings = useQuery({ queryKey: ['dentro', 'my-listings'], queryFn: api.myListings, staleTime: 30_000 })
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key)
    setMsg(null)
    try {
      await fn()
      setMsg({ ok: true, text: ok })
    } catch (e) {
      setMsg({ ok: false, text: bidErrorText(e) })
    } finally {
      setBusy(null)
      void qc.invalidateQueries({ queryKey: ['dentro'] })
    }
  }

  const L: Record<string, Listing> = Object.fromEntries((myListings.data?.listings ?? []).map((l) => [l.id, l]))
  const bids = (mine.data?.bids ?? []).filter((b) => b.status !== 'cancelled')
  const offersIn = (inbox.data?.items ?? []).filter((i) => i.kind === 'offer' && i.offer?.status === 'pending')
  const myOffers = inbox.data?.my_offers ?? []
  const forMe = seller.data?.listings ?? []

  return (
    <View className="gap-4 pt-2">
      {msg ? <Text className={`font-sans text-sm ${msg.ok ? 'text-brand' : 'text-red-600'}`}>{msg.text}</Text> : null}

      <DentroUiSectionTitle>Bids on your tickets</DentroUiSectionTitle>
      {!forMe.length && !offersIn.length ? (
        <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
          Nothing yet. Bids show up here when someone bids on a ticket type you sell (Luma transfer events), offers when
          someone offers on one of your listings.
        </Text>
      ) : null}
      {forMe.map(({ listing, bids: lb, waiting }) => (
        <Card className="gap-2 p-4" key={listing.id}>
          <Card.Body className="gap-2">
            <Card.Title className="font-sans text-base font-bold">
              {ticketName(listing.event_id, listing.tier)}
            </Card.Title>
            <Text className="font-sans text-xs text-neutral-500">Your price {usdc(listing.price)}</Text>
            {waiting ? (
              <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                Held for a bidder at {usdc(waiting.amount)} · they pay {timeLeft(waiting.pay_until)}, or it goes back on
                sale.
              </Text>
            ) : null}
            {lb.map((b) => (
              <View className="flex-row items-center justify-between gap-2" key={b.id}>
                <Text className="font-mono text-sm font-bold text-neutral-900 dark:text-white">{usdc(b.amount)}</Text>
                <Text className="flex-1 font-sans text-xs text-neutral-500">ends {timeLeft(b.expires_at)}</Text>
                <Button
                  isDisabled={!!busy}
                  size="sm"
                  onPress={() =>
                    confirmAction(
                      `Accept ${usdc(b.amount)}?`,
                      `${ticketName(listing.event_id, listing.tier)}\nYou get ${usdc(b.amount)} minus the 2.5% fee, paid 24 h after the event. The ticket is held for this buyer for 30 min; if they don't pay, it goes back on sale.`,
                      `Yes, accept ${usdc(b.amount)}`,
                      () =>
                        void run(
                          b.id,
                          () => api.acceptBid(b.id, listing.id),
                          'Bid accepted · the buyer has 30 min to pay. You will see it in Sold.',
                        ),
                    )
                  }
                >
                  Accept
                </Button>
              </View>
            ))}
          </Card.Body>
        </Card>
      ))}
      {offersIn.map((i) => {
        const o = i.offer!
        const l = L[o.listing]
        const name = l ? itemName(l) : 'Your listing'
        return (
          <Card className="gap-2 p-4" key={i.id}>
            <Card.Body className="gap-2">
              <Card.Title className="font-sans text-base font-bold">{name}</Card.Title>
              <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                Offer {usdc(o.amount)}
                {l ? ` · your price ${usdc(l.price_usdc)}` : ''} · money locked · ends {timeLeft(o.expires_at)}
              </Text>
              <View className="flex-row gap-2">
                <Button
                  isDisabled={!!busy}
                  size="sm"
                  onPress={() =>
                    confirmAction(
                      `Sell for ${usdc(o.amount)}?`,
                      `${name}\nThe buyer's money is already locked. This can't be undone.`,
                      `Yes, sell for ${usdc(o.amount)}`,
                      () =>
                        void run(o.id, () => api.decideOffer(o.id, true), 'Sold · you get paid 24 h after the event.'),
                    )
                  }
                >
                  Accept
                </Button>
                <Button
                  isDisabled={!!busy}
                  size="sm"
                  variant="ghost"
                  onPress={() =>
                    void run(o.id, () => api.decideOffer(o.id, false), 'Declined · the buyer got their money back.')
                  }
                >
                  Decline
                </Button>
              </View>
            </Card.Body>
          </Card>
        )
      })}

      <DentroUiSectionTitle>Your bids</DentroUiSectionTitle>
      {!bids.length ? (
        <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
          No bids. Open a Luma event (e.g. Solana Breakpoint) and place a bid for any ticket of a type.
        </Text>
      ) : null}
      {bids.map((b) => (
        <MyBid
          bid={b}
          busy={!!busy}
          key={b.id}
          onCancel={() => void run(b.id, () => api.cancelBid(b.id), 'Bid cancelled.')}
        />
      ))}

      {myOffers.length ? <DentroUiSectionTitle>Your offers</DentroUiSectionTitle> : null}
      {myOffers.map((o) => (
        <Card className="gap-2 p-4" key={o.id}>
          <Card.Body className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 font-sans text-sm text-neutral-700 dark:text-neutral-300">
              {usdc(o.amount)}
              {o.locked ? ` · ${usdc(o.locked)} locked` : ''} · ends {timeLeft(o.expires_at)}
            </Text>
            <Button
              isDisabled={!!busy}
              size="sm"
              variant="ghost"
              onPress={() =>
                void run(o.id, () => api.withdrawOffer(o.id), 'Offer withdrawn · money back in your wallet.')
              }
            >
              Withdraw
            </Button>
          </Card.Body>
        </Card>
      ))}
    </View>
  )
}

function MyBid({ bid, busy, onCancel }: { bid: Bid; busy: boolean; onCancel: () => void }) {
  const st = STATUS[bid.status] ?? STATUS.expired
  const payNow = bid.status === 'accepted' && bid.listing && isAhead(bid.pay_until)
  return (
    <Card className="gap-2 p-4">
      <Card.Body className="gap-2">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 font-sans text-base font-bold text-neutral-900 dark:text-white">
            {bid.tier} · {eventOf(bid.event_id)?.name ?? bid.event_id}
          </Text>
          <DentroUiChip label={st.label} tone={st.tone} />
        </View>
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {usdc(bid.amount)}
          {bid.status === 'active' ? ` · ends ${timeLeft(bid.expires_at)}` : ''}
          {payNow ? ` · pay ${timeLeft(bid.pay_until)} or it goes back on sale` : ''}
        </Text>
        {payNow ? <MarketFeatureBuy listingId={bid.listing!} needsEmail total={buyCost(bid.amount).tot} /> : null}
        {bid.status === 'active' || bid.status === 'accepted' ? (
          <Button isDisabled={busy} size="sm" variant="ghost" onPress={onCancel}>
            {bid.status === 'accepted' ? "Don't buy · release the ticket" : 'Cancel bid'}
          </Button>
        ) : null}
      </Card.Body>
    </Card>
  )
}
