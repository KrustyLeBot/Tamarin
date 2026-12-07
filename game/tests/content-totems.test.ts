import { describe, expect, it } from 'vitest';
import { act, resolveRules, totemDef, validatePath, type RunState } from '../src/core';
import { ALL_B, base, boardFrom, cell, cellsOf, chain, easyQuota, expectScore, hugeQuota, line, score, start } from './content-kit';

const fill = (ch: string): string[] => Array(6).fill(ch.repeat(6));

interface Case {
  id: string;
  name: string;
  rows?: string[];
  mods?: Record<number, string>;
  path: number[];
  p: number;
  z: number;
  setup?: (run: RunState) => void;
  totems?: string[];
}

const b3 = base(3);
const b4 = base(4);
const b5 = base(5);
const b6 = base(6);
const LOOP = cellsOf([[1, 1], [1, 2], [1, 3], [2, 3], [2, 2], [2, 1]]);
const ZIGZAG = cellsOf([[3, 0], [3, 1], [3, 2], [2, 2], [2, 3]]);
const DIAG = cellsOf([[1, 1], [2, 2], [3, 3]]);
const lastWas = (length: number) => (run: RunState) => { run.b!.last = { kind: 'banane', count: length, length, score: 1 }; };

// Flat effects share one table: the totem alone on a hand-made board, exact Pulpe and Zeste.
const CASES: Case[] = [
  { id: 'gourmand', name: '+4 Zeste', path: line(2, 0, 3), p: b3.p, z: b3.z + 4 },
  { id: 'pressoir', name: '+40 Pulpe', path: line(2, 0, 3), p: b3.p + 40, z: b3.z },
  { id: 'regime', name: 'bananes', path: line(2, 0, 3), p: b3.p, z: b3.z + 3 },
  { id: 'confiture', name: 'fraises', rows: fill('f'), path: line(2, 0, 3), p: b3.p + 36, z: b3.z },
  { id: 'confiture', name: 'ignores bananes', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'vendange', name: 'raisins', rows: fill('r'), path: line(2, 0, 3), p: b3.p, z: b3.z + 3 },
  { id: 'duvet', name: 'kiwis', rows: fill('k'), path: line(2, 0, 3), p: b3.p + 36, z: b3.z },
  { id: 'tarte', name: 'myrtilles', rows: fill('m'), path: line(2, 0, 3), p: b3.p, z: b3.z + 3 },
  { id: 'petit_creux', name: '3 fruits', path: line(2, 0, 3), p: b3.p, z: b3.z + 10 },
  { id: 'petit_creux', name: '4 fruits', path: line(2, 0, 4), p: b4.p, z: b4.z },
  { id: 'grande_faim', name: '6 fruits', path: line(2, 0, 6), p: b6.p, z: b6.z + 8 },
  { id: 'grande_faim', name: '5 fruits', path: line(2, 0, 5), p: b5.p, z: b5.z },
  { id: 'zigzag', name: '2 virages', path: ZIGZAG, p: b5.p, z: b5.z + 4 },
  { id: 'diagonale', name: '2 diagonales', path: DIAG, p: b3.p + 30, z: b3.z },
  { id: 'equerre', name: 'sans diagonale', path: line(2, 0, 3), p: b3.p, z: b3.z + 7 },
  { id: 'equerre', name: 'avec diagonale', path: DIAG, p: b3.p, z: b3.z },
  { id: 'vertige', name: 'rangée du haut', path: line(0, 0, 3), p: b3.p + 75, z: b3.z },
  { id: 'vertige', name: 'ailleurs', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'racines', name: 'rangée du bas', path: line(5, 0, 3), p: b3.p, z: b3.z + 6 },
  { id: 'racines', name: 'ailleurs', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'leve_tot', name: 'première Cueillette', path: line(2, 0, 3), p: b3.p, z: b3.z + 15 },
  { id: 'leve_tot', name: 'plus tard', path: line(2, 0, 3), p: b3.p, z: b3.z, setup: (r) => { r.b!.moveIndex = 1; } },
  { id: 'econome', name: '3 Balancers', path: line(2, 0, 3), p: b3.p, z: b3.z + 9 },
  { id: 'econome', name: '1 Balancer', path: line(2, 0, 3), p: b3.p, z: b3.z + 3, setup: (r) => { r.b!.tossesLeft = 1; } },
  { id: 'nerveux', name: '2 utilisés', path: line(2, 0, 3), p: b3.p + 60, z: b3.z, setup: (r) => { r.b!.tossesUsed = 2; } },
  { id: 'tirelire', name: '9 noix', path: line(2, 0, 3), p: b3.p, z: b3.z + 3, setup: (r) => { r.noix = 9; } },
  { id: 'sprint', name: '4 restantes', path: line(2, 0, 3), p: b3.p, z: b3.z + 12 },
  { id: 'grand_ecart', name: 'bord à bord', path: line(2, 0, 6), p: b6.p, z: b6.z + 12 },
  { id: 'grand_ecart', name: 'un seul bord', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'collier', name: '2 fruits spéciaux', path: line(2, 0, 3), mods: { [cell(2, 0)]: 'juteux', [cell(2, 1)]: 'juteux' }, p: b3.p + 50 + 40, z: b3.z },
  { id: 'rafle', name: 'tout le type', rows: ['......', '......', 'fff...', '......', '......', '......'], path: line(2, 0, 3), p: 25, z: 3 },
  { id: 'rafle', name: 'il en reste', rows: ['......', '......', 'fff...', '......', '.....f', '......'], path: line(2, 0, 3), p: 25, z: 1 },
  { id: 'metronome', name: 'même longueur', path: line(2, 0, 3), p: b3.p, z: b3.z * 2, setup: lastWas(3) },
  { id: 'metronome', name: 'longueur différente', path: line(2, 0, 4), p: b4.p, z: b4.z, setup: lastWas(3) },
  { id: 'metronome', name: 'première chaîne', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'escalier', name: 'plus long', path: line(2, 0, 4), p: b4.p, z: b4.z * 1.5, setup: lastWas(3) },
  { id: 'escalier', name: 'pas plus long', path: line(2, 0, 3), p: b3.p, z: b3.z, setup: lastWas(3) },
  { id: 'fil_a_plomb', name: 'ligne droite', path: line(2, 0, 4), p: b4.p, z: b4.z * 2.5 },
  { id: 'fil_a_plomb', name: 'ligne brisée', path: cellsOf([[2, 0], [2, 1], [3, 2], [3, 3]]), p: b4.p, z: b4.z },
  { id: 'liane', name: 'boucle', path: LOOP, p: b6.p, z: b6.z * 2.5 },
  { id: 'liane', name: 'ligne', path: line(2, 0, 6), p: b6.p, z: b6.z },
  { id: 'quatre_coins', name: '1 coin', path: line(0, 0, 3), p: b3.p, z: 1.5 },
  { id: 'quatre_coins', name: '2 coins', path: line(0, 0, 6), p: b6.p, z: b6.z * 3 },
  { id: 'funambule', name: 'sur le bord', path: line(0, 0, 3), p: b3.p, z: 2.5 },
  { id: 'funambule', name: 'au milieu', path: line(2, 1, 3), p: b3.p, z: b3.z },
  { id: 'dernier_souffle', name: 'dernière Cueillette', path: line(2, 0, 3), p: b3.p, z: b3.z * 3, setup: (r) => { r.b!.movesLeft = 1; } },
  { id: 'dernier_souffle', name: 'pas la dernière', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'premier_de_cordee', name: 'premier fruit', path: line(2, 0, 3), p: b3.p + 10, z: b3.z },
  { id: 'chercheur_dor', name: 'fruit Doré', path: line(2, 0, 3), mods: { [cell(2, 0)]: 'dore' }, p: b3.p + 20, z: b3.z },
  { id: 'sommelier', name: 'fruit Épicé compté deux fois', path: line(2, 0, 3), mods: { [cell(2, 0)]: 'epice' }, p: b3.p + 5, z: b3.z + 6 },
  { id: 'bonsai', name: 'verger de départ (50)', path: line(2, 0, 3), p: b3.p, z: b3.z + 10 },
  { id: 'bonsai', name: 'verger réduit', path: line(2, 0, 3), p: b3.p, z: b3.z + 15, setup: (r) => { r.deck.length = 45; } },
  { id: 'verger_geant', name: '50 fruits', path: line(2, 0, 3), p: b3.p + 100, z: b3.z },
  { id: 'arc_en_ciel', name: 'rien de cueilli', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'arc_en_ciel', name: '2 types déjà', path: line(2, 0, 3), p: b3.p, z: b3.z * 2, setup: (r) => { r.b!.kindsPlayed = ['banane', 'fraise']; } },
  { id: 'idee_fixe', name: '2 de suite', path: line(2, 0, 3), p: b3.p, z: b3.z * 1.8, setup: (r) => { r.b!.kindsPlayed = ['banane', 'banane']; } },
  { id: 'idee_fixe', name: 'type changé', path: line(2, 0, 3), p: b3.p, z: b3.z, setup: (r) => { r.b!.kindsPlayed = ['banane', 'fraise']; } },
  { id: 'artificier', name: '6 fruits soufflés', path: line(2, 0, 3), mods: { [cell(2, 1)]: 'explosif' }, p: b3.p + 30, z: b3.z + 12 },
  { id: 'jumelles', name: 'un Jumeau', path: line(2, 0, 3), mods: { [cell(2, 0)]: 'jumeau' }, p: b4.p - 5, z: b4.z * 1.3 },
  { id: 'pique_nique', name: '5 fruits', path: line(2, 0, 5), p: b5.p + 60, z: b5.z + 5 },
  { id: 'pique_nique', name: '6 fruits', path: line(2, 0, 6), p: b6.p, z: b6.z },
  { id: 'echo', name: 'dernier fruit', path: line(2, 0, 3), p: b3.p + 10, z: b3.z },
  { id: 'tout_ou_rien', name: '×3', path: line(2, 0, 3), p: b3.p, z: b3.z * 3 },
  { id: 'fruit_defendu', name: 'autre type', path: line(2, 0, 3), p: b3.p, z: b3.z * 3, setup: (r) => { r.totems[0].data.k = 'fraise'; } },
  { id: 'fruit_defendu', name: 'type interdit', path: line(2, 0, 3), p: b3.p, z: b3.z, setup: (r) => { r.totems[0].data.k = 'banane'; } },
  { id: 'vieux_sage', name: 'départ ×1', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'vieux_sage', name: '2 Prédateurs', path: line(2, 0, 3), p: b3.p, z: b3.z * 1.5, setup: (r) => { r.totems[0].data.n = 2; } },
  { id: 'boa', name: '6 fruits', path: line(2, 0, 6), p: b6.p, z: b6.z * (1 + 0.15 * 2) },
  { id: 'boa', name: '4 fruits', path: line(2, 0, 4), p: b4.p, z: b4.z },
  { id: 'usurier', name: '20 noix', path: line(2, 0, 3), p: b3.p, z: b3.z * 2, setup: (r) => { r.noix = 20; } },
  { id: 'usurier', name: 'plafond ×3', path: line(2, 0, 3), p: b3.p, z: b3.z * 3, setup: (r) => { r.noix = 100; } },
  { id: 'horloger', name: '3e chaîne', path: line(2, 0, 3), p: b3.p, z: b3.z * 4, setup: (r) => { r.totems[0].data.n = 2; } },
  { id: 'horloger', name: '1re chaîne', path: line(2, 0, 3), p: b3.p, z: b3.z },
  { id: 'arbre_monde', name: '3 fruits', path: line(2, 0, 3), p: b3.p, z: b3.z + 9 },
  { id: 'eclipse', name: '3 fruits comptent 6', path: line(2, 0, 3), p: b6.p - 15, z: b6.z },
  { id: 'miroir', name: 'copie le totem de droite', totems: ['miroir', 'gourmand'], path: line(2, 0, 3), p: b3.p, z: b3.z + 8 },
  { id: 'roi_jungle', name: '2 totems à gauche', totems: ['gourmand', 'pressoir', 'roi_jungle'], path: line(2, 0, 3), p: b3.p + 40, z: (b3.z + 4) * 1.25 ** 2 },
];

