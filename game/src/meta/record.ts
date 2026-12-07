// The single entry point of the profile after every engine action: statistics, collection, run summary,
// daily result, achievements. It works from the before/after difference, so one call per action never double counts.
import type { Offer, RunState, GameEvent } from '../core/types';
import { achievementDefs } from './achievementList';
import { dailyKeyOfSeed, recordDaily } from './daily';
import type { AchievementDef, Profile, RunSummary } from './types';

const HISTORY_CAP = 50;

/** The étage the player has reached; a won climb has already moved on to the next one. */
export const etageReached = (run: RunState): number => (run.phase === 'won' ? run.etage - 1 : run.etage);

function shopOffers(run: RunState): Offer[] {
  const shop = run.shop;
  return shop ? [...shop.offers, ...shop.packs, ...(shop.upgrade ? [shop.upgrade] : [])] : [];
}

/** Everything the run shows the player right now that the collection tracks. */
function metIds(run: RunState): string[] {
  const ids: string[] = [...run.items];
  for (const t of run.totems) ids.push(t.id);
  for (const o of shopOffers(run)) {
    if (o.type === 'totem') ids.push(o.totem.id);
    else if (o.type === 'item') ids.push(o.item);
  }
  for (const c of run.shop?.open?.choices ?? []) {
    if (c.type === 'totem') ids.push(c.totem.id);
    else if (c.type === 'item') ids.push(c.item);
  }
  if (run.b?.boss) ids.push(run.b.boss);
  ids.push(...run.bossesSeen);
  for (const tile of run.deck) if (tile.mod) ids.push(tile.mod);
  return ids;
}

/** What the shop transition between two states cost and bought. */
function shopDiff(before: RunState, after: RunState) {
  const out = { totemsBought: 0, packsOpened: 0, rerolls: 0, noixSpent: 0 };
  const was = new Map(shopOffers(before).map((o) => [o.uid, o]));
  for (const o of shopOffers(after)) {
    const prev = was.get(o.uid);
    if (!o.sold || !prev || prev.sold) continue;
    out.noixSpent += o.cost;
    if (o.type === 'totem') out.totemsBought++;
    else if (o.type === 'pack') out.packsOpened++;
  }
  const a = before.shop;
  const b = after.shop;
  if (a && b) {
    if (b.freeRerolls < a.freeRerolls) out.rerolls++;
    else if (b.rerollCost > a.rerollCost) {
      out.rerolls++;
      out.noixSpent += a.rerollCost;
    }
  }
  return out;
}

function buildSummary(run: RunState, won: boolean, now: Date): RunSummary {
  return {
    date: now.toISOString(),
    mode: run.mode,
    seed: run.seed,
    troupe: run.troupe,
    altitude: run.altitude,
    won,
    etage: etageReached(run),
    branch: won ? 2 : run.branch,
    bestFeast: run.stats.bestFeast,
    mostEaters: run.stats.mostEaters,
    fruitsEaten: run.stats.fruitsEaten,
    totalScore: run.stats.totalScore,
    totems: run.totems.map((t) => t.id),
    killer: won ? null : (run.b?.boss ?? null),
  };
}

