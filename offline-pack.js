/* Offline audio pack candidate. Original project code, no external dependencies.
 * Only public manifest WAV assets; does not read/write learning records or approvals. */
(function(root){
'use strict';
const MAX=20*1024*1024;
function plan(manifest,base){
 if(manifest?.format!==1||manifest.rightsConfirmed!==true||!manifest.entries||typeof manifest.entries!=='object')throw Error('Unverified audio manifest');
 const items=Object.entries(manifest.entries);
 if(!items.length||items.length>10000)throw Error('Invalid corpus size');
 const scope=new URL('./',base);
 if(!['https:','http:'].includes(scope.protocol))throw Error('Invalid origin');
 return items.map(([id,v])=>{
  if(!/^s(?:\d{3}|[1-9]\d{3}|10000)$/.test(id)||id==='s000'||v?.path!=='audio/'+id+'.wav'||!/^[a-f0-9]{64}$/.test(v?.sha256||''))throw Error('Invalid manifest entry: '+id);
  return Object.freeze({id,url:new URL(v.path,scope).href,sha256:v.sha256});
 });
}
async function checked(response,entry,cryptoAPI){
 if(!response||response.status!==200)throw Error('Missing or partial WAV');
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength<44||bytes.byteLength>MAX)throw Error('Invalid WAV size');
 const b=new Uint8Array(bytes);
 if(String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,12))!=='WAVE')throw Error('Invalid WAV header');
 const hash=Array.from(new Uint8Array(await cryptoAPI.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==entry.sha256)throw Error('WAV SHA-256 mismatch');
 return bytes;
}
async function run({manifest,base,cache,fetcher=root.fetch?.bind(root),cryptoAPI=root.crypto,signal,onProgress=()=>{},download=true,concurrency=4,timeoutMs=20000}){
 const entries=plan(manifest,base);
 if(!cache||!cryptoAPI?.subtle||download&&!fetcher)throw Error('Offline storage unavailable');
 if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8||!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error('Invalid limits');
 const results=new Array(entries.length);let next=0,processed=0,verified=0,bytes=0;
 const canceled=()=>signal?.aborted===true;
 async function one(entry){
  if(canceled())return {id:entry.id,status:'canceled'};
  let cached=await cache.match(entry.url);
  if(cached){
   try{const b=await checked(cached,entry,cryptoAPI);return {id:entry.id,status:'verified',source:'cache',bytes:b.byteLength};}
   catch(e){if(!download)return {id:entry.id,status:'invalid',reason:e.message};if(canceled())return {id:entry.id,status:'canceled'};/* Replace invalid cached bytes only after successful download. */}
  }
  if(!download)return {id:entry.id,status:'missing'};
  if(canceled())return {id:entry.id,status:'canceled'};
  const controller=new AbortController();
  const abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  if(canceled())abort();
  const timer=setTimeout(abort,timeoutMs);
  try{
   const response=await fetcher(entry.url,{signal:controller.signal,cache:'reload'});
   let b;
   try{b=await checked(response,entry,cryptoAPI);}
   catch(e){throw e;}
   if(controller.signal.aborted)throw Error('Download interrupted');
   await cache.put(entry.url,new Response(b,{headers:{'Content-Type':'audio/wav'}}));
   const stored=await checked(await cache.match(entry.url),entry,cryptoAPI);
   return {id:entry.id,status:'verified',source:'download',bytes:stored.byteLength};
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }
 async function worker(){
  while(!canceled()&&next<entries.length){
   const i=next++,entry=entries[i];
   let result;
   try{result=await one(entry);}catch(e){result={id:entry.id,status:canceled()?'canceled':'failed',reason:String(e?.message||e)};}
   results[i]=result;processed++;
   if(result.status==='verified'){verified++;bytes+=result.bytes;}
   onProgress({processed,verified,total:entries.length,bytes,last:result});
  }
 }
 await Promise.all(Array.from({length:Math.min(concurrency,entries.length)},worker));
 for(let i=0;i<entries.length;i++)if(!results[i])results[i]={id:entries[i].id,status:'canceled'};
 return {total:entries.length,verified,bytes,complete:verified===entries.length&&!canceled(),canceled:canceled(),results};
}
const api={plan,run,checked};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.OfflinePack=api;
})(globalThis);
