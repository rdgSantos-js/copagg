// ------------------------------------------------------------------------------------------
// Agenda sincronizações periódicas de partidas e catálogos e permite interromper os trabalhos.
// ------------------------------------------------------------------------------------------

// Agenda sincronizações por estado e catálogo, registrando resultados e erros de execução.
export function startScoreScheduler({
  syncMatches,
  syncCatalog,
  reconcileMatches,
  gameName,
  logger = console,
  runningIntervalMs = 30_000,
  upcomingIntervalMs = 300_000,
  pastIntervalMs = 3_600_000,
  catalogIntervalMs = 86_400_000,
  pastJobName = "past matches",
  catalogJobName = "catalog",
  includeGameInSuccess = false,
}) {
  let stopped = false;
  const timers = new Set();
  const running = new Set();
  const jobs = [
    {
      name: "running matches", delay: 0, interval: runningIntervalMs,
      run: () => syncMatches("running"),
    },
    {
      name: "upcoming matches", delay: 5_000, interval: upcomingIntervalMs,
      run: () => syncMatches("upcoming"),
    },
    {
      name: pastJobName, delay: 10_000, interval: pastIntervalMs,
      run: () => syncMatches("past"),
    },
    { name: catalogJobName, delay: 15_000, interval: catalogIntervalMs, run: syncCatalog },
  ];

  // Executa uma tarefa, registra seu resultado e agenda a próxima execução.
  async function runJob(job) {
    try {
      const result = await job.run();
      if (job.name === "running matches" && reconcileMatches) {
        try {
          await reconcileMatches();
        } catch (error) {
          logger.error(
            `${gameName} missing live matches reconciliation failed:`,
            error instanceof Error ? error.message : String(error),
          );
        }
      }
      const count = Array.isArray(result)
        ? result.reduce((sum, item) => sum + item.total, 0)
        : result.matches.length;
      const label = includeGameInSuccess ? `${gameName} ${job.name}` : job.name;
      logger.info(`Updated ${count} records for ${label}.`);
    } catch (error) {
      logger.error(
        `${gameName} ${job.name} sync failed:`,
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      if (!stopped) schedule(job, job.interval);
    }
  }

  // Agenda uma execução e acompanha sua promessa para permitir encerramento seguro.
  function schedule(job, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      const task = runJob(job);
      running.add(task);
      void task.then(() => running.delete(task));
    }, delay);
    timers.add(timer);
  }

  for (const job of jobs) schedule(job, job.delay);
  return () => {
    stopped = true;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    return Promise.all([...running]);
  };
}
