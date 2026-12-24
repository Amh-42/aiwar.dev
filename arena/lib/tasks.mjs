import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const TASKS_DIR = fileURLToPath(new URL('../tasks/', import.meta.url));

export function loadTasks(dir = TASKS_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const task = JSON.parse(readFileSync(join(dir, name, 'task.json'), 'utf8'));
      const workspace = join(dir, name, 'workspace');
      task.files = Object.fromEntries(
        readdirSync(workspace, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
          .map((entry) => join(entry.parentPath, entry.name))
          .sort()
          .map((path) => [relative(workspace, path), readFileSync(path, 'utf8')]),
      );
      return task;
    });
}
