import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'

export default function MarketLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: 'Market', icon: 'bag-handle-outline', logo: true },
        { name: '[event]', title: 'Event', icon: 'calendar-outline' },
        { name: 'listing/[id]', title: 'Listing', icon: 'ticket-outline' },
        { name: 'scan', title: 'Check a QR', icon: 'qr-code-outline' },
        { name: 'sell', title: 'Sell a ticket', icon: 'pricetag-outline' },
        { name: 'bids', title: 'Bids & offers', icon: 'hand-left-outline' },
      ]}
    />
  )
}
