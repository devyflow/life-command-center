import { createHash, randomBytes } from 'node:crypto';
import { json, readJsonBody, sameOrigin, sessionDetails } from './_auth.mjs';
import { accountFromSession, loadRegistry, mutateRegistry } from './_workspace.mjs';
import { validZone, wallTime } from '../client/reminder-times.js';

const DAY = 86400_000;
const MINUTE = 60_000;
const hash = token => createHash('sha256').update(token).digest('hex');
const id = () => randomBytes(6).readUIntBE(0, 6);
const clean = (value, max) => typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
const fail = (status, message, fields) => { throw Object.assign(new Error(message), { status, fields }); };
const unavailable = () => fail(410, 'This link has expired, been used, or been revoked. Ask the host for a new link.');

function ownWorkspace(registry, session, expectedWorkspace) {
  const resolved = session.legacy ? { account:registry.accounts.owner, workspace:registry.workspaces.owner } : accountFromSession(registry, session);
  if (!resolved) fail(401, 'Sign in to manage booking.');
  if (resolved.workspace.id !== expectedWorkspace || resolved.account.workspaceId !== resolved.workspace.id) {
    fail(403, 'Open your own workspace to manage booking.');
  }
  return resolved.workspace;
}

function busyEntries(workspace, fallbackZone) {
  return (workspace.state?.tasks || []).filter(task => task.progress < 100 && Number(task.duration) > 0)
    .map(task => {
      const start = wallTime(task.date, task.start, task.timeZone || workspace.state?.meta?.timeZone || fallbackZone);
      return { task, start, end:start + Number(task.duration) * MINUTE };
    }).filter(({start,end}) => Number.isFinite(start) && Number.isFinite(end));
}

function windowsFor(workspace, zone, now) {
  return (workspace.state?.availability || []).map(window => {
    const timeZone = validZone(window.timeZone) ? window.timeZone : zone;
    const start = wallTime(window.date, window.start, timeZone);
    const end = wallTime(window.date, window.end, timeZone);
    return {
      id:window.id, label:clean(window.label,120), timeZone, start, end,
      max:Math.min(Math.floor(Number(window.max)), Math.floor((end-start)/MINUTE), 480),
    };
  }).filter(window => window.end > now && window.max >= 5).sort((a,b)=>a.start-b.start);
}

function isFree(busy, start, end) {
  return !busy.some(item => item.start < end && item.end > start);
}

function view(workspace, zone, now) {
  const busy = busyEntries(workspace, zone);
  return {
    timeZone:zone,
    windows:windowsFor(workspace, zone, now).slice(0,60).map(window => {
      const times = [];
      const step = 5 * MINUTE;
      for (let start = Math.ceil(Math.max(window.start,now) / step) * step; start < window.end; start += step) {
        const nextBusy = busy.filter(item => item.end > start).reduce((limit,item)=>Math.min(limit,Math.max(start,item.start)),window.end);
        const max = Math.min(window.max, Math.floor((nextBusy-start)/MINUTE));
        if (max >= 5) times.push({ start, max });
      }
      return { ...window, times };
    }).filter(window => window.times.length),
    busy:busy.filter(({task,end})=>task.publish === true && end > now)
      .map(({task,start,end})=>({ label:clean(task.publicTitle,100) || 'Busy', start, end })).sort((a,b)=>a.start-b.start),
  };
}

function guestWorkspace(registry, token, now) {
  const digest = hash(token);
  const workspace = Object.values(registry?.workspaces || {}).find(item=>item.booking?.hash===digest);
  const active = workspace && registry.accounts[workspace.ownerAccountId]?.status === 'active';
  if (!active || workspace.booking.usedAt || workspace.booking.expiresAt <= now) unavailable();
  return workspace;
}

function guestFields(body) {
  const limits = { name:80, purpose:160, outcome:300, urgency:100, flexibility:100, note:600 };
  const result = Object.fromEntries(Object.entries(limits).map(([field,max])=>[field,clean(body[field],max)]));
  const invalid = Object.keys(limits).filter(field => !result[field] && (field !== 'note' || body.note));
  if (invalid.length) fail(400, 'Check the highlighted fields and try again.', invalid);
  return result;
}

