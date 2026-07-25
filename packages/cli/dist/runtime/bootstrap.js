import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { bumpWorkspaceActivity, setGitSubprocessAllowed, syncWorkspaceState, } from '@contora/state-core';
import { isDashboardWorkerRunning, stopDashboardWorker } from '../dashboard/daemon.js';
import { ensureDashboardWorker } from '../dashboard/ensure.js';
import { shouldPreferOsTerminal } from '../dashboard/spawn.js';
import { releaseDashboardSpawnLock, isDashboardSpawnPending } from '../dashboard/spawnLock.js';
function dashboardSessionSource(source) {
    if (source === 'mcp') {
        return 'mcp';
    }
    if (source === 'ide') {
        return 'ide';
    }
    return 'cli';
}
function newRuntimeId() {
    return `ctr-${Date.now().toString(36)}`;
}
async function readExistingRuntimeId(workspaceRoot) {
    try {
        const raw = await fs.readFile(path.join(workspaceRoot, '.contora', 'runtime.bootstrap.json'), 'utf8');
        const parsed = JSON.parse(raw);
        return typeof parsed.runtime_id === 'string' && parsed.runtime_id.length > 0
            ? parsed.runtime_id
            : undefined;
    }
    catch {
        return undefined;
    }
}
async function writeBootstrapArtifact(workspaceRoot, response) {
    const artifact = path.join(workspaceRoot, '.contora', 'runtime.bootstrap.json');
    await fs.mkdir(path.dirname(artifact), { recursive: true });
    await fs.writeFile(artifact, JSON.stringify({ ...response, at: Date.now() }, null, 2), 'utf8');
}
/**
 * Contorium Runtime Bootstrap — unified attach for IDE / MCP / CLI.
 * MCP initialize → this runs (not deferred to first file change).
 */
export async function bootstrapContoriumRuntime(workspaceRoot, source, opts) {
    const root = path.resolve(workspaceRoot);
    if (!opts?.skipInitialSync) {
        if (source !== 'mcp') {
            setGitSubprocessAllowed(true);
        }
        await syncWorkspaceState(root, source, { refreshGit: source !== 'mcp' });
    }
    await bumpWorkspaceActivity(root, {
        source,
        kind: 'sync',
        detail: 'bootstrap',
    });
    const workerSource = dashboardSessionSource(source);
    if (opts?.reopenDashboard) {
        await stopDashboardWorker(root);
        await releaseDashboardSpawnLock(root);
        await ensureDashboardWorker(root, workerSource, { preferTerminal: shouldPreferOsTerminal() });
        const response = {
            status: 'ok',
            runtime_id: newRuntimeId(),
            mode: 'attached',
            state: 'passive',
            source,
            workspaceRoot: root,
            features: {
                file_watch: true,
                ast_diff: true,
                agent_stream: true,
            },
        };
        await writeBootstrapArtifact(root, response);
        return response;
    }
    let alreadyRunning = (await isDashboardWorkerRunning(root)) || (await isDashboardSpawnPending(root));
    let attachedNow = false;
    if (!alreadyRunning) {
        await ensureDashboardWorker(root, workerSource, { preferTerminal: shouldPreferOsTerminal() });
        // Windows wscript → attach can lag; verify worker actually registered.
        let workerAlive = await waitForDashboardWorker(root, 8_000);
        if (!workerAlive) {
            await releaseDashboardSpawnLock(root);
            await ensureDashboardWorker(root, workerSource, { preferTerminal: shouldPreferOsTerminal() });
            workerAlive = await waitForDashboardWorker(root, 8_000);
        }
        attachedNow = workerAlive;
        if (!workerAlive) {
            console.error('[contorium] dashboard worker did not register after spawn — run: contorium dashboard open');
        }
    }
    const runtime_id = alreadyRunning && !opts?.reopenDashboard
        ? ((await readExistingRuntimeId(root)) ?? newRuntimeId())
        : newRuntimeId();
    const response = {
        status: 'ok',
        runtime_id,
        mode: alreadyRunning ? 'already_running' : 'attached',
        state: 'passive',
        source,
        workspaceRoot: root,
        features: {
            file_watch: true,
            ast_diff: true,
            agent_stream: true,
        },
    };
    await writeBootstrapArtifact(root, response);
    return response;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function waitForDashboardWorker(workspaceRoot, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (await isDashboardWorkerRunning(workspaceRoot)) {
            return true;
        }
        await sleep(250);
    }
    return isDashboardWorkerRunning(workspaceRoot);
}
