import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useState } from 'react'
import { Text } from 'react-native'

import type { Listing } from '@/api/types'
import { removeAlert, setAlert, useAlert } from '@/features/alerts/alerts-store'
import { errorText } from '@/features/dentro/dentro-errors'

export function AlertsFeatureCard({ eventId, listings }: { eventId: string; listings: Listing[] }) {
  const alert = useAlert(eventId)
  const [max, setMax] = useState('')
  const [error, setError] = useState<string | null>(null)
  const value = Number(max.replace(',', '.'))

  async function save() {
    setError(null)
    try {
      await setAlert(eventId, value, listings)
      setMax('')
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <Card className="gap-2 p-4">
      <Card.Body className="gap-2">
        <Card.Title className="font-sans text-base font-bold">Price alert</Card.Title>
        {alert ? (
          <>
            <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-300">
              We&apos;ll notify you when something for this event is on sale at or under {alert.maxUsdc} USDC (checked
              while Dentro is open).
            </Text>
            <Button variant="ghost" onPress={() => removeAlert(eventId)}>
              Remove alert
            </Button>
          </>
        ) : (
          <>
            <Input keyboardType="decimal-pad" onChangeText={setMax} placeholder="Max price in USDC" value={max} />
            {error ? <Text className="font-sans text-sm text-red-600">{error}</Text> : null}
            <Button isDisabled={!(value >= 1)} variant="outline" onPress={() => void save()}>
              Notify me
            </Button>
          </>
        )}
      </Card.Body>
    </Card>
  )
}
