import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { type ComponentProps, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAvatar, DentroUiCard, DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { EMAIL_RE, type Linked, useProfile } from '@/features/profile/profile-data-access'
import { ProfilePoints } from '@/features/profile/profile-points'
import { SessionUiGate } from '@/features/session/session-ui-gate'
import { useSession } from '@/features/session/use-session'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors, fonts } from '@/features/shell/theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsUiStatusAlert } from '@/features/tools/ui/tools-ui-status-alert'
import { useT } from '@/i18n/i18n'

type IconName = ComponentProps<typeof Ionicons>['name']
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`

/** Profile tab (issue #15): who you are, your points (#32), your wallet, linked email + Luma account, and Settings inside. */
export function ProfileFeature() {
  const t = useT()
  const { address, session } = useSession()
  const { profile } = useProfile()
  const name = profile?.display_name || session?.display_name || (address ? short(address) : t('Guest'))

  return (
    <ShellUiPage>
      <DentroUiCard glow style={{ gap: 12, padding: 18 }}>
        <View className="flex-row items-center gap-4">
          <DentroUiAvatar seller={{ id: profile?.id ?? address ?? 'guest', name }} size={60} />
          <View className="flex-1 gap-1">
            <Text
              className="text-neutral-900 dark:text-white"
              numberOfLines={1}
              style={{ fontFamily: fonts.display, fontSize: 24 }}
            >
              {name}
            </Text>
            {address ? (
              <Text selectable className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                {short(address)}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap items-center gap-2">
              {session ? (
                <DentroUiChip icon="shield-checkmark-outline" label={t('Signed in with wallet')} tone="ok" />
              ) : (
                <DentroUiChip icon="person-outline" label={t('Not signed in')} tone="neutral" />
              )}
            </View>
          </View>
        </View>
      </DentroUiCard>

      <SessionUiGate why={t('Your wallet is your Dentro account. Sign in to link your email and Luma account.')}>
        <ProfilePoints />
        <ProfileName />
        <ProfileLinkedAccounts />
      </SessionUiGate>

      <DentroUiCard style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <ProfileRow icon="wallet-outline" label={t('Wallet')} onPress={() => router.navigate('/(wallet)')} />
        <ProfileRow icon="ticket-outline" label={t('My tickets')} onPress={() => router.navigate('/tickets')} />
        <ProfileRow icon="chatbubbles-outline" label={t('Messages')} onPress={() => router.push('/profile/messages')} />
        <ProfileRow icon="settings-outline" label={t('Settings')} onPress={() => router.push('/profile/settings')} />
      </DentroUiCard>
    </ShellUiPage>
  )
}

export function ProfileRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { tintColor } = useTheme()
  return (
    <Pressable accessibilityRole="button" className="flex-row items-center gap-3 py-3" onPress={onPress}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(167,139,250,0.12)',
          borderRadius: 10,
          height: 34,
          justifyContent: 'center',
          width: 34,
        }}
      >
        <Ionicons color={tintColor} name={icon} size={18} />
      </View>
      <Text className="font-sans flex-1 text-base text-neutral-900 dark:text-white">{label}</Text>
      <Ionicons color={colors.mut} name="chevron-forward" size={16} />
    </Pressable>
  )
}

// 2-32 characters, none of < > " ' ` & (same rule as PATCH /api/me).
const NAME_RE = /^[^<>"'`&]{2,32}$/

/** Your public name on Dentro (sellers and buyers see it). New wallet accounts start as "user-xxxxx". */
function ProfileName() {
  const t = useT()
  const { profile, rename } = useProfile()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clean = text.replace(/\s+/g, ' ').trim()
  const valid = NAME_RE.test(clean) && clean !== profile?.display_name

  async function save() {
    if (!valid || busy) return
    setBusy(true)
    setError(null)
    try {
      await rename(clean)
      setEditing(false)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  if (!profile) return null
  return (
    <DentroUiCard style={{ gap: 10, padding: 16 }}>
      <View className="flex-row items-center gap-3">
        <Ionicons color={colors.accSoft} name="person-circle-outline" size={20} />
        <View className="flex-1">
          <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{t('Your name')}</Text>
          <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-200" numberOfLines={1}>
            {profile.display_name || t('No name yet')}
          </Text>
        </View>
        {editing ? null : (
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              setText(profile.display_name ?? '')
              setEditing(true)
            }}
          >
            {t('Change')}
          </Button>
        )}
      </View>
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
        {t('Buyers and sellers see this name next to your listings and orders.')}
      </Text>
      {editing ? (
        <View className="gap-2">
          <Input
            autoCapitalize="words"
            autoFocus
            maxLength={32}
            onChangeText={setText}
            onSubmitEditing={() => void save()}
            placeholder={t('Your name')}
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            value={text}
          />
          <View className="flex-row flex-wrap gap-2">
            <Button isDisabled={busy || !valid} size="sm" onPress={() => void save()}>
              {busy ? t('Saving…') : t('Save')}
            </Button>
            <Button isDisabled={busy} size="sm" variant="ghost" onPress={() => setEditing(false)}>
              {t('Cancel')}
            </Button>
          </View>
        </View>
      ) : null}
      {error ? <ToolsUiStatusAlert description={error} status="danger" title={t('Could not save')} /> : null}
    </DentroUiCard>
  )
}

function ProfileLinkedAccounts() {
  const t = useT()
  const { linked, link } = useProfile()
  if (!linked) return null
  return (
    <DentroUiCard style={{ gap: 14, padding: 16 }}>
      <Text className="font-sans text-lg font-bold text-neutral-900 dark:text-white">{t('Linked accounts')}</Text>
      <LinkedField
        field="email"
        hint={t('For receipts and to reach you about an order.')}
        icon="mail-outline"
        label={t('Email')}
        link={link}
        value={linked.email}
      />
      <LinkedField
        field="luma_email"
        hint={t('The email of your Luma account. Luma tickets you buy on Dentro are transferred there.')}
        icon="calendar-outline"
        label={t('Luma account')}
        link={link}
        suggestion={linked.email}
        value={linked.luma_email}
      />
      {!linked.synced && (linked.email || linked.luma_email) ? (
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">
          {t('Saved on this phone. It will sync to your Dentro account when the server supports it.')}
        </Text>
      ) : null}
    </DentroUiCard>
  )
}

function LinkedField({
  field,
  hint,
  icon,
  label,
  link,
  suggestion,
  value,
}: {
  field: keyof Linked
  hint: string
  icon: IconName
  label: string
  link: (patch: Partial<Linked>) => Promise<{ synced: boolean }>
  suggestion?: string | null
  value: string | null
}) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = EMAIL_RE.test(text.trim())

  async function save(v: string | null) {
    setBusy(true)
    setError(null)
    try {
      await link({ [field]: v })
      setEditing(false)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <Ionicons color={colors.accSoft} name={icon} size={20} />
        <View className="flex-1">
          <Text className="font-sans text-sm font-bold text-neutral-900 dark:text-white">{label}</Text>
          <Text
            className={
              value
                ? 'font-mono text-sm text-neutral-700 dark:text-neutral-200'
                : 'font-sans text-sm text-neutral-500 dark:text-neutral-400'
            }
            numberOfLines={1}
          >
            {value || t('Not linked')}
          </Text>
        </View>
        {editing ? null : (
          <Button
            size="sm"
            variant={value ? 'ghost' : 'outline'}
            onPress={() => {
              setText(value ?? '')
              setEditing(true)
            }}
          >
            {value ? t('Change') : t('Link')}
          </Button>
        )}
      </View>
      <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{hint}</Text>
      {editing ? (
        <View className="gap-2">
          <Input
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            autoFocus
            keyboardType="email-address"
            onChangeText={setText}
            // feedback 90082bc5: the keyboard's Send key saves too (it did nothing before)
            onSubmitEditing={() => {
              if (valid && !busy) void save(text.trim().toLowerCase())
            }}
            placeholder="you@example.com"
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            value={text}
          />
          {suggestion && !value && suggestion !== text ? (
            <Text className="font-sans text-xs text-brand underline" onPress={() => setText(suggestion)}>
              {t('Use {email}', { email: suggestion })}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button isDisabled={busy || !valid} size="sm" onPress={() => void save(text.trim().toLowerCase())}>
              {busy ? t('Saving…') : t('Save')}
            </Button>
            {value ? (
              <Button isDisabled={busy} size="sm" variant="ghost" onPress={() => void save(null)}>
                {t('Unlink')}
              </Button>
            ) : null}
            <Button isDisabled={busy} size="sm" variant="ghost" onPress={() => setEditing(false)}>
              {t('Cancel')}
            </Button>
          </View>
        </View>
      ) : null}
      {error ? <ToolsUiStatusAlert description={error} status="danger" title={t('Could not save')} /> : null}
    </View>
  )
}
