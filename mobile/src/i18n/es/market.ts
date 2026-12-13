// Spanish UI strings (market + catalog). Keys are the exact English strings passed to t().
export const market: Record<string, string> = {
  // catalog
  Listing: 'Anuncio',
  'Side event': 'Side event',
  Ticket: 'Entrada',
  // market list
  'Tickets for crypto weeks, from real people': 'Entradas para semanas cripto, de gente real',
  "Tickets and side-event QRs from people who can't go. You pay into an escrow and the seller is paid after the event.":
    'Entradas y QR de side events de gente que no puede ir. Pagas a un escrow y el vendedor cobra después del evento.',
  'Sell a side-event ticket': 'Vender una entrada de side event',
  'Check a ticket QR': 'Comprobar el QR de una entrada',
  "Couldn't load the market": 'No se pudo cargar el mercado',
  Events: 'Eventos',
  'Side events': 'Side events',
  'Tickets & side events': 'Entradas y side events',
  'Loading...': 'Cargando...',
  'Listings unavailable': 'Anuncios no disponibles',
  '1 on sale': '1 a la venta',
  '{n} on sale': '{n} a la venta',
  'Nothing on sale yet': 'Aún no hay nada a la venta',
  'local-currency prices converted with live rates': 'precios en moneda local convertidos con tipos en directo',
  // event
  'This event is not on Dentro.': 'Este evento no está en Dentro.',
  Listings: 'Anuncios',
  'Loading listings...': 'Cargando anuncios...',
  "Couldn't load the listings": 'No se pudieron cargar los anuncios',
  "Nobody is selling for this event right now. Set a price alert below and we'll tell you when one shows up, or sell yours.":
    'Ahora mismo nadie vende para este evento. Crea una alerta de precio abajo y te avisamos cuando aparezca una, o vende la tuya.',
  // listing row
  'Guest-list QR': 'QR de lista de invitados',
  'Ticket transfer': 'Transferencia de entrada',
  Seller: 'Vendedor',
  '{n} sold': '{n} vendidas',
  Buy: 'Comprar',
  // scan
  'This is a valid Luma check-in QR for that side event.': 'Es un QR de check-in de Luma válido para ese side event.',
  'It looks like a Luma QR, but Dentro would review it by hand before it goes on sale.':
    'Parece un QR de Luma, pero Dentro lo revisaría a mano antes de ponerlo a la venta.',
  'QR looks good': 'El QR está bien',
  'Needs a manual review': 'Necesita revisión manual',
  'QR not accepted': 'QR no aceptado',
  'Scan a Luma side-event ticket QR to check it before you sell it or buy it in person. Nothing is saved.':
    'Escanea el QR de una entrada de side event de Luma para comprobarlo antes de venderlo o comprarlo en persona. No se guarda nada.',
  'Checking the QR...': 'Comprobando el QR...',
  'Point the camera at the QR': 'Apunta la cámara al QR',
  'Allow the camera': 'Permitir la cámara',
  Stop: 'Parar',
  'Scan a QR': 'Escanear un QR',
  'Sign in with your wallet to check a QR (the check is limited per account).':
    'Inicia sesión con tu wallet para comprobar un QR (las comprobaciones están limitadas por cuenta).',
  // sell
  'Reading the QR...': 'Leyendo el QR...',
  'Could not read the QR': 'No se pudo leer el QR',
  'Preparing the picture...': 'Preparando la imagen...',
  'Could not use that picture': 'No se pudo usar esa imagen',
  'Getting a sample QR...': 'Obteniendo un QR de ejemplo...',
  'No sample QR': 'No hay QR de ejemplo',
  'Checking the QR and putting it on sale...': 'Comprobando el QR y poniéndolo a la venta...',
  'Sent for review': 'Enviado a revisión',
  'It looks like a Luma QR, so the Dentro team checks it by hand before it goes on sale.':
    'Parece un QR de Luma, así que el equipo de Dentro lo revisa a mano antes de ponerlo a la venta.',
  'On sale': 'A la venta',
  'Your QR passed the check and is now listed.': 'Tu QR ha pasado la comprobación y ya está anunciado.',
  'Not listed': 'No anunciado',
  "Sell the Luma check-in QR of a side event you can't go to. Dentro checks the QR, the buyer pays into an escrow and you are paid after the event.":
    'Vende el QR de check-in de Luma de un side event al que no puedes ir. Dentro comprueba el QR, el comprador paga a un escrow y tú cobras después del evento.',
  '1 · Which side event?': '1 · ¿Qué side event?',
  '2 · Your ticket QR': '2 · El QR de tu entrada',
  'Ticket QR to sell': 'QR de la entrada que vendes',
  'Sample QR (test app)': 'QR de ejemplo (app de prueba)',
  'QR ready · checked when you publish': 'QR listo · se comprueba al publicar',
  'Use another QR': 'Usar otro QR',
  'Stop the camera': 'Parar la cámara',
  'Scan it with the camera': 'Escanearlo con la cámara',
  'Allow the camera to scan it': 'Permitir la cámara para escanearlo',
  'Pick a screenshot': 'Elegir una captura',
  'No ticket? Use a sample QR (test app)': '¿Sin entrada? Usa un QR de ejemplo (app de prueba)',
  '3 · Your price': '3 · Tu precio',
  'Price in {cur}': 'Precio en {cur}',
  "{fiat} ≈ {usdc} at today's rate": '{fiat} ≈ {usdc} al cambio de hoy',
  'Loading the USDC rate...': 'Cargando el cambio de USDC...',
  'Buyers pay in USDC, converted from {cur} with the live rate':
    'Los compradores pagan en USDC, convertido desde {cur} al cambio en directo',
  'Price must be between 1 and 10,000 USDC.': 'El precio debe estar entre 1 y 10.000 USDC.',
  'Buyers see your {cur} price; the USDC amount is recalculated with the live rate when they pay. You are paid in {coin} to your wallet.':
    'Los compradores ven tu precio en {cur}; el importe en USDC se recalcula al cambio en directo cuando pagan. Cobras en {coin} en tu wallet.',
  'test USDC (Solana devnet)': 'USDC de prueba (Solana devnet)',
  'USDC on Solana': 'USDC en Solana',
  'USDC rate': 'cambio de USDC',
  'Note for buyers (optional)': 'Nota para compradores (opcional)',
  'Put it on sale for {price}': 'Ponerlo a la venta por {price}',
  'Put it on sale': 'Ponerlo a la venta',
  'Sign in with your wallet to sell: it is your Dentro account and where you get paid.':
    'Inicia sesión con tu wallet para vender: es tu cuenta de Dentro y donde cobras.',
  'Your currency is {cur}.': 'Tu moneda es {cur}.',
  'Change it in Settings': 'Cámbiala en Ajustes',
  'Message the seller on the Dentro web app': 'Escribe al vendedor en la web de Dentro',
  'This is your listing': 'Este anuncio es tuyo',
  "You can't buy or make an offer on your own ticket. Buyers see it in the market.":
    'No puedes comprar ni hacer una oferta en tu propia entrada. Los compradores la ven en el mercado.',
  'Preparing your offer...': 'Preparando tu oferta...',
  'Approve locking the offer in your wallet...': 'Aprueba en tu wallet bloquear la oferta...',
  'Offer sent · confirming on devnet': 'Oferta enviada · confirmando en devnet',
  'Offer sent': 'Oferta enviada',
  "{total} locked. The seller has 24 h; if they don't accept, it all comes back.":
    '{total} bloqueados. El vendedor tiene 24 h; si no la acepta, te vuelve todo.',
  'Offer not sent': 'Oferta no enviada',
  'You closed the wallet without approving. Nothing was locked.':
    'Cerraste la wallet sin aprobar. No se ha bloqueado nada.',
  'Withdrawing · your money comes back...': 'Retirando · te vuelve el dinero...',
  'Offer withdrawn': 'Oferta retirada',
  'Everything is back in your wallet.': 'Todo ha vuelto a tu wallet.',
  'Could not withdraw': 'No se pudo retirar',
  'Make an offer': 'Hacer una oferta',
  'Your offer: {amount} · {locked} locked in the escrow.': 'Tu oferta: {amount} · {locked} bloqueados en el escrow.',
  'Your offer: {amount}.': 'Tu oferta: {amount}.',
  'Withdraw offer': 'Retirar oferta',
  'Your offer in USDC': 'Tu oferta en USDC',
  'From {min} to under {price}': 'Desde {min} hasta menos de {price}',
  '{total} is locked in the escrow now (offer + 2.5% fee + network).':
    'Ahora se bloquean {total} en el escrow (oferta + comisión del 2,5% + red).',
  'Your offer + 2.5% fee + network are locked in the escrow.':
    'Tu oferta + la comisión del 2,5% + la red se bloquean en el escrow.',
  "If the seller accepts, it's a sale; if not, or after 24 h, everything comes back.":
    'Si el vendedor acepta, es una venta; si no, o pasadas 24 h, te vuelve todo.',
  'Make offer · {amount}': 'Hacer oferta · {amount}',
  'Make offer': 'Hacer oferta',
}
