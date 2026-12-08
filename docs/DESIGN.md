# Tamarin — Design

A collection of calm logic puzzles. The player opens the app, picks a puzzle or the grid of the day, and thinks. Nothing to collect, no currency, no run to lose.

## Principles

- **Few rules.** Each puzzle is explained in four lines at most (`rules` in its `PuzzleDef`).
- **Logic only.** Every grid has one solution and never needs a guess. Difficulty comes from the reasoning required, never from hidden information or time.
- **No punishment.** No lives, no game over, no countdown. A mistake costs stars at most.
- **Hints teach.** A hint shows where to look and says why; a second tap applies it.

## Hub

- **Home**: the daily strip (one grid per puzzle type, the streak of days) and one card per puzzle.
- **Puzzle page**: the daily grid, then numbered grids per difficulty. Grid n opens when grid n − 1 is solved.
- **Play shell**: back, title, pause; the win overlay shows 1 to 3 stars and the time.
- **Stars**: 3 without help, 2 with at most two hints or mistakes, 1 otherwise. « Le nid » counts fruits against the level's par.
- **Daily**: the same grid for everyone on a given date; the difficulty follows the weekday, harder toward the weekend. A day counts for the streak when at least one daily grid is solved.
- An unfinished grid is saved and resumes where it stopped.

## Puzzles

### Sudoku
The classic 9 × 9. Four difficulties by the hardest technique needed: singles (Facile); locked candidates and naked pairs (Moyen); hidden pairs, triples, quads, X-Wing, XY-Wing (Difficile); swordfish, XYZ-Wing, skyscraper, W-Wing, simple colouring (Expert). Givens are symmetric. Notes, automatic notes, cell-first or digit-first input. A wrong digit shows in red and counts as a mistake.

### Le nid
A hexagonal clearing with a tamarin, its nest, rocks, traps and predators. Each turn the player places a fruit on an empty cell or waits. The tamarin then steps toward the nearest fruit, or toward its nest when there is none, and eats what it lands on. Each predator then steps toward the tamarin; predators never cross rocks, traps, fruits or the nest. Reaching the nest wins; a trap or a predator loses, and the turn can be undone. Every move is drawn before it happens. Levels are generated offline and graded by the fewest fruits a solver needs (the par). Four worlds of 12 levels: Le sentier, Les rochers, L'ocelot, La meute.

### Ponts
Islands carry a number. Bridges run horizontally or vertically, at most two between two islands, never crossing. Each island takes exactly its number of bridges and all islands end up connected.

### Binairo
Fill the grid with suns and moons: never three identical in a row, as many of each in every line and column, no two identical lines.

### Picross
The numbers beside each row and column give the lengths of its runs of filled cells, in order. Filling them reveals a picture.

## Art direction

A canopy at night: deep greens, warm gold accents, fireflies. Tokens live in `game/src/ui/theme.css`. Display font Lilita One, text font Baloo 2. Icons are Fluent Emoji; the tamarin is the mascot of the app. Boards are dark panels with soft gold lines; feedback is a short pop, a glow or a haptic tick, never a shake or a flash.
