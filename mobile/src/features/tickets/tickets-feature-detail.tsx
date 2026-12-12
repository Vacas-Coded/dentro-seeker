import { useStore } from '@nanostores/react'
import { Card } from 'heroui-native/card'
import { Image, Linking, Text, View } from 'react-native'

import { eventOf, itemName } from '@/features/catalog/catalog'
import { usdc } from '@/features/catalog/money'
import { DentroUiErrorState } from '@/features/dentro/dentro-ui-error-state'
import { DentroUiCard, DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { DentroUiOpenOnWeb } from '@/features/dentro/dentro-ui-open-on-web'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { $expired } from '@/features/session/session-store'
import { useSession } from '@/features/session/use-session'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useTicket } from '@/features/tickets/tickets-data-access'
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
        title={t("Couldn't open this ticket")}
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
      {offline ? (
        <DentroUiChip icon="cloud-offline-outline" label={t('Offline · QR saved on this phone')} tone="warn" />
      ) : null}
      {qr ? (
        <DentroUiCard glow style={{ alignItems: 'center', gap: 18, paddingBottom: 18, paddingTop: 28 }}>
          <Image accessibilityLabel={t('Ticket QR code')} resizeMode="contain" source={{ uri: qr }} style={QR_STYLE} />
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Show this QR at the door. It works without internet.')}
          </Text>
        </DentroUiCard>
      ) : o.state === 'paid' ? (
        <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">
          {o.listing.kind === 'transfer'
            ? t('This ticket is transferred to your email by Dentro. Check the ticket site for it.')
            : t('The QR is not saved on this phone yet. Open this ticket once with internet.')}
        </Text>
      ) : null}
      <Card className="gap-1 p-4">
        <Card.Body className="gap-1">
          <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
            {t('Paid {amount} (Solana devnet)', { amount: usdc(o.price) })}
          </Text>
          {o.state === 'paid' ? (
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Your money is safe with Dentro: the seller gets paid after the event unless you report a problem.')}
            </Text>
          ) : null}
          {sigs.map((s) => (
            <Text
              key={s.sig}
              className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
              onPress={() => void Linking.openURL(s.url)}
            >
              {t('{label} · view on Solana Explorer', { label: SIG_LABEL[s.k] ? t(SIG_LABEL[s.k]) : s.k })}
            </Text>
          ))}
        </Card.Body>
      </Card>
      {offline ? null : <TicketsFeatureReport order={o} />}
      <DentroUiOpenOnWeb
        label={t('Chat with the seller or add evidence on the Dentro web app')}
        path={`/#chats/${o.id}`}
      />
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
      <Image
        accessibilityLabel={t('Ticket QR code saved on this phone')}
        resizeMode="contain"
        source={{ uri: qr }}
        style={QR_STYLE}
      />
      <Text className="font-sans text-xs text-neutral-500">
        {t('Saved on this phone · show it at the door, no internet needed.')}
      </Text>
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
      <SessionUiGate
        fallback={savedFor ? <SavedQr address={savedFor} id={id} /> : null}
        why={t('Sign in with your wallet to open this ticket.')}
      >
        <Ticket id={id} />
      </SessionUiGate>
    </ShellUiPage>
  )
}
