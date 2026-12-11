import { ShellUiStackLayout } from '@/features/shell/ui/shell-ui-stack-layout'

export default function TicketsLayout() {
  return (
    <ShellUiStackLayout
      screens={[
        { name: 'index', title: 'My tickets', icon: 'ticket-outline' },
        { name: '[id]', title: 'Ticket', icon: 'qr-code-outline' },
      ]}
    />
  )
}
