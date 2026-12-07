# Tamarin — Game design

## Positioning

Market read (December 2026): the two formulas with the strongest "one more run" pull on mobile are the score-builder roguelike (a familiar base game, a rising quota, stacking modifiers) and the tile-chain puzzle RPG, whose 2010 reference is no longer sold and whose successors are straight combat clones. Nobody has joined the two. Tamarin does: the base game is drawing chains of fruit with one thumb, the meta game is building a scoring engine out of totems.

Pillars:
1. **One thumb, portrait, offline.** A branch takes a minute; a run takes 25 to 35 minutes and resumes exactly where it stopped.
2. **A spatial puzzle each move.** The best chain is rarely the longest one once totems care about shape, position, order and kind.
3. **Numbers that explode.** Pulpe × Zeste starts in the hundreds and ends in the millions; the scoring animation is the reward.
4. **A reason to come back every day.** The daily climb (same seed for everyone, one try), 7 troupes × 8 altitudes, unlocks behind achievements, an endless climb past the canopy.

## Vocabulary (French, in the game)

| Term | Meaning |
|---|---|
| **Pulpe** (blue) × **Zeste** (orange) = **nectar** (gold) | additive base × multiplier = points |
| **noix** | currency |
| **Cueillette** | one move: draw and release a chain |
| **Balancer** | throw away up to 5 chosen fruits, new ones fall |
| **verger** | the deck: every fruit tile the player owns |
| **totem** | passive modifier, 5 slots, order matters (left to right) |
| **objet** (Engrais, Greffe, Ruse), **besace** | consumables and their 2-slot pouch |
| **aménagement** | permanent run upgrade bought in the shop |
| **étage**, **branche**, **Prédateur** | a climb is 8 étages of 3 branches; the third is guarded by a predator with a rule twist |
| **troupe** | starting deck (a tamarin species); **altitude** | difficulty level 0–8 |
| **expédition** | a run; **défi du jour** | the daily run |

## Rules

