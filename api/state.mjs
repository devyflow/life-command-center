import { json, readJsonBody, sameOrigin, sessionDetails } from "./_auth.mjs";
import { accountFromSession, addAutomaticBackup, loadRegistry, mutateRegistry } from "./_workspace.mjs";
import { scheduleWorkspaceReminders } from "./_push.mjs";

export default async function handler(request, response) {
  if (!["GET","PUT"].includes(request.method)) return json(response, { error:"Method not allowed" }, 405);
  if (request.method === "PUT" && !sameOrigin(request)) return json(response, { error:"Origin rejected" }, 403);
  const session = sessionDetails(request);
  if (!session) return json(response, { error:"Sign in required" }, 401);
  try {
    const workspaceId = request.headers["x-workspace-id"];
    const resolve = registry => session.legacy ? { account:registry.accounts.owner, workspace:registry.workspaces.owner } : accountFromSession(registry, session);
    if (request.method === "GET") {
      const { registry } = await loadRegistry();
      const resolved = resolve(registry);
      if (!resolved) return json(response, { error:"This session is no longer active" }, 401);
      if (workspaceId && workspaceId !== resolved.workspace.id) return json(response, { error:"The active workspace changed. Reopen the workspace to sync." }, 409);
      return json(response, { state:resolved.workspace.state, revision:Number(resolved.workspace.revision || 0), updatedAt:resolved.workspace.updatedAt || null });
    }
    const body = await readJsonBody(request);
    if (body?.syncVersion !== 2 || !workspaceId) return json(response, { error:"Reload this app to resume safe synchronization." }, 428);
    if (!body?.state || !Array.isArray(body.state.tasks)) return json(response, { error:"Invalid task state" }, 400);
    if (JSON.stringify(body.state).length > 700_000) return json(response, { error:"Workspace is too large" }, 413);
    const saved = await mutateRegistry(registry => {
      const active = resolve(registry);
      if (!active) throw Object.assign(new Error("This session is no longer active"),{status:401});
      if (workspaceId !== active.workspace.id) throw Object.assign(new Error("The active workspace changed. Reopen the workspace to sync."),{status:409});
      const currentRevision = Number(active.workspace.revision || 0), baseRevision = Number(body.baseRevision || 0);
      if (baseRevision !== currentRevision) {
        throw Object.assign(new Error("revision_conflict"), {
          conflict:{ state:active.workspace.state, revision:currentRevision, updatedAt:active.workspace.updatedAt || null },
        });
      }
      addAutomaticBackup(registry,active.workspace);
      active.workspace.state = body.state;
      active.workspace.revision = currentRevision + 1;
      active.workspace.updatedAt = new Date().toISOString();
      return { revision:active.workspace.revision, updatedAt:active.workspace.updatedAt };
    });
    await scheduleWorkspaceReminders(saved.registry,saved.registry.workspaces[workspaceId]).catch(error=>console.warn(error.message));
    return json(response, { ok:true, ...saved.result });
  } catch (error) {
    if (error.conflict) return json(response, { error:error.message, ...error.conflict }, 409);
    return json(response, { error:error.message || "Cloud workspace is unavailable" }, error.status || 502);
  }
}
