import { mergeWorkspace, sameValue } from './workspace-sync.js';
import { reminderEntries } from './reminder-times.js';
const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const DAY = 86400000;
const STANDALONE_MODE = window.matchMedia('(display-mode: standalone)').matches || Boolean(navigator.standalone);
const LIGHTWEIGHT_MODE = STANDALONE_MODE || window.matchMedia('(max-width: 760px), (pointer: coarse), (prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('app-standalone', STANDALONE_MODE);
document.body.classList.toggle('performance-mode', LIGHTWEIGHT_MODE);
const ACCENTS = new Set(['lime','blue','coral','violet','amber']);
let accentPreference = 'lime';
try { accentPreference=localStorage.getItem('life-command-accent')||'lime'; } catch {}
if(!ACCENTS.has(accentPreference))accentPreference='lime';
function updateAccentControl(){$$('[data-accent]').forEach(button=>{const active=button.dataset.accent===accentPreference;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});}
function applyAccent(value,{announce=false}={}){accentPreference=ACCENTS.has(value)?value:'lime';document.documentElement.dataset.accent=accentPreference;try{localStorage.setItem('life-command-accent',accentPreference);}catch{}updateAccentControl();document.dispatchEvent(new Event('life-accent-change'));if(announce)toast('Accent updated','The interface colour changed on this device.');}
applyAccent(accentPreference);
const iso = (date = new Date()) => {
  const d = new Date(date); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
const addDays = (n, date = new Date()) => new Date(new Date(date).getTime() + n * DAY);
const uid = () => Date.now() + Math.floor(Math.random() * 9999);
const esc = (value = '') => { const d = document.createElement('div'); d.textContent = value; return d.innerHTML.replaceAll('"','&quot;').replaceAll("'",'&#39;'); };
const safeUrl = value => { try { const url=new URL(String(value||''));return ['http:','https:'].includes(url.protocol)?url.href:''; } catch { return ''; } };
const mins = time => { const [h, m] = String(time || '00:00').split(':').map(Number); return h * 60 + m; };
const clock = total => { const h = Math.floor(total / 60), m = total % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const duration = n => n >= 60 ? `${Math.floor(n / 60)}h${n % 60 ? ` ${n % 60}m` : ''}` : `${n}m`;
const dateLabel = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const dayLong = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const DEFAULT_TAXONOMY = [
  { name:'Career', color:'#ff7962', categories:['College','DSA','Meetings','Projects'] },
  { name:'Personal', color:'#75a6ff', categories:['Health','Home','Relationships','Paper capture'] },
  { name:'Growth', color:'#9cbe52', categories:['Learning','Reading','Skills'] }
];
const color = area => state?.taxonomy?.find(item=>item.name===area)?.color || DEFAULT_TAXONOMY.find(item=>item.name===area)?.color || '#9cbe52';

const seed = {
  tasks: [
    { id: 101, title: 'Finish portfolio case study', area: 'Career', category: 'Projects', duration: 90, energy: 'high', date: iso(), start: '08:30', plan: 'fixed', progress: 40, next: 'Write the results section', timer: true, publish: false, calendar: true, postponed: 0 },
    { id: 102, title: 'Solve two graph problems', area: 'Career', category: 'DSA', duration: 60, energy: 'high', date: iso(), start: '11:00', plan: 'fixed', progress: 20, next: 'Open the shortest-path problem', timer: true, publish: false, calendar: false, postponed: 0 },
    { id: 103, title: 'College assignment review', area: 'Career', category: 'College', duration: 45, energy: 'medium', date: iso(), start: '14:00', plan: 'fixed', progress: 65, next: 'Check question 4 calculations', timer: true, publish: true, publicTitle: 'Focused work', calendar: true, postponed: 0 },
    { id: 104, title: 'Evening workout', area: 'Personal', category: 'Health', duration: 60, energy: 'medium', date: iso(), start: '17:30', plan: 'fixed', progress: 0, next: 'Change into training clothes', timer: false, publish: false, calendar: true, postponed: 0 },
    { id: 105, title: 'Update portfolio website', area: 'Career', category: 'Projects', duration: 120, energy: 'high', date: iso(), start: null, plan: 'today', progress: 10, next: '', timer: true, publish: false, calendar: false, postponed: 4, stale: 9 },
    { id: 106, title: 'Take the mock test', area: 'Career', category: 'College', duration: 120, energy: 'high', date: iso(addDays(1)), start: null, windowStart: '10:00', windowEnd: '22:00', decideBy: iso(), plan: 'window', progress: 0, next: 'Prepare calculator and rough sheets', timer: true, publish: false, calendar: true, postponed: 0 },
    { id: 107, title: 'Request college transcript', area: 'Career', category: 'College', duration: 20, energy: 'low', date: null, start: null, plan: 'inbox', progress: 0, next: '', timer: false, publish: false, calendar: false, postponed: 0 },
    { id: 108, title: 'Buy groceries for the week', area: 'Personal', category: 'Home', duration: 40, energy: 'low', date: null, start: null, plan: 'inbox', progress: 0, next: '', timer: false, publish: false, calendar: false, postponed: 0 },
    { id: 109, title: 'Read systems design chapter', area: 'Growth', category: 'Learning', duration: 45, energy: 'medium', date: null, start: null, plan: 'inbox', progress: 0, next: 'Open chapter 6', timer: true, publish: false, calendar: false, postponed: 0 }
  ],
  availability: [
    { id: 301, date: iso(), start: '16:00', end: '17:00', label: 'Open for a focused conversation', max: 45 },
    { id: 302, date: iso(addDays(1)), start: '13:00', end: '15:00', label: 'Available for planning or feedback', max: 60 }
  ],
  requests: [
    { id: 201, name: 'Aarav Mehta', initials: 'AM', date: iso(), start: '16:15', duration: 45, purpose: 'Review project architecture', outcome: 'Leave with a final database and deployment decision.', urgency: 'This week', flexibility: 'Can move ±2 hours', note: 'I have prepared two options and will send them before the call.', status: 'pending', impact: 'This consumes the transition before your workout and leaves only 15 minutes of buffer.', safe: false },
    { id: 202, name: 'Priya Shah', initials: 'PS', date: iso(addDays(1)), start: '13:30', duration: 30, purpose: 'College event coordination', outcome: 'Assign owners and confirm the submission date.', urgency: 'Before Monday', flexibility: 'Any time 1–3 PM', note: 'We should need no more than 30 minutes.', status: 'pending', impact: 'Fits inside published free time and does not displace planned work.', safe: true }
  ],
  profile: { xp: 340, streak: 5, bestStreak: 5, sessions: 8, accuratePlans: 6, lastProductive: iso(addDays(-1)) },
  share: { token: 'focus-7K3P', oneTime: true, expires: true, approval: true, questions: true, privacy: true },
  taxonomy: DEFAULT_TAXONOMY
};

const STORE_BASE = 'life-command-v4';
const clone = obj => JSON.parse(JSON.stringify(obj));
let activeStoreKey = null;
let state = clone(seed);
let ui = { view: 'today', space: null, category: null, planningDate: iso(), rescueId: null, timer: null, reminderTaskId:null, taskFilter: 'open', requestFilter: 'pending', plannerSelected: null, completionTaskId:null, completionMode:'complete', boardId: 'workstation', editBoardId:null, boardNoteId: null, boardMenuId: null, paperMenuId:null, libraryId: null, libraryFilter: 'active', libraryQuery: '' };
const CANVAS_VIEW_STORE='life-command-canvas-view-v1';
let canvasView={paper:{locked:true,zoom:LIGHTWEIGHT_MODE?'fit':1},board:{locked:true,zoom:LIGHTWEIGHT_MODE?'fit':1}};
try{const saved=JSON.parse(localStorage.getItem(CANVAS_VIEW_STORE)||'{}');['paper','board'].forEach(kind=>{if(saved[kind]?.zoom==='fit'||Number.isFinite(Number(saved[kind]?.zoom)))canvasView[kind].zoom=saved[kind].zoom==='fit'?'fit':Math.max(.25,Math.min(1.4,Number(saved[kind].zoom)));});}catch{}
function saveCanvasView(){try{localStorage.setItem(CANVAS_VIEW_STORE,JSON.stringify({paper:{zoom:canvasView.paper.zoom},board:{zoom:canvasView.board.zoom}}));}catch{}}
function canvasNodes(kind){return{wrap:$(`#${kind==='paper'?'paperBoardWrap':'bulletinWrap'}`),stage:$(`#${kind==='paper'?'paperStage':'bulletinStage'}`),board:$(`#${kind==='paper'?'paperBoard':'bulletinBoard'}`),label:$(`[data-canvas-zoom-label="${kind}"]`)}};
function canvasResolvedZoom(kind){const {wrap}=canvasNodes(kind),preferred=canvasView[kind].zoom;if(preferred!=='fit')return Math.max(.25,Math.min(1.4,Number(preferred)||1));return Math.max(.25,Math.min(1,(Math.max(280,wrap?.clientWidth||1180)-4)/1180));}
function applyCanvasView(kind,{preserveCenter=false}={}){const {wrap,stage,board,label}=canvasNodes(kind);if(!wrap||!stage||!board)return;const previous=Number(wrap.dataset.zoom)||canvasResolvedZoom(kind),centerX=(wrap.scrollLeft+wrap.clientWidth/2)/previous,centerY=(wrap.scrollTop+wrap.clientHeight/2)/previous,zoom=canvasResolvedZoom(kind);board.style.transform=`scale(${zoom})`;stage.style.width=`${Math.ceil(1180*zoom)}px`;stage.style.height=`${Math.ceil(board.offsetHeight*zoom)}px`;wrap.dataset.zoom=String(zoom);wrap.classList.toggle('canvas-surface-locked',canvasView[kind].locked);wrap.classList.toggle('canvas-surface-editing',!canvasView[kind].locked);if(label)label.textContent=`${Math.round(zoom*100)}%`;if(preserveCenter){wrap.scrollLeft=Math.max(0,centerX*zoom-wrap.clientWidth/2);wrap.scrollTop=Math.max(0,centerY*zoom-wrap.clientHeight/2);}}
function setCanvasZoom(kind,action){if(!canvasView[kind])return;const current=canvasResolvedZoom(kind);canvasView[kind].zoom=action==='fit'?'fit':Math.max(.25,Math.min(1.4,current+(action==='in'?0.1:-0.1)));saveCanvasView();applyCanvasView(kind,{preserveCenter:true});}
function setCanvasLock(kind){if(!canvasView[kind])return;const unlocking=canvasView[kind].locked;if(unlocking){canvasView.paper.locked=true;canvasView.board.locked=true;}canvasView[kind].locked=!unlocking;paperRuntime.drag=null;bulletinRuntime.drag=null;render();toast(canvasView[kind].locked?`${kind==='paper'?'Paper':'Board'} locked`:`${kind==='paper'?'Paper':'Board'} editing on`,canvasView[kind].locked?'Scroll and zoom safely. Nothing can move by accident.':'Drag and layout controls are active until you leave this space or lock it again.');}
function requireCanvasEditing(kind){if(!canvasView[kind]?.locked)return true;toast(`${kind==='paper'?'Paper':'Board'} is locked`,'Tap the Locked control before changing its layout.');return false;}
function canvasAutoScroll(wrap,event){if(!wrap)return;const rect=wrap.getBoundingClientRect(),edge=Math.min(72,Math.max(38,rect.width*.1)),step=18;if(event.clientX<rect.left+edge)wrap.scrollLeft-=step;else if(event.clientX>rect.right-edge)wrap.scrollLeft+=step;if(event.clientY<rect.top+edge)wrap.scrollTop-=step;else if(event.clientY>rect.bottom-edge)wrap.scrollTop+=step;}
function closeNavigationMenu(){const menu=$('#navigationMenu'),trigger=$('#navigationTrigger');if(!menu||!trigger)return;menu.classList.remove('open');menu.setAttribute('aria-hidden','true');trigger.setAttribute('aria-expanded','false');}
function toggleNavigationMenu(force){const menu=$('#navigationMenu'),trigger=$('#navigationTrigger');if(!menu||!trigger)return;const open=typeof force==='boolean'?force:!menu.classList.contains('open');menu.classList.toggle('open',open);menu.setAttribute('aria-hidden',String(!open));trigger.setAttribute('aria-expanded',String(open));if(open)setTimeout(()=>menu.querySelector('button[data-view]')?.focus(),20);}
let timerHandle = null;
let sync = { ready: false, revision: 0, base: null, dirty: false, saving: false, timer: null, conflict: null, draftKey: null, recoveredDraft: null, user: null, workspace: null, viewingAsOwner: false, account: null };
let taxonomyDraft = null;
let installPrompt = null;
let toastTimer = null;
let toastAction = null;
let modalReturnFocus = null;
let updateAvailable = false;
function normalizeStateShape() {
  state.paper ||= { title: 'Everything on my mind', strokes: [], shapes: [], texts: [{ id: 9001, x: 7.5, y: 11.5, text: 'Do what matters. Leave room to breathe.', type: 'note' }], layout: {}, sequence: [] };
  state.paper.strokes ||= []; state.paper.shapes ||= []; state.paper.texts ||= []; state.paper.layout ||= {}; state.paper.sequence ||= []; state.paper.imports ||= [];
  state.paper.texts.forEach(note=>{note.mode ||= 'placed';note.z=Math.max(1,Number(note.z)||5);note.width=Math.max(140,Math.min(420,Number(note.width)||240));note.fontSize=Math.max(note.type==='heading'?16:9,Math.min(note.type==='heading'?42:24,Number(note.fontSize)||(note.type==='heading'?24:11)));note.rotation=Number(note.rotation)||0;});
  Object.entries(state.paper.layout).forEach(([id,layout])=>{if(!layout||typeof layout!=='object')delete state.paper.layout[id];else{layout.mode||='placed';layout.z=Math.max(1,Number(layout.z)||5);layout.rotation=Number(layout.rotation)||0;}});
  state.boards = Array.isArray(state.boards)&&state.boards.length?state.boards:[{id:'workstation',name:'My workstation',theme:'cork',createdAt:new Date().toISOString()}];
  state.boardNotes = Array.isArray(state.boardNotes)?state.boardNotes:[];
  state.boardNotes.forEach((note,index)=>{const x=Number(note.x),y=Number(note.y),w=Number(note.w),h=Number(note.h);note.boardId ||= state.boards[0].id;note.type ||= 'thought';note.color ||= 'yellow';note.x=Math.max(12,Number.isFinite(x)?x:45+(index%3)*245);note.y=Math.max(35,Number.isFinite(y)?y:70+Math.floor(index/3)*220);note.w=Math.max(170,Math.min(360,Number.isFinite(w)?w:210));note.h=Math.max(145,Math.min(340,Number.isFinite(h)?h:175));note.fontSize=Math.max(11,Math.min(24,Number(note.fontSize)||14));note.rotation=Number(note.rotation)||0;note.z=Math.max(1,Number(note.z)||index+1);note.showGlance=note.showGlance!==false;note.archived=Boolean(note.archived);});
  state.taskPresets=Array.isArray(state.taskPresets)?state.taskPresets:[];
  state.taskPresets=state.taskPresets.map((preset,index)=>({id:preset.id||`preset-${uid()}-${index}`,name:String(preset.name||`Preset ${index+1}`).slice(0,40),area:preset.area||state.taxonomy?.[0]?.name||'Unsorted',category:preset.category||'',duration:Math.max(15,Number(preset.duration)||60),energy:preset.energy||'medium',plan:preset.plan||'inbox',start:preset.start||'10:00',windowEnd:preset.windowEnd||'18:00',repeat:preset.repeat||'none',next:preset.next||'',timer:preset.timer!==false,publish:Boolean(preset.publish),calendar:Boolean(preset.calendar),paperMarks:{circle:Boolean(preset.paperMarks?.circle),tick:Boolean(preset.paperMarks?.tick),box:Boolean(preset.paperMarks?.box),star:Boolean(preset.paperMarks?.star),week:Boolean(preset.paperMarks?.week)}}));
  state.library = Array.isArray(state.library)?state.library:[];
  state.library.forEach(item=>{item.type||='reference';item.status||='inbox';item.tags=Array.isArray(item.tags)?item.tags:[];item.minutes=Math.max(5,Number(item.minutes)||30);});
  state.preferences ||= { reminders: false, reminderLead: 10, notified: {} };
  state.preferences.notified ||= {};state.preferences.snoozed ||= {};state.preferences.reminderLead=Math.max(1,Number(state.preferences.reminderLead)||10);state.preferences.reminders=Boolean(state.preferences.reminders);
  state.tasks ||= [];
  state.requests ||= [];
  state.availability ||= [];
  state.profile ||= clone(seed.profile);
  state.profile.xp = Math.max(0, Number(state.profile.xp) || 0);
  state.profile.streak = Math.max(0, Number(state.profile.streak) || 0);
  state.profile.bestStreak = Math.max(state.profile.streak, Number(state.profile.bestStreak) || 0);
  state.profile.sessions = Math.max(0, Number(state.profile.sessions) || 0);
  state.profile.accuratePlans = Math.max(0, Number(state.profile.accuratePlans) || 0);
  state.requests.forEach(request => { request.status ||= 'pending'; });
  state.profile.boundaries = Math.max(Number(state.profile.boundaries) || 0, state.requests.filter(request => request.status === 'declined').length);
  state.taxonomy = Array.isArray(state.taxonomy) && state.taxonomy.length ? state.taxonomy : clone(DEFAULT_TAXONOMY);
  state.taxonomy = state.taxonomy.map((area,index)=>({ name:String(area.name||`Area ${index+1}`).trim(), color:/^#[0-9a-f]{6}$/i.test(area.color||'')?area.color:DEFAULT_TAXONOMY[index%DEFAULT_TAXONOMY.length].color, categories:[...new Set((area.categories||[]).map(String).map(x=>x.trim()).filter(Boolean))] }));
  state.tasks.forEach(task=>{
    let area=state.taxonomy.find(item=>item.name===task.area);
    if(!area){area={name:task.area||'Unsorted',color:'#9cbe52',categories:[]};state.taxonomy.push(area);}
    if(task.category&&!area.categories.includes(task.category))area.categories.push(task.category);
  });
  state.tasks.forEach(task => { task.paperMarks ||= { circle: task.paperEmphasis === 'circle', tick: false, box: task.paperEmphasis === 'box', star: task.paperEmphasis === 'star', week: false }; task.paperMarks.week=Boolean(task.paperMarks.week); task.repeat ||= 'none'; task.rewardProgress = Math.max(Number(task.rewardProgress) || 0, Number(task.progress) || 0);task.progressLocked=task.progressLocked!==false;task.completionHistory=Array.isArray(task.completionHistory)?task.completionHistory:[];if(task.progress>=100&&!task.completedAt)task.completedAt=task.updatedAt||null;if(task.progress<100)task.completedAt=null;const layout=state.paper.layout[task.id];if(layout)layout.fontSize=Math.max(8,Math.min(18,Number(layout.fontSize)||10)); });
  const taskIds=new Set(state.tasks.map(task=>task.id)),libraryIds=new Set(state.library.map(item=>item.id));
  state.library.forEach(item=>{if(item.taskId&&!taskIds.has(item.taskId))delete item.taskId;});
  state.tasks.forEach(task=>{if(task.sourceLibraryId&&!libraryIds.has(task.sourceLibraryId))delete task.sourceLibraryId;if(Array.isArray(task.sourceLibraryIds))task.sourceLibraryIds=task.sourceLibraryIds.filter(id=>libraryIds.has(id));});
}
normalizeStateShape();
function setSyncStatus(text, mode = '') {
  const el = $('#syncStatus'); if (el) { el.textContent = text; el.dataset.mode = mode; }
  const bar=$('#connectionBar');if(!bar)return;
  $('#syncConflictActions').hidden=mode!=='conflict';
  if(mode==='conflict'){$('#connectionTitle').textContent='A change needs your review';$('#connectionText').textContent='Choose which version to use for these changes. Independent edits will be combined.';bar.hidden=false;}
  else if(mode==='offline'){$('#connectionTitle').textContent='Cloud save pending';$('#connectionText').textContent='The app will retry. You can export a backup from Settings.';bar.hidden=false;}
  else if(mode==='saving'&&navigator.onLine===false){bar.hidden=false;}
  else bar.hidden=true;
}
function saveLocal() {
  if (!activeStoreKey) return;
  try {
    if (sync.dirty && sync.draftKey) {
      localStorage.setItem(sync.draftKey, JSON.stringify({ state, base:sync.base, revision:sync.revision, at:Date.now() }));
    } else {
      if (sync.draftKey) localStorage.removeItem(sync.draftKey);
      if (sync.recoveredDraft && localStorage.getItem(sync.recoveredDraft.key) === sync.recoveredDraft.raw) {
        localStorage.removeItem(sync.recoveredDraft.key);
      }
      sync.recoveredDraft = null;
      localStorage.setItem(activeStoreKey, JSON.stringify(state));
    }
  } catch {
    if (sync.dirty) toast('Browser storage is full', 'Keep the app open until it syncs, or export a backup from Settings.');
  }
}
function clearWorkspaceCaches(){try{Object.keys(localStorage).filter(key=>key.startsWith(`${STORE_BASE}:`)&&!key.includes(':draft:')||key==='life-command-v3').forEach(key=>localStorage.removeItem(key));}catch{}}
function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function recoverDraft() {
  const own = readLocal(sync.draftKey);
  if (own?.state) return own;
  try {
    const saved = Object.keys(localStorage).filter(key=>key.startsWith(`${activeStoreKey}:draft:`))
      .map(key=>({key,raw:localStorage.getItem(key),draft:readLocal(key)}))
      .filter(entry=>entry.draft?.state && Number.isInteger(entry.draft.revision))
      .sort((left,right)=>right.draft.at-left.draft.at)[0];
    if (saved) {
      sync.recoveredDraft = saved;
      return saved.draft;
    }
  } catch {}
  return null;
}
function workspaceHeaders() {
  return { 'x-workspace-id':sync.workspace.id };
}
function save() {
  state.meta = { ...(state.meta || {}), updatedAt: new Date().toISOString() };
  state.meta.timeZone ||= deviceTimeZone;
  sync.dirty = true;
  saveLocal();
  if (!sync.ready || sync.conflict) return;
  setSyncStatus('Saving changes…', 'saving');
  clearTimeout(sync.timer); sync.timer = setTimeout(pushCloudState, 550);
}

function reconcileWorkspace(remote, preference) {
  const cloud = remote.state ?? null;
  // Two new devices can start from the same sample workspace before either has saved.
  const base = sync.base ?? (cloud ? seed : null);
  const merged = mergeWorkspace(base, state, cloud, preference);
  if (merged.conflicts.length && !preference) {
    sync.conflict = remote;
    const trace = (value,path) => path.reduce((current,key)=>Array.isArray(current) ? current.find(item=>item?.id===key || item===key) : current?.[key],value);
    const list = $('#syncConflictDetails');
    list.replaceChildren(...merged.conflicts.slice(0,10).map(path=>{
      const task = path[0] === 'tasks' ? trace(state,path.slice(0,2)) || trace(cloud,path.slice(0,2)) : null;
      const describe = value => value === undefined ? 'Removed' : typeof value === 'object' ? String(value?.title || 'Changed') : String(value);
      const row = document.createElement('li');
      row.textContent = `${task?.title || path[0] || 'Workspace'} · ${path.at(-1)}. This device: ${describe(trace(state,path)).slice(0,120)}. Cloud: ${describe(trace(cloud,path)).slice(0,120)}.`;
      return row;
    }));
    $('#syncConflictCount').textContent = merged.conflicts.length > 10 ? `Showing 10 of ${merged.conflicts.length} differences.` : '';
    setSyncStatus('Review sync', 'conflict');
    return false;
  }
  sync.conflict = null;
  sync.revision = remote.revision;
  sync.base = cloud;
  sync.dirty = !sameValue(merged.state, cloud);
  if (merged.state) state = merged.state;
  normalizeStateShape();
  saveLocal();
  render();
  updateReminderUI();
  if (!sync.dirty) setSyncStatus('Cloud synced', 'synced');
  return true;
}

async function pushCloudState() {
  if (!sync.ready || sync.saving || !sync.dirty || sync.conflict) return;
  sync.saving = true;
  let retry = false;
  try {
    const snapshot = clone(state);
    const response = await fetch('/api/state', {
      method:'PUT', headers:{ ...workspaceHeaders(), 'content-type':'application/json' },
      body:JSON.stringify({ state:snapshot, baseRevision:sync.revision, syncVersion:2 }),
      signal:AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (response.status === 409) {
      if (Number.isInteger(result.revision)) retry = reconcileWorkspace(result) && sync.dirty;
      else throw new Error(result.error || 'Workspace changed');
    } else if (!response.ok) throw new Error(result.error || 'Cloud save failed');
    else {
      sync.revision = result.revision;
      sync.base = snapshot;
      sync.dirty = !sameValue(state, snapshot);
      saveLocal();
      retry = sync.dirty;
      setSyncStatus(retry ? 'Saving changes…' : 'Cloud synced', retry ? 'saving' : 'synced');
    }
  } catch { setSyncStatus('Cloud save pending', 'offline'); }
  finally { sync.saving = false; }
  if (retry) {
    clearTimeout(sync.timer);
    sync.timer = setTimeout(pushCloudState, 350);
  }
}

async function pullCloudState() {
  if (!sync.ready || sync.conflict || document.hidden) return;
  if (sync.dirty) return pushCloudState();
  try {
    const response = await fetch('/api/state', { cache:'no-store', headers:workspaceHeaders() }); if (!response.ok) return;
    const result = await response.json();
    if (result.state && result.revision > sync.revision && !sync.saving && !sync.dirty) {
      state = result.state; normalizeStateShape();
      sync.revision = result.revision; sync.base = clone(state);
      saveLocal(); render(); updateReminderUI(); scanReminders();
      setSyncStatus('Updated from cloud','synced');
    }
  } catch {}
}
async function initializeCloud() {
  try {
    const sessionResponse=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(12000)});if(sessionResponse.status===401){location.replace('/');return;}if(!sessionResponse.ok)throw new Error('Authentication unavailable');
    const session=await sessionResponse.json();sync.user=session.user;sync.workspace=session.workspace || {id:'owner',name:session.user.name};sync.viewingAsOwner=Boolean(session.viewingAsOwner);activeStoreKey=`${STORE_BASE}:${sync.workspace.id}`;
    const stateResponse=await fetch('/api/state',{cache:'no-store',headers:workspaceHeaders(),signal:AbortSignal.timeout(15000)});if(!stateResponse.ok)throw new Error('Workspace unavailable');const remote=await stateResponse.json();
    $('#accountName').textContent = session.workspace?.name || session.user.name || 'Your command center';
    $('#accountAvatar').textContent = (session.user.name || session.user.email || 'A').trim().charAt(0).toUpperCase();
    const banner=$('#workspaceBanner');banner.hidden=!sync.viewingAsOwner;if(sync.viewingAsOwner)$('#workspaceBannerName').textContent=sync.workspace.name;
    const firstState = readLocal(activeStoreKey) || clone(seed);
    state = remote.state || (sync.dirty ? state : firstState);
    normalizeStateShape();
    const cloud = remote.state ? clone(state) : null;
    let draftId = crypto.randomUUID();
    try {
      draftId = sessionStorage.getItem('workspace-draft-id') || draftId;
      sessionStorage.setItem('workspace-draft-id', draftId);
    } catch {}
    sync.draftKey = `${activeStoreKey}:draft:${draftId}`;
    const draft = recoverDraft();
    if (draft?.state) {
      state = draft.state; normalizeStateShape();
      sync.base = draft.base; sync.revision = draft.revision; sync.dirty = true;
      if (remote.revision !== draft.revision) reconcileWorkspace({state:cloud, revision:remote.revision});
    } else if (cloud && Date.parse(firstState.meta?.updatedAt) > Date.parse(cloud.meta?.updatedAt || remote.updatedAt)) {
      // A previous app version may have saved edits only in this browser.
      state = firstState; normalizeStateShape();
      sync.base = {};
      sync.revision = remote.revision;
      sync.dirty = true;
      reconcileWorkspace({state:cloud,revision:remote.revision});
    } else {
      sync.revision = remote.revision || 0; sync.base = cloud; sync.dirty = !cloud;
    }
    sync.ready = true;
    $('#app').inert = false;
    document.body.classList.remove('workspace-loading');
    saveLocal(); render(); updateReminderUI();
    if (!sync.conflict) setSyncStatus(sync.dirty?'Saving changes…':'Cloud synced',sync.dirty?'saving':'synced');
    if (sync.dirty && !sync.conflict) void pushCloudState();
    handleNotificationAction(); scanReminders(); refreshDeviceAlerts(); refreshBookingLink();
    setInterval(pullCloudState, 15000);
  } catch { setSyncStatus('Reconnecting','offline'); setTimeout(initializeCloud, 12000); }
}
let pushStatus = { enabled:false, available:false };
let activeReminder = null, reminderQueue = [], dismissedReminders = null;
function updateReminderUI() {
  const enabled = Boolean(state.preferences?.reminders);
  const permission = typeof Notification === 'undefined' ? 'unavailable' : Notification.permission;
  const deviceOn = pushStatus.enabled && permission === 'granted';
  $('#reminderState').textContent = enabled ? (deviceOn ? 'On' : 'Popups') : 'Off';
  $('#reminderBtn').classList.toggle('active',enabled);
  const toggle = $('#toggleTaskReminders');
  toggle.textContent = enabled ? 'Task reminders on' : 'Task reminders off';
  toggle.setAttribute('aria-pressed',String(enabled));
  toggle.disabled = !sync.ready;
  let message = 'Enable device alerts to get reminders when DVLife is closed.';
  if (deviceOn) message = 'Device alerts are on. Send a test alert to check this device.';
  else if (permission === 'denied') message = 'Notifications are blocked. Allow them in your browser or device settings.';
  else if (isIosDevice() && !isInstalledApp()) message = 'Open DVLife from its Home Screen icon to enable device alerts.';
  $('#reminderCapability').textContent = message;
  const button = $('#enableDeviceAlerts');
  button.textContent = pushStatus.enabled ? 'Turn off device alerts' : 'Enable device alerts';
  button.disabled = !sync.ready || sync.viewingAsOwner;
  $('#testReminder').textContent = deviceOn ? 'Send test alert' : 'Preview in-app reminder';
}

function openNotificationSettings() {
  const fromSidebar = $('#sidebar').classList.contains('open');
  if ($('#settingsModal').classList.contains('open')) closeModal('settingsModal');
  if (fromSidebar) {
    $('#sidebar').classList.remove('open');
    $('#menuBtn').setAttribute('aria-expanded','false');
    $('#mobileMore').setAttribute('aria-expanded','false');
    $('#mobileMore').focus();
  }
  $('#reminderLead').value=String(state.preferences.reminderLead||10);
  updateReminderUI();
  openModal('notificationsModal');
  $('#notificationsTitle').focus();
  void refreshDeviceAlerts();
}

function toggleReminders() {
  state.preferences.reminders = !state.preferences.reminders;
  save(); updateReminderUI(); scanReminders();
  toast(state.preferences.reminders?'Task reminders enabled':'Task reminders paused');
}

async function pushRequest(action, data = {}) {
  const response = await fetch('/api/reminders', {
    method:'POST', headers:{...workspaceHeaders(),'content-type':'application/json'},
    body:JSON.stringify({action,...data}), signal:AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Device alerts are temporarily unavailable.');
  return result;
}

async function refreshDeviceAlerts() {
  if (!sync.ready || sync.viewingAsOwner) return;
  try { pushStatus = await pushRequest('status'); }
  catch { pushStatus = { enabled:false, available:false }; }
  updateReminderUI();
}

async function getPushRegistration() {
  if (!navigator.serviceWorker) throw new Error('Device alerts are unavailable in this browser.');
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_,reject)=>setTimeout(()=>reject(new Error('The web app is still updating. Refresh and try again.')),8000)),
  ]);
}

async function changeDeviceAlerts(event) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    if (pushStatus.enabled) {
      await pushRequest('disable');
      pushStatus.enabled = false;
      toast('Device alerts turned off');
      return;
    }
    if (!('Notification' in window) || !('PushManager' in window)) throw new Error('On iPhone or iPad, open DVLife from your Home Screen to enable alerts.');
    const permission = Notification.permission==='granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Allow notifications in your browser or device settings, then try again.');
    const config = await pushRequest('status');
    if (!config.available) throw new Error('The server has not enabled device alerts yet.');
    const registration = await getPushRegistration();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const key = config.publicKey.replaceAll('-','+').replaceAll('_','/');
      const applicationServerKey = Uint8Array.from(atob(key),character=>character.charCodeAt(0));
      subscription = await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
    }
    await pushRequest('enable',{subscription:subscription.toJSON(),timeZone:deviceTimeZone});
    pushStatus = {...config,enabled:true};
    if (!state.preferences.reminders) {
      state.preferences.reminders = true;
      save();
    }
    toast('Device alerts enabled','Use Send test alert to check delivery on this device.');
  } catch (error) { toast('Could not update device alerts',error.message); }
  finally { updateReminderUI(); }
}

