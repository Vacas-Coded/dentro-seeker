import { useMutation } from '@tanstack/react-query'
import { useToast } from 'heroui-native/toast'
import { Alert } from 'react-native'

import { api, type ReportTarget } from '@/api/client'
import { errorText } from '@/features/dentro/dentro-errors'
import type { BlockedPerson } from '@/features/market/chat-blocks'
import { blockPerson, unblockPerson } from '@/features/market/chat-blocks-store'
import { useSession } from '@/features/session/use-session'
import { useT } from '@/i18n/i18n'

/**
 * Report and block, the same in the event chat, the 1:1 chats and a listing. Reports go to Dentro (sides-app /api/social
 * report, reviewed in Admin); a block only hides that person on this phone. Android shows 3 buttons per dialog at most.
 */
export function useModeration(toastId: string) {
  const t = useT()
  const { toast } = useToast()
  const signedIn = !!useSession().session
  const send = useMutation({
    mutationFn: (r: { type: ReportTarget; id: string; reason: string }) => api.report(r.type, r.id, r.reason),
  })

  function report(type: ReportTarget, id: string, title: string, onDone?: () => void) {
    // Blocking needs no account; a report does.
    if (!signedIn) {
      toast.show({ id: toastId, label: t('Sign in first'), placement: 'bottom' })
      return
    }
    const go = (reason: string) =>
      send.mutate(
        { type, id, reason },
        {
          onSuccess: () => {
            onDone?.()
            toast.show({ id: toastId, label: t('Reported'), placement: 'bottom' })
          },
          onError: (e) =>
            toast.show({
              description: errorText(e),
              id: toastId,
              label: t('Not reported'),
              placement: 'bottom',
              variant: 'danger',
            }),
        },
      )
    Alert.alert(title, type === 'message' ? t('Hidden · under review') : t('Dentro will review it'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Spam or scam'), onPress: () => go('Spam or scam') },
      { text: t('Abusive'), onPress: () => go('Abusive'), style: 'destructive' },
    ])
  }

  function block(person: BlockedPerson) {
    const name = person.name || t('Dentro user')
    Alert.alert(t('Block {name}?', { name }), t("You won't see their messages on this phone"), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Block'),
        style: 'destructive',
        onPress: () => {
          blockPerson({ id: person.id, name })
          toast.show({ id: toastId, label: t('Blocked'), placement: 'bottom' })
        },
      },
    ])
  }

  return {
    report,
    block,
    unblock: unblockPerson,
    /** Long-press on a message: block the person or report the message. */
    messageMenu(person: BlockedPerson, messageId: number, onReported: () => void) {
      Alert.alert(person.name || t('Dentro user'), undefined, [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Block'), onPress: () => block(person) },
        {
          text: t('Report'),
          onPress: () => report('message', String(messageId), t('Report this message?'), onReported),
        },
      ])
    },
  }
}
