'use strict';
importScripts('./audio-manifest.js?v=026','./offline-pack.js?v=039');
const CACHE='dialect-coach-v049', RELEASE=49;
const FILES=['./','./index.html','./app.js?v=049','./audio-manifest.js?v=026','./voice-profile.js?v=026','./search.js','./history.js','./pitch.js?v=036','./acoustic.js?v=046','./references.js','./reference-batch.js','./utterance.js?v=030','./sentences.js','./pronunciation-guide.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./offline-pack.js?v=039','./offline-pack-ui.js?v=044'];
const scope=new URL(self.registration.scope);
const entries=OfflinePack.plan(JESSY_AUDIO,scope.href);
const byURL=new Map(entries.map(e=>[e.url,e]));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,scope),{cache:'reload'})))).then(()=>self.skipWaiting())));
async function migrate(){
 const target=await caches.open(CACHE);
 // Retain the old cache on storage errors; only copy bytes matching the current manifest.
 const previous=(await caches.keys()).filter(name=>/^dialect-coach-v\d+$/.test(name)&&name!==CACHE).sort().reverse();
 for(const name of previous){
  const old=await caches.open(name);let failed=false;
  for(const request of await old.keys()){
   const entry=byURL.get(request.url);if(!entry)continue;
   let bytes;try{bytes=await OfflinePack.checked(await old.match(request),entry,crypto);}catch{failed=true;continue;}
   try{const present=await target.match(entry.url);if(present){try{await OfflinePack.checked(present,entry,crypto);continue;}catch{}}
    await target.put(entry.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));await OfflinePack.checked(await target.match(entry.url),entry,crypto);
   }catch{failed=true;}
  }
  if(!failed)await caches.delete(name);
 }
 // Precache first 24 for new installs; failure does not prevent text-only app start.
 await OfflinePack.run({manifest:{...JESSY_AUDIO,entries:Object.fromEntries(Object.entries(JESSY_AUDIO.entries).slice(0,24))},base:scope.href,cache:target,download:true,concurrency:3}).catch(()=>{});
}
self.addEventListener('activate',e=>e.waitUntil(migrate().then(async()=>{await self.clients.claim();for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'dialect-release',version:RELEASE});})));
self.addEventListener('message',e=>{if(e.data?.type==='dialect-offline-version')e.ports[0]?.postMessage({cache:CACHE});else if(e.data?.type==='dialect-activate-update')e.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(url.pathname===new URL('release.json',scope).pathname){e.respondWith(fetch(e.request,{cache:'no-store'}));return;}
 if(e.request.headers.get('X-Dialect-Pack')==='1'&&byURL.has(url.href)){e.respondWith(fetch(e.request));return;}
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(e.request.mode==='navigate'){try{const live=await fetch(e.request,{cache:'no-store'});if(live.ok)return live;}catch{}return (await cache.match(new URL('index.html',scope).href))||Response.error();}
  const entry=byURL.get(url.href);
  if(entry){
   const cached=await cache.match(entry.url);
   if(cached){try{await OfflinePack.checked(cached.clone(),entry,crypto);return cached;}catch{}}
   for(const name of (await caches.keys()).filter(n=>/^dialect-coach-v\d+$/.test(n)&&n!==CACHE).sort().reverse()){
    try{const old=await caches.open(name),response=await old.match(entry.url);if(!response)continue;const bytes=await OfflinePack.checked(response.clone(),entry,crypto);try{await cache.put(entry.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));}catch{}return response;}catch{}
   }
   const response=await fetch(e.request);
   if(response.status===200){try{const bytes=await OfflinePack.checked(response.clone(),entry,crypto);await cache.put(entry.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));}catch{}}
   return response;
  }
  return (await cache.match(e.request))||fetch(e.request);
 })());
});
