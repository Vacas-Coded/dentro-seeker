// Spanish UI strings (dentro). Keys are the exact English strings passed to t().
export const dentro: Record<string, string> = {
  // Errors (dentro-errors.ts), same copy as the web app
  'Not enough test USDC · get some free in Wallet': 'No tienes suficiente USDC de prueba · consigue gratis en Wallet',
  'Someone else is buying this one · try another': 'Alguien más lo está comprando · prueba con otro',
  "That's your own listing": 'Ese anuncio es tuyo',
  'Too many requests · wait a moment and try again': 'Demasiadas peticiones · espera un momento y vuelve a probar',
  'Your account is paused by Dentro moderation': 'La moderación de Dentro ha pausado tu cuenta',
  'Took too long to confirm · try again': 'Tardó demasiado en confirmarse · vuelve a probar',
  'The network rejected the payment · nothing was charged': 'La red rechazó el pago · no se ha cobrado nada',
  'Your account has no Solana wallet yet · sign in again': 'Tu cuenta aún no tiene wallet de Solana · vuelve a entrar',
  'Payments are paused for maintenance': 'Los pagos están en pausa por mantenimiento',
  'Still confirming the last step · wait a few seconds':
    'Aún se está confirmando el último paso · espera unos segundos',
  'Session ended · sign in again': 'La sesión terminó · vuelve a entrar',
  'Sign in with your wallet first': 'Primero entra con tu wallet',
  "This ticket isn't in Dentro custody yet": 'Esta entrada aún no está en custodia de Dentro',
  'Add the email where you want the ticket': 'Añade el email donde quieres recibir la entrada',
  "That email doesn't look right": 'Ese email no parece correcto',
  'You already have plenty of test USDC': 'Ya tienes bastante USDC de prueba',
  'Not available here': 'No disponible aquí',
  'Payments are coming soon': 'Los pagos llegan pronto',
  'This is above the maximum per purchase during the beta': 'Supera el máximo por compra durante la beta',
  'Dentro is at its payment limit right now · try again later':
    'Dentro está en su límite de pagos ahora mismo · prueba más tarde',
  'Not found': 'No encontrado',
  'Not allowed': 'No permitido',
  'Use a PNG, JPEG or WebP picture (max 1.2 MB)': 'Usa una imagen PNG, JPEG o WebP (máx. 1,2 MB)',
  "We couldn't find a QR in this picture · hold the phone closer so the QR is big and sharp":
    'No encontramos un QR en esta imagen · acerca el móvil para que el QR salga grande y nítido',
  'The QR is too small to read safely · move closer so the QR fills most of the screen':
    'El QR es demasiado pequeño para leerlo bien · acércate para que ocupe casi toda la pantalla',
  "This isn't a Luma check-in QR · Dentro only accepts the QR from your Luma ticket":
    'No es un QR de check-in de Luma · Dentro solo acepta el QR de tu entrada de Luma',
  'This QR links to a Luma page, not to your ticket': 'Este QR lleva a una página de Luma, no a tu entrada',
  'This QR is for a different Luma event · pick the side event that matches your ticket':
    'Este QR es de otro evento de Luma · elige el side event que corresponde a tu entrada',
  'This QR is already listed or sold on Dentro · each ticket can only be sold once':
    'Este QR ya está anunciado o vendido en Dentro · cada entrada solo se vende una vez',
  'You already listed this QR': 'Ya anunciaste este QR',
  'The QR changed while checking · scan it again': 'El QR cambió mientras se comprobaba · escanéalo otra vez',
  'Luma says this ticket is not valid': 'Luma dice que esta entrada no es válida',
  'Pick a side event': 'Elige un side event',
  'The sign-in request expired · try again': 'La solicitud de acceso caducó · vuelve a probar',
  "The wallet signature didn't match · try again": 'La firma de la wallet no coincide · vuelve a probar',
  'Your wallet is on another network · switch it to devnet': 'Tu wallet está en otra red · cámbiala a devnet',
  'This wallet signed for another app · update Dentro and try again':
    'Esta wallet firmó para otra app · actualiza Dentro y vuelve a probar',
  'Your wallet changed the payment, so Dentro could not accept it · nothing was charged':
    'Tu wallet modificó el pago y Dentro no pudo aceptarlo · no se ha cobrado nada',
  'Check the price (1 to 10,000 USDC) and the side event': 'Revisa el precio (de 1 a 10.000 USDC) y el side event',
  'Pick USD, EUR, GBP or AED': 'Elige USD, EUR, GBP o AED',
  'The note is too long (max 280 characters)': 'La nota es demasiado larga (máx. 280 caracteres)',
  'You have 50 tickets on sale · remove one first': 'Tienes 50 entradas a la venta · retira una primero',
  'No sample QR for this side event · pick another one': 'No hay QR de ejemplo para este side event · elige otro',
  'Too late to report: the seller has already been paid': 'Demasiado tarde para reclamar: ya se pagó al vendedor',
  'Add a photo to this report on the Dentro web app': 'Añade una foto a esta reclamación en la web de Dentro',
  'This payment is already closed': 'Este pago ya está cerrado',
  'This ticket can not be reported right now': 'Ahora mismo no se puede reclamar esta entrada',
  'Only side-event tickets are sold for this event': 'Para este evento solo se venden entradas de side events',
  'Devnet did not confirm the test USDC · try again in a minute (devnet is sometimes busy)':
    'Devnet no confirmó el USDC de prueba · vuelve a probar en un minuto (a veces devnet va saturada)',
  'Your session expired · sign in again with your wallet (one tap, nothing is paid)':
    'Tu sesión caducó · vuelve a entrar con tu wallet (un toque, no se paga nada)',
  'CoinGecko prices are not available right now · try again in a minute':
    'Los precios de CoinGecko no están disponibles ahora · vuelve a probar en un minuto',
  "You're offline or Dentro can't be reached · check your connection and try again":
    'Estás sin conexión o Dentro no responde · revisa tu conexión y vuelve a probar',
  'in about an hour': 'en más o menos una hora',
  'in about {h} hours': 'en unas {h} horas',
  'You already got test USDC 3 times today · try again {when}':
    'Ya pediste USDC de prueba 3 veces hoy · vuelve a probar {when}',
  'Dentro is having a problem · try again in a minute': 'Dentro tiene un problema · vuelve a probar en un minuto',
  'The wallet took too long to answer · open it and try again': 'La wallet tardó demasiado · ábrela y vuelve a probar',
  'Cancelled in the wallet · nothing was signed or paid': 'Cancelado en la wallet · no se firmó ni se pagó nada',
  // wallet-errors.ts WALLET_NOT_FOUND_TEXT (translated in errorText)
  'No Solana wallet app found on this phone. Install one that supports Mobile Wallet Adapter (Seed Vault on Seeker, Phantom or Solflare), set it to devnet, then try again.':
    'No hay ninguna app de wallet de Solana en este móvil. Instala una compatible con Mobile Wallet Adapter (Seed Vault en Seeker, Phantom o Solflare), ponla en devnet y vuelve a probar.',
  // Faucet
  '+100 test USDC': '+100 USDC de prueba',
  'Confirming on devnet…': 'Confirmando en devnet…',
  'New balance: {amount}': 'Nuevo saldo: {amount}',
  'Could not get test USDC': 'No se pudo conseguir USDC de prueba',
  'Test USDC': 'USDC de prueba',
  'Free test money on Solana devnet to try buying. Nothing real. Up to 3 times a day.':
    'Dinero de prueba gratis en Solana devnet para probar a comprar. Nada real. Hasta 3 veces al día.',
  'View on Solana Explorer': 'Ver en Solana Explorer',
  'Getting test USDC...': 'Consiguiendo USDC de prueba...',
  'Get 100 test USDC': 'Conseguir 100 USDC de prueba',
  // Rates
  '1 USDC today': '1 USDC hoy',
  'Rates unavailable right now.': 'Cambios no disponibles ahora mismo.',
  'Loading rates...': 'Cargando cambios...',
  // Sign-in card
  'Wallet sign-in is coming to Dentro soon.': 'El acceso con wallet llega pronto a Dentro.',
  'Signed in to Dentro': 'Has entrado en Dentro',
  'Hello {name}.': 'Hola, {name}.',
  'Session valid until {date}.': 'Sesión válida hasta el {date}.',
  'For your security, sign in again: one tap in your wallet, nothing is paid. Your saved tickets are still here.':
    'Por seguridad, vuelve a entrar: un toque en tu wallet, no se paga nada. Tus entradas guardadas siguen aquí.',
  'Use your wallet as your Dentro account. No email or password, nothing is paid.':
    'Usa tu wallet como cuenta de Dentro. Sin email ni contraseña, no se paga nada.',
  'Sign-in failed': 'No se pudo entrar',
  'Sign out of Dentro': 'Salir de Dentro',
  // Sign test
  'Message signed': 'Mensaje firmado',
  'Signed payload: {payload}': 'Contenido firmado: {payload}',
  'Signing failed': 'No se pudo firmar',
  'Sign a test message': 'Firmar un mensaje de prueba',
  'Your wallet signs a short text. Nothing is sent and it costs nothing.':
    'Tu wallet firma un texto corto. No se envía nada y no cuesta nada.',
  // Error / empty states
  "You're offline": 'Estás sin conexión',
  "Couldn't load this": 'No se pudo cargar',
  'Trying again...': 'Reintentando...',
  'Try again': 'Reintentar',
  // Hero, badge, open on web
  'Buy and sell event tickets safely. Payments wait in escrow until you are in.':
    'Compra y vende entradas de eventos con seguridad. El pago espera en escrow hasta que estás dentro.',
  'Solana {network} · test app': 'Solana {network} · app de prueba',
  'Network: Solana {network}. Test money only.': 'Red: Solana {network}. Solo dinero de prueba.',
  'The web app has its own sign-in (email or wallet), separate from this app for now.':
    'La web tiene su propio acceso (email o wallet), separado de esta app por ahora.',
  // Date stub months
  JAN: 'ENE',
  FEB: 'FEB',
  MAR: 'MAR',
  APR: 'ABR',
  MAY: 'MAY',
  JUN: 'JUN',
  JUL: 'JUL',
  AUG: 'AGO',
  SEP: 'SEP',
  OCT: 'OCT',
  NOV: 'NOV',
  DEC: 'DIC',
  TBA: 'PEND.',
  'Check the amount': 'Revisa el importe',
  'That is the price already · just buy it': 'Ese ya es el precio · cómpralo directamente',
  'Offers start at half the price': 'Las ofertas empiezan en la mitad del precio',
  "The offer can't be below the seller's collateral": 'La oferta no puede ser menor que la garantía del vendedor',
  'You already have an offer on this ticket · withdraw it to change it':
    'Ya tienes una oferta en esta entrada · retírala para cambiarla',
  'This offer is no longer open': 'Esta oferta ya no está abierta',
  'This offer expired · your money came back': 'Esta oferta caducó · te ha vuelto el dinero',
  'Offers are not available on this app': 'Las ofertas no están disponibles en esta app',
  'Pick a ticket type': 'Elige un tipo de entrada',
  'Add the email of your Luma account': 'Añade el email de tu cuenta de Luma',
  'Tickets for this event are handed over as a file · sell it on the Dentro web app':
    'Las entradas de este evento se entregan como archivo · véndela desde la web de Dentro',
  "This event's Luma tickets can't be transferred · sell its QR instead":
    'Las entradas de Luma de este evento no se pueden transferir · vende su QR',
  'Ticket handover is not open yet on this app': 'La entrega de entradas aún no está abierta en esta app',
}
