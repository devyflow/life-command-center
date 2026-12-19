import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { mergeWorkspace, sameValue } from '../client/workspace-sync.js';
import { reminderEntries } from '../client/reminder-times.js';

// Run the actual app handlers with disposable state. No browser, server or live API is used.
const elements = new Map(), listeners = new Map(), saved = new Map();
function element() {
  let text = '';
  return {
    value:'', style:{setProperty(){}}, dataset:{}, checked:false, hidden:false,
    classList:{add(){},remove(){},toggle(){},contains(){return false;}},
    set textContent(value){text=String(value);}, get textContent(){return text;},
    get innerHTML(){return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}, set innerHTML(value){text=value;},
    addEventListener(){},setAttribute(){},replaceChildren(){},closest(){return null;},querySelector(){return element();},querySelectorAll(){return [];},
    focus(){},click(){},insertAdjacentHTML(){},setSelectionRange(){}
  };
}
const document = {
  body:element(), documentElement:{dataset:{}}, activeElement:{tagName:'BODY'}, hidden:false,
  querySelector(key){if(!elements.has(key))elements.set(key,element());return elements.get(key);},
  querySelectorAll(){return [];},createElement:element,dispatchEvent(){},
  addEventListener(type,listener){const list=listeners.get(type)||[];list.push(listener);listeners.set(type,list);}
};
const testLocation={hash:'#today'};
const context = vm.createContext({
  document,location:testLocation,history:{},window:{matchMedia:()=>({matches:false}),scrollTo(){},addEventListener(){},history:{pushState(_state,_title,hash){testLocation.hash=hash;}}},
  navigator:{},localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)},
  sessionStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},
  requestAnimationFrame(){},Event,Blob,URL,AbortSignal,console,mergeWorkspace,sameValue,reminderEntries,
  fetch(){throw new Error('Tests must never call a real API');}
});
const source=await readFile(new URL('../client/app.js',import.meta.url),'utf8');
const bootstrap=source.indexOf('const now=new Date();');
assert.ok(bootstrap>0);
vm.runInContext(source.slice(0,bootstrap).replace(/^import .*;\r?$/gm,''),context);
const run=code=>vm.runInContext(code,context);
const read=expression=>JSON.parse(run(`JSON.stringify(${expression})`));
const reset=()=>run(`state=clone(seed);state.profile={xp:900,streak:6,bestStreak:6,sessions:9,accuratePlans:2,boundaries:1,lastProductive:iso(addDays(-14))};state.tasks=[{id:1,title:'Fixture task',progress:0,duration:30,area:'Career',category:'Projects',repeat:'none'}];normalizeStateShape();sync.ready=false;`);

reset();
const initial = read('state');
const remote = structuredClone(initial);
remote.tasks.push({...initial.tasks[0],id:2,title:'Added on phone'});
run(`sync.ready=true;sync.revision=1;sync.workspace={id:'owner'};sync.base=clone(state);state.tasks.push({...state.tasks[0],id:3,title:'Added on laptop'});save();`);
context.fetch = async (_url,request) => {
  assert.equal(JSON.parse(request.body).syncVersion,2);
  return {status:409,ok:false,json:async()=>({state:remote,revision:2})};
};
await run('pushCloudState()');
assert.deepEqual(read('state.tasks.map(task=>task.id)').sort(),[1,2,3]);
assert.equal(run('sync.dirty'),true);
assert.equal(run('sync.revision'),2);
let resolveWrite;
context.fetch = () => new Promise(resolve=>{resolveWrite=resolve;});
const inflight = run('pushCloudState()');
run(`state.tasks.push({...state.tasks[0],id:4,title:'Typed during upload'});save();`);
resolveWrite({ok:true,status:200,json:async()=>({revision:3})});
await inflight;
assert.equal(run('sync.dirty'),true,'An older save confirms only the data it uploaded');
assert.equal(run('sync.base.tasks.some(t=>t.id===4)'),false);
context.fetch = async ()=>({ok:true,status:200,json:async()=>({revision:4})});
await run('pushCloudState()');
assert.equal(run('sync.dirty'),false);
assert.equal(run('sync.base.tasks.some(t=>t.id===4)'),true);

