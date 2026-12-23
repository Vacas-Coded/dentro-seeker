import { Link } from 'expo-router'
import { Pressable, Text, View } from 'react-native'

import type { Currency, Listing, UsdcRates } from '@/api/types'
import { eventOf, itemName } from '@/features/catalog/catalog'
import { livePrice } from '@/features/catalog/live-price'
import { localPrice, usdc } from '@/features/catalog/money'
import {
  DentroUiAvatar,
  DentroUiCard,
  DentroUiChip,
  DentroUiDateStub,
  DentroUiPrice,
} from '@/features/dentro/dentro-ui-kit'
import { useT } from '@/i18n/i18n'
import { colors, fonts, gradients, radii, shadows } from '@/features/shell/theme'

/** Day the listing is for: the side event's day for a QR, the event's first day for a ticket. */
export function listingDay(l: Pick<Listing, 'event_id' | 'kind' | 'side_id'>) {
  const e = eventOf(l.event_id)
  if (!e) return null
  return (l.kind === 'qr' && l.side_id ? e.sideDays[l.side_id] : null) ?? e.start
}

/** Listing as a ticket (web .card.lst.tkt): date stub, dashed perforation, body with seller, price and Buy. */
export function MarketUiListingRow({ listing: l, cur, rates }: { listing: Listing; cur: Currency; rates?: UsdcRates }) {
  const t = useT()
  const local = localPrice(l, cur, rates)
  const qr = l.kind === 'qr'
  return (
    <Link asChild href={{ pathname: '/market/listing/[id]', params: { id: l.id } }}>
      <Pressable accessibilityRole="button">
        <DentroUiCard style={{ flexDirection: 'row' }}>
          <View
            style={{
              alignItems: 'center',
              backgroundImage: qr ? gradients.stub : gradients.stubOk,
              borderRightColor: 'rgba(255,255,255,0.12)',
              borderRightWidth: 2,
              borderStyle: 'dashed',
              justifyContent: 'center',
              width: 66,
            }}
          >
            <DentroUiDateStub
              day={listingDay(l)}
              style={{ backgroundImage: undefined, borderWidth: 0 }}
              tone={qr ? 'brand' : 'ok'}
              width={60}
            />
          </View>
          <View style={{ flex: 1, gap: 10, padding: 14, paddingLeft: 16 }}>
            <View style={{ gap: 6 }}>
              <Text
                className="text-neutral-900 dark:text-white"
                numberOfLines={2}
                style={{ fontFamily: fonts.body, fontSize: 16, fontWeight: '700', letterSpacing: -0.2, lineHeight: 20 }}
              >
                {itemName(l)}
              </Text>
              <DentroUiChip
                icon={qr ? 'qr-code-outline' : 'swap-horizontal-outline'}
                label={qr ? t('Guest-list QR') : t('Ticket transfer')}
                tone={qr ? 'warn' : 'ok'}
              />
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
                <DentroUiAvatar seller={l.seller} size={20} />
                <Text
                  className="font-sans text-sm text-neutral-500 dark:text-neutral-400"
                  numberOfLines={1}
                  style={{ flex: 1 }}
                >
                  {l.seller?.name || t('Seller')}
                  {l.seller?.sales ? ` · ${t('{n} sold', { n: l.seller.sales })}` : ''}
                  {l.note ? ` · ${l.note}` : ''}
                </Text>
              </View>
            </View>
            <View
              className="border-neutral-200 dark:border-neutral-800"
              style={{ alignItems: 'center', borderTopWidth: 1, flexDirection: 'row', gap: 12, paddingTop: 12 }}
            >
              <View style={{ flex: 1 }}>
                <DentroUiPrice size={21}>{local ?? usdc(livePrice(l, rates?.usdc))}</DentroUiPrice>
                {local ? (
                  <Text className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                    {usdc(livePrice(l, rates?.usdc))}
                  </Text>
                ) : null}
              </View>
              <View
                style={{
                  backgroundImage: gradients.brand,
                  borderRadius: radii.pill,
                  boxShadow: shadows.button,
                  paddingHorizontal: 24,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ color: colors.accInk, fontFamily: fonts.body, fontSize: 15, fontWeight: '700' }}>
                  {t('Buy')}
                </Text>
              </View>
            </View>
          </View>
        </DentroUiCard>
      </Pressable>
    </Link>
  )
}
