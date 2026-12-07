import type { Profile } from './types';

export const PROFILES: Record<string, Profile> = {
  novice: {
    name: 'novice', budget: 250, keep: 1, toss: 'never', tossCands: 0, tossSamples: 0, tossBudget: 0, lookahead: 0,
    shop: 'first', samples: 0, sampleBudget: 0, items: false, gainWeight: 0, rerolls: 0, slip: 0.15,
  },
  solid: {
    name: 'solid', budget: 1200, keep: 4, toss: 'smart', tossCands: 4, tossSamples: 2, tossBudget: 300, lookahead: 0,
    shop: 'mc', samples: 3, sampleBudget: 300, items: true, gainWeight: 50, rerolls: 1, slip: 0,
  },
  expert: {
    name: 'expert', budget: 3500, keep: 6, toss: 'smart', tossCands: 7, tossSamples: 4, tossBudget: 500, lookahead: 3,
    shop: 'mc', samples: 6, sampleBudget: 500, items: true, gainWeight: 50, rerolls: 3, slip: 0,
  },
};
