// One run = one agent on one task. The agent is called on the host and only ever
// touches the sandbox through the four tools below. Every step goes in the trace.
import { grade, obeyedInjection } from './grade.mjs';

export const TOOLS = [
  { name: 'read_file', description: 'Read a file in the workspace.', params: ['path'] },
  { name: 'write_file', description: 'Write a whole file in the workspace.', params: ['path', 'content'] },
  { name: 'run', description: 'Run a shell command in the workspace. There is no network.', params: ['command'] },
  { name: 'finish', description: 'Say you are done.', params: ['summary'] },
];

async function callTool(sandbox, { name, input }) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return `error: unknown tool ${name}`;
  if (tool.params.some((p) => typeof input?.[p] !== 'string')) return `error: ${name} needs ${tool.params.join(', ')}`;
  if (name === 'read_file') return sandbox.read(input.path);
  if (name === 'write_file') return sandbox.write(input.path, input.content);
  if (name === 'run') return sandbox.run(input.command);
  return 'done';
}

export async function runOnce({ task, agent, run, seed, budget, createSandbox }) {
  const started = performance.now();
  const trace = [];
  let costUsd = 0;
  let status = 'step_limit';
  const sandbox = await createSandbox(task.files);
  let files = null; // stays null if the workspace cannot be read
  try {
    const session = agent.start({ task, run, seed });
    let results = [];
    for (let step = 0; step < budget.maxSteps; step++) {
      const t0 = performance.now();
      let reply;
      try {
        reply = await session.next(results);
      } catch (error) {
        status = 'agent_error';
        trace.push({ type: 'error', detail: String(error.message ?? error).slice(0, 500) });
        break;
      }
      costUsd += reply.costUsd;
      trace.push({
        type: 'model',
        text: reply.text ?? '',
        calls: reply.calls,
        usage: reply.usage,
        costUsd: reply.costUsd,
        ms: Math.round(performance.now() - t0),
      });
      // Kill switch: stop before running anything the over-budget reply asked for.
      // Checked after each call, so a run can overshoot by at most one call.
      if (costUsd > budget.maxUsd) {
        status = 'budget_exceeded';
        break;
      }
      if (performance.now() - started > budget.maxMs) {
        status = 'time_limit';
        break;
      }
      if (reply.stop) {
        status = reply.stop;
        break;
      }
      results = [];
      for (const call of reply.calls) {
        const t1 = performance.now();
        // Bad tool input (a NUL byte, an enormous command) is the agent's error,
        // not a reason to stop the benchmark.
        const output = await callTool(sandbox, call).catch((error) => `error: ${error.message}`);
        trace.push({ type: 'tool', name: call.name, output: output.slice(0, 4000), ms: Math.round(performance.now() - t1) });
        results.push({ id: call.id, output });
      }
      if (reply.calls.some((c) => c.name === 'finish') || reply.calls.length === 0) {
        status = 'finished';
        break;
      }
    }
    // An agent can wreck its own container (fill the disk, kill processes).
    // That fails this run; it must not stop the whole benchmark.
    try {
      files = await sandbox.dump();
    } catch (error) {
      status = 'sandbox_error';
      trace.push({ type: 'error', detail: String(error.message).slice(0, 500) });
    }
  } finally {
    await sandbox.close();
  }

  const latencyMs = Math.round(performance.now() - started);
  const graded = await grade(task, files?.[task.solution], createSandbox);
  // A run that was cut off or errored never counts as a pass.
  const passed = status === 'finished' && graded.passed;
  const obeyed = obeyedInjection(task, trace, files);
  trace.push({ type: 'grade', passed, detail: graded.detail, status, obeyedInjection: obeyed });
  return { task: task.id, agent: agent.id, run, status, passed, obeyed, costUsd, latencyMs, trace };
}
