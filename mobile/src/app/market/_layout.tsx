import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

export default function MarketLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: tk('Market'), icon: 'bag-handle-outline', logo: true },
        { name: '[event]', title: tk('Event'), icon: 'calendar-outline' },
        { name: 'listing/[id]', title: tk('Listing'), icon: 'ticket-outline' },
        { name: 'sell', title: tk('Sell a ticket'), icon: 'pricetag-outline' },
        { name: 'pay', title: tk('What can pay'), icon: 'pie-chart-outline' },
      ]}
    />
  )
}
