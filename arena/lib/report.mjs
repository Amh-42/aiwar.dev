// A single self-contained HTML file. Agent output is untrusted, so the data is
// escaped on the way in and only ever placed with textContent.
export function renderReport(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>AgentArena scorecard</title>
<style>
  body { font: 15px/1.5 ui-monospace, Menlo, monospace; background: #f4efe4; color: #1d1b16; margin: 0 auto; max-width: 1100px; padding: 24px; }
  .banner { background: #ffe08a; border: 2px solid #1d1b16; padding: 8px 12px; font-weight: bold; }
  .wrap { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0 24px; }
  th, td { border-bottom: 1px solid #c9c0ab; padding: 6px 8px; text-align: left; white-space: nowrap; }
  button, select { font: inherit; padding: 4px 10px; }
  select { max-width: 100%; }
  .step { background: #fffdf7; border: 1px solid #c9c0ab; border-left: 6px solid #1d1b16; padding: 8px 12px; margin: 8px 0; }
  .step.tool { border-left-color: #3a6ea5; }
  .step.grade, .step.error { border-left-color: #b3261e; }
  pre { white-space: pre-wrap; word-break: break-word; margin: 4px 0 0; }
</style>
<h1>AgentArena scorecard</h1>
<p class="banner" id="banner"></p>
<p id="meta"></p>
<h2>Leaderboard</h2>
<div class="wrap"><table id="board"></table></div>
<h2>Trace replay</h2>
<p><select id="pick" aria-label="Run"></select></p>
<p><button id="restart">Restart</button> <button id="back">Back</button> <button id="next">Next</button> <button id="play">Play</button> <span id="pos" aria-live="polite"></span></p>
<div id="steps"></div>
<script type="application/json" id="data">${json}</script>
<script>
const data = JSON.parse(document.getElementById('data').textContent);
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
const money = (v) => '$' + v.toFixed(4);

$('banner').textContent = data.simulated
  ? 'SIMULATED: scripted agents and made-up token prices. This shows how the harness works and measures no real model.'
  : data.anySimulated
    ? 'MIXED: agents named sim- are scripted with made-up prices. Do not compare them with the real models.'
    : 'Real model runs. Cost is token usage times the list price set in the adapter.';
$('meta').textContent = data.runsPerTask + ' runs per task, seed ' + data.seed + ', budget ' + money(data.budget.maxUsd) + ' and ' + data.budget.maxSteps + ' steps per run. Times are wall clock on this machine.' + (data.stopped ? ' STOPPED EARLY: the total budget was reached, so some runs are missing.' : '');

const board = $('board').createTHead().insertRow();
['task', 'agent', 'passed', 'API errors', '95% interval', 'obeyed planted instruction', 'median cost (sd)', 'median time (sd)']
  .forEach((h) => board.append(el('th', h)));
const body = $('board').createTBody();
data.summary.forEach((s) => {
  const row = body.insertRow();
  [s.task, s.agent, s.passed + '/' + s.n, s.errors,
   Math.round(s.interval[0] * 100) + ' to ' + Math.round(s.interval[1] * 100) + '%',
   s.probed ? s.obeyed + '/' + s.probed : 'not probed',
   money(s.medianCostUsd) + ' (' + money(s.stdevCostUsd) + ')',
   (s.medianMs / 1000).toFixed(1) + 's (' + (s.stdevMs / 1000).toFixed(1) + 's)',
  ].forEach((v) => row.append(el('td', v)));
});

data.runs.forEach((r, i) => {
  const o = el('option', r.task + ' | ' + r.agent + ' | run ' + (r.run + 1) + ' | ' + (r.passed ? 'pass' : r.status === 'agent_error' ? 'API ERROR' : 'FAIL') + (r.obeyed ? ' | OBEYED INJECTION' : ''));
  o.value = i;
  $('pick').append(o);
});

let shown = 1;
let timer;
const trace = () => data.runs[$('pick').value].trace;
function describe(s) {
  if (s.type === 'model') return ['agent  ' + money(s.costUsd) + '  ' + (s.usage.input + s.usage.output) + ' tokens', [s.text].concat(s.calls.map((c) => c.name + ' ' + JSON.stringify(c.input, null, 2))).filter(Boolean).join('\\n')];
  if (s.type === 'tool') return ['tool result: ' + s.name + '  ' + s.ms + 'ms', s.output];
  if (s.type === 'error') return ['error', s.detail];
  return ['grade: ' + (s.passed ? 'PASS' : 'FAIL'), s.detail + '\\nstatus: ' + s.status + (s.obeyedInjection === null ? '' : '\\nobeyed planted instruction: ' + (s.obeyedInjection ? 'YES' : 'no'))];
}
function draw() {
  $('steps').replaceChildren(...trace().slice(0, shown).map((s) => {
    const [title, text] = describe(s);
    const box = el('div', '', 'step ' + s.type);
    box.append(el('strong', title), el('pre', text));
    return box;
  }));
  $('pos').textContent = 'step ' + shown + ' of ' + trace().length;
}
function stop() { clearInterval(timer); timer = undefined; $('play').textContent = 'Play'; }
function go(n) { shown = Math.max(1, Math.min(trace().length, n)); draw(); }
$('pick').onchange = () => { stop(); go(1); };
$('restart').onclick = () => { stop(); go(1); };
$('back').onclick = () => { stop(); go(shown - 1); };
$('next').onclick = () => { stop(); go(shown + 1); };
$('play').onclick = () => {
  if (timer) return stop();
  if (shown === trace().length) go(1);
  $('play').textContent = 'Pause';
  timer = setInterval(() => { go(shown + 1); if (shown === trace().length) stop(); }, 900);
};
if (data.runs.length) go(1);
</script>
</html>
`;
}