describe('totems: scoring', () => {
  for (const k of CASES) {
    it(`${k.id}: ${k.name}`, () => {
      const run = start({ totems: k.totems ?? [k.id] });
      hugeQuota(run);
      boardFrom(run, k.rows ?? ALL_B, k.mods);
      k.setup?.(run);
      expectScore(run, k.path, k.p, k.z);
    });
  }
});

describe('totems: noix, rules and linking', () => {
  it('glaneur pays 1 noix from 5 fruits', () => {
    const run = start({ totems: ['glaneur'] });
    boardFrom(run, ALL_B);
    expect(score(run, line(2, 0, 5)).noix).toBe(1);
    expect(score(run, line(2, 0, 4)).noix).toBe(0);
  });

  it('chercheur d’or adds 2 noix on top of the Doré fruit', () => {
    const run = start({ totems: ['chercheur_dor'] });
    boardFrom(run, ALL_B, { [cell(2, 0)]: 'dore' });
    expect(score(run, line(2, 0, 3)).noix).toBe(4);
  });

  it('balancoire, acrobate, tout_ou_rien, eclipse and corne change the rules', () => {
    expect(resolveRules(start({ totems: ['balancoire'], map: true }), null).tosses).toBe(4);
    const acro = resolveRules(start({ totems: ['acrobate'], map: true }), null);
    expect([acro.moves, acro.tosses]).toEqual([6, 2]);
    expect(resolveRules(start({ totems: ['tout_ou_rien'], map: true }), null).moves).toBe(3);
    const corne = start({ totems: ['corne'], map: true });
    const r = resolveRules(corne, null);
    expect([r.moves, r.tosses, corne.itemSlots]).toEqual([6, 4, 3]);
    expect(resolveRules(start({ totems: ['eclipse'], map: true }), null).extraLength).toBe(3);
  });

  it('miroir copies the rules of the totem on its right', () => {
    const run = start({ totems: ['miroir', 'balancoire'], map: true });
    expect(resolveRules(run, null).tosses).toBe(5);
  });

  it('petite main allows chains of 2', () => {
    const run = start({ totems: ['petite_main'] });
    hugeQuota(run);
    boardFrom(run, ALL_B);
    expect(validatePath(run, line(2, 0, 2))).toBeNull();
    expectScore(run, line(2, 0, 2), 10, 1);
    const plain = start();
    boardFrom(plain, ALL_B);
    expect(validatePath(plain, line(2, 0, 2))).not.toBeNull();
  });

  it('greffon links its two kinds, saut de puce hops once', () => {
    const run = start({ totems: ['greffon'] });
    run.totems[0].data.a = 'banane';
    run.totems[0].data.b = 'fraise';
    boardFrom(run, ['bbfbbb', ...ALL_B.slice(1)]);
    expect(validatePath(run, line(0, 0, 3))).toBeNull();
    const plain = start();
    boardFrom(plain, ['bbfbbb', ...ALL_B.slice(1)]);
    expect(validatePath(plain, line(0, 0, 3))).not.toBeNull();

    const hop = start({ totems: ['saut_de_puce'] });
    boardFrom(hop, ALL_B);
    const path = [cell(2, 0), cell(2, 2), cell(2, 3)];
    expect(validatePath(hop, path)).toBeNull();
    expect(validatePath(hop, [cell(2, 0), cell(2, 2), cell(2, 4)])).not.toBeNull();
    const none = start();
    boardFrom(none, ALL_B);
    expect(validatePath(none, path)).not.toBeNull();
  });

  it('roulette triggers only with a roll under 1/3 and never in the preview', () => {
    const run = start({ totems: ['roulette'] });
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p, b3.z * 3, () => 0.1);
    expectScore(run, line(2, 0, 3), b3.p, b3.z, () => 0.9);
    expectScore(run, line(2, 0, 3), b3.p, b3.z, null);
  });

  it('economy totems apply on purchase and undo on sale', () => {
    for (const [id, read, bought, sold] of [
      ['rentier', (r: RunState) => r.eco.interestCap, 10, 5],
      ['marchand', (r: RunState) => r.eco.rerollBase, 2, 4],
      ['corne', (r: RunState) => r.itemSlots, 3, 2],
    ] as const) {
      const run = start({ totems: [id], map: true });
      expect(read(run)).toBe(bought);
      expect(read(act(run, { a: 'sellTotem', slot: 0 }).run)).toBe(sold);
    }
  });
});

