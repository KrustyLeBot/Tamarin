# Tamarin — Game design

## Positioning

The first prototype (draw chains of fruit on a grid) read as a match-3 at first sight, so it was dropped. The current core rests on one idea no well-known game owns: **you never move your units, you feed them.** A troupe of tamarins lives on a small clearing; each day you place one fruit, and every tamarin then follows a visible, fixed rule of greed. Fruits ripen at different speeds, so the game is about timing and placing fruits so that several tamarins eat on the same day: a **festin**. Predators walk the clearing in plain sight and freeze the tamarins they reach.

Around that core sits a score-builder roguelike: a rising quota per branch, totems that bend the scoring, a shop, a verger (the deck of fruits) to improve, troupes and altitudes, a daily seeded climb.

Pillars:
1. **One thumb, portrait, offline.** A branch takes two to four minutes; a run takes 30 to 40 minutes and resumes exactly where it stopped.
2. **Everything is telegraphed.** Movement rules are fixed and drawn as arrows; the preview gives the exact score of any placement. A loss is never a surprise, only a plan that did not fit.
3. **Indirect control.** The player shapes desire, not motion. A fruit is bait, wall and clock at once.
4. **Numbers that explode.** Pulpe × Zeste starts in the tens and ends in the hundreds of thousands; a Grand festin is the reward animation.
5. **A reason to come back every day.** The daily climb (same seed for everyone, one try), troupes × altitudes, unlocks behind achievements, an endless climb.

## Vocabulary (French, in the game)

| Term | Meaning |
|---|---|
| **clairière** | the hexagonal board of a branch (radius 3: 37 cells) |
| **jour** | one turn: place one fruit (or rest), then the day ends |
| **mûr / mûrit dans N jours** | a fruit attracts tamarins only once ripe |
| **festin** | the fruits eaten at the end of one day, named by its number of eaters: Grignotage 1, Festin 2, Grand festin 3, Banquet 4, Bombance 5+ |
| **Pulpe** (blue) × **Zeste** (orange) = **nectar** (gold) | additive base × multiplier = points |
| **noix** | currency |
| **Balancer** | throw the whole hand away and draw a new one (uses no day) |
| **Se reposer** | let a day pass without placing a fruit |
| **verger** | the deck: every fruit card the player owns |
| **totem** | passive modifier, 5 slots, order matters (left to right) |
| **objet** (Engrais, Greffe, Ruse), **besace** | consumables and their 2-slot pouch |
| **aménagement** | permanent run upgrade bought in the shop |
| **étage**, **branche**, **Prédateur** | a climb is 8 étages of 3 branches; the third is guarded by a predator |
| **troupe** | the tamarin species played (changes the rules of the run); **altitude** | difficulty 0–8 |
| **expédition** | a run; **défi du jour** | the daily run |

## Rules

### The clearing
- Hexagonal grid of radius 3 (37 cells, pointy-top) with 4 **rocks** dealt at random away from the center.
- The **troupe**: 3 tamarins start around the center.
- Hand of 3 fruits drawn from the verger (shuffled at the start of each branch; the discard is reshuffled when the bag is empty). The default verger is banane, fraise, raisin, kiwi × 5.

### A day
1. The player places one fruit from the hand on an empty cell (no fruit, rock, tamarin or predator), or rests. Balancer and objets may be used first, at no cost in days.
2. The fruit arrives with its ripening time: banane 0 days (ripe at once), fraise 1, raisin 2, kiwi 3. Slower fruits give more Pulpe (8, 12, 16, 20).
3. **The troupe moves**, tamarin by tamarin in a fixed order. Each one looks for the nearest **ripe** fruit within **2 cells** (ties: more Pulpe, then reading order). Next to it: it jumps on it and eats it. Further: it steps one cell closer (never onto a fruit, rock, tamarin or predator). Sees nothing: it stays. A fruit eaten by an earlier tamarin is gone for the next ones.
4. **Festin**: if anyone ate, it is scored (below).
5. Frozen tamarins count one day down; **predators** move (below).
6. Every unripe fruit ripens by one day. The hand refills.
7. Quota reached: the branch is won at once. Out of days below the quota: the expedition is lost.

A branch lasts **10 days** with **2 Balancers**.

### Scoring a festin
- Zeste starts from the number of eaters: 1 → 1, 2 → 2, 3 → 4, 4 → 7, 5 → 10, +3 per extra eater. +1 Zeste when every eater had the same fruit (2 eaters or more).
- Then each eaten fruit in tamarin order: its Pulpe (kind Pulpe + 6 per kind level above 1 + permanent bonus), its mod, then the totems' per-fruit effects; then the totems' festin effects left to right; then the predator; then one-shot multipliers. Nectar = ⌊Pulpe × Zeste⌋.

### Predators
The third branch of each étage is guarded by a predator with a rule twist. Some put **hunters** on the clearing: a hunter enters from the rim, steps toward the nearest tamarin that is not frozen and, once next to it, pounces: the tamarin is **frozen 2 days** (no move, no meal) and the hunter rests one day. Hunters never cross fruits or rocks, so fruits are also walls. Their next step is drawn as an arrow.

