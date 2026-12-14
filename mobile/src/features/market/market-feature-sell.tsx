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

import { api } from '@/api/client'
import { API_NETWORK } from '@/api/config'
import { EVENT_IDS, EVENTS, eventDates } from '@/features/catalog/catalog'
import { fiat, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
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
type Handover = { id: string; email: string | null; url: string | null }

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

function SellForm({ initialEvent }: { initialEvent?: string }) {
  const t = useT()
  const qc = useQueryClient()
  const cur = useCurrency()
  const rates = useRates()
  const [permission, requestPermission] = useCameraPermissions()
  const { linked } = useProfile()
  const first = initialEvent && SELLABLE.includes(initialEvent) ? initialEvent : SELLABLE[0]
  const [eventId, setEventId] = useState(first)
  const [item, setItem] = useState<Item>(() => firstItem(first))
  const [lumaEmail, setLumaEmail] = useState<string | null>(null)
  const [handover, setHandover] = useState<Handover | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [scanning, setScanning] = useState(false)
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<Status>(null)
  const [clientId, setClientId] = useState(newClientId)
  const camera = useRef<CameraView>(null)
  const lock = useRef(false)

  const amount = Number(price.replace(',', '.'))
  const rate = rates.data?.usdc[cur.toLowerCase() as 'usd' | 'eur' | 'gbp' | 'aed']
  const usdcValue = rate && amount > 0 ? Math.round((amount / rate) * 100) / 100 : null
  const priceOk = usdcValue != null && usdcValue >= 1 && usdcValue <= 10_000
  const busy = !!step
  const isTicket = item.kind === 'transfer'
  const sideId = isTicket ? '' : item.id
  // How a ticket is handed over (flow "platform" = transfer it on Luma to Dentro's address). Public call, per event.
  const info = useQuery({
    queryKey: ['dentro', 'luma-info', eventId],
    queryFn: () => api.lumaInfo(eventId),
    enabled: isTicket,
    staleTime: 10 * 60_000,
  })
  const platform = info.data?.luma_only === true && info.data.flow === 'platform'
  const noAppFlow = info.data?.luma_only === true && info.data.flow !== 'platform'
  // The Luma email of Profile (Papito batch, one field) unless the seller typed another one here.
  const email = (lumaEmail ?? linked?.luma_email ?? '').trim()
  const emailOk = EMAIL_RE.test(email)
  const ticketReady = isTicket && !!info.data && !noAppFlow && (!platform || emailOk)
  const ready = isTicket ? ticketReady : !!qr
  const events = SELLABLE.map((id) => {
    const e = EVENTS[id]
    const n = Object.keys(e.sides).length
    const what = [!e.sideOnly && e.tiers.length ? t('Tickets') : null, n ? t('{n} side events', { n }) : null].filter(
      Boolean,
    )
    return { id, title: e.name, sub: `${e.city} · ${eventDates(e)} · ${what.join(' · ')}` }
  })
  const ev = EVENTS[eventId]
  const tiers = ev.sideOnly ? [] : ev.tiers
  const sides = sidesOf(eventId)

  function resetQr() {
    setQr(null)
    setResult(null)
    setClientId(newClientId())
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
      setResult({ status: 'danger', title: t('Could not use that picture'), description: errorText(e) })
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

  async function publishTicket() {
    if (!ticketReady || !priceOk) return
    setResult(null)
    setStep(t('Putting your ticket on sale...'))
    try {
      const r = await api.createListing({
        client_id: clientId,
        event_id: eventId,
        kind: 'transfer',
        tier: item.id,
        ...(platform ? { flow: 'platform' as const, platform: 'luma' as const, return_email: email } : {}),
        price: Math.round(amount * 100) / 100,
        currency: cur,
        note: note.trim() || undefined,
      })
      void qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
      setHandover({ id: r.listing.id, email: r.listing.custody_email ?? null, url: info.data?.luma?.url ?? null })
      setPrice('')
      setNote('')
      setClientId(newClientId())
    } catch (e) {
      setResult({ status: 'danger', title: t('Not listed'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function simulateTransfer(id: string) {
    setResult(null)
    setStep(t('Sending a sample Luma transfer...'))
    try {
      await api.custodySim(id)
      void qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
      setHandover(null)
      router.push({ pathname: '/market/listing/[id]', params: { id } })
    } catch (e) {
      setResult({ status: 'danger', title: t('No sample transfer'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  async function publish() {
    if (isTicket) return publishTicket()
    if (!qr || !priceOk) return
    setResult(null)
    setStep(t('Checking the QR and putting it on sale...'))
    try {
      const r = await api.createListing({
        client_id: clientId,
        event_id: eventId,
        kind: 'qr',
        side_id: sideId,
        price: Math.round(amount * 100) / 100,
        currency: cur,
        note: note.trim() || undefined,
        qr: qr.image,
        qr_text: qr.text,
      })
      void qc.invalidateQueries({ queryKey: ['dentro', 'listings'] })
      if (r.review || r.listing.status === 'review') {
        setResult({
          status: 'success',
          title: t('Sent for review'),
          description: t('It looks like a Luma QR, so the Dentro team checks it by hand before it goes on sale.'),
        })
      } else {
        router.push({ pathname: '/market/listing/[id]', params: { id: r.listing.id } })
        setResult({
          status: 'success',
          title: t('On sale'),
          description: t('Your QR passed the check and is now listed.'),
        })
      }
      setQr(null)
      setPrice('')
      setNote('')
      setClientId(newClientId())
    } catch (e) {
      setResult({ status: 'danger', title: t('Not listed'), description: errorText(e) })
    } finally {
      setStep(null)
    }
  }

  if (handover) {
    return (
      <>
        <Card className="gap-3 p-4">
          <Card.Body className="gap-3">
            <Card.Title className="font-sans text-base font-bold">{t('Last step · transfer it on Luma')}</Card.Title>
            <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
              {handover.email
                ? t(
                    'Open your ticket on Luma, tap Transfer and send it to this Dentro address. It goes on sale by itself when it arrives.',
                  )
                : t('Open your listing to see how to hand the ticket over to Dentro.')}
            </Text>
            {handover.email ? (
              <Text
                selectable
                accessibilityLabel={t('Dentro address for the transfer')}
                className="rounded-xl border border-neutral-300 px-3 py-2 font-mono text-sm text-neutral-900 dark:border-neutral-700 dark:text-white"
              >
                {handover.email}
              </Text>
            ) : null}
            <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
              {t('If you cancel the listing, Dentro sends the ticket back to {email}.', { email })}
            </Text>
            {handover.url ? (
              <Button isDisabled={busy} variant="outline" onPress={() => void Linking.openURL(handover.url!)}>
                {t('Open the event on Luma')}
              </Button>
            ) : null}
            {API_NETWORK === 'devnet' && handover.email ? (
              <Button isDisabled={busy} variant="ghost" onPress={() => void simulateTransfer(handover.id)}>
                {t('No ticket? Send a sample Luma transfer (test app)')}
              </Button>
            ) : null}
            <Button
              isDisabled={busy}
              onPress={() => router.push({ pathname: '/market/listing/[id]', params: { id: handover.id } })}
            >
              {t('See your listing')}
            </Button>
            <Button isDisabled={busy} variant="ghost" onPress={() => setHandover(null)}>
              {t('Sell another one')}
            </Button>
          </Card.Body>
        </Card>
        {result ? <ToolsUiStatusAlert {...result} /> : null}
        {step ? (
          <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">{step}</Text>
        ) : null}
      </>
    )
  }

  return (
    <>
      <Text className="font-sans text-base text-neutral-600 dark:text-neutral-300">
        {t(
          "Sell a ticket or a side event's Luma QR you can't use. Dentro checks it, the buyer pays into an escrow and you are paid after the event.",
        )}
      </Text>

      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <Card.Title className="font-sans text-base font-bold">{t('1 · Which event?')}</Card.Title>
          <Rows
            items={events}
            selected={eventId}
            onSelect={(id) => {
              setEventId(id)
              setItem(firstItem(id))
              resetQr()
            }}
          />
          {tiers.length ? (
            <>
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Event ticket')}</Text>
              <Rows
                items={tiers.map((x) => ({
                  id: `transfer:${x}`,
                  title: x,
                  sub: t('Ticket · {event}', { event: ev.name }),
                }))}
                selected={itemKey(item)}
                onSelect={(k) => {
                  setItem({ kind: 'transfer', id: k.slice('transfer:'.length) })
                  resetQr()
                }}
              />
            </>
          ) : null}
          {sides.length ? (
            <>
              <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Side event')}</Text>
              <Rows
                items={sides.map((x) => ({ id: `qr:${x.id}`, title: x.title, sub: dayLabel(x.day) }))}
                selected={itemKey(item)}
                onSelect={(k) => {
                  setItem({ kind: 'qr', id: k.slice('qr:'.length) })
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
            {info.isLoading ? (
              <Text className="font-sans text-sm text-neutral-500">{t('Loading...')}</Text>
            ) : info.isError ? (
              <Text className="font-sans text-sm text-red-600">{errorText(info.error)}</Text>
            ) : noAppFlow ? (
              <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                {t('Tickets for this event are handed over as a file. Sell this one on the Dentro web app for now.')}
              </Text>
            ) : platform ? (
              <>
                <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                  {t(
                    "Your ticket is on Luma. After you publish, you transfer it on Luma to a Dentro address we show you. Dentro keeps it until it's sold.",
                  )}
                </Text>
                <Input
                  accessibilityLabel={t('Email of your Luma account')}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  onChangeText={setLumaEmail}
                  placeholder={t('Email of your Luma account')}
                  value={lumaEmail ?? linked?.luma_email ?? ''}
                />
                {email && !emailOk ? (
                  <Text className="font-sans text-xs text-red-600">{t("That email doesn't look right")}</Text>
                ) : (
                  <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                    {t('If you cancel, the ticket comes back to this email.')}
                  </Text>
                )}
              </>
            ) : (
              <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
                {t('After you publish, Dentro shows you where to send the ticket.')}
              </Text>
            )}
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
                  {qr.source === 'sample' ? t('Sample QR (test app)') : t('QR ready · checked when you publish')}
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
                    {t('Allow the camera to scan it')}
                  </Button>
                )}
                <Button isDisabled={busy} variant="outline" onPress={() => void pickPhoto()}>
                  {t('Pick a screenshot')}
                </Button>
                {API_NETWORK === 'devnet' ? (
                  <Button isDisabled={busy} variant="ghost" onPress={() => void sample()}>
                    {t('No ticket? Use a sample QR (test app)')}
                  </Button>
                ) : null}
              </View>
            )}
          </Card.Body>
        </Card>
      )}

      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <Card.Title className="font-sans text-base font-bold">{t('3 · Your price')}</Card.Title>
          {/* Currency: the one chosen in the onboarding (feedback 7df3d396), changed in Settings. */}
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t('Your currency is {cur}.', { cur })}{' '}
            <Text className="text-brand underline" onPress={() => router.push('/profile/settings')}>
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
              ? t("{fiat} ≈ {usdc} at today's rate", { fiat: fiat(amount, cur), usdc: usdc(usdcValue) })
              : rates.isLoading
                ? t('Loading the USDC rate...')
                : t('Buyers pay in USDC, converted from {cur} with the live rate', { cur })}
          </Text>
          {usdcValue != null && !priceOk ? (
            <Text className="font-sans text-xs text-red-600">{t('Price must be between 1 and 10,000 USDC.')}</Text>
          ) : null}
          <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
            {t(
              'Buyers see your {cur} price; the USDC amount is recalculated with the live rate when they pay. You are paid in {coin} to your wallet.',
              { cur, coin: API_NETWORK === 'devnet' ? t('test USDC (Solana devnet)') : t('USDC on Solana') },
            )}
          </Text>
          <DentroUiAttribution extra={t('USDC rate')} />
          <Input maxLength={280} onChangeText={setNote} placeholder={t('Note for buyers (optional)')} value={note} />
        </Card.Body>
      </Card>

      {result ? <ToolsUiStatusAlert {...result} /> : null}
      {step ? (
        <Text className="font-sans text-sm font-semibold text-neutral-800 dark:text-neutral-200">{step}</Text>
      ) : null}
      <Button isDisabled={busy || !ready || !priceOk} onPress={() => void publish()}>
        {usdcValue != null ? t('Put it on sale for {price}', { price: fiat(amount, cur) }) : t('Put it on sale')}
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
      <SessionUiGate why={t('Sign in with your wallet to sell: it is your Dentro account and where you get paid.')}>
        <SellForm initialEvent={typeof event === 'string' ? event : undefined} />
      </SessionUiGate>
    </ShellUiPage>
  )
}
