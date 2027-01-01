import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { useQuery } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Image, Linking, Text, View } from 'react-native'

import { IS_MAINNET } from '@/api/config'
import { api } from '@/api/client'
import type { Order } from '@/api/types'
import { eventOf, itemName } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiCard, DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { openDm } from '@/features/profile/profile-messages'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { colors } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useTicket } from '@/features/tickets/tickets-data-access'
import { TicketsFeatureRefund } from '@/features/tickets/tickets-feature-refund'
import { TicketsFeatureReport } from '@/features/tickets/tickets-feature-report'
import { loadOrders, loadQr } from '@/features/tickets/tickets-store'
import { STATE_LABEL } from '@/features/tickets/tickets-feature-list'
import { tk, useT } from '@/i18n/i18n'

/** The QR sits on a white ticket with a violet glow (web .tkq img). */
const QR_STYLE = {
  backgroundColor: '#fff',
  borderRadius: 18,
  boxShadow: '0 0 0 10px #ffffff, 0 24px 50px -20px rgba(120,110,255,0.6)',
  height: 260,
  width: 260,
}

const SIG_LABEL: Record<string, string> = {
  create: tk('Paid'),
  confirm: tk('Released'),
  dispute: tk('Frozen'),
  issue: tk('Frozen'),
  resolve: tk('Decision'),
  auto_released: tk('Auto payout'),
}

/**
 * Papito b34bd0e3: the event's Luma page, where the buyer also finds their Luma QR (signed in on Luma). Public call
 * (GET /listings?luma_info=1). Hidden when the event has no Luma page (e.g. the test app's sample side events).
 * The Luma QR itself can't be shown here: Luma has no API for a guest's own ticket without their Luma account.
 */
