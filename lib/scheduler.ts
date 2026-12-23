import { runWorkerQueue } from './instagram-service';

interface SchedulerState {
  started: boolean;
  running: boolean;
  inFlight: boolean;
  intervalSeconds: number;
  lastTickAt: string | null;
  totalProcessed: number;
  lastError: string | null;
  timer?: NodeJS.Timeout;
}

const GLOBAL_KEY = '__nouskunPublishScheduler__';

function getState(): SchedulerState {
  const g = globalThis as any;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      started: false,
      running: false,
      inFlight: false,
      intervalSeconds: 30,
      lastTickAt: null,
      totalProcessed: 0,
      lastError: null,
    } satisfies SchedulerState;
  }
  return g[GLOBAL_KEY] as SchedulerState;
}

export async function runSchedulerTick(): Promise<{ processed: number; results: any[] }> {
  const state = getState();
  if (state.inFlight) {
    return { processed: 0, results: [] };
  }
  state.inFlight = true;
  state.lastTickAt = new Date().toISOString();
  try {
    const summary = await runWorkerQueue();
    state.totalProcessed += summary.processed;
    state.lastError = null;
    if (summary.processed > 0) {
      console.log(
        `[Scheduler] Auto-published ${summary.processed} due job(s) at ${state.lastTickAt}`
      );
    }
    return summary;
  } catch (err: any) {
    state.lastError = err?.message || 'Scheduler tick failed';
    console.error('[Scheduler] Error during tick:', state.lastError);
    return { processed: 0, results: [] };
  } finally {
    state.inFlight = false;
  }
}

export function startPublishScheduler() {
  const state = getState();
  if (state.started) return;
  state.started = true;
  state.running = true;

  // Initial check shortly after boot, then every 30s
  setTimeout(() => {
    void runSchedulerTick();
  }, 5000);

  state.timer = setInterval(() => {
    void runSchedulerTick();
  }, state.intervalSeconds * 1000);

  if (typeof state.timer.unref === 'function') {
    state.timer.unref();
  }

  console.log(
    `[Scheduler] Automatic publish scheduler started (checks every ${state.intervalSeconds}s).`
  );
}

export function getSchedulerStatus() {
  const state = getState();
  return {
    running: state.running,
    inFlight: state.inFlight,
    intervalSeconds: state.intervalSeconds,
    lastTickAt: state.lastTickAt,
    totalProcessed: state.totalProcessed,
    lastError: state.lastError,
  };
}
