// The few Node APIs the simulator uses (no @types/node in this project).
declare module 'node:os' {
  export function cpus(): unknown[];
}
declare module 'node:fs' {
  export function writeFileSync(path: string, data: string): void;
}
declare module 'node:worker_threads' {
  export class Worker {
    constructor(file: URL | string, options?: { execArgv?: string[] });
    postMessage(value: unknown): void;
    on(event: 'message', listener: (value: any) => void): this;
    on(event: 'error', listener: (error: Error) => void): this;
    terminate(): Promise<number>;
  }
  export const parentPort: { on(event: 'message', listener: (value: any) => void): void; postMessage(value: unknown): void } | null;
}
declare const process: { argv: string[]; exit(code?: number): never };
