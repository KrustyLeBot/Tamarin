// Plays many runs, in worker threads when asked to.
import { cpus } from 'node:os';
import { Worker } from 'node:worker_threads';
import { playRun } from './bot';
import type { RunRecord, RunSpec } from './types';

export const runSerial = (specs: RunSpec[]): RunRecord[] => specs.map((s) => playRun(s));

export function runParallel(specs: RunSpec[], workers = Math.min(4, cpus().length), onDone?: (done: number) => void): Promise<RunRecord[]> {
  if (workers <= 1 || specs.length <= 1) return Promise.resolve(runSerial(specs));
  return new Promise((resolve, reject) => {
    const out: RunRecord[] = new Array(specs.length);
    let next = 0;
    let done = 0;
    const pool: Worker[] = [];
    const feed = (w: Worker, owner: { index: number }): void => {
      if (next < specs.length) {
        owner.index = next;
        w.postMessage(specs[next++]);
      } else {
        w.postMessage(null);
      }
    };
    for (let i = 0; i < Math.min(workers, specs.length); i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { execArgv: ['--import', 'tsx'] });
      const owner = { index: -1 };
      w.on('message', (rec: RunRecord) => {
        out[owner.index] = rec;
        done++;
        onDone?.(done);
        if (done === specs.length) {
          for (const p of pool) void p.terminate();
          resolve(out);
        } else feed(w, owner);
      });
      w.on('error', (e) => {
        for (const p of pool) void p.terminate();
        reject(e);
      });
      pool.push(w);
      feed(w, owner);
    }
  });
}

export function specsFor(base: Omit<RunSpec, 'seed'>, runs: number, prefix: string): RunSpec[] {
  return Array.from({ length: runs }, (_, i) => ({ ...base, seed: `${prefix}${i}` }));
}
