import { View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'

import { colors, gradients } from '@/features/shell/theme'

/**
 * "Powered by CoinGecko" art for the onboarding (issue #20): a gecko head redrawn in Dentro's style (hollow violet shape,
 * dark outline lines, big eye), in the same tilted tile as the other onboarding icons. Our own drawing, not the
 * CoinGecko logo file.
 */
export function OnboardingUiGecko({ size = 132 }: { size?: number }) {
  const ink = colors.accInk
  return (
    <View
      accessibilityLabel="CoinGecko"
      style={{
        alignItems: 'center',
        alignSelf: 'center',
        backgroundImage: gradients.tile,
        borderColor: 'rgba(167,139,250,0.3)',
        borderRadius: size * 0.3,
        borderWidth: 1,
        boxShadow: '0 18px 40px -14px rgba(140,120,255,0.75)',
        height: size,
        justifyContent: 'center',
        transform: [{ rotate: '-8deg' }],
        width: size,
      }}
    >
      <Svg height={size * 0.78} style={{ transform: [{ rotate: '8deg' }] }} viewBox="0 0 100 100" width={size * 0.78}>
        {/* head: violet ring with a dark outline */}
        <Circle cx={50} cy={50} fill={colors.acc} r={42} stroke={ink} strokeWidth={4} />
        {/* hollow face */}
        <Path
          d="M30 30 C 42 18, 72 18, 80 40 C 86 58, 76 80, 54 82 C 40 83, 30 74, 28 62 C 27 52, 30 44, 36 40 C 33 37, 31 34, 30 30 Z"
          fill={colors.bg}
          stroke={ink}
          strokeLinejoin="round"
          strokeWidth={3.5}
        />
        {/* big eye */}
        <Circle cx={58} cy={42} fill={colors.accSoft} r={13} stroke={ink} strokeWidth={3.5} />
        <Circle cx={60} cy={43} fill={ink} r={6} />
        <Circle cx={57.5} cy={40} fill="#ffffff" r={2} />
        {/* smile */}
        <Path d="M40 64 Q 54 74, 70 62" fill="none" stroke={colors.acc} strokeLinecap="round" strokeWidth={4} />
        {/* tail curl */}
        <Path d="M22 78 C 14 70, 16 58, 24 56" fill="none" stroke={ink} strokeLinecap="round" strokeWidth={3.5} />
      </Svg>
    </View>
  )
}
