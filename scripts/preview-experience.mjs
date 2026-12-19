import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// Disposable, loopback-only QA workspace. This server never contacts the live cloud.
const now = new Date();
const dateAfter = days => {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const today = dateAfter(0), tomorrow = dateAfter(1);
const minute = now.getHours() * 60 + now.getMinutes();
const timeAt = minutes => {
  const time = Math.max(0, Math.min(1439, minutes));
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
};
const demoTask = (id, title, fields = {}) => ({
  id, title, area:'Career', category:'Projects', date:today, start:null, plan:'today', progress:0,
  duration:30, energy:'medium', timer:true, repeat:'none', postponed:0, ...fields,
});
let revision = 1;
let state = {
  tasks:[
    demoTask(101,'Finish the portfolio case study',{start:timeAt(minute-8),plan:'fixed',duration:60,progress:35,next:'Draft the results section and add one supporting metric.',paperMarks:{circle:true,week:true}}),
    demoTask(110,'College project check-in',{start:timeAt(minute-4),plan:'fixed',category:'College',duration:25,next:'Bring the latest draft to the call.'}),
    demoTask(102,'Work through two graph problems',{start:timeAt(minute+45),plan:'fixed',category:'DSA',duration:45,next:'Open the shortest-path practice set.'}),
    demoTask(103,'Send the meeting agenda',{start:timeAt(minute+105),plan:'fixed',category:'Meetings',duration:15,next:'Share the three decisions in the team notes.'}),
    demoTask(104,'Confirm the assignment deadline',{date:dateAfter(-1),category:'College',postponed:2,duration:15,next:'Check the course portal and confirm the submission time.'}),
    demoTask(105,'Pick up groceries',{area:'Personal',category:'Home',duration:30,next:'Check the list before leaving.'}),
    demoTask(106,'Review the workshop slides',{date:null,plan:'inbox',duration:40,paperMarks:{week:true},next:'Read the sections marked for feedback.'}),
    demoTask(107,'Take the practice test',{date:tomorrow,plan:'window',windowStart:'10:00',windowEnd:'19:00',decideBy:today,category:'College',duration:90,next:'Choose a slot when you can work uninterrupted.'}),
    demoTask(108,'Read one chapter',{area:'Growth',category:'Reading',date:null,plan:'inbox',duration:25,paperMarks:{week:true}}),
    demoTask(109,'Plan next week’s workouts',{area:'Personal',category:'Health',date:null,plan:'inbox',duration:20}),
  ],
  profile:{xp:250,streak:4,bestStreak:4,sessions:0,accuratePlans:0,boundaries:0,lastProductive:'2020-01-01'},
  requests:[
    {id:201,name:'Pending example',initials:'PE',purpose:'Plan a study session',status:'pending',date:today,start:'16:00',duration:30,outcome:'Agree the next action',urgency:'This week',flexibility:'Flexible',note:'Disposable example',impact:'Fits a free window.',safe:true},
    {id:202,name:'Approved example',initials:'AE',purpose:'Earlier project check-in',status:'approved',date:today,start:'15:00',duration:30,outcome:'Pick a next step',urgency:'Today',flexibility:'Flexible',note:'Disposable example',impact:'No conflict.',safe:true}
  ],
  availability:[{id:301,date:tomorrow,start:'16:00',end:'17:30',max:30,label:'A quick planning session'}],
  preferences:{reminders:false,reminderLead:10,notified:{},snoozed:{}},
};
const files=new Map([
  ['/','index.html'],['/index.html','index.html'],['/lock.html','lock.html'],['/book','booking.html'],
  ...['app.js','scene.js','workspace-sync.js','reminder-times.js','styles.css','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','booking.css','booking.js'].map(file=>['/'+file,file]),
]);
const types={html:'text/html',js:'application/javascript',css:'text/css',webmanifest:'application/manifest+json',png:'image/png'};
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  res.setHeader('cache-control','no-store');
  const json=(body,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));};
  try{
    if(path==='/api/session')return json({user:{id:'owner',accessId:'owner',name:'Preview user',displayName:'Preview user',role:'owner',workspaceId:'owner',ownerAccess:true},workspace:{id:'owner',name:'Preview workspace',isOwn:true},viewingAsOwner:false});
    if(path==='/api/accounts')return json({current:{id:'owner',accessId:'owner',displayName:'Isolated QA owner',role:'owner',status:'active',workspaceId:'owner',ownerAccess:true},workspace:{id:'owner',name:'Isolated QA workspace',isOwn:true},testers:[]});
    if(path==='/api/state'){
      if(req.method==='PUT'){
        let raw='';for await(const chunk of req)raw+=chunk;
        const incoming=JSON.parse(raw);
        if(incoming.baseRevision!==revision)return json({state,revision},409);
        state=incoming.state;revision++;
      }
      return json({state,revision});
    }
    if(path==='/api/reminders')return json({available:false,enabled:false});
    if(path==='/api/booking')return json({status:'none'});
    if(req.method!=='GET'||!files.has(path))return json({error:'Not found'},404);
    const file=files.get(path),content=await readFile(new URL('../client/'+file,import.meta.url));
    res.writeHead(200,{'content-type':types[file.split('.').at(-1)]||'application/octet-stream'});res.end(content);
  }catch{json({error:'Local QA request failed'},500);}
});
const port = Number(process.env.DVLIFE_PREVIEW_PORT || 4213);
server.listen(port,'127.0.0.1',()=>console.log(`Isolated QA workspace: http://127.0.0.1:${port} — all test data lives in memory.`));
