/* Local speech recognition is a text-consistency gate, never a phoneme score. */
(function(root){
'use strict';
function normalize(text){return String(text??'').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,'');}
function check(target,transcript){const a=normalize(target),b=normalize(transcript);return !a||!b?'unavailable':a===b?'match':'mismatch';}
/* Text-only syllable edit alignment. This cannot identify acoustic mispronunciation. */
function differences(target,transcript){
 const a=Array.from(normalize(target)),b=Array.from(normalize(transcript));
 if(!a.length||!b.length||a.length>256||b.length>256)return null;
 const n=a.length,m=b.length,dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=0;i<=n;i++)dp[i][0]=i;for(let j=0;j<=m;j++)dp[0][j]=j;
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 let i=n,j=m,out=[];while(i||j){
  if(i&&j&&a[i-1]===b[j-1]&&dp[i][j]===dp[i-1][j-1]){i--;j--;continue;}
  if(i&&j&&dp[i][j]===dp[i-1][j-1]+1){out.push({type:'substitute',expected:a[i-1],recognized:b[j-1],position:i});i--;j--;}
  else if(i&&dp[i][j]===dp[i-1][j]+1){out.push({type:'missing',expected:a[i-1],recognized:'',position:i});i--;}
  else{out.push({type:'extra',expected:'',recognized:b[j-1],position:i});j--;}
 }return out.reverse();
}
function describeDifferences(target,transcript){const d=differences(target,transcript);if(!d||!d.length)return '';return '인식 텍스트 차이 (발음 오류 판정 아님): '+d.slice(0,5).map(x=>x.type==='substitute'?`「${x.expected}」→「${x.recognized}」`:x.type==='missing'?`「${x.expected}」 미인식`:`「${x.recognized}」 추가 인식`).join(' · ')+(d.length>5?` 외 ${d.length-5}개`:'')+'. 다시 듣고 따라 말해 보세요.';}
function withTimeout(p,ms){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('시간 초과')),ms);})]).finally(()=>clearTimeout(t));}
const PACK_OPTIONS=()=>({langs:['ko-KR'],processLocally:true});
async function packStatus(SR,ms=3000){
 if(typeof SR!=='function'||typeof SR.available!=='function')return {state:'unsupported'};
 try{const r=new SR();if(!('processLocally' in r))return {state:'unsupported'};r.processLocally=true;if(r.processLocally!==true)return {state:'unsupported'};
 const state=await withTimeout(Promise.resolve(SR.available(PACK_OPTIONS())),ms);
 return {state:['available','downloadable','downloading','unavailable'].includes(state)?state:'unknown'};
 }catch(e){return {state:'error',reason:e.message};}
}
/* Must be invoked directly by the user's install click, before any await. */
async function installPack(SR,ms=120000){
 if(typeof SR!=='function'||typeof SR.install!=='function')return {state:'unsupported'};
 try{const r=new SR();if(!('processLocally' in r))return {state:'unsupported'};r.processLocally=true;if(r.processLocally!==true)return {state:'unsupported'};
 const installed=await withTimeout(Promise.resolve(SR.install(PACK_OPTIONS())),ms);
 if(installed!==true)return {state:'failed'};
 return await packStatus(SR);
 }catch(e){return {state:'error',reason:e.message};}
}
/* One-shot search; never fall back to server recognition. No speech retained. */
async function searchSpeech(SR,ms=15000){
 const p=await prepare(SR);if(!p.recognition)return {transcript:'',reason:p.reason};
 const r=p.recognition;r.continuous=false;
 return new Promise(resolve=>{let done=false,timer;function finish(transcript='',reason=''){if(done)return;done=true;clearTimeout(timer);resolve({transcript,reason});}
 r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const item=e.results[i];if(item.isFinal&&item[0]?.transcript?.trim()){finish(item[0].transcript.trim());try{r.stop();}catch{}return;}}};
 r.onerror=e=>finish('','음성 검색 실패: '+(e.error||'unknown'));r.onend=()=>finish('','검색할 음성을 인식하지 못했습니다.');
 timer=setTimeout(()=>{finish('','음성 검색 시간 초과');try{r.abort();}catch{}},ms);
 try{r.start();}catch(e){finish('','음성 검색 시작 실패: '+e.message);}
 });
}
async function prepare(SR,ms=3000){
 if(typeof SR!=='function'||typeof SR.available!=='function')return {reason:'기기 내 음성 인식 미지원'};
 try{const r=new SR();if(!('processLocally' in r))return {reason:'기기 내 처리 옵션 미지원'};r.processLocally=true;if(r.processLocally!==true)return {reason:'기기 내 처리 설정 실패'};
 const available=await withTimeout(Promise.resolve(SR.available(PACK_OPTIONS())),ms);if(available!=='available')return {reason:'한국어 기기 내 음성 인식 팩 사용 불가 ('+available+')'};
 r.lang='ko-KR';r.continuous=true;r.interimResults=false;r.maxAlternatives=1;return {recognition:r};}catch(e){return {reason:'기기 내 음성 인식 준비 실패: '+e.message};}
}
function begin(prepared,track,timeoutMs=4000){
 const r=prepared?.recognition;if(!r)return {finish:async()=>({transcript:'',reason:prepared?.reason||'인식 미지원'}),cancel(){}};
 let settled=false,timer,resolve,segments=new Map();const result=new Promise(res=>resolve=res);
 function settle(reason=''){if(settled)return;settled=true;clearTimeout(timer);resolve({transcript:reason?'':[...segments].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join(' ').trim(),reason});}
 r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const item=e.results[i];if(item.isFinal&&item[0]?.transcript)segments.set(i,item[0].transcript);}};
 r.onerror=e=>settle('기기 내 음성 인식 실패: '+(e.error||'unknown'));
 r.onend=()=>settle(segments.size?'':'기기 내 음성 인식 결과 없음');
 try{if(!track||track.kind!=='audio'||track.readyState!=='live')throw Error('녹음 트랙 없음');try{r.start(track);}catch(e){
  // Some local engines support microphone input but not the audio-track overload.
  // Never retry permissions, invalid state or network errors; never enable cloud ASR.
  if(!(e instanceof TypeError||e.name==='TypeError'||e.name==='NotSupportedError')||r.processLocally!==true)throw e;
  r.start();
 }}catch(e){settle('음성 인식 시작 실패: '+e.message);}
 return {finish(){if(!settled){timer=setTimeout(()=>{settle('음성 인식 응답 시간 초과');try{r.abort();}catch{}},timeoutMs);try{r.stop();}catch(e){settle('음성 인식 종료 실패: '+e.message);}}return result;},cancel(){settle('음성 인식 취소');try{r.abort();}catch{}}};
}
const api={normalize,check,differences,describeDifferences,packStatus,installPack,searchSpeech,prepare,begin};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Utterance=api;
})(globalThis);