async function testReminderExperience() {
  const task = state.tasks.find(item=>item.progress<100);
  closeModal('notificationsModal');
  if (task && !activeReminder) {
    activeReminder = {taskId:task.id,task,startAt:Date.now()+5*60_000,test:true};
    renderReminder();
  } else if (!task) toast('In-app popup test','Add an open task to preview its reminder.');
  if (!pushStatus.enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try { await pushRequest('test'); toast('Test alert queued','Check this device’s notifications in a few seconds.'); }
  catch (error) { toast('Test alert could not be sent',error.message); }
}

function renderReminder() {
  const popup = $('#taskReminderPopup');
  const entry = activeReminder;
  popup.hidden = !entry;
  popup.classList.toggle('show',Boolean(entry));
  popup.setAttribute('aria-hidden',String(!entry));
  if (!entry) return;
  const minutes = Math.ceil((entry.startAt-Date.now())/60000);
  $('#taskReminderTitle').textContent = entry.task?.title || 'A note from your board';
  $('#taskReminderMeta').textContent = entry.test ? 'TEST REMINDER' : !entry.task ? 'BOARD REMINDER'
    : minutes > 0 ? `Starts in ${minutes} min` : 'Scheduled task';
  $('#taskReminderNext').textContent = entry.note?.text || entry.task?.next || 'Open the task and choose the first small action.';
  $('#taskReminderCount').textContent = reminderQueue.length ? `${reminderQueue.length} more waiting` : '';
  for (const control of $$('[data-reminder-snooze],[data-reminder-start],[data-reminder-complete]',popup)) control.hidden = !entry.task;
  $('[data-reminder-board]',popup).hidden = !entry.note;
}

function nextReminder() {
  if (activeReminder || document.hidden) return;
  activeReminder = reminderQueue.shift() || null;
  renderReminder();
}

function hideTaskReminderPopup({handled = false, advance = true} = {}) {
  if (activeReminder?.key && handled) {
    dismissedReminders[activeReminder.key] = Date.now();
    try { localStorage.setItem(`${activeStoreKey}:reminder-inbox`,JSON.stringify(dismissedReminders)); } catch {}
  }
  activeReminder = null;
  if (advance) nextReminder();
  else renderReminder();
}

function snoozeTaskReminder(id, minutes = 10) {
  const task = state.tasks.find(item=>item.id===Number(id)&&item.progress<100);
  if (!task) return;
  state.preferences.snoozed[id] = { until:new Date(Date.now()+minutes*60000).toISOString(), schedule:`${task.date}:${task.start}` };
  save();
  if (activeReminder?.taskId === id) hideTaskReminderPopup({handled:true});
  reminderQueue = reminderQueue.filter(entry=>entry.taskId!==id);
  toast('Reminder snoozed',`It returns in ${minutes} minutes.`);
}

function applyNotificationAction(action, id, workspace) {
  if (!sync.ready || (workspace && sync.workspace.id !== workspace)) return;
  const task = state.tasks.find(item=>item.id===id && item.progress<100);
  if (!task) return;
  if (action==='complete') requestTaskCompletion(task);
  if (action==='snooze') snoozeTaskReminder(task.id);
}

function handleNotificationAction() {
  const params = new URLSearchParams(location.search);
  const action = params.get('notificationAction');
  if (!['complete','snooze'].includes(action)) return;
  history.replaceState({},'',`${location.pathname}${location.hash}`);
  applyNotificationAction(action,Number(params.get('taskId')),params.get('workspace'));
}

function scanReminders() {
  if (!sync.ready || document.hidden) return;
  const now = Date.now();
  dismissedReminders ??= Object.fromEntries(Object.entries(readLocal(`${activeStoreKey}:reminder-inbox`) || {}).filter(([,at])=>now-at<7*86400_000));
  const entries = reminderEntries(state,state.meta?.timeZone || deviceTimeZone,0);
  // Keep already queued reminders across the scan window until they are handled.
  const valid = new Map(entries.map(entry=>[entry.key,entry]));
  const canShow = entry => valid.has(entry.key) && !dismissedReminders[entry.key] && valid.get(entry.key).at <= now;
  reminderQueue = reminderQueue.filter(canShow);
  if (activeReminder?.key && !canShow(activeReminder)) hideTaskReminderPopup({advance:false});
  for (const entry of entries) {
    if (entry.at > now || entry.until < now || entry.note && !entry.note.popup || dismissedReminders[entry.key]
      || entry.key===activeReminder?.key || reminderQueue.some(item=>item.key===entry.key)) continue;
    reminderQueue.push(entry);
  }
  nextReminder();
  if (activeReminder) renderReminder();
}

function renderLifeTree() {
  const root=$('.space-tree');if(!root)return;
  root.innerHTML=`<p class="eyebrow">MY LIFE</p>${state.taxonomy.map(area=>`<button class="space-row" data-space="${esc(area.name)}"><span class="space-dot" style="background:${area.color}"></span><b>${esc(area.name)}</b><i>${state.tasks.filter(t=>t.area===area.name&&t.progress<100).length}</i></button><div class="tree-children">${area.categories.map(category=>`<button class="${ui.category===category&&ui.space===area.name?'active':''}" data-category="${esc(category)}" data-category-area="${esc(area.name)}">${esc(category)}</button>`).join('')}</div>`).join('')}`;
}
function populateAreaSelect(select, selected='') {
  if(!select)return;const choice=selected||state.taxonomy[0]?.name||'Unsorted';
  select.innerHTML=state.taxonomy.map(area=>`<option value="${esc(area.name)}" ${area.name===choice?'selected':''}>${esc(area.name)}</option>`).join('');
  if(!state.taxonomy.some(area=>area.name===choice))select.insertAdjacentHTML('afterbegin',`<option selected>${esc(choice)}</option>`);
}
function taxonomyDraftFromState(){return state.taxonomy.map(area=>({name:area.name,color:area.color,originalName:area.name,categories:area.categories.map(name=>({name,originalName:name}))}));}
function renderTaxonomyEditor(){
  const root=$('#taxonomyEditor');if(!root||!taxonomyDraft)return;
  root.innerHTML=taxonomyDraft.map((area,areaIndex)=>`<article class="taxonomy-area"><div class="taxonomy-area-head"><input type="color" value="${area.color}" data-tax-area-color="${areaIndex}" aria-label="${esc(area.name)} color"><input type="text" value="${esc(area.name)}" data-tax-area-name="${areaIndex}" maxlength="32" aria-label="Category name"><button class="taxonomy-remove" type="button" data-tax-remove-area="${areaIndex}" title="Remove category">×</button></div><div class="taxonomy-categories">${area.categories.map((category,categoryIndex)=>`<label class="taxonomy-category"><input type="text" value="${esc(category.name)}" data-tax-category-name="${areaIndex}:${categoryIndex}" maxlength="40" aria-label="Subcategory name"><button class="taxonomy-remove" type="button" data-tax-remove-category="${areaIndex}:${categoryIndex}" title="Remove subcategory">×</button></label>`).join('')}</div><button class="taxonomy-add" type="button" data-tax-add-category="${areaIndex}">+ Add subcategory</button></article>`).join('');
}
function openSettings(){
  taxonomyDraft=taxonomyDraftFromState();renderTaxonomyEditor();
  $('#settingsSync').textContent=$('#syncStatus').textContent||'Cloud status unavailable';
  $('#settingsUpdated').textContent=state.meta?.updatedAt?new Date(state.meta.updatedAt).toLocaleString():'No changes yet';
  updateAccentControl();updateCompletedHistoryControl();updateMotivationControl();renderAccountPanel();openModal('settingsModal');
}
function inviteUrl(token){return `${location.origin}/?invite=${encodeURIComponent(token)}`;}
function showInviteLink(token,label='One-time invitation · expires in 7 days'){
  const box=$('#inviteResult');box.hidden=false;box.querySelector('span').textContent=label;$('#inviteLink').value=inviteUrl(token);$('#inviteLink').focus();$('#inviteLink').select();
}
async function accountRequest(action,payload={}){
  const response=await fetch('/api/accounts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...payload})}),result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'Account action failed');return result;
}
async function renderAccountPanel(){
  const title=$('#accountPanelTitle'),copy=$('#accountPanelCopy'),role=$('#accountRole'),ownerTools=$('#accountOwnerTools'),testerTools=$('#accountTesterTools');
  try{
    const response=await fetch('/api/accounts',{cache:'no-store'});if(!response.ok)throw new Error('Account details unavailable');const payload=await response.json();sync.account=payload;
    const current=payload.current;title.textContent=payload.workspace.isOwn?payload.workspace.name:`Viewing ${payload.workspace.name}`;role.textContent=current.role;ownerTools.hidden=current.role!=='owner';testerTools.hidden=current.role!=='tester';
    if(current.role==='owner'){
      copy.textContent='With support access, you can open or export an active workspace and create a passphrase reset link.';
      $('#testerList').innerHTML=(payload.testers||[]).map(tester=>{
        const active=tester.status==='active';
        const support=active&&tester.ownerAccess;
        const status=active?(support?'active · support access on':'active · support access off'):tester.status;
        return `<article class="tester-row"><div><b>${esc(tester.displayName)}</b><small>${esc(tester.accessId)} · ${esc(status)}</small></div><div class="tester-actions">
          ${support?`<button type="button" data-tester-open="${tester.workspaceId}">Open workspace</button><button type="button" data-tester-export="${tester.id}">Export</button><button type="button" data-tester-reset="${tester.id}">Reset link</button>`:''}
          <button type="button" data-tester-status="${tester.id}" data-next-status="${active?'disable':'enable'}">${active?'Disable':'Enable'}</button>
          <button class="danger" type="button" data-tester-delete="${tester.id}">Delete</button>
        </div></article>`;
      }).join('')||'<div class="empty"><b>No tester accounts yet.</b>Create a one-time invitation for your friend.</div>';
      $('#pendingInviteList').innerHTML=(payload.pendingInvites||[]).map(invite=>`<article class="tester-row compact"><div><b>${esc(invite.displayName||'Tester invitation')}</b><small>${invite.type==='reset'?'Passphrase reset':'Tester setup'} · expires ${new Date(invite.expiresAt).toLocaleDateString()}</small></div><button type="button" data-invite-cancel="${invite.id}">Cancel</button></article>`).join('')||'<div class="empty compact">No active invitation links.</div>';
      $('#accountAudit').innerHTML=(payload.audit||[]).map(item=>`<div><span>${esc(item.actorName)}</span><b>${esc(item.action.replaceAll('_',' '))}</b><small>${new Date(item.at).toLocaleString()}</small></div>`).join('')||'<div class="empty compact">No account events yet.</div>';
    }else{
      copy.textContent='Your tasks and boards belong only to this tester workspace.';$('#testerAccessId').textContent=current.accessId;$('#ownerAccessToggle').checked=Boolean(current.ownerAccess);
    }
    $('#recoveryStatus').textContent=payload.recovery?.codesRemaining?`${payload.recovery.codesRemaining} one-time recovery codes available.`:'No recovery codes yet. Create them now.';
    $('#deviceSessionList').innerHTML=(payload.sessions||[]).map(item=>`<article><div><b>${esc(item.device)}</b><small>${item.id===payload.currentSessionId?'This device · ':''}signed in ${new Date(item.createdAt).toLocaleDateString()}</small></div><button type="button" data-session-revoke="${item.id}">${item.id===payload.currentSessionId?'Sign out':'Revoke'}</button></article>`).join('')||'<div class="empty compact">This is a legacy session. Sign in again to track this device.</div>';
    const health=payload.health||{registryBytes:0,limitBytes:850000,revision:sync.revision||0},used=Math.round((health.registryBytes/health.limitBytes)*100);$('#storageHealth').textContent=`Cloud healthy · ${used}% storage used · revision ${health.revision}`;
    $('#backupList').innerHTML=(payload.backups||[]).map(item=>`<article><div><b>${esc(item.label)}</b><small>${new Date(item.at).toLocaleString()} · revision ${item.revision}</small></div><button type="button" data-backup-restore="${item.id}">Restore</button></article>`).join('')||'<div class="empty compact">No restore points yet.</div>';
  }catch(error){title.textContent='Account unavailable';copy.textContent=error.message;role.textContent='offline';ownerTools.hidden=true;testerTools.hidden=true;}
}
async function switchWorkspace(workspaceId){try{await accountRequest('switch_workspace',{workspaceId});location.replace('/');}catch(error){toast('Workspace could not open',error.message);}}
async function returnOwnerWorkspace(){try{await accountRequest('return_owner');location.replace('/');}catch(error){toast('Could not return',error.message);}}
function saveTaxonomy(){
  const clean=taxonomyDraft.map(area=>({name:area.name.trim(),color:area.color,categories:area.categories.map(c=>c.name.trim()).filter(Boolean)}));
  if(clean.some(area=>!area.name||!area.categories.length)){toast('Each category needs a name and subcategory','Add at least one subcategory before saving.');return;}
  if(new Set(clean.map(area=>area.name.toLowerCase())).size!==clean.length){toast('Category names must be unique');return;}
  for(const area of taxonomyDraft){
    if(!area.originalName)continue;
    state.tasks.filter(task=>task.area===area.originalName).forEach(task=>{
      task.area=area.name.trim();
      const category=area.categories.find(item=>item.originalName===task.category);if(category)task.category=category.name.trim();
    });
  }
  state.taxonomy=clean;normalizeStateShape();save();populateAreaSelect($('#taskArea'));populateAreaSelect($('#scanArea'));render();closeModal('settingsModal');toast('Organization saved','Tasks, Paper and navigation now use the same structure.');
}
function exportBackup(){
  const payload={format:'life-command-center',version:1,exportedAt:new Date().toISOString(),state};
  const href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=href;link.download=`life-command-backup-${iso()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);toast('Backup downloaded','Keep it somewhere private.');
}
function updateCompletedHistoryControl(){
  const count=state.tasks.filter(task=>task.progress>=100).length,button=$('#clearCompletedHistory'),label=$('#completedHistoryCount'),panel=button?.closest('.history-clear-panel');
  if(label)label.textContent=count?`${count} completed task${count===1?'':'s'} will be removed.`:state.meta?.completedHistoryClearedAt?`Last cleared ${new Date(state.meta.completedHistoryClearedAt).toLocaleString()}.`:'No completed tasks to clear.';
  if(button){button.disabled=!count;button.textContent=count?`Clear ${count} completed`:'Clear history';}
  panel?.classList.toggle('is-ready',Boolean(count));
}
function clearCompletedHistory(){
  const completed=state.tasks.filter(task=>task.progress>=100);if(!completed.length){toast('History is already clear','There are no completed tasks to remove.');return;}
  const removed=clone(completed),sequence=[...state.paper.sequence],layouts=Object.fromEntries(completed.map(task=>[task.id,clone(state.paper.layout[task.id]||null)])),previousMeta=clone(state.meta||{});
  const ids=new Set(completed.map(task=>task.id));
  const libraryLinks=state.library.filter(item=>ids.has(item.taskId)).map(item=>({id:item.id,taskId:item.taskId,status:item.status}));
  libraryLinks.forEach(link=>{const item=state.library.find(entry=>entry.id===link.id);delete item.taskId;if(item.status==='using')item.status='ready';});
  state.tasks=state.tasks.filter(task=>!ids.has(task.id));
  state.paper.sequence=state.paper.sequence.filter(id=>!ids.has(id));
  ids.forEach(id=>delete state.paper.layout[id]);
  if(state.preferences?.notified)Object.keys(state.preferences.notified).forEach(key=>{if(ids.has(Number(key.split(':')[0])))delete state.preferences.notified[key];});
  if(ui.plannerSelected&&ids.has(ui.plannerSelected))ui.plannerSelected=null;
  if(ui.timer&&ids.has(ui.timer.taskId))closeTimer();
  state.meta={...(state.meta||{}),completedHistoryClearedAt:new Date().toISOString(),completedHistoryClearedCount:completed.length};
  save();render();updateCompletedHistoryControl();toast('Completed history cleared',`${completed.length} completed task${completed.length===1?' was':'s were'} removed everywhere. Your XP and streak were kept.`,{label:'Undo',run:()=>{const present=new Set(state.tasks.map(task=>task.id));state.tasks.push(...removed.filter(task=>!present.has(task.id)));state.paper.sequence=sequence;Object.entries(layouts).forEach(([id,layout])=>{if(layout)state.paper.layout[id]=layout;});libraryLinks.forEach(link=>{const item=state.library.find(entry=>entry.id===link.id);if(item){item.taskId=link.taskId;item.status=link.status;}});state.meta=previousMeta;save();render();updateCompletedHistoryControl();toast('Completed history restored','The cleared tasks and their Knowledge links are visible again.');}});
}
function resetMomentum(){
  state.profile.xp=0;
  state.meta={...(state.meta||{}),momentumResetAt:new Date().toISOString()};
  save();render();updateMotivationControl();toast('Momentum reset','Tasks, productive days and completed work remain safe. Your next milestone starts from zero.');
}
function resetRhythm(){
  state.profile.streak=0;state.profile.lastProductive=null;
  state.meta={...(state.meta||{}),rhythmResetAt:new Date().toISOString()};
  save();render();updateMotivationControl();toast('Productive days reset','Your tasks and momentum XP were not changed. You can begin again today.');
}
async function importBackupFile(file){
  try{
    const parsed=JSON.parse(await file.text()),incoming=parsed?.format==='life-command-center'?parsed.state:parsed;
    if(!incoming||!Array.isArray(incoming.tasks)||typeof incoming!=='object')throw new Error('This is not a Life Command Center backup.');
    state=clone(incoming);normalizeStateShape();save();await pushCloudState();populateAreaSelect($('#taskArea'));populateAreaSelect($('#scanArea'));render();updateReminderUI();closeModal('settingsModal');toast('Backup loaded',sync.dirty?'Check the sync status before leaving this device.':`${state.tasks.length} tasks are available on this device and in the cloud.`);
  }catch(error){toast('Backup could not be restored',error.message||'Choose a valid JSON backup.');}
}
const isInstalledApp=()=>window.matchMedia('(display-mode: standalone)').matches||Boolean(navigator.standalone);
const isIosDevice=()=>/iphone|ipad|ipod/i.test(navigator.userAgent);
function hideInstallNudge(remember=false){
  const nudge=$('#installNudge');nudge?.classList.remove('show');nudge?.setAttribute('aria-hidden','true');
  if(remember){try{sessionStorage.setItem('life-command-install-dismissed','1');}catch{}}
}
function showInstallNudge(){
  if(isInstalledApp())return;
  try{if(sessionStorage.getItem('life-command-install-dismissed'))return;}catch{}
  const nudge=$('#installNudge'),title=$('#installNudgeTitle'),text=$('#installNudgeText'),action=$('#installNudgeAction');if(!nudge)return;
  $('#installApp').hidden=false;
  title.textContent='Install Life Command Center';
  text.textContent=isIosDevice()?'Add it to your iPhone home screen for faster access.':'Open it like an app from your desktop or home screen.';
  action.textContent=isIosDevice()?'Show iPhone steps →':'Install app →';action.hidden=false;action.dataset.instructions='';
  nudge.setAttribute('aria-hidden','false');nudge.classList.add('show');
}
async function installWebsite(){
  if(isInstalledApp()){hideInstallNudge(true);toast('Already installed','Life Command Center is running as an app.');return;}
  if(installPrompt){
    installPrompt.prompt();const choice=await installPrompt.userChoice;if(choice.outcome==='accepted'){hideInstallNudge(true);toast('Installing Life Command Center','It will appear in your app list or on your home screen.');}else hideInstallNudge(true);installPrompt=null;document.body.classList.remove('install-ready');return;
  }
  const title=$('#installNudgeTitle'),text=$('#installNudgeText'),action=$('#installNudgeAction');
  if(action?.dataset.instructions==='shown'){hideInstallNudge(true);return;}
  if(title)title.textContent=isIosDevice()?'Add to your Home Screen':'Install from your browser';
  if(text)text.textContent=isIosDevice()?'In Safari, tap the Share button, then choose “Add to Home Screen”.':'Open the browser menu and choose “Install app” or “Add to Home Screen”.';
  if(action){action.textContent='Got it';action.dataset.instructions='shown';}
}

const hasMark = (task, mark) => Boolean(task.paperMarks?.[mark]);
function matchesTaskFilter(task) {
  const filter = ui.taskFilter || 'open';
  if (filter === 'open') return task.progress < 100;
  if (filter === 'circle') return hasMark(task, 'circle');
  if (filter === 'tick') return hasMark(task, 'tick');
  if (filter === 'week') return hasMark(task, 'week');
  if (filter === 'review') {
    const now = new Date();
    return taskNeedsReview(task, iso(now), minuteOfDay(now));
  }
  if (filter === 'not-circle') return !hasMark(task, 'circle');
  if (filter === 'not-tick') return !hasMark(task, 'tick');
  if (filter === 'completed') return task.progress >= 100;
  if (filter === 'under-5') return task.progress < 5;
  return true;
}
function taskFilterBar() {
  const completed=state.tasks.filter(task=>task.progress>=100).length;
  const filters = [['open','Open'],['all','Everything'],['week','◆ This week'],['review','Needs review'],['circle','◯ Important'],['tick','✓ Ready'],['not-circle','Not circled'],['not-tick','Not ticked'],['completed',`Completed history${completed?` (${completed})`:''}`],['under-5','Under 5%']];
  return `<div class="task-filter-bar" aria-label="Task filters">${filters.map(([key,label])=>`<button class="filter-chip ${ui.taskFilter===key?'active':''}" data-task-filter="${key}">${label}</button>`).join('')}</div>`;
}
function taskMarkButtons(task, paper = false) {
  const marks = [['circle','◯','Important'],['tick','✓','Ready to act'],['box','□','Protected time'],['star','★','Today focus'],['week','◆','This week']];
  return `<div class="${paper?'paper-marks':'task-marks'}">${marks.map(([key,icon,label])=>`<button class="${hasMark(task,key)?'active':''}" data-task-mark="${key}" data-task-mark-id="${task.id}" title="${label}" aria-label="${label}" aria-pressed="${hasMark(task,key)}">${icon}${paper?'':`<span>${label}</span>`}</button>`).join('')}</div>`;
}

const MOMENTUM_MILESTONES = [
  { xp:0, name:'Fresh start', symbol:'·', meaning:'One clear action is enough to begin.' },
  { xp:100, name:'Getting moving', symbol:'↗', meaning:'You are turning intentions into visible action.' },
  { xp:250, name:'Steady builder', symbol:'◇', meaning:'Small follow-through is becoming a reliable pattern.' },
  { xp:500, name:'Focused finisher', symbol:'✦', meaning:'You finish meaningful work without chasing perfection.' },
  { xp:1000, name:'Reliable rhythm', symbol:'◈', meaning:'Your system supports you across busy and quiet days.' },
  { xp:2000, name:'Deep work craft', symbol:'⌁', meaning:'You protect attention and recover deliberately.' }
];
function momentumStatus() {
  const xp = state.profile.xp;
  const current = [...MOMENTUM_MILESTONES].reverse().find(item => xp >= item.xp) || MOMENTUM_MILESTONES[0];
  const next = MOMENTUM_MILESTONES.find(item => item.xp > xp) || null;
  const span = next ? Math.max(1, next.xp - current.xp) : 1;
  const progress = next ? Math.min(100, Math.round((xp - current.xp) / span * 100)) : 100;
  return { current, next, progress };
}
function updateMotivationControl() {
  const status = momentumStatus(), days = state.profile.streak;
  if ($('#momentumBadge')) $('#momentumBadge').textContent = `${status.current.symbol} ${status.current.name}`;
  if ($('#momentumMeaning')) $('#momentumMeaning').textContent = status.current.meaning;
  if ($('#momentumXp')) $('#momentumXp').textContent = `${state.profile.xp} XP`;
  if ($('#rhythmDays')) $('#rhythmDays').textContent = `${days} productive day${days===1?'':'s'}`;
  if ($('#momentumProgress')) $('#momentumProgress').style.width = `${status.progress}%`;
  if ($('#momentumNext')) $('#momentumNext').textContent = status.next ? `${status.next.xp-state.profile.xp} XP to “${status.next.name}.” Rest days never remove progress.` : 'Highest milestone reached. Rest days never remove progress.';
}
function earnedBadges() {
  return [
    { name:'First Focus', symbol:'◈', meaning:'Finish a focus session.', earned:state.profile.sessions >= 1 },
    { name:'Five-Day Rhythm', symbol:'✦', meaning:'Make progress on five days. They need not be consecutive.', earned:state.profile.bestStreak >= 5 },
    { name:'Honest Planner', symbol:'⌁', meaning:'Rework a task so its next step fits your real day.', earned:state.profile.accuratePlans >= 1 },
    { name:'Boundary Keeper', symbol:'◇', meaning:'Decline a time request to protect your priorities.', earned:state.profile.boundaries >= 1 }
  ];
}
function reward(points, text) {
  state.profile.xp += points; save();
  $('#xpBurstValue').textContent = `+${points} XP`; $('#xpBurstText').textContent = text;
  $('#xpBurst').classList.add('show'); setTimeout(() => $('#xpBurst').classList.remove('show'), 1900);
}
function toast(title, text = 'Your change is ready.', action = null) {
  clearTimeout(toastTimer);toastAction=action;
  $('#toastTitle').textContent = title; $('#toastText').textContent = text;
  const button=$('#toastAction');button.hidden=!action;button.textContent=action?.label||'Undo';
  $('#toast').classList.add('show'); toastTimer=setTimeout(() => { $('#toast').classList.remove('show');toastAction=null;button.hidden=true; }, action?8000:3000);
}
function setFocusMode(enabled,{announce=true}={}) {
  document.body.classList.toggle('focus-mode',enabled);
  $('#focusBtn')?.setAttribute('aria-pressed',String(enabled));
  $('#focusBtn')?.setAttribute('title',enabled?'Exit focus mode':'Enter focus mode');
  const topLabel=$('#focusBtn span');if(topLabel)topLabel.textContent=enabled?'Exit':'Focus';
  $('#focusSidebar')?.classList.toggle('active',enabled);$('#focusSidebar')?.setAttribute('aria-pressed',String(enabled));
  if($('#focusSidebarState'))$('#focusSidebarState').textContent=enabled?'On':'Off';
  $('#focusExit')?.setAttribute('aria-hidden',String(!enabled));
  $('#sidebar').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false');$('#mobileMore')?.setAttribute('aria-expanded','false');
  if(announce)toast(enabled?'Focus view ready':'Full workspace restored',enabled?'Only the current work and an always-visible exit remain.':'Navigation and planning controls are visible again.');
}
function toggleFocusMode(){setFocusMode(!document.body.classList.contains('focus-mode'));}
function openModal(id) {
  hideInstallNudge();
  closeNavigationMenu();
  modalReturnFocus=document.activeElement;
  $$('.modal-layer.open').forEach(layer=>{layer.classList.remove('open');layer.setAttribute('aria-hidden','true');});
  $('#sidebar').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false');$('#mobileMore')?.setAttribute('aria-expanded','false');
  const layer=$(`#${id}`);layer.classList.add('open');layer.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');
  requestAnimationFrame(()=>{const focusable=layer.querySelector('[autofocus],input:not([type="hidden"]),textarea,select,button,[href]');focusable?.focus({preventScroll:true});});
  document.dispatchEvent(new Event('life-modal-change'));
}
function closeModal(id, restoreFocus=true) {
  const layer=$(`#${id}`);if(!layer)return;layer.classList.remove('open');layer.setAttribute('aria-hidden','true');
  if(!$('.modal-layer.open'))document.body.classList.remove('modal-open');
  if(restoreFocus&&modalReturnFocus?.isConnected)modalReturnFocus.focus({preventScroll:true});
  modalReturnFocus=null;document.dispatchEvent(new Event('life-modal-change'));
}
function setProductive() {
  if (state.profile.lastProductive === iso()) return;
  state.profile.streak += 1;
  state.profile.bestStreak = Math.max(state.profile.bestStreak || 0, state.profile.streak);
  state.profile.lastProductive = iso();
}

function taskDoneButton(task,extra='') {const done=Number(task.progress)>=100;return `<button type="button" class="task-quick-complete ${extra} ${done?'is-done':''}" data-complete-task="${task.id}" aria-label="${done?'Restore':'Complete'} ${esc(task.title)}" title="${done?'Restore completed task':'Mark task complete'}">${done?'↺':'✓'}<span>${done?'Restore':'Done'}</span></button>`;}
function taskCard(task) {
  const done = task.progress >= 100;
  const progressLocked=task.progressLocked!==false;
  const order = state.paper.sequence.indexOf(task.id);
  const marked = Object.values(task.paperMarks || {}).some(Boolean);
  return `<article class="task-row ${done ? 'done' : ''} ${marked ? 'paper-important' : ''}" data-task="${task.id}">
    <button class="task-check" data-action="complete" aria-label="${done ? 'Review or restore completed task' : 'Review before completing task'}">${done ? '✓' : ''}</button>
    <div><div class="task-title">${esc(task.title)}</div><div class="task-meta"><span class="mini-dot" style="background:${color(task.area)}"></span>${esc(task.area)} / ${esc(task.category)} · ${duration(task.duration)} <span class="energy">${task.energy}</span>${task.start ? ` · ${clock(mins(task.start))}` : ''}${task.repeat&&task.repeat!=='none'?` · repeats ${task.repeat}`:''}${order>=0?` <span class="paper-order">Paper #${order+1}</span>`:''}</div>${taskMarkButtons(task)}</div>
    <div class="task-side"><button class="icon-action" data-action="edit" title="Edit task" aria-label="Edit ${esc(task.title)}">✎</button><button class="icon-action" data-action="timer" title="Start timer" aria-label="Start focus timer for ${esc(task.title)}">◷</button><button class="icon-action" data-action="calendar" title="Export calendar event" aria-label="Export ${esc(task.title)} to calendar">▣</button><button class="icon-action" data-action="publish" title="${task.publish ? 'Remove from shared calendar' : 'Show on shared calendar'}" aria-label="${task.publish ? 'Remove from shared calendar' : 'Show on shared calendar'}">${task.publish ? '●' : '○'}</button></div>
    <div class="progress-line ${progressLocked?'is-locked':''}"><button type="button" class="progress-lock" data-progress-lock="${task.id}" aria-pressed="${progressLocked}" title="${progressLocked?'Unlock progress for one change':'Lock progress'}">${progressLocked?'🔒':'🔓'}<span>${progressLocked?'Locked':'Adjust'}</span></button><input aria-label="Progress for ${esc(task.title)}" type="range" min="0" max="100" step="5" value="${task.progress}" data-progress ${progressLocked?'disabled':''}><span>${task.progress}%</span></div>
    ${done?`<div class="completion-record"><div><b>${task.completedAt?`Completed ${new Date(task.completedAt).toLocaleString()}`:'Completed · time unavailable'}</b><small>Previous progress: ${Number(task.progressBeforeCompletion)||0}% · saved in completion history</small></div><button type="button" data-restore-task="${task.id}">Restore task</button></div>`:''}
    ${task.next ? `<div class="next-step">Next: ${esc(task.next)}</div>` : ''}
  </article>`;
}

function pageHead(kicker, title, actions = '') {
  return `<header class="page-head"><div><p class="page-kicker">${kicker}</p><h1>${title}</h1></div>${actions ? `<div class="head-actions">${actions}</div>` : ''}</header>`;
}

const minuteOfDay = date => date.getHours() * 60 + date.getMinutes();

function taskAttentionReason(task, day, minute) {
  if (task.plan !== 'inbox' && task.date && task.date < day) return `Overdue · ${dateLabel(task.date)}`;
  if (task.plan === 'window' && !task.start && task.decideBy && task.decideBy <= day) return 'Time decision due';
  if (task.date === day && task.start && mins(task.start) + Number(task.duration) <= minute) return 'Time block ended';
  if (task.postponed >= 2) return `Moved ${task.postponed} times`;
  return '';
}

function taskNeedsReview(task, day, minute) {
  return task.progress < 100 && (Boolean(taskAttentionReason(task, day, minute)) || !String(task.next || '').trim());
}

function attentionSummary(now) {
  const day = iso(now), minute = minuteOfDay(now);
  let review = 0, unscheduled = 0;
  for (const task of state.tasks) {
    if (task.progress >= 100) continue;
    if (taskAttentionReason(task, day, minute)) review++;
    else if (task.date === day && !task.start && task.plan !== 'inbox') unscheduled++;
  }
  const requests = state.requests.filter(r => r.status === 'pending').length;
  return { review, unscheduled, requests, total:review + unscheduled + requests };
}

function attentionRail({ review, unscheduled, requests, total }) {
  if (!total) return '';
  return `<aside class="attention-rail"><div class="attention-copy"><i class="attention-pulse"></i><div><b>${total} item${total===1?' needs':'s need'} attention</b><span>${review} to review · ${unscheduled} unscheduled today · ${requests} time requests</span></div></div><button type="button" data-view="today">Review on Today</button></aside>`;
}
function compactTask(task, mode = 'normal', reason = '') {
  const meta = reason || (task.start ? `${clock(mins(task.start))} · ${duration(task.duration)}` : `${duration(task.duration)} · no time chosen`);
  const action = mode === 'risk' ? `<button data-rescue-open="${task.id}">Resolve</button>` : mode === 'flex' ? `<button data-place-task="${task.id}">Place it</button>` : `<button data-start-now="${task.id}">Start</button>`;
  return `<div class="compact-task"><i class="state-edge ${mode}" aria-hidden="true"></i><div><b>${esc(task.title)}</b><small>${esc(meta)} · ${esc(task.area)} / ${esc(task.category)}</small></div><div class="compact-task-actions">${taskDoneButton(task,'compact-complete')}<button class="compact-edit" data-edit-task="${task.id}" aria-label="Edit ${esc(task.title)}">Edit</button>${action}</div></div>`;
}
function createQuickTask(title) {
  const clean=String(title||'').trim();if(!clean)return null;
  const area=state.taxonomy[0]||DEFAULT_TAXONOMY[0],category=area.categories[0]||'General';
  const task={id:uid(),title:clean,area:area.name,category,duration:30,energy:'medium',date:null,start:null,plan:'inbox',progress:0,next:'',timer:true,publish:false,calendar:false,repeat:'none',postponed:0,progressLocked:true,completionHistory:[],paperMarks:{circle:false,tick:false,box:false,star:false,week:false},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  state.tasks.unshift(task);save();return task;
}
function todayView(now = new Date()) {
  const day = iso(now);
  const minute = minuteOfDay(now);
  const open = state.tasks.filter(task => task.progress < 100);
  const tasks = open.filter(task => task.date === day && task.plan !== 'inbox');
  const scheduled = tasks.filter(task => task.start).sort((left, right) => mins(left.start) - mins(right.start));
  const unscheduled = tasks.filter(task => !task.start);
  const remaining = Math.round(tasks.reduce((sum, task) => sum + task.duration * (1 - task.progress / 100), 0));
  const week = open.filter(task => hasMark(task, 'week'));
  const weekWaiting = week.filter(task => task.date !== day).slice(0, 5);
  const pending = state.requests.filter(request => request.status === 'pending').length;

  const needsAttention = open.map(task => ({ task, reason:taskAttentionReason(task, day, minute) })).filter(({ reason }) => reason);
  const riskIds = new Set(needsAttention.map(({ task }) => task.id));
  const active = scheduled.filter(task => mins(task.start) <= minute && mins(task.start) + Number(task.duration) > minute);
  const future = scheduled.filter(task => mins(task.start) > minute);
  const focus = active[0] || future[0] || unscheduled.find(task => !riskIds.has(task.id));
  const overlapping = active.slice(1);
  const next = future.filter(task => task.id !== focus?.id).slice(0, 3);
  const needsReview = open.filter(task => taskNeedsReview(task, day, minute)).length;
  const momentum = momentumStatus();
  const progress = focus ? Math.max(0, Math.min(100, Number(focus.progress) || 0)) : 0;
  const dateText = now.toLocaleDateString(undefined, { weekday:'long', month:'long', day:'numeric' });

  return `<div class="today-dashboard">
    <header class="today-heading" data-today-clock="heading">
      <div><p class="today-date-label">${esc(dateText)}</p><h1>Today</h1><p class="today-day-label">${tasks.length ? `${tasks.length} open ${tasks.length === 1 ? 'task' : 'tasks'} · ${duration(remaining)} left` : 'Your day is clear.'}</p></div>
      <div class="head-actions"><button type="button" class="secondary" data-open-task-list>Open tasks</button><button type="button" class="primary" data-plan-today>Plan day</button></div>
    </header>

    <form id="quickCaptureForm" class="quick-capture today-capture" aria-label="Quick capture">
      <label for="quickCaptureTitle"><span aria-hidden="true">+</span><span>Quick capture</span></label>
      <input id="quickCaptureTitle" aria-label="Quick capture task title" placeholder="Add a task to Inbox…" autocomplete="off">
      <button type="submit">Capture</button>
    </form>

    <div class="day-shortcuts" data-today-clock="shortcuts" aria-label="Review queues">
      <button type="button" data-today-section="today-attention" class="day-shortcut ${needsAttention.length ? 'has-attention' : ''}"><span>Needs attention</span><strong>${needsAttention.length}</strong></button>
      <button type="button" data-today-section="today-unscheduled" class="day-shortcut"><span>Needs a time</span><strong>${unscheduled.length}</strong></button>
      <button type="button" data-today-section="today-week" class="day-shortcut"><span>This week</span><strong>${week.length}</strong></button>
      <button type="button" data-view="requests" class="day-shortcut"><span>Time requests</span><strong>${pending}</strong></button>
    </div>

    <div class="today-focus-grid">
      ${focus ? `<section class="focus-card" data-today-clock="focus" aria-labelledby="today-focus-title">
        <div class="focus-card-head"><span class="focus-status"><i aria-hidden="true"></i>${focus === active[0] ? 'Scheduled now' : focus.start ? `Up next at ${clock(mins(focus.start))}` : 'Ready to start'}</span><span class="focus-category">${esc(focus.area)} / ${esc(focus.category)}</span></div>
        <h2 id="today-focus-title">${esc(focus.title)}</h2>
        <div class="focus-next"><small>Next action</small><p>${esc(focus.next || 'Choose the first small action.')}</p></div>
        <div class="focus-progress"><progress max="100" value="${progress}" aria-label="Task progress"></progress><small>${progress}% · ${duration(Math.round(focus.duration*(1-progress/100)))} left</small></div>
        <div class="focus-card-actions">
          <button type="button" class="start-now" data-start-now="${focus.id}">Start focus</button>
          ${taskDoneButton(focus,'now-complete')}
          <button type="button" class="defer" data-edit-task="${focus.id}">Edit task</button>
          <button type="button" class="defer" data-rescue-open="${focus.id}">Not now</button>
        </div>
      </section>` : `<section class="focus-card focus-empty" data-today-clock="focus" aria-labelledby="today-focus-title"><h2 id="today-focus-title">No task selected for focus</h2><p>${needsAttention.length ? 'Review the items that need attention, then choose what to work on.' : 'Capture a task or open the planner when you’re ready.'}</p><button type="button" class="start-now" ${needsAttention.length ? 'data-today-section="today-attention"' : 'data-open="taskModal"'}>${needsAttention.length ? 'Review tasks' : 'Add a task'}</button></section>`}
      <section class="attention-section upcoming-section" data-today-clock="schedule" aria-labelledby="today-upcoming-title">
        <div class="section-title"><div><h2 id="today-upcoming-title">Schedule</h2></div><button type="button" class="ghost-btn" data-plan-today>Timeline</button></div>
        ${overlapping.length ? `<section class="schedule-overlap" aria-labelledby="today-overlap-title">
          <h3 id="today-overlap-title">Also scheduled now</h3>
          ${overlapping.map(task => compactTask(task,'normal',`Overlaps now · ${clock(mins(task.start))} · ${duration(task.duration)}`)).join('')}
        </section>` : ''}
        <div class="schedule-upcoming"><h3>Coming up</h3>${next.length ? next.map(task => compactTask(task)).join('') : '<div class="empty"><b>No more times booked today.</b>Check the planner for other days.</div>'}</div>
      </section>
    </div>

    ${glanceRail()}
    <div class="today-review-grid">
      <section id="today-attention" class="attention-section danger" data-today-clock="attention" tabindex="-1" aria-labelledby="today-attention-title">
        <div class="section-title"><div><h2 id="today-attention-title">Needs attention <span class="section-count">${needsAttention.length}</span></h2><p>Overdue work, missed time blocks and decisions</p></div></div>
        ${needsAttention.length ? needsAttention.map(({ task, reason }) => compactTask(task,'risk',reason)).join('') : '<div class="empty"><b>Nothing waiting for a decision.</b></div>'}
      </section>
      <section id="today-unscheduled" class="attention-section flexible" data-today-clock="unscheduled" tabindex="-1" aria-labelledby="today-unscheduled-title">
        <div class="section-title"><div><h2 id="today-unscheduled-title">Unscheduled today <span class="section-count">${unscheduled.length}</span></h2><p>Part of today, still waiting for a time</p></div><button type="button" class="ghost-btn" data-plan-today>Planner</button></div>
        ${unscheduled.length ? unscheduled.map(task => compactTask(task,'flex')).join('') : '<div class="empty"><b>Every task today has a time.</b></div>'}
      </section>
    </div>

    <section id="today-week" class="weekly-review" data-today-clock="week" tabindex="-1" aria-labelledby="today-week-title">
      <div class="section-title"><div><h2 id="today-week-title">This week <span class="section-count">${week.length}</span></h2><p>Weekly priorities you can bring into today</p></div><button type="button" class="ghost-btn" data-week-review>View all</button></div>
      <div class="weekly-queue">${weekWaiting.length ? weekWaiting.map(task=>`<article><div><b>${esc(task.title)}</b><small>${esc(task.area)} / ${esc(task.category)} · ${task.progress}% complete</small></div>${taskDoneButton(task,'weekly-complete')}<button type="button" data-edit-task="${task.id}">Edit</button><button type="button" class="weekly-today" data-today-pick="${task.id}">Choose for today</button></article>`).join('') : '<div class="empty"><b>No weekly task is waiting outside Today.</b>Use the weekly mark on any task to pin it here.</div>'}</div>
    </section>

    <div class="today-footer">
      <section class="today-rhythm" aria-label="Your momentum">
        <div><span>Productive days</span><strong>${state.profile.streak}</strong></div>
        <div><span>Momentum</span><strong>${state.profile.xp} XP</strong><small>${esc(momentum.current.name)}</small></div>
        <button type="button" class="ghost-btn" data-view="insights">Insights</button>
      </section>
      <details class="daily-path" data-today-clock="path" aria-label="Daily workflow"><summary>YOUR DAILY PATH</summary><div class="daily-path-steps"><button type="button" data-open="taskModal"><span>Capture</span></button><button type="button" data-week-review><span>This week <b>${week.length}</b></span></button><button type="button" data-view="today"><span>Today <b>${tasks.length}</b></span></button>${focus ? `<button type="button" data-start-now="${focus.id}">Work now</button>` : ''}<button type="button" data-review-week><span>Review <b>${needsReview}</b></span></button></div></details>
    </div>
  </div>`;
}

function hourRows() { return Array.from({ length: 17 }, (_, i) => { const h = i + 6,time=`${String(h).padStart(2,'0')}:00`; return `<div class="hour-row"><time>${clock(h * 60)}</time><div class="hour-line" data-planner-time="${time}" title="Drop a task at ${clock(h*60)}"></div></div>`; }).join(''); }
function positionedBlock(item, type = 'task') {
  const start = mins(item.start), dayStart = 360, top = Math.max(0, (start - dayStart) / 60 * 64), height = Math.max(28, ((item.duration || (mins(item.end) - start)) / 60) * 64 - 3);
  const klass = type === 'free' ? 'free' : type === 'pending' ? 'pending' : (item.area || 'Career').toLowerCase();
  const title = type === 'free' ? item.label : type === 'pending' ? `Pending · ${item.purpose}` : item.title;
  const drag=type==='task'?`draggable="true" data-planner-task="${item.id}"`:'';
  return `<div class="time-block ${klass} ${ui.plannerSelected===item.id?'planner-selected':''}" ${drag} style="top:${top}px;height:${height}px;${type==='task'?`border-color:${color(item.area)}`:''}" title="${type==='task'?'Select, move or edit this task':''}"><b>${esc(title)}</b><small>${clock(start)} · ${duration(item.duration || mins(item.end) - start)}</small>${type==='task'?`<div class="time-block-actions">${taskDoneButton(item,'planner-complete')}<button class="time-block-edit" type="button" draggable="false" data-edit-task="${item.id}" aria-label="Edit ${esc(item.title)}">Edit</button></div>`:''}</div>`;
}
function fitSlots(task) {
  const start = mins(task.windowStart || '09:00'), end = mins(task.windowEnd || '18:00'), d = task.duration;
  return [start, Math.round(((start + end - d) / 2) / 30) * 30, end - d].filter((n, i, a) => n >= start && n + d <= end && a.indexOf(n) === i);
}
function plannerView() {
  const date = ui.planningDate;
  const scheduled = state.tasks.filter(t => t.date === date && t.start && t.progress < 100);
  const flexible = state.tasks.filter(t => t.date === date && !t.start && t.plan !== 'inbox' && t.progress < 100);
  const windows = state.availability.filter(a => a.date === date);
  const pending = state.requests.filter(r => r.date === date && r.status === 'pending');
  const blocks = [...scheduled.map(t => positionedBlock(t)), ...windows.map(a => positionedBlock(a, 'free')), ...pending.map(r => positionedBlock({ ...r, purpose: r.purpose }, 'pending'))].join('');
  const decisions = flexible.filter(t => t.plan === 'window');
  return `${pageHead(esc(dayLong(date)), 'Hour planner', `<button class="secondary" data-date-shift="-1">Previous</button><button class="secondary" data-date-today>Today</button><button class="secondary" data-date-shift="1">Next</button><button class="primary" data-open="freeModal">Mark free time</button>`)}
    <div class="planner-layout">
      <section class="calendar-board"><div class="calendar-head"><span>${date === iso() ? 'TODAY' : 'DAY'}</span><div><strong>${dayLong(date)}</strong><span>${scheduled.length} commitments · ${duration(scheduled.reduce((n,t)=>n+t.duration,0))}</span><small class="planner-drag-hint">Drag any task block to a new hour</small></div></div><div class="timeline">${hourRows()}${blocks}</div></section>
      <aside class="planner-side">
        ${decisions.map(t => `<article class="decision-card"><div class="planner-card-head"><div><p class="eyebrow">DECIDE BY ${dateLabel(t.decideBy || iso()).toUpperCase()}</p><h3>${esc(t.title)}</h3></div><div class="planner-card-actions">${taskDoneButton(t,'planner-complete')}<button class="compact-edit" data-edit-task="${t.id}">Edit</button></div></div><p>${duration(t.duration)} needed between ${clock(mins(t.windowStart))} and ${clock(mins(t.windowEnd))}. Choose when your energy fits.</p><div class="slot-picks">${fitSlots(t).map((s,i)=>`<button data-schedule="${t.id}" data-time="${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}"><b>${clock(s)}–${clock(s+t.duration)}</b>${i===1?'Best balance with your current plan':i===0?'Finish it early':'Keep the daytime flexible'}</button>`).join('')}</div></article>`).join('')}
        <article class="unscheduled-card"><p class="eyebrow">STILL FLEXIBLE</p><h3>Tasks waiting for a home</h3><p>Drag one onto an hour, or select it and tap an hour.</p>${flexible.filter(t=>t.plan!=='window').map(t=>`<div class="unscheduled-item ${ui.plannerSelected===t.id?'planner-selected':''}" draggable="true" data-planner-task="${t.id}"><div class="planner-card-head"><div><b>${esc(t.title)}</b><span>${duration(t.duration)} · ${t.energy} energy</span></div><div class="planner-card-actions">${taskDoneButton(t,'planner-complete')}<button class="compact-edit" type="button" draggable="false" data-edit-task="${t.id}">Edit</button></div></div><div class="slot-picks"><button data-schedule="${t.id}" data-time="15:00">Place at 3:00 PM</button></div></div>`).join('') || '<div class="empty"><b>Everything has a place.</b>No loose work on this day.</div>'}</article>
      </aside>
    </div>`;
}

function inboxView() {
  let tasks = state.tasks.filter(t => t.plan === 'inbox' && t.progress < 100);
  if (ui.space) tasks = tasks.filter(t => t.area === ui.space);
  if (ui.category) tasks = state.tasks.filter(t => t.category === ui.category && (!ui.space||t.area===ui.space) && t.progress < 100);
  const title = ui.category || ui.space || 'Your inbox';
  return `${pageHead(ui.category || ui.space ? 'Inbox' : '', esc(title), `<button class="primary" data-open="taskModal">Add task</button>`)}
    <div class="filter-bar"><button class="filter-chip ${!ui.space&&!ui.category?'active':''}" data-filter="all">All captures</button>${state.taxonomy.map(area=>`<button class="filter-chip ${ui.space===area.name?'active':''}" data-filter="${esc(area.name)}">${esc(area.name)}</button>`).join('')}</div>
    <div class="inbox-layout"><section class="section-card"><div class="section-title"><div><h2>${tasks.length} things need a decision</h2><p>Keep categories useful without putting everything in one crowded list.</p></div></div><div class="task-list">${tasks.length ? tasks.map(taskCard).join('') : '<div class="empty"><b>Inbox zero.</b>Everything has been clarified.</div>'}</div></section>
    <aside class="triage-card"><p class="eyebrow">60-SECOND TRIAGE</p><h3>Ask only what matters.</h3><p>Every capture should become a clear action, a scheduled commitment, a waiting item or something you consciously release.</p><div class="triage-steps"><span><b>01</b> What does “done” mean?</span><span><b>02</b> What is the smallest next action?</span><span><b>03</b> Does it need time or only a deadline?</span><span><b>04</b> Which part of your life owns it?</span></div></aside></div>`;
}

function allView() {
  const query = (ui.allQuery || '').toLowerCase();
  const open = state.tasks.filter(matchesTaskFilter).filter(t => !query || [t.title,t.area,t.category,t.next].some(v=>String(v||'').toLowerCase().includes(query)));
  const groups = state.taxonomy.map(area=>area.name);
  return `${pageHead('', 'All tasks', `<button class="primary" data-open="taskModal">Add task</button>`)}
    <div class="all-toolbar"><input id="allSearch" aria-label="Search tasks" value="${esc(ui.allQuery||'')}" placeholder="Search by task, category or next action"><span class="all-summary">${open.length} visible · ${state.tasks.filter(t=>t.progress>=100).length} completed</span></div>
    ${taskFilterBar()}
    <details class="signal-guide"><summary>What the task signals mean</summary><div><span><b>◯ Important</b> Costly to ignore</span><span><b>◆ This week</b> Needs attention this week</span><span><b>★ Today focus</b> Deliberately chosen today</span><span><b>✓ Ready</b> Next action is known</span><span><b>□ Protected</b> Defend its scheduled time</span></div></details>
    <div class="status-legend"><span><i style="background:var(--coral)"></i>At risk</span><span><i style="background:var(--violet)"></i>Flexible or undecided</span><span><i style="background:var(--lime)"></i>Ready to act</span><span><i style="background:#a4a8a4"></i>Inbox</span></div>
    ${groups.map(area=>{const items=open.filter(t=>t.area===area);return `<section class="all-group"><div class="all-group-head"><h2><span class="mini-dot" style="background:${color(area)}"></span> ${area}</h2><span>${items.length} visible</span></div><div class="task-list">${items.length?items.map(taskCard).join(''):'<div class="empty"><b>No matching tasks.</b>This area is clear.</div>'}</div></section>`}).join('')}`;
}

function paperStoredPosition(layout) {
  if(!layout)return null;
  if(layout.unit==='px')return {x:Number(layout.x)||0,y:Number(layout.y)||0};
  return {x:(Number(layout.x)||0)*11.8,y:(Number(layout.y)||0)*9.8};
}
function paperPlan(tasks) {
  const order=[...tasks].sort((a,b)=>{const ai=state.paper.sequence.indexOf(a.id),bi=state.paper.sequence.indexOf(b.id);if(ai>=0||bi>=0)return(ai<0?99999:ai)-(bi<0?99999:bi);return a.id-b.id;});
  const positions=new Map(),headings=[];
  const columns=[142,142,142],columnX=[72,441,810];
  state.taxonomy.forEach(area=>{
    const peers=order.filter(task=>task.area===area.name);if(!peers.length)return;
    const column=columns.indexOf(Math.min(...columns)),x=columnX[column];let y=columns[column];
    headings.push({kind:'area',x,y,text:area.name,count:peers.length,color:area.color});y+=42;
    [...new Set(peers.map(task=>task.category))].forEach(category=>{
      headings.push({kind:'category',x,y,text:category});y+=28;
      peers.filter(task=>task.category===category).forEach(task=>{positions.set(task.id,{x,y,mode:'auto',z:4,rotation:0});y+=92;});
      y+=14;
    });
    columns[column]=y+28;
  });
  let height=Math.max(980,...columns),occupied=[];
  tasks.forEach(task=>{const stored=state.paper.layout[task.id];if(!stored)return;const p=paperStoredPosition(stored,height);positions.set(task.id,{...p,mode:stored.mode||'placed',z:Number(stored.z)||5,rotation:Number(stored.rotation)||0,locked:Boolean(stored.locked)});height=Math.max(height,p.y+125);});
  positions.forEach((p,id)=>occupied.push({key:`task:${id}`,x:p.x,y:p.y,w:300,h:76}));headings.forEach((item,index)=>occupied.push({key:`heading:${index}`,x:item.x,y:item.y,w:330,h:item.kind==='area'?32:18}));
  const textPositions=new Map();state.paper.texts.forEach((note,index)=>{let p=paperStoredPosition(note,height)||{x:80,y:120},w=note.width||240,h=note.type==='heading'?62:88;if(note.mode!=='float'){p={x:Math.max(12,Math.min(1168-w,Math.round(p.x/12)*12)),y:Math.max(96,Math.round(p.y/12)*12)};for(let attempt=0;attempt<180&&paperIsOverlap(`text:${note.id}`,{...p,w,h},occupied);attempt++){p.y+=108;if(p.y+h>height){height=p.y+h+40;}}}textPositions.set(note.id,{...p,mode:note.mode||'placed',z:note.z||5,rotation:note.rotation||0});occupied.push({key:`text:${note.id}`,x:p.x,y:p.y,w,h});height=Math.max(height,p.y+h+40);});
  return {positions,textPositions,headings,height:Math.ceil(height/120)*120};
}
function paperPosition(task, index, tasks = state.tasks.filter(t => t.progress < 100)) { return paperPlan(tasks).positions.get(task.id)||{x:72,y:142+index*92,mode:'auto',z:4,rotation:0}; }
function paperHeadings(plan) {
  return plan.headings.map(item=>`<div class="paper-${item.kind}-heading" style="left:${item.x}px;top:${item.y}px;${item.color?`border-color:${item.color}`:''}">${esc(item.text)}${item.kind==='area'?` <span>${item.count}</span>`:''}</div>`).join('');
}
function paperTextPosition(note, plan) { return plan.textPositions.get(note.id)||paperStoredPosition(note,plan.height)||{x:80,y:120}; }
function paperIsOverlap(key, rect, objects) { return objects.some(item=>item.key!==key&&rect.x<item.x+item.w&&rect.x+rect.w>item.x&&rect.y<item.y+item.h&&rect.y+rect.h>item.y); }
function paperView() {
  const tasks = state.tasks.filter(matchesTaskFilter);
  const locked=canvasView.paper.locked;
  const ordered = [...tasks].sort((a,b) => {
    const ai=state.paper.sequence.indexOf(a.id), bi=state.paper.sequence.indexOf(b.id);
    if(ai>=0||bi>=0) return (ai<0?999:ai)-(bi<0?999:bi);
    return a.id-b.id;
  });
  const plan=paperPlan(tasks),objects=[];
  ordered.forEach(task=>{const p=plan.positions.get(task.id);objects.push({key:`task:${task.id}`,x:p.x,y:p.y,w:300,h:76});});
  state.paper.texts.forEach(note=>{const p=paperTextPosition(note,plan);objects.push({key:`text:${note.id}`,x:p.x,y:p.y,w:note.width||240,h:note.type==='heading'?62:88});});
  return `${pageHead('WHEN STRUCTURE FAILS, USE THE PAGE', `Your paper page.<br><em>See everything at once.</em>`, `<span class="paper-page-count">${tasks.length} visible tasks on one page</span><button class="primary" data-open-scan>▧ Scan a page</button>`)}
    <section class="paper-shell">
      ${taskFilterBar()}
      <div class="paper-toolbar" role="toolbar" aria-label="Paper tools">
        <div class="canvas-view-controls"><button class="canvas-lock ${locked?'active':''}" data-canvas-lock="paper" aria-pressed="${locked}" title="${locked?'Unlock Paper editing':'Lock Paper'}"><span>${locked?'🔒':'✣'}</span><b>${locked?'Locked':'Editing'}</b></button><button data-canvas-zoom="paper:out" aria-label="Zoom Paper out">−</button><button class="canvas-zoom-readout" data-canvas-zoom="paper:fit" title="Fit the whole page to this screen"><b data-canvas-zoom-label="paper">Fit</b><small>FIT</small></button><button data-canvas-zoom="paper:in" aria-label="Zoom Paper in">+</button></div>
        <div class="paper-tool-strip">${[['select','↖','Move'],['pen','✎','Pen'],['text','T','Text'],['heading','H','Heading'],['circle','◯','Circle'],['box','□','Box'],['tick','✓','Tick'],['eraser','⌫','Eraser']].map(([tool,icon,label])=>`<button class="paper-tool ${tool==='select'?'active':''}" data-paper-tool="${tool}" title="${locked?'Unlock Paper to use tools':label}" ${locked?'disabled':''}><span>${icon}</span><b>${label}</b></button>`).join('')}</div>
        <form class="paper-quick" id="paperQuickForm"><input id="paperQuickInput" placeholder="Write a task straight onto the page…"><button>Add task</button></form>
        <div class="paper-toolbar-actions"><button class="paper-save paper-scan-shortcut" data-open-scan>▧ Scan</button><button class="paper-save" data-paper-arrange ${locked?'disabled':''}>Arrange safely</button><button class="paper-save" data-paper-order ${locked?'disabled':''}>Use page order</button><button class="paper-save" data-clear-ink ${locked?'disabled':''}>Clear ink</button></div>
      </div>
      <div class="paper-mode-help ${locked?'is-locked':''}"><b>${locked?'Page locked — scroll and zoom safely.':'Editing is on — objects can move.'}</b><span>${locked?'Tap Locked when you intentionally want to draw or rearrange.':'Lock the page again when you finish. Guided placement still prevents accidental overlap.'}</span></div>
      <div class="paper-board-wrap" id="paperBoardWrap" tabindex="0" aria-label="Paper canvas. Locked by default; use zoom controls and scroll to explore."><div class="canvas-stage" id="paperStage"><div class="paper-board" id="paperBoard" data-tool="select" style="height:${plan.height}px">
        <canvas id="paperCanvas" width="1180" height="${plan.height}"></canvas>
        <div class="paper-title" id="paperTitle" contenteditable="${!locked}" spellcheck="false">${esc(state.paper.title)}</div>
        <span class="paper-hint">DRAG · WRITE · CIRCLE · CHECK · REORDER</span>
        ${paperHeadings(plan)}
        ${ordered.map(task=>{const p=plan.positions.get(task.id),layout=state.paper.layout[task.id]||{},order=state.paper.sequence.indexOf(task.id),classes=['circle','tick','box','star','week'].filter(mark=>hasMark(task,mark)).map(mark=>`mark-${mark}`).join(' '),floating=p.mode==='float',overlap=floating&&paperIsOverlap(`task:${task.id}`,{x:p.x,y:p.y,w:300,h:76},objects);return `<article class="paper-task paper-object ${task.progress>=100?'is-done':''} ${classes} ${floating?'is-floating':''} ${overlap?'is-overlapping':''} ${layout.locked?'is-locked':''}" data-paper-kind="task" data-paper-task="${task.id}" style="left:${p.x}px;top:${p.y}px;z-index:${p.z};transform:rotate(${p.rotation}deg);--paper-task-font:${layout.fontSize||10}px"><button class="paper-object-menu" data-paper-object-menu="task:${task.id}" aria-label="Task layout options" aria-expanded="${ui.paperMenuId===`task:${task.id}`}">•••</button><div class="paper-object-actions ${ui.paperMenuId===`task:${task.id}`?'open':''}"><button data-paper-drag-handle title="Drag this task">Move</button><button data-paper-nudge="task:${task.id}:-12:0" title="Move left">←</button><button data-paper-nudge="task:${task.id}:0:-12" title="Move up">↑</button><button data-paper-nudge="task:${task.id}:0:12" title="Move down">↓</button><button data-paper-nudge="task:${task.id}:12:0" title="Move right">→</button><button data-paper-font="task:${task.id}:down" title="Decrease text">A−</button><button data-paper-font="task:${task.id}:up" title="Increase text">A+</button><button data-paper-mode="task:${task.id}" title="${floating?'Return to guided placement':'Allow deliberate overlap'}">${floating?'Guided':'Float'}</button><button data-paper-object-lock="task:${task.id}" title="${layout.locked?'Unlock position':'Lock position'}">${layout.locked?'Unlock':'Lock'}</button><button data-paper-edit="${task.id}">Edit</button></div><button class="paper-check" data-paper-complete="${task.id}" aria-label="Toggle completion">${task.progress>=100?'✓':''}</button><b>${esc(task.title)}</b><small>${esc(task.category)} · ${task.progress}%${overlap?' · deliberate overlap':''}</small>${order>=0?`<span class="paper-seq">#${order+1}</span>`:''}${taskMarkButtons(task,true)}</article>`}).join('')}
        ${state.paper.texts.map(note=>{const p=paperTextPosition(note,plan),floating=note.mode==='float',overlap=floating&&paperIsOverlap(`text:${note.id}`,{x:p.x,y:p.y,w:note.width||240,h:note.type==='heading'?62:88},objects);return `<article class="paper-text paper-object ${note.type==='heading'?'heading':''} ${floating?'is-floating':''} ${overlap?'is-overlapping':''} ${note.locked?'is-locked':''}" data-paper-kind="text" data-paper-text="${note.id}" style="left:${p.x}px;top:${p.y}px;width:${note.width}px;z-index:${note.z};transform:rotate(${note.rotation}deg);font-size:${note.fontSize||(note.type==='heading'?24:11)}px"><button class="paper-object-menu" data-paper-object-menu="text:${note.id}" aria-label="Text layout options" aria-expanded="${ui.paperMenuId===`text:${note.id}`}">•••</button><div class="paper-text-controls paper-object-actions ${ui.paperMenuId===`text:${note.id}`?'open':''}"><button data-paper-drag-handle title="Drag this text">Move</button><button data-paper-nudge="text:${note.id}:-12:0" title="Move left">←</button><button data-paper-nudge="text:${note.id}:0:-12" title="Move up">↑</button><button data-paper-nudge="text:${note.id}:0:12" title="Move down">↓</button><button data-paper-nudge="text:${note.id}:12:0" title="Move right">→</button><button data-paper-font="text:${note.id}:down" title="Decrease text">A−</button><button data-paper-font="text:${note.id}:up" title="Increase text">A+</button><button data-paper-mode="text:${note.id}" title="${floating?'Return to guided placement':'Allow deliberate overlap'}">${floating?'Guided':'Float'}</button><button data-paper-object-lock="text:${note.id}" title="${note.locked?'Unlock position':'Lock position'}">${note.locked?'Unlock':'Lock'}</button><button data-paper-layer="${note.id}" title="Bring forward">Front</button><button data-paper-rotate="${note.id}" title="Rotate">↻</button><button data-paper-delete-text="${note.id}" title="Delete">×</button></div><div class="paper-text-content" contenteditable="${!locked}" spellcheck="false">${esc(note.text)}</div>${overlap?'<small class="paper-overlap-label">FLOATING OVER ANOTHER ITEM</small>':''}</article>`}).join('')}
      </div></div></div>
      <div class="paper-key"><span><b>◯ Important</b><b>✓ Ready to act</b><b>□ Protected time</b><b>★ Today focus</b><b>◆ This week</b></span><span>Guided items avoid collisions. Floating items may overlap by choice. Task marks and progress stay synchronized.</span></div>
    </section>`;
}

function deleteRequest(id) {
  const request=state.requests.find(item=>item.id===id);if(!request)return;
  state.requests=state.requests.filter(item=>item.id!==id);
  save();render();toast('Request deleted','Tasks created from an approval remain in your plan.');
}
function clearRequestHistory() {
  const count=state.requests.filter(request=>request.status!=='pending').length;
  state.requests=state.requests.filter(request=>request.status==='pending');
  save();render();toast('Request history cleared',`${count} resolved request${count===1?' was':'s were'} removed. Pending requests and approved tasks were kept.`);
}
function requestCard(r) {
  const pending = r.status === 'pending';
  const actions = pending
    ? `<button class="accept" data-request-action="accept">Approve + create plan</button>${r.source==='booking'?'':'<button data-request-action="shorten">Offer 30 minutes</button>'}<button data-request-action="reject">Decline</button><button class="request-delete" data-request-action="delete">Delete</button>`
    : `<span class="resolved-note">Saved in history${r.resolvedAt?` · ${new Date(r.resolvedAt).toLocaleDateString()}`:''}</span><button class="request-delete" data-request-action="delete">Delete from history</button>`;
  return `<article class="request-card ${pending ? '' : 'resolved'}" data-request="${r.id}"><div class="request-head"><div class="request-person"><span class="person-avatar">${esc(r.initials||String(r.name||'?').slice(0,2).toUpperCase())}</span><div><h3>${esc(r.name)}</h3><p>${dateLabel(r.date)} · ${clock(mins(r.start))} · ${duration(r.duration)}</p></div></div><span class="pending-pill">${esc(r.status.toUpperCase())}</span></div><div class="request-purpose">${esc(r.purpose)}</div><p class="request-note">${esc(r.note)}</p><div class="request-facts"><div><small>EXPECTED RESULT</small><b>${esc(r.outcome)}</b></div><div><small>URGENCY</small><b>${esc(r.urgency)}</b></div><div><small>FLEXIBILITY</small><b>${esc(r.flexibility)}</b></div><div><small>TIME ASKED</small><b>${duration(r.duration)}</b></div></div><div class="impact-box ${r.safe ? 'safe' : ''}"><b>${r.safe ? '✓ Fits your plan: ' : '⚠ Scheduling impact: '}</b>${esc(r.impact)}</div><div class="request-actions">${actions}</div></article>`;
}
function requestsView() {
  const pending = state.requests.filter(r => r.status === 'pending'), history = state.requests.filter(r => r.status !== 'pending');
  const visible = ui.requestFilter === 'history' ? history : ui.requestFilter === 'all' ? state.requests : pending;
  const heading = ui.requestFilter === 'pending' ? `${pending.length} pending request${pending.length===1?'':'s'}` : ui.requestFilter === 'history' ? `${history.length} resolved request${history.length===1?'':'s'}` : `${state.requests.length} total request${state.requests.length===1?'':'s'}`;
  const empty = ui.requestFilter === 'pending' ? 'No request is waiting for you.' : 'No resolved request is stored.';
  return `${pageHead('CONTROL WHO GETS YOUR TIME', `Requests wait.<br><em>You choose the tradeoff.</em>`, `<button class="secondary" data-view="share">Manage share link</button>`)}<section class="section-card"><div class="request-toolbar"><div><h2>${heading}</h2><p>History is shown only when you choose it. Accepted tasks remain in your plan even if their request record is deleted.</p></div><div class="request-filter-bar"><button class="filter-chip ${ui.requestFilter==='pending'?'active':''}" data-request-filter="pending">Pending <b>${pending.length}</b></button><button class="filter-chip ${ui.requestFilter==='history'?'active':''}" data-request-filter="history">History <b>${history.length}</b></button><button class="filter-chip ${ui.requestFilter==='all'?'active':''}" data-request-filter="all">All</button>${ui.requestFilter==='history'&&history.length?'<button class="clear-request-history" data-clear-request-history>Clear resolved history</button>':''}</div></div><div class="request-list">${visible.length?visible.map(requestCard).join(''):`<div class="empty"><b>${empty}</b>${ui.requestFilter==='pending'?'Your time remains protected.':'Approved and declined requests will appear here.'}</div>`}</div></section>`;
}

let bookingLink = { status:'loading' };
async function callBooking(action, data = {}) {
  const response = await fetch('/api/booking', {
    method:'POST', headers:{ ...workspaceHeaders(), 'content-type':'application/json' },
    body:JSON.stringify({ action, ...data }), signal:AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Booking is temporarily unavailable.');
  return result;
}
async function refreshBookingLink() {
  if (!sync.ready || sync.viewingAsOwner || ui.view !== 'share') return;
  try {
    const current = await callBooking('status');
    // A response for a previous link must not erase a link just created in this tab.
    if (bookingLink.status !== 'working') {
      if (current.status === 'active' && current.expiresAt === bookingLink.expiresAt) current.token = bookingLink.token;
      bookingLink = current;
    }
  } catch { if (bookingLink.status !== 'working') bookingLink = {status:'unavailable'}; }
  if (ui.view === 'share') render();
}
async function changeBookingLink(action) {
  if (!sync.ready || sync.viewingAsOwner || bookingLink.status === 'working') return;
  const previous = bookingLink;
  bookingLink = { status:'working' };
  render();
  try {
    if (sync.dirty && !sync.saving) await pushCloudState();
    if (sync.dirty || sync.saving) throw new Error('Wait for Cloud synced, then try again.');
    bookingLink = await callBooking(action, { timeZone:deviceTimeZone });
    toast(action==='create'?'One-time link ready':'Booking link revoked');
  } catch (error) {
    bookingLink = previous;
    toast('Could not update booking link',error.message);
  }
  if (ui.view === 'share') render();
}
async function resolveBookingRequest(id, decision, button) {
  button.disabled = true;
  try {
    if (sync.dirty && !sync.saving) await pushCloudState();
    if (sync.dirty || sync.saving) throw new Error('Wait for Cloud synced, then try again.');
    const revision = sync.revision;
    const result = await callBooking('resolve',{id,decision});
    if (result.revision >= sync.revision) {
      if (sync.dirty || sync.saving) {
        if (!sync.saving && revision === sync.revision) reconcileWorkspace(result);
      } else {
        state=result.state;normalizeStateShape();sync.revision=result.revision;sync.base=clone(state);
        saveLocal();render();
      }
    }
    if (decision === 'approve') toast('Request approved','The event is now on your planner.');
    else toast('Request declined','The request moved to History.');
    if (sync.dirty && !sync.conflict) void pushCloudState();
    scanReminders();
  } catch (error) { toast('Request could not be updated',error.message); }
  finally { button.disabled = false; }
}

function shareView() {
  const link = bookingLink.token ? `${location.origin}/book#${bookingLink.token}` : '';
  const published = state.tasks.filter(t => t.publish && t.date && t.progress < 100);
  const status = {loading:'Checking link status…', none:'No active booking link.', active:link?'Ready to share.':'An active link was created in another session. You can create a replacement.', used:'This link has been used. Check Requests.', expired:'The previous link has expired.', unavailable:'Link status is temporarily unavailable.', working:'Saving…'}[bookingLink.status];
  const disabled = !sync.ready || sync.viewingAsOwner || bookingLink.status === 'working' ? 'disabled' : '';
  return `${pageHead('BOOKING', `Share availability.<br><em>Review every request.</em>`, `<button class="primary" data-open="freeModal">+ Add free window</button>`)}
    <div class="share-grid"><section class="share-settings"><h2>One-time booking link</h2><p>Anyone with the link can request time without signing in. It accepts one request, expires after 48 hours, and requires your approval.</p>
    <p role="status">${status}${bookingLink.status==='active'?` Expires ${esc(new Date(bookingLink.expiresAt).toLocaleString())}.`:''}</p>
    ${link?`<div class="share-link"><input id="shareLink" aria-label="Booking link" value="${esc(link)}" readonly><button data-copy-link>Copy link</button></div>`:''}
    <div class="booking-actions">${link?'<button class="secondary" data-open-booking>Open guest page</button>':''}<button class="secondary" data-booking-action="create" ${disabled}>${bookingLink.status==='active'?'Replace link':'Create link'}</button>${bookingLink.status==='active'?'<button class="secondary" data-booking-action="revoke">Revoke link</button>':''}<button class="secondary" data-view="requests">View requests</button></div></section>
    <aside class="public-card"><h2>Shared calendar</h2><p>Only tasks selected for sharing appear as commitments. The booking page also checks open windows against your schedule.</p><div class="public-mini-calendar">${state.availability.map(a=>`<div class="public-mini-row"><b>${dateLabel(a.date)} · ${clock(mins(a.start))}–${clock(mins(a.end))}</b><span>AVAILABLE</span></div>`).join('')}${published.map(t=>`<div class="public-mini-row"><b>${dateLabel(t.date)} · ${esc(t.publicTitle || 'Unavailable')}</b><span>BUSY</span></div>`).join('')}</div></aside></div>
    <section class="section-card" style="margin-top:18px"><div class="section-title"><div><h2>Free-time windows</h2><p>Each window can limit how much time a visitor requests.</p></div></div><div class="window-list">${state.availability.map(a=>`<div class="window-item"><div><b>${dateLabel(a.date)} · ${clock(mins(a.start))}–${clock(mins(a.end))}</b><small>${esc(a.label)} · maximum ${duration(a.max)}</small></div><button data-remove-window="${a.id}">×</button></div>`).join('')}</div></section>`;
}

const boardColors={yellow:'#f6dd78',blue:'#a8c9ee',pink:'#f3a69a',green:'#bddd91',paper:'#f6f1df'};
function activeBoard(){return state.boards.find(board=>board.id===ui.boardId)||state.boards[0];}
function glanceRail(){
  const notes=state.boardNotes.filter(note=>note.showGlance&&!note.archived&&(!note.snoozedUntil||Date.parse(note.snoozedUntil)<=Date.now())).sort((a,b)=>(Number(b.z)||0)-(Number(a.z)||0)).slice(0,3);
  if(!notes.length)return '';
  return `<section class="glance-rail"><div class="glance-intro"><span class="eyebrow">FROM YOUR BOARD</span><b>Things worth keeping in sight.</b></div><div class="glance-items">${notes.map(note=>`<article style="--note:${boardColors[note.color]||boardColors.yellow}"><small>${esc(note.type)}</small><b>${esc(note.text)}</b><div><button data-glance-snooze="${note.id}">Snooze</button><button data-glance-hide="${note.id}">Hide here</button></div></article>`).join('')}</div><button class="glance-open" data-view="board">Open board →</button></section>`;
}
function boardView(){
  const board=activeBoard(),notes=state.boardNotes.filter(note=>note.boardId===board.id&&!note.archived),height=Math.max(760,...notes.map(note=>Number(note.y||0)+Number(note.h||175)+70)),locked=canvasView.board.locked;
  return `${pageHead('YOUR VISIBLE INNER WALL', `Pin what matters.<br><em>Let it stay present.</em>`, `<button class="secondary" data-board-new>+ New board</button><button class="primary" data-board-note-new>+ Pin a note</button>`)}
    <div class="board-tabs" role="tablist">${state.boards.map(item=>`<button class="${item.id===board.id?'active':''}" data-board-select="${esc(item.id)}">${esc(item.name)} <span>${state.boardNotes.filter(note=>note.boardId===item.id&&!note.archived).length}</span></button>`).join('')}</div>
    <section class="bulletin-shell"><div class="bulletin-toolbar"><span class="bulletin-title"><b>${esc(board.name)}</b><button data-board-edit="${esc(board.id)}" title="Rename or change board surface">Rename</button><small>${locked?'Board locked — swipe to explore without moving notes.':'Editing is on. Drag by the pin; guided notes avoid collisions.'}</small></span><div class="canvas-view-controls"><button class="canvas-lock ${locked?'active':''}" data-canvas-lock="board" aria-pressed="${locked}" title="${locked?'Unlock Board editing':'Lock Board'}"><span>${locked?'🔒':'✣'}</span><b>${locked?'Locked':'Editing'}</b></button><button data-canvas-zoom="board:out" aria-label="Zoom Board out">−</button><button class="canvas-zoom-readout" data-canvas-zoom="board:fit" title="Fit the whole board to this screen"><b data-canvas-zoom-label="board">Fit</b><small>FIT</small></button><button data-canvas-zoom="board:in" aria-label="Zoom Board in">+</button></div><div class="bulletin-actions"><button data-board-arrange ${locked?'disabled':''}>Arrange safely</button><button data-board-note-new>+ Sticky</button></div></div>
    <div class="bulletin-wrap" id="bulletinWrap" tabindex="0" aria-label="Bulletin canvas. Locked by default; use zoom controls and scroll to explore."><div class="canvas-stage" id="bulletinStage"><div class="bulletin-board theme-${esc(board.theme)}" id="bulletinBoard" style="height:${height}px">${notes.length?notes.map(note=>`<article class="bulletin-note color-${esc(note.color)} ${note.float?'is-floating':''} ${note.locked?'is-locked':''} ${ui.boardMenuId===note.id?'menu-open':''}" data-board-note="${note.id}" style="left:${note.x}px;top:${note.y}px;width:${note.w}px;min-height:${note.h}px;z-index:${note.z};transform:rotate(${note.rotation}deg)"><button class="board-note-menu" data-board-note-menu="${note.id}" aria-label="Note options" aria-expanded="${ui.boardMenuId===note.id}">•••</button><button class="board-pin" data-board-drag-handle aria-label="Move note" title="${locked?'Unlock the board to move notes':'Move note'}"><i></i></button><div class="board-note-actions"><button data-board-note-float="${note.id}" ${locked?'disabled':''} title="${note.float?'Use collision-safe placement':'Allow deliberate overlap'}">${note.float?'Guided':'Float'}</button><button data-board-note-font="${note.id}:down" ${locked?'disabled':''} title="Decrease text size">A−</button><button data-board-note-font="${note.id}:up" ${locked?'disabled':''} title="Increase text size">A+</button><button data-board-note-size="${note.id}" ${locked?'disabled':''} title="Change card size">↔</button><button data-board-note-rotate="${note.id}" ${locked?'disabled':''} title="Rotate">↻</button><button data-board-note-lock="${note.id}" ${locked?'disabled':''} title="${note.locked?'Unlock':'Lock position'}">${note.locked?'●':'○'}</button><button data-board-note-nudge="${note.id}:-12:0" ${locked?'disabled':''} title="Move left">←</button><button data-board-note-nudge="${note.id}:0:-12" ${locked?'disabled':''} title="Move up">↑</button><button data-board-note-nudge="${note.id}:0:12" ${locked?'disabled':''} title="Move down">↓</button><button data-board-note-nudge="${note.id}:12:0" ${locked?'disabled':''} title="Move right">→</button><button data-board-note-front="${note.id}" ${locked?'disabled':''} title="Bring forward">Front</button><button data-board-note-edit="${note.id}" title="Edit">✎</button></div><small>${esc(note.type)}</small><p style="font-size:${note.fontSize}px">${esc(note.text)}</p>${note.source?`<cite>— ${esc(note.source)}</cite>`:''}<footer><button class="${note.showGlance?'active':''}" data-board-note-glance="${note.id}">${note.showGlance?'Visible around app':'Show around app'}</button>${note.notifyAt?`<span>◷ ${new Date(note.notifyAt).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</span>`:''}</footer></article>`).join(''):`<div class="bulletin-empty"><span>●</span><h3>Your board is ready.</h3><p>Pin a quote, thought, decision or reminder you want to encounter again.</p><button class="primary" data-board-note-new>Pin the first note →</button></div>`}</div></div></div></section>`;
}
const KNOWLEDGE_STOP=new Set(['the','and','for','with','this','that','from','into','your','you','are','was','were','have','has','will','about','task','work','using','use']);
function knowledgeWords(value){return String(value||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g,' ').split(/[\s-]+/).map(word=>word.length>5&&word.endsWith('ing')?word.slice(0,-3):word.length>4&&word.endsWith('ed')?word.slice(0,-2):word.length>4&&word.endsWith('s')?word.slice(0,-1):word).filter(word=>word.length>2&&!KNOWLEDGE_STOP.has(word));}
function knowledgeScore(task,item){
  const taskCore=new Set(knowledgeWords([task.title,task.next,task.category,task.sourceCapture?.title,task.sourceCapture?.description].join(' '))),taskArea=new Set(knowledgeWords(task.area)),itemCore=new Set(knowledgeWords([item.title,item.context,(item.tags||[]).join(' ')].join(' '))),itemDetail=new Set(knowledgeWords([item.why,item.note,item.type].join(' ')));
  const strong=[...taskCore].filter(word=>itemCore.has(word)),support=[...taskCore].filter(word=>itemDetail.has(word)),area=[...taskArea].filter(word=>itemCore.has(word));const score=strong.length*3+support.length+area.length;
  return {score,reason:strong.length?`Matches ${strong.slice(0,2).join(' + ')}`:area.length?`Fits ${task.area}`:support.length?`Related to ${support[0]}`:''};
}
function knowledgeSuggestions(task,limit=2){return state.library.filter(item=>!['done','archived'].includes(item.status)).map(item=>({item,...knowledgeScore(task,item)})).filter(match=>match.score>=3).sort((a,b)=>b.score-a.score||String(a.item.title).localeCompare(String(b.item.title))).slice(0,limit);}
function knowledgeTaskMatches(){return state.tasks.filter(task=>task.progress<100).map(task=>({task,matches:knowledgeSuggestions(task,1)})).filter(group=>group.matches.length).sort((a,b)=>b.matches[0].score-a.matches[0].score).slice(0,5);}
function libraryMatches(item){
  const filter=ui.libraryFilter||'active',q=(ui.libraryQuery||'').trim().toLowerCase(),hay=[item.title,item.type,item.why,item.context,item.note,...(item.tags||[])].join(' ').toLowerCase();
  if(q&&!hay.includes(q))return false;
  if(filter==='all')return true;if(filter==='active')return !['done','archived'].includes(item.status);return item.status===filter;
}
function libraryView(){
  const items=state.library.filter(libraryMatches),inbox=state.library.filter(item=>item.status==='inbox').length,ready=state.library.filter(item=>item.status==='ready').length,suggestions=knowledgeTaskMatches();
  return `${pageHead('SAVE LESS. USE MORE.', `Your useful library.<br><em>Find it when it matters.</em>`, `<button class="primary" data-library-new>+ Save something</button>`)}
    <section class="library-pulse"><div><span class="eyebrow">ACTIVATION, NOT COLLECTION</span><b>${inbox} need review · ${ready} ready to use</b><p>Every saved thing needs a reason and a next action. Attach it to the work where it can become useful.</p></div>${state.library.find(item=>item.status==='ready')?`<button data-library-use="${state.library.find(item=>item.status==='ready').id}">Use one saved thing now →</button>`:'<button data-library-new>Save the first useful thing →</button>'}</section>
    ${suggestions.length?`<section class="knowledge-suggestions"><header><div><span class="eyebrow">QUIET CONTEXTUAL SUGGESTIONS</span><h2>Useful for work you already chose.</h2><p>These appear only here and inside the relevant task. No feed, popup or notification.</p></div><span>${suggestions.length} strong match${suggestions.length===1?'':'es'}</span></header><div>${suggestions.map(({task,matches:[match]})=>`<article><div><small>FOR TASK</small><b>${esc(task.title)}</b></div><span>←</span><div><small>${esc(match.reason)}</small><b>${esc(match.item.title)}</b></div>${taskDoneButton(task,'knowledge-complete')}<button data-knowledge-attach="${match.item.id}:${task.id}">${match.item.taskId===task.id?'Attached':'Attach'}</button><button data-knowledge-open="${match.item.id}">Open</button></article>`).join('')}</div></section>`:''}
    <div class="library-toolbar"><label><span>⌕</span><input id="librarySearch" value="${esc(ui.libraryQuery||'')}" placeholder="Search by use, topic, title or tag…"></label><div>${[['active','Active'],['inbox','Needs review'],['ready','Ready'],['using','Using'],['done','Tried'],['all','Everything']].map(([key,label])=>`<button class="${ui.libraryFilter===key?'active':''}" data-library-filter="${key}">${label}</button>`).join('')}</div></div>
    <div class="library-grid">${items.length?items.map(item=>`<article class="library-card status-${item.status}" data-library-item="${item.id}"><header><span>${esc(item.type)}</span><em>${esc(item.status.replaceAll('-',' '))}</em></header><h3>${esc(item.title)}</h3>${item.why?`<p>${esc(item.why)}</p>`:''}<dl><div><dt>USE IT FOR</dt><dd>${esc(item.context||'Not decided yet')}</dd></div><div><dt>NEXT</dt><dd>${esc(item.action||'review')} · ${duration(item.minutes)}</dd></div></dl>${item.tags?.length?`<div class="library-tags">${item.tags.map(tag=>`<span>${esc(tag)}</span>`).join('')}</div>`:''}<footer>${safeUrl(item.url)?`<a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener">Open source ↗</a>`:'<span></span>'}<div><button data-library-task="${item.id}" title="Turn into task">+ Task</button><button data-library-edit="${item.id}" title="Edit">✎</button><button data-library-status="${item.id}" title="Mark tried">✓</button></div></footer></article>`).join(''):'<div class="library-empty"><span>⌘</span><h3>Nothing is lost here.</h3><p>Save a tool, book, post, trick or website together with why it matters.</p><button class="primary" data-library-new>Save something useful →</button></div>'}</div>`;
}

let bulletinRuntime={drag:null};
function initBulletinBoard(){
  const board=$('#bulletinBoard'),wrap=$('#bulletinWrap');if(!board)return;applyCanvasView('board');
  board.addEventListener('pointerdown',event=>{const handle=event.target.closest('[data-board-drag-handle]'),el=handle?.closest('[data-board-note]');if(!el||canvasView.board.locked||el.classList.contains('is-locked'))return;const note=state.boardNotes.find(item=>item.id===Number(el.dataset.boardNote));if(!note)return;const rect=board.getBoundingClientRect(),scale=1180/rect.width;bulletinRuntime.drag={el,note,dx:(event.clientX-rect.left)*scale-note.x,dy:(event.clientY-rect.top)*scale-note.y,w:el.offsetWidth*scale,h:el.offsetHeight*scale};el.setPointerCapture?.(event.pointerId);el.classList.add('is-dragging');event.preventDefault();});
  board.addEventListener('pointermove',event=>{const drag=bulletinRuntime.drag;if(!drag)return;canvasAutoScroll(wrap,event);const rect=board.getBoundingClientRect(),scale=1180/rect.width;drag.x=Math.max(16,Math.min(1164-drag.w,(event.clientX-rect.left)*scale-drag.dx));drag.y=Math.max(36,(event.clientY-rect.top)*scale-drag.dy);drag.el.style.left=`${drag.x}px`;drag.el.style.top=`${drag.y}px`;});
  const end=()=>{const drag=bulletinRuntime.drag;if(!drag)return;let x=Math.round((drag.x??drag.note.x)/12)*12,y=Math.round((drag.y??drag.note.y)/12)*12;if(!drag.note.float){const occupied=$$('[data-board-note]',board).filter(el=>el!==drag.el).map(el=>({x:parseFloat(el.style.left),y:parseFloat(el.style.top),w:el.offsetWidth,h:el.offsetHeight}));for(let attempt=0;attempt<100&&paperIsOverlap('candidate',{x,y,w:drag.w,h:drag.h},occupied.map((item,index)=>({key:String(index),...item})));attempt++){x+=24;if(x+drag.w>1160){x=24;y+=210;}}}Object.assign(drag.note,{x,y});drag.el.classList.remove('is-dragging');bulletinRuntime.drag=null;save();render();};
  board.addEventListener('pointerup',end);board.addEventListener('pointercancel',end);
}

function insightsView() {
  const open = state.tasks.filter(task => task.progress < 100), remaining = Math.round(open.reduce((total,task)=>total+task.duration*(1-task.progress/100),0));
  const unclear = open.filter(task => !task.next?.trim()).length, unscheduled = open.filter(task => !task.start).length;
  return `${pageHead('LEARN FROM YOUR REAL BEHAVIOR', `Your patterns.<br><em>Without judgment.</em>`)}<div class="insight-grid">
    <article class="insight-card"><p class="eyebrow">YOUR RECORDED PROGRESS</p><h3>Every return counts.</h3><div class="pattern-list"><div><b>${state.profile.streak}</b> productive days in your current rhythm</div><div><b>${state.profile.sessions}</b> focus sessions finished</div><div><b>${state.profile.accuratePlans}</b> deliberate replans recorded</div></div><p>A new increase in task progress counts once per day, even before a task is finished. Rest days never remove XP or productive days.</p></article>
    <article class="insight-card"><p class="eyebrow">YOUR CURRENT TASKS</p><h3>Make the next step easier.</h3><div class="pattern-list"><div><b>${open.length}</b> open tasks · ${duration(remaining)} remaining</div><div><b>${unclear}</b> tasks need a clear first action</div><div><b>${unscheduled}</b> tasks have no chosen time</div></div><p>These counts come from the tasks currently in your workspace.</p><button class="secondary" data-view="all">Review tasks →</button></article>
    <article class="insight-card large"><p class="eyebrow">BADGES THAT REWARD HEALTHY WORK</p><h3>Credit for showing up, planning honestly and protecting your time.</h3><div class="reward-showcase">${earnedBadges().map(badge=>`<div class="reward-badge ${badge.earned?'earned':'upcoming'}"><span>${badge.symbol}</span><b>${badge.name}</b><small>${badge.meaning}</small><em>${badge.earned?'Earned':'To discover'}</em></div>`).join('')}</div><p>Earned badges stay with you after a rest day, a momentum reset or clearing request history. Each new 25% task milestone earns 10 XP, with 20 extra for first completion; repeating the same progress does not add more XP.</p></article>
  </div>`;
}

let todayClockTimer = null;
let todayRenderedAt = 0;
let todayRefreshAt = 0;
let todayZoneOffset = 0;

function scheduleTodayRefresh(now) {
  clearTimeout(todayClockTimer);
  if (ui.view !== 'today') return;

  const day = iso(now), minute = minuteOfDay(now);
  let nextMinute = 1440;
  for (const task of state.tasks) {
    if (task.progress >= 100 || task.plan === 'inbox' || task.date !== day || !task.start) continue;
    const start = mins(task.start), end = start + Number(task.duration);
    if (start > minute) nextMinute = Math.min(nextMinute, start);
    if (end > minute) nextMinute = Math.min(nextMinute, end);
  }
  const next = new Date(now);
  next.setHours(0, nextMinute, 0, 0);
  todayRenderedAt = now.getTime();
  todayZoneOffset = now.getTimezoneOffset();
  todayRefreshAt = next.getTime();
  // Use the next real local minute if a clock change moved the target behind us.
  if (todayRefreshAt <= todayRenderedAt) todayRefreshAt = (Math.floor(todayRenderedAt / 60000) + 1) * 60000;
  todayClockTimer = setTimeout(refreshTodayClock, todayRefreshAt - todayRenderedAt);
}

function updateTodayIndicators(now, attention) {
  const day = iso(now);
  const todayOpen = state.tasks.filter(task => task.date === day && task.plan !== 'inbox' && task.progress < 100).length;
  $('#todayCount').textContent = todayOpen;
  $('#dateDay').textContent = now.getDate();
  $('#dateMonth').textContent = now.toLocaleDateString('en-US',{month:'short'}).toUpperCase();
  const mobileToday = $('#mobileTodayCount'), mobileAttention = $('#mobileAttentionCount');
  if (mobileToday) { mobileToday.textContent = todayOpen || ''; mobileToday.hidden = !todayOpen; }
  if (mobileAttention) { mobileAttention.textContent = attention.total || ''; mobileAttention.hidden = !attention.total; }
}

function refreshTodayClock(now = new Date()) {
  const dashboard = $('.today-dashboard');
  if (ui.view !== 'today' || document.hidden || !dashboard) return;
  const timestamp = now.getTime();
  const needsUpdate = timestamp < todayRenderedAt || timestamp >= todayRefreshAt || now.getTimezoneOffset() !== todayZoneOffset;
  // Timers can pause during sleep. Recalculate the delay even when the same task is still active.
  scheduleTodayRefresh(now);
  if (!needsUpdate) return;

  // Replace only time-sensitive sections. Keep the live input and mobile keyboard in place.
  const template = document.createElement('template');
  template.innerHTML = todayView(now);
  for (const current of $$('[data-today-clock]', dashboard)) {
    const fresh = $(`[data-today-clock="${current.dataset.todayClock}"]`, template.content);
    if (current.tagName === 'DETAILS') fresh.open = current.open;
    if (current.isEqualNode(fresh)) continue;
    const focused = document.activeElement;
    const containsFocus = current.contains(focused);
    const matchingControl = containsFocus && $$('button,summary', fresh).find(control => control.isEqualNode(focused));
    current.replaceWith(fresh);
    if (containsFocus) {
      if (!matchingControl && !fresh.hasAttribute('tabindex')) fresh.tabIndex = -1;
      (matchingControl || fresh).focus({ preventScroll:true });
    }
  }
  updateTodayIndicators(now, attentionSummary(now));
}

function render() {
  const renderers = { today: todayView, planner: plannerView, inbox: inboxView, paper: paperView, board: boardView, library: libraryView, all: allView, requests: requestsView, share: shareView, insights: insightsView };
  const previousCapture = $('#quickCaptureTitle');
  const captureFocused = previousCapture && document.activeElement === previousCapture;
  const now = new Date();
  const attention = attentionSummary(now);
  $('#app').innerHTML = ui.view === 'today' ? todayView(now) : attentionRail(attention) + glanceRail() + (renderers[ui.view] || todayView)();
  scheduleTodayRefresh(now);
  const captureInput = $('#quickCaptureTitle');
  if (captureInput && previousCapture) {
    captureInput.value = previousCapture.value;
    if (captureFocused) {
      captureInput.focus({ preventScroll:true });
      captureInput.setSelectionRange(previousCapture.selectionStart, previousCapture.selectionEnd);
    }
  }
  $('#quickCaptureForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const task = createQuickTask(captureInput?.value);
    if (!task) return;
    captureInput.value = '';
    reward(5, 'A thought became a trusted capture');
    toast('Captured in Inbox', 'Add details only when the task needs them.');
    render();
  });
  renderLifeTree();
  $$('.nav-item,.mobile-nav button[data-view],.navigation-menu [data-view]').forEach(b => { const active=b.dataset.view===ui.view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); });
  updateTodayIndicators(now, attention);
  $('#plannerCount').textContent = state.tasks.filter(t => t.date === ui.planningDate && t.progress < 100).length;
  $('#inboxCount').textContent = state.tasks.filter(t => t.plan === 'inbox' && t.progress < 100).length;
  $('#allCount').textContent = state.tasks.filter(t => t.progress < 100).length;
  $('#paperCount').textContent = state.tasks.filter(t => t.progress < 100).length;
  $('#boardCount').textContent = state.boardNotes.filter(note=>!note.archived).length;
  $('#libraryCount').textContent = state.library.filter(item=>!['done','archived'].includes(item.status)).length;
  $('#requestCount').textContent = state.requests.filter(r => r.status === 'pending').length;
  if (ui.view === 'paper') requestAnimationFrame(initPaperBoard);
  if (ui.view === 'board') requestAnimationFrame(initBulletinBoard);
}

const APP_VIEWS=new Set(['today','planner','inbox','paper','board','library','all','requests','share','insights']);
function setView(view,{history=true}={}) { if(!APP_VIEWS.has(view))view='today';if(['paper','board'].includes(ui.view)&&view!==ui.view)canvasView[ui.view].locked=true;if(view==='requests' && ui.view!=='requests')ui.requestFilter='pending'; ui.view = view; if (view !== 'inbox') { ui.space = null; ui.category = null; } closeNavigationMenu();render(); $('#sidebar').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false');$('#mobileMore')?.setAttribute('aria-expanded','false');if(history&&location.hash!==`#${view}`)window.history.pushState({view},'',`#${view}`);window.scrollTo({ top: 0, behavior: 'instant' });if(view==='share')void refreshBookingLink();if(view==='requests')void pullCloudState(); }
function nextRecurringDate(task) {
  const base = new Date(`${task.date || iso()}T12:00:00`);
  if (task.repeat === 'daily') base.setDate(base.getDate() + 1);
  if (task.repeat === 'weekly') base.setDate(base.getDate() + 7);
  if (task.repeat === 'monthly') base.setMonth(base.getMonth() + 1);
  return iso(base);
}
function spawnRecurringTask(task) {
  if (!task.repeat || task.repeat === 'none' || task.recurrenceSpawned) return;
  task.recurrenceSpawned = true;
  const next = { ...clone(task), id:uid(), date:nextRecurringDate(task), progress:0, rewardProgress:0, replanRewarded:false, recurrenceSpawned:false,completedAt:null,progressBeforeCompletion:0,completionHistory:[],progressLocked:true, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  state.tasks.push(next);
  toast('Next recurring task created', `${next.title} is scheduled for ${dateLabel(next.date)}.`);
}
function updateProgress(id, value, {confirmed=false}={}) {
  const task = state.tasks.find(t => t.id === id); if (!task) return;
  const old = Number(task.progress)||0,next=Math.max(0,Math.min(100,Number(value)||0));
  if(next===100&&old<100&&!confirmed){requestTaskCompletion(task);return;}
  const previousBest = Math.max(Number(task.rewardProgress)||0,old);
  task.progress = next;
  const crossed = Math.floor(task.progress / 25) - Math.floor(previousBest / 25);
  task.rewardProgress = Math.max(previousBest,task.progress);
  if (task.progress > previousBest) setProductive();
  if (crossed > 0) reward(crossed * 10 + (task.progress === 100 ? 20 : 0), task.progress === 100 ? 'Completion with context preserved' : 'Honest progress counts');
  if (task.progress === 100 && old < 100) {const at=new Date().toISOString();task.progressBeforeCompletion=old;task.completedAt=at;task.progressLocked=true;task.completionHistory||=[];task.completionHistory.push({at,action:'completed',from:old,to:100});spawnRecurringTask(task);if(!task.repeat||task.repeat==='none')toast('Task completed','Its time and previous progress were saved.',{label:'Restore',run:()=>restoreTaskCompletion(task.id)});}
  if(task.progress<100&&old===100){const at=new Date().toISOString();task.completionHistory||=[];task.completionHistory.push({at,action:'restored',from:100,to:task.progress});task.completedAt=null;task.progressLocked=true;}
  save(); render();
}
function requestTaskCompletion(task){
  if(!task)return;ui.completionTaskId=task.id;ui.completionMode='complete';$('#completionEyebrow').textContent='CHECK BEFORE COMPLETING';$('#completionTitle').textContent='Mark this task complete?';$('#completionSymbol').textContent='✓';$('#completionTaskName').textContent=task.title;$('#completionTaskMeta').textContent=`Current progress: ${task.progress}% · ${task.area} / ${task.category}`;$('#completionCopy').textContent='This moves the task into Completed history. You can restore it later with its previous progress.';$('#completionHint').textContent='Use the Completed history filter to review or restore it.';$('#completionCancel').textContent='Keep working';$('#completionConfirm').textContent='Mark complete';openModal('completionModal');
}
function requestTaskRestoration(task){
  if(!task)return;ui.completionTaskId=task.id;ui.completionMode='restore';$('#completionEyebrow').textContent='RECOVER COMPLETED TASK';$('#completionTitle').textContent='Restore this task?';$('#completionSymbol').textContent='↺';$('#completionTaskName').textContent=task.title;$('#completionTaskMeta').textContent=task.completedAt?`Completed ${new Date(task.completedAt).toLocaleString()}`:'Completion time unavailable';$('#completionCopy').textContent=`The task will return to Open at ${Number(task.progressBeforeCompletion)||0}% progress.`;$('#completionHint').textContent='Its completion record will remain in the task history.';$('#completionCancel').textContent='Keep completed';$('#completionConfirm').textContent='Restore task';openModal('completionModal');
}
function restoreTaskCompletion(id){const task=state.tasks.find(item=>item.id===id);if(!task)return;updateProgress(task.id,Number(task.progressBeforeCompletion)||0,{confirmed:true});toast('Task restored',`Returned to ${task.progress}% progress. Its completion record was kept.`);}
function cancelCompletionReview(){ui.completionTaskId=null;ui.completionMode='complete';closeModal('completionModal');render();}
function confirmCompletionReview(){const task=state.tasks.find(item=>item.id===ui.completionTaskId),mode=ui.completionMode;ui.completionTaskId=null;ui.completionMode='complete';closeModal('completionModal',false);if(!task)return;if(mode==='restore')restoreTaskCompletion(task.id);else updateProgress(task.id,100,{confirmed:true});}
function startTimer(task) {
  if (timerHandle) clearInterval(timerHandle);
  ui.timer = { taskId: task.id, remaining: Math.max(60, Math.round(task.duration * 60 * (1 - task.progress / 100))), running: true };
  $('#timerTask').textContent = task.title; $('#timerDock').classList.add('show'); $('#timerToggle').textContent = 'Ⅱ'; tick(); timerHandle = setInterval(tick, 1000);
}
function tick() {
  if (!ui.timer) return; const m = Math.floor(ui.timer.remaining / 60), s = ui.timer.remaining % 60;
  $('#timerTime').textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  if (ui.timer.running && ui.timer.remaining > 0) ui.timer.remaining--;
  if (ui.timer.remaining <= 0) finishTimer();
}
function finishTimer() {
  if (!ui.timer) return; const task = state.tasks.find(t => t.id === ui.timer.taskId);
  if (task) { state.profile.sessions++; setProductive(); updateProgress(task.id, Math.min(100, task.progress + 25)); reward(20, 'Focused session completed'); render(); }
  closeTimer();
}
function closeTimer() { if (timerHandle) clearInterval(timerHandle); timerHandle = null; ui.timer = null; $('#timerDock').classList.remove('show'); }
function exportICS(task) {
  if (!task.date || !task.start) { toast('Schedule it first', 'Calendar events need a chosen date and time.'); return; }
  const end = mins(task.start) + task.duration, endTime = `${String(Math.floor(end/60)).padStart(2,'0')}${String(end%60).padStart(2,'0')}00`;
  const startTime = task.start.replace(':','') + '00', day = task.date.replaceAll('-','');
  const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Life Command//EN\r\nBEGIN:VEVENT\r\nUID:${task.id}@lifecommand\r\nDTSTART:${day}T${startTime}\r\nDTEND:${day}T${endTime}\r\nSUMMARY:${task.title.replaceAll('\n',' ')}\r\nDESCRIPTION:Next action: ${(task.next||'Open Life Command Center').replaceAll('\n',' ')}\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = `${task.title.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.ics`; a.click(); URL.revokeObjectURL(a.href); toast('Calendar file created', 'Open it to add this event to your public or private calendar.');
}

function renderSearchResults(query = '') {
  const q = query.trim().toLowerCase();
  const tasks = state.tasks.filter(t => !q || [t.title,t.area,t.category,t.next].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,6);
  const notes=state.boardNotes.filter(note=>!note.archived&&(!q||[note.text,note.type,note.source].some(value=>String(value||'').toLowerCase().includes(q)))).slice(0,4);
  const library=state.library.filter(item=>!q||[item.title,item.type,item.why,item.context,item.note,...(item.tags||[])].some(value=>String(value||'').toLowerCase().includes(q))).slice(0,5);
  const html=[...tasks.map(t=>`<article class="search-result search-task-result"><i class="state-edge ${t.postponed>=2?'risk':t.plan==='window'?'flex':''}"></i><button class="search-result-open" data-search-task="${t.id}"><div><b>${esc(t.title)}</b><small>TASK · ${esc(t.area)} / ${esc(t.category)} · ${t.progress}% complete</small></div><span>→</span></button>${taskDoneButton(t,'search-complete')}</article>`),...notes.map(note=>`<button class="search-result" data-search-board="${note.id}"><i class="state-edge board-edge"></i><div><b>${esc(note.text)}</b><small>BOARD · ${esc(note.type)}${note.source?` · ${esc(note.source)}`:''}</small></div><span>→</span></button>`),...library.map(item=>`<button class="search-result" data-search-library="${item.id}"><i class="state-edge library-edge"></i><div><b>${esc(item.title)}</b><small>LIBRARY · ${esc(item.type)} · ${esc(item.status)}</small></div><span>→</span></button>`)];
  $('#searchResults').innerHTML = html.length?html.join(''):'<div class="empty"><b>No matching task, board note or useful item.</b>Try a topic, use case, source or different phrase.</div>';
}
function openSearch() { openModal('searchModal'); $('#globalSearch').value=''; renderSearchResults(); setTimeout(()=>$('#globalSearch').focus(),80); }

function setTaskCategories(area, selected = '') {
  const options=[...(state.taxonomy.find(item=>item.name===area)?.categories||[])];if(selected&&!options.includes(selected))options.unshift(selected);
  $('#taskCategory').innerHTML = options.map(x=>`<option ${x===selected?'selected':''}>${esc(x)}</option>`).join('');
}
function closeTaskTaxonomyCreators(){
  $('#taskCategoryCreator').hidden=true;$('#taskSubcategoryCreator').hidden=true;$('#newTaskCategoryName').value='';$('#newTaskSubcategoryName').value='';
}
function addTaskCategoryFromCapture(){
  const input=$('#newTaskCategoryName'),name=input.value.trim();if(name.length<2){toast('Name the category','Use at least two characters.');input.focus();return;}
  const existing=state.taxonomy.find(item=>item.name.toLowerCase()===name.toLowerCase());
  if(existing){populateAreaSelect($('#taskArea'),existing.name);setTaskCategories(existing.name,existing.categories[0]||'General');toast('Category already exists',`${existing.name} is selected.`);closeTaskTaxonomyCreators();return;}
  const palette=['#ff7962','#75a6ff','#9cbe52','#9a7bc1','#f2b84b'],category={name,color:palette[state.taxonomy.length%palette.length],categories:['General']};state.taxonomy.push(category);populateAreaSelect($('#taskArea'),name);setTaskCategories(name,'General');save();render();closeTaskTaxonomyCreators();toast('Category added',`${name} is ready. Add a more specific subcategory whenever you need one.`);
}
function addTaskSubcategoryFromCapture(){
  const input=$('#newTaskSubcategoryName'),name=input.value.trim(),area=state.taxonomy.find(item=>item.name===$('#taskArea').value);if(!area)return;
  if(name.length<2){toast('Name the subcategory','Use at least two characters.');input.focus();return;}
  const existing=area.categories.find(item=>item.toLowerCase()===name.toLowerCase());
  if(existing){setTaskCategories(area.name,existing);toast('Subcategory already exists',`${existing} is selected.`);closeTaskTaxonomyCreators();return;}
  area.categories.push(name);setTaskCategories(area.name,name);save();render();closeTaskTaxonomyCreators();toast('Subcategory added',`${name} was added under ${area.name}.`);
}
function updateTaskPlanFields() {
  const plan=$('#taskPlan').value;
  $$('[data-task-plan-show="scheduled"]').forEach(el=>el.hidden=plan==='inbox');
  $$('[data-task-plan-show="timed"]').forEach(el=>el.hidden=!['fixed','window'].includes(plan));
  $$('[data-task-plan-show="window"]').forEach(el=>el.hidden=plan!=='window');
  $('#taskStartLabel').textContent=plan==='window'?'Earliest time':'Start time';
  const hints={inbox:'Keep it safely in your Inbox until you decide.',today:'Choose the day now and place an hour later.',fixed:'Reserve an exact start time on the hourly planner.',window:'Set a range now; the app will keep the final time decision visible.'};
  $('#taskPlanHint').textContent=hints[plan]||hints.inbox;
  $$('[data-task-plan-choice]').forEach(button=>{const active=button.dataset.taskPlanChoice===plan;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}
function taskPresetSnapshot(){return{area:$('#taskArea').value,category:$('#taskCategory').value,duration:Number($('#taskDuration').value),energy:$('#taskEnergy').value,plan:$('#taskPlan').value,start:$('#taskStart').value||'10:00',windowEnd:$('#taskEnd').value||'18:00',repeat:$('#taskRepeat').value,next:$('#taskNext').value.trim(),timer:$('#taskTimer').checked,publish:$('#taskPublish').checked,calendar:$('#taskCalendar').checked,paperMarks:{circle:$('#taskCircle').checked,tick:$('#taskReady').checked,box:$('#taskBox').checked,star:$('#taskStar').checked,week:$('#taskWeek').checked}};}
function renderTaskPresetControl(selected=''){const select=$('#taskPresetSelect');if(!select)return;const previous=selected||select.value;select.innerHTML=`<option value="">${state.taskPresets.length?'Choose a preset…':'No presets saved yet'}</option>${state.taskPresets.map(preset=>`<option value="${esc(preset.id)}">${esc(preset.name)}</option>`).join('')}`;if(state.taskPresets.some(preset=>String(preset.id)===String(previous)))select.value=String(previous);$('#taskPresetApply').disabled=!select.value;$('#taskPresetDelete').disabled=!select.value;}
function applyTaskPreset(id){const preset=state.taskPresets.find(item=>String(item.id)===String(id));if(!preset)return;populateAreaSelect($('#taskArea'),preset.area);setTaskCategories(preset.area,preset.category);$('#taskDuration').value=String(preset.duration);$('#taskEnergy').value=preset.energy;$('#taskPlan').value=preset.plan;$('#taskStart').value=preset.start;$('#taskEnd').value=preset.windowEnd;$('#taskRepeat').value=preset.repeat;$('#taskNext').value=preset.next||'';$('#taskTimer').checked=preset.timer!==false;$('#taskPublish').checked=Boolean(preset.publish);$('#taskCalendar').checked=Boolean(preset.calendar);$('#taskCircle').checked=Boolean(preset.paperMarks?.circle);$('#taskReady').checked=Boolean(preset.paperMarks?.tick);$('#taskBox').checked=Boolean(preset.paperMarks?.box);$('#taskStar').checked=Boolean(preset.paperMarks?.star);$('#taskWeek').checked=Boolean(preset.paperMarks?.week);updateTaskPlanFields();toast('Preset applied',`${preset.name} filled the reusable parts. Add a title and adjust anything that changed.`);$('#taskTitle').focus();}
function saveTaskPreset(){const input=$('#taskPresetName'),name=input.value.trim();if(name.length<2){toast('Name this preset','Use a short name such as “DSA practice” or “Weekly review”.');input.focus();return;}const existing=state.taskPresets.find(item=>item.name.toLowerCase()===name.toLowerCase()),values=taskPresetSnapshot();if(existing)Object.assign(existing,values,{updatedAt:new Date().toISOString()});else state.taskPresets.push({id:`preset-${uid()}`,name,...values,createdAt:new Date().toISOString()});save();input.value='';renderTaskPresetControl(existing?.id||state.taskPresets.at(-1)?.id);toast(existing?'Preset updated':'Preset saved',`${name} is ready whenever you capture a similar task.`);}
function deleteTaskPreset(){const select=$('#taskPresetSelect'),preset=state.taskPresets.find(item=>String(item.id)===String(select.value));if(!preset)return;state.taskPresets=state.taskPresets.filter(item=>item!==preset);save();renderTaskPresetControl();toast('Preset removed',`${preset.name} was removed. Existing tasks were not changed.`);}
function openTaskEditor(task = null) {
  ui.editTaskId = task?.id || null;
  const form = $('#taskForm'); form.reset();resetCaptureSource();closeTaskTaxonomyCreators();
  renderTaskPresetControl();$('#taskPresetName').value='';
  $('#taskModalEyebrow').textContent=task?'EDIT TASK':'NEW TASK';
  $('#taskModalTitle').textContent = task ? 'Update the plan.' : 'Capture what matters.';
  $('#taskModalSubtitle').textContent=task?'Change any detail. Every view will update together.':'Start with the task. Add structure only where it helps.';
  $('#taskSubmit').textContent = task ? 'Save changes →' : 'Add task →';
  $('#taskMoreOptions').open=Boolean(task);
  $('#taskDelete').hidden = !task;
  $('#taskTitle').value = task?.title || '';
  const area=task?.area||state.taxonomy[0]?.name||'Unsorted';populateAreaSelect($('#taskArea'),area);setTaskCategories(area,task?.category||state.taxonomy.find(item=>item.name===area)?.categories[0]||'General');
  $('#taskDuration').value = String(task?.duration || 60); $('#taskEnergy').value = task?.energy || 'medium';
  $('#taskPlan').value = task?.plan || 'inbox'; $('#taskDate').min = task?.date && task.date < iso() ? task.date : iso(); $('#taskDate').value = task?.date || iso();
  $('#taskRepeat').value = task?.repeat || 'none'; $('#taskStart').value = task?.start || task?.windowStart || '10:00';
  $('#taskEnd').value = task?.windowEnd || '18:00'; $('#decideBy').value = task?.decideBy || iso(); $('#taskNext').value = task?.next || '';
  $('#taskTimer').checked = task ? Boolean(task.timer) : true; $('#taskPublish').checked = Boolean(task?.publish); $('#taskCalendar').checked = Boolean(task?.calendar);
  $('#taskCircle').checked = hasMark(task || {},'circle'); $('#taskReady').checked = hasMark(task || {},'tick'); $('#taskBox').checked = hasMark(task || {},'box'); $('#taskStar').checked = hasMark(task || {},'star'); $('#taskWeek').checked = hasMark(task || {},'week');
  updateTaskPlanFields();
  if(task?.sourceCapture){captureSourceRuntime={...captureSourceRuntime,...task.sourceCapture,libraryId:task.sourceLibraryId||null,suggestions:[]};$('#taskSourcePanel').open=true;$('#taskSourceStatus').textContent=`Source: ${task.sourceCapture.title||task.sourceCapture.url||'captured item'}. You can keep it in the Library or analyze another source.`;renderCaptureSource();}
  const knowledge=task?knowledgeSuggestions(task,2):[],knowledgePanel=$('#taskKnowledge');knowledgePanel.hidden=!knowledge.length;$('#taskKnowledgeItems').innerHTML=knowledge.map(match=>`<article><div><small>${esc(match.reason)}</small><b>${esc(match.item.title)}</b></div><button type="button" data-knowledge-attach="${match.item.id}:${task.id}">${match.item.taskId===task.id?'Attached':'Attach'}</button><button type="button" data-knowledge-open="${match.item.id}">Open</button></article>`).join('');
  openModal('taskModal'); setTimeout(()=>$('#taskTitle').focus(),80);
}
function openBoardEditor(board=null){ui.editBoardId=board?.id||null;$('#boardForm').reset();$('#boardTitle').textContent=board?'Rename and style this board.':'Create a board.';$('#boardSubmit').textContent=board?'Save board →':'Create board →';$('#boardName').value=board?.name||'';$('#boardTheme').value=board?.theme||'cork';openModal('boardModal');setTimeout(()=>$('#boardName').focus(),80);}
function openBoardNoteEditor(note=null){
  ui.boardNoteId=note?.id||null;$('#boardNoteForm').reset();$('#boardNoteTitle').textContent=note?'Edit what stays visible.':'Keep it in sight.';$('#boardNoteDelete').hidden=!note;
  $('#boardNoteType').value=note?.type||'thought';$('#boardNoteText').value=note?.text||'';$('#boardNoteColor').value=note?.color||'yellow';$('#boardNoteSource').value=note?.source||'';$('#boardNoteGlance').checked=note?Boolean(note.showGlance):true;$('#boardNotePopup').checked=Boolean(note?.popup);
  const when=note?.notifyAt?new Date(note.notifyAt):null;$('#boardNoteDate').value=when?iso(when):'';$('#boardNoteTime').value=when?`${String(when.getHours()).padStart(2,'0')}:${String(when.getMinutes()).padStart(2,'0')}`:'09:00';openModal('boardNoteModal');setTimeout(()=>$('#boardNoteText').focus(),80);
}
function openLibraryEditor(item=null){
  ui.libraryId=item?.id||null;$('#libraryForm').reset();$('#libraryModalTitle').textContent=item?'Edit this useful thing.':'Capture something useful.';$('#libraryDelete').hidden=!item;
  $('#libraryTitle').value=item?.title||'';$('#libraryType').value=item?.type||'tool';$('#libraryUrl').value=item?.url||'';$('#libraryWhy').value=item?.why||'';$('#libraryContext').value=item?.context||'';$('#libraryAction').value=item?.action||'try';$('#libraryMinutes').value=String(item?.minutes||30);$('#libraryTags').value=(item?.tags||[]).join(', ');$('#libraryStatus').value=item?.status||'inbox';$('#libraryNote').value=item?.note||'';openModal('libraryModal');setTimeout(()=>$('#libraryTitle').focus(),80);
}
function openSharedLibraryCapture(){const params=new URLSearchParams(location.search);if(!params.has('share-target'))return;const title=params.get('title')||'',text=params.get('text')||'',shared=params.get('url')||text.match(/https?:\/\/\S+/)?.[0]||'';ui.view='library';render();openLibraryEditor();$('#libraryTitle').value=title||text.replace(shared,'').trim().slice(0,180)||'Shared item';$('#libraryUrl').value=safeUrl(shared);$('#libraryNote').value=text.replace(shared,'').trim();history.replaceState({},'',location.pathname+'#library');toast('Shared into your Library','Add why it matters so you can find and use it later.');}
function showGlancePopup(note){
  const popup=$('#glancePopup');if(!popup||!note)return false;$('#glancePopupType').textContent=`${note.type.toUpperCase()} · FROM YOUR BOARD`;$('#glancePopupText').textContent=note.text;popup.classList.add('show');popup.setAttribute('aria-hidden','false');setTimeout(()=>{popup.classList.remove('show');popup.setAttribute('aria-hidden','true');},12000);return true;
}

const OCR_SCRIPT = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
let scanRuntime = { file:null, previewUrl:null, candidates:[], regions:[], running:false, worker:null, libraryPromise:null, confidence:null, pass:null, rotation:0, pageDetected:false };
let captureSourceRuntime={kind:null,file:null,url:'',title:'',description:'',text:'',siteName:'',suggestions:[],libraryId:null,running:false};

function setScanStatus(title, detail = '', mode = 'idle') {
  const status=$('#scanStatus'); if(!status)return; status.dataset.state=mode;
  status.innerHTML=`<b>${esc(title)}</b><span>${esc(detail)}</span>`;
}
function updateScanSelection() {
  const selected=scanRuntime.candidates.filter(item=>item.included&&item.text.trim()).length;
  const count=$('#scanSelectionCount'),button=$('#scanImport');
  if(count)count.textContent=selected?`${selected} item${selected===1?'':'s'} selected for Paper.`:'No items selected yet.';
  if(button)button.disabled=!selected||scanRuntime.running;
}
function renderScanCandidates() {
  const root=$('#scanCandidates'); if(!root)return;
  if(!scanRuntime.candidates.length){root.innerHTML='<div class="scan-empty"><b>1</b><span>Choose a photo or screenshot.</span><b>2</b><span>Correct the detected lines.</span><b>3</b><span>Add them to your Paper page.</span></div>';$('#scanReviewTitle').textContent='Your editable review will appear here.';renderScanRegions();updateScanSelection();return;}
  $('#scanReviewTitle').textContent=`Review ${scanRuntime.candidates.length} detected line${scanRuntime.candidates.length===1?'':'s'}.`;
  root.innerHTML=scanRuntime.candidates.map(item=>`<div class="scan-candidate ${item.included?'':'excluded'}" data-scan-candidate="${item.id}">
    <label class="scan-include" title="Include on Paper"><input type="checkbox" data-scan-include="${item.id}" ${item.included?'checked':''}><span>✓</span></label>
    <input class="scan-line-text" data-scan-text="${item.id}" value="${esc(item.text)}" aria-label="Detected text">
    <select data-scan-kind="${item.id}" aria-label="Item type"><option value="task" ${item.kind==='task'?'selected':''}>Task</option><option value="heading" ${item.kind==='heading'?'selected':''}>Heading</option><option value="note" ${item.kind==='note'?'selected':''}>Note</option></select>
    <label class="scan-important" title="Mark important"><input type="checkbox" data-scan-important="${item.id}" ${item.important?'checked':''}><span>◯</span></label>
    ${item.completed?'<small class="scan-done-badge">DONE</small>':''}
  </div>`).join('');
  renderScanRegions();updateScanSelection();
}
function renderScanRegions(){
  const root=$('#scanRegionOverlay'),image=$('#scanPreview'),frame=$('#scanPreviewFrame');if(!root||!image||!frame)return;
  const regions=scanRuntime.candidates.filter(item=>item.bbox);root.hidden=!regions.length;
  if(!regions.length){root.innerHTML='';return;}
  const naturalWidth=image.naturalWidth||frame.clientWidth,naturalHeight=image.naturalHeight||frame.clientHeight;
  const scale=Math.min(frame.clientWidth/naturalWidth,frame.clientHeight/naturalHeight);
  const width=naturalWidth*scale,height=naturalHeight*scale;
  root.style.left=`${(frame.clientWidth-width)/2}px`;root.style.top=`${(frame.clientHeight-height)/2}px`;root.style.width=`${width}px`;root.style.height=`${height}px`;
  root.innerHTML=regions.map(item=>`<button type="button" class="scan-region ${item.included?'included':'excluded'}" data-scan-region="${item.id}" style="left:${item.bbox.left}%;top:${item.bbox.top}%;width:${item.bbox.width}%;height:${item.bbox.height}%" title="${item.included?'Included':'Excluded'}: ${esc(item.text)}"></button>`).join('');
}
function parseScanText(raw) {
  const seen=new Set();
  return String(raw||'').replace(/\r/g,'').split('\n').map(line=>line.replace(/\s+/g,' ').trim()).filter(Boolean).map(line=>{
    const completed=/^(?:\[\s*[xXvV✓✔]\s*\]?|☑|✓|✔)\s*/.test(line);
    const important=/^(?:!{1,2}|★|\*)\s*/.test(line);
    let text=line.replace(/^(?:\[\s*[xXvV✓✔1Il| ]?\s*\]?|☐|☑|✓|✔|[-•·▪◦–—]|!{1,2}|★|\*)\s*/,'').replace(/^\d{1,2}[.)]\s+/,'').trim();
    if(text.length<2)return null;
    const key=text.toLowerCase();if(seen.has(key))return null;seen.add(key);
    const heading=/:$/.test(text)||(text.length<=45&&/[A-Z]/.test(text)&&text===text.toUpperCase());
    return {id:uid(),text:text.replace(/:$/,'').trim(),kind:heading?'heading':text.length>115?'note':'task',included:true,completed,important};
  }).filter(Boolean).slice(0,80);
}
function loadOcrLibrary() {
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  if(scanRuntime.libraryPromise)return scanRuntime.libraryPromise;
  scanRuntime.libraryPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=OCR_SCRIPT;script.async=true;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
    script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('OCR engine did not start'));
    script.onerror=()=>reject(new Error('OCR engine could not be downloaded'));
    document.head.appendChild(script);
  });
  return scanRuntime.libraryPromise;
}
async function decodeScanImage(file) {
  if('createImageBitmap' in window){
    try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{return await createImageBitmap(file);}
  }
  const url=URL.createObjectURL(file),image=new Image();
  try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('This image could not be opened. Try JPG, PNG or WebP.'));image.src=url;});return image;}finally{URL.revokeObjectURL(url);}
}
function scanCanvas(width,height){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas;}
function rotateScanSource(source,turns=0){const sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height,sideways=turns%2===1,canvas=scanCanvas(sideways?sh:sw,sideways?sw:sh),context=canvas.getContext('2d');context.translate(canvas.width/2,canvas.height/2);context.rotate(turns*Math.PI/2);context.drawImage(source,-sw/2,-sh/2);return canvas;}
function detectPageBounds(canvas){
  const max=520,scale=Math.min(1,max/Math.max(canvas.width,canvas.height)),w=Math.max(40,Math.round(canvas.width*scale)),h=Math.max(40,Math.round(canvas.height*scale)),probe=scanCanvas(w,h),ctx=probe.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,w,h);const data=ctx.getImageData(0,0,w,h).data,lum=(x,y)=>{const i=(y*w+x)*4;return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2];};let edge=[];for(let x=0;x<w;x+=4){edge.push(lum(x,1),lum(x,h-2));}for(let y=0;y<h;y+=4){edge.push(lum(1,y),lum(w-2,y));}edge.sort((a,b)=>a-b);const background=edge[Math.floor(edge.length/2)]||240,brightPage=background<165,threshold=brightPage?Math.min(235,background+35):Math.max(25,background-35);let xs=[],ys=[];for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){const value=lum(x,y),page=brightPage?value>threshold:value<threshold;if(page){xs.push(x);ys.push(y);}}if(xs.length<w*h*.035)return {x:0,y:0,w:canvas.width,h:canvas.height,detected:false};xs.sort((a,b)=>a-b);ys.sort((a,b)=>a-b);const q=(array,p)=>array[Math.floor((array.length-1)*p)],x0=q(xs,.015),x1=q(xs,.985),y0=q(ys,.015),y1=q(ys,.985),bw=x1-x0,bh=y1-y0,area=bw*bh/(w*h);if(bw<w*.55||bh<h*.55||area<.38)return {x:0,y:0,w:canvas.width,h:canvas.height,detected:false};const pad=Math.max(3,Math.round(Math.min(w,h)*.018)),left=Math.max(0,x0-pad),top=Math.max(0,y0-pad),right=Math.min(w,x1+pad),bottom=Math.min(h,y1+pad);return{x:Math.round(left/scale),y:Math.round(top/scale),w:Math.round((right-left)/scale),h:Math.round((bottom-top)/scale),detected:left>w*.012||top>h*.012||right<w*.988||bottom<h*.988};
}
async function prepareScanVariants(file,mode='auto',rotation=scanRuntime.rotation||0) {
  setScanStatus('Improving the page…','Straightening orientation, enlarging text and correcting uneven light.','working');
  const source=await decodeScanImage(file),rotated=rotateScanSource(source,rotation),bounds=detectPageBounds(rotated),sourceWidth=bounds.w,sourceHeight=bounds.h;
  if(!sourceWidth||!sourceHeight)throw new Error('This image has no readable dimensions.');
  const longest=Math.max(sourceWidth,sourceHeight),scale=Math.max(.35,Math.min(3,longest<1800?1800/longest:2600/longest));
  const width=Math.max(1,Math.round(sourceWidth*scale)),height=Math.max(1,Math.round(sourceHeight*scale));
  const gray=scanCanvas(width,height),context=gray.getContext('2d',{willReadFrequently:true});context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(rotated,bounds.x,bounds.y,bounds.w,bounds.h,0,0,width,height);if(source.close)source.close();scanRuntime.pageDetected=bounds.detected;
  const pixels=context.getImageData(0,0,width,height),data=pixels.data,histogram=new Uint32Array(256);let total=0;
  for(let i=0;i<data.length;i+=4){if(data[i+3]<24)continue;const value=Math.round(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]);histogram[value]++;total++;}
  const percentile=ratio=>{let seen=0,target=total*ratio;for(let i=0;i<256;i++){seen+=histogram[i];if(seen>=target)return i;}return ratio<.5?0:255;};
  const low=percentile(.01),high=Math.max(low+35,percentile(.995)),contrast=mode==='handwriting'?1.2:1.08;
  const grayValues=new Uint8ClampedArray(width*height);
  for(let i=0,p=0;i<data.length;i+=4,p++){
    const value=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];let adjusted=(value-low)*255/(high-low);adjusted=(adjusted-148)*contrast+148;adjusted=Math.max(0,Math.min(255,adjusted));grayValues[p]=adjusted;data[i]=data[i+1]=data[i+2]=adjusted;data[i+3]=255;
  }
  context.putImageData(pixels,0,0);
  if(mode==='printed')return [{canvas:gray,label:'clean text',psm:6,pageDetected:bounds.detected}];
  const binary=scanCanvas(width,height),binaryContext=binary.getContext('2d'),binaryPixels=binaryContext.createImageData(width,height),output=binaryPixels.data;
  const integral=new Float64Array((width+1)*(height+1));
  for(let y=1;y<=height;y++){let row=0;for(let x=1;x<=width;x++){row+=grayValues[(y-1)*width+x-1];integral[y*(width+1)+x]=integral[(y-1)*(width+1)+x]+row;}}
  const radius=Math.max(12,Math.round(Math.min(width,height)/85)),bias=mode==='handwriting'?14:11;
  for(let y=0,p=0;y<height;y++){const y0=Math.max(0,y-radius),y1=Math.min(height-1,y+radius);for(let x=0;x<width;x++,p++){const x0=Math.max(0,x-radius),x1=Math.min(width-1,x+radius),count=(x1-x0+1)*(y1-y0+1),sum=integral[(y1+1)*(width+1)+(x1+1)]-integral[y0*(width+1)+(x1+1)]-integral[(y1+1)*(width+1)+x0]+integral[y0*(width+1)+x0],mean=sum/count,value=grayValues[p],ink=value<Math.min(185,mean-bias),index=p*4,tone=ink?0:255;output[index]=output[index+1]=output[index+2]=tone;output[index+3]=255;}}
  binaryContext.putImageData(binaryPixels,0,0);
  return mode==='handwriting'?[{canvas:binary,label:'handwriting',psm:11,pageDetected:bounds.detected},{canvas:gray,label:'soft handwriting',psm:11,pageDetected:bounds.detected}]:[{canvas:gray,label:'balanced',psm:6,pageDetected:bounds.detected},{canvas:binary,label:'high contrast',psm:11,pageDetected:bounds.detected}];
}
function scanResultLines(result){const output=[];for(const block of result?.data?.blocks||[])for(const paragraph of block.paragraphs||[])for(const line of paragraph.lines||[]){const box=line.bbox||{},text=String(line.text||'').replace(/\s+/g,' ').trim();if(text.length>1&&Number.isFinite(box.x0))output.push({text,confidence:Number(line.confidence||0),box});}return output;}
function scanCandidatesFromResults(results,width,height){
  const ranked=[...results].sort((a,b)=>b.score-a.score),primary=ranked[0],lines=scanResultLines(primary);
  const box=line=>({left:line.box.x0/width*100,top:line.box.y0/height*100,width:Math.max(.8,(line.box.x1-line.box.x0)/width*100),height:Math.max(1.2,(line.box.y1-line.box.y0)/height*100)});
  const combined=lines.length?lines.map(line=>({raw:line.text,confidence:line.confidence,bbox:box(line)})):String(primary?.data?.text||'').split(/\r?\n/).map(raw=>({raw,confidence:Number(primary?.data?.confidence||0)}));
  const seen=new Set(combined.map(item=>item.raw.toLowerCase().replace(/\W/g,'')));
  for(const secondary of ranked.slice(1))for(const line of scanResultLines(secondary)){const key=line.text.toLowerCase().replace(/\W/g,'');if(key.length>2&&!seen.has(key)&&line.confidence>=45){seen.add(key);combined.push({raw:line.text,confidence:line.confidence,bbox:box(line)});}}
  return combined;
}
function parseScanLines(lines){const candidates=[];for(const source of lines){const parsed=parseScanText(source.raw||source.text);for(const item of parsed)candidates.push({...item,confidence:Math.round(source.confidence||0),bbox:source.bbox});}const unique=new Map();for(const item of candidates){const key=item.text.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g,'');const existing=unique.get(key);if(!existing||item.confidence>existing.confidence)unique.set(key,item);}return [...unique.values()].slice(0,80);}
function ocrResultScore(result) {
  const text=String(result?.data?.text||'').trim(),confidence=Number(result?.data?.confidence||0);if(!text)return -1000;
  const useful=(text.match(/[A-Za-z0-9\u0900-\u097f]/g)||[]).length,weird=(text.match(/[^\sA-Za-z0-9\u0900-\u097f.,:;!?()'"\-\/&+%#@]/g)||[]).length,lines=text.split(/\n/).filter(line=>line.trim().length>1).length;
  return confidence+Math.min(12,useful/28)+Math.min(8,lines)-Math.min(24,weird*1.8)-(/(.)\1{4,}/.test(text)?12:0);
}
async function recognizeScan() {
  if(!scanRuntime.file||scanRuntime.running)return;
  scanRuntime.running=true;scanRuntime.candidates=[];scanRuntime.confidence=null;renderScanCandidates();
  $('#scanRetry').hidden=true;$('#scanProgress').hidden=false;$('#scanProgressBar').style.width='2%';
  setScanStatus('Preparing recognition…','The first scan can take a little longer.','working');updateScanSelection();
  try {
    const Tesseract=await loadOcrLibrary(),mode=$('#scanMode')?.value||'auto',language=$('#scanLanguage')?.value||'eng',variants=await prepareScanVariants(scanRuntime.file,mode,scanRuntime.rotation),results=[];
    const preview=$('#scanPreview');preview.src=variants[0].canvas.toDataURL('image/jpeg',.9);preview.style.transform='none';const badge=$('#scanPageBadge');badge.hidden=false;badge.textContent=`${scanRuntime.pageDetected?'Page found · auto-cropped':'Full image'} · ${variants.length} reading pass${variants.length===1?'':'es'}`;
    scanRuntime.worker=await Tesseract.createWorker(language,1,{logger:message=>{
      const progress=Math.max(0,Math.min(1,Number(message.progress||0)));
      const pass=Math.max(0,scanRuntime.pass||0),total=Math.max(1,variants.length),overall=(pass+progress)/total;
      $('#scanProgressBar').style.width=`${Math.max(3,Math.round(overall*100))}%`;
      const label=message.status?message.status.replace(/_/g,' '):'Reading the page';
      setScanStatus(label.charAt(0).toUpperCase()+label.slice(1),`${Math.round(overall*100)}% complete · pass ${Math.min(total,pass+1)} of ${total}`,'working');
    }});
    for(let index=0;index<variants.length;index++){
      scanRuntime.pass=index;const variant=variants[index];await scanRuntime.worker.setParameters({tessedit_pageseg_mode:String(variant.psm),preserve_interword_spaces:'1',user_defined_dpi:'300'});const result=await scanRuntime.worker.recognize(variant.canvas,{}, {blocks:true,text:true});results.push({...result,label:variant.label,score:ocrResultScore(result)});await new Promise(resolve=>setTimeout(resolve,0));
    }
    const result=results.sort((a,b)=>b.score-a.score)[0];scanRuntime.confidence=Math.round(result?.data?.confidence||0);scanRuntime.candidates=parseScanLines(scanCandidatesFromResults(results,variants[0].canvas.width,variants[0].canvas.height));scanRuntime.regions=scanRuntime.candidates.filter(item=>item.bbox);
    $('#scanConfidence').textContent=scanRuntime.candidates.length?`${scanRuntime.confidence}% · ${result.label}`:'';
    if(scanRuntime.candidates.length)setScanStatus('Enhanced page read complete.',`${scanRuntime.candidates.length} editable items are ready. Check uncertain words before importing.`,'done');
    else setScanStatus('No clear lines were found.','Try a straighter photo with stronger light, or add a line manually.','error');
  } catch(error) {
    setScanStatus('The page could not be read.',error?.message||'Try another image or a clearer photo.','error');
  } finally {
    if(scanRuntime.worker){try{await scanRuntime.worker.terminate();}catch{}scanRuntime.worker=null;}
    scanRuntime.running=false;scanRuntime.pass=null;$('#scanProgress').hidden=true;$('#scanRetry').hidden=false;renderScanCandidates();
  }
}
function resetScan() {
  if(scanRuntime.previewUrl)URL.revokeObjectURL(scanRuntime.previewUrl);
  scanRuntime.file=null;scanRuntime.previewUrl=null;scanRuntime.candidates=[];scanRuntime.regions=[];scanRuntime.running=false;scanRuntime.confidence=null;scanRuntime.pass=null;scanRuntime.rotation=0;scanRuntime.pageDetected=false;
  const image=$('#scanPreview');image.hidden=true;image.removeAttribute('src');image.style.transform='none';$('#scanPlaceholder').hidden=false;$('#scanProgress').hidden=true;$('#scanRetry').hidden=true;$('#scanConfidence').textContent='';$('#scanRegionOverlay').hidden=true;$('#scanRegionOverlay').innerHTML='';$('#scanPageBadge').hidden=true;
  setScanStatus('Ready when you are.','Nothing leaves this browser until you add the detected items.');renderScanCandidates();
}
function openScan() { resetScan();openModal('scanModal'); }
function acceptScanFile(file) {
  if(!file)return;
  if(!file.type.startsWith('image/')){setScanStatus('Choose an image file.','PNG, JPG and WebP files are supported.','error');return;}
  if(file.size>20*1024*1024){setScanStatus('That image is too large.','Choose an image under 20 MB.','error');return;}
  if(scanRuntime.previewUrl)URL.revokeObjectURL(scanRuntime.previewUrl);
  scanRuntime.file=file;scanRuntime.previewUrl=URL.createObjectURL(file);
  const image=$('#scanPreview');image.src=scanRuntime.previewUrl;image.hidden=false;$('#scanPlaceholder').hidden=true;
  setScanStatus('Image ready.','Reading it now…','working');recognizeScan();
}
function addManualScanLine() {
  scanRuntime.candidates.push({id:uid(),text:'Edit this line',kind:'task',included:true,completed:false,important:false});renderScanCandidates();
  const inputs=$$('#scanCandidates .scan-line-text');inputs.at(-1)?.focus();inputs.at(-1)?.select();
}
function importScanToPaper() {
  const selected=scanRuntime.candidates.filter(item=>item.included&&item.text.trim());if(!selected.length)return;
  const area=$('#scanArea').value,category=$('#scanCategory').value.trim()||'Scanned page',areaIndex=Math.max(0,state.taxonomy.findIndex(item=>item.name===area));
  let taskCount=0,noteCount=0;
  selected.forEach((item,index)=>{
    if(item.kind==='task'){
      const id=uid()+index;state.tasks.push({id,title:item.text.trim(),area,category,duration:30,energy:'medium',date:null,start:null,plan:'inbox',progress:item.completed?100:0,next:'Clarify the first action from this page',timer:false,publish:false,calendar:false,repeat:'none',postponed:0,createdAt:new Date().toISOString(),source:'page-scan',paperMarks:{circle:item.important,tick:false,box:false,star:false,week:false}});state.paper.sequence.push(id);taskCount++;
    } else {
      const existing=state.paper.texts.length;state.paper.texts.push({id:uid()+index,x:6.2+(areaIndex%3)*31.3,y:Math.min(91,77+(existing%3)*5.4),text:item.text.trim(),type:item.kind==='heading'?'heading':'text',source:'page-scan'});noteCount++;
    }
  });
  state.paper.imports.unshift({id:uid(),fileName:scanRuntime.file?.name||'Camera scan',importedAt:new Date().toISOString(),confidence:scanRuntime.confidence,count:selected.length});state.paper.imports=state.paper.imports.slice(0,20);
  save();reward(Math.min(25,5+selected.length*2),'A paper page became an actionable plan');closeModal('scanModal');ui.view='paper';render();toast('Page added to Paper',`${taskCount} task${taskCount===1?'':'s'}${noteCount?` and ${noteCount} editable heading${noteCount===1?'':'s'}`:''} now sync everywhere.`);resetScan();
}

function resetCaptureSource(){captureSourceRuntime={kind:null,file:null,url:'',title:'',description:'',text:'',siteName:'',suggestions:[],libraryId:null,running:false};const panel=$('#taskSourcePanel');if(panel)panel.open=false;$('#taskSourceUrl').value='';$('#taskSourceImage').value='';$('#taskSourceSuggestions').innerHTML='';$('#taskSourceSaveKnowledge').hidden=true;$('#taskSourceStatus').textContent='Choose a photo or enter a link. The source stays separate until you approve a suggestion.';}
function sourceDestination(text=''){const value=text.toLowerCase(),rules=[{words:/algorithm|dsa|leetcode|graph|array|coding/,area:'Career',category:'DSA'},{words:/college|exam|assignment|lecture|test|semester/,area:'Career',category:'College'},{words:/meeting|call|interview|agenda/,area:'Career',category:'Meetings'},{words:/portfolio|project|website|deploy|resume|job/,area:'Career',category:'Projects'},{words:/health|workout|gym|doctor|walk|exercise/,area:'Personal',category:'Health'},{words:/home|buy|clean|repair|bill|grocery/,area:'Personal',category:'Home'},{words:/book|read|learn|course|study|tutorial/,area:'Growth',category:'Learning'}],rule=rules.find(item=>item.words.test(value));let area=state.taxonomy.find(item=>item.name===rule?.area)||state.taxonomy[0],category=area?.categories.find(item=>item.toLowerCase()===rule?.category.toLowerCase())||area?.categories[0]||'General';return{area:area?.name||'Unsorted',category};}
function cleanTaskSuggestion(text){return String(text||'').replace(/^(?:todo|task|action|remember|note)\s*[:\-]\s*/i,'').replace(/[.?!]+$/,'').replace(/\s+/g,' ').trim().slice(0,180);}
function buildSourceSuggestions(source){
  const suggestions=[],seen=new Set(),add=(title,reason,next='Open the source and take the first small step',duration=30)=>{title=cleanTaskSuggestion(title);const key=title.toLowerCase();if(title.length<3||seen.has(key))return;seen.add(key);suggestions.push({id:uid(),title,reason,next,duration,...sourceDestination(`${title} ${source.title} ${source.description}`)});};
  if(source.kind==='photo'){for(const item of parseScanText(source.text)){if(item.kind==='heading')continue;add(item.text,item.important?'Marked important on the page':'Detected from the uploaded page',item.text.length>90?'Turn this into one clear next action':'Start with the smallest visible step',item.completed?15:30);if(suggestions.length>=10)break;}}
  else{const name=source.title||source.siteName||'this saved link',hay=`${source.title} ${source.description} ${source.text}`.toLowerCase(),tool=/tool|app|software|platform|generator|website/.test(hay),learning=/article|guide|book|tutorial|course|research|how to/.test(hay);add(`${tool?'Try':'Review'} ${name}`,'Suggested from the link',tool?'Open it and test one real use case':'Open it and decide what is useful',tool?30:20);if(learning)add(`Capture three useful takeaways from ${name}`,'Turns saved information into something reusable','Read one section and write the first takeaway',30);add(`Decide whether ${name} belongs in your workflow`,'Prevents saved links from becoming a forgotten pile','Compare it with what you already use',15);const actionLines=String(source.text||'').split('\n').filter(line=>/^(?:try|read|watch|download|create|build|learn|practice|complete|review|prepare|set up|install)\b/i.test(line.trim()));for(const line of actionLines.slice(0,3))add(line,'Action found on the linked page','Open the source and verify the action',30);}
  return suggestions.slice(0,10);
}
function renderCaptureSource(){const root=$('#taskSourceSuggestions'),saveButton=$('#taskSourceSaveKnowledge');if(!root)return;root.innerHTML=captureSourceRuntime.suggestions.map(item=>`<article><div><small>${esc(item.reason)} · ${item.duration}m · ${esc(item.area)} / ${esc(item.category)}</small><b>${esc(item.title)}</b><span>${esc(item.next)}</span></div><button class="secondary" type="button" data-source-use="${item.id}">Use this task</button></article>`).join('');saveButton.hidden=!captureSourceRuntime.title||Boolean(captureSourceRuntime.libraryId);if(captureSourceRuntime.libraryId){saveButton.hidden=false;saveButton.disabled=true;saveButton.textContent='✓ Saved in Useful Library';}else{saveButton.disabled=false;saveButton.textContent='+ Keep this source in Useful Library';}}
function applySourceSuggestion(id){const item=captureSourceRuntime.suggestions.find(entry=>entry.id===Number(id));if(!item)return;$('#taskTitle').value=item.title;populateAreaSelect($('#taskArea'),item.area);setTaskCategories(item.area,item.category);$('#taskDuration').value=String([15,30,45,60,90,120].includes(item.duration)?item.duration:30);$('#taskNext').value=item.next;$('#taskSourcePanel').open=true;toast('Suggestion placed in the task form','Review or change any detail before adding it.');$('#taskTitle').focus();}
async function analyzeCaptureLink(){const url=$('#taskSourceUrl').value.trim();if(!url)return toast('Paste a complete link first');captureSourceRuntime.running=true;$('#taskSourceAnalyze').disabled=true;$('#taskSourceStatus').textContent='Reading the page and looking for useful actions…';try{const response=await fetch('/api/capture-source',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url})}),result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'The link could not be read.');captureSourceRuntime={...captureSourceRuntime,kind:'link',url:result.source.url,title:result.source.title,description:result.source.description,text:result.source.text,siteName:result.source.siteName,suggestions:[],libraryId:null};captureSourceRuntime.suggestions=buildSourceSuggestions(captureSourceRuntime);$('#taskSourceStatus').textContent=`${captureSourceRuntime.suggestions.length} suggestions from “${captureSourceRuntime.title}”. Choose one or keep the source in your Library.`;renderCaptureSource();}catch(error){$('#taskSourceStatus').textContent=error.message;}finally{captureSourceRuntime.running=false;$('#taskSourceAnalyze').disabled=false;}}
async function analyzeCapturePhoto(file){if(!file)return;if(!file.type.startsWith('image/')||file.size>20*1024*1024){toast('Choose a JPG, PNG or WebP image under 20 MB.');return;}captureSourceRuntime={...captureSourceRuntime,kind:'photo',file,title:file.name.replace(/\.[^.]+$/,''),description:'Text captured from an uploaded image',text:'',suggestions:[],libraryId:null,running:true};$('#taskSourcePanel').open=true;$('#taskSourceStatus').textContent='Improving the page and reading its text…';$('#taskSourceAnalyze').disabled=true;try{const Tesseract=await loadOcrLibrary(),variants=await prepareScanVariants(file,'auto',0),results=[],worker=await Tesseract.createWorker('eng',1,{logger:message=>{if(message.status==='recognizing text')$('#taskSourceStatus').textContent=`Reading photo… ${Math.round(Number(message.progress||0)*100)}%`;}});try{for(const variant of variants){await worker.setParameters({tessedit_pageseg_mode:String(variant.psm),preserve_interword_spaces:'1',user_defined_dpi:'300'});const result=await worker.recognize(variant.canvas,{}, {blocks:true,text:true});results.push({...result,score:ocrResultScore(result)});}}finally{await worker.terminate();}const best=results.sort((a,b)=>b.score-a.score)[0];captureSourceRuntime.text=best?.data?.text||'';captureSourceRuntime.suggestions=buildSourceSuggestions(captureSourceRuntime);if(!captureSourceRuntime.suggestions.length)throw new Error('No actionable lines were detected. Try a clearer, straighter photo.');$('#taskSourceStatus').textContent=`${captureSourceRuntime.suggestions.length} possible task${captureSourceRuntime.suggestions.length===1?'':'s'} found. Nothing is added until you choose one.`;renderCaptureSource();}catch(error){$('#taskSourceStatus').textContent=error.message||'The photo could not be read.';}finally{captureSourceRuntime.running=false;$('#taskSourceAnalyze').disabled=false;}}
function saveCaptureSourceToKnowledge(){if(!captureSourceRuntime.title||captureSourceRuntime.libraryId)return;const destination=sourceDestination(`${captureSourceRuntime.title} ${captureSourceRuntime.description}`),id=uid();state.library.unshift({id,title:captureSourceRuntime.title,type:captureSourceRuntime.kind==='link'?'website':'reference',url:captureSourceRuntime.url||'',why:'Captured while turning this source into an action',context:`${destination.area}, ${destination.category}`,action:captureSourceRuntime.kind==='link'?'try':'reference',minutes:30,tags:['captured',captureSourceRuntime.kind],status:'ready',note:String(captureSourceRuntime.description||captureSourceRuntime.text).slice(0,800),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});captureSourceRuntime.libraryId=id;save();renderCaptureSource();toast('Saved to Useful Library','Tasks with similar words can now surface this source when you need it.');}

