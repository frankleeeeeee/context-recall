import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveCliDistModule } from './cliResolve.js';
import { attachDashboardFallback } from './dashboardAttach.js';
const attachScheduled = new Set();
/**
 * MCP initialize → in-process bootstrap when possible; hidden node spawn fallback.
 * Never npx/npm exec (Codex shows "npm exec contorium bootstrap" flash window).
 */
export async function ensureMcpDashboardAttached(workspaceRoot) {
    const resolved = path.resolve(workspaceRoot);
    if (attachScheduled.has(resolved)) {
        return;
    }
    attachScheduled.add(resolved);
    setTimeout(() => attachScheduled.delete(resolved), 60_000);
    const bootstrapJs = resolveCliDistModule('runtime/bootstrap.js');
    if (bootstrapJs) {
        try {
            const mod = await import(pathToFileURL(bootstrapJs).href);
            const result = await mod.bootstrapContoriumRuntime(resolved, 'mcp', { skipInitialSync: true });
            const daemonJs = resolveCliDistModule('dashboard/daemon.js');
            if (daemonJs) {
                const daemon = await import(pathToFileURL(daemonJs).href);
                if (await daemon.isDashboardWorkerRunning(resolved)) {
                    console.error(`[contorium-mcp] dashboard ${result?.mode ?? 'attached'} (worker running)`);
                    return;
                }
            }
            console.error('[contorium-mcp] bootstrap finished but dashboard worker not running — fallback spawn');
        }
        catch (err) {
            console.error('[contorium-mcp] in-process bootstrap failed:', err instanceof Error ? err.message : err);
        }
    }
    else {
        console.error('[contorium-mcp] CLI dist not found — using fallback attach (set CONTORIUM_CLI_PATH if needed)');
    }
    await attachDashboardFallback(resolved);
}