const pair = {tasks:[{id:1,title:'Original',next:'Original next'}]};
const local = {tasks:[{id:1,title:'Local',next:'New next'}]};
const cloud = {tasks:[{id:1,title:'Cloud',next:'Original next'},{id:5,title:'New cloud task'}]};
assert.deepEqual(mergeWorkspace(pair,local,cloud).conflicts,[['tasks',1,'title']]);
assert.deepEqual(mergeWorkspace(pair,local,cloud,'cloud').state,{
  tasks:[{id:1,title:'Cloud',next:'New next'},{id:5,title:'New cloud task'}],
});
assert.deepEqual(mergeWorkspace(pair,{tasks:[]},cloud).conflicts,[['tasks',1]],'Deleting a task and editing it prompt for a choice');

run(`state.preferences.reminders=true;state.meta.timeZone=deviceTimeZone;
const reminderClock = new Date().toTimeString().slice(0,5);
state.tasks=[{id:71,title:'First reminder',date:iso(),start:reminderClock,progress:0},{id:72,title:'Second reminder',date:iso(),start:reminderClock,progress:0}];
scanReminders();scanReminders();`);
assert.equal(run('activeReminder.taskId'),71);
assert.equal(run('reminderQueue.length'),1);
run('hideTaskReminderPopup({handled:true});scanReminders();');
assert.equal(run('activeReminder.taskId'),72,'Closing one reminder presents the next');
assert.equal(run('reminderQueue.length'),0);
run('snoozeTaskReminder(72);scanReminders();');
assert.equal(run('activeReminder'),null,'A snoozed alert stays out of the active queue');
context.fetch = ()=>{throw new Error('Tests must never call a real API');};
console.log('Independent phone and laptop edits, edits during upload, conflict review, queued reminders and snooze passed.');
reset();
assert.equal(read('state.profile.xp'),900);
run('updateProgress(1,5)');
assert.equal(read('state.profile.streak'),7,'Partial progress counts after a break');
assert.equal(read('state.profile.xp'),900,'A sub-milestone progress change gives days, not duplicate XP');
run('updateProgress(1,25);updateProgress(1,0);updateProgress(1,25)');
assert.equal(read('state.profile.xp'),910,'The same progress milestone pays only once');
assert.equal(read('state.profile.streak'),7,'A day counts only once');
run('updateProgress(1,100,{confirmed:true});updateProgress(1,0);updateProgress(1,100,{confirmed:true})');
assert.equal(read('state.profile.xp'),960,'Completion can only be rewarded once');
run('state.tasks[0].repeat="daily";spawnRecurringTask(state.tasks[0])');
assert.equal(read('state.tasks[1].rewardProgress'),0,'A recurring copy starts with fresh progress credit');
assert.equal(read('state.tasks[0].rewardProgress'),100);
const taskSnapshot=read('state.tasks'), badges=read('earnedBadges()'), sessionCount=read('state.profile.sessions');
run('resetMomentum()');
assert.equal(read('state.profile.xp'),0);
assert.equal(read('state.profile.sessions'),sessionCount,'Resetting XP preserves recorded focus sessions');
assert.deepEqual(read('earnedBadges()'),badges,'Earned badges survive the reset');
assert.deepEqual(read('state.tasks'),taskSnapshot);
run('resetRhythm()');
assert.equal(read('state.profile.streak'),0);
assert.deepEqual(read('earnedBadges()'),badges,'Resetting productive days keeps earned badges');
run('state.profile={xp:0,streak:0,bestStreak:0,sessions:0,accuratePlans:0,boundaries:0}');
assert.equal(read('earnedBadges().filter(b=>b.earned).length'),0,'New users see no invented achievements');

reset();
run('updateProgress(1,100)');
assert.equal(read('state.tasks[0].progress'),0,'Completion waits for explicit confirmation');
assert.equal(read('ui.completionTaskId'),1,'The confirmation dialog remembers the intended task');
run('confirmCompletionReview()');
assert.equal(read('state.tasks[0].progress'),100,'Confirmed completion marks the task done');
assert.ok(read('state.tasks[0].completedAt'),'Completion records the exact time');
assert.equal(read('state.tasks[0].progressLocked'),true,'Completed progress is locked');
run('restoreTaskCompletion(1)');
assert.equal(read('state.tasks[0].progress'),0,'A completed task can recover its previous progress');
assert.deepEqual(read('state.tasks[0].completionHistory.map(item=>item.action)'),['completed','restored'],'Completion and recovery remain auditable');