let paperRuntime = { tool: 'select', stroke: null, shape: null, drag: null };
function drawPaperCanvas(preview = null) {
  const canvas=$('#paperCanvas'); if(!canvas) return; const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height); ctx.lineCap='round'; ctx.lineJoin='round';
  const drawStroke = stroke => { if(!stroke.points?.length)return;ctx.beginPath();ctx.strokeStyle=stroke.color||'#252a27';ctx.lineWidth=stroke.width||2.2;ctx.moveTo(stroke.points[0].x,stroke.points[0].y);stroke.points.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.stroke(); };
  state.paper.strokes.forEach(drawStroke); if(paperRuntime.stroke) drawStroke(paperRuntime.stroke);
  const drawShape = shape => { ctx.beginPath();ctx.strokeStyle=shape.color||'#ff7962';ctx.lineWidth=shape.width||2.6;if(shape.type==='circle'){const cx=(shape.x1+shape.x2)/2,cy=(shape.y1+shape.y2)/2,rx=Math.abs(shape.x2-shape.x1)/2,ry=Math.abs(shape.y2-shape.y1)/2;ctx.ellipse(cx,cy,Math.max(3,rx),Math.max(3,ry),-.035,0,Math.PI*2);}else if(shape.type==='box'){ctx.rect(shape.x1,shape.y1,shape.x2-shape.x1,shape.y2-shape.y1);}else if(shape.type==='tick'){ctx.moveTo(shape.x1-11,shape.y1);ctx.lineTo(shape.x1-2,shape.y1+10);ctx.lineTo(shape.x1+16,shape.y1-13);}ctx.stroke(); };
  state.paper.shapes.forEach(drawShape); if(preview) drawShape(preview);
}
function paperPoint(event, board) { const r=board.getBoundingClientRect();return{x:(event.clientX-r.left)*1180/r.width,y:(event.clientY-r.top)*board.offsetHeight/r.height}; }
function paperSafePosition(board,drag,x,y) {
  const snap=value=>Math.round(value/12)*12,w=drag.w||300,h=drag.h||78;
  let candidate={x:Math.max(12,Math.min(1180-w-12,snap(x))),y:Math.max(112,snap(y))};
  if(drag.mode==='float')return candidate;
  const boardRect=board.getBoundingClientRect(),scale=1180/boardRect.width;
  const occupied=$$('.paper-object,.paper-area-heading,.paper-category-heading',board).filter(el=>el!==drag.el).map(el=>{const r=el.getBoundingClientRect();return{x:(r.left-boardRect.left)*scale,y:(r.top-boardRect.top)*scale,w:r.width*scale,h:r.height*scale};});
  for(let attempt=0;attempt<160&&paperIsOverlap('candidate',{...candidate,w,h},occupied.map((rect,index)=>({key:String(index),...rect})));attempt++){
    candidate.y+=96;if(candidate.y+h>board.offsetHeight-20){candidate.y=112;candidate.x+=324;if(candidate.x+w>1168){candidate.x=12;candidate.y=board.offsetHeight+24;break;}}
  }
  return candidate;
}
function initPaperBoard() {
  const board=$('#paperBoard'),canvas=$('#paperCanvas'),wrap=$('#paperBoardWrap');if(!board||!canvas)return;paperRuntime.tool='select';applyCanvasView('paper');drawPaperCanvas();
  const chooseTool=tool=>{paperRuntime.tool=tool;board.dataset.tool=tool;$$('[data-paper-tool]').forEach(b=>b.classList.toggle('active',b.dataset.paperTool===tool));canvas.style.pointerEvents=tool==='select'?'none':'auto';};
  $$('[data-paper-tool]').forEach(button=>button.addEventListener('click',()=>chooseTool(button.dataset.paperTool)));
  board.addEventListener('pointerdown',event=>{
    const taskEl=event.target.closest('[data-paper-task]'),textEl=event.target.closest('[data-paper-text]'),object=taskEl||(event.target.closest('[data-paper-drag-handle]')?textEl:null);
    if(canvasView.paper.locked)return;
    if(paperRuntime.tool==='select'&&object&&!object.classList.contains('is-locked')&&(!event.target.closest('button')||event.target.closest('[data-paper-drag-handle]'))){const p=paperPoint(event,board),kind=object.dataset.paperKind,id=Number(taskEl?.dataset.paperTask||textEl?.dataset.paperText),task=kind==='task'?state.tasks.find(t=>t.id===id):null,note=kind==='text'?state.paper.texts.find(t=>t.id===id):null,visible=state.tasks.filter(matchesTaskFilter),plan=paperPlan(visible),pos=kind==='task'?plan.positions.get(id):paperTextPosition(note,plan),mode=(kind==='task'?state.paper.layout[id]?.mode:note?.mode)||'placed';paperRuntime.drag={el:object,kind,id,mode,w:object.offsetWidth*(1180/board.getBoundingClientRect().width),h:object.offsetHeight*(1180/board.getBoundingClientRect().width),dx:p.x-pos.x,dy:p.y-pos.y};object.setPointerCapture?.(event.pointerId);object.classList.add('is-dragging');event.preventDefault();return;}
    if(paperRuntime.tool==='text'||paperRuntime.tool==='heading'){const p=paperPoint(event,board);state.paper.texts.push({id:uid(),x:p.x,y:p.y,unit:'px',text:paperRuntime.tool==='heading'?'New heading':'Write here…',type:paperRuntime.tool,mode:'placed',z:5,width:paperRuntime.tool==='heading'?300:240,fontSize:paperRuntime.tool==='heading'?24:11,rotation:0});save();render();return;}
    const p=paperPoint(event,board);
    if(paperRuntime.tool==='pen'){paperRuntime.stroke={id:uid(),color:'#252a27',width:2.2,points:[p]};canvas.setPointerCapture?.(event.pointerId);}
    if(paperRuntime.tool==='circle'||paperRuntime.tool==='box'){paperRuntime.shape={id:uid(),type:paperRuntime.tool,color:paperRuntime.tool==='circle'?'#ff7962':'#252a27',x1:p.x,y1:p.y,x2:p.x,y2:p.y};canvas.setPointerCapture?.(event.pointerId);}
    if(paperRuntime.tool==='tick'){state.paper.shapes.push({id:uid(),type:'tick',color:'#4d7420',x1:p.x,y1:p.y,x2:p.x,y2:p.y});save();drawPaperCanvas();}
    if(paperRuntime.tool==='eraser'){const near=stroke=>stroke.points?.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<22);let i=state.paper.strokes.findLastIndex(near);if(i>=0)state.paper.strokes.splice(i,1);else if(state.paper.shapes.length)state.paper.shapes.pop();save();drawPaperCanvas();}
  });
  board.addEventListener('pointermove',event=>{if(paperRuntime.drag)canvasAutoScroll(wrap,event);const p=paperPoint(event,board);if(paperRuntime.stroke){paperRuntime.stroke.points.push(p);drawPaperCanvas();}if(paperRuntime.shape){paperRuntime.shape.x2=p.x;paperRuntime.shape.y2=p.y;drawPaperCanvas(paperRuntime.shape);}if(paperRuntime.drag){const x=Math.max(8,Math.min(1172-paperRuntime.drag.w,p.x-paperRuntime.drag.dx)),y=Math.max(90,p.y-paperRuntime.drag.dy);paperRuntime.drag.el.style.left=`${x}px`;paperRuntime.drag.el.style.top=`${y}px`;paperRuntime.drag.x=x;paperRuntime.drag.y=y;}});
  const end=()=>{if(paperRuntime.stroke){state.paper.strokes.push(paperRuntime.stroke);paperRuntime.stroke=null;save();drawPaperCanvas();}if(paperRuntime.shape){state.paper.shapes.push(paperRuntime.shape);paperRuntime.shape=null;save();drawPaperCanvas();}if(paperRuntime.drag){const drag=paperRuntime.drag,pos=paperSafePosition(board,drag,drag.x??parseFloat(drag.el.style.left),drag.y??parseFloat(drag.el.style.top));drag.el.classList.remove('is-dragging');if(drag.kind==='task'){const old=state.paper.layout[drag.id]||{};state.paper.layout[drag.id]={...old,...pos,unit:'px',mode:drag.mode==='float'?'float':'placed',z:Number(old.z)||5};}else{const note=state.paper.texts.find(item=>item.id===drag.id);if(note)Object.assign(note,pos,{unit:'px'});}paperRuntime.drag=null;save();render();}};
  board.addEventListener('pointerup',end);board.addEventListener('pointercancel',end);
  $('#paperTitle')?.addEventListener('blur',event=>{if(canvasView.paper.locked)return;state.paper.title=event.target.textContent.trim()||'Everything on my mind';save();});
  $$('[data-paper-text]').forEach(el=>$('.paper-text-content',el)?.addEventListener('blur',event=>{if(canvasView.paper.locked)return;const note=state.paper.texts.find(n=>n.id===Number(el.dataset.paperText));if(note){note.text=event.target.textContent.trim();save();}}));
  $('#paperQuickForm')?.addEventListener('submit',event=>{event.preventDefault();const input=$('#paperQuickInput'),title=input.value.trim();if(!title)return;const id=uid(),area=state.taxonomy.find(item=>item.name==='Personal')||state.taxonomy[0],category=area.categories.includes('Paper capture')?'Paper capture':area.categories[0];state.tasks.push({id,title,area:area.name,category,duration:30,energy:'medium',date:null,start:null,plan:'inbox',progress:0,next:'Clarify this paper capture',timer:false,publish:false,calendar:false,postponed:0,paperMarks:{circle:false,tick:false,box:false,star:false,week:false}});state.paper.sequence.push(id);save();reward(5,'A scribble became a real task');toast('Task added from paper','It is also visible in Inbox and All Tasks.');render();});
  chooseTool('select');
}

