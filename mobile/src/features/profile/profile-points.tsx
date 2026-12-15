import Ionicons from '@expo/vector-icons/Ionicons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { api, type PointsSummary } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiCard } from '@/features/dentro/dentro-ui-kit'
import { useSignedClaim } from '@/features/profile/use-signed-claim'
import { useSession } from '@/features/session/use-session'
import { colors, fonts } from '@/features/shell/theme'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { locale, type T, useT } from '@/i18n/i18n'

/** Points of the signed-in wallet (#32). Older servers without points answer a plain /me: the card hides. */
export function usePoints() {
  const { session, address } = useSession()
  const qc = useQueryClient()
  const signedClaim = useSignedClaim()
  const key = ['dentro', 'points', address]
  const query = useQuery({
    enabled: !!session && !!address,
    queryKey: key,
    queryFn: () => api.points(),
    staleTime: 30_000,
    retry: 1,
  })
  const claim = useMutation({
    mutationFn: signedClaim,
    onSuccess: (res) => {
      qc.setQueryData<PointsSummary>(key, (old) => (old ? { ...old, points: res.balance, claimed_today: true } : old))
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  })
  const data = query.data && typeof query.data.points === 'number' ? query.data : null
  return { ...query, data, claim }
}

function reasonText(t: T, reason: string) {
  if (reason === 'purchase') return t('Purchase')
  if (reason === 'sale') return t('Sale')
  if (reason === 'daily') return t('Daily claim')
  if (reason === 'attend') return t('Went to an event')
  if (reason === 'organize') return t('Organized an event')
  return t('Other')
}

function reasonIcon(
  reason: string,
):
  | 'bag-handle-outline'
  | 'pricetag-outline'
  | 'sunny-outline'
  | 'ticket-outline'
  | 'megaphone-outline'
  | 'star-outline' {
  if (reason === 'purchase') return 'bag-handle-outline'
  if (reason === 'sale') return 'pricetag-outline'
  if (reason === 'daily') return 'sunny-outline'
  if (reason === 'attend') return 'ticket-outline'
  if (reason === 'organize') return 'megaphone-outline'
  return 'star-outline'
}

type Older = { head?: number; rows: PointsSummary['history']; cursor: string | null; more: boolean }

/** Local time of the next 00:00 UTC, when the daily claim opens again. */
function nextClaimAt() {
  const d = new Date()
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1))
  return next.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
}

/** Profile › Points (#32): balance, the daily claim button and the latest entries. Feedback 3461a566: no explainer text,
 * only when the daily claim comes back and the history. */
export function ProfilePoints() {
  const t = useT()
  const { data, claim } = usePoints()
  // Older pages, asked for with "See more" (20 at a time, sides-app api/_points.js). The first page is the query above;
  // `head` is its newest entry when they were loaded: a new entry (e.g. a claim) drops them so no row goes missing.
  const [loaded, setLoaded] = useState<Older | null>(null)
  const head = data?.history[0]?.id
  const older = loaded && loaded.head === head ? loaded : null
  const page = useMutation({
    mutationFn: (before: string) => api.points(before),
    onSuccess: (res) =>
      setLoaded({
        head,
        rows: [...(older?.rows ?? []), ...(res.history ?? [])],
        cursor: res.next_cursor ?? null,
        more: !!res.has_more && !!res.next_cursor,
      }),
  })
  if (!data) return null
  const rows = [...data.history, ...(older?.rows ?? [])]
  const cursor = older ? older.cursor : (data.next_cursor ?? null)
  const hasMore = older ? older.more : !!data.has_more && !!cursor
  const fmt = (n: number) => n.toLocaleString(locale())

  return (
    <DentroUiCard style={{ gap: 12, padding: 16 }}>
      <View className="flex-row items-center gap-3">
        <Ionicons color={colors.accSoft} name="star-outline" size={20} />
        <Text className="font-sans flex-1 text-lg font-bold text-neutral-900 dark:text-white">{t('Points')}</Text>
        <Text
          accessibilityLabel={t('{n} points', { n: fmt(data.points) })}
          className="text-neutral-900 dark:text-white"
          style={{ fontFamily: fonts.display, fontSize: 26 }}
        >
          {fmt(data.points)}
        </Text>
      </View>

      {data.claimed_today ? (
        <View className="gap-1">
          <Button isDisabled size="sm" variant="outline">
            {t('Claimed today')}
          </Button>
          <Text className="font-sans text-center text-xs text-neutral-500 dark:text-neutral-400">
            {t('+{n} after {time}', { n: data.daily_points, time: nextClaimAt() })}
          </Text>
        </View>
      ) : (
        <Button isDisabled={claim.isPending} size="sm" onPress={() => claim.mutate()}>
          {claim.isPending ? t('Claiming…') : t('Claim +{n}', { n: data.daily_points })}
        </Button>
      )}
      {claim.error ? (
        <ToolsUiStatusAlert description={errorText(claim.error)} status="danger" title={t("Couldn't claim")} />
      ) : null}

      {rows.length ? (
        <View className="gap-2">
          <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('History')}</Text>
          {rows.map((r, i) => (
            <View key={r.id ?? `${r.created_at}-${r.reason}-${i}`} className="flex-row items-center gap-3">
              <Ionicons color={colors.mut} name={reasonIcon(r.reason)} size={16} />
              <View className="flex-1">
                <Text className="font-sans text-sm text-neutral-900 dark:text-white">{reasonText(t, r.reason)}</Text>
                <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
                  {new Date(r.created_at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}
                </Text>
              </View>
              <Text className="font-mono text-sm text-neutral-900 dark:text-white">+{fmt(r.points)}</Text>
            </View>
          ))}
          {hasMore && cursor ? (
            <Button isDisabled={page.isPending} size="sm" variant="ghost" onPress={() => page.mutate(cursor)}>
              {page.isPending ? t('Loading...') : t('See more')}
            </Button>
          ) : null}
          {page.error ? (
            <Text className="font-sans text-xs text-red-700 dark:text-red-300">{errorText(page.error)}</Text>
          ) : null}
        </View>
      ) : (
        <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400">{t('No points')}</Text>
      )}
    </DentroUiCard>
  )
}
