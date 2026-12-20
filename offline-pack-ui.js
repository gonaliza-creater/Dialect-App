/* User-initiated offline pack controls; no learning data access. */
(function(){
'use strict';
const VERSION='dialect-coach-v041';
const $=id=>document.getElementById(id);
const check=$('offlineCheck'),download=$('offlineDownload'),cancel=$('offlineCancel'),status=$('offlineStatus'),progress=$('offlineProgress');
let busy=false,controller;
function update(p){progress.max=p.total;progress.value=p.verified;status.textContent=p.verified+'/'+p.total+'개 검증 · '+(p.bytes/1e6).toFixed(1)+' MB';}
function activeCache(){
 return new Promise((resolve,reject)=>{
  const sw=navigator.serviceWorker?.controller;if(!sw)return reject(Error('앱을 새로고침한 뒤 다시 시도하세요.'));
  const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('앱 업데이트를 확인하고 다시 시도하세요.'));},2500);
  channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();if(e.data?.cache!==VERSION||sw!==navigator.serviceWorker.controller)reject(Error('앱을 새로고침한 뒤 다시 시도하세요.'));else resolve(sw);};
  try{sw.postMessage({type:'dialect-offline-version'},[channel.port2]);}catch(e){clearTimeout(timer);channel.port1.close();reject(e);}
 });
}
async function start(save){
 if(busy)return;busy=true;check.disabled=download.disabled=true;cancel.disabled=false;controller=new AbortController();
 const changed=()=>controller.abort();navigator.serviceWorker?.addEventListener('controllerchange',changed);
 try{
  const sw=await activeCache();const cache=await caches.open(VERSION);
  if(sw!==navigator.serviceWorker.controller||controller.signal.aborted)throw Error('앱이 업데이트되었습니다.');
  status.textContent='음원 확인 중…';
  const work=async()=>OfflinePack.run({manifest:JESSY_AUDIO,base:location.href,cache,download:save,signal:controller.signal,onProgress:update,fetcher:(url,opts)=>fetch(url,{...opts,headers:{'X-Dialect-Pack':'1'}})});
  const r=navigator.locks?await navigator.locks.request(VERSION+'-pack',{ifAvailable:true},lock=>lock?work():null):await work();
  if(!r){status.textContent='다른 탭에서 음원을 확인하고 있습니다.';return;}
  update({total:r.total,verified:r.verified,bytes:r.bytes});
  status.textContent+=(r.complete?' · 전체 저장 확인':r.canceled?' · 중단됨, 다시 시도 가능':save?' · 일부 저장 실패, 다시 시도 가능':' · 일부 미저장');
 }catch(e){status.textContent='오프라인 저장 확인 실패: '+String(e.message||e);}
 finally{navigator.serviceWorker?.removeEventListener('controllerchange',changed);busy=false;check.disabled=download.disabled=false;cancel.disabled=true;controller=null;}
}
check.addEventListener('click',()=>start(false));download.addEventListener('click',()=>start(true));cancel.addEventListener('click',()=>controller?.abort());
})();
