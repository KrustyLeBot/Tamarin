import { describe, expect, it } from 'vitest';
import { REG, makeTotem, type RunState } from '../src/core';
import { stream } from '../src/core/rng';
import { start } from './content-kit';

// Lazy glob: only the file names are read.
const FILES = new Set(Object.keys(import.meta.glob('../public/art/*')));
const hasArt = (key: string): boolean => FILES.has(`../public/art/${key}.${key.startsWith('troupe_') ? 'svg' : 'png'}`);

const COST: Record<string, [number, number]> = { commun: [4, 5], peu_commun: [6, 7], rare: [8, 9], legendaire: [12, 12] };

describe('content: registry', () => {
  it('has the full designed content', () => {
    expect(REG.totems.size).toBe(69);
    const byRarity: Record<string, number> = {};
    for (const t of REG.totems.values()) byRarity[t.rarity] = (byRarity[t.rarity] ?? 0) + 1;
    expect(byRarity).toEqual({ commun: 26, peu_commun: 27, rare: 11, legendaire: 5 });
    expect([...REG.bosses.values()].filter((b) => !b.final)).toHaveLength(13);
    expect([...REG.bosses.values()].filter((b) => b.final)).toHaveLength(3);
    expect(REG.items.size).toBe(25);
    expect(REG.upgrades.size).toBe(11);
    expect(REG.packs.size).toBe(4);
    expect(REG.troupes.size).toBe(7);
    expect(REG.altitudes).toHaveLength(8);
    expect(REG.achievements.size).toBeGreaterThanOrEqual(40);
    expect(REG.achievements.size).toBeLessThanOrEqual(50);
    expect([...REG.achievements.values()].filter((a) => a.secret).length).toBeGreaterThanOrEqual(3);
  });

  it('every kind totem names a registered kind', () => {
    for (const t of REG.totems.values()) if (t.kind) expect(REG.kinds.has(t.kind)).toBe(true);
    expect([...REG.totems.values()].filter((t) => t.kind).map((t) => t.kind).sort()).toEqual(['banane', 'fraise', 'kiwi', 'myrtille', 'raisin']);
  });

  it('keeps totem costs within their rarity range', () => {
    for (const t of REG.totems.values()) {
      const [lo, hi] = COST[t.rarity];
      expect(t.cost, t.id).toBeGreaterThanOrEqual(lo);
      expect(t.cost, t.id).toBeLessThanOrEqual(hi);
    }
  });

  it('locks about a third of the totems: every légendaire, most rares, a few peu communs, no commun', () => {
    const locked = [...REG.totems.values()].filter((t) => t.unlock);
    expect(locked.filter((t) => t.rarity === 'legendaire')).toHaveLength(5);
    expect(locked.filter((t) => t.rarity === 'rare').length).toBeGreaterThanOrEqual(7);
    expect(locked.filter((t) => t.rarity === 'commun')).toHaveLength(0);
    expect(locked.length / REG.totems.size).toBeGreaterThan(0.25);
    expect(locked.length / REG.totems.size).toBeLessThan(0.4);
  });

  it('every unlock id is an achievement', () => {
    for (const d of [...REG.totems.values(), ...REG.troupes.values()]) {
      if (d.unlock) expect(REG.achievements.has(d.unlock), `${d.id} -> ${d.unlock}`).toBe(true);
    }
    expect([...REG.troupes.values()].filter((t) => t.unlock).map((t) => t.id).sort()).toEqual(['bicolore', 'goeldi', 'lion_dore', 'mains_dorees', 'moustaches', 'pinche']);
  });

  it('every achievement test returns false on an empty check', async () => {
    const { defaultProfile } = await import('../src/meta/profile');
    for (const a of REG.achievements.values()) {
      expect(a.test({ profile: defaultProfile(), run: null, events: [], ended: null }), a.id).toBe(false);
    }
  });
});

describe('content: texts', () => {
  const run: RunState = start({ map: true });
  const rand = stream(run.rng, 'misc');

  const texts: [string, string][] = [];
  for (const t of REG.totems.values()) texts.push([`totem ${t.id}`, t.name], [`totem ${t.id}`, t.desc]);
  for (const d of REG.bosses.values()) texts.push([`boss ${d.id}`, d.name], [`boss ${d.id}`, d.desc]);
  for (const d of REG.items.values()) texts.push([`item ${d.id}`, d.name], [`item ${d.id}`, d.desc]);
  for (const d of REG.upgrades.values()) texts.push([`upgrade ${d.id}`, d.name], [`upgrade ${d.id}`, d.desc]);
  for (const d of REG.packs.values()) texts.push([`pack ${d.id}`, d.name], [`pack ${d.id}`, d.desc]);
  for (const d of REG.troupes.values()) texts.push([`troupe ${d.id}`, d.name], [`troupe ${d.id}`, d.desc]);
  for (const d of REG.achievements.values()) texts.push([`achievement ${d.id}`, d.name], [`achievement ${d.id}`, d.desc]);
  REG.altitudes.forEach((d, i) => texts.push([`altitude ${i + 1}`, d.desc]));

  it('provides every placeholder of a totem description', () => {
    for (const def of REG.totems.values()) {
      const inst = makeTotem(run, def.id, rand);
      const names = [...def.desc.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const vars = def.vars?.(inst, run) ?? {};
      for (const n of names) expect(vars, `${def.id}.${n}`).toHaveProperty(n);
      if (def.vars) expect(names.length, `${def.id} has unused vars`).toBeGreaterThan(0);
    }
  });

  it('follows the French typography', () => {
    for (const [who, text] of texts) {
      expect(text, who).not.toMatch(/ [:;!?»%]/);
      expect(text, who).not.toMatch(/« /);
      expect(text, who).not.toMatch(/[^\s  ][:;!?]( |$)/);
      expect(text, who).not.toContain("'");
      expect(text, who).not.toMatch(/\d\.\d/);
      expect((text.match(/\*\*/g) ?? []).length % 2, who).toBe(0);
      expect(text, who).toMatch(/\S/);
    }
  });

  it('uses the shared vocabulary', () => {
    for (const [who, text] of texts) {
      expect(text, who).not.toMatch(/\b(cueillette|balancer|predateur|pulpes|zestes)\b/);
      expect(text, who).not.toMatch(/\bcombo\b|\bpoints?\b|\bnuts?\b/i);
    }
  });
});

describe('content: art', () => {
  it('every art key exists on disk', () => {
    expect(FILES.size).toBeGreaterThan(100);
    const keys: [string, string][] = [];
    for (const m of [REG.kinds, REG.mods, REG.totems, REG.bosses, REG.items, REG.upgrades, REG.packs, REG.troupes, REG.achievements]) {
      for (const d of m.values()) keys.push([d.id, d.art]);
    }
    const missing = keys.filter(([, key]) => !hasArt(key)).map(([id, key]) => `${id}:${key}`);
    expect(missing).toEqual([]);
  });

  it('totems, predators and achievements each have their own art', () => {
    for (const m of [REG.totems, REG.bosses, REG.achievements, REG.upgrades]) {
      const arts = [...m.values()].map((d) => d.art);
      expect(new Set(arts).size).toBe(arts.length);
    }
    const totemArts = new Set([...REG.totems.values()].map((d) => d.art));
    for (const d of REG.bosses.values()) expect(totemArts.has(d.art), d.id).toBe(false);
  });

  it('troupe portraits follow the troupe_<id> convention', () => {
    for (const t of REG.troupes.values()) expect(t.art).toBe(`troupe_${t.id}`);
  });
});
