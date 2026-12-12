// Signs release builds with the upload key from the environment, never the
// debug key the template uses. Without the four variables a release build
// fails instead of shipping a debug-signed APK.
//
//   SNITCHWORD_KEYSTORE        path to the keystore file
//   SNITCHWORD_KEYSTORE_PASSWORD, SNITCHWORD_KEY_ALIAS, SNITCHWORD_KEY_PASSWORD
const { withAppBuildGradle } = require('expo/config-plugins')

const RELEASE = `
        release {
            def env = System.getenv()
            if (env.SNITCHWORD_KEYSTORE) {
                storeFile file(env.SNITCHWORD_KEYSTORE)
                storePassword env.SNITCHWORD_KEYSTORE_PASSWORD
                keyAlias env.SNITCHWORD_KEY_ALIAS
                keyPassword env.SNITCHWORD_KEY_PASSWORD
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents
    if (g.includes('SNITCHWORD_KEYSTORE')) return c
    g = g.replace(/signingConfigs \{/, (m) => `${m}${RELEASE}`)
    g = g.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.release')
    if (!g.includes('signingConfig signingConfigs.release')) throw new Error('release-signing: build.gradle layout changed')
    c.modResults.contents = g
    return c
  })
}