describe('totems: lifecycle', () => {
  it('glouton grows on chains of 6+', () => {
    let run = start({ totems: ['glouton'] });
    hugeQuota(run);
    boardFrom(run, ALL_B);
    run = chain(run, line(2, 0, 3)).run;
    expect(run.totems[0].data.n).toBe(0);
    boardFrom(run, ALL_B);
    run = chain(run, line(2, 0, 6)).run;
    expect(run.totems[0].data.n).toBe(1);
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p, b3.z + 1);
  });

  it('horloger counts chains and fires on the third', () => {
    let run = start({ totems: ['horloger'] });
    hugeQuota(run);
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      boardFrom(run, ALL_B);
      seen.push(score(run, line(2, 0, 3)).score);
      run = chain(run, line(2, 0, 3)).run;
    }
    expect(seen).toEqual([25, 25, 100]);
    expect(run.totems[0].data.n).toBe(0);
  });

  it('recycleur banks 6 Pulpe per thrown fruit for the next chain only', () => {
    let run = start({ totems: ['recycleur'] });
    hugeQuota(run);
    run = act(run, { a: 'toss', cells: [0, 1] }).run;
    expect(run.totems[0].data.n).toBe(2);
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p + 12, b3.z);
    run = chain(run, line(2, 0, 3)).run;
    expect(run.totems[0].data.n).toBe(0);
  });

  it('lanceur gains 5 Pulpe per Balancer used', () => {
    let run = start({ totems: ['collectionneur'] });
    hugeQuota(run);
    run = act(run, { a: 'toss', cells: [0, 1, 2] }).run;
    run = act(run, { a: 'toss', cells: [3] }).run;
    expect(run.totems[0].data.n).toBe(2);
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p + 10, b3.z);
  });

  it('jardinier makes one board fruit Juteux for good', () => {
    const run = start({ totems: ['jardinier'] });
    const onBoard = run.b!.board.filter((t) => t!.mod === 'juteux');
    expect(onBoard).toHaveLength(1);
    expect(run.deck.filter((t) => t.mod === 'juteux').map((t) => t.id)).toEqual([onBoard[0]!.id]);
  });

  it('radin pays at the end of the branch', () => {
    const run = start({ totems: ['radin'] });
    easyQuota(run);
    boardFrom(run, ALL_B);
    const won = chain(run, line(2, 0, 3)).run;
    expect(won.reward!.lines.find((l) => l.label === 'Radin')!.noix).toBe(3);
  });

  it('parasite fades by 2 per branch and leaves at 0', () => {
    const run = start({ totems: ['parasite'] });
    easyQuota(run);
    boardFrom(run, ALL_B);
    expectScore(run, line(2, 0, 3), b3.p, b3.z + 14);
    expect(chain(run, line(2, 0, 3)).run.totems[0].data.z).toBe(12);
    run.totems[0].data.z = 2;
    const out = chain(run, line(2, 0, 3));
    expect(out.run.totems).toHaveLength(0);
    expect(out.events.some((e) => e.t === 'totemGone')).toBe(true);
  });

  it('botaniste levels the most picked kind after a predator only', () => {
    const run = start({ totems: ['botaniste'] });
    run.stats.kindCounts = { fraise: 9, banane: 2 };
    const def = totemDef('botaniste');
    def.onBranchEnd!(run, run.totems[0], false);
    expect(run.kindLevels.fraise).toBe(1);
    def.onBranchEnd!(run, run.totems[0], true);
    expect(run.kindLevels.fraise).toBe(2);
  });

  it('vieux sage grows per predator repelled, not per plain branch', () => {
    const boss = start({ totems: ['vieux_sage'], boss: 'ocelot' });
    easyQuota(boss);
    boardFrom(boss, ALL_B);
    expect(chain(boss, line(2, 0, 3)).run.totems[0].data.n).toBe(1);
    const plain = start({ totems: ['vieux_sage'] });
    easyQuota(plain);
    boardFrom(plain, ALL_B);
    expect(chain(plain, line(2, 0, 3)).run.totems[0].data.n).toBe(0);
  });

  it('pollinisation turns 2 fruits into the most picked kind', () => {
    const run = start({ totems: ['pollinisation'] });
    easyQuota(run);
    boardFrom(run, ALL_B);
    const before = run.deck.filter((t) => t.kind === 'banane').length;
    const won = chain(run, line(2, 0, 3)).run;
    expect(won.deck.filter((t) => t.kind === 'banane')).toHaveLength(before + 2);
  });

  it('alchimiste gives one plain fruit a mod', () => {
    const run = start({ totems: ['alchimiste'] });
    easyQuota(run);
    boardFrom(run, ALL_B);
    const before = run.deck.filter((t) => t.mod).length;
    const won = chain(run, line(2, 0, 3)).run;
    expect(won.deck.filter((t) => t.mod)).toHaveLength(before + 1);
  });

  it('fruit défendu draws a kind of the verger', () => {
    const run = start({ totems: ['fruit_defendu'] });
    expect(run.kinds).toContain(run.totems[0].data.k);
  });
});
