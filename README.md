# Tamarin

A solo, offline roguelike score-builder for Android. You never move your tamarins: you place one fruit a day on a hexagonal clearing, and each tamarin follows a fixed, visible rule of greed toward the nearest ripe fruit. Fruits ripen at different speeds; time them so the troupe eats together and the festin multiplies. The game is in French.

- **A climb** is 8 étages of 3 branches; the third branch of each étage is guarded by a predator that bends the rules or stalks the troupe.
- **A festin** scores Pulpe × Zeste, and Zeste grows with the number of tamarins eating that day. Totems, fruit mods and fertilisers feed the two numbers.
- **Every day** a seeded daily climb, 7 troupes of tamarins, 8 altitudes of difficulty, achievements that unlock new totems, and an endless climb past the canopy.

No account, no server, no ads. The only network access is the self-update check against this repository's `latest` release.

## Install

Download `tamarin.apk` from the [latest release](https://github.com/KrustyLeBot/Tamarin/releases/tag/latest) and open it on the phone. Later builds install from inside the game (banner on the home screen, or Réglages → Rechercher une mise à jour).

## Project layout

| Path | Content |
|---|---|
| `game/` | The game: Vite + Svelte 5 + TypeScript. `src/core` is the deterministic rules engine (hex clearing, movement, festin scoring), `src/content` the data (totems, predators, items, troupes), `src/ui` the screens. |
| `app/` | The Android shell: a WebView hosting the built game, plus saves, haptics and the self-updater. |
| `docs/DESIGN.md` | The game design: rules, content tables, art and audio direction. |
| `docs/RELEASE.md` | CI, signing key, release and auto-update. |
| `scripts/` | Asset generation: launcher icons, tamarin portraits, Fluent Emoji download. |

## Develop

```bash
cd game
npm ci
npm run dev      # the game in a browser, http://127.0.0.1:5173/?debug
npm test         # rules, content and progression tests
npm run check    # type-check
npm run sim      # balance simulator
```

Build the APK locally (needs the Android SDK):

```bash
cd game && npm run build && cd ..
./gradlew :app:assembleDebug
```

Every push to `main` builds, signs and publishes the APK as the rolling release `latest`.

## Credits

Fruit and icon art: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT). Fonts: Baloo 2 and Lilita One (SIL Open Font License).
