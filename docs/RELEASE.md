# Release, signing key, auto-update

## The signing key (one time)

Android only installs an update signed with the same key as the installed app: **never change it**,
never commit it.

```bash
keytool -genkeypair -v -keystore tamarin.jks -alias tamarin \
  -keyalg RSA -keysize 4096 -validity 36500 -storetype JKS
base64 -w0 tamarin.jks > tamarin.jks.b64        # macOS: base64 -i tamarin.jks -o tamarin.jks.b64
```

GitHub → Settings → Environments → `release` (deployment branches: `main` only), secrets:

| Secret | Value |
|---|---|
| `TAMARIN_KEYSTORE_BASE64` | content of `tamarin.jks.b64` |
| `TAMARIN_KEYSTORE_PASSWORD` | keystore password |
| `TAMARIN_KEY_PASSWORD` | key password (the same if keytool's default was kept) |

The key alias is fixed to `tamarin` in the workflow. Keep `tamarin.jks` and both passwords somewhere
safe (password manager): losing them means uninstalling the app to install a build signed with a new key.

## The web bundle inside the APK

The game lives in `game/` (Vite + Svelte). Gradle never runs npm: build the game first, then Gradle
packs `game/dist` as `assets/www` (task `:app:syncWeb`, wired into every variant's asset merge). If
`game/dist/index.html` is missing the build fails with a message saying so. The app loads
`https://appassets.androidplatform.net/assets/www/index.html` through `WebViewAssetLoader`.

## Local build

```bash
cd game && npm ci && npm test && npm run check && npm run build && cd ..
export ANDROID_HOME=/path/to/android-sdk          # platforms;android-35, build-tools;35.0.0
./gradlew :app:assembleDebug                      # or :app:assembleRelease
```

Without the `TAMARIN_*` variables the release build is signed with the debug key (fine locally, never
published). To sign locally set `TAMARIN_KEYSTORE` (path), `TAMARIN_KEYSTORE_PASSWORD`,
`TAMARIN_KEY_PASSWORD` and optionally `TAMARIN_KEY_ALIAS` (default `tamarin`).

## CI

`.github/workflows/build-apk.yml`: game tests, type check and build with Node 22, then
`assembleRelease` signed with the key above, upload as an artifact (`tamarin-build-N`), then the
rolling `latest` release (deleted and recreated, title `Tamarin build N`, N = run number =
versionCode). On `main` a missing key fails the build; pull requests never see the key and never publish.

## Auto-update

`suite/SuiteUpdater` reads the `latest` release of `KrustyLeBot/Tamarin`, compares its build number
with the installed versionCode, downloads the APK (size and SHA-256 checked, package name verified) and
opens Android's installer. The game shows the banner through `NativeBridge` (`getUpdateState`,
`updateAction`, `window.__tamarinUpdate`).
