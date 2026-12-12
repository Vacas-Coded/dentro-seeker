import Ionicons from '@expo/vector-icons/Ionicons'
import { type ComponentProps, type ReactNode, useState } from 'react'
import { Image, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { SvgXml } from 'react-native-svg'

import type { PublicSeller } from '@/api/types'
import { AVATAR_BY_SELLER, AVATAR_SVG } from '@/features/dentro/dentro-avatars-data'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ART, colors, EVENT_ACCENT, EVENT_ART, fonts, gradients, radii, shadows } from '@/features/shell/theme'
import { tk, useT } from '@/i18n/i18n'

type IconName = ComponentProps<typeof Ionicons>['name']

/** Small pill label (web .tag / .chip / .smpt). */
export type ChipTone = 'brand' | 'ok' | 'warn' | 'neg' | 'sample' | 'neutral'
const CHIP: Record<ChipTone, { bg: string; fg: string; bd: string }> = {
  brand: { bg: 'rgba(167,139,250,0.14)', fg: '#ede9fe', bd: '#5b4ca0' },
  ok: { bg: 'rgba(94,234,212,0.12)', fg: colors.ok, bd: 'rgba(94,234,212,0.3)' },
  warn: { bg: 'rgba(251,191,36,0.12)', fg: colors.warnSoft, bd: 'rgba(251,191,36,0.3)' },
  neg: { bg: 'rgba(248,113,113,0.12)', fg: colors.neg, bd: 'rgba(248,113,113,0.3)' },
  sample: { bg: 'rgba(232,224,138,0.12)', fg: colors.sample, bd: 'rgba(232,224,138,0.22)' },
  neutral: { bg: 'rgba(255,255,255,0.04)', fg: colors.mut, bd: colors.bd2 },
}

export function DentroUiChip({ label, icon, tone = 'neutral' }: { label: string; icon?: IconName; tone?: ChipTone }) {
  const c = CHIP[tone]
  return (
    <View
      style={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: c.bg,
        borderColor: c.bd,
        borderRadius: radii.pill,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 3,
      }}
    >
      {icon ? <Ionicons color={c.fg} name={icon} size={13} /> : null}
      <Text style={{ color: c.fg, fontFamily: fonts.body, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  )
}

/** Uppercase mono kicker (web .hero .kick). */
export function DentroUiKicker({ children, color = colors.mut }: { children: ReactNode; color?: string }) {
  return (
    <Text
      numberOfLines={1}
      style={{ color, fontFamily: fonts.mono, fontSize: 11, fontWeight: '700', letterSpacing: 1.6 }}
    >
      {typeof children === 'string' ? children.toUpperCase() : children}
    </Text>
  )
}

/** Page / hero title in the web's display face (Righteous). */
export function DentroUiTitle({ children, size = 28, color }: { children: ReactNode; size?: number; color?: string }) {
  return (
    <Text
      className={color ? undefined : 'text-neutral-900 dark:text-white'}
      style={[
        { fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * 1.15) },
        color ? { color } : null,
      ]}
    >
      {children}
    </Text>
  )
}

/** Section heading (web h2: Inter 700, tight). */
export function DentroUiSectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-sans text-lg font-bold text-neutral-900 dark:text-white" style={{ letterSpacing: -0.3 }}>
        {children}
      </Text>
      {right}
    </View>
  )
}

/** Price in the brand colour, heavy tabular digits (web .price). */
export function DentroUiPrice({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <Text
      style={{
        color: colors.acc,
        fontFamily: fonts.body,
        fontSize: size,
        fontVariant: ['tabular-nums'],
        fontWeight: '800',
        letterSpacing: -0.5,
      }}
    >
      {children}
    </Text>
  )
}

const MONTHS = [
  tk('JAN'),
  tk('FEB'),
  tk('MAR'),
  tk('APR'),
  tk('MAY'),
  tk('JUN'),
  tk('JUL'),
  tk('AUG'),
  tk('SEP'),
  tk('OCT'),
  tk('NOV'),
  tk('DEC'),
]

