// Spanish UI strings (pay). Keys are the exact English strings passed to t().
export const pay: Record<string, string> = {
  'What can pay': 'Con qué puedes pagar',
  Price: 'Precio',
  '24 h': '24 h',
  Liquidity: 'Liquidez',
  '24 h volume': 'Volumen 24 h',
  'Why not: {reason}': 'Por qué no: {reason}',
  'deepest pool {name} ({liquidity})': 'pool más profundo {name} ({liquidity})',
  'How Dentro decides with CoinGecko data': 'Cómo decide Dentro con los datos de CoinGecko',
  'CoinGecko must price the token (aggregated price, or on-chain price from its DEX data).':
    'CoinGecko debe dar precio al token (precio agregado, o precio on-chain de sus datos de DEX).',
  'DEX price and CoinGecko price must agree within {pct}.':
    'El precio del DEX y el de CoinGecko deben coincidir con un margen de {pct}.',
  'At least {liquidity} of liquidity and {volume} traded in 24 h.':
    'Al menos {liquidity} de liquidez y {volume} negociados en 24 h.',
  "The payment must be under {pct} of the deepest pool, so the swap doesn't move the price.":
    'El pago debe ser menos del {pct} del pool más profundo, para que el swap no mueva el precio.',
  'A {margin}% margin is added; SOL keeps {reserve} SOL for fees.':
    'Se añade un margen del {margin}%; con SOL se reservan {reserve} SOL para comisiones.',
  "Every token in a Solana wallet, valued live by CoinGecko: price, 24 h change and liquidity decide which ones could pay a {need} USDC ticket, and why the others can't.":
    'Todos los tokens de una wallet de Solana, valorados en directo por CoinGecko: el precio, el cambio en 24 h y la liquidez deciden cuáles podrían pagar una entrada de {need} USDC, y por qué los demás no.',
  'My wallet {address}': 'Mi wallet {address}',
  'Example wallet': 'Wallet de ejemplo',
  'Or paste any Solana address': 'O pega cualquier dirección de Solana',
  Check: 'Comprobar',
  'Read-only, Solana mainnet. Payments in this test app use devnet test USDC; on the main app these tokens are swapped to USDC at checkout.':
    'Solo lectura, Solana mainnet. Los pagos en esta app de prueba usan USDC de prueba en devnet; en la app principal estos tokens se cambian a USDC al pagar.',
  'Connect your wallet to value your own tokens, or try the example wallet above.':
    'Conecta tu wallet para valorar tus tokens, o prueba la wallet de ejemplo de arriba.',
  'Which of your tokens could pay?': '¿Cuáles de tus tokens podrían pagar?',
  'Reading {address} on mainnet and asking CoinGecko...': 'Leyendo {address} en mainnet y preguntando a CoinGecko...',
  "Couldn't read this wallet": 'No se pudo leer esta wallet',
  "This wallet has no tokens on Solana mainnet (a fresh devnet test wallet usually doesn't). Try the example wallet to see how CoinGecko data is used.":
    'Esta wallet no tiene tokens en Solana mainnet (una wallet de prueba de devnet nueva no suele tenerlos). Prueba la wallet de ejemplo para ver cómo se usan los datos de CoinGecko.',
  'No tokens on mainnet': 'Sin tokens en mainnet',
  'Show the example wallet': 'Ver la wallet de ejemplo',
  '{wallet} · total value': '{wallet} · valor total',
  'Your wallet': 'Tu wallet',
  'Can pay': 'Puede pagar',
  Blocked: 'Bloqueados',
  Priced: 'Con precio',
  'You can pay {need} USDC with {tokens} and {more} more.': 'Puedes pagar {need} USDC con {tokens} y {more} más.',
  'You can pay {need} USDC with {tokens}.': 'Puedes pagar {need} USDC con {tokens}.',
  'None of these can pay right now: see why under each token.':
    'Ninguno puede pagar ahora mismo: mira el motivo debajo de cada token.',
  'on paper': 'sobre el papel',
  "of which {value} only on paper: blocked tokens can't be sold at that price":
    'de los que {value} solo sobre el papel: los tokens bloqueados no se pueden vender a ese precio',
  'Show the {n} blocked tokens': 'Ver los {n} tokens bloqueados',
  'Hide the {n} blocked tokens': 'Ocultar los {n} tokens bloqueados',
  '+ {n} more tokens not shown': '+ {n} tokens más sin mostrar',
  'Read-only: Dentro never moves these tokens unless you approve a payment.':
    'Solo lectura: Dentro nunca mueve estos tokens salvo que apruebes un pago.',
  'Not enough': 'No alcanza',
  'Beta limit': 'Límite beta',
  'Low liquidity': 'Poca liquidez',
  'Price mismatch': 'Precio no cuadra',
  'No price': 'Sin precio',
  "Can't check": 'No se puede comprobar',
  Stablecoin: 'Stablecoin',
  'CoinGecko price': 'Precio de CoinGecko',
  'CoinGecko on-chain price': 'Precio on-chain de CoinGecko',
}
