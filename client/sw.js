const CACHE = 'life-command-static-v23';
const STATIC = ['/styles.css','/app.js','/workspace-sync.js','/reminder-times.js','/scene.js','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>
    (key.startsWith('life-command-static-') && key!==CACHE) || key==='life-command-reminders-v1',
  ).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url = new URL(event.request.url);
  if (event.request.method!=='GET' || url.origin!==location.origin || !STATIC.includes(url.pathname)) return;
  const freshAsset = /\.(?:js|css)$/.test(url.pathname);
  const refresh = async () => {
    const response = await fetch(event.request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(url.pathname,response.clone()).catch(()=>{});
    }
    return response;
  };
  const cached = () => caches.open(CACHE).then(cache=>cache.match(url.pathname));
  event.respondWith(freshAsset ? refresh().catch(cached) : cached().then(response=>response || refresh()));
});
self.addEventListener('push',event=>{
  const data = event.data?.json();
  if (!data?.key) return;
  const options = {
    body:data.body, tag:data.key, data, icon:'/icon-192.png', badge:'/icon-192.png', renotify:false,
    actions:data.taskId ? [{action:'complete',title:'Complete'},{action:'snooze',title:'Snooze 10 min'}] : [],
  };
  event.waitUntil(self.registration.showNotification(data.title,options).catch(()=>
    self.registration.showNotification(data.title,{...options,actions:[]}),
  ));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const data = event.notification.data || {};
  const path = data.path==='board' ? 'board' : 'today';
  const action = ['complete','snooze'].includes(event.action) && data.taskId ? event.action : null;
  const url = new URL(`/#${path}`,self.location.origin);
  if (action) {
    url.searchParams.set('notificationAction',action);
    url.searchParams.set('taskId',data.taskId);
    if (data.workspace) url.searchParams.set('workspace',data.workspace);
  }
  event.waitUntil(self.clients.openWindow(url.href));
});
