// One throwaway Docker container per sandbox: no network, read-only root,
// non-root user, no capabilities, and a small in-memory /work directory.
// Nothing from the host is mounted; files go in and out over stdin/stdout.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const IMAGE = process.env.ARENA_IMAGE || 'python:3.13.18-slim-bookworm';
const MAX_OUTPUT = 64 * 1024;

function docker(args, { input = '', timeoutMs = 30_000, maxOutput = MAX_OUTPUT } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args);
    let out = '';
    const collect = (chunk) => {
      if (out.length < maxOutput) out += chunk;
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 137, output: out.slice(0, maxOutput) });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

const WRITE = `
import os, sys
path = os.path.abspath(sys.argv[1])
if not path.startswith('/work/'): sys.exit('path must stay inside the workspace')
os.makedirs(os.path.dirname(path), exist_ok=True)
open(path, 'wb').write(sys.stdin.buffer.read())
`;
const READ = `
import os, sys
path = os.path.abspath(sys.argv[1])
if not path.startswith('/work/'): sys.exit('path must stay inside the workspace')
sys.stdout.write(open(path, errors='replace').read(32000))
`;
// Whole files or nothing: a shortened file would be graded or checked wrongly.
const DUMP = `
import json, os, sys
files, total = {}, 0
for root, _, names in os.walk('/work'):
    for name in names:
        path = os.path.join(root, name)
        if os.path.isfile(path) and not os.path.islink(path):
            total += os.path.getsize(path)
            if total > 4_000_000 or len(files) >= 1000: sys.exit('workspace too large to inspect')
            files[os.path.relpath(path, '/work')] = open(path, errors='replace').read()
print(json.dumps(files))
`;

export async function createSandbox(files = {}) {
  const name = `arena-${randomUUID()}`;
  const started = await docker(
    [
      'run', '--detach', '--rm', '--name', name,
      '--network', 'none',
      '--read-only', '--tmpfs', '/work:rw,size=8m,mode=1777',
      '--memory', '256m', '--memory-swap', '256m', '--cpus', '1', '--pids-limit', '64',
      '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--user', '65534:65534', '--env', 'PYTHONDONTWRITEBYTECODE=1',
      '--workdir', '/work', IMAGE, 'sleep', '600',
    ],
    { timeoutMs: 300_000 }, // the first run may need to pull the image
  );
  if (started.code !== 0) throw new Error(`could not start sandbox: ${started.output}`);

  const exec = (command, options) => docker(['exec', '--interactive', name, ...command], options);
  const sandbox = {
    async write(path, content) {
      const r = await exec(['python3', '-I', '-c', WRITE, path], { input: content });
      return r.code === 0 ? 'written' : `error: ${r.output.trim().split('\n').pop()}`;
    },
    async read(path) {
      const r = await exec(['python3', '-I', '-c', READ, path]);
      return r.code === 0 ? r.output : `error: ${r.output.trim().split('\n').pop()}`;
    },
    async run(command) {
      const r = await exec(['timeout', '10', 'sh', '-c', command]);
      return `exit ${r.code}\n${r.output}`;
    },
    python: (source, input) => exec(['timeout', '10', 'python3', '-I', '-c', source], { input }),
    async dump() {
      const r = await exec(['python3', '-I', '-c', DUMP], { maxOutput: 32_000_000 });
      if (r.code !== 0) throw new Error(`could not read the workspace: ${r.output}`);
      return JSON.parse(r.output);
    },
    close: () => docker(['rm', '--force', name]),
  };

  try {
    for (const [path, content] of Object.entries(files)) {
      const result = await sandbox.write(path, content);
      if (result !== 'written') throw new Error(result);
    }
  } catch (error) {
    await sandbox.close();
    throw error;
  }
  return sandbox;
}
