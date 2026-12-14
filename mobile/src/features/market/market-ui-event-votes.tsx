import Ionicons from '@expo/vector-icons/Ionicons'
import { useToast } from 'heroui-native/toast'
import { Pressable, Text, View } from 'react-native'

import type { EventVote, EventVotes } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import { useVoteEvent } from '@/features/market/market-data-access'
import { colors, radii } from '@/features/shell/theme'
import { useT } from '@/i18n/i18n'

/**
 * Like / dislike under an event card (dentro-seeker#35): one vote per profile per event, tap again to clear it.
 * Outside the card's Link so a tap never opens the event. Signed out: a toast says to sign in first.
 */
export function MarketUiEventVotes({
  eventId,
  name,
  votes,
  signedIn,
}: {
  eventId: string
  name: string
  votes: EventVotes
  signedIn: boolean
}) {
  const t = useT()
  const { toast } = useToast()
  const vote = useVoteEvent(signedIn)
  const c = votes.counts[eventId] ?? { up: 0, down: 0 }
  const mine = votes.mine[eventId]

  function tap(v: EventVote) {
    if (!signedIn) {
      toast.show({ id: 'event-vote', label: t('Sign in with your wallet first'), placement: 'bottom' })
      return
    }
    vote.mutate(
      { id: eventId, vote: mine === v ? null : v },
      {
        onError: (e) =>
          toast.show({
            description: errorText(e),
            id: 'event-vote',
            label: t("Couldn't save your vote"),
            placement: 'bottom',
            variant: 'danger',
          }),
      },
    )
  }

  const pill = (v: EventVote, n: number, icon: 'thumbs-up' | 'thumbs-down', label: string) => {
    const on = mine === v
    return (
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        className={on ? undefined : 'border-neutral-300 dark:border-neutral-700'}
        hitSlop={6}
        onPress={() => tap(v)}
        style={{
          alignItems: 'center',
          backgroundColor: on ? colors.acc : 'transparent',
          ...(on ? { borderColor: colors.acc } : null),
          borderRadius: radii.pill,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 6,
          minHeight: 40,
          minWidth: 64,
          paddingHorizontal: 14,
        }}
      >
        <Ionicons color={on ? colors.accInk : colors.accSoft} name={on ? icon : `${icon}-outline`} size={16} />
        <Text
          className={on ? undefined : 'text-neutral-900 dark:text-white'}
          style={{ ...(on ? { color: colors.accInk } : null), fontSize: 14, fontWeight: '600' }}
        >
          {String(n)}
        </Text>
      </Pressable>
    )
  }

  return (
    <View className="flex-row items-center gap-2" style={{ marginTop: -4 }}>
      {pill('up', c.up, 'thumbs-up', t('I want to go to {name} · {n} likes', { name, n: c.up }))}
      {pill('down', c.down, 'thumbs-down', t('Not for me · {n} dislikes', { n: c.down }))}
      <Text className="font-sans text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1} style={{ flex: 1 }}>
        {mine === 'up' ? t('You want to go') : mine === 'down' ? t('Not for you') : t('Want to go?')}
      </Text>
    </View>
  )
}