export function recordAction(
  profile: Profile,
  before: RunState,
  after: RunState,
  events: GameEvent[],
  now: Date = new Date(),
): { profile: Profile; earned: AchievementDef[]; summary: RunSummary | null } {
  const p = structuredClone(profile);
  const s = p.stats;
  const bs = before.stats;
  const as = after.stats;

  s.feasts += as.feasts - bs.feasts;
  s.fruitsEaten += as.fruitsEaten - bs.fruitsEaten;
  s.tosses += as.tosses - bs.tosses;
  s.noixEarned += as.noixEarned - bs.noixEarned;
  s.branchesWon += as.branchesWon - bs.branchesWon;
  s.bestFeast = Math.max(s.bestFeast, as.bestFeast);
  s.mostEaters = Math.max(s.mostEaters, as.mostEaters);
  for (const [kind, n] of Object.entries(as.kindCounts)) {
    const delta = n - (bs.kindCounts[kind] ?? 0);
    if (delta) s.kindCounts[kind] = (s.kindCounts[kind] ?? 0) + delta;
  }
  s.itemsUsed += events.filter((e) => e.t === 'item').length;
  s.scares += events.filter((e) => e.t === 'scare').length;
  if (events.some((e) => e.t === 'branchWon') && after.branch === 2) s.bossesBeaten++;

  const shop = shopDiff(before, after);
  s.totemsBought += shop.totemsBought;
  s.packsOpened += shop.packsOpened;
  s.rerolls += shop.rerolls;
  s.noixSpent += shop.noixSpent;
  // A totem that left without a `totemGone` event was sold.
  const kept = new Set(after.totems.map((t) => t.uid));
  const gone = events.filter((e) => e.t === 'totemGone').length;
  s.totemsSold += Math.max(0, before.totems.filter((t) => !kept.has(t.uid)).length - gone);

  const reached = etageReached(after);
  s.highestEtage = Math.max(s.highestEtage, reached);
  if (after.endless) s.endlessEtage = Math.max(s.endlessEtage, reached);

  const seen = new Set(p.seen);
  for (const id of metIds(after)) if (!seen.has(id)) p.seen.push(id);

  const wonNow = before.phase !== 'won' && after.phase === 'won';
  const lostNow = before.phase !== 'lost' && after.phase === 'lost';
  const ended = wonNow ? 'won' : lostNow ? 'lost' : null;

  // A run won and then lost in endless mode was already summarised as a win.
  let summary: RunSummary | null = null;
  if (wonNow || (lostNow && !after.endless)) {
    summary = buildSummary(after, wonNow, now);
    p.history.unshift(summary);
    p.history.length = Math.min(p.history.length, HISTORY_CAP);
    s.runs++;
    s.troupeRuns[after.troupe] = (s.troupeRuns[after.troupe] ?? 0) + 1;
    if (wonNow) {
      s.wins++;
      s.troupeWins[after.troupe] = Math.max(s.troupeWins[after.troupe] ?? -1, after.altitude);
      const wins = (s.altitudeWins[after.troupe] ??= []);
      while (wins.length <= after.altitude) wins.push(0);
      wins[after.altitude]++;
    }
    const key = after.mode === 'daily' ? dailyKeyOfSeed(after.seed) : null;
    if (key && recordDaily(p, key, { won: wonNow, etage: summary.etage, branch: summary.branch, bestFeast: summary.bestFeast })) {
      s.dailyPlayed++;
      if (wonNow) s.dailyWon++;
    }
  }

  const earned: AchievementDef[] = [];
  const defs = achievementDefs();
  for (let fresh = true; fresh; ) {
    fresh = false;
    for (const def of defs) {
      if (p.achievements.includes(def.id) || !def.test({ profile: p, run: after, events, ended })) continue;
      p.achievements.push(def.id);
      earned.push(def);
      fresh = true;
    }
  }
  return { profile: p, earned, summary };
}

/**
 * Leaving an unfinished expedition for good counts as losing it: same statistics, history entry and
 * daily result as a defeat, recorded once (an already ended run is left alone).
 */
export function recordAbandon(
  profile: Profile,
  run: RunState,
  now: Date = new Date(),
): { profile: Profile; earned: AchievementDef[]; summary: RunSummary | null } {
  if (run.phase === 'won' || run.phase === 'lost') return { profile, earned: [], summary: null };
  // No branch in play: the predator of the current branch did not kill anybody.
  const lost: RunState = { ...structuredClone(run), phase: 'lost', b: null };
  const res = recordAction(profile, run, lost, [], now);
  // Achievements for losing (a fall at étage 1) must be lost to the climb, not walked away from.
  const revoked = res.earned.filter((d) => !d.test({ profile: res.profile, run: lost, events: [], ended: null }));
  if (revoked.length === 0) return res;
  const ids = new Set(revoked.map((d) => d.id));
  res.profile.achievements = res.profile.achievements.filter((id) => !ids.has(id));
  return { ...res, earned: res.earned.filter((d) => !ids.has(d.id)) };
}