/** Date block: month over a big day (web .sdt / .tkt .stub / .tstub). `day` is YYYY-MM-DD or an ISO date. */
export function DentroUiDateStub({
  day,
  sub,
  tone = 'brand',
  width = 54,
  style,
}: {
  day: string | null | undefined
  sub?: string
  tone?: 'brand' | 'ok'
  width?: number
  style?: StyleProp<ViewStyle>
}) {
  const t = useT()
  const m = day ? /^(\d{4})-(\d{2})-(\d{2})/.exec(day) : null
  const ok = tone === 'ok'
  return (
    <View
      style={[
        {
          alignItems: 'center',
          backgroundImage: ok ? gradients.stubOk : gradients.stub,
          borderColor: ok ? 'rgba(94,234,212,0.2)' : 'rgba(167,139,250,0.25)',
          borderRadius: radii.sm,
          borderWidth: 1,
          justifyContent: 'center',
          paddingVertical: 8,
          width,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: ok ? colors.ok : colors.accSoft,
          fontFamily: fonts.body,
          fontSize: 10.5,
          fontWeight: '800',
          letterSpacing: 1.4,
        }}
      >
        {m ? t(MONTHS[Number(m[2]) - 1]) : t('TBA')}
      </Text>
      <Text style={{ color: '#fff', fontFamily: fonts.display, fontSize: 24, lineHeight: 28 }}>
        {m ? String(Number(m[3])) : '·'}
      </Text>
      {sub ? <Text style={{ color: colors.mut, fontFamily: fonts.mono, fontSize: 10 }}>{sub}</Text> : null}
    </View>
  )
}

/** Seller avatar: the web's drawn avatar for the simulated test-app sellers, otherwise the initial on the brand gradient. */
export function DentroUiAvatar({
  seller,
  size = 22,
}: {
  seller?: Pick<PublicSeller, 'id' | 'name'> | null
  size?: number
}) {
  const slug = seller?.id ? AVATAR_BY_SELLER[seller.id] : undefined
  const xml = slug ? AVATAR_SVG[slug] : undefined
  if (xml) return <SvgXml height={size} width={size} xml={xml} />
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundImage: gradients.brand,
        borderRadius: size / 2,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
    >
      <Text style={{ color: colors.accInk, fontFamily: fonts.body, fontSize: size * 0.48, fontWeight: '800' }}>
        {(seller?.name || 'D').trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  )
}

/** Rounded logo tile with the Dentro ticket mark (web .logo .mk). */
export function DentroUiLogoMark({ size = 32 }: { size?: number }) {
  return (
    <Image
      accessibilityIgnoresInvertColors
      source={ART.logoMark}
      style={{ borderRadius: size * 0.22, boxShadow: shadows.logo, height: size, width: size }}
    />
  )
}

/** Web nav logo: mark + gradient "Dentro" wordmark. */
export function DentroUiLogoBar({ height = 30 }: { height?: number }) {
  return (
    <Image
      accessibilityLabel="Dentro"
      source={ART.logoBar}
      style={{ height, width: (height * 318) / 96 }}
      resizeMode="contain"
    />
  )
}

/** Corner brackets in the event colour (web .hero-art .hcb). */
function Brackets({ color }: { color: string }) {
  const b = { borderColor: color, height: 12, position: 'absolute' as const, width: 12 }
  return (
    <>
      <View style={[b, { borderLeftWidth: 2, borderTopWidth: 2, left: 10, top: 10 }]} />
      <View style={[b, { borderBottomWidth: 2, borderRightWidth: 2, bottom: 10, right: 10 }]} />
    </>
  )
}

/**
 * Event poster: the web's pixel-art scene for the event with the scrim, corner brackets and floating pixel ticket
 * (web #evHero). Children sit at the bottom over the scrim.
 */
export function DentroUiEventBanner({
  eventId,
  height = 196,
  children,
  ticket = true,
}: {
  eventId: string
  height?: number
  children?: ReactNode
  ticket?: boolean
}) {
  const art = EVENT_ART[eventId]
  const accent = EVENT_ACCENT[eventId] ?? 'rgb(124,108,255)'
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  return (
    <View
      onLayout={(ev) => setBox({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height })}
      style={{
        backgroundColor: '#100c26',
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: radii.xl,
        borderWidth: 1,
        boxShadow: '0 24px 60px -30px rgba(80,70,200,0.55)',
        justifyContent: 'flex-end',
        minHeight: height,
        overflow: 'hidden',
      }}
    >
      {art && box ? (
        // Fill the height and keep the pixel scene's aspect, anchored at the bottom and centred like the web
        // (object-position 50% 100%); Android's "cover" zoomed in too far on these wide 960x264 scenes.
        <Image
          accessibilityIgnoresInvertColors
          source={art}
          style={{
            bottom: 0,
            height: Math.max(box.h, (box.w * 264) / 960),
            left: (box.w - Math.max(box.w, (box.h * 960) / 264)) / 2,
            position: 'absolute',
            width: Math.max(box.w, (box.h * 960) / 264),
          }}
        />
      ) : null}
      <Brackets color={accent} />
      {ticket ? (
        <Image
          accessibilityIgnoresInvertColors
          source={ART.pixelTicket}
          style={{
            height: 46,
            position: 'absolute',
            right: 22,
            top: 22,
            transform: [{ rotate: '-16deg' }],
            width: 86,
          }}
        />
      ) : null}
      <View
        style={{ backgroundImage: gradients.scrim, gap: 6, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 48 }}
      >
        {children}
      </View>
    </View>
  )
}

/** Card surface like the web's listing/ticket cards: dark gradient, hairline border, 18 px corners. */
export function DentroUiCard({
  children,
  style,
  glow,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  glow?: boolean
}) {
  const { isDark, borderColor } = useTheme()
  return (
    <View
      style={[
        {
          backgroundColor: isDark ? colors.card : '#ffffff',
          backgroundImage: isDark ? gradients.card : undefined,
          borderColor,
          borderRadius: radii.lg,
          borderWidth: 1,
          overflow: 'hidden',
        },
        glow ? { boxShadow: shadows.glow } : null,
        style,
      ]}
    >
      {children}
    </View>
  )
}

/** Icon in a tilted gradient tile (web .empty .eic and onboarding art). */
export function DentroUiIconTile({ icon, size = 64, solid }: { icon: IconName; size?: number; solid?: boolean }) {
  return (
    <View
      style={{
        alignItems: 'center',
        alignSelf: 'center',
        backgroundImage: solid ? gradients.brand : gradients.tile,
        borderColor: solid ? 'transparent' : 'rgba(167,139,250,0.3)',
        borderRadius: size * 0.3,
        borderWidth: 1,
        boxShadow: solid ? '0 18px 40px -14px rgba(140,120,255,0.75)' : undefined,
        height: size,
        justifyContent: 'center',
        transform: [{ rotate: '-8deg' }],
        width: size,
      }}
    >
      <Ionicons
        color={solid ? colors.accInk : colors.accSoft}
        name={icon}
        size={size * 0.48}
        style={{ transform: [{ rotate: '8deg' }] }}
      />
    </View>
  )
}
