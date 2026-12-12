import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { Linking, Text } from 'react-native'

import { api } from '@/api/client'
import { usdc } from '@/features/catalog/money'
import { errorText } from '@/features/dentro/dentro-errors'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { DentroUiPrice } from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'

// Devnet test USDC: balance of the signed-in wallet + "Get 100 test USDC" (server mints it, nothing to sign).
export function DentroFeatureFaucet() {
  const t = useT()
  const qc = useQueryClient()
  const w = useQuery({ queryKey: ['dentro', 'wallet'], queryFn: api.wallet, staleTime: 10_000 })
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{
    status: 'success' | 'danger'
    title: string
    description: string
    url?: string
  } | null>(null)

  async function handlePress() {
    setBusy(true)
    setResult(null)
    try {
      const r = await api.faucet()
      setResult({
        status: 'success',
        title: t('+100 test USDC'),
        description: r.confirming ? t('Confirming on devnet…') : t('New balance: {amount}', { amount: usdc(r.usdc) }),
        url: r.url,
      })
      void qc.invalidateQueries({ queryKey: ['dentro', 'wallet'] })
    } catch (e) {
      setResult({ status: 'danger', title: t('Could not get test USDC'), description: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="w-full gap-3 p-4">
      <Card.Body className="gap-3">
        <Card.Title className="font-sans text-lg font-bold">{t('Test USDC')}</Card.Title>
        <DentroUiPrice size={28}>{w.isLoading ? '...' : w.isError ? '—' : usdc(w.data?.usdc ?? 0)}</DentroUiPrice>
        <Card.Description>
          {t('Free test money on Solana devnet to try buying. Nothing real. Up to 3 times a day.')}
        </Card.Description>
        {result ? (
          <ToolsUiStatusAlert description={result.description} status={result.status} title={result.title} />
        ) : null}
        {result?.url ? (
          <Text
            className="font-sans text-xs text-neutral-500 underline dark:text-neutral-400"
            onPress={() => void Linking.openURL(result.url as string)}
          >
            {t('View on Solana Explorer')}
          </Text>
        ) : null}
        <Button isDisabled={busy} variant="outline" onPress={() => void handlePress()}>
          {busy ? t('Getting test USDC...') : t('Get 100 test USDC')}
        </Button>
      </Card.Body>
    </Card>
  )
}
