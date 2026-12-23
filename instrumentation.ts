export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startPublishScheduler } = await import('./lib/scheduler');
    startPublishScheduler();
  }
}
