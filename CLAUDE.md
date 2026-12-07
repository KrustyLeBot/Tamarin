# Tamarin — Developer Reference

Tamarin is a solo, offline roguelike score-builder for Android: place one fruit a day on a hexagonal clearing, let the tamarins follow their fixed greed, time the ripening so they feast together, beat rising quotas, build synergies with totems. The game is a web app (`game/`) hosted in a thin Android WebView shell (`app/`). Game text is French; code, comments, commits and docs are English.

## Layout

```
game/                 Vite + Svelte 5 (runes) + TypeScript: the whole game
  src/core/           rules engine: pure, deterministic, no DOM (types, hex, field, scoring, run, shop, ops, rng, balance)
  src/content/        data: kinds, mods, totems, predators, items, upgrades, troupes, altitudes, achievements
  src/meta/           profile, unlocks, daily challenge, statistics
  src/state/          Svelte stores binding engine + profile + platform to the UI
  src/ui/             screens and components; theme.css holds the design tokens
  src/audio/          WebAudio synthesiser behind the contract of audio/index.ts
  src/platform/       bridge.ts: the contract with the Android shell (browser fallback included)
  sim/                planning bot (bot.ts) and balance simulator (quick.ts), run with tsx
  tests/              vitest
app/                  Android shell (Kotlin): WebView, self-update, save files, haptics
branding/             logo sources; launcher icons are rendered from them (scripts/make-icons.mjs)
docs/DESIGN.md        the game design: rules, vocabulary, art direction
docs/RELEASE.md       CI, signing key, release, auto-update
```

## Rules of the code base

- **The engine is the single source of truth.** The game only changes through `act(run, action)` in `core/run.ts`, which clones the run and returns `{ run, events }`. The UI never mutates a run; it replays `events` as animation, then shows the new run.
- **Determinism.** All randomness comes from the run's seeded streams (`core/rng.ts`). Never call `Math.random()` or `Date.now()` in `core/` or `content/`: a seed must replay identically (daily challenge, saves, simulator).
- **Scoring hooks are pure** (`onFruit`, `retrigger`, `onFeast`, `fruitScores`, `onScore`): they return effects and never mutate. Random scoring effects must treat `c.rand === null` (the live preview) as "not triggered". State changes belong to lifecycle hooks (`afterDay`, `onBranchEnd`, …).
- **Movement is telegraphed.** `core/field.ts` holds the only rules of tamarin and hunter movement (`planMoves`, `planHunts`); the UI draws them and `previewDay` scores a placement with the same code. Never duplicate a movement rule in the UI.
- **Content is data.** A new totem, predator, item or troupe is one entry in `src/content/`; the engine has no per-content special case. If a hook is missing, add a generic hook to `core/types.ts` and the engine.
- **Fruit cards keep their `id` for the whole run**; permanent changes go through `core/ops.ts` (`editTile`, `addTile`, `destroyTile`) so the deck and the fruits in play (hand, bag, discard, clearing) stay in step.
- **Balance numbers live in `core/balance.ts`** and are justified by the simulator (`npm run sim`), not by intuition.
- **Saves are versioned** (`SAVE_VERSION`, profile `v`): an incompatible change needs a migration; a save that cannot be read is never silently overwritten.
- **Vocabulary** (see docs/DESIGN.md): clairière; jour; mûr; festin; Pulpe × Zeste = nectar; noix; Balancer; Se reposer; verger; totem; Prédateur; étage; branche; troupe; altitude. Keep UI text consistent with it, with correct French accents and typography (« », espaces insécables before : ; ! ?).
- Comments explain why, in one line, only where the code cannot. One concern per file.

## Checks

```bash
cd game
npm test          # vitest: engine, content, meta
npm run check     # svelte-check
npm run build     # production bundle into game/dist
npm run sim       # balance simulator
```

Android: `ANDROID_HOME=/opt/android-sdk ./gradlew :app:assembleDebug` after `npm run build` (the APK embeds `game/dist`). Every push to `main` builds, signs and publishes the APK as the rolling release `latest` (see docs/RELEASE.md).
