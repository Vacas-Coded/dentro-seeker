import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { tk } from '@/i18n/i18n'

// Sell tab (feedback e1c332b5): in the middle of the tab bar, between Tickets and Wallet. /market/sell stays for links.
export default function SellLayout() {
  return <ShellUiStackLayout screens={[{ name: 'index', title: tk('Sell a ticket'), icon: 'pricetag-outline' }]} />
}
