import { core } from '@/i18n/es/core'
import { onboarding } from '@/i18n/es/onboarding'
import { profile } from '@/i18n/es/profile'
import { feedback } from '@/i18n/es/feedback'
import { market } from '@/i18n/es/market'
import { tickets } from '@/i18n/es/tickets'
import { wallet } from '@/i18n/es/wallet'
import { pay } from '@/i18n/es/pay'
import { dentro } from '@/i18n/es/dentro'
import { session } from '@/i18n/es/session'
import { tools } from '@/i18n/es/tools'
import { alerts } from '@/i18n/es/alerts'
import { shell } from '@/i18n/es/shell'

export const ES: Record<string, string> = {
  ...core,
  ...onboarding,
  ...profile,
  ...feedback,
  ...market,
  ...tickets,
  ...wallet,
  ...pay,
  ...dentro,
  ...session,
  ...tools,
  ...alerts,
  ...shell,
}
