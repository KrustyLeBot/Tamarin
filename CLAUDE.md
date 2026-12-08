# Tamarin — Developer Reference

Tamarin is a solo, offline collection of calm logic puzzles for Android: a hub, one module per puzzle type, one daily grid per type and a streak. The game is a web app (`game/`) hosted in a thin Android WebView shell (`app/`). Game text is French; code, comments, commits and docs are English.

## Layout

```
game/                 Vite + Svelte 5 (runes) + TypeScript: the whole game
  src/hub/            types.ts: the contract every puzzle implements; rng.ts: seeded randomness; harness.ts (dev only)
  src/puzzles/<id>/   one puzzle: generator, solver, hints, Play component; index.ts default-exports its PuzzleDef
  src/puzzles/index.ts  the registry (order of the home screen)
  src/meta/           profile (progress, saves, daily, settings), streak
  src/state/          Svelte stores binding the hub, the profile and the platform to the UI
  src/ui/             hub screens (Home, PuzzlePage, PlayShell, Réglages) and components; theme.css holds the design tokens
  src/audio/          WebAudio synthesiser behind the contract of audio/index.ts
  src/platform/       bridge.ts: the contract with the Android shell (browser fallback included)
  scripts/            gen-levels.ts: offline generator of the levels of « Le nid »
  tests/              vitest
app/                  Android shell (Kotlin): WebView, self-update, save files, haptics
branding/             logo sources; launcher icons are rendered from them (scripts/make-icons.mjs)
docs/DESIGN.md        the puzzles and their rules, the hub, art direction
docs/RELEASE.md       CI, signing key, release, auto-update
```

## Rules of the code base

- **A puzzle is a module behind `PuzzleDef`** (`src/hub/types.ts`). The hub knows nothing about a puzzle's rules and a puzzle knows nothing about the hub: it receives `seed`, `difficulty`, `saved`, `paused`, and calls `onsave(snapshot)` and `ondone(result)`. No header, pause or win screen inside a module; the shell owns them.
- **A seed gives one grid, always.** Generation uses `makeRand(seed)` only: never `Math.random()` or `Date.now()` in a generator. `levelSeed` and `dailySeed` build the seeds; changing a generator changes every player's grids, daily included.
- **Every grid has a unique solution reachable by logic.** A generator keeps a grid only when its logical solver finishes it, and grades it by the hardest technique needed. Hints come from that same solver: they name the technique and never reveal a cell without a reason.
- **« Le nid » ships pre-generated levels** (`src/puzzles/nid/levels.json`, built by `npm run levels`, minutes of search). `rules.ts` is the only place where the tamarin and the predators move; the UI draws `intent()` and the solver calls `step()`.
- **Snapshots are plain JSON** and belong to the module that wrote them; a module must accept `saved: null` and ignore a snapshot it cannot read.
- **The profile is versioned** (`v`): an incompatible change needs a migration; a profile that cannot be read is copied aside and never overwritten.
- French UI text with correct accents and typography (« », non-breaking spaces before : ; ! ?).
- Comments explain why, in one line, only where the code cannot. One concern per file.

## Adding a puzzle

Create `src/puzzles/<id>/` with an `index.ts` default-exporting a `PuzzleDef`, add it to `src/puzzles/index.ts`, add `tests/<id>*.test.ts` (unique solution, grade and determinism over at least 30 seeds per difficulty). Try it alone at `/harness.html?puzzle=<id>&d=<difficulty>&n=0` with `npm run dev`.

## Checks

```bash
cd game
npx tsc -p .      # type-check, tests and scripts included
npm run check     # svelte-check
npm test          # vitest
npm run build     # production bundle into game/dist
```

Android: `ANDROID_HOME=/opt/android-sdk ./gradlew :app:assembleDebug` after `npm run build` (the APK embeds `game/dist`). Every push to `main` builds, signs and publishes the APK as the rolling release `latest` (see docs/RELEASE.md).