reset();
run(`document.querySelector('#newTaskCategoryName').value='Business';addTaskCategoryFromCapture()`);
assert.ok(read("state.taxonomy.some(item=>item.name==='Business')"),'Task capture can persist a new category');
run(`document.querySelector('#taskArea').value='Business';document.querySelector('#newTaskSubcategoryName').value='Client work';addTaskSubcategoryFromCapture()`);
assert.ok(read("state.taxonomy.find(item=>item.name==='Business').categories.includes('Client work')"),'Task capture can persist a subcategory under the selected category');
run(`document.querySelector('#newTaskSubcategoryName').value='client WORK';addTaskSubcategoryFromCapture()`);
assert.equal(read("state.taxonomy.find(item=>item.name==='Business').categories.filter(item=>item.toLowerCase()==='client work').length"),1,'Capture prevents duplicate subcategories regardless of capitalization');

reset();
run(`state.requests=[
{id:1,name:'Pending Person',purpose:'Pending fixture',status:'pending',date:iso(),start:'10:00',duration:30},
{id:2,name:'Approved Person',purpose:'Approved fixture',status:'approved',date:iso(),start:'11:00',duration:30},
{id:3,name:'Declined Person',purpose:'Declined fixture',status:'declined',date:iso(),start:'12:00',duration:30}
];ui.requestFilter='pending';`);
assert.match(run('requestsView()'),/Pending fixture/);
assert.doesNotMatch(run('requestsView()'),/Approved fixture|Declined fixture/);
run("ui.requestFilter='history'");
assert.match(run('requestsView()'),/Approved fixture/);
assert.doesNotMatch(run('requestsView()'),/Pending fixture/);
const approvedTasks=read('state.tasks');
run('deleteRequest(2)');
assert.deepEqual(read('state.requests.map(r=>r.id)'),[1,3]);
assert.deepEqual(read('state.tasks'),approvedTasks,'Deleting a request must preserve created tasks');
run('clearRequestHistory()');
assert.deepEqual(read('state.requests.map(r=>r.id)'),[1],'Bulk history deletion preserves pending requests');
assert.deepEqual(read('state.tasks'),approvedTasks);
assert.equal(read('earnedBadges().find(b=>b.name==="Boundary Keeper").earned'),true);
run("ui.view='requests';ui.requestFilter='history';setView('today');setView('requests')");
assert.equal(read('ui.requestFilter'),'pending','History closes when leaving and re-entering Requests');

function requestAction(action) {
  const card={dataset:{request:'1'}};
  const button={dataset:{requestAction:action},closest:()=>card};
  const event={target:{closest:selector=>selector==='[data-request-action]'?button:null},preventDefault(){}};
  for(const listener of listeners.get('click')||[])listener(event);
}
requestAction('accept');
assert.equal(read('state.tasks.length'),3);
requestAction('accept');
assert.equal(read('state.tasks.length'),3,'Repeated approval cannot duplicate tasks');
assert.doesNotMatch(run('insightsView()'),/42%|You work best below five/);
console.log('Experience: partial progress, rest days, repeat rewards, recurring tasks, safe resets, earned badges, hidden history and request deletion passed.');

