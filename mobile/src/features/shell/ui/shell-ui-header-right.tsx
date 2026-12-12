import { View } from 'react-native'

import { DentroUiNetworkBadge } from '@/features/dentro/dentro-ui-network-badge'
import { FeedbackUiButton } from '@/features/feedback/feedback-ui-button'

/** Right side of every header: network badge + feedback button (issue #19). */
export function ShellUiHeaderRight() {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
      <DentroUiNetworkBadge />
      <FeedbackUiButton />
    </View>
  )
}
