import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useRef, useState } from 'react'
import { Image, Linking, Pressable, Text, View } from 'react-native'

import { api, ApiError } from '@/api/client'
import { API_NETWORK } from '@/api/config'
import { currentHost } from '@/api/host'
import type { Listing } from '@/api/types'
import { EVENT_IDS, EVENTS, eventDates } from '@/features/catalog/catalog'
import { fiat, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { parsePrice, searchEvents, sellBlocker } from '@/features/market/market-sell-rules'
import { EMAIL_RE, useProfile } from '@/features/profile/profile-data-access'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { colors } from '@/features/shell/theme'
import { locale, useT } from '@/i18n/i18n'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'

// Upcoming events with something to sell: a ticket (kind "transfer", one of its tiers; not on side-only events) or the
// Luma QR of one of its side events (kind "qr"). Same rules as api/listings.js POST (R #12, 14-dic).
const SELLABLE = EVENT_IDS.filter(
  (id) =>
    Date.parse(EVENTS[id].end) > Date.now() &&
    ((!EVENTS[id].sideOnly && EVENTS[id].tiers.length > 0) || Object.keys(EVENTS[id].sides).length > 0),
)

type Item = { kind: 'qr' | 'transfer'; id: string }
const itemKey = (i: Item) => `${i.kind}:${i.id}`
/** Ticket tiers first (the event's own ticket), then its side events by day. */
function firstItem(eventId: string): Item {
  const e = EVENTS[eventId]
  if (!e.sideOnly && e.tiers[0]) return { kind: 'transfer', id: e.tiers[0] }
  return { kind: 'qr', id: sidesOf(eventId)[0]?.id ?? '' }
}
type Qr = { image: string; text?: string; source: 'camera' | 'photo' | 'sample' }
type Status = { status: 'success' | 'danger'; title: string; description: string } | null

const newClientId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

/** Resized JPEG data URL (the API takes ≤ 1.2 MB and decodes the QR itself). */
async function toDataUrl(uri: string) {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: 1000 })
  const img = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG })
  return `data:image/jpeg;base64,${img.base64}`
}

/** One tappable row per choice (feedback e03766c1: the chips were hard to tell apart; rows show where and when). */
function Rows({
  items,
  selected,
  onSelect,
}: {
  items: { id: string; title: string; sub: string }[]
  selected: string
  onSelect: (id: string) => void
}) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup">
      {items.map((it) => {
        const on = it.id === selected
        return (
          <Pressable
            key={it.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(it.id)}
            className={
              on
                ? 'min-h-12 flex-row items-center gap-3 rounded-2xl border border-[#5b4ca0] bg-brand/15 px-3.5 py-2'
                : 'min-h-12 flex-row items-center gap-3 rounded-2xl border border-neutral-300 px-3.5 py-2 dark:border-neutral-700'
            }
          >
            <View className="flex-1">
              <Text
                className={
                  on
                    ? 'font-sans text-sm font-semibold text-[#5b3fd0] dark:text-[#ede9fe]'
                    : 'font-sans text-sm text-neutral-900 dark:text-white'
                }
                numberOfLines={1}
              >
                {it.title}
              </Text>
              <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                {it.sub}
              </Text>
            </View>
            <Ionicons
              color={on ? colors.accSoft : colors.mut}
              name={on ? 'radio-button-on' : 'radio-button-off'}
              size={18}
            />
          </Pressable>
        )
      })}
    </View>
  )
}

const dayLabel = (day: string | null | undefined) =>
  day
    ? new Date(`${day}T12:00:00Z`).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' })
    : ''

/** Side events of an event, by day. */
function sidesOf(eventId: string) {
  const e = EVENTS[eventId]
  return Object.entries(e.sides)
    .map(([id, name]) => ({ id, title: name, day: e.sideDays[id] ?? null }))
    .sort((a, b) => (a.day ?? '').localeCompare(b.day ?? ''))
}

/** The seller's latest ticket-first draft of an event (web/sellfirst.js): not public, no price until Dentro holds it. */
const draftOf = (ls: Listing[] | undefined, eventId: string, id: string | null) =>
  (ls ?? []).find(
    (l) => l.draft && l.status === 'active' && l.kind === 'transfer' && l.event_id === eventId && (!id || l.id === id),
  ) ?? null

