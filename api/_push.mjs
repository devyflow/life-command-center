import { createECDH, createHash } from 'node:crypto';
import { send } from '@vercel/queue';
import { sendNotification } from 'web-push';
import { reminderEntries } from '../client/reminder-times.js';
import { loadRegistry, mutateRegistry } from './_workspace.mjs';

const TOPIC = 'dvlife-reminders';
const HORIZON = 12 * 3600_000;
const MINUTE = 60_000;

export function vapid() {
  try {
    const privateKey = process.env.PUSH_PRIVATE_KEY;
    const curve = createECDH('prime256v1');
    curve.setPrivateKey(Buffer.from(privateKey,'base64url'));
    return { subject:'https://dvlife.vercel.app/', privateKey, publicKey:curve.getPublicKey().toString('base64url') };
  } catch { return null; }
}

export function normalizeSubscription(value) {
  let url;
  try { url = new URL(value?.endpoint); } catch { return null; }
  // Only send to the established browser push services. Never fetch arbitrary subscription URLs.
  const host = url.hostname;
  const supported = host==='fcm.googleapis.com' || host==='web.push.apple.com'
    || host.endsWith('.push.apple.com') || host.endsWith('.push.services.mozilla.com')
    || host.endsWith('.notify.windows.com') || host.endsWith('.wns.windows.com');
  const key = value?.keys?.p256dh, auth = value?.keys?.auth;
  if (!supported || url.protocol!=='https:' || url.port || url.username || url.password || url.hash
    || url.href.length>2000 || !/^[A-Za-z0-9_-]{87}$/.test(key) || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return null;
  if (Buffer.from(key,'base64url')[0] !== 4) return null;
  return { endpoint:url.href, keys:{ p256dh:key, auth } };
}

function isActive(registry, workspace, deviceId) {
  const session = registry.sessions[deviceId];
  return session && !session.revokedAt && Date.parse(session.expiresAt) > Date.now()
    && session.accountId === workspace.ownerAccountId && registry.accounts[session.accountId]?.status === 'active';
}

function entriesFor(workspace, device, now) {
  return reminderEntries(workspace.state,workspace.state?.meta?.timeZone || device.timeZone,now)
    .filter(entry=>!device.sent?.[entry.key]);
}

export function nextWake(entries, now) {
  const next = entries[0]?.at;
  if (next === undefined) return null;
  const bounded = Math.min(next,now+HORIZON);
  return Math.max(Math.floor(now/MINUTE),Math.ceil(bounded/MINUTE))*MINUTE;
}

async function schedule(registry, workspace, deviceId, device, deferDue = false) {
  if (!isActive(registry,workspace,deviceId)) return;
  const now = Date.now();
  const next = nextWake(entriesFor(workspace,device,now),now);
  if (next === null) return;
  const at = deferDue && next <= now ? (Math.floor(now/MINUTE)+1)*MINUTE : next;
  const dedupe = createHash('sha256').update(`${workspace.id}:${deviceId}:${at}`).digest('hex');
  await send(TOPIC,{workspaceId:workspace.id,deviceId},{
    idempotencyKey:dedupe,delaySeconds:Math.max(0,Math.ceil((at-now)/1000)),retentionSeconds:86400,
  });
}

export async function scheduleWorkspaceReminders(registry, workspace) {
  if (!vapid() || !workspace?.pushDevices) return;
  const jobs = await Promise.allSettled(Object.entries(workspace.pushDevices).map(([id,device])=>schedule(registry,workspace,id,device)));
  if (jobs.some(result=>result.status==='rejected')) throw new Error('Could not schedule device alerts.');
}

export async function deliverPush(device, data) {
  const vapidDetails = vapid();
  if (!vapidDetails) throw new Error('Device alerts are not configured.');
  await sendNotification(device.subscription,JSON.stringify(data),{
    TTL:1800, urgency:'normal', timeout:6500, vapidDetails,
  });
}

export async function queueTestAlert(workspaceId,deviceId) {
  await send(TOPIC,{workspaceId,deviceId,testAt:Date.now()},{delaySeconds:5,retentionSeconds:3600});
}

export async function dispatchReminder({workspaceId,deviceId,testAt}) {
  const { registry } = await loadRegistry();
  const workspace = registry.workspaces[workspaceId], device = workspace?.pushDevices?.[deviceId];
  if (!device || !isActive(registry,workspace,deviceId)) return;
  if (testAt) {
    await deliverPush(device,{title:'DVLife test alert',body:'Device notifications are working.',key:'test-'+testAt,path:'today',workspace:workspaceId});
    return;
  }
  const now = Date.now();
  const due = entriesFor(workspace,device,now).filter(entry=>entry.at<=now).slice(0,12);
  const delivered = [];
  let failure, gone = false;
  for (const entry of due) {
    try {
      await deliverPush(device,{
        title:entry.task ? 'Scheduled task reminder' : 'Bulletin board reminder',
        body:entry.task ? 'Open DVLife to see the task.' : 'Open DVLife to read your note.',
        key:entry.key, taskId:entry.taskId, workspace:workspace.id, path:entry.note?'board':'today',
      });
      delivered.push(entry.key);
    } catch (error) {
      if ([404,410].includes(error.statusCode)) { gone = true; break; }
      failure = error;
    }
  }
  if (delivered.length || gone) {
    const saved = await mutateRegistry(current => {
      const latest = current.workspaces[workspaceId]?.pushDevices?.[deviceId];
      if (!latest || latest.subscription.endpoint !== device.subscription.endpoint) return;
      if (gone) { delete current.workspaces[workspaceId].pushDevices[deviceId]; return; }
      const sent = Object.entries(latest.sent || {}).filter(([,at])=>at>now-7*86400_000);
      latest.sent = Object.fromEntries([...sent,...delivered.map(key=>[key,now])].slice(-240));
    });
    if (!failure && !gone) {
      const latest = saved.registry.workspaces[workspaceId];
      const subscribed = latest?.pushDevices?.[deviceId];
      if (subscribed) {
        // Batches over the delivery limit continue at the next minute.
        await schedule(saved.registry,latest,deviceId,subscribed,true);
      }
    }
  } else if (!failure) {
    await schedule(registry,workspace,deviceId,device);
  }
  if (failure) throw new Error('Push service did not accept a reminder.');
}
