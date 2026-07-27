import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ContoraSidebarProvider } from '../ui/sidebarProvider';

const IDLE_MS = 12_000; // slightly longer than doc's 5s for IDE UX; still boundary-driven
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let aiBusy = false;

export function setDecisionEvolutionAiBusy(busy: boolean): void {
  aiBusy = busy;
}

function toAction(uri: vscode.Uri, kind: vscode.FileChangeType): 'create' | 'modify' | 'delete' {
  if (kind === vscode.FileChangeType.Created) {
    return 'create';
  }
  if (kind === vscode.FileChangeType.Deleted) {
    return 'delete';
  }
  return 'modify';
}

function shouldIgnore(rel: string): boolean {
  const n = rel.replace(/\\/g, '/');
  return (
    n.startsWith('.contora/') ||
    n.startsWith('node_modules/') ||
    n.startsWith('out/') ||
    n.startsWith('dist/') ||
    n.includes('/.git/') ||
    n.endsWith('.map')
  );
}

/**
 * IDE change observation → Task Session ChangeEvents → idle boundary → Decision Evolution.
 * 优化.md Steps 1–3.
 */
export function registerDecisionEvolutionWatchers(
  context: vscode.ExtensionContext,
  sidebar: ContoraSidebarProvider,
): void {
  const scheduleBoundary = (folder: vscode.WorkspaceFolder) => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      void (async () => {
        try {
          const {
            detectTaskBoundary,
            runDecisionEvolutionDetect,
          } = await import('@contora/state-core');
          const boundary = await detectTaskBoundary(folder.uri.fsPath, {
            idleMs: IDLE_MS,
            aiOperationActive: aiBusy,
          });
          if (!boundary.should_run_evolution) {
            return;
          }
          await runDecisionEvolutionDetect(folder.uri.fsPath, {
            source: 'ide',
            sessionId: boundary.taskId,
            enhanceWithAi: true,
          });
          await sidebar.runDecisionReviewDetectAndPrompt();
        } catch (err) {
          console.warn('[Contorium] decision evolution boundary:', err);
        }
      })();
    }, IDLE_MS);
  };

  const onDocs = vscode.workspace.onDidChangeTextDocument((e) => {
    if (e.document.uri.scheme !== 'file') {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(e.document.uri);
    if (!folder) {
      return;
    }
    const rel = path.relative(folder.uri.fsPath, e.document.uri.fsPath);
    if (!rel || rel.startsWith('..') || shouldIgnore(rel)) {
      return;
    }
    void (async () => {
      try {
        const { publishChangeEvent } = await import('@contora/state-core');
        await publishChangeEvent(folder.uri.fsPath, {
          path: rel.replace(/\\/g, '/'),
          action: 'modify',
          source: 'ide',
        });
        scheduleBoundary(folder);
      } catch {
        /* best-effort */
      }
    })();
  });

  const watcher = vscode.workspace.createFileSystemWatcher('**/*');
  const onFs = async (uri: vscode.Uri, kind: vscode.FileChangeType) => {
    if (uri.scheme !== 'file') {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder) {
      return;
    }
    const rel = path.relative(folder.uri.fsPath, uri.fsPath);
    if (!rel || rel.startsWith('..') || shouldIgnore(rel)) {
      return;
    }
    try {
      const { publishChangeEvent } = await import('@contora/state-core');
      await publishChangeEvent(folder.uri.fsPath, {
        path: rel.replace(/\\/g, '/'),
        action: toAction(uri, kind),
        source: 'ide',
      });
      scheduleBoundary(folder);
    } catch {
      /* best-effort */
    }
  };

  context.subscriptions.push(
    onDocs,
    watcher,
    watcher.onDidCreate((uri) => void onFs(uri, vscode.FileChangeType.Created)),
    watcher.onDidChange((uri) => void onFs(uri, vscode.FileChangeType.Changed)),
    watcher.onDidDelete((uri) => void onFs(uri, vscode.FileChangeType.Deleted)),
    {
      dispose: () => {
        if (debounceTimer) {
          clearTimeout(debounceTimer);
        }
      },
    },
  );
}
