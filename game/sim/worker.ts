// Worker thread of the simulator: plays the runs it is sent.
import { parentPort } from 'node:worker_threads';
import { playRun } from './bot';
import type { RunSpec } from './types';

parentPort!.on('message', (spec: RunSpec | null) => {
  if (spec === null) process.exit(0);
  parentPort!.postMessage(playRun(spec));
});
