# Tamarin

A solo, offline collection of calm logic puzzles for Android. Few rules, no timer pressure, one new grid of each type every day. The game is in French.

- **Sudoku**: unique-solution grids in four difficulties graded by the techniques they need, notes, hints that explain the technique.
- **Le nid**: a turn-based puzzle on a hexagonal clearing. The tamarin walks to the nearest fruit, predators walk to the tamarin; place as few fruits as possible to bring it home.
- **Ponts**: link every island with the number of bridges it asks for.
- **Binairo**: suns and moons, never three in a row, as many of each per line.
- **Picross**: the numbers on each line draw a picture.

No account, no server, no ads. The only network access is the self-update check against this repository's `latest` release.

## Install

Download `tamarin.apk` from the [latest release](https://github.com/KrustyLeBot/Tamarin/releases/tag/latest) and open it on the phone. Later builds install from inside the game (banner on the home screen, or Réglages → Rechercher une mise à jour).

## Project layout

| Path | Content |
|---|---|
| `game/` | The game: Vite + Svelte 5 + TypeScript. `src/hub` is the contract shared by the puzzles, `src/puzzles/<id>` one puzzle each (generator, solver, hints, board), `src/ui` the hub screens. |
| `app/` | The Android shell: a WebView hosting the built game, plus saves, haptics and the self-updater. |
| `docs/DESIGN.md` | The puzzles and their rules, the hub, art direction. |
| `docs/RELEASE.md` | CI, signing key, release and auto-update. |
| `scripts/` | Asset generation: launcher icons, tamarin portraits, Fluent Emoji download. |

## Develop

```bash
cd game
npm ci
npm run dev      # the game in a browser, http://127.0.0.1:5173/?debug
npm test         # generators, solvers and progression tests
npm run check    # type-check
```

Build the APK locally (needs the Android SDK):

```bash
cd game && npm run build && cd ..
./gradlew :app:assembleDebug
```

Every push to `main` builds, signs and publishes the APK as the rolling release `latest`.

## Credits

Fruit and icon art: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT). Fonts: Baloo 2 and Lilita One (SIL Open Font License).
