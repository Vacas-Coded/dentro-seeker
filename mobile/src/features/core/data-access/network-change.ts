import * as Notifications from 'expo-notifications'
import { createMMKV } from 'react-native-mmkv'

import { API_NETWORK } from '@/api/config'
import { networkChanged } from '@/api/network'
import { clearSession, loadSession } from '@/features/session/session-store'

const prefs = createMMKV({ id: 'dentro-prefs' })
const KEY = 'network'

/**
 * Loads the saved session. When the phone was updated from a build of the other network (test app → real money), it
 * first forgets the session, the saved tickets and their reminders: a test ticket must never look like a real one, and
 * the old session belongs to another server. The network is saved last, so an app closed half-way starts over.
 */
export async function startSession() {
  if (networkChanged(prefs.getString(KEY), API_NETWORK)) {
    await clearSession().catch(() => undefined)
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined)
  }
  prefs.set(KEY, API_NETWORK)
  await loadSession()
}
