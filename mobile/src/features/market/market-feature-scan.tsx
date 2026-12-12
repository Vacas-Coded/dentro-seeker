import { CameraView, useCameraPermissions } from 'expo-camera'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { api } from '@/api/client'
import { EVENT_IDS, EVENTS } from '@/features/catalog/catalog'
import { errorText } from '@/features/dentro/dentro-errors'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { tk, useT } from '@/i18n/i18n'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'

const WITH_SIDES = EVENT_IDS.filter((id) => Object.keys(EVENTS[id].sides).length > 0)

type Result = { status: 'success' | 'danger'; title: string; description: string } | null

const VERDICT: Record<string, string> = {
  match: tk('This is a valid Luma check-in QR for that side event.'),
  review: tk('It looks like a Luma QR, but Dentro would review it by hand before it goes on sale.'),
}

// Camera check of a side-event QR with the same reviewer the web uses (POST /api/listings?check=1, nothing is saved).
function Scanner() {
  const t = useT()
  const [permission, requestPermission] = useCameraPermissions()
  const [eventId, setEventId] = useState(WITH_SIDES[0])
  const [sideId, setSideId] = useState(Object.keys(EVENTS[WITH_SIDES[0]].sides)[0])
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result>(null)
  const camera = useRef<CameraView>(null)
  const lock = useRef(false)

  async function onScanned(text: string) {
    if (lock.current || !camera.current) return
    lock.current = true
    setBusy(true)
    try {
      // The reviewer decodes the image itself: send a resized photo of the QR plus the text the phone read.
      const photo = await camera.current.takePictureAsync({ quality: 0.8, shutterSound: false })
      const ctx = ImageManipulator.manipulate(photo.uri).resize({ width: 1000 })
      const img = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG })
      const r = await api.checkQr({
        event_id: eventId,
        side_id: sideId,
        qr: `data:image/jpeg;base64,${img.base64}`,
        qr_text: text,
      })
      setResult({
        status: r.verdict === 'match' ? 'success' : 'danger',
        title: r.verdict === 'match' ? t('QR looks good') : t('Needs a manual review'),
        description: VERDICT[r.verdict] ? t(VERDICT[r.verdict]) : (r.reason ?? r.verdict),
      })
    } catch (e) {
      setResult({ status: 'danger', title: t('QR not accepted'), description: errorText(e) })
    } finally {
      setBusy(false)
      setScanning(false)
      lock.current = false
    }
  }

  const sides = EVENTS[eventId].sides

  return (
    <>
      <Text className="font-sans text-base text-neutral-600 dark:text-neutral-300">
        {t('Scan a Luma side-event ticket QR to check it before you sell it or buy it in person. Nothing is saved.')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {WITH_SIDES.map((id) => (
          <Pressable
            key={id}
            onPress={() => {
              setEventId(id)
              setSideId(Object.keys(EVENTS[id].sides)[0])
            }}
            className={
              id === eventId
                ? 'min-h-9 justify-center rounded-full border border-[#5b4ca0] bg-brand/15 px-3.5 py-1.5'
                : 'min-h-9 justify-center rounded-full border border-neutral-300 px-3.5 py-1.5 dark:border-neutral-700'
            }
          >
            <Text
              className={
                id === eventId
                  ? 'font-sans text-xs font-semibold text-[#5b3fd0] dark:text-[#ede9fe]'
                  : 'font-sans text-xs text-neutral-700 dark:text-neutral-300'
              }
            >
              {EVENTS[id].name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {Object.entries(sides).map(([sid, name]) => (
          <Pressable
            key={sid}
            onPress={() => setSideId(sid)}
            className={
              sid === sideId
                ? 'min-h-9 justify-center rounded-full border border-[#5b4ca0] bg-brand/15 px-3.5 py-1.5'
                : 'min-h-9 justify-center rounded-full border border-neutral-300 px-3.5 py-1.5 dark:border-neutral-700'
            }
          >
            <Text
              className={
                sid === sideId
                  ? 'font-sans text-xs font-semibold text-[#5b3fd0] dark:text-[#ede9fe]'
                  : 'font-sans text-xs text-neutral-700 dark:text-neutral-300'
              }
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      {result ? <ToolsUiStatusAlert {...result} /> : null}
      {scanning ? (
        <Card className="overflow-hidden p-0">
          <CameraView
            ref={camera}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            facing="back"
            onBarcodeScanned={busy ? undefined : ({ data }) => void onScanned(data)}
            style={{ height: 360, width: '100%' }}
          />
          <Text className="font-sans p-3 text-center text-sm text-neutral-600 dark:text-neutral-300">
            {busy ? t('Checking the QR...') : t('Point the camera at the QR')}
          </Text>
        </Card>
      ) : null}
      {!permission?.granted ? (
        <Button onPress={() => void requestPermission()}>{t('Allow the camera')}</Button>
      ) : (
        <Button
          isDisabled={busy}
          variant={scanning ? 'ghost' : 'primary'}
          onPress={() => {
            setResult(null)
            setScanning((s) => !s)
          }}
        >
          {scanning ? t('Stop') : t('Scan a QR')}
        </Button>
      )}
    </>
  )
}

export function MarketFeatureScan() {
  const t = useT()
  return (
    <ShellUiPage>
      <SessionUiGate why={t('Sign in with your wallet to check a QR (the check is limited per account).')}>
        <Scanner />
      </SessionUiGate>
    </ShellUiPage>
  )
}