export default async function booking(request, response) {
  if (request.method !== 'POST') return json(response, { error:'Method not allowed' },405);
  if (!sameOrigin(request)) return json(response, { error:'Origin rejected' },403);
  try {
    if (Number(request.headers['content-length']) > 8_000) fail(413, 'Request is too large.');
    const body = await readJsonBody(request).catch(()=>null);
    if (!body || typeof body !== 'object') fail(400, 'Invalid booking request.');
    const now = Date.now();
    if (body.action === 'view' || body.action === 'submit') {
      const token = body.token;
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(token)) unavailable();
      if (body.action === 'view') {
        const { registry } = await loadRegistry({initialize:false});
        const workspace = guestWorkspace(registry,token,now);
        return json(response, view(workspace,workspace.booking.timeZone,now));
      }
      const fields = guestFields(body);
      const saved = await mutateRegistry(registry => {
        const workspace = guestWorkspace(registry,token,Date.now());
        const clock = Date.now();
        const window = windowsFor(workspace,workspace.booking.timeZone,clock).find(item=>item.id===body.windowId);
        const start = body.start, duration = body.duration;
        if (!window || !Number.isSafeInteger(start) || !Number.isSafeInteger(duration) || duration < 5
          || duration > window.max || start < Math.max(clock,window.start)
          || start + duration*MINUTE > window.end || start % (5*MINUTE)
          || !isFree(busyEntries(workspace,workspace.booking.timeZone),start,start+duration*MINUTE)) {
          fail(409,'That time is no longer available. Choose another time.', ['start']);
        }
        const parts = new Intl.DateTimeFormat('en-CA',{ timeZone:window.timeZone, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' })
          .formatToParts(start);
        const p = Object.fromEntries(parts.map(({type,value})=>[type,value]));
        const item = {
          id:id(), ...fields, date:`${p.year}-${p.month}-${p.day}`, start:`${p.hour}:${p.minute}`,
          timeZone:window.timeZone, startAt:start, duration, status:'pending', source:'booking', createdAt:new Date(clock).toISOString(),
          safe:true, impact:'Within a shared free window when requested.',
        };
        workspace.state.requests ||= [];
        workspace.state.requests.unshift(item);
        workspace.revision += 1;
        workspace.updatedAt = item.createdAt;
        workspace.booking.usedAt = clock;
        return { ok:true };
      });
      return json(response,saved.result,201);
    }

    const session = sessionDetails(request);
    if (!session) fail(401,'Sign in to manage booking.');
    const expected = request.headers['x-workspace-id'];
    if (body.action === 'status') {
      const { registry } = await loadRegistry();
      const workspace = ownWorkspace(registry,session,expected);
      const link = workspace.booking;
      return json(response, { status:!link?'none':link.usedAt?'used':link.expiresAt<=now?'expired':'active', expiresAt:link?.expiresAt });
    }
    const saved = await mutateRegistry(registry => {
      const workspace = ownWorkspace(registry,session,expected);
      if (body.action === 'create') {
        if (!validZone(body.timeZone)) fail(400,'Choose a valid time zone.');
        if (!windowsFor(workspace,body.timeZone,now).length) fail(409,'Add a future free window first.');
        const token = randomBytes(24).toString('base64url');
        const expiresAt = now + 2*DAY;
        workspace.booking = { hash:hash(token), expiresAt, timeZone:body.timeZone };
        return { token, expiresAt, status:'active' };
      }
      if (body.action === 'revoke') {
        delete workspace.booking;
        return { status:'none' };
      }
      if (body.action !== 'resolve') fail(400,'Unknown booking action.');
      const item = workspace.state?.requests?.find(entry=>entry.id===body.id && entry.source==='booking');
      if (!item || item.status !== 'pending') fail(409,'This request has already been changed. Refresh Requests.');
      if (!['approve','decline'].includes(body.decision)) fail(400,'Choose a valid request decision.');
      if (body.decision === 'approve') {
        if (item.startAt < Date.now() || !isFree(busyEntries(workspace,item.timeZone),item.startAt,item.startAt+item.duration*MINUTE)) {
          fail(409,'That time has passed or now overlaps your plan. Decline this request or free up the time.');
        }
        workspace.state.tasks.push({
          id:id(), title:item.purpose, area:'Career', category:'Meetings', date:item.date, start:item.start, timeZone:item.timeZone,
          duration:item.duration, plan:'fixed', progress:0, energy:'medium', next:item.outcome, timer:false,
          publish:false, calendar:true, postponed:0, bookingRequestId:item.id,
        });
      }
      item.status = body.decision === 'approve' ? 'approved' : 'declined';
      item.resolvedAt = new Date().toISOString();
      workspace.updatedAt = item.resolvedAt;
      workspace.revision += 1;
      return { status:item.status, revision:workspace.revision, state:workspace.state };
    });
    return json(response,saved.result);
  } catch (error) {
    return json(response,{ error:error.status ? error.message : 'Booking is temporarily unavailable. Try again shortly.', fields:error.fields },error.status || 503);
  }
}
