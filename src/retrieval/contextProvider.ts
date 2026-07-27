/**
 * IDE Context Provider — builds Retrieval package for active editor / task (优化.md §15).
 */
import * as vscode from 'vscode';
import {
  EMPTY_RETRIEVAL_STATUS,
  summarizeContextPackage,
  type SidebarRetrievalStatus,
} from './retrievalStatus.js';

export async function buildSidebarRetrievalStatus(
  folder: vscode.WorkspaceFolder,
  opts?: { text?: string; mode?: 'context' | 'execution' | 'handoff' | 'intelligence' | 'history' },
): Promise<SidebarRetrievalStatus> {
  try {
    const { retrieveContext } = await import('@contora/state-core');
    const editor = vscode.window.activeTextEditor;
    const files: string[] = [];
    if (editor && editor.document.uri.scheme === 'file') {
      const rel = vscode.workspace.asRelativePath(editor.document.uri, false);
      if (rel && !rel.startsWith('..')) {
        files.push(rel.replace(/\\/g, '/'));
      }
    }
    const pkg = await retrieveContext(folder.uri.fsPath, {
      source: 'ide',
      mode: opts?.mode ?? 'context',
      intent: 'modify',
      taskContext: {
        text: opts?.text ?? (files[0] ? `working on ${files[0]}` : undefined),
        files,
      },
    });
    const status = summarizeContextPackage(pkg);
    status.mode = opts?.mode ?? 'context';
    return status;
  } catch (err) {
    console.warn('[Contorium] retrieval status:', err);
    return { ...EMPTY_RETRIEVAL_STATUS, line: 'Context build failed' };
  }
}

/** Copy prepared context markdown to clipboard for AI chat injection. */
export async function copyRetrievalContextToClipboard(
  folder: vscode.WorkspaceFolder,
  opts?: { text?: string; mode?: 'context' | 'execution' },
): Promise<{ ok: boolean; line: string }> {
  try {
    const { retrieveContext } = await import('@contora/state-core');
    const editor = vscode.window.activeTextEditor;
    const files: string[] = [];
    if (editor && editor.document.uri.scheme === 'file') {
      const rel = vscode.workspace.asRelativePath(editor.document.uri, false);
      if (rel && !rel.startsWith('..')) {
        files.push(rel.replace(/\\/g, '/'));
      }
    }
    const pkg = await retrieveContext(folder.uri.fsPath, {
      source: 'ide',
      mode: opts?.mode ?? 'execution',
      intent: 'modify',
      taskContext: {
        text: opts?.text ?? (files[0] ? `before editing ${files[0]}` : 'prepare AI context'),
        files,
      },
      bypassCache: true,
    });
    await vscode.env.clipboard.writeText(pkg.markdown);
    const status = summarizeContextPackage(pkg);
    return { ok: true, line: `Copied · ${status.line}` };
  } catch (err) {
    return { ok: false, line: err instanceof Error ? err.message : String(err) };
  }
}