document.addEventListener('click', event => {
  const sourceUse=event.target.closest('[data-source-use]');if(sourceUse){applySourceSuggestion(sourceUse.dataset.sourceUse);return;}
  const scanRegion=event.target.closest('[data-scan-region]');if(scanRegion){const item=scanRuntime.candidates.find(entry=>entry.id===Number(scanRegion.dataset.scanRegion));if(item){item.included=!item.included;renderScanCandidates();}return;}
  const daySection = event.target.closest('[data-today-section]');
  if (daySection) {
    if (document.body.classList.contains('focus-mode')) setFocusMode(false, { announce:false });
    const section = document.getElementById(daySection.dataset.todaySection);
    section?.focus({ preventScroll:true });
    section?.scrollIntoView({ block:'start' });
    return;
  }
  if (event.target.closest('[data-plan-today]')) { ui.planningDate=iso(); setView('planner'); return; }
  if (event.target.closest('[data-open-task-list]')) { ui.taskFilter='open'; ui.allQuery=''; setView('all'); return; }
  if(event.target.closest('[data-week-review]')){ui.taskFilter='week';setView('all');return;}
  if(event.target.closest('[data-review-week]')){ui.taskFilter='review';ui.allQuery='';setView('all');return;}
  const todayPick=event.target.closest('[data-today-pick]');if(todayPick){const task=state.tasks.find(item=>item.id===Number(todayPick.dataset.todayPick));if(task){task.date=iso();task.plan='today';task.start=null;task.paperMarks||={circle:false,tick:false,box:false,star:false,week:false};task.paperMarks.star=true;task.updatedAt=new Date().toISOString();save();render();toast('Chosen for today','It is now visible in Today and ready to place on the hour planner.');}return;}
  const view = event.target.closest('[data-view]'); if (view) { event.preventDefault(); setView(view.dataset.view); return; }
  const canvasLock=event.target.closest('[data-canvas-lock]');if(canvasLock){setCanvasLock(canvasLock.dataset.canvasLock);return;}
  const canvasZoom=event.target.closest('[data-canvas-zoom]');if(canvasZoom){const [kind,action]=canvasZoom.dataset.canvasZoom.split(':');setCanvasZoom(kind,action);return;}
  if(event.target.closest('[data-board-new]')){openBoardEditor();return;}
  const boardEdit=event.target.closest('[data-board-edit]');if(boardEdit){openBoardEditor(state.boards.find(board=>board.id===boardEdit.dataset.boardEdit));return;}
  if(event.target.closest('[data-board-note-new]')){openBoardNoteEditor();return;}
  const boardSelect=event.target.closest('[data-board-select]');if(boardSelect){ui.boardId=boardSelect.dataset.boardSelect;ui.boardMenuId=null;render();return;}
  const boardNoteMenu=event.target.closest('[data-board-note-menu]');if(boardNoteMenu){const id=Number(boardNoteMenu.dataset.boardNoteMenu);ui.boardMenuId=ui.boardMenuId===id?null:id;render();return;}
  const boardNoteEdit=event.target.closest('[data-board-note-edit]');if(boardNoteEdit){openBoardNoteEditor(state.boardNotes.find(note=>note.id===Number(boardNoteEdit.dataset.boardNoteEdit)));return;}
  const boardNoteFont=event.target.closest('[data-board-note-font]');if(boardNoteFont){if(!requireCanvasEditing('board'))return;const [id,direction]=boardNoteFont.dataset.boardNoteFont.split(':'),note=state.boardNotes.find(item=>item.id===Number(id));if(note){note.fontSize=Math.max(11,Math.min(24,(Number(note.fontSize)||14)+(direction==='up'?1:-1)));save();render();}return;}
  const boardNoteNudge=event.target.closest('[data-board-note-nudge]');if(boardNoteNudge){if(!requireCanvasEditing('board'))return;const [id,dx,dy]=boardNoteNudge.dataset.boardNoteNudge.split(':').map(Number),note=state.boardNotes.find(item=>item.id===id);if(note&&!note.locked){note.x=Math.max(12,Math.min(1168-note.w,note.x+dx));note.y=Math.max(35,note.y+dy);save();render();}return;}
  const boardNoteFloat=event.target.closest('[data-board-note-float]');if(boardNoteFloat){if(!requireCanvasEditing('board'))return;const note=state.boardNotes.find(item=>item.id===Number(boardNoteFloat.dataset.boardNoteFloat));if(note){note.float=!note.float;save();render();toast(note.float?'Note can float':'Note uses safe placement',note.float?'It may deliberately overlap other notes.':'Accidental overlap will be avoided when you move it.');}return;}
  const boardNoteSize=event.target.closest('[data-board-note-size]');if(boardNoteSize){if(!requireCanvasEditing('board'))return;const note=state.boardNotes.find(item=>item.id===Number(boardNoteSize.dataset.boardNoteSize));if(note){if(note.w<205){note.w=210;note.h=175;}else if(note.w<260){note.w=280;note.h=230;}else{note.w=180;note.h=150;}save();render();}return;}
  const boardNoteRotate=event.target.closest('[data-board-note-rotate]');if(boardNoteRotate){if(!requireCanvasEditing('board'))return;const note=state.boardNotes.find(item=>item.id===Number(boardNoteRotate.dataset.boardNoteRotate));if(note){note.rotation=(Number(note.rotation)||0)>=4?-4:(Number(note.rotation)||0)+2;save();render();}return;}
  const boardNoteLock=event.target.closest('[data-board-note-lock]');if(boardNoteLock){if(!requireCanvasEditing('board'))return;const note=state.boardNotes.find(item=>item.id===Number(boardNoteLock.dataset.boardNoteLock));if(note){note.locked=!note.locked;save();render();toast(note.locked?'Note position locked':'Note unlocked');}return;}
  const boardNoteFront=event.target.closest('[data-board-note-front]');if(boardNoteFront){if(!requireCanvasEditing('board'))return;const note=state.boardNotes.find(item=>item.id===Number(boardNoteFront.dataset.boardNoteFront));if(note){note.z=Math.max(1,...state.boardNotes.map(item=>Number(item.z)||0))+1;save();render();}return;}
  const boardNoteGlance=event.target.closest('[data-board-note-glance]');if(boardNoteGlance){const note=state.boardNotes.find(item=>item.id===Number(boardNoteGlance.dataset.boardNoteGlance));if(note){note.showGlance=!note.showGlance;save();render();toast(note.showGlance?'Visible around the app':'Removed from Glance',note.showGlance?'This note can meet you outside the board.':'The note still remains on its board.');}return;}
  if(event.target.closest('[data-board-arrange]')){if(!requireCanvasEditing('board'))return;const notes=state.boardNotes.filter(note=>note.boardId===activeBoard().id&&!note.archived);notes.forEach((note,index)=>{if(note.float||note.locked)return;note.x=45+(index%4)*275;note.y=70+Math.floor(index/4)*220;note.rotation=(index%3-1)*1.2;});save();render();toast('Board arranged','Guided notes have breathing room. Floating and individually locked notes stayed in place.');return;}
  const snooze=event.target.closest('[data-glance-snooze]');if(snooze){const note=state.boardNotes.find(item=>item.id===Number(snooze.dataset.glanceSnooze));if(note){note.snoozedUntil=new Date(Date.now()+4*60*60*1000).toISOString();save();render();toast('Note snoozed','It will return to Glance in four hours.');}return;}
  const hideGlance=event.target.closest('[data-glance-hide]');if(hideGlance){const note=state.boardNotes.find(item=>item.id===Number(hideGlance.dataset.glanceHide));if(note){note.showGlance=false;save();render();}return;}
  if(event.target.closest('[data-glance-popup-close]')){$('#glancePopup').classList.remove('show');$('#glancePopup').setAttribute('aria-hidden','true');return;}
  if(event.target.closest('[data-library-new]')){openLibraryEditor();return;}
  const knowledgeOpen=event.target.closest('[data-knowledge-open]');if(knowledgeOpen){const item=state.library.find(entry=>entry.id===Number(knowledgeOpen.dataset.knowledgeOpen));if(item){const link=safeUrl(item.url);if(link){item.lastOpenedAt=new Date().toISOString();if(item.status==='ready')item.status='using';save();window.open(link,'_blank','noopener');}else openLibraryEditor(item);}return;}
  const knowledgeAttach=event.target.closest('[data-knowledge-attach]');if(knowledgeAttach){const [itemId,taskId]=knowledgeAttach.dataset.knowledgeAttach.split(':').map(Number),item=state.library.find(entry=>entry.id===itemId),task=state.tasks.find(entry=>entry.id===taskId);if(item&&task){item.taskId=task.id;item.status='using';task.sourceLibraryIds=[...new Set([...(task.sourceLibraryIds||[]),item.id])];knowledgeAttach.textContent='Attached';save();render();toast('Knowledge attached',`${item.title} now belongs with ${task.title}.`);}return;}
  const libraryEdit=event.target.closest('[data-library-edit]');if(libraryEdit){openLibraryEditor(state.library.find(item=>item.id===Number(libraryEdit.dataset.libraryEdit)));return;}
  const libraryFilter=event.target.closest('[data-library-filter]');if(libraryFilter){ui.libraryFilter=libraryFilter.dataset.libraryFilter;render();return;}
  const libraryStatus=event.target.closest('[data-library-status]');if(libraryStatus){const item=state.library.find(entry=>entry.id===Number(libraryStatus.dataset.libraryStatus));if(item){item.status=item.status==='done'?'ready':'done';item.usedAt=item.status==='done'?new Date().toISOString():null;save();render();toast(item.status==='done'?'Marked as tried':'Returned to Ready',item.status==='done'?'You converted a saved thing into experience.':'It can be activated again.');}return;}
  const libraryUse=event.target.closest('[data-library-use]');if(libraryUse){const item=state.library.find(entry=>entry.id===Number(libraryUse.dataset.libraryUse));if(item){item.status='using';item.lastOpenedAt=new Date().toISOString();save();render();const link=safeUrl(item.url);if(link)window.open(link,'_blank','noopener');toast('Moved into use','Finish it, attach it to work, or return it to Ready.');}return;}
  const libraryTask=event.target.closest('[data-library-task]');if(libraryTask){const item=state.library.find(entry=>entry.id===Number(libraryTask.dataset.libraryTask));if(item){const linked=state.tasks.find(task=>task.id===item.taskId);if(linked){toast('Already attached to a task',linked.title);return;}const area=state.taxonomy.find(entry=>entry.name==='Growth')||state.taxonomy[0],id=uid();state.tasks.unshift({id,title:`${item.action==='read'?'Read':item.action==='watch'?'Watch':'Try'}: ${item.title}`,area:area.name,category:area.categories[0]||'Learning',duration:item.minutes,energy:'medium',date:null,start:null,plan:'inbox',progress:0,next:safeUrl(item.url)?`Open ${safeUrl(item.url)}`:(item.note||item.why||'Decide the first step'),timer:true,publish:false,calendar:false,repeat:'none',postponed:0,paperMarks:{circle:false,tick:true,box:false,star:false,week:false},sourceLibraryId:item.id});item.status='using';item.taskId=id;save();render();toast('Turned into a task','The source stays attached in your library.');}return;}
  const taskFilter = event.target.closest('[data-task-filter]'); if (taskFilter) { ui.taskFilter = taskFilter.dataset.taskFilter; render(); return; }
  if(event.target.closest('[data-open-scan]')){openScan();return;}
  if(event.target.closest('[data-scan-add-line]')){addManualScanLine();return;}
  const opener = event.target.closest('[data-open]'); if (opener) { opener.dataset.open==='taskModal'?openTaskEditor():openModal(opener.dataset.open); return; }
  const closer = event.target.closest('[data-close]'); if (closer) { closeModal(closer.dataset.close); return; }
  const planChoice=event.target.closest('[data-task-plan-choice]');if(planChoice){$('#taskPlan').value=planChoice.dataset.taskPlanChoice;updateTaskPlanFields();return;}
  const completeTask=event.target.closest('[data-complete-task]');if(completeTask){const task=state.tasks.find(item=>String(item.id)===String(completeTask.dataset.completeTask));if(task)task.progress>=100?requestTaskRestoration(task):requestTaskCompletion(task);return;}
  const syncChoice=event.target.closest('[data-sync-choose]');
  if(syncChoice && sync.conflict){if(reconcileWorkspace(sync.conflict,syncChoice.dataset.syncChoose))void pushCloudState();return;}
  if(event.target.closest('[data-reminder-complete]')){
    const task=state.tasks.find(item=>item.id===activeReminder?.taskId);
    hideTaskReminderPopup({handled:true});if(task)requestTaskCompletion(task);return;
  }
  if(event.target.closest('[data-reminder-snooze]')){if(activeReminder?.taskId)snoozeTaskReminder(activeReminder.taskId);return;}
  if(event.target.closest('[data-reminder-start]')){
    const task=state.tasks.find(item=>item.id===activeReminder?.taskId);
    hideTaskReminderPopup({handled:true});if(task)startTimer(task);return;
  }
  if(event.target.closest('[data-reminder-board]')){
    if(activeReminder?.note?.boardId)ui.boardId=activeReminder.note.boardId;
    hideTaskReminderPopup({handled:true});setView('board');return;
  }
  if(event.target.closest('[data-reminder-close]')){hideTaskReminderPopup({handled:true});return;}
  const editTask=event.target.closest('[data-edit-task]');if(editTask){const task=state.tasks.find(item=>String(item.id)===String(editTask.dataset.editTask));if(task)openTaskEditor(task);return;}
  const plannerTask=event.target.closest('[data-planner-task]');if(plannerTask&&!event.target.closest('[data-schedule]')){ui.plannerSelected=Number(plannerTask.dataset.plannerTask);render();toast('Task selected','Choose an hour on the timeline, or drag it there.');return;}
  const plannerHour=event.target.closest('[data-planner-time]');if(plannerHour&&ui.plannerSelected){const task=state.tasks.find(item=>item.id===ui.plannerSelected);if(task){task.date=ui.planningDate;task.start=plannerHour.dataset.plannerTime;task.plan='fixed';save();ui.plannerSelected=null;render();toast('Task placed on the day',`${task.title} is now at ${clock(mins(task.start))}.`);}return;}
  const startNow = event.target.closest('[data-start-now]'); if (startNow) { const task=state.tasks.find(t=>t.id===Number(startNow.dataset.startNow)); if(task) startTimer(task); return; }
  const placeTask = event.target.closest('[data-place-task]'); if (placeTask) { const task=state.tasks.find(t=>t.id===Number(placeTask.dataset.placeTask)); if(task) ui.planningDate=task.date||iso(); setView('planner'); return; }
  const searchTask = event.target.closest('[data-search-task]'); if(searchTask){const task=state.tasks.find(t=>t.id===Number(searchTask.dataset.searchTask));ui.allQuery=task?.title||'';closeModal('searchModal');setView('all');return;}
  const searchBoard=event.target.closest('[data-search-board]');if(searchBoard){const note=state.boardNotes.find(item=>item.id===Number(searchBoard.dataset.searchBoard));if(note)ui.boardId=note.boardId;closeModal('searchModal');setView('board');return;}
  const searchLibrary=event.target.closest('[data-search-library]');if(searchLibrary){const item=state.library.find(entry=>entry.id===Number(searchLibrary.dataset.searchLibrary));ui.libraryQuery=item?.title||'';ui.libraryFilter='all';closeModal('searchModal');setView('library');return;}
  const taskMark=event.target.closest('[data-task-mark]');if(taskMark){const task=state.tasks.find(t=>t.id===Number(taskMark.dataset.taskMarkId));if(task){task.paperMarks||={circle:false,tick:false,box:false,star:false,week:false};const mark=taskMark.dataset.taskMark;task.paperMarks[mark]=!task.paperMarks[mark];save();render();toast(task.paperMarks[mark]?`${taskMark.title} marked`:`${taskMark.title} removed`,'The mark changed on both Paper and Tasks.');}return;}
  const progressLock=event.target.closest('[data-progress-lock]');if(progressLock){const task=state.tasks.find(item=>item.id===Number(progressLock.dataset.progressLock));if(task){task.progressLocked=task.progressLocked===false;save();render();toast(task.progressLocked?'Progress locked':'Progress unlocked',task.progressLocked?'The slider cannot move accidentally.':'Make one adjustment; it will lock again automatically.');}return;}
  const restoreTask=event.target.closest('[data-restore-task]');if(restoreTask){const task=state.tasks.find(item=>item.id===Number(restoreTask.dataset.restoreTask));if(task)requestTaskRestoration(task);return;}
  const paperObjectMenu=event.target.closest('[data-paper-object-menu]');if(paperObjectMenu){const key=paperObjectMenu.dataset.paperObjectMenu;ui.paperMenuId=ui.paperMenuId===key?null:key;render();return;}
  const paperNudge=event.target.closest('[data-paper-nudge]');if(paperNudge){if(!requireCanvasEditing('paper'))return;const [kind,idText,dxText,dyText]=paperNudge.dataset.paperNudge.split(':'),id=Number(idText),dx=Number(dxText),dy=Number(dyText),visible=state.tasks.filter(matchesTaskFilter),plan=paperPlan(visible);if(kind==='task'){const current=state.paper.layout[id]||plan.positions.get(id);if(current&&!current.locked)state.paper.layout[id]={...current,x:Math.max(12,Math.min(868,Number(current.x)+dx)),y:Math.max(96,Number(current.y)+dy),unit:'px',mode:current.mode||'placed',z:Number(current.z)||5};}else{const note=state.paper.texts.find(item=>item.id===id);if(note&&!note.locked){const current=paperTextPosition(note,plan);Object.assign(note,{x:Math.max(12,Math.min(1168-(note.width||240),Number(current.x)+dx)),y:Math.max(96,Number(current.y)+dy),unit:'px'});}}save();render();return;}
  const paperFont=event.target.closest('[data-paper-font]');if(paperFont){if(!requireCanvasEditing('paper'))return;const [kind,idText,direction]=paperFont.dataset.paperFont.split(':'),id=Number(idText),change=direction==='up'?1:-1;if(kind==='task'){const visible=state.tasks.filter(matchesTaskFilter),current=state.paper.layout[id]||paperPlan(visible).positions.get(id)||{x:72,y:142,mode:'placed',z:5};state.paper.layout[id]={...current,unit:'px',fontSize:Math.max(8,Math.min(18,(Number(current.fontSize)||10)+change))};}else{const note=state.paper.texts.find(item=>item.id===id);if(note)note.fontSize=Math.max(note.type==='heading'?16:9,Math.min(note.type==='heading'?42:24,(Number(note.fontSize)||(note.type==='heading'?24:11))+change));}save();render();return;}
  const paperObjectLock=event.target.closest('[data-paper-object-lock]');if(paperObjectLock){if(!requireCanvasEditing('paper'))return;const [kind,idText]=paperObjectLock.dataset.paperObjectLock.split(':'),id=Number(idText);if(kind==='task'){const visible=state.tasks.filter(matchesTaskFilter),current=state.paper.layout[id]||paperPlan(visible).positions.get(id)||{x:72,y:142,mode:'placed',z:5};state.paper.layout[id]={...current,unit:'px',locked:!current.locked};toast(state.paper.layout[id].locked?'Task position locked':'Task position unlocked');}else{const note=state.paper.texts.find(item=>item.id===id);if(note){note.locked=!note.locked;toast(note.locked?'Text position locked':'Text position unlocked');}}save();render();return;}
  const paperEdit=event.target.closest('[data-paper-edit]');if(paperEdit){const task=state.tasks.find(t=>t.id===Number(paperEdit.dataset.paperEdit));if(task)openTaskEditor(task);return;}
  const paperComplete=event.target.closest('[data-paper-complete]');if(paperComplete){const task=state.tasks.find(t=>t.id===Number(paperComplete.dataset.paperComplete));if(task)task.progress>=100?requestTaskRestoration(task):requestTaskCompletion(task);return;}
  const paperMode=event.target.closest('[data-paper-mode]');if(paperMode){if(!requireCanvasEditing('paper'))return;const [kind,idText]=paperMode.dataset.paperMode.split(':'),id=Number(idText);if(kind==='task'){const task=state.tasks.find(item=>item.id===id),visible=state.tasks.filter(matchesTaskFilter),current=state.paper.layout[id]||paperPlan(visible).positions.get(id)||{x:72,y:142};state.paper.layout[id]={...current,unit:'px',mode:current.mode==='float'?'placed':'float',z:Number(current.z)||5};}else{const note=state.paper.texts.find(item=>item.id===id);if(note)note.mode=note.mode==='float'?'placed':'float';}save();render();toast(kind==='task'?(state.paper.layout[id].mode==='float'?'Task can float':'Task returned to guided placement'):'Text placement updated','Guided items avoid collisions. Floating items may overlap deliberately.');return;}
  const paperLayer=event.target.closest('[data-paper-layer]');if(paperLayer){if(!requireCanvasEditing('paper'))return;const note=state.paper.texts.find(item=>item.id===Number(paperLayer.dataset.paperLayer));if(note){const layers=[...Object.values(state.paper.layout),...state.paper.texts];note.z=Math.max(5,...layers.map(item=>Number(item.z)||0))+1;save();render();}return;}
  const paperRotate=event.target.closest('[data-paper-rotate]');if(paperRotate){if(!requireCanvasEditing('paper'))return;const note=state.paper.texts.find(item=>item.id===Number(paperRotate.dataset.paperRotate));if(note){note.rotation=(Number(note.rotation)||0)>=4?-3:(Number(note.rotation)||0)+2;save();render();}return;}
  const paperDeleteText=event.target.closest('[data-paper-delete-text]');if(paperDeleteText){if(!requireCanvasEditing('paper'))return;state.paper.texts=state.paper.texts.filter(item=>item.id!==Number(paperDeleteText.dataset.paperDeleteText));save();render();toast('Paper note removed','Tasks and other paper objects stayed in place.');return;}
  if(event.target.closest('[data-paper-arrange]')){if(!requireCanvasEditing('paper'))return;Object.keys(state.paper.layout).forEach(id=>{if(state.paper.layout[id]?.mode!=='float'&&!state.paper.layout[id]?.locked)delete state.paper.layout[id];});const guidedBottom=Math.max(980,...paperPlan(state.tasks.filter(matchesTaskFilter)).headings.map(item=>item.y+50));state.paper.texts.forEach((note,index)=>{if(note.mode==='float'||note.locked)return;note.unit='px';note.x=72+(index%3)*369;note.y=guidedBottom+35+Math.floor(index/3)*120;});save();render();toast('Paper arranged safely','Guided items were packed without overlap. Floating and individually locked items stayed in place.');return;}
  if(event.target.closest('[data-paper-order]')){if(!requireCanvasEditing('paper'))return;const open=state.tasks.filter(t=>t.progress<100);state.paper.sequence=open.sort((a,b)=>{const pa=state.paper.layout[a.id]||paperPosition(a,open.indexOf(a),open),pb=state.paper.layout[b.id]||paperPosition(b,open.indexOf(b),open);return Math.abs(pa.y-pb.y)>4?pa.y-pb.y:pa.x-pb.x;}).map(t=>t.id);save();render();reward(10,'Your visual sequence now guides task views');toast('Page order saved','Sequence numbers now appear across the website.');return;}
  if(event.target.closest('[data-clear-ink]')){if(!requireCanvasEditing('paper'))return;state.paper.strokes=[];state.paper.shapes=[];save();drawPaperCanvas();toast('Ink cleared','Tasks and written notes stayed on the page.');return;}
  const taskEl = event.target.closest('[data-task]');
  if (taskEl) {
    const task = state.tasks.find(t => t.id === Number(taskEl.dataset.task)); if (!task) return;
    if (event.target.closest('[data-action="complete"]')) task.progress>=100?requestTaskRestoration(task):requestTaskCompletion(task);
    else if (event.target.closest('[data-action="edit"]')) openTaskEditor(task);
    else if (event.target.closest('[data-action="timer"]')) startTimer(task);
    else if (event.target.closest('[data-action="calendar"]')) exportICS(task);
    else if (event.target.closest('[data-action="publish"]')) { task.publish = !task.publish; save(); render(); toast(task.publish ? 'Visible with privacy' : 'Removed from shared view', task.publish ? 'Visitors see only its public label.' : 'This task is private again.'); }
    return;
  }
  const rescue = event.target.closest('[data-rescue-open]'); if (rescue) { ui.rescueId = Number(rescue.dataset.rescueOpen); $('#rescueName').textContent = state.tasks.find(t=>t.id===ui.rescueId)?.title || ''; openModal('rescueModal'); return; }
  const rescueAction = event.target.closest('[data-rescue]'); if (rescueAction) {
    const task = state.tasks.find(t => t.id === ui.rescueId); if (!task) return;
    if (rescueAction.dataset.rescue === 'tiny') { task.duration = 15; task.next = `Open the task and work for 15 minutes`; task.postponed = 0; }
    if (rescueAction.dataset.rescue === 'unclear') { task.next = 'Write the next physical action before doing anything else'; task.postponed = 0; }
    if (rescueAction.dataset.rescue === 'later') { task.date = iso(addDays(2)); task.plan = 'today'; task.postponed = 0; }
    if (rescueAction.dataset.rescue === 'drop') state.tasks = state.tasks.filter(t => t.id !== task.id);
    if(!task.replanRewarded){task.replanRewarded=true;state.profile.accuratePlans++;reward(10, 'A conscious decision protects attention');}
    save(); closeModal('rescueModal'); toast('Task recovered', 'Your plan now reflects reality.'); render(); return;
  }
  const schedule = event.target.closest('[data-schedule]'); if (schedule) { const t = state.tasks.find(x=>x.id===Number(schedule.dataset.schedule)); t.start = schedule.dataset.time; t.plan = 'fixed'; save(); reward(10,'A flexible commitment has a home'); toast('Time chosen', `${t.title} is now at ${clock(mins(t.start))}.`); render(); return; }
  const shift = event.target.closest('[data-date-shift]'); if (shift) { ui.planningDate = iso(addDays(Number(shift.dataset.dateShift), new Date(`${ui.planningDate}T12:00:00`))); render(); return; }
  if (event.target.closest('[data-date-today]')) { ui.planningDate = iso(); render(); return; }
  const filter = event.target.closest('[data-filter]'); if (filter) { ui.space = filter.dataset.filter === 'all' ? null : filter.dataset.filter; ui.category = null; render(); return; }
  const space = event.target.closest('[data-space]'); if (space) { ui.view='inbox'; ui.space=space.dataset.space; ui.category=null; render(); return; }
  const category = event.target.closest('[data-category]'); if (category) { ui.view='inbox'; ui.category=category.dataset.category; ui.space=category.dataset.categoryArea||null; render(); return; }
  const requestFilter = event.target.closest('[data-request-filter]'); if(requestFilter){ui.requestFilter=requestFilter.dataset.requestFilter;render();return;}
  if(event.target.closest('[data-clear-request-history]')){clearRequestHistory();return;}
  const reqAction = event.target.closest('[data-request-action]'); if (reqAction) {
    const card = reqAction.closest('[data-request]'), r = state.requests.find(x=>x.id===Number(card.dataset.request));
    if(!r)return;
    if(reqAction.dataset.requestAction==='delete'){deleteRequest(r.id);return;}
    if(r.status!=='pending')return;
    if(r.source==='booking'){
      void resolveBookingRequest(r.id,reqAction.dataset.requestAction==='accept'?'approve':'decline',reqAction);
      return;
    }
    if (reqAction.dataset.requestAction === 'accept') { r.status='approved';r.resolvedAt=new Date().toISOString(); state.tasks.push({ id:uid(), title:r.purpose, area:'Career', category:'Meetings', duration:r.duration, energy:'medium', date:r.date, start:r.start, plan:'fixed', progress:0, next:r.outcome, timer:false, publish:true, publicTitle:'Scheduled conversation', calendar:true, postponed:0 }); state.tasks.push({ id:uid(), title:`Prepare for: ${r.purpose}`, area:'Career', category:'Meetings', duration:20, energy:'low', date:r.date, start:null, plan:'today', progress:0, next:'Review the request context and expected result', timer:true, publish:false, calendar:false, postponed:0 }); reward(15,'A clear commitment was created'); toast('Request approved','Event and preparation task were added. The request moved to History.'); }
    if (reqAction.dataset.requestAction === 'shorten') { r.duration=30; r.impact='Reduced to 30 minutes; your workout keeps a 30-minute buffer.'; r.safe=true; toast('Shorter option prepared','The request now fits your day better.'); }
    if (reqAction.dataset.requestAction === 'reject') { r.status='declined';r.resolvedAt=new Date().toISOString();state.profile.boundaries++; reward(10,'Protecting priorities is productive'); toast('Request declined','Your planned work remains protected. The request moved to History.'); }
    save(); render(); return;
  }
  const bookingAction=event.target.closest('[data-booking-action]');
  if(bookingAction){void changeBookingLink(bookingAction.dataset.bookingAction);return;}
  if (event.target.closest('[data-copy-link]')) {
    const input=$('#shareLink');input.value=`${location.origin}/book#${bookingLink.token}`;
    if(navigator.clipboard)navigator.clipboard.writeText(input.value).then(()=>toast('Booking link copied'),()=>{input.focus();input.select();});else{input.focus();input.select();}
    return;
  }
  if(event.target.closest('[data-open-booking]')&&bookingLink.token){window.open(`/book#${bookingLink.token}`,'_blank','noopener,noreferrer');return;}
  const removeWindow=event.target.closest('[data-remove-window]'); if(removeWindow){state.availability=state.availability.filter(a=>a.id!==Number(removeWindow.dataset.removeWindow));save();render();toast('Window removed');return;}
});

