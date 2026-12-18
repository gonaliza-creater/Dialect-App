'use strict';
importScripts('./audio-manifest.js?v=026','./offline-pack.js?v=039');
const CACHE='dialect-coach-v040',PREVIOUS='dialect-coach-v039';
const FILES=['./','./index.html','./app.js?v=040','./audio-manifest.js?v=026','./voice-profile.js?v=026','./search.js','./history.js','./pitch.js?v=036','./acoustic.js?v=036','./references.js','./reference-batch.js','./utterance.js?v=030','./sentences.js','./pronunciation-guide.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./offline-pack.js?v=039','./offline-pack-ui.js?v=040'];
const scope=new URL(self.registration.scope);
const entries=OfflinePack.plan(JESSY_AUDIO,scope.href);
const byURL=new Map(entries.map(e=>[e.url,e]));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
async function migrate(){
 const target=await caches.open(CACHE);
 // Retain the old cache on storage errors; only copy bytes matching the current manifest.
 if(await caches.has(PREVIOUS)){
  const old=await caches.open(PREVIOUS);let failed=false;
  for(const request of await old.keys()){
   const entry=byURL.get(request.url);if(!entry)continue;
   let bytes;try{bytes=await OfflinePack.checked(await old.match(request),entry,crypto);}catch{continue;}
   try{await target.put(entry.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));await OfflinePack.checked(await target.match(entry.url),entry,crypto);}catch{failed=true;}
  }
  if(!failed)await caches.delete(PREVIOUS);
 }
 // Precache first 24 for new installs; failure does not prevent text-only app start.
 await OfflinePack.run({manifest:{...JESSY_AUDIO,entries:Object.fromEntries(Object.entries(JESSY_AUDIO.entries).slice(0,24))},base:scope.href,cache:target,download:true,concurrency:3}).catch(()=>{});
}
self.addEventListener('activate',e=>e.waitUntil(migrate().then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='dialect-offline-version')e.ports[0]?.postMessage({cache:CACHE});});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(e.request.headers.get('X-Dialect-Pack')==='1'&&byURL.has(url.href)){e.respondWith(fetch(e.request));return;}
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(e.request.mode==='navigate'){try{return await fetch(e.request);}catch{return (await cache.match(new URL('index.html',scope).href))||Response.error();}}
  const entry=byURL.get(url.href);
  if(entry){
   const cached=await cache.match(entry.url);
   if(cached){try{await OfflinePack.checked(cached.clone(),entry,crypto);return cached;}catch{}}
   const response=await fetch(e.request);
   if(response.status===200){try{const bytes=await OfflinePack.checked(response.clone(),entry,crypto);await cache.put(entry.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));}catch{}}
   return response;
  }
  return (await cache.match(e.request))||fetch(e.request);
 })());
});
