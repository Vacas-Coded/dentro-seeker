import { useQueryClient } from '@tanstack/react-query'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useRef, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import { API_NETWORK } from '@/api/config'
import { EVENT_IDS, EVENTS } from '@/features/catalog/catalog'
import { fiat, usdc, useCurrency, useRates } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAttribution } from '@/features/dentro/dentro-ui-attribution'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useT } from '@/i18n/i18n'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'

// Events that have side events whose Luma QR can be sold (same as the web Sell form for kind "qr").
const WITH_SIDES = EVENT_IDS.filter(
  (id) => Object.keys(EVENTS[id].sides).length > 0 && Date.parse(EVENTS[id].end) > Date.now(),
)

type Qr = { image: string; text?: string; source: 'camera' | 'photo' | 'sample' }
type Status = { status: 'success' | 'danger'; title: string; description: string } | null

const newClientId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

/** Resized JPEG data URL (the API takes ≤ 1.2 MB and decodes the QR itself). */
async function toDataUrl(uri: string) {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: 1000 })
  const img = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG })
  return `data:image/jpeg;base64,${img.base64}`
}

function Chips({
  items,
  selected,
  onSelect,
}: {
  items: [string, string][]
  selected: string
  onSelect: (id: string) => void
}) {
  return (
    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
      {items.map(([id, label]) => (
        <Pressable
          key={id}
          accessibilityRole="radio"
          accessibilityState={{ selected: id === selected }}
          onPress={() => onSelect(id)}
          className={
            id === selected
              ? 'min-h-9 justify-center rounded-full border border-[#5b4ca0] bg-brand/15 px-3.5 py-1.5'
              : 'min-h-9 justify-center rounded-full border border-neutral-300 px-3.5 py-1.5 dark:border-neutral-700'
          }
        >
          <Text
            className={
              id === selected
                ? 'font-sans text-xs font-semibold text-[#5b3fd0] dark:text-[#ede9fe]'
                : 'font-sans text-xs text-neutral-700 dark:text-neutral-300'
            }
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

function SellForm() {
  const t = useT()
  const qc = useQueryClient()
  const cur = useCurrency()
  const rates = useRates()
  const [permission, requestPermission] = useCameraPermissions()
  const [eventId, setEventId] = useState(WITH_SIDES[0])
  const [sideId, setSideId] = useState(Object.keys(EVENTS[WITH_SIDES[0]].sides)[0])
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

  async function publish() {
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

  const sides = EVENTS[eventId].sides

  return (
    <>
      <Text className="font-sans text-base text-neutral-600 dark:text-neutral-300">
        {t(
          "Sell the Luma check-in QR of a side event you can't go to. Dentro checks the QR, the buyer pays into an escrow and you are paid after the event.",
        )}
      </Text>

      <Card className="gap-3 p-4">
        <Card.Body className="gap-3">
          <Card.Title className="font-sans text-base font-bold">{t('1 · Which side event?')}</Card.Title>
          <Chips
            items={WITH_SIDES.map((id) => [id, EVENTS[id].name])}
            selected={eventId}
            onSelect={(id) => {
              setEventId(id)
              setSideId(Object.keys(EVENTS[id].sides)[0])
              resetQr()
            }}
          />
          <Chips
            items={Object.entries(sides)}
            selected={sideId}
            onSelect={(id) => {
              setSideId(id)
              resetQr()
            }}
          />
        </Card.Body>
      </Card>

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
      <Button isDisabled={busy || !qr || !priceOk} onPress={() => void publish()}>
        {usdcValue != null ? t('Put it on sale for {price}', { price: fiat(amount, cur) }) : t('Put it on sale')}
      </Button>
    </>
  )
}

export function MarketFeatureSell() {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in with your wallet to sell: it is your Dentro account and where you get paid.')}>
        <SellForm />
      </SessionUiGate>
    </ShellUiPage>
  )
}
