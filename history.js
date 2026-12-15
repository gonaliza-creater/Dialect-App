'use strict';
// Read-only view of versioned pitch records. Never combine different algorithms or reference audio.
(function(root){
 const versions=['0.14','0.4','0.3','0.2'];
 function valid(r){return !!r&&['first','last','best'].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=100)&&Number.isSafeInteger(r.attempts)&&r.attempts>0&&r.best>=Math.max(r.first,r.last)&&(r.attempts!==1||(r.first===r.last&&r.last===r.best));}
 function index(rows,sources,metadata={}){
  const ids=new Set(rows.map(r=>r.id)), map=new Map();
  for(const version of versions){const source=sources[version];if(!source||typeof source!=='object'||Array.isArray(source))continue;
   for(const [key,record] of Object.entries(source)){
    const m=/^(s\d+):(female|male)(?::([a-f0-9]{64}))?$/.exec(key);
    if(!m||!ids.has(m[1])||!valid(record)||(version==='0.2'?!!m[3]:!m[3]))continue;
    const [,id,profile,revision]=m,k=`${id}:${profile}`,current=version==='0.14'&&metadata[k]?.revision===revision;
    const e={version,revision:revision||null,current,first:record.first,last:record.last,best:record.best,attempts:record.attempts};
    if(!map.has(k))map.set(k,[]);map.get(k).push(e);
   }
  }
  for(const records of map.values())records.sort((a,b)=>Number(b.current)-Number(a.current)||versions.indexOf(a.version)-versions.indexOf(b.version)||String(a.revision).localeCompare(String(b.revision)));
  return {forSentence:(id,profile)=>map.get(`${id}:${profile}`)||[],active:(id,profile)=>(map.get(`${id}:${profile}`)||[]).find(r=>r.current)||null};
 }
 const api={index,valid};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PitchHistory=api;
})(globalThis);
