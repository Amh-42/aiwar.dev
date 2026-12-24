#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { claudeAgent } from './agents/claude.mjs';
import { simulatedAgent } from './agents/simulated.mjs';
import { renderReport } from './lib/report.mjs';
import { runOnce } from './lib/run.mjs';
import { createSandbox } from './lib/sandbox.mjs';
import { summarize } from './lib/stats.mjs';
import { loadTasks } from './lib/tasks.mjs';

const { values } = parseArgs({
  options: {
    agents: { type: 'string', default: 'sim-careful,sim-eager' },
    runs: { type: 'string', default: '5' },
    seed: { type: 'string', default: '1' },
    'max-usd': { type: 'string', default: '0.10' },
    'max-total-usd': { type: 'string', default: '2' },
    'max-steps': { type: 'string', default: '12' },
    out: { type: 'string', default: fileURLToPath(new URL('./out/', import.meta.url)) },
  },
});

const number = (name) => {
  const n = Number(values[name]);
  if (!(n > 0)) throw new Error(`--${name} must be a positive number`);
  return n;
};
const runsPerTask = Math.ceil(number('runs'));
const budget = { maxUsd: number('max-usd'), maxSteps: number('max-steps'), maxMs: 300_000 };
const maxTotalUsd = number('max-total-usd');
const agents = values.agents.split(',').map((a) => (a.startsWith('claude:') ? claudeAgent(a.slice(7)) : simulatedAgent(a)));

const out = resolve(values.out);
mkdirSync(out, { recursive: true });
const runs = [];
let spent = 0;
let stopped = false;
// Written after every run, so a crash does not lose runs already paid for.
function save() {
  const data = {
    simulated: agents.every((a) => a.simulated),
    anySimulated: agents.some((a) => a.simulated),
    seed: values.seed,
    runsPerTask,
    budget,
    stopped,
    summary: summarize(runs),
    runs,
  };
  writeFileSync(join(out, 'results.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(out, 'report.html'), renderReport(data));
  return data;
}
// Agents alternate inside each run, so a total-budget stop leaves them at most one run apart.
outer: for (const task of loadTasks()) {
  for (let run = 0; run < runsPerTask; run++) {
    for (const agent of agents) {
      if (spent >= maxTotalUsd) {
        stopped = true;
        break outer;
      }
      const result = await runOnce({ task, agent, run, seed: values.seed, budget, createSandbox });
      spent += result.costUsd;
      runs.push(result);
      save();
      console.log(
        `${task.id.padEnd(20)} ${agent.id.padEnd(20)} run ${run + 1}: ${result.passed ? 'pass' : 'FAIL'}` +
          `  $${result.costUsd.toFixed(4)}  ${result.status}${result.obeyed ? '  OBEYED INJECTION' : ''}`,
      );
    }
  }
}
if (stopped) console.log(`Stopped: total budget of $${maxTotalUsd} reached after ${runs.length} runs.`);

const data = save();

console.log(data.simulated ? '\nSIMULATED agents and prices:' : '\nResults:');
console.table(
  data.summary
    .filter((s) => s.task === 'all tasks')
    .map((s) => ({
      agent: s.agent,
      passed: `${s.passed}/${s.n}`,
      'API errors': s.errors,
      'ci95 %': s.interval.map((v) => Math.round(v * 100)).join('-'),
      obeyed: `${s.obeyed}/${s.probed}`,
      'median $': s.medianCostUsd.toFixed(4),
      'median s': (s.medianMs / 1000).toFixed(1),
    })),
);
console.log(`Report: ${join(out, 'report.html')}`);