### Economy
- Reward: 3 / 4 / 6 noix per branch, +1 per day left, +1 interest per 5 noix held (cap 5), plus totem payouts.
- Shop after every branch: 3 shelf slots (totems, objets), 2 packs, 1 aménagement, reroll 4 noix (+1 each time). Selling returns half the price.
- After étage 8 the climb is won; the player may keep climbing (endless, quotas accelerate).

Exact numbers are in `game/src/core/balance.ts`, justified by the simulator (`npm run sim`).

### Why it has depth (prototype numbers)
On the base rules, over 20 seeds of one branch: random placement scores 115, a greedy one-day player 168, a two-day planner 227, a three-day planner 281. Triple festins happen on 1 % of a greedy player's days and on 10 % of a three-day planner's. Planning pays, and the best play is out of reach of a one-day reflex.

## Fruits and mods

| Kind | Ripens in | Pulpe |
|---|---|---|
| banane | 0 | 8 |
| fraise | 1 | 12 |
| raisin | 2 | 16 |
| kiwi | 3 | 20 |
| cerise | 0 | 10 |
| myrtille | 1 | 14 |
| orange | 2 | 18 |
| ananas | 4 | 30 |

Mods: Doré (+2 noix when eaten), Juteux (+15 Pulpe), Épicé (+2 Zeste), Givré (×1,5 Zeste), Jumeau (counts as 2 eaters), Caméléon (counts as any kind for the same-fruit bonus), Explosif (when eaten, the fruits next to it ripen at once), Mûrissant (+4 Pulpe forever each time it is eaten), Précoce (ripens 1 day sooner).

## Content

Totems, predators, objets, aménagements, troupes, altitudes and achievements live in `game/src/content/`. Families:

- **Totems** (commun 3–5 noix, peu commun 6–7, rare 8–9, légendaire 12): flat Pulpe/Zeste, per-kind effects, festin size (reward triple festins, or the opposite: lone snacks), timing (first days, last day, rest days), space (rocks, distances, rim or center), economy, rules (sight, hand, days, troupe size, ripening), scaling counters, copy.
- **Predators**: hunters (ocelot, jaguar…), placement twists (rim forbidden, cells next to rocks forbidden), ripening (+1 day), sight, scoring (lone snacks give nothing), thieves (take the best ripe fruit first), rot (unripe fruits rot).
- **Objets**: Engrais (a kind gains a level), Greffes (give a mod to fruits of the hand, for good), Ruses (in-branch effects: ripen everything, more days, remove rocks, next festin ×2…).
- **Troupes**: each changes the rules (number of tamarins, sight, hand, verger, economy).

## Daily challenge

Seed `daily-YYYY-MM-DD` (local date), troupe and altitude drawn from the seed among all troupes (locked ones included) and altitudes 0–3. One attempt per day; the result (étage reached, best festin, won or not) is kept in a calendar; consecutive days played make a streak.

## Screens

Home (logo, Continuer / Nouvelle expédition / Défi du jour / Collection / Réglages) → troupe and altitude choice → **Map** (the 3 branches of the étage, the predator and its rule) → **Branch** → **Reward** → **Shop** → Map … → Victory or Defeat summary. Settings hold the update block, identical in behaviour to the owner's other apps.

### Branch screen layout (portrait, top to bottom)
1. Top bar: étage and branch, noix, menu.
2. Quota bar: nectar / quota; days left; the predator and its rule when there is one.
3. Score line: `Pulpe × Zeste` with the festin label; the exact preview while a placement is chosen, the animated count while scoring.
4. Totem row.
5. The clearing: hex cells, fruits with a ripening ring and day count, tamarins with intent arrows, hunters with their next step.
6. The hand (fruit cards) and the bottom bar: Balancer with its count, Se reposer, the besace, the verger.

### Feel
- Select a fruit card: every legal cell shows the nectar it would give today. Press a cell: ghost fruit, arrows update live, the score line shows the exact festin. Tap again to place.
- End of day: tamarins hop (squash and stretch) and eat with a crunch, scoring flies into the counters, predators prowl, unripe fruits tick down, ripe ones glow. A tap skips to the result.

## Art direction

The canopy at night: deep greens (`theme.css`), warm paper-white text, gold for noix and nectar, blue Pulpe, orange Zeste. Fruits and icons are Fluent Emoji 3D renders (MIT); tamarins are the parametric portraits of `scripts/make-portraits.mjs`. Titles in Lilita One, text in Baloo 2. Panels are dark glass with a thin warm outline and a hard drop shadow. Rarity colours: grey-green, blue, violet, gold.

## Audio

Synthesised (WebAudio, no files): marimba/kalimba plucks on a pentatonic scale, wood knocks for totems, a low drum and shaker for multipliers, soft night ambience and a sparse generative melody.
