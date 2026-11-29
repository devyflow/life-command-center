import { json, readJsonBody, sameOrigin, sessionDetails } from './_auth.mjs';
import { accountFromSession, loadRegistry, mutateRegistry } from './_workspace.mjs';
import { normalizeSubscription, queueTestAlert, scheduleWorkspaceReminders, vapid } from './_push.mjs';
import { validZone } from '../client/reminder-times.js';

function authorized(registry, session, expected) {
  const resolved = accountFromSession(registry,session);
  if (!resolved || resolved.workspace.id !== expected || resolved.account.workspaceId !== expected || !session.claims.sessionId) {
    throw Object.assign(new Error('Use your own signed-in workspace for device alerts.'),{status:403});
  }
  return resolved.workspace;
}

export default async function reminders(request,response) {
  if (request.method !== 'POST') return json(response,{error:'Method not allowed'},405);
  if (!sameOrigin(request)) return json(response,{error:'Origin rejected'},403);
  const session = sessionDetails(request);
  if (!session) return json(response,{error:'Sign in to use device alerts.'},401);
  try {
    const expected = request.headers['x-workspace-id'], deviceId = session.claims?.sessionId;
    const body = await readJsonBody(request).catch(()=>null);
    const config = vapid();
    if (body?.action === 'status' || body?.action === 'test') {
      const { registry } = await loadRegistry();
      const workspace = authorized(registry,session,expected);
      const device = workspace.pushDevices?.[deviceId];
      if (body.action === 'status') return json(response,{available:Boolean(config),enabled:Boolean(config&&device),publicKey:config?.publicKey});
      if (!device) return json(response,{error:'Enable device alerts first.'},409);
      await queueTestAlert(expected,deviceId);
      return json(response,{ok:true});
    }
    if (body?.action === 'disable') {
      await mutateRegistry(registry=>{
        const workspace = authorized(registry,session,expected);
        if (workspace.pushDevices) delete workspace.pushDevices[deviceId];
      });
      return json(response,{ok:true});
    }
    if (body?.action !== 'enable') return json(response,{error:'Unknown device alert action.'},400);
    if (!config) return json(response,{error:'Device alerts are not configured.'},503);
    const subscription = normalizeSubscription(body.subscription);
    if (!subscription || !validZone(body.timeZone)) return json(response,{error:'This browser did not provide a supported push subscription.'},400);
    const saved = await mutateRegistry(registry=>{
      const workspace = authorized(registry,session,expected);
      // A retained browser endpoint belongs only to the most recently opted-in session.
      for (const other of Object.values(registry.workspaces)) {
        for (const [id,device] of Object.entries(other.pushDevices || {})) {
          if (device.subscription.endpoint === subscription.endpoint) delete other.pushDevices[id];
        }
      }
      workspace.pushDevices ||= {};
      if (Object.keys(workspace.pushDevices).length >= 12) throw Object.assign(new Error('Turn off alerts on an unused device first.'),{status:409});
      workspace.pushDevices[deviceId] = {subscription,timeZone:body.timeZone,sent:{}};
    });
    await scheduleWorkspaceReminders(saved.registry,saved.registry.workspaces[expected]);
    return json(response,{ok:true});
  } catch (error) {
    return json(response,{error:error.status?error.message:'Device alerts are temporarily unavailable. Try again shortly.'},error.status || 503);
  }
}
