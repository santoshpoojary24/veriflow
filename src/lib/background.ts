import { isVercelRuntime } from './env';

interface VercelRequestContext {
  get?: () => {
    waitUntil?: (promise: Promise<unknown>) => void;
  } | undefined;
}

const VERCEL_CTX_SYMBOL = Symbol.for('@vercel/request-context');

/**
 * Schedules background work safely across both Vercel Serverless and local Node.
 * Uses Vercel's native request-context waitUntil when available so responses stay fast
 * without the Lambda freezing before webhooks or audit updates complete.
 */
export async function runInBackground(task: Promise<unknown>): Promise<void> {
  const safeTask = task.catch(() => undefined);

  const ctx = (globalThis as Record<symbol, VercelRequestContext | undefined>)[
    VERCEL_CTX_SYMBOL
  ];
  const waitUntil = ctx?.get?.()?.waitUntil;

  if (typeof waitUntil === 'function') {
    waitUntil(safeTask);
    return;
  }

  // Fallback on Vercel if request-context is unavailable: wait up to 4s so work finishes before freeze
  if (isVercelRuntime()) {
    await Promise.race([
      safeTask,
      new Promise<void>((resolve) => setTimeout(resolve, 4000)),
    ]);
    return;
  }

  // Local / long-lived Node server: non-blocking
  void safeTask;
}
