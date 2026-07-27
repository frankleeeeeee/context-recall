import * as path from 'node:path';
import { contoraRoot } from '../paths.js';

export const RUNTIME_DIR = 'runtime';
export const TASKS_DIR = 'tasks';
export const TASK_INDEX_FILE = 'index.json';

export function runtimeTasksDir(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), RUNTIME_DIR, TASKS_DIR);
}

export function taskSessionPath(workspaceRoot: string, taskId: string): string {
  const safe = taskId.replace(/[^\w.-]+/g, '_');
  return path.join(runtimeTasksDir(workspaceRoot), `${safe}.json`);
}

export function taskIndexPath(workspaceRoot: string): string {
  return path.join(runtimeTasksDir(workspaceRoot), TASK_INDEX_FILE);
}
