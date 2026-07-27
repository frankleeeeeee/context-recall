import * as path from 'node:path';
import { contoraRoot } from '../paths.js';

export const RETRIEVAL_DIR = 'retrieval';
export const CONSTRAINTS_DIR = 'constraints';

export function retrievalRoot(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), RETRIEVAL_DIR);
}

export function retrievalIndexDir(workspaceRoot: string): string {
  return path.join(retrievalRoot(workspaceRoot), 'index');
}

export function decisionIndexPath(workspaceRoot: string): string {
  return path.join(retrievalIndexDir(workspaceRoot), 'decision-index.json');
}

export function entityIndexPath(workspaceRoot: string): string {
  return path.join(retrievalIndexDir(workspaceRoot), 'entity-index.json');
}

export function evolutionIndexPath(workspaceRoot: string): string {
  return path.join(retrievalIndexDir(workspaceRoot), 'evolution-index.json');
}

export function retrievalCacheDir(workspaceRoot: string): string {
  return path.join(retrievalRoot(workspaceRoot), 'cache');
}

export function retrievalLogDir(workspaceRoot: string): string {
  return path.join(retrievalRoot(workspaceRoot), 'retrieval-log');
}

export function constraintsDir(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), CONSTRAINTS_DIR);
}

export function constraintPath(workspaceRoot: string, id: string): string {
  return path.join(constraintsDir(workspaceRoot), `${id}.json`);
}