- Board 6×6. The verger starts with 5 kinds × 10 tiles. Tiles fall; the board refills from the bag; when the bag is empty the discard is shuffled back.
- A chain links 3+ adjacent tiles (8 directions) of one kind, without reusing a tile. Dragging back shortens it; releasing with fewer than the minimum cancels.
- Score of a chain of scoring length *n*: Pulpe = 10·(n−2) + Σ tile Pulpe (5, +4 per kind level above 1); Zeste = (n−2) + (kind level −1). Then each tile triggers (its mod, then totems' per-tile effects), then totems score left to right, then the predator. Nectar = ⌊Pulpe × Zeste⌋.
- A branch gives 5 Cueillettes and 3 Balancers to reach the quota. Reaching it ends the branch at once. Out of Cueillettes below the quota: the expedition is lost. A board with no legal chain is redealt for free.
- Reward: 3 / 4 / 6 noix per branch, +1 per Cueillette left, +1 interest per 5 noix held (cap 5), plus totem payouts.
- Shop after every branch: 3 shelf slots (totems, objets), 2 packs, 1 aménagement, reroll 4 noix (+1 each time). Selling returns half the price.
- After étage 8 the climb is won; the player may keep climbing (endless, quotas accelerate).

Exact numbers are in `game/src/core/balance.ts`.

## Fruit mods (special tiles)

Doré (+2 noix), Juteux (+25 Pulpe), Épicé (+3 Zeste), Givré (×1,5 Zeste), Jumeau (counts as 2 in the length), Caméléon (links with anything), Explosif (also collects its 8 neighbours for their Pulpe), Mûrissant (+4 Pulpe forever each time it is chained).

## Totems

Rarity: commun (C, 4–5 noix), peu commun (U, 6–7), rare (R, 8–9), légendaire (L, 12). `art` is a Fluent Emoji name; every totem has its own art.

### Communs
| id | Name | Effect |
|---|---|---|
| gourmand | Gourmand | +4 Zeste |
| pressoir | Pressoir | +40 Pulpe |
| regime | Régime doré | each banane: +1 Zeste (only offered if the verger grows bananes; same rule for the next four) |
| confiture | Confiture | each fraise: +12 Pulpe |
| vendange | Vendange | each raisin: +1 Zeste |
| duvet | Duvet | each kiwi: +12 Pulpe |
| tarte | Tarte | each myrtille: +1 Zeste |
| petit_creux | Petit creux | chain of exactly 3 fruits: +10 Zeste |
| grande_faim | Grande faim | chain of 6+ fruits: +8 Zeste |
| zigzag | Zigzag | +2 Zeste per turn (change of direction) |
| diagonale | Diagonale du fou | +15 Pulpe per diagonal link |
| equerre | Équerre | no diagonal link in the chain: +7 Zeste |
| vertige | Vertige | each fruit of the top row: +25 Pulpe |
| racines | Racines | each fruit of the bottom row: +2 Zeste |
| leve_tot | Lève-tôt | first Cueillette of the branch: +15 Zeste |
| econome | Économe | +3 Zeste per Balancer left |
| nerveux | Nerveux | +30 Pulpe per Balancer used in this branch |
| tirelire | Tirelire | +1 Zeste per 3 noix held |
| glaneur | Glaneur | +1 noix per chain of 5+ fruits |
| radin | Radin | +3 noix at the end of each branch |
| balancoire | Balançoire | +1 Balancer per branch |
| parasite | Parasite | +14 Zeste; loses 2 Zeste at the end of each branch and leaves at 0 |
| jardinier | Jardinier | at the start of each branch, one random fruit of the board becomes Juteux forever |
| sprint | Sprint | +3 Zeste per Cueillette left after this one |
| grand_ecart | Grand écart | chain touching both the left and the right edge: +12 Zeste |
| collier | Collier | +20 Pulpe per special fruit (with a mod) in the chain |

### Peu communs
| id | Name | Effect |
|---|---|---|
| glouton | Glouton | gains +1 Zeste forever on each chain of 6+ fruits |
| rafle | Rafle | the chain takes every fruit of its kind on the board: ×3 Zeste |
| petite_main | Petite main | chains of 2 fruits are allowed |
| roulette | Coup de chance | 1 chance in 3: ×3 Zeste |
| metronome | Métronome | same number of fruits as the previous chain of the branch: ×2 Zeste |
| escalier | Escalier | more fruits than the previous chain of the branch: ×1,5 Zeste |
| fil_a_plomb | Fil à plomb | straight line of 4+ fruits: ×2,5 Zeste |
| liane | Liane | loop (6+ fruits, the last touches the first): ×2,5 Zeste |
| quatre_coins | Quatre coins | chain touching one corner of the board: ×1,5 Zeste; two corners or more: ×3 Zeste |
| funambule | Funambule | chain entirely on the edges of the board: ×2,5 Zeste |
| dernier_souffle | Dernier souffle | last Cueillette of the branch: ×3 Zeste |
| premier_de_cordee | Premier de cordée | the first fruit of the chain counts 2 more times |
| chercheur_dor | Chercheur d’or | each Doré fruit: +2 noix more and +20 Pulpe |
| sommelier | Sommelier | Épicé and Givré fruits count one more time |
| bonsai | Bonsaï | +1 Zeste per fruit the verger has under 60 |
| verger_geant | Forêt primaire | +2 Pulpe per fruit in the verger |
| botaniste | Botaniste | after each Prédateur, the most picked kind of the expedition gains 1 level |
| recycleur | Recycleur | each fruit thrown by a Balancer adds +6 Pulpe to the next chain |
| acrobate | Acrobate | +1 Cueillette, −1 Balancer per branch |
| rentier | Rentier | interest cap +5 |
| marchand | Marchand | rerolls cost 2 noix less |
| collectionneur | Lanceur | gains +5 Pulpe forever on each Balancer used |
| arc_en_ciel | Palette | ×0,5 Zeste more per different kind already picked in this branch (starts at ×1) |
| idee_fixe | Idée fixe | ×0,4 Zeste more per consecutive Cueillette of the same kind (back to ×1 when the kind changes) |
| artificier | Artificier | each fruit taken by an explosion: +2 Zeste |
| jumelles | Jumelles | each Jumeau fruit: ×1,3 Zeste |
| pique_nique | Pique-nique | chain of exactly 5 fruits: +60 Pulpe and +5 Zeste |

### Rares
| id | Name | Effect |
|---|---|---|
| echo | Écho | the last fruit of the chain counts 2 more times |
| greffon | Greffon | two kinds (drawn when the totem appears) link with each other |
| saut_de_puce | Saut de puce | once per chain, the chain may hop over one fruit |
| tout_ou_rien | Tout ou rien | ×3 Zeste; −2 Cueillettes per branch |
| fruit_defendu | Fruit défendu | ×3 Zeste, except for chains of one kind drawn at the start of each branch |
| vieux_sage | Vieux sage | gains ×0,25 Zeste forever per Prédateur repelled (starts at ×1) |
| boa | Appétit d’ogre | ×0,15 Zeste more per fruit of the chain beyond the 4th |
| pollinisation | Pollinisation | at the end of each branch, 2 random fruits of the verger take the kind most picked during it, forever |
| alchimiste | Alchimiste | at the end of each branch, one random plain fruit of the verger gains a random mod |
| horloger | Horloger | every 3rd chain: ×4 Zeste (shows its count) |
| usurier | Usurier | ×0,05 Zeste more per noix held (max ×3) |

### Légendaires
| id | Name | Effect |
|---|---|---|
| miroir | Miroir d’eau | copies the totem on its right |
| arbre_monde | Arbre-monde | each fruit picked: +3 Zeste |
| eclipse | Éclipse | every chain counts 3 more fruits |
| roi_jungle | Roi de la jungle | ×1,25 Zeste per totem on its left |
| corne | Corne d’abondance | +1 Cueillette, +1 Balancer, +1 objet slot |

About a third of the totems (every légendaire, most rares, a few peu communs) are locked behind achievements at first.

## Prédateurs

| id | Name | Rule |
|---|---|---|
| ocelot | Ocelot | diagonal links are forbidden |
| toucan | Toucan voleur | the most common kind of the verger gives no Pulpe and no tile effect |
| fourmis | Fourmis légionnaires | after each Cueillette, 2 fruits rot (cannot be linked) |
| caiman | Caïman | the bottom row is under water (locked) |
| harpie | Harpie féroce | one Cueillette less |
| anaconda | Anaconda | chains of fewer than 5 fruits score half (×0,5 Zeste) |
| paresseux | Paresseux | no Balancer |
| hurleur | Singe hurleur | each Cueillette, one totem (drawn at random, shown before the move) is silent |
| chauve_souris | Chauve-souris | fruit mods lose their effects |
| pecari | Pécari | the board shrinks to 5×5 |
| mygale | Mygale | 5 fruits are caught in its web (locked); the web moves after each Cueillette |
| grenouille | Dendrobate | the first fruit of each chain is poisoned: removed from the verger forever |
| jaguar | Jaguar | a chain with fewer fruits than the previous one scores half |
| **braconnier** (final) | Le Braconnier | the same kind cannot be picked twice in a row |
| **deforestation** (final) | La Déforestation | after each Cueillette the leftmost standing column is razed (locked), up to 3 columns |
| **secheresse** (final) | La Grande Sécheresse | every kind scores as level 1 |

## Objets

- **Engrais** (one per kind, 3 noix): the kind gains 1 level.
- **Ruses** (used during a branch): Tornade (redeal the board), Sablier (+1 Cueillette for this branch), Lance-pierre (+2 Balancers for this branch), Sève dorée (the next chain scores double).
- **Greffes**: Bouture (+3 fruits of a chosen kind), Machette (−4 fruits of a chosen kind), Pinceau (up to 3 board fruits take the kind of the first chosen), Élagage (destroys up to 3 chosen board fruits forever), Clonage (adds 2 copies of a chosen board fruit to the verger), and one mod applicator per mod (Dorure ×2 fruits, Arrosoir/Juteux ×3, Piment/Épicé ×2, Glaçon/Givré ×1, Jumelage/Jumeau ×2, Pétard/Explosif ×1, Mue/Caméléon ×1, Graine/Mûrissant ×2).

## Aménagements

Hamac (+1 Cueillette, 10), Hamac double (+1 more, needs Hamac, 16), Catapulte (+1 Balancer, 8), Autel (+1 totem slot, 14), Grand autel (+1 more, needs Autel, 20), Grande besace (+1 objet slot, 6), Étal élargi (+1 shelf slot, 8), Grand panier (Balancer up to 7 fruits, 6), Coffre-fort (interest cap 10, 8), Bon de réduction (everything costs 1 noix less, 10), Relance offerte (first reroll of each shop is free, 6).

## Troupes

| id | Name (species) | Start | Unlock |
|---|---|---|---|
| empereur | Tamarins empereurs (*Saguinus imperator*) | standard | — |
| lion_dore | Tamarins-lions dorés (*Leontopithecus rosalia*) | +10 noix, 3 random fruits are Dorés, interest cap 8 | win a climb |
| pinche | Pinchés à crête blanche (*Saguinus oedipus*) | 4 kinds × 12 fruits, 4 Cueillettes per branch | reach étage 5 |
| mains_dorees | Tamarins à mains dorées (*Saguinus midas*) | +2 Balancers, Balancer up to 7 fruits, 4 totem slots | use 100 Balancers in total |
| bicolore | Tamarins bicolores (*Saguinus bicolor*) | 6 kinds × 8 fruits, every kind starts at level 2 | win at altitude 2 |
| goeldi | Tamarins de Goeldi (*Callimico goeldii*) | 7×7 board, 5 kinds × 14 fruits, quotas +30 % | make a chain of 12+ fruits |
| moustaches | Tamarins à moustaches (*Saguinus mystax*) | 7 totem slots, starts with 1 random commun totem, everything costs 1 noix more | hold 5 totems at once |

## Altitudes (cumulative)

1 quotas +15 % · 2 branch reward −1 noix · 3 Prédateur quotas +25 % · 4 everything costs 1 noix more · 5 one Balancer less · 6 interest cap 3 · 7 quotas +20 % more · 8 one totem slot less. Winning altitude N with a troupe unlocks N+1 for it.

## Daily challenge

Seed `daily-YYYY-MM-DD` (local date), troupe and altitude drawn from the seed among all troupes (locked ones included) and altitudes 0–3. One attempt per day; the result (étage reached, best chain, won or not) is kept in a calendar; consecutive days played make a streak.

## Screens

Home (logo, Continuer / Nouvelle expédition / Défi du jour / Collection / Réglages) → troupe and altitude choice → **Map** (the 3 branches of the étage, the predator and its rule) → **Branch** → **Reward** → **Shop** → Map … → Victory or Defeat summary. Collection: totems, predators, objets, troupes (silhouettes until met), achievements, statistics. Settings: sound, music, vibrations, fast animations, and the update block (installed build, "Rechercher une mise à jour", progress, install), identical in behaviour to the owner's other apps: quiet check when the app opens, banner when a build is available with "Mettre à jour" / "Plus tard".

### Branch screen layout (portrait, top to bottom)
1. Top bar: étage and branch, noix, menu.
2. Quota bar: nectar / quota; the predator and its rule when there is one.
3. Score line: `Pulpe × Zeste` with the chain label; live preview while drawing, the animated count while scoring.
4. Totem row: 5+ cards; tap for the rules text, long-press and drag to reorder.
5. The board.
6. Bottom bar: Cueillettes left (pips), Balancer button with its count, the besace, the verger button (composition of the deck, kind levels).

### Feel
- Drawing: each linked fruit lifts, glows in its colour and plays the next note of a pentatonic scale; a soft trail joins them; a light haptic tick per fruit.
- Scoring: fruits pop one by one along the chain (accelerating), their Pulpe flies into the blue counter; totems bump when they trigger, with their effect floating above; multipliers hit harder (shake scaled to the size of the number); the nectar rolls into the quota bar. A tap skips to the result.
- Then the fruits fall with a small bounce. Nothing blocks input longer than needed.

## Art direction

The canopy at night: deep greens (`theme.css`), warm paper-white text, gold for noix and nectar, blue Pulpe, orange Zeste. Fruits and icons are Fluent Emoji 3D renders (MIT), the only saturated objects on screen. Titles in Lilita One, text in Baloo 2. Panels are dark glass with a thin warm outline and a hard drop shadow (toy-like, tactile). Rarity colours: grey-green, blue, violet, gold.

## Audio

Synthesised (WebAudio, no files): marimba/kalimba plucks on a pentatonic scale for links and tile scores, wood knocks for totems, a low drum and shaker for multipliers, soft night ambience and a sparse generative melody for music. Everything stays quiet and short; nothing harsh.
