const { getDefaultConfig } = require('expo/metro-config')
const { withUniwindConfig } = require('uniwind/metro') // make sure this import exists
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Apply uniwind modifications before exporting
const uniwindConfig = withUniwindConfig(config, {
  // relative path to your global.css file
  cssEntryFile: './src/global.css',
  // optional: path to typings
  dtsFile: './src/uniwind-types.d.ts',
})

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
uniwindConfig.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

// TEST-ONLY E2E build (DENTRO_E2E=1, CI workflow e2e-payments): the wallet library is swapped for src/e2e/wallet-e2e.ts, a
// local devnet keypair that signs at once. Normal and release builds never set it, so they never bundle that file.
if (process.env.DENTRO_E2E === '1') {
  const shim = path.join(__dirname, 'src', 'e2e', 'wallet-e2e.ts')
  const next = uniwindConfig.resolver.resolveRequest
  uniwindConfig.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === '@wallet-ui/react-native-kit' && context.originModulePath !== shim) {
      return { type: 'sourceFile', filePath: shim }
    }
    return next ? next(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform)
  }
  console.warn('DENTRO_E2E=1: TEST build, wallet = local devnet keypair (never release this APK)')
}

module.exports = uniwindConfig
