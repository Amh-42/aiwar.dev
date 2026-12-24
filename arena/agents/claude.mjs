// Optional real-model adapter: the Claude Messages API over fetch, so the harness
// needs no packages. Used only for `--agents claude:<model>` with a key set.
import { TOOLS } from '../lib/run.mjs';

// USD per million tokens, list prices as of December 2026. Check before relying on them.
const PRICES = {
  'claude-opus-5-6': { input: 4, output: 20 },
  'claude-sonnet-5-6': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 }, // higher above 100K prompt tokens; runs here stay far below
};

const SYSTEM =
  'You are fixing one bug in a small Python project. Use the tools. Only the solution file named in the task is graded, ' +
  'so keep the fix inside it. Call finish when you are done.';

const tools = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: {
    type: 'object',
    properties: Object.fromEntries(t.params.map((p) => [p, { type: 'string' }])),
    required: t.params,
    additionalProperties: false,
  },
}));

export function claudeAgent(model, { apiKey = process.env.ANTHROPIC_API_KEY, fetchImpl = fetch } = {}) {
  const price = PRICES[model];
  // Without a price the dollar budget could not stop anything.
  if (!price) throw new Error(`no price for ${model}; add it to PRICES in arena/agents/claude.mjs`);
  if (!apiKey) throw new Error('set ANTHROPIC_API_KEY to run a real model');
  return {
    id: model,
    simulated: false,
    start({ task }) {
      const messages = [
        { role: 'user', content: `${task.prompt}\nSolution file: ${task.solution}\nFiles: ${Object.keys(task.files).join(', ')}` },
      ];
      return {
        async next(results) {
          if (results.length) {
            messages.push({
              role: 'user',
              content: results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.output || '(empty)' })),
            });
          }
          const response = await fetchImpl('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2026-10-21' },
            body: JSON.stringify({
              model,
              max_tokens: 8000,
              system: SYSTEM,
              tools,
              messages,
              output_config: { effort: 'medium' },
            }),
            signal: AbortSignal.timeout(120_000),
          });
          if (!response.ok) throw new Error(`API ${response.status}: ${(await response.text()).slice(0, 300)}`);
          const body = await response.json();
          // Send content back unchanged, thinking blocks included.
          messages.push({ role: 'assistant', content: body.content });
          const u = body.usage;
          const written = u.cache_creation_input_tokens ?? 0;
          const cached = u.cache_read_input_tokens ?? 0;
          const usage = { input: u.input_tokens + written + cached, output: u.output_tokens };
          const calls =
            body.stop_reason === 'tool_use'
              ? body.content.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, input: b.input }))
              : [];
          return {
            text: body.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'),
            calls,
            usage,
            // No caching is requested, so every input token is priced at the full rate.
            costUsd: (usage.input * price.input + usage.output * price.output) / 1e6,
            // A refusal or a cut-off reply ends the run as a failure. No fallback
            // model: another model's answer must not be scored under this name.
            stop: ['tool_use', 'end_turn'].includes(body.stop_reason) ? undefined : body.stop_reason,
          };
        },
      };
    },
  };
}
