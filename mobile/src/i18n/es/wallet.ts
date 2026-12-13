// Spanish UI strings (wallet). Keys are the exact English strings passed to t().
export const wallet: Record<string, string> = {
  Activity: 'Actividad',
  'Select cluster': 'Elige red',
  'Cluster settings': 'Ajustes de red',
  'Manage clusters in Settings': 'Gestiona las redes en Ajustes',
  'You closed the wallet before approving. Nothing was shared or signed.':
    'Cerraste la wallet antes de aprobar. No se compartió ni firmó nada.',
  'The wallet took too long to answer. Open it and try again.':
    'La wallet tardó demasiado en responder. Ábrela y vuelve a intentarlo.',
  'Wallet connection canceled': 'Conexión de la wallet cancelada',
  'Could not connect wallet': 'No se pudo conectar la wallet',
  'Opening your wallet...': 'Abriendo tu wallet...',
  'No wallet app found': 'No hay app de wallet',
  'Get {wallet}': 'Instalar {wallet}',
  OK: 'OK',
  'Mobile wallet': 'Wallet del móvil',
  'Could not disconnect wallet': 'No se pudo desconectar la wallet',
  'Disconnect wallet': 'Desconectar wallet',
  'Seeker verified': 'Seeker verificado',
  'Unknown date': 'Fecha desconocida',
  'Time unavailable': 'Hora no disponible',
  Failed: 'Fallida',
  Success: 'Correcta',
  Confirmed: 'Confirmada',
  Pending: 'Pendiente',
  'Refresh activity': 'Actualizar actividad',
  'Latest confirmed transactions on {cluster}.': 'Últimas transacciones confirmadas en {cluster}.',
  'Activity error': 'Error de actividad',
  'Loading activity...': 'Cargando actividad...',
  'Unable to load activity.': 'No se pudo cargar la actividad.',
  'Last known activity; refresh failed': 'Última actividad conocida; no se pudo actualizar',
  'Opens this transaction in Solana Explorer.': 'Abre esta transacción en Solana Explorer.',
  'Open transaction {signature}': 'Abrir transacción {signature}',
  'Slot {slot}': 'Slot {slot}',
  'No recent activity found.': 'No hay actividad reciente.',
  'Unable to load': 'No se pudo cargar',
  Balance: 'Saldo',
  'Refresh balance': 'Actualizar saldo',
  'Last known value; refresh failed': 'Último valor conocido; no se pudo actualizar',
  'Balance error': 'Error de saldo',
  'What can pay · your tokens valued by CoinGecko': 'Con qué puedes pagar · tus tokens valorados por CoinGecko',
  'Did your wallet block this payment?': '¿Tu wallet ha bloqueado este pago?',
  'Wallet compatibility mode': 'Modo compatibilidad de la wallet',
  'If it said "Scam site detected", it is a false alarm about the test web address ({domain}), not about the payment. Nothing was paid.':
    'Si decía «Sitio web fraudulento detectado», es una falsa alarma por la dirección de la web de pruebas ({domain}), no por el pago. No se ha pagado nada.',
  'If it said "Scam site detected", nothing was paid. Dentro now uses its own web address ({domain}), so this should not happen any more; if it does, tell us with the feedback button.':
    'Si decía «Sitio web fraudulento detectado», no se ha pagado nada. Dentro ya usa su propia dirección web ({domain}), así que no debería volver a pasar; si pasa, avísanos con el botón de comentarios.',
  'On: your wallet sees Dentro without the web address. Turn it off to use the normal identity ({domain}); some wallets may warn that the app is not verified.':
    'Activado: tu wallet ve Dentro sin la dirección web. Desactívalo para usar la identidad normal ({domain}); algunas wallets pueden avisar de que la app no está verificada.',
  'Off. Your wallet sees Dentro with its own web address ({domain}). Turn it on only if a wallet refuses to connect.':
    'Desactivado. Tu wallet ve Dentro con su propia dirección web ({domain}). Actívalo solo si una wallet no quiere conectarse.',
  'Seed Vault Wallet keeps blocking it, even in compatibility mode. Dentro is moving to its own web address to fix this.':
    'Seed Vault Wallet lo sigue bloqueando, también con el modo compatibilidad. Dentro se pasa a su propia dirección web para arreglarlo.',
  'To pay now, use Phantom: in Phantom, Settings › Developer settings › Testnet mode › Solana Devnet. Then, in the Wallet tab, sign out of Dentro and sign in again choosing Phantom.':
    'Para pagar ya, usa Phantom: en Phantom, Ajustes › Ajustes de desarrollador › Modo testnet › Solana Devnet. Después, en la pestaña Wallet, cierra la sesión de Dentro y vuelve a entrar eligiendo Phantom.',
  'On: your wallet sees Dentro without the web address. It may help with some wallets; Seed Vault Wallet still blocks payments from the test address. Some wallets may warn that the app is not verified.':
    'Activado: tu wallet ve Dentro sin la dirección web. Puede ayudar con algunas wallets; Seed Vault Wallet sigue bloqueando los pagos desde la dirección de pruebas. Algunas wallets pueden avisar de que la app no está verificada.',
  'Off. Sends your wallet the app name without the web address. It may help with some wallets; it does not stop Seed Vault Wallet\'s "Scam site detected" block.':
    'Desactivado. Envía a tu wallet el nombre de la app sin la dirección web. Puede ayudar con algunas wallets; no evita el bloqueo «Sitio web fraudulento detectado» de Seed Vault Wallet.',
  'Turn on': 'Activar',
  'Turn off': 'Desactivar',
}
