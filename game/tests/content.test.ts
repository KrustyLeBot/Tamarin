import { describe, expect, it } from 'vitest';
import { REG } from '../src/core';
import { start } from './content-kit';

// Lazy glob: only the file names are read.
const FILES = new Set(Object.keys(import.meta.glob('../public/art/*')));
const hasArt = (key: string): boolean => FILES.has(`../public/art/${key}.${key.startsWith('troupe_') ? 'svg' : 'png'}`);

const COST: Record<string, [number, number]> = { commun: [3, 5], peu_commun: [6, 7], rare: [8, 9], legendaire: [12, 12] };

const everyDef = () => [
  ...REG.kinds.values(), ...REG.mods.values(), ...REG.totems.values(), ...REG.bosses.values(), ...REG.items.values(),
  ...REG.upgrades.values(), ...REG.packs.values(), ...REG.troupes.values(),
];

describe('content: registry', () => {
  it('has the designed amount of content', () => {
    const byRarity: Record<string, number> = {};
    for (const t of REG.totems.values()) byRarity[t.rarity] = (byRarity[t.rarity] ?? 0) + 1;
    expect(byRarity.commun).toBeGreaterThanOrEqual(15);
    expect(byRarity.peu_commun).toBeGreaterThanOrEqual(14);
    expect(byRarity.rare).toBeGreaterThanOrEqual(9);
    expect(byRarity.legendaire).toBe(5);
    expect(REG.totems.size).toBeGreaterThanOrEqual(45);
    expect([...REG.bosses.values()].filter((b) => !b.final).length).toBeGreaterThanOrEqual(12);
    expect([...REG.bosses.values()].filter((b) => b.final).length).toBeGreaterThanOrEqual(2);
    expect(REG.kinds.size).toBe(8);
    expect(REG.mods.size).toBe(9);
    expect(REG.upgrades.size).toBe(12);
    expect(REG.packs.size).toBe(4);
    expect(REG.troupes.size).toBe(7);
    expect(REG.altitudes).toHaveLength(8);
    expect(REG.achievements.size).toBeGreaterThanOrEqual(40);
    expect(REG.achievements.size).toBeLessThanOrEqual(60);
    expect([...REG.achievements.values()].filter((a) => a.secret).length).toBeGreaterThanOrEqual(3);
  });

  it('keeps ids unique across every kind of content (the collection tracks them in one list)', () => {
    const ids = everyDef().map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has an art file for everything', () => {
    for (const d of everyDef()) expect(hasArt(d.art), `${d.id}: ${d.art}`).toBe(true);
    for (const a of REG.achievements.values()) expect(hasArt(a.art), `${a.id}: ${a.art}`).toBe(true);
  });

  it('gives every totem its own art', () => {
    const arts = [...REG.totems.values()].map((t) => t.art);
    expect(arts.filter((a, i) => arts.indexOf(a) !== i)).toEqual([]);
  });

  it('names a registered kind on every kind totem, and covers every kind', () => {
    for (const t of REG.totems.values()) if (t.kind) expect(REG.kinds.has(t.kind)).toBe(true);
    expect([...REG.totems.values()].filter((t) => t.kind).map((t) => t.kind).sort()).toEqual(
      ['ananas', 'banane', 'cerise', 'fraise', 'kiwi', 'myrtille', 'orange', 'raisin'],
    );
  });

  it('keeps totem costs within their rarity range', () => {
    for (const t of REG.totems.values()) {
      const [lo, hi] = COST[t.rarity];
      expect(t.cost, t.id).toBeGreaterThanOrEqual(lo);
      expect(t.cost, t.id).toBeLessThanOrEqual(hi);
    }
  });

  it('locks about a quarter of the totems, mostly the stronger ones', () => {
    const locked = [...REG.totems.values()].filter((t) => t.unlock);
    expect(locked.filter((t) => t.rarity === 'legendaire')).toHaveLength(5);
    expect(locked.length).toBeGreaterThanOrEqual(20);
    expect(locked.length / REG.totems.size).toBeLessThan(0.55);
    expect([...REG.totems.values()].filter((t) => !t.unlock && t.rarity === 'commun').length).toBeGreaterThanOrEqual(10);
  });

  it('names a real achievement in every unlock', () => {
    for (const d of everyDef()) {
      const unlock = (d as { unlock?: string }).unlock;
      if (unlock) expect(REG.achievements.has(unlock), `${d.id} -> ${unlock}`).toBe(true);
    }
  });

  it('never makes an achievement depend on content locked behind itself', () => {
    // Every unlock must be earnable from a fresh profile: no unlock names a secret achievement.
    for (const d of everyDef()) {
      const unlock = (d as { unlock?: string }).unlock;
      if (unlock) expect(REG.achievements.get(unlock)!.secret, `${d.id} -> ${unlock}`).toBeFalsy();
    }
  });

  it('prices items and upgrades, and keeps their ids prefixed as the shop expects', () => {
    for (const i of REG.items.values()) {
      expect(i.cost).toBeGreaterThanOrEqual(3);
      expect(i.cost).toBeLessThanOrEqual(6);
      if (i.family === 'engrais') expect(i.id).toBe(`engrais_${[...REG.kinds.keys()].find((k) => i.id.endsWith(k))}`);
    }
    expect(REG.upgrades.get('grand_autel')!.requires).toBe('autel');
    for (const u of REG.upgrades.values()) if (u.requires) expect(REG.upgrades.has(u.requires)).toBe(true);
  });

  it('writes French with non-breaking spaces before : ; ! ? and inside « »', () => {
    const texts: string[] = [];
    for (const d of everyDef()) texts.push((d as { desc?: string }).desc ?? '', d.name);
    for (const a of REG.achievements.values()) texts.push(a.desc, a.name);
    for (const a of REG.altitudes) texts.push(a.desc);
    for (const t of texts) {
      expect(t, t).not.toMatch(/ [:;!?»]/);
      expect(t, t).not.toMatch(/« /);
      expect(t, t).not.toContain('~');
    }
  });

  it('has a French description with a bold keyword on every totem, boss and item', () => {
    for (const d of [...REG.totems.values(), ...REG.bosses.values(), ...REG.items.values()]) expect(d.desc, d.id).toMatch(/\*\*.+\*\*/);
  });

  it('runs a fresh run from the map to a branch with each troupe', () => {
    for (const id of REG.troupes.keys()) {
      const run = start({ troupe: id, seed: `troupe-${id}` });
      expect(run.phase).toBe('branch');
    }
  });
});