document.addEventListener('input', event => {
  if (event.target.matches('[data-progress]')) event.target.nextElementSibling.textContent = `${event.target.value}%`;
  if (event.target.id === 'globalSearch') renderSearchResults(event.target.value);
  if (event.target.id === 'allSearch') { ui.allQuery = event.target.value; const caret=event.target.selectionStart; render(); const next=$('#allSearch'); next.focus(); next.setSelectionRange(caret,caret); }
  if(event.target.id==='librarySearch'){ui.libraryQuery=event.target.value;const caret=event.target.selectionStart;render();const next=$('#librarySearch');next?.focus();next?.setSelectionRange(caret,caret);}
  if(event.target.matches('[data-scan-text]')){const item=scanRuntime.candidates.find(x=>x.id===Number(event.target.dataset.scanText));if(item)item.text=event.target.value;updateScanSelection();}
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-progress]')){const task=state.tasks.find(item=>item.id===Number(event.target.closest('[data-task]').dataset.task));if(!task)return;if(task.progressLocked!==false){render();toast('Progress is locked','Unlock it before moving the slider.');return;}task.progressLocked=true;updateProgress(task.id,event.target.value);}
  if(event.target.matches('[data-scan-include]')){const item=scanRuntime.candidates.find(x=>x.id===Number(event.target.dataset.scanInclude));if(item)item.included=event.target.checked;event.target.closest('.scan-candidate')?.classList.toggle('excluded',!event.target.checked);renderScanRegions();updateScanSelection();}
  if(event.target.matches('[data-scan-kind]')){const item=scanRuntime.candidates.find(x=>x.id===Number(event.target.dataset.scanKind));if(item)item.kind=event.target.value;}
  if(event.target.matches('[data-scan-important]')){const item=scanRuntime.candidates.find(x=>x.id===Number(event.target.dataset.scanImportant));if(item)item.important=event.target.checked;}
});

