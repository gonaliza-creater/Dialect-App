/* Local-only reference recordings, separated by sentence and voice profile. */
(function(root){
'use strict';
const DB='dialect-references', STORE='audio', META='metadata';
function key(id,profile){if(typeof id!=='string'||!id||!['female','male'].includes(profile))throw Error('잘못된 기준 음성 식별자');return `${id}:${profile}`;}
async function revision(blob,cryptoAPI=root.crypto){if(!cryptoAPI?.subtle)throw Error('음원 식별을 위해 HTTPS 또는 localhost가 필요합니다.');const hash=await cryptoAPI.subtle.digest('SHA-256',await blob.arrayBuffer());return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');}
function historyKey(k,rev){if(!/^[a-f0-9]{64}$/.test(rev))throw Error('잘못된 음원 버전');return `${k}:${rev}`;}
function addScore(old,score){if(!Number.isInteger(score)||score<0||score>100)throw Error('잘못된 점수');return {first:old?.first??score,last:score,best:Math.max(old?.best??0,score),attempts:(old?.attempts??0)+1};}
function openDB(factory){return new Promise((resolve,reject)=>{if(!factory)return reject(Error('이 환경에서는 기준 음원 영구 저장을 지원하지 않습니다.'));const req=factory.open(DB,1);let settled=false;req.onupgradeneeded=()=>{const d=req.result;d.createObjectStore(STORE);d.createObjectStore(META);};req.onsuccess=()=>{if(settled){req.result.close();return;}settled=true;resolve(req.result);};req.onerror=()=>{settled=true;reject(req.error||Error('기준 음원 저장소 열기 실패'));};req.onblocked=()=>{settled=true;reject(Error('다른 앱 탭을 닫고 다시 시도하세요.'));};});}
function transaction(db,stores,mode,action){return new Promise((resolve,reject)=>{const t=db.transaction(stores,mode);let result;const finish=v=>{result=v;};t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error||Error('기준 음원 저장 작업 취소'));t.onerror=()=>reject(t.error||Error('기준 음원 저장 작업 실패'));try{action(t,finish);}catch(e){try{t.abort();}catch{}reject(e);}});}
function create(factory=root.indexedDB){let opening;const db=()=>opening||(opening=openDB(factory).then(d=>{d.onversionchange=()=>{d.close();opening=null;};return d;}).catch(e=>{opening=null;throw e;}));return {
 async metadata(){return transaction(await db(),[META],'readonly',(t,done)=>{const all={};const r=t.objectStore(META).openCursor();r.onsuccess=()=>{const c=r.result;if(c){all[c.key]=c.value;c.continue();}else done(all);};});},
 async get(k){return transaction(await db(),[STORE],'readonly',(t,done)=>{const r=t.objectStore(STORE).get(k);r.onsuccess=()=>done(r.result??null);});},
 async save(k,record){return transaction(await db(),[STORE,META],'readwrite',t=>{t.objectStore(STORE).put(record,k);t.objectStore(META).put({revision:record.revision,source:record.source,updatedAt:record.updatedAt},k);});},
 async insertIfAbsent(k,record){return transaction(await db(),[STORE,META],'readwrite',(t,done)=>{const audio=t.objectStore(STORE),meta=t.objectStore(META);const r=audio.get(k);r.onsuccess=()=>{if(r.result!==undefined){done(false);return;}audio.add(record,k);meta.put({revision:record.revision,source:record.source,updatedAt:record.updatedAt},k);done(true);};});},
 async remove(k){return transaction(await db(),[STORE,META],'readwrite',t=>{t.objectStore(STORE).delete(k);t.objectStore(META).delete(k);});}
};}
const api={key,revision,historyKey,addScore,create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.References=api;
})(globalThis);