function OpenOnLuma({ listing }: { listing: Order['listing'] }) {
  const t = useT()
  const kind = listing.kind === 'qr' ? 'qr' : 'transfer'
  const side = listing.side_id ?? undefined
  const q = useQuery({
    enabled: kind === 'transfer' || !!side,
    queryKey: ['dentro', 'luma-info', listing.event_id, kind, side],
    queryFn: () => api.lumaInfo(listing.event_id, kind, side),
    retry: false,
    staleTime: 60 * 60_000,
  })
  const url = q.data?.luma?.url
  if (!url || !/^https:\/\/(www\.)?(lu\.ma|luma\.com)\//.test(url)) return null
  return (
    <Button size="sm" variant="outline" onPress={() => void Linking.openURL(url)}>
      {t('Open on Luma ↗')}
    </Button>
  )
}

/**
 * Redox feedback (v0.6.6): the buyer talks to the seller inside the app (1:1 chat, chats/dm/[peer]) instead of the web.
 * GET /orders?id= returns the other side of the order as `other` ({ id, name }): for the buyer, that is the seller.
 */
function ChatWithSeller({ order }: { order: Order }) {
  const t = useT()
  const seller = order.other as { id?: string; name?: string | null } | null | undefined
  if (order.role !== 'buyer' || !seller?.id) return null
  const id = seller.id
  return (
    <Button
      accessibilityHint={t('Private chat')}
      onPress={() => openDm({ id, name: seller.name || t('Dentro user') })}
      testID="ticket-chat-seller"
      variant="outline"
    >
      <View className="flex-row items-center justify-center gap-2">
        <Ionicons color={colors.acc} name="chatbubbles-outline" size={18} />
        <Button.Label>{t('Message the seller')}</Button.Label>
      </View>
    </Button>
  )
}

function Ticket({ id }: { id: string }) {
  const t = useT()
  const { address, session } = useSession()
  const q = useTicket(address, id, !!session)
  if (q.isLoading) return <Text className="font-sans text-sm text-neutral-500">{t('Loading ticket...')}</Text>
  if (q.isError || !q.data) {
    return (
      <DentroUiErrorState
        error={q.error}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
        title={t('Ticket unavailable')}
      />
    )
  }
  const { order: o, qr, offline } = q.data
  const e = eventOf(o.listing.event_id)
  const sigs = (o.sigs as { k: string; sig: string; url: string }[] | undefined) ?? []

  return (
    <>
      <View className="gap-1 pt-2">
        <Text className="font-display text-3xl text-neutral-900 dark:text-white">{itemName(o.listing)}</Text>
        <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">
          {e ? `${e.name} · ${e.city}` : ''}
        </Text>
        <View className="mt-1">
          <DentroUiChip
            icon={o.state === 'paid' ? 'checkmark-circle-outline' : undefined}
            label={STATE_LABEL[o.state] ? t(STATE_LABEL[o.state]) : o.state}
            tone={o.state === 'paid' ? 'ok' : o.state === 'pending' ? 'neg' : 'warn'}
          />
        </View>
      </View>
      {offline ? <DentroUiChip icon="cloud-offline-outline" label={t('Offline · QR saved')} tone="warn" /> : null}
      {qr ? (
        <DentroUiCard glow style={{ alignItems: 'center', gap: 18, paddingBottom: 18, paddingTop: 28 }}>
          <Image accessibilityLabel={t('Ticket QR code')} resizeMode="contain" source={{ uri: qr }} style={QR_STYLE} />
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Show at the door · works offline')}
          </Text>
        </DentroUiCard>
      ) : o.state === 'paid' ? (
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {o.listing.kind === 'transfer' ? t('Sent to your email') : t('QR not saved · open online once')}
        </Text>
      ) : null}
      {offline ? null : <OpenOnLuma listing={o.listing} />}
      {offline ? null : <ChatWithSeller order={o} />}
      <Card className="gap-1 p-4">
        <Card.Body className="gap-1">
          <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
            {IS_MAINNET
              ? t('Paid {amount}', { amount: usdc(o.price) })
              : t('Paid {amount} · devnet', { amount: usdc(o.price) })}
          </Text>
          {o.state === 'paid' ? (
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Escrow · seller paid after the event')}
            </Text>
          ) : null}
          {sigs.map((s) => (
            <Text
              key={s.sig}
              className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
              onPress={() => void Linking.openURL(s.url)}
            >
              {t('{label} ↗', { label: SIG_LABEL[s.k] ? t(SIG_LABEL[s.k]) : s.k })}
            </Text>
          ))}
        </Card.Body>
      </Card>
      {offline ? null : <TicketsFeatureRefund order={o} />}
      {/* last on the screen, in red (Redox feedback v0.6.6) */}
      {offline ? null : <TicketsFeatureReport order={o} />}
    </>
  )
}

/** QR saved on the phone, shown while signed out after a session expired (e.g. at the door without signal). */
function SavedQr({ address, id }: { address: string; id: string }) {
  const t = useT()
  const o = loadOrders(address)?.find((x) => x.id === id)
  const qr = loadQr(address, id)
  if (!o || !qr) return null
  return (
    <DentroUiCard glow style={{ alignItems: 'center', gap: 18, paddingBottom: 18, paddingTop: 18 }}>
      <Text className="font-sans text-base font-bold text-neutral-900 dark:text-white">{itemName(o.listing)}</Text>
      <Image accessibilityLabel={t('Saved ticket QR')} resizeMode="contain" source={{ uri: qr }} style={QR_STYLE} />
      <Text className="font-sans text-xs text-neutral-500">{t('Saved · works offline')}</Text>
    </DentroUiCard>
  )
}

export function TicketsFeatureDetail({ id }: { id: string }) {
  const t = useT()
  const { address } = useSession()
  const expired = useStore($expired)
  const savedFor = address ?? expired
  return (
    <ShellUiPage>
      <SessionUiGate fallback={savedFor ? <SavedQr address={savedFor} id={id} /> : null} why={t('Sign in to open')}>
        <Ticket id={id} />
      </SessionUiGate>
    </ShellUiPage>
  )
}
