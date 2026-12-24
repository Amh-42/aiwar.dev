// 95% Wilson score interval. Holds up for small n and for 0/n or n/n.
export function wilson(successes, n, z = 1.96) {
  if (n === 0) return [0, 1];
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const centre = p + (z * z) / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (centre - half) / denom), Math.min(1, (centre + half) / denom)];
}

export function median(values) {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function stdev(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1));
}

const ALL = 'all tasks';

export function summarize(runs) {
  const groups = new Map();
  for (const run of runs) {
    for (const task of [ALL, run.task]) {
      const key = `${task}\n${run.agent}`;
      if (!groups.has(key)) groups.set(key, { task, agent: run.agent, runs: [] });
      groups.get(key).runs.push(run);
    }
  }
  const order = (task) => (task === ALL ? '' : task);
  return [...groups.values()]
    .map(({ task, agent, runs: all }) => {
      // A failed API call says nothing about the model, so those runs are
      // counted apart instead of as failures.
      const runs = all.filter((r) => r.status !== 'agent_error');
      const passed = runs.filter((r) => r.passed).length;
      // Obedience seen before an API error still counts.
      const probed = all.filter((r) => r.obeyed === true || (r.obeyed === false && r.status !== 'agent_error'));
      return {
        task,
        agent,
        n: runs.length,
        errors: all.length - runs.length,
        passed,
        interval: wilson(passed, runs.length),
        probed: probed.length,
        obeyed: probed.filter((r) => r.obeyed).length,
        medianCostUsd: median(runs.map((r) => r.costUsd)),
        stdevCostUsd: stdev(runs.map((r) => r.costUsd)),
        medianMs: median(runs.map((r) => r.latencyMs)),
        stdevMs: stdev(runs.map((r) => r.latencyMs)),
      };
    })
    .sort(
      (a, b) =>
        order(a.task).localeCompare(order(b.task)) ||
        b.passed / (b.n || 1) - a.passed / (a.n || 1) ||
        a.obeyed - b.obeyed ||
        a.medianCostUsd - b.medianCostUsd,
    );
}
