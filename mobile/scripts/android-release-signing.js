#!/usr/bin/env node
// Runs after `expo prebuild -p android` (android/ is generated, not committed).
// Makes the release build use the Dentro upload keystore when the CI provides one, so every APK
// is signed with the same key and updates install over each other. Without it, release stays on the
// debug keystore (fine for a throwaway local build).
//
// Env (CI secrets, never committed): ANDROID_KEYSTORE_FILE (path to the PKCS12 keystore),
// ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD (defaults to the store password).
const fs = require('fs')
const path = require('path')

const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle')
let gradle = fs.readFileSync(gradlePath, 'utf8')

if (!process.env.ANDROID_KEYSTORE_FILE) {
  console.log('android-release-signing: no ANDROID_KEYSTORE_FILE, release keeps the debug keystore')
  process.exit(0)
}
if (gradle.includes('signingConfigs.dentroRelease')) {
  console.log('android-release-signing: already patched')
  process.exit(0)
}

const releaseConfig = `
        dentroRelease {
            storeFile file(System.getenv('ANDROID_KEYSTORE_FILE'))
            storeType 'pkcs12'
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword(System.getenv('ANDROID_KEY_PASSWORD') ?: System.getenv('ANDROID_KEYSTORE_PASSWORD'))
        }`

const before = gradle
gradle = gradle.replace(/signingConfigs \{\n/, (m) => m + releaseConfig.slice(1) + '\n')
gradle = gradle.replace(
  /(release \{\n(?:[^\n]*\n)*?\s*)signingConfig signingConfigs\.debug/,
  '$1signingConfig signingConfigs.dentroRelease',
)
if (gradle === before || !gradle.includes('signingConfig signingConfigs.dentroRelease')) {
  console.error('android-release-signing: could not patch android/app/build.gradle (template changed?)')
  process.exit(1)
}
fs.writeFileSync(gradlePath, gradle)
console.log('android-release-signing: release now signed with the Dentro keystore')
