import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'
import { useT } from '@/i18n/i18n'

export default function TicketsLayout() {
  const t = useT()
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: t('My tickets'), icon: 'ticket-outline' },
        { name: '[id]', title: t('Ticket'), icon: 'qr-code-outline' },
      ]}
    />
  )
}
