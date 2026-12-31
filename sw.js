const SHELL_CACHE='life-os-v19.4.0-pages',PREVIOUS_SHELL='life-os-v19.3.0-pages',ASSET_CACHE='life-os-public-assets-v1';
const SHELL=['./','./index.html','./styles.css?v=19.4','./core.js?v=19.4','./advanced.js?v=19.4','./intelligence.js?v=19.4','./voice.js?v=19.4','./voice-worker.js?v=19.4','./wasm-loader.js','./llm-worker.js?v=19.4','./vault.js?v=19.4','./storage.js?v=19.4','./cpu.js?v=19.4','./cpu-worker.js?v=19.4','./neural-voice.js?v=19.4','./tts-worker.js?v=19.4','./voice-ui.js?v=19.4','./app.js?v=19.4','./assistant.js?v=19.4','./apple-bridge.js?v=19.4','./life-intelligence.js?v=19.4','./device-lock.js?v=19.4','./receipt.js?v=19.4','./experience.js?v=19.4','./autopilot.js?v=19.4','./workspace.js?v=19.4','./analytics.js?v=19.4','./reminders.js?v=19.4','./payments.js?v=19.4','./copilot.js?v=19.4','./cloud-assistant.js?v=19.4','./unified-assistant.js?v=19.4','./natural-voice.js?v=19.4','./human-speech.js?v=19.4','./conversation.js?v=19.4','./speech-audio.js?v=19.4','./recipes.js?v=19.4','./recipe-expansion.js?v=19.4','./recipe-collection.js?v=19.4','./personal-os.js?v=19.4','./connection-vault.js?v=19.4','./life-engine.js?v=19.4','./kitchen-prefs.js?v=19.4','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const scope=new URL(self.registration.scope),isVendor=u=>u.origin===scope.origin&&u.pathname.startsWith(scope.pathname+'vendor/');
const shellPaths=new Set(SHELL.map(x=>new URL(x,scope).pathname));
const shellURLs=new Set(SHELL.map(x=>new URL(x,scope).href));
const previousURLs=new Set(SHELL.map(x=>new URL(x.replace('?v=19.4','?v=19.3'),scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL_CACHE).then(c=>c.addAll(SHELL.map(path=>new Request(new URL(path,scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys(),assets=await caches.open(ASSET_CACHE);
 // Public runtime assets have unchanged names/hashes. Keep them across releases.
 for(const key of keys.filter(k=>/^life-os-v[\d.]+-pages$/.test(k)&&k!==SHELL_CACHE)){
  const old=await caches.open(key);
  for(const req of await old.keys())if(isVendor(new URL(req.url))){
   try{if(!(await assets.match(req))){const r=await old.match(req);if(r?.ok)await assets.put(req,r)}}catch(_){}
  }
  // Keep one prior complete shell for old open clients. Do not delete unrelated origin caches.
  if(key!==PREVIOUS_SHELL)await caches.delete(key);
 }
 await self.clients.claim();
})()));
async function cachePublic(req,event){const store=await caches.open(ASSET_CACHE),hit=await store.match(req);if(hit)return hit;const r=await fetch(req);if(r.ok){const copy=r.clone();event.waitUntil(store.put(req,copy).catch(()=>{}))}return r}
async function shellAsset(req,event){const current=await caches.open(SHELL_CACHE),hit=await current.match(req);if(hit)return hit;const previous=await caches.open(PREVIOUS_SHELL),old=await previous.match(req);if(old)return old;const r=await fetch(req);if(r.ok){const copy=r.clone();event.waitUntil(current.put(req,copy).catch(()=>{}))}return r}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 if(e.request.mode==='navigate'){
  e.respondWith((async()=>{try{const r=await fetch(e.request);if(r.status>=500)throw Error('Temporary server error');if(r.ok){const copy=r.clone();e.waitUntil((async()=>{if((await copy.clone().text()).includes('app.js?v=19.4'))await (await caches.open(SHELL_CACHE)).put('./index.html',copy)})().catch(()=>{}))}return r}catch(_){return (await (await caches.open(SHELL_CACHE)).match('./index.html'))||Response.error()}})());return
 }
 if(isVendor(u)&&!u.search){e.respondWith(cachePublic(e.request,e));return}
 if(shellPaths.has(u.pathname)&&(shellURLs.has(u.href)||previousURLs.has(u.href))){e.respondWith(shellAsset(e.request,e))}
});

// The OS must schedule a recurring external alert; this handler only opens the app from
// a browser notification created while the app was active.
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const url=new URL('./#today',self.registration.scope).href;
 e.waitUntil((async()=>{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=clients.find(c=>c.url.startsWith(self.registration.scope)&&!new URL(c.url).searchParams.has('demo'));if(existing){await existing.focus();return}await self.clients.openWindow(url)})());
});