reset();
run(`state.tasks=Array.from({length:24},(_,index)=>({id:index+1,title:'Dense task '+(index+1),progress:0,duration:30,area:'Career',category:'Projects',plan:'inbox',paperMarks:{}}));state.paper.layout={};state.paper.texts=[];normalizeStateShape();`);
const densePaper=read(`(()=>{const plan=paperPlan(state.tasks),rects=[...plan.positions.values()].map(item=>({...item,w:300,h:76}));let overlaps=0;for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y)overlaps++;}return{height:plan.height,count:rects.length,overlaps,maxBottom:Math.max(...rects.map(item=>item.y+item.h))};})()`);
assert.equal(densePaper.count,24);
assert.equal(densePaper.overlaps,0,'Guided Paper placement must not overlap dense tasks');
assert.ok(densePaper.height>=densePaper.maxBottom,'Paper must expand to contain every task');
assert.equal(read('canvasView.paper.locked'),true,'Paper opens with layout protection enabled');
assert.match(run('paperView()'),/data-canvas-lock="paper"/,'Paper exposes a clear canvas lock');
assert.match(run('paperView()'),/data-canvas-zoom="paper:fit"/,'Paper can fit the whole page to a phone');
assert.match(run('paperView()'),/id="paperStage"/,'Paper uses a scaled stage without changing saved coordinates');
run(`state.paper.texts=[{id:90,x:7.5,y:11.5,text:'Legacy note',type:'note',mode:'placed',width:240,z:5}];normalizeStateShape();`);
assert.equal(read(`(()=>{const plan=paperPlan(state.tasks),p=plan.textPositions.get(90),taskRects=[...plan.positions.values()].map(item=>({...item,w:300,h:76})),headRects=plan.headings.map((item,index)=>({key:'h'+index,x:item.x,y:item.y,w:330,h:item.kind==='area'?32:18}));return paperIsOverlap('text:90',{...p,w:240,h:88},[...taskRects.map((item,index)=>({key:'t'+index,...item})),...headRects]);})()`),false,'Guided Paper text must move away from tasks and section headings');
run(`state.paper.layout[1]={x:100,y:140,unit:'px',mode:'float',z:9};`);
assert.equal(read(`paperPlan(state.tasks).positions.get(1).mode`),'float','Individual Paper tasks can deliberately float');
run(`state.boardNotes=[{id:1,text:'A visible principle',x:-5,y:0,w:20,h:30,showGlance:true}];state.library=[{id:2,title:'Diagram tool',context:'presentations',tags:['design'],status:'ready'}];normalizeStateShape();`);
assert.deepEqual(read(`({x:state.boardNotes[0].x,y:state.boardNotes[0].y,w:state.boardNotes[0].w,h:state.boardNotes[0].h})`),{x:12,y:35,w:170,h:145},'Board notes receive safe sizes and positions');
assert.match(run('boardView()'),/data-board-note-float/);
assert.equal(read('canvasView.board.locked'),true,'Bulletin opens with layout protection enabled');
assert.match(run('boardView()'),/data-canvas-lock="board"/,'Bulletin exposes a clear canvas lock');
assert.match(run('boardView()'),/data-canvas-zoom="board:fit"/,'Bulletin can fit the whole board to a phone');
assert.match(run('boardView()'),/id="bulletinStage"/,'Bulletin uses a scaled stage without changing note positions');
run(`ui.boardMenuId=1`);assert.match(run('boardView()'),/menu-open/,'Selected Bulletin controls stay open');
assert.match(run('boardView()'),/data-board-edit="workstation"/,'The active board exposes a rename and surface editor');
assert.match(run('boardView()'),/data-board-note-font="1:up"/,'Bulletin notes expose text-size controls');
assert.match(run('boardView()'),/data-board-note-nudge="1:12:0"/,'Bulletin notes expose precise movement controls');
run(`ui.libraryFilter='active';ui.libraryQuery='presentations'`);
assert.equal(read(`state.library.filter(libraryMatches).length`),1,'Library search finds an item by its use context');
run(`state.tasks=[{id:7,title:'Prepare design presentation',next:'Build a visual diagram',area:'Career',category:'Projects',progress:0}];state.library=[{id:8,title:'Visual presentation design toolkit',context:'presentations and teaching',tags:['design','diagram'],status:'ready',minutes:30}];ui.libraryQuery='';`);
assert.equal(read(`knowledgeSuggestions(state.tasks[0],1)[0].item.id`),8,'Knowledge suggestions connect a useful item to a relevant task');
assert.match(run('libraryView()'),/QUIET CONTEXTUAL SUGGESTIONS/);
run(`renderSearchResults('diagram')`);
assert.match(elements.get('#searchResults').textContent,/data-search-library="8"/,'Global search includes useful-library items');
run(`state.tasks[0].sourceLibraryId=999;state.tasks[0].sourceLibraryIds=[8,999];state.library[0].taskId=999;normalizeStateShape();`);
assert.equal(run(`typeof state.library[0].taskId`),'undefined','Orphaned task links are removed from Knowledge items');
assert.equal(run(`typeof state.tasks[0].sourceLibraryId`),'undefined','Orphaned Knowledge sources are removed from tasks');
assert.deepEqual(read(`state.tasks[0].sourceLibraryIds`),[8],'Valid Knowledge links survive normalization');
const manifest=JSON.parse(await readFile(new URL('../client/manifest.webmanifest',import.meta.url),'utf8'));
assert.equal(manifest.share_target.action,'/?share-target=1','Installed app can receive shared links');
const serviceWorker=await readFile(new URL('../client/sw.js',import.meta.url),'utf8');
assert.match(serviceWorker,/addEventListener\('push'/,'The service worker receives server-sent reminders');
assert.match(serviceWorker,/life-command-static-v27/,'The worker updates the assets used by this build');
assert.match(serviceWorker,/searchParams.set\('notificationAction',action\)/,'Task notifications can return to a deliberate completion review');
assert.match(serviceWorker,/Snooze 10 min/,'Task notifications expose a snooze action');
assert.match(serviceWorker,/freshAsset/,'JavaScript and CSS check the network before using stale cache');
const page=await readFile(new URL('../client/index.html',import.meta.url),'utf8');
const stylesheet=await readFile(new URL('../client/styles.css',import.meta.url),'utf8');
assert.match(page,/AGPL-3\.0 · View source/,'The hosted app gives network users a clear route to its licensed source');
assert.match(page,/id="mobileMore"/,'Mobile navigation keeps every section reachable through More');
assert.match(page,/data-task-plan-show="window"/,'Task capture progressively reveals flexible-window fields');
assert.match(page,/data-task-plan-choice="fixed"/,'Task capture provides a direct modern planning choice');
assert.match(page,/class="capture-more-options"/,'Optional capture settings stay available without crowding the main flow');
assert.match(page,/id="showTaskCategoryCreator"/,'Task capture can create a category without leaving the form');
assert.match(page,/id="showTaskSubcategoryCreator"/,'Task capture can create a subcategory without leaving the form');
assert.match(page,/id="completionModal"/,'Task completion uses a deliberate confirmation dialog');
assert.match(page,/id="taskWeek"/,'Task capture can highlight a task for this week');
assert.match(page,/id="taskPresetSelect"/,'Task capture exposes reusable presets');
assert.match(page,/id="navigationMenu"/,'A quick navigation menu keeps major workspaces within one interaction');
assert.match(page,/id="taskReminderPopup"/,'Scheduled tasks have an in-app reminder fallback');
assert.match(page,/id="testReminder"/,'People can verify reminder delivery on their current device');
assert.match(page,/id="timerComplete"/,'The focus timer can complete its active task');
assert.match(source,/function saveTaskPreset\(\)/,'Task presets can persist the current capture setup');
assert.match(source,/function applyTaskPreset\(id\)/,'Saved task presets can refill the capture form');
assert.match(source,/function taskDoneButton\(task/,'All task surfaces share a completion control');
assert.match(source,/data-complete-task="\$\{task\.id\}"/,'Compact task appearances expose completion');
assert.match(source,/function renderReminder\(\)/,'Task reminders can appear while the website is open');
assert.match(source,/await pushRequest\('test'\)/,'Native notification delivery can be tested immediately');
assert.match(source,/data-paper-object-menu="task:/,'Paper tasks expose a persistent layout menu');
assert.match(source,/data-paper-font="task:/,'Paper tasks expose text-size controls');
assert.match(source,/data-paper-nudge="task:/,'Paper tasks expose precise movement controls');
run(`state.taskPresets=[{id:'study',name:'Study block',area:'Career',category:'College',duration:90,energy:'high',plan:'today',timer:true,paperMarks:{week:true}}];normalizeStateShape();`);
assert.deepEqual(read(`({name:state.taskPresets[0].name,duration:state.taskPresets[0].duration,week:state.taskPresets[0].paperMarks.week})`),{name:'Study block',duration:90,week:true},'Saved task presets survive state normalization');
run(`state.tasks[0].paperMarks={...(state.tasks[0].paperMarks||{}),week:true};ui.taskFilter='week';`);
assert.equal(read(`matchesTaskFilter(state.tasks[0])`),true,'This week filter includes weekly highlighted tasks');
assert.match(run('taskFilterBar()'),/◆ This week/,'Weekly priorities have a dedicated task filter');
reset();
const quickTask=read(`createQuickTask('A title-only capture')`);
assert.equal(quickTask.title,'A title-only capture','Quick capture creates the intended task');
assert.equal(quickTask.plan,'inbox','Quick capture safely lands in Inbox');
run(`state.tasks[0].paperMarks.week=true;state.tasks[0].date=iso(addDays(2));state.tasks[0].next='';ui.taskFilter='review';`);
assert.equal(read(`matchesTaskFilter(state.tasks[0])`),true,'Review filter finds tasks without a clear next action');
assert.match(run('todayView()'),/YOUR DAILY PATH/,'Today shows the complete daily workflow');
assert.match(run('todayView()'),/Choose for today/,'Weekly priorities can move into Today directly');

const reviewDay = read(`(() => {
  const time = new Date(2026, 11, 14, 10, 20);
  const scheduled = { ...state.tasks[0], date:iso(time), plan:'fixed', duration:30, next:'Open notes' };
  state.tasks = [
    { ...scheduled, id:1, title:'First appointment', start:'10:00' },
    { ...scheduled, id:2, title:'Overlapping appointment', start:'10:10' },
    { ...scheduled, id:3, title:'Missed appointment', start:'09:00' },
    { ...scheduled, id:4, date:'2026-12-13' },
    { ...scheduled, id:5, date:'2026-12-15', plan:'window', decideBy:iso(time) },
    { ...scheduled, id:6, postponed:2 },
    { ...scheduled, id:7, next:' ' },
    { ...scheduled, id:8, progress:100, next:'' },
  ];
  return {
    review:state.tasks.filter(task => taskNeedsReview(task,iso(time),minuteOfDay(time))).map(task => task.id),
    dashboard:todayView(time),
  };
})()`);
assert.deepEqual(reviewDay.review,[3,4,5,6,7],'Review includes every open task that needs a decision or next action');
assert.match(reviewDay.dashboard,/data-review-week><span>Review <b>5<\/b>/,'Today reports the same Review total');
assert.match(reviewDay.dashboard,/Also scheduled now[\s\S]*?<b>Overlapping appointment<\/b>/,'Overlapping appointments stay visible while the first one is in focus');

// A suspended browser may pause its timers while the local clock advances.
reset();
run(`ui.view='today'; Object.assign(state.tasks[0], {date:'2026-12-19', plan:'fixed', start:'10:00', duration:30});`);
const originalTimeout = context.setTimeout;
const pendingTimers = new Map();
const originalClearTimeout = context.clearTimeout;
let timerId = 0;
context.setTimeout = (fn, delay) => {
  pendingTimers.set(++timerId, delay);
  return timerId;
};
context.clearTimeout = id => pendingTimers.delete(id);
for (const [beforeSleep, resumed, boundary] of [
  ['08:00', '09:59', 'task start'],
  ['10:05', '10:29', 'task end'],
  ['13:00', '23:59', 'midnight'],
]) {
  run(`scheduleTodayRefresh(new Date('2026-12-19T${beforeSleep}:00'))`);
  run(`refreshTodayClock(new Date('2026-12-19T${resumed}:00'))`);
  assert.deepEqual([...pendingTimers.values()], [60000], 'Resume schedules one timer for the next ' + boundary);
}
run(`ui.view='all'; scheduleTodayRefresh(new Date());`);
assert.equal(pendingTimers.size,0,'Leaving Today cancels the clock update');
context.setTimeout = originalTimeout;
context.clearTimeout = originalClearTimeout;

assert.match(source,/data-progress-lock="\$\{task\.id\}"/,'Every task card has its own progress lock');
assert.match(source,/class="completion-record"/,'Completed tasks show their completion record and recovery control');
assert.match(stylesheet,/\.task-capture-form\{min-height:0;overflow-y:auto/,'The add and edit task form owns a reliable scroll area');
assert.match(source,/function addTaskCategoryFromCapture\(\)/,'New task categories are persisted from capture');
assert.match(source,/function addTaskSubcategoryFromCapture\(\)/,'New task subcategories are persisted from capture');
assert.match(source,/data-edit-task="\$\{item\.id\}"/,'Assigned planner blocks expose task editing');
assert.match(source,/const editTask=event\.target\.closest\('\[data-edit-task\]'/,'Task editing is handled consistently across views');
assert.match(page,/id="toastAction"/,'Destructive actions can offer an inline recovery action');
assert.match(page,/id="focusExit"/,'Focus mode always has a visible exit control');
assert.match(page,/id="focusSidebar"/,'Installed mobile users can enter focus mode from More');
assert.match(page,/id="accentChoice"/,'Users can choose an interface accent on their device');
assert.match(source,/else if\(e\.key==='Escape'&&document\.body\.classList\.contains\('focus-mode'\)\)setFocusMode\(false\)/,'Escape exits focus mode when no dialog is open');
assert.match(source,/\$\('#focusExit'\)\.addEventListener\('pointerdown'/,'The floating focus exit responds directly to touch input');
assert.match(source,/if\(canvasView\.paper\.locked\)return/,'Paper blocks drawing and dragging while locked');
assert.match(source,/if\(!el\|\|canvasView\.board\.locked\|\|el\.classList\.contains\('is-locked'\)\)return/,'Bulletin blocks note dragging while locked');
assert.match(stylesheet,/\.canvas-surface-locked :is\(\.paper-board,\.paper-object,#paperCanvas,\.bulletin-board,\.bulletin-note\)\{touch-action:pan-x pan-y\}/,'Locked canvases reserve touch gestures for scrolling');
assert.match(stylesheet,/\.focus-mode \.install-nudge,\.focus-mode \.update-nudge\{display:none!important\}/,'Focus mode hides install and update prompts');
console.log('Workspace: dense Paper layout, deliberate floating, bulletin normalization and contextual library retrieval passed.');

// The lifecycle test replaces only WebGL construction. Real mode/visibility handlers run unchanged.
const media = new Map(), sceneNodes = new Map(), sceneEvents = new Map(), classes = new Set();
const sceneDocument = {
  hidden:false, modal:false,
  body:{classList:{toggle(name,value){value?classes.add(name):classes.delete(name);}}},
  querySelector(selector){if(selector==='.modal-layer.open')return this.modal?{}:null;if(!sceneNodes.has(selector))sceneNodes.set(selector,element());return sceneNodes.get(selector);},
  addEventListener(name,fn){sceneEvents.set(name,fn);}
};
const sceneContext=vm.createContext({
  document:sceneDocument,navigator:{hardwareConcurrency:8},localStorage:{getItem:()=>null,setItem(){}},
  matchMedia(query){if(!media.has(query))media.set(query,{matches:query.includes('max-width'),addEventListener(){}});return media.get(query);},
  setTimeout(fn){sceneEvents.set('scrollEnd',fn);return 1;},clearTimeout(){},cancelAnimationFrame(){},requestAnimationFrame(){},
  console
});
vm.runInContext(await readFile(new URL('../client/scene.js',import.meta.url),'utf8'),sceneContext);
assert.ok(classes.has('performance-mode'),'Compact devices start without WebGL or blur');
vm.runInContext('var loopCalls=[];initializeScene=async()=>{renderer={setAnimationLoop(fn){loopCalls.push(Boolean(fn));}};drawFrame=()=>{};};preference="on";',sceneContext);
await vm.runInContext('applyEffects()',sceneContext);
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),true);
sceneDocument.hidden=true;sceneEvents.get('visibilitychange')();
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),false,'Hidden apps stop the animation loop');
sceneDocument.hidden=false;sceneEvents.get('visibilitychange')();
sceneEvents.get('scroll')();
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),false,'Scrolling stops the animation loop');
sceneEvents.get('scrollEnd')();
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),true);
sceneDocument.modal=true;sceneEvents.get('life-modal-change')();
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),false,'Open dialogs stop background animation');
sceneDocument.modal=false;sceneEvents.get('life-modal-change')();
vm.runInContext('preference="off"',sceneContext);await vm.runInContext('applyEffects()',sceneContext);
assert.equal(vm.runInContext('loopCalls.at(-1)',sceneContext),false);
assert.ok(classes.has('performance-mode'));
media.get('(prefers-reduced-motion: reduce)').matches=true;
vm.runInContext('preference="on"',sceneContext);await vm.runInContext('applyEffects()',sceneContext);
assert.ok(classes.has('performance-mode'),'Reduced motion is respected even with a saved 3D preference');
media.get('(prefers-reduced-motion: reduce)').matches=false;
media.get('(max-width: 760px), (pointer: coarse)').matches=false;
media.get('(display-mode: standalone)').matches=true;
vm.runInContext('preference="auto"',sceneContext);await vm.runInContext('applyEffects()',sceneContext);
assert.ok(classes.has('app-standalone'));
assert.ok(classes.has('performance-mode'),'Installed apps default to smooth rendering');
console.log('Rendering: adaptive mode, hidden tabs, scrolling, dialogs, 3D toggle and reduced-motion preference passed.');
