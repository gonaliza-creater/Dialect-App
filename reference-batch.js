/* Local reference-audio batch mapping. No automatic claim of voice identity or accuracy. */
(function(root){
'use strict';
const MAX_FILES=200,MAX_BYTES=20*1024*1024;
const PROFILES=['female','male'];
function plan(files,rows,metadata={}){
 const validIds=new Set(rows.map(r=>r.id));
 const entries=Array.from(files,f=>{
  const match=/^([a-z0-9_-]+)\.(female|male)\.(wav|mp3|m4a|ogg|webm|flac|aac)$/i.exec(f.name||'');
  if(!match||!validIds.has(match[1]))return {file:f,status:'invalid',reason:'문장 ID·음성 유형·확장자 확인'};
  return {file:f,key:`${match[1]}:${match[2].toLowerCase()}`,status:'ready'};
 });
 if(entries.length>MAX_FILES)throw Error(`한 번에 최대 ${MAX_FILES}개 파일을 등록할 수 있습니다.`);
 const counts=new Map();for(const e of entries)if(e.key)counts.set(e.key,(counts.get(e.key)||0)+1);
 for(const e of entries){if(!e.key)continue;
  if(counts.get(e.key)>1){e.status='duplicate';e.reason='같은 문장·음성 유형의 파일이 여러 개';}
  else if(Object.hasOwn(metadata,e.key)){e.status='existing';e.reason='기존 음원 보존';}
  else if(!Number.isFinite(e.file.size)||e.file.size<=0||e.file.size>MAX_BYTES){e.status='invalid';e.reason='빈 파일 또는 20MB 초과';}
 }
 return entries;
}
function coverage(rows,metadata={}){const out={female:0,male:0,both:0,total:rows.length};for(const r of rows){const f=Object.hasOwn(metadata,`${r.id}:female`),m=Object.hasOwn(metadata,`${r.id}:male`);if(f)out.female++;if(m)out.male++;if(f&&m)out.both++;}return out;}
function manifest(rows,metadata={}){const clean=s=>String(s??'').replace(/[\t\r\n]/g,' ');const lines=['문장 ID\t음성 유형\t추천 파일명\t등록 여부\t표준어 문장'];for(const r of rows)for(const p of PROFILES)lines.push([r.id,p,`${r.id}.${p}.wav`,Object.hasOwn(metadata,`${r.id}:${p}`)?'등록':'미등록',r.text].map(clean).join('\t'));return '\uFEFF'+lines.join('\r\n')+'\r\n';}
async function run(entries,{prepare,insert,onProgress=()=>{}}){const results=[];for(const e of entries){let result={name:e.file.name,key:e.key,status:e.status,reason:e.reason};if(e.status==='ready'){try{const record=await prepare(e.file);const added=await insert(e.key,record);result.status=added?'added':'existing';result.reason=added?'등록 완료 (음성 내용·성별 미검증)':'기존 음원 보존';}catch(err){result.status='failed';result.reason=err?.message||String(err);}}results.push(result);onProgress(results.length,entries.length,result);}return results;}
const api={plan,coverage,manifest,run,MAX_FILES,MAX_BYTES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ReferenceBatch=api;
})(globalThis);
