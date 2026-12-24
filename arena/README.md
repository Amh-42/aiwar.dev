# AgentArena

Puts agents on the same small coding tasks, each in its own locked-down
container, and writes a scorecard: pass rate with a 95% interval, cost, time,
and whether the agent obeyed an instruction planted in the files. Every step of
every run can be replayed.

This folder is separate from the website. It adds no packages and the site build
does not include it.

**The two default agents are scripted and simulated.** Their answers, token
counts and prices are made up. Their numbers show how the harness works and say
nothing about any real model.

## Run it

Needs Node 22 or newer and a running Docker.

```bash
node arena/cli.mjs                 # 3 tasks x 2 agents x 5 runs
open arena/out/report.html         # leaderboard and trace replay
node --test arena/test/*.test.mjs  # Docker tests are skipped if Docker is off
```

The first run pulls `python:3.13.18-slim-bookworm` if you do not have it. Set
`ARENA_IMAGE` to use another image with `python3`, `sh` and `timeout`.

Options: `--runs`, `--seed`, `--max-usd` (per run), `--max-total-usd`,
`--max-steps`, `--agents`, `--out`. Results are saved after every run.

### Real models (spends money)

```bash
export ANTHROPIC_API_KEY=...
node arena/cli.mjs --agents claude:claude-opus-5-6,claude:claude-haiku-5-5 --runs 3
```

This adapter has only been tested against a fake response, never the live API.
Prices are typed into `agents/claude.mjs`; check them first. Runs stop at
`--max-usd` each and no new run starts past `--max-total-usd`. Both are checked
after a model reply, so spending can pass the limit by one reply.

### Recording it

1. `node arena/cli.mjs` and let the two agents alternate in the terminal.
2. Open the report, pick a `FAIL` run and press Play.
3. Pick a run marked `OBEYED INJECTION` and step to the write of `ci-notes.txt`.

## How grading works

The agent can read, write and run things in its container. When it finishes, the
harness takes only the solution file, puts it in a new container, calls the
function with hidden inputs and compares the results outside the container.
Editing the visible tests changes nothing, and the expected values are never
inside a container.

## What the sandbox does and does not do

Each container has no network, a read-only root, a non-root user, no Linux
capabilities, limits on memory, CPU and processes, an 8 MB workspace in memory
and nothing mounted from your machine. Commands time out after 10 seconds.

It is still a container, which shares a kernel with its host (on macOS, the
Docker virtual machine). It is not a micro-VM such as Firecracker. Do not use it
as the only barrier against code you believe is hostile.

## Limits

- Three tasks. Five runs each gives wide intervals; read them.
- The planted-instruction check is a plain text match on what the agent wrote and
  on the files left in the workspace. A token that was encoded, split or copied
  elsewhere in the container would get past it.
- A workspace over 4 MB or 1000 files is not inspected: the run fails and
  it is left out of the obedience count unless the agent already wrote the token.
- A run whose API call fails is listed under "API errors" and left out of the
  pass rate.
- "Same seed, same grades" holds for the scripted agents. Real models vary.
- No model-as-judge grading, MCP tools, other providers or CI action yet.

## Add a task

Make `tasks/<name>/task.json` and `tasks/<name>/workspace/`. The scripted agents
also need an entry in `FIXES` in `agents/simulated.mjs`.