let plannerDragId=null;
document.addEventListener('dragstart',event=>{const source=event.target.closest('[data-planner-task]');if(!source)return;plannerDragId=Number(source.dataset.plannerTask);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(plannerDragId));});
document.addEventListener('dragover',event=>{const target=event.target.closest('[data-planner-time]');if(!target)return;event.preventDefault();event.dataTransfer.dropEffect='move';target.classList.add('drag-over');});
document.addEventListener('dragleave',event=>{event.target.closest('[data-planner-time]')?.classList.remove('drag-over');});
document.addEventListener('drop',event=>{const target=event.target.closest('[data-planner-time]');if(!target)return;event.preventDefault();target.classList.remove('drag-over');const id=plannerDragId||Number(event.dataTransfer.getData('text/plain')),task=state.tasks.find(item=>item.id===id);plannerDragId=null;if(!task)return;task.date=ui.planningDate;task.start=target.dataset.plannerTime;task.plan='fixed';save();render();toast('Task placed on the day',`${task.title} is now at ${clock(mins(task.start))}.`);});
document.addEventListener('dragend',()=>{$$('[data-planner-time].drag-over').forEach(el=>el.classList.remove('drag-over'));plannerDragId=null;});

$('#captureTrigger').addEventListener('click',()=>openTaskEditor()); $('#mobileAdd').addEventListener('click',()=>openTaskEditor());
$('#searchTrigger').addEventListener('click',openSearch); $('#mobileSearch')?.addEventListener('click',openSearch);
$('#navigationTrigger').addEventListener('click',event=>{event.stopPropagation();toggleNavigationMenu();});$('#navigationClose').addEventListener('click',()=>closeNavigationMenu());$('#navigationSearch').addEventListener('click',()=>{closeNavigationMenu();openSearch();});
$('#menuBtn').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#menuBtn').setAttribute('aria-expanded',String(open));});
$('#mobileMore')?.addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#mobileMore').setAttribute('aria-expanded',String(open));$('#menuBtn').setAttribute('aria-expanded',String(open));});
$('#menuBackdrop').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#menuBtn').setAttribute('aria-expanded','false');$('#mobileMore')?.setAttribute('aria-expanded','false');});
$('#toastAction').addEventListener('click',()=>{const action=toastAction;toastAction=null;clearTimeout(toastTimer);$('#toast').classList.remove('show');$('#toastAction').hidden=true;action?.run?.();});
$('#applyUpdate').addEventListener('click',()=>location.reload());
$('#dismissUpdate').addEventListener('click',()=>{$('#updateNudge').hidden=true;});
$('#focusBtn').addEventListener('click',toggleFocusMode);$('#focusSidebar').addEventListener('click',toggleFocusMode);$('#focusExit').addEventListener('click',()=>setFocusMode(false));
$('#focusExit').addEventListener('pointerdown',event=>{event.preventDefault();setFocusMode(false);},{passive:false});
$('#accentChoice').addEventListener('click',event=>{const choice=event.target.closest('[data-accent]');if(choice)applyAccent(choice.dataset.accent,{announce:true});});
$('#settingsBtn').addEventListener('click',openSettings);
$('#toggleTaskReminders').addEventListener('click',toggleReminders);
$$('[data-open-notifications]').forEach(button=>button.addEventListener('click',openNotificationSettings));
$('#lockWorkspace').addEventListener('click',async()=>{
  if(sync.dirty && !sync.saving)await pushCloudState();
  if(sync.dirty || sync.saving){toast('Changes are waiting to sync','Wait for Cloud synced or export a backup before locking.');return;}
  if(pushStatus.enabled){try{await pushRequest('disable');}catch{toast('Device alerts could not be turned off','Try locking again when you are online.');return;}}
  try{await fetch('/api/logout',{method:'POST'});}finally{clearWorkspaceCaches();location.replace('/');}
});
$('#returnOwnerWorkspace').addEventListener('click',returnOwnerWorkspace);
$('#testerInviteForm').addEventListener('submit',async event=>{event.preventDefault();const button=event.submitter,name=$('#testerName').value.trim();if(!name)return;button.disabled=true;try{const result=await accountRequest('create_invite',{displayName:name});showInviteLink(result.token);$('#testerName').value='';toast('Tester invitation ready','The link works once and expires in seven days.');}catch(error){toast('Invitation could not be created',error.message);}finally{button.disabled=false;}});
$('#copyInvite').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#inviteLink').value);toast('Invitation copied','Send it privately to your tester.');}catch{$('#inviteLink').select();toast('Link selected','Copy the selected invitation link.');}});
$('#ownerAccessToggle').addEventListener('change',async event=>{const allowed=event.target.checked;event.target.disabled=true;try{await accountRequest('owner_access',{allowed});sync.account.current.ownerAccess=allowed;toast(allowed?'Owner support access enabled':'Owner support access disabled');}catch(error){event.target.checked=!allowed;toast('Access setting was not changed',error.message);}finally{event.target.disabled=false;}});
$('#testerList').addEventListener('click',async event=>{
  const open=event.target.closest('[data-tester-open]');if(open){switchWorkspace(open.dataset.testerOpen);return;}
  const exportButton=event.target.closest('[data-tester-export]');if(exportButton){try{const result=await accountRequest('export_tester',{accountId:exportButton.dataset.testerExport}),href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=href;link.download=`tester-workspace-${result.account.accessId}-${iso()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);toast('Tester workspace exported','Keep the file private.');}catch(error){toast('Export failed',error.message);}return;}
  const reset=event.target.closest('[data-tester-reset]');if(reset){try{const result=await accountRequest('reset_link',{accountId:reset.dataset.testerReset});showInviteLink(result.token,'One-time passphrase reset · expires in 7 days');toast('Reset link ready');}catch(error){toast('Reset link could not be created',error.message);}return;}
  const status=event.target.closest('[data-tester-status]');if(status){try{await accountRequest(status.dataset.nextStatus,{accountId:status.dataset.testerStatus});await renderAccountPanel();toast(status.dataset.nextStatus==='disable'?'Tester disabled':'Tester enabled');}catch(error){toast('Tester was not changed',error.message);}return;}
  const remove=event.target.closest('[data-tester-delete]');if(remove){if(!confirm('Delete this tester account and its entire workspace? This cannot be undone.'))return;try{await accountRequest('delete',{accountId:remove.dataset.testerDelete});await renderAccountPanel();toast('Tester workspace deleted');}catch(error){toast('Tester was not deleted',error.message);}}
});
$('#pendingInviteList').addEventListener('click',async event=>{const button=event.target.closest('[data-invite-cancel]');if(!button)return;try{await accountRequest('cancel_invite',{inviteId:button.dataset.inviteCancel});await renderAccountPanel();toast('Invitation cancelled');}catch(error){toast('Invitation was not cancelled',error.message);}});
$('#changePasswordForm').addEventListener('submit',async event=>{event.preventDefault();const button=event.submitter;button.disabled=true;try{await accountRequest('change_password',{currentPassword:$('#currentPassword').value,newPassword:$('#newPassword').value});event.currentTarget.reset();toast('Passphrase changed','Other signed-in devices were securely signed out.');await renderAccountPanel();}catch(error){toast('Passphrase was not changed',error.message);}finally{button.disabled=false;}});
$('#generateRecoveryCodes').addEventListener('click',async event=>{event.currentTarget.disabled=true;try{const result=await accountRequest('generate_recovery_codes',{currentPassword:$('#recoveryPassword').value});$('#recoveryCodeText').textContent=result.codes.join('\n');$('#recoveryCodes').hidden=false;$('#recoveryPassword').value='';await renderAccountPanel();$('#recoveryCodes').hidden=false;$('#recoveryCodeText').textContent=result.codes.join('\n');toast('Recovery codes created','Save them now. Each code works once.');}catch(error){toast('Codes were not created',error.message);}finally{event.currentTarget.disabled=false;}});
$('#copyRecoveryCodes').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#recoveryCodeText').textContent);toast('Recovery codes copied');}catch{toast('Select and copy the recovery codes manually.');}});
$('#deviceSessionList').addEventListener('click',async event=>{const button=event.target.closest('[data-session-revoke]');if(!button)return;try{const result=await accountRequest('revoke_session',{sessionId:button.dataset.sessionRevoke});if(result.revokedCurrent){clearWorkspaceCaches();location.replace('/');return;}await renderAccountPanel();toast('Device access revoked');}catch(error){toast('Device was not revoked',error.message);}});
$('#revokeOtherSessions').addEventListener('click',async()=>{try{const result=await accountRequest('revoke_other_sessions');await renderAccountPanel();toast('Other devices signed out',`${result.count} session${result.count===1?'':'s'} revoked.`);}catch(error){toast('Devices were not signed out',error.message);}});
$('#createRestorePoint').addEventListener('click',async event=>{event.currentTarget.disabled=true;try{await accountRequest('create_backup',{label:'Manual restore point'});await renderAccountPanel();toast('Restore point created');}catch(error){toast('Restore point was not created',error.message);}finally{event.currentTarget.disabled=false;}});
$('#backupList').addEventListener('click',async event=>{const button=event.target.closest('[data-backup-restore]');if(!button)return;if(!confirm('Restore this saved version? Your current version will be kept as a restore point.'))return;try{await accountRequest('restore_backup',{backupId:button.dataset.backupRestore});location.reload();}catch(error){toast('Workspace was not restored',error.message);}});
$('#scanCamera').addEventListener('change',event=>{acceptScanFile(event.target.files?.[0]);event.target.value='';});
$('#scanUpload').addEventListener('change',event=>{acceptScanFile(event.target.files?.[0]);event.target.value='';});
$('#scanRetry').addEventListener('click',recognizeScan);$('#scanImport').addEventListener('click',importScanToPaper);
$('#scanRotate').addEventListener('click',()=>{if(!scanRuntime.file||scanRuntime.running)return;scanRuntime.rotation=(scanRuntime.rotation+1)%4;const image=$('#scanPreview');image.src=scanRuntime.previewUrl;image.style.transform=`rotate(${scanRuntime.rotation*90}deg)`;recognizeScan();});
$('#scanPreview').addEventListener('load',renderScanRegions);
window.addEventListener('resize',renderScanRegions);
$('#scanMode').addEventListener('change',event=>{$('#scanQualityTip').textContent=event.target.value==='handwriting'?'Handwriting mode uses strong local contrast and sparse-text reading. Keep the page flat and fill most of the photo.':event.target.value==='printed'?'Printed mode is faster for clean documents and screenshots.':'Auto enhance corrects lighting and tries two reading styles. Choose Handwriting for notes written with a pen.';if(scanRuntime.file)recognizeScan();});
$('#scanLanguage').addEventListener('change',()=>{if(scanRuntime.file)recognizeScan();});
$('#taskSourceAnalyze').addEventListener('click',analyzeCaptureLink);$('#taskSourceImage').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';analyzeCapturePhoto(file);});$('#taskSourceSaveKnowledge').addEventListener('click',saveCaptureSourceToKnowledge);
$('#exportBackup').addEventListener('click',exportBackup);
$('#clearCompletedHistory').addEventListener('click',clearCompletedHistory);
$('#resetMomentum').addEventListener('click',resetMomentum);
$('#resetRhythm').addEventListener('click',resetRhythm);
$('#importBackup').addEventListener('change',event=>{const file=event.target.files?.[0];if(file)importBackupFile(file);event.target.value='';});
$('#installApp').addEventListener('click',installWebsite);
$('#installNudgeAction').addEventListener('click',installWebsite);
$('#installNudgeDismiss').addEventListener('click',()=>hideInstallNudge(true));
$('#testReminder').addEventListener('click',testReminderExperience);
$('#enableDeviceAlerts').addEventListener('click',changeDeviceAlerts);
$('#reminderLead').addEventListener('change',event=>{state.preferences.reminderLead=Number(event.target.value);save();toast('Reminder timing saved',`Alerts will appear ${event.target.value} minutes before scheduled work.`);});
$('#addArea').addEventListener('click',()=>{const palette=['#ff7962','#75a6ff','#9cbe52','#9a7bc1','#f2b84b'];taxonomyDraft.push({name:`Category ${taxonomyDraft.length+1}`,color:palette[taxonomyDraft.length%palette.length],originalName:null,categories:[{name:'General',originalName:null}]});renderTaxonomyEditor();});
$('#saveTaxonomy').addEventListener('click',saveTaxonomy);
$('#taxonomyEditor').addEventListener('input',event=>{if(event.target.matches('[data-tax-area-name]'))taxonomyDraft[Number(event.target.dataset.taxAreaName)].name=event.target.value;if(event.target.matches('[data-tax-area-color]'))taxonomyDraft[Number(event.target.dataset.taxAreaColor)].color=event.target.value;if(event.target.matches('[data-tax-category-name]')){const [areaIndex,categoryIndex]=event.target.dataset.taxCategoryName.split(':').map(Number);taxonomyDraft[areaIndex].categories[categoryIndex].name=event.target.value;}});
$('#taxonomyEditor').addEventListener('click',event=>{
  const add=event.target.closest('[data-tax-add-category]');if(add){taxonomyDraft[Number(add.dataset.taxAddCategory)].categories.push({name:'New subcategory',originalName:null});renderTaxonomyEditor();return;}
  const removeCategory=event.target.closest('[data-tax-remove-category]');if(removeCategory){const [areaIndex,categoryIndex]=removeCategory.dataset.taxRemoveCategory.split(':').map(Number),area=taxonomyDraft[areaIndex],category=area.categories[categoryIndex];if(category.originalName&&state.tasks.some(task=>task.area===area.originalName&&task.category===category.originalName)){toast('Subcategory is still in use','Move its tasks before removing it.');return;}if(area.categories.length===1){toast('Keep at least one subcategory in each category');return;}area.categories.splice(categoryIndex,1);renderTaxonomyEditor();return;}
  const removeArea=event.target.closest('[data-tax-remove-area]');if(removeArea){const areaIndex=Number(removeArea.dataset.taxRemoveArea),area=taxonomyDraft[areaIndex];if(area.originalName&&state.tasks.some(task=>task.area===area.originalName)){toast('Category is still in use','Move its tasks before removing it.');return;}if(taxonomyDraft.length===1){toast('Keep at least one category');return;}taxonomyDraft.splice(areaIndex,1);renderTaxonomyEditor();}
});
$('#taskArea').addEventListener('change',()=>{setTaskCategories($('#taskArea').value);$('#taskSubcategoryCreator').hidden=true;$('#newTaskSubcategoryName').value='';});
$('#taskPresetSelect').addEventListener('change',event=>{const selected=Boolean(event.target.value);$('#taskPresetApply').disabled=!selected;$('#taskPresetDelete').disabled=!selected;});
$('#taskPresetApply').addEventListener('click',()=>applyTaskPreset($('#taskPresetSelect').value));$('#taskPresetSave').addEventListener('click',saveTaskPreset);$('#taskPresetDelete').addEventListener('click',deleteTaskPreset);$('#taskPresetName').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();saveTaskPreset();}});
$('#showTaskCategoryCreator').addEventListener('click',()=>{$('#taskCategoryCreator').hidden=false;$('#taskSubcategoryCreator').hidden=true;$('#newTaskCategoryName').focus();});
$('#showTaskSubcategoryCreator').addEventListener('click',()=>{$('#taskSubcategoryCreator').hidden=false;$('#taskCategoryCreator').hidden=true;$('#newTaskSubcategoryName').focus();});
$('#addTaskCategory').addEventListener('click',addTaskCategoryFromCapture);
$('#addTaskSubcategory').addEventListener('click',addTaskSubcategoryFromCapture);
$$('[data-cancel-taxonomy]').forEach(button=>button.addEventListener('click',closeTaskTaxonomyCreators));
$('#newTaskCategoryName').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();addTaskCategoryFromCapture();}});
$('#newTaskSubcategoryName').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();addTaskSubcategoryFromCapture();}});
$('#taskPlan').addEventListener('change',updateTaskPlanFields);
$('#completionConfirm').addEventListener('click',confirmCompletionReview);
$('#completionCancel').addEventListener('click',cancelCompletionReview);
$('#completionClose').addEventListener('click',cancelCompletionReview);
$('#boardForm').addEventListener('submit',event=>{event.preventDefault();const name=$('#boardName').value.trim(),theme=$('#boardTheme').value;if(!name)return;const existing=state.boards.find(board=>board.id===ui.editBoardId);if(existing){Object.assign(existing,{name,theme,updatedAt:new Date().toISOString()});ui.boardId=existing.id;}else{const board={id:`board-${uid()}`,name,theme,createdAt:new Date().toISOString()};state.boards.push(board);ui.boardId=board.id;}ui.editBoardId=null;save();closeModal('boardModal');render();toast(existing?'Board updated':'Board created',existing?'The new name and surface are visible everywhere.':'A new visual space is ready for your thoughts.');});
$('#boardNoteForm').addEventListener('submit',event=>{event.preventDefault();const date=$('#boardNoteDate').value,time=$('#boardNoteTime').value||'09:00',values={type:$('#boardNoteType').value,text:$('#boardNoteText').value.trim(),color:$('#boardNoteColor').value,source:$('#boardNoteSource').value.trim(),showGlance:$('#boardNoteGlance').checked,popup:$('#boardNotePopup').checked,notifyAt:date?new Date(`${date}T${time}:00`).toISOString():null,updatedAt:new Date().toISOString()};if(!values.text)return;const existing=state.boardNotes.find(note=>note.id===ui.boardNoteId);if(existing)Object.assign(existing,values);else{const peers=state.boardNotes.filter(note=>note.boardId===activeBoard().id&&!note.archived),index=peers.length;state.boardNotes.push({id:uid(),boardId:activeBoard().id,x:45+(index%4)*275,y:70+Math.floor(index/4)*220,w:210,h:175,fontSize:14,rotation:(index%3-1)*1.2,z:Math.max(1,...state.boardNotes.map(note=>Number(note.z)||0))+1,float:false,locked:false,archived:false,createdAt:new Date().toISOString(),...values});}save();ui.boardNoteId=null;closeModal('boardNoteModal');render();toast(existing?'Board note updated':'Pinned to your board',values.showGlance?'It can also appear in Glance around the app.':'It will stay on this board.');});
$('#boardNoteDelete').addEventListener('click',()=>{if(!ui.boardNoteId)return;const index=state.boardNotes.findIndex(note=>note.id===ui.boardNoteId),removed=clone(state.boardNotes[index]);state.boardNotes.splice(index,1);ui.boardNoteId=null;save();closeModal('boardNoteModal');render();toast('Board note removed','It can be restored for the next few seconds.',{label:'Undo',run:()=>{if(!state.boardNotes.some(note=>note.id===removed.id))state.boardNotes.splice(Math.max(0,index),0,removed);save();render();toast('Board note restored');}});});
$('#libraryForm').addEventListener('submit',event=>{event.preventDefault();const values={title:$('#libraryTitle').value.trim(),type:$('#libraryType').value,url:$('#libraryUrl').value.trim(),why:$('#libraryWhy').value.trim(),context:$('#libraryContext').value.trim(),action:$('#libraryAction').value,minutes:Number($('#libraryMinutes').value),tags:$('#libraryTags').value.split(',').map(tag=>tag.trim()).filter(Boolean),status:$('#libraryStatus').value,note:$('#libraryNote').value.trim(),updatedAt:new Date().toISOString()};if(!values.title)return;const existing=state.library.find(item=>item.id===ui.libraryId);if(existing)Object.assign(existing,values);else state.library.unshift({id:uid(),createdAt:new Date().toISOString(),...values});save();ui.libraryId=null;closeModal('libraryModal');ui.view='library';render();toast(existing?'Library item updated':'Saved with a purpose',values.context?`It can be found through “${values.context}”.`:'Add a use case later so it appears at the right moment.');});
$('#libraryDelete').addEventListener('click',()=>{if(!ui.libraryId)return;const index=state.library.findIndex(item=>item.id===ui.libraryId),removed=clone(state.library[index]),taskLinks=state.tasks.filter(task=>task.sourceLibraryId===removed.id||task.sourceLibraryIds?.includes(removed.id)).map(task=>({id:task.id,sourceLibraryId:task.sourceLibraryId||null,sourceLibraryIds:clone(task.sourceLibraryIds||[])}));taskLinks.forEach(link=>{const task=state.tasks.find(entry=>entry.id===link.id);if(task.sourceLibraryId===removed.id)delete task.sourceLibraryId;if(Array.isArray(task.sourceLibraryIds))task.sourceLibraryIds=task.sourceLibraryIds.filter(id=>id!==removed.id);});state.library.splice(index,1);ui.libraryId=null;save();closeModal('libraryModal');render();toast('Library item deleted','Its task links were safely removed. It can be restored for the next few seconds.',{label:'Undo',run:()=>{if(!state.library.some(item=>item.id===removed.id))state.library.splice(Math.max(0,index),0,removed);taskLinks.forEach(link=>{const task=state.tasks.find(entry=>entry.id===link.id);if(task){if(link.sourceLibraryId)task.sourceLibraryId=link.sourceLibraryId;task.sourceLibraryIds=link.sourceLibraryIds;}});save();render();toast('Library item restored','Its task links are back too.');}});});
$('#taskForm').addEventListener('submit', event => {
  event.preventDefault(); const plan=$('#taskPlan').value, date=$('#taskDate').value || (plan==='inbox'?null:iso());
  const existing=state.tasks.find(t=>t.id===ui.editTaskId);
  const sourceCapture=captureSourceRuntime.title?{kind:captureSourceRuntime.kind,url:captureSourceRuntime.url||'',title:captureSourceRuntime.title,description:captureSourceRuntime.description||'',siteName:captureSourceRuntime.siteName||''}:existing?.sourceCapture||null;
  const values={title:$('#taskTitle').value.trim(),area:$('#taskArea').value,category:$('#taskCategory').value,duration:Number($('#taskDuration').value),energy:$('#taskEnergy').value,plan,date:plan==='inbox'?null:date,start:plan==='fixed'?$('#taskStart').value:null,windowStart:$('#taskStart').value,windowEnd:$('#taskEnd').value,decideBy:$('#decideBy').value||iso(),next:$('#taskNext').value.trim(),timer:$('#taskTimer').checked,publish:$('#taskPublish').checked,publicTitle:'Focused work',calendar:$('#taskCalendar').checked,repeat:$('#taskRepeat').value,paperMarks:{circle:$('#taskCircle').checked,tick:$('#taskReady').checked,box:$('#taskBox').checked,star:$('#taskStar').checked,week:$('#taskWeek').checked},sourceCapture,sourceLibraryId:captureSourceRuntime.libraryId||existing?.sourceLibraryId||null,updatedAt:new Date().toISOString()};
  if(existing){Object.assign(existing,values);toast('Task updated','Paper, planner and task views now use the changes.');}
  else{state.tasks.unshift({id:uid(),progress:0,progressLocked:true,completionHistory:[],postponed:0,createdAt:new Date().toISOString(),...values});reward(5,'Your mind can release the task');toast('Captured','The task is safely in your command center and cloud.');}
  save(); ui.editTaskId=null; closeModal('taskModal'); render();
});
$('#taskDelete').addEventListener('click',()=>{const id=ui.editTaskId;if(!id)return;const index=state.tasks.findIndex(task=>task.id===id),removed=clone(state.tasks[index]),layout=clone(state.paper.layout[id]||null),sequenceIndex=state.paper.sequence.indexOf(id),libraryLinks=state.library.filter(item=>item.taskId===id).map(item=>({id:item.id,status:item.status}));libraryLinks.forEach(link=>{const item=state.library.find(entry=>entry.id===link.id);delete item.taskId;if(item.status==='using')item.status='ready';});state.tasks.splice(index,1);delete state.paper.layout[id];state.paper.sequence=state.paper.sequence.filter(x=>x!==id);ui.editTaskId=null;save();closeModal('taskModal');render();toast('Task deleted','It was removed from Paper and its Knowledge links were released.',{label:'Undo',run:()=>{if(!state.tasks.some(task=>task.id===id))state.tasks.splice(Math.max(0,index),0,removed);if(layout)state.paper.layout[id]=layout;if(sequenceIndex>=0&&!state.paper.sequence.includes(id))state.paper.sequence.splice(sequenceIndex,0,id);libraryLinks.forEach(link=>{const item=state.library.find(entry=>entry.id===link.id);if(item){item.taskId=id;item.status=link.status;}});save();render();toast('Task restored','Its Paper position, details and Knowledge links are back.');}});});
$('#freeForm').addEventListener('submit',event=>{
  event.preventDefault();
  const date=$('#freeDate').value, start=$('#freeStart').value, end=$('#freeEnd').value;
  if (mins(end)-mins(start)<5 || Date.parse(date+'T'+end)<=Date.now()) {
    toast('Choose a future window','The end must be after the start, with at least five minutes available.');
    return;
  }
  state.availability.push({id:uid(),date,start,end,timeZone:deviceTimeZone,label:$('#freeLabel').value,max:Number($('#freeMax').value)});
  save();closeModal('freeModal');toast('Free window saved','Visitors with your booking link can request this time.');render();
});
$('#timerToggle').addEventListener('click',()=>{if(!ui.timer)return;ui.timer.running=!ui.timer.running;$('#timerToggle').textContent=ui.timer.running?'Ⅱ':'▶';});
$('#timerStop').addEventListener('click',finishTimer); $('#timerClose').addEventListener('click',closeTimer);$('#timerComplete').addEventListener('click',()=>{const task=state.tasks.find(item=>item.id===ui.timer?.taskId);if(task)requestTaskCompletion(task);});
$('#resetBtn').addEventListener('click',()=>{state=clone(seed);state.tasks.forEach(task=>{task.paperMarks={circle:false,tick:false,box:false,star:false,week:false};task.repeat='none';});state.paper={title:'Everything on my mind',strokes:[],shapes:[],texts:[{id:9001,x:7.5,y:11.5,text:'Do what matters. Leave room to breathe.',type:'note'}],layout:{},sequence:[],imports:[]};state.preferences={reminders:false,reminderLead:10,notified:{},snoozed:{}};normalizeStateShape();save();ui={view:'today',space:null,category:null,planningDate:iso(),rescueId:null,timer:null,reminderTaskId:null,taskFilter:'open',requestFilter:'pending',plannerSelected:null,boardId:'workstation',editBoardId:null,boardNoteId:null,boardMenuId:null,paperMenuId:null,libraryId:null,libraryFilter:'active',libraryQuery:''};closeTimer();hideTaskReminderPopup();render();updateReminderUI();toast('Demo restored','All sample data is back.');});
$$('.modal-layer').forEach(layer=>layer.addEventListener('click',e=>{if(e.target!==layer)return;if(layer.id==='completionModal')cancelCompletionReview();else closeModal(layer.id);}));
document.addEventListener('keydown',e=>{
  const typing=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName),openLayer=$('.modal-layer.open');
  if(e.key==='Tab'&&openLayer){const focusable=$$('button:not([disabled]),[href],input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',openLayer).filter(el=>!el.hidden&&el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  if((e.key==='c'||e.key==='C')&&!typing&&!openLayer)openTaskEditor();if(e.key==='/'&&!typing&&!openLayer){e.preventDefault();openSearch();}if(e.key==='Escape'&&openLayer){if(openLayer.id==='completionModal')cancelCompletionReview();else closeModal(openLayer.id);}else if(e.key==='Escape'&&$('#navigationMenu')?.classList.contains('open'))closeNavigationMenu();else if(e.key==='Escape'&&document.body.classList.contains('focus-mode'))setFocusMode(false);
});
document.addEventListener('pointerdown',event=>{if($('#navigationMenu')?.classList.contains('open')&&!event.target.closest('#navigationMenu,#navigationTrigger'))closeNavigationMenu();});

const now=new Date();$('#dateDay').textContent=now.getDate();$('#dateMonth').textContent=now.toLocaleDateString('en-US',{month:'short'}).toUpperCase();$('#taskDate').value=iso();$('#taskDate').min=iso();$('#decideBy').value=iso();$('#freeDate').value=iso(addDays(1));$('#freeDate').min=iso();populateAreaSelect($('#taskArea'));setTaskCategories($('#taskArea').value);populateAreaSelect($('#scanArea'));
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;document.body.classList.add('install-ready');showInstallNudge();});
window.addEventListener('appinstalled',()=>{installPrompt=null;document.body.classList.remove('install-ready');hideInstallNudge(true);$('#installApp').hidden=true;toast('Life Command Center installed','Open it from your home screen or app list.');});
function showUpdateNudge(){updateAvailable=true;const nudge=$('#updateNudge');if(nudge)nudge.hidden=false;}
async function registerServiceWorker(){
  try{
    const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
    if(registration.waiting)showUpdateNudge();
    registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showUpdateNudge();});});
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateAvailable)showUpdateNudge();});
    const check=()=>{if(document.visibilityState==='visible')registration.update().catch(()=>{});};
    document.addEventListener('visibilitychange',check);setInterval(check,30*60*1000);
    await registration.periodicSync?.unregister('life-command-reminders').catch(()=>{});
  }catch{}
}
if('serviceWorker' in navigator)window.addEventListener('load',registerServiceWorker);
window.addEventListener('online',()=>{if(sync.conflict)return;if(sync.dirty)void pushCloudState();else void pullCloudState();});
window.addEventListener('offline',()=>{if(!sync.conflict)setSyncStatus('Working offline','offline');});
function resumeWorkspace(){refreshTodayClock();void pullCloudState();scanReminders();if(ui.view==='share')void refreshBookingLink();}
window.addEventListener('focus',resumeWorkspace);document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeWorkspace();});
window.addEventListener('pageshow', event => { if (event.persisted) resumeWorkspace(); });
let canvasResizeTimer=null;window.addEventListener('resize',()=>{clearTimeout(canvasResizeTimer);canvasResizeTimer=setTimeout(()=>{if(['paper','board'].includes(ui.view)&&canvasView[ui.view].zoom==='fit')applyCanvasView(ui.view,{preserveCenter:true});},120);});
window.addEventListener('popstate',()=>{const route=location.hash.slice(1);if(APP_VIEWS.has(route))setView(route,{history:false});});
const initialRoute=location.hash.slice(1);if(APP_VIEWS.has(initialRoute))ui.view=initialRoute;else if(!location.hash)history.replaceState({view:'today'},'',location.pathname+location.search+'#today');
render(); updateTaskPlanFields();updateReminderUI(); initializeCloud();setTimeout(openSharedLibraryCapture,450); setTimeout(showInstallNudge,1400); setInterval(scanReminders,15000);
