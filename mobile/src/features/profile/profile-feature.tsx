import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Input } from 'heroui-native/input'
import { type ComponentProps, useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import type { PendingLink } from '@/api/types'
import { errorText } from '@/features/dentro/dentro-errors'
import { DentroUiAvatar, DentroUiCard, DentroUiChip } from '@/features/dentro/dentro-ui-kit'
import { EMAIL_RE, type Linked, useProfile } from '@/features/profile/profile-data-access'
import { cleanCode, CODE_LENGTH, resendAt } from '@/features/profile/profile-link'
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

/** Profile tab (issue #15): who you are, your points (#32), your wallet (Profile › Wallet), linked email + Luma account, and Settings inside. */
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

      <SessionUiGate why={t('Wallet = account · sign in')}>
        <ProfilePoints />
        <ProfileName />
        <ProfileLinkedAccounts />
      </SessionUiGate>

      <DentroUiCard style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        <ProfileRow icon="wallet-outline" label={t('Wallet')} onPress={() => router.push('/profile/wallet')} />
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
  const { profile, rename, nameChangesLeft } = useProfile()
  const locked = nameChangesLeft === 0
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
        {editing || locked ? null : (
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
        {locked
          ? t('Name is final')
          : editing && nameChangesLeft === 1
            ? t('You can change it once')
            : t('Public name')}
      </Text>
      {editing && !locked ? (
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
  const { linked, link, confirmLink, cancelLink, pendingLink } = useProfile()
  if (!linked) return null
  return (
    <DentroUiCard style={{ gap: 14, padding: 16 }}>
      <Text className="font-sans text-lg font-bold text-neutral-900 dark:text-white">{t('Linked accounts')}</Text>
      {/* Feedback e47c7681: one field for now. It must be the email of your Luma account, so nobody links someone
          else's email; it is saved as both the contact email and the Luma account. Direct Luma sign-in comes later. */}
      <LinkedField
        hint={t('Luma email · tickets & receipts')}
        icon="calendar-outline"
        label={t('Luma email')}
        link={link}
        suggestion={linked.unproven}
        value={linked.luma_email ?? linked.email}
      />
      {pendingLink ? (
        <LinkCode
          key={pendingLink.expires_at}
          confirm={confirmLink}
          pending={pendingLink}
          resend={() => link({ email: pendingLink.address, luma_email: pendingLink.address })}
          onCancel={cancelLink}
        />
      ) : null}
      {!linked.synced && (linked.email || linked.luma_email) ? (
        <Text className="font-sans text-xs text-neutral-500 dark:text-neutral-400">{t('Saved on this phone')}</Text>
      ) : null}
    </DentroUiCard>
  )
}

/** The 6-digit code sent to the address: it is linked only after typing it (sides-app#585). */
function LinkCode({
  confirm,
  onCancel,
  pending,
  resend,
}: {
  confirm: (code: string) => Promise<void>
  onCancel: () => void
  pending: PendingLink
  resend: () => Promise<void>
}) {
  const t = useT()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [until] = useState(() => resendAt(pending, now))
  const wait = Math.max(0, Math.ceil((until - now) / 1000))
  const ready = code.length === CODE_LENGTH && !busy

  useEffect(() => {
    if (!wait) return
    const id = setTimeout(() => setNow(Date.now()), 1000)
    return () => clearTimeout(id)
  }, [now, wait])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="gap-2">
      <Text className="font-sans text-sm text-neutral-700 dark:text-neutral-200">
        {t('Code sent to {email}', { email: pending.address })}
      </Text>
      <Input
        accessibilityLabel={t('6-digit code')}
        autoComplete="one-time-code"
        keyboardType="number-pad"
        onChangeText={(v) => setCode(cleanCode(v))}
        onSubmitEditing={() => {
          if (ready) void run(() => confirm(code))
        }}
        placeholder={t('6-digit code')}
        value={code}
      />
      <View className="flex-row flex-wrap gap-2">
        <Button isDisabled={!ready} size="sm" onPress={() => void run(() => confirm(code))}>
          {t('Confirm')}
        </Button>
        <Button isDisabled={busy || wait > 0} size="sm" variant="ghost" onPress={() => void run(resend)}>
          {wait > 0 ? t('Send again · {s} s', { s: wait }) : t('Send again')}
        </Button>
        <Button isDisabled={busy} size="sm" variant="ghost" onPress={onCancel}>
          {t('Cancel')}
        </Button>
      </View>
      {error ? <ToolsUiStatusAlert description={error} status="danger" title={t('Could not save')} /> : null}
    </View>
  )
}

function LinkedField({
  hint,
  icon,
  label,
  link,
  suggestion,
  value,
}: {
  hint: string
  icon: IconName
  label: string
  link: (patch: Partial<Linked>) => Promise<void>
  /** Typed before the code existed: fills the box, still to be confirmed. */
  suggestion: string | null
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
      await link({ email: v, luma_email: v })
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
              setText(value ?? suggestion ?? '')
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