function SellForm({ initialEvent }: { initialEvent?: string }) {
  const t = useT()
  const qc = useQueryClient()
  const cur = useCurrency()
  const rates = useRates()
  const [permission, requestPermission] = useCameraPermissions()
  const { linked } = useProfile()
  const first = initialEvent && SELLABLE.includes(initialEvent) ? initialEvent : SELLABLE[0]
  const [eventId, setEventId] = useState(first)
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Item>(() => firstItem(first))
  const [lumaEmail, setLumaEmail] = useState<string | null>(null)
  // The draft being handed over: its id once created here, otherwise the latest one of the event (unless "Sell another").
  const [draftId, setDraftId] = useState<string | null>(null)
  const [fresh, setFresh] = useState(false)
  const [qr, setQr] = useState<Qr | null>(null)
  const [scanning, setScanning] = useState(false)
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [clientId, setClientId] = useState(newClientId)
  const camera = useRef<CameraView>(null)
  const lock = useRef(false)

  const ev = EVENTS[eventId]
  const tiers = ev.sideOnly ? [] : ev.tiers
  const sides = sidesOf(eventId)
  // How a ticket is handed over (flow "platform" = transfer it on Luma to Dentro's address). Public call, per event.
  const info = useQuery({
    queryKey: ['dentro', 'luma-info', eventId],
    queryFn: () => api.lumaInfo(eventId),
    enabled: tiers.length > 0,
    staleTime: 10 * 60_000,
  })
  const infoError = info.error instanceof ApiError ? info.error.code : info.isError ? 'error' : null
  // Feedback 132eca80: tickets not open yet (most events) left a ticket picked and Sell greyed out. Side events instead.
  const ticketsClosed = infoError === 'event_tickets_not_open'
  const item: Item = ticketsClosed && picked.kind === 'transfer' && sides[0] ? { kind: 'qr', id: sides[0].id } : picked
  const isTicket = item.kind === 'transfer'
  const sideId = isTicket ? '' : item.id
  const noAppFlow = info.data?.luma_only === true && info.data.flow !== 'platform'
  const mine = useQuery({
    queryKey: ['dentro', 'listings', 'mine'],
    queryFn: api.myListings,
    enabled: isTicket && !!info.data && !noAppFlow,
    // Dentro notices the Luma transfer by itself: re-check every 5 s until it holds the ticket.
    refetchInterval: (q) => {
      const d = draftOf(q.state.data?.listings, eventId, draftId)
      return d && d.custody !== 'held' ? 5000 : false
    },
  })
  const draft = isTicket && (draftId || !fresh) ? draftOf(mine.data?.listings, eventId, draftId) : null
  const held = draft?.custody === 'held'

  const amount = parsePrice(price)
  const rate = rates.data?.usdc[cur.toLowerCase() as 'usd' | 'eur' | 'gbp' | 'aed']
  const usdcValue = rate && amount > 0 ? Math.round((amount / rate) * 100) / 100 : null
  const busy = !!step
  // The Luma email of Profile (Papito batch, one field) unless the seller typed another one here.
  const email = (lumaEmail ?? linked?.luma_email ?? '').trim()
  const emailOk = EMAIL_RE.test(email)
  const blocker = sellBlocker({
    ticket: isTicket,
    infoLoading: info.isLoading || (mine.isLoading && !!info.data && !noAppFlow),
    infoError,
    noAppFlow,
    emailOk,
    draft,
    qr: !!qr,
    price,
    rate,
    ratesError: rates.isError,
    usdc: usdcValue,
  })
  // These blockers are a way out, not a dead end: open the web Sell form / ask the API again.
  const retry = isTicket && blocker === 'Try again'
  const events = SELLABLE.map((id) => {
    const e = EVENTS[id]
    const n = Object.keys(e.sides).length
    const what = [!e.sideOnly && e.tiers.length ? t('Tickets') : null, n ? t('{n} side events', { n }) : null].filter(
      Boolean,
    )
    return { id, title: e.name, city: e.city, sub: `${e.city} · ${eventDates(e)} · ${what.join(' · ')}` }
  })
  // Idea aea5f96c: a search box with suggestions instead of the whole list of events.
  const found = searchEvents(events, query)

  function resetQr() {
    setQr(null)
    setResult(null)
    setClientId(newClientId())
  }

  function pickEvent(id: string) {
    setEventId(id)
    setPicked(firstItem(id))
    setQuery('')
    setDraftId(null)
    setFresh(false)
    resetQr()
  }

  async function onScanned(text: string) {
    if (lock.current || !camera.current) return
    lock.current = true
    setStep(t('Reading the QR...'))
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false })
      setQr({ image: await toDataUrl(photo.uri), text, source: 'camera' })
      setResult(null)
    } catch (e) {
      setResult({ status: 'danger', title: t('Could not read the QR'), description: errorText(e) })
    } finally {
      setScanning(false)
      setStep(null)
      lock.current = false
    }
  }

  async function pickPhoto() {
    setResult(null)
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
    if (r.canceled || !r.assets[0]) return
    setStep(t('Preparing the picture...'))
    try {
      setQr({ image: await toDataUrl(r.assets[0].uri), source: 'photo' })
    } catch (e) {
      setResult({ status: 'danger', title: t('Bad picture'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function sample() {
    setResult(null)
    setStep(t('Getting a sample QR...'))
    try {
      const s = await api.sampleQr(eventId, sideId)
      setQr({ image: s.qr, text: s.text, source: 'sample' })
    } catch (e) {
      setResult({ status: 'danger', title: t('No sample QR'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  // Ticket first, step 1 (feedback 92cf4ade): a draft nobody sees, with the seller's own Dentro address to transfer to.
  async function createDraft() {
    setResult(null)
    setStep(t('Getting your address...'))
    try {
      const r = await api.createListing({
        client_id: clientId,
        event_id: eventId,
        kind: 'transfer',
        tier: item.id,
        draft: true,
        flow: 'platform',
        platform: 'luma',
        return_email: email,
      })
      setDraftId(r.listing.id)
      setFresh(false)
      setClientId(newClientId())
      await qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
    } catch (e) {
      setResult({ status: 'danger', title: t('No address'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function simulateTransfer(id: string) {
    setResult(null)
    setStep(t('Sending sample...'))
    try {
      await api.custodySim(id)
      await qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
    } catch (e) {
      setResult({ status: 'danger', title: t('No sample transfer'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function publish() {
    if (noAppFlow) return void Linking.openURL(`${currentHost().web}/?e=${eventId}#sell`)
    if (retry) return void info.refetch()
    if (blocker) return
    if (isTicket && !draft) return createDraft()
    setResult(null)
    setStep(t('Checking & listing...'))
    try {
      const money = { price: Math.round(amount * 100) / 100, currency: cur, note: note.trim() || undefined }
      // A ticket goes live only once Dentro holds it (the API refuses before: ticket_not_in_custody).
      const r = draft
        ? await api.publishListing(draft.id, money)
        : qr
          ? await api.createListing({
              client_id: clientId,
              event_id: eventId,
              kind: 'qr',
              side_id: sideId,
              ...money,
              qr: qr.image,
              qr_text: qr.text,
            })
          : null
      if (!r) return
      void qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
      if ('review' in r && (r.review || r.listing.status === 'review')) {
        setResult({ status: 'success', title: t('Sent for review'), description: t('Manual review') })
      } else {
        router.push({ pathname: '/market/listing/[id]', params: { id: r.listing.id } })
        setResult({ status: 'success', title: t('On sale'), description: t('Checked · listed') })
      }
      setQr(null)
      setDraftId(null)
      setPrice('')
      setNote('')
      setClientId(newClientId())
    } catch (e) {
      setResult({ status: 'danger', title: t('Not listed'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  const selected = events.find((e) => e.id === eventId)
  return (
    <>
      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <Card.Title className="font-sans text-base font-bold">{t('1 · Which event?')}</Card.Title>
          <Input
            accessibilityLabel={t('Search event')}
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder={t('Search event')}
            value={query}
          />
          {query.trim() ? (
            found.length ? (
              <Rows items={found} selected={eventId} onSelect={pickEvent} />
            ) : (
              <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">{t('No events found')}</Text>
            )
          ) : selected ? (
            <Rows items={[selected]} selected={eventId} onSelect={pickEvent} />
          ) : null}
          {draft ? null : tiers.length ? (
            <>
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Event ticket')}</Text>
              {ticketsClosed ? (
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {t('Tickets not open')}
                </Text>
              ) : (
                <Rows
                  items={tiers.map((x) => ({
                    id: `transfer:${x}`,
                    title: x,
                    sub: t('Ticket · {event}', { event: ev.name }),
                  }))}
                  selected={itemKey(item)}
                  onSelect={(k) => {
                    setPicked({ kind: 'transfer', id: k.slice('transfer:'.length) })
                    resetQr()
                  }}
                />
              )}
            </>
          ) : null}
          {sides.length && !draft ? (
            <>
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Side event')}</Text>
              <Rows
                items={sides.map((x) => ({ id: `qr:${x.id}`, title: x.title, sub: dayLabel(x.day) }))}
                selected={itemKey(item)}
                onSelect={(k) => {
                  setPicked({ kind: 'qr', id: k.slice('qr:'.length) })
                  resetQr()
                }}
              />
            </>
          ) : null}
        </Card.Body>
      </Card>

      {isTicket ? (
        <Card className="gap-3 p-4">
          <Card.Body className="gap-3">
            <Card.Title className="font-sans text-base font-bold">{t('2 · Your ticket')}</Card.Title>
            {info.isError ? (
              <Text className="font-sans text-sm text-red-600">{errorText(info.error)}</Text>
            ) : noAppFlow ? (
              <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                {t('File ticket · sell on web')}
              </Text>
            ) : draft ? (
              <>
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {draft.tier} · {ev.name}
                </Text>
                {held ? (
                  <View className="flex-row items-center gap-2">
                    <Ionicons color={colors.ok} name="checkmark-circle" size={18} />
                    <Text className="font-sans text-sm font-semibold text-neutral-900 dark:text-white">
                      {t('Ticket received')}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                      {t('Luma › Transfer › this address')}
                    </Text>
                    <Text
                      selectable
                      accessibilityLabel={t('Transfer address')}
                      className="rounded-xl border border-neutral-300 px-3 py-2 font-mono text-sm text-neutral-900 dark:border-neutral-700 dark:text-white"
                    >
                      {draft.custody_email ?? '—'}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      <Ionicons color={colors.mut} name="hourglass-outline" size={14} />
                      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                        {draft.custody === 'review' ? t('In review') : t('Waiting for ticket')}
                      </Text>
                    </View>
                    {info.data?.luma?.url ? (
                      <Button
                        isDisabled={busy}
                        variant="outline"
                        onPress={() => void Linking.openURL(info.data.luma!.url!)}
                      >
                        {t('Open the event on Luma')}
                      </Button>
                    ) : null}
                    {API_NETWORK === 'devnet' ? (
                      <Button isDisabled={busy} variant="ghost" onPress={() => void simulateTransfer(draft.id)}>
                        {t('Sample transfer (test app)')}
                      </Button>
                    ) : null}
                  </>
                )}
                <Button
                  isDisabled={busy}
                  variant="ghost"
                  onPress={() => {
                    setDraftId(null)
                    setFresh(true)
                  }}
                >
                  {t('Sell another one')}
                </Button>
              </>
            ) : info.data ? (
              <>
                <Input
                  accessibilityLabel={t('Luma email')}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  onChangeText={setLumaEmail}
                  placeholder={t('Luma email')}
                  value={lumaEmail ?? linked?.luma_email ?? ''}
                />
                {email && !emailOk ? (
                  <Text className="font-sans text-xs text-red-600">{t('Invalid email')}</Text>
                ) : (
                  <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                    {t('Price after transfer')}
                  </Text>
                )}
              </>
            ) : null}
          </Card.Body>
        </Card>
      ) : (
        <Card className="gap-3 p-4">
          <Card.Body className="gap-3">
            <Card.Title className="font-sans text-base font-bold">{t('2 · Your ticket QR')}</Card.Title>
            {qr ? (
              <View className="items-center gap-2">
                <Image
                  accessibilityLabel={t('Ticket QR to sell')}
                  resizeMode="contain"
                  source={{ uri: qr.image }}
                  style={{ height: 180, width: 180 }}
                />
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {qr.source === 'sample' ? t('Sample QR (test app)') : t('QR ready')}
                </Text>
                <Button isDisabled={busy} variant="ghost" onPress={resetQr}>
                  {t('Use another QR')}
                </Button>
              </View>
            ) : scanning ? (
              <View className="overflow-hidden rounded-xl">
                <CameraView
                  ref={camera}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  facing="back"
                  onBarcodeScanned={busy ? undefined : ({ data }) => void onScanned(data)}
                  style={{ height: 320, width: '100%' }}
                />
                <Button variant="ghost" onPress={() => setScanning(false)}>
                  {t('Stop the camera')}
                </Button>
              </View>
            ) : (
              <View className="gap-2">
                {permission?.granted ? (
                  <Button isDisabled={busy} variant="outline" onPress={() => setScanning(true)}>
                    {t('Scan it with the camera')}
                  </Button>
                ) : (
                  <Button isDisabled={busy} variant="outline" onPress={() => void requestPermission()}>
                    {t('Allow camera')}
                  </Button>
                )}
                <Button isDisabled={busy} variant="outline" onPress={() => void pickPhoto()}>
                  {t('Pick a screenshot')}
                </Button>
                {API_NETWORK === 'devnet' ? (
                  <Button isDisabled={busy} variant="ghost" onPress={() => void sample()}>
                    {t('Sample QR (test app)')}
                  </Button>
                ) : null}
              </View>
            )}
          </Card.Body>
        </Card>
      )}

      {!isTicket || held ? (
        <Card className="gap-3 p-4">
          <Card.Body className="gap-3">
            <Card.Title className="font-sans text-base font-bold">{t('3 · Your price')}</Card.Title>
            {/* Currency: the one chosen in the onboarding (feedback 7df3d396), changed in Settings. */}
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Currency: {cur}', { cur })}{' '}
              <Text
                className="text-brand underline"
                onPress={() => router.push('/profile/settings', { withAnchor: true })}
              >
                {t('Change it in Settings')}
              </Text>
            </Text>
            <Input
              accessibilityLabel={t('Price in {cur}', { cur })}
              keyboardType="decimal-pad"
              onChangeText={setPrice}
              placeholder={t('Price in {cur}', { cur })}
              value={price}
            />
            <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
              {usdcValue != null
                ? t('{fiat} ≈ {usdc}', { fiat: fiat(amount, cur), usdc: usdc(usdcValue) })
                : rates.isLoading
                  ? t('Loading the USDC rate...')
                  : t('Paid in USDC · live {cur} rate', { cur })}
            </Text>
            {usdcValue != null && (usdcValue < 1 || usdcValue > 10_000) ? (
              <Text className="font-sans text-xs text-red-600">{t('1–10,000 USDC')}</Text>
            ) : null}
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('Paid in {coin} · {cur} at live rate', {
                cur,
                coin: API_NETWORK === 'devnet' ? t('test USDC (devnet)') : t('USDC on Solana'),
              })}
            </Text>
            <DentroUiAttribution extra={t('USDC rate')} />
            <Input maxLength={280} onChangeText={setNote} placeholder={t('Note (optional)')} value={note} />
          </Card.Body>
        </Card>
      ) : null}

      {result ? <ToolsUiStatusAlert {...result} /> : null}
      {step ? (
        <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">{step}</Text>
      ) : null}
      {/* Feedback 132eca80: a greyed-out button says what is missing instead of just not reacting. */}
      <Button isDisabled={busy || (!!blocker && !noAppFlow && !retry)} onPress={() => void publish()}>
        {blocker
          ? t(blocker)
          : isTicket && !draft
            ? t('Get my Dentro address')
            : t('Sell for {price}', { price: fiat(amount, cur) })}
      </Button>
    </>
  )
}

export function MarketFeatureSell() {
  const t = useT()
  // ?event=<id> from an event page preselects it (feedback e03766c1).
  const { event } = useLocalSearchParams<{ event?: string }>()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in to sell')}>
        <SellForm initialEvent={typeof event === 'string' ? event : undefined} />
      </SessionUiGate>
    </ShellUiPage>
  )
}
