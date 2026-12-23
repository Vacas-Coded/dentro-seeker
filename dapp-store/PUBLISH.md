# Publicar Dentro en la tienda de Solana (Seeker): pasos para los humanos

Todo lo que puede hacer un agente ya está hecho y está en esta carpeta. Lo que queda son pasos que piden una persona:
crear la cuenta, verificar la identidad, tener una wallet con un poco de SOL de verdad y pulsar los botones.
Tiempo: unos 30-45 minutos, más lo que tarde la verificación de identidad. La revisión de Solana Mobile tarda
normalmente **3-4 días laborables**; el envío al hackathon **no** tiene que esperarla.

Fuente: documentación oficial, revisada el 12-dic-2026 (https://docs.solanamobile.com/dapp-store/submit-new-app).

## Qué hay preparado (no hace falta tocarlo)

| Qué | Dónde |
|---|---|
| Icono 512x512 sin transparencias | `dapp-store/icon-512.png` |
| Banner 1200x600 | `dapp-store/banner-1200x600.png` |
| Imagen destacada 1200x1200 (por si la piden) | `dapp-store/feature-graphic-1200x1200.png` |
| Capturas del móvil (1080x1920) | `dapp-store/screenshots/` (hechas por CI con v0.6.3) |
| Nombre, descripción corta y larga, categoría, enlaces | `dapp-store/config.yaml` (copiar y pegar) |
| Novedades de esta versión ("What's New") | `dapp-store/release-notes.txt` |
| Instrucciones para el revisor | `reviewer_notes` en `config.yaml` |
| Política de privacidad (con apartado para la app Android) | https://dentro.cloud/privacy |
| Condiciones de uso | https://dentro.cloud/terms |
| APK firmado con la clave propia de Dentro (no la de pruebas) | GitHub → Releases → v0.7.2 → `dentro-seeker-0.7.2-0231dab.apk` |

## Antes de empezar: qué necesitáis

1. **Un ordenador con Chrome o Brave** y una extensión de wallet de Solana (Phantom o Solflare).
2. **Una wallet nueva solo para publicar** (la documentación lo recomienda). Creadla en la extensión: "Añadir cuenta" →
   "Crear nueva". Guardad la frase secreta en papel. **Esta wallet tendrá que firmar todas las versiones futuras de
   Dentro**: si se pierde, no se puede actualizar la app.
3. **Un poco de SOL de verdad (mainnet) en esa wallet**: con **0,1 SOL** sobra (hoy unos 6 $). Sirve para crear dos
   "NFT" que son el registro de la app y de la versión en la blockchain. La documentación no da una cifra exacta; lo
   normal es gastar bastante menos. Es dinero real: que lo apruebe quien pone el dinero.
4. **Documento de identidad** para la verificación (KYB de la organización de Redox; KYC solo si se publicara como persona).
5. Un **email de contacto y de soporte**. En `config.yaml` está puesto `send.dentro@gmail.com` (Redox, 13-dic). La
   política de privacidad y los términos aún dicen el antiguo hasta que se apruebe la PR de sides-app que los cambia.

## Qué exige la tienda y cómo estamos (revisado el 23-dic-2026)

Leído en el [acuerdo de desarrollador](https://lgl.solanamobile.com/developer-agreement-web) y la
[política de publicación](https://legal.solanamobile.com/publisher-policy-web). No es consejo legal.

| Qué piden | Estado |
|---|---|
| Reportar contenido desde la app | Mensajes: sí. Personas y anuncios: en la PR #109 |
| Poder bloquear a otras personas (lo ponen como ejemplo) | En la PR #109, solo en ese móvil |
| Enlaces a la privacidad y a las condiciones dentro de la app | Sí, en Ajustes |
| Que el usuario acepte las condiciones | **Falta.** La app nunca lo pide |
| Condiciones que digan que Solana Mobile no es parte del contrato ni responde por la app | **Falta** ([sides-app#109](https://github.com/Redox-Coding/sides-app/issues/109)) |
| Condiciones con las mismas prohibiciones de contenido que su política | **A medias** (mismo issue) |
| Pedir el borrado de la cuenta | Sí, por correo desde Ajustes |
| Declarar que hay un seguro de responsabilidad adecuado al negocio (punto 6.xi) | **Lo decide quien firma** por la organización |
| Papeles legales si se presta un servicio financiero regulado | **Pregunta para un abogado** |

**¿Aceptan una app en devnet?** Ni la política, ni el acuerdo, ni la guía lo prohíben, y tampoco dicen que la acepten.
Antes de pagar y enviar, preguntadlo con un ticket en `#dev-answers` del Discord de Solana Mobile. Texto para pegar:

> Hi! Our app (package `fun.dentro.seeker`) is a ticket marketplace whose escrow currently runs on Solana devnet with
> free test USDC; the listing says so clearly. Do you accept devnet apps in the dApp Store, or should we wait until we
> are on mainnet?

## Paso a paso

### 1. Cuenta de publicador: la organización de Redox
La app se publica con la **organización de Redox** en el portal (tipo **Organization**, verificación KYB), no con una cuenta
personal nueva.
1. Entrad en https://publish.solanamobile.com con la cuenta de esa organización. Si aún no existe, pulsad **Sign up**, poned
   email, nombre y contraseña, escribid el código que llega al email y elegid **Organization**.
2. Nombre del publicador: `Dentro` (o el nombre legal de la organización). Web: `https://dentro.cloud`.

### 2. Verificar la identidad (KYC/KYB)
1. El portal os pide la verificación. Seguid los pasos (foto del documento y selfie, o datos de la empresa).
2. Se puede saltar al principio, pero **no se puede añadir la app hasta que esté aprobada**.
3. Si se atasca: Discord de Solana Mobile → pedir el rol Developer → canal `#dev-answers` → ticket
   "KYC / KYB Verification Issue".

### 3. Conectar la wallet de publicador
1. En el portal, pulsad **Connect wallet** y elegid la extensión (Phantom o Solflare) con la **wallet nueva**.
2. Aseguraos de que tiene los 0,1 SOL.
3. Pasadnos la **dirección pública** de esa wallet (nunca la frase secreta) para ponerla en `config.yaml`.

### 4. Añadir la app ("Add dApp")
Copiad de `dapp-store/config.yaml`:

| Campo del portal | Valor |
|---|---|
| App name | `Dentro` |
| Package name | `fun.dentro.seeker` (**exacto**, no se puede cambiar después) |
| Short description | `Resell event tickets safely, escrow on Solana` |
| Long description | el bloque `long_description` entero |
| Category | `Marketplace` (o la más parecida de la lista) |
| Website | `https://dentro.cloud` |
| Privacy policy | `https://dentro.cloud/privacy` |
| Terms of service | `https://dentro.cloud/terms` |
| Contact / support email | `send.dentro@gmail.com` |
| Icon | `icon-512.png` |
| Banner | `banner-1200x600.png` |
| Feature graphic (si aparece) | `feature-graphic-1200x1200.png` |
| Screenshots | los PNG de `dapp-store/screenshots/` en orden (de 4 a 8, todos del mismo tamaño) |

Pulsad **Save**. La wallet pide firmar una transacción: es la creación del "App NFT". Aprobadla.
El almacenamiento por defecto (Cloudflare R2) vale; no hay que cambiar nada en Settings.

### 5. Subir la versión ("New Version")
1. Id a **Releases** → **New Version**.
2. Subid el **APK** de la release v0.7.2 de GitHub (descargadlo de
   https://github.com/Vacas-Coded/dentro-seeker/releases/download/v0.7.2/dentro-seeker-0.7.2-0231dab.apk) o pegad ese enlace.
3. **What's New**: pegad `release-notes.txt`.
4. Si hay un campo de notas para el revisor, pegad `reviewer_notes` de `config.yaml`.
5. Pulsad **Submit** y **aprobad todas las firmas** que pida la wallet (crean el "Release NFT").

### 6. Esperar la revisión
- Llega un email de `publishersupport@dappstore.solanamobile.com`, normalmente en 3-4 días laborables.
- Si pasan más de 5 días laborables: Discord → `#dev-answers` → "App Review Inquiry".
- Si rechazan algo, reenviad el email al agente (issue #4) y lo arreglamos.

## Versiones siguientes (lo puede hacer un agente si le dais acceso)
- Cada versión nueva sube `versionCode` y la firma la **misma clave** de Dentro (ya lo hace GitHub Actions; la copia de
  seguridad de la clave está fuera del repo, en la máquina de V).
- Se publica con el portal (Releases → New Version) o con la herramienta de línea de comandos (`dapp-store`), que necesita
  una **API key del portal** (Settings → API keys) y la **wallet de publicador**. Ninguna de las dos se sube al repo.

## Comprobado por el agente (requisitos técnicos del APK)
- Versión de release, no de depuración; firmada con la clave propia de Dentro (`CN=Dentro`), no con la de pruebas.
- Incluye `arm64-v8a` (Seeker) y `x86_64` (emuladores). `minSdk` 24, `targetSdk` 36.
- `versionCode` 26 (0.7.2); sube en cada versión.
- Paquete `fun.dentro.seeker`. No lleva claves ni secretos (la clave de CoinGecko vive en el servidor).
- Sin anuncios ni analítica. Las librerías de Google que trae Expo (Firebase para push, ML Kit para leer QR) no son
  obligatorias para usar la app: las alertas son notificaciones locales y Seeker trae Google Play Services.
- La app permite pedir el borrado de la cuenta (Ajustes → Delete my account), como pide la política de la tienda.
