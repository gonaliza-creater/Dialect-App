'use strict';
const rows=globalThis.SENTENCES,$=id=>document.getElementById(id),synth=window.speechSynthesis;
const developerMode=new URLSearchParams(location.search).get('developer')==='1';
$('developerBatch').hidden=!developerMode;$('developerReference').hidden=!developerMode;$('packPanel').hidden=!developerMode;
const searchIndex=LessonSearch.create(rows);let pageNumber=0, matches=[], screen='home', lessonFrom='list';
const tileIcons={"전체":"📚","장소":"🚉","감정":"😊","상황":"🤝","지역별 교정":"🗺️","직업":"💼","취약 문장":"⭐","학습 기록":"📈","하위 분류 전체":"📚","식당":"🍽️","시장":"🧺","회사":"🏢","병원":"🏥","공항":"✈️","호텔":"🏨","약국":"💊","버스":"🚌","지하철":"🚇","마트":"🛒","카페":"☕","도서관":"📚","수영장":"🏊","미용실":"💇","우체국":"📮","기차역":"🚉","공원":"🌳","영화관":"🎬","박물관":"🏛️","빵집":"🥐","신발가게":"👟","주차장":"🅿️","세탁소":"🧺","은행":"🏦","편의점":"🏪","학교":"🏫","공연장":"🎤","서점":"📖","주유소":"⛽","안경점":"👓","미술관":"🖼️","택시":"🚕","극장":"🎭","전시관":"🖼️","꽃집":"💐","놀람":"😲","걱정":"😟","기쁨":"😄","서운함":"😔","희망":"🌈","안도":"😮‍💨","긴장":"😬","아쉬움":"🥺","슬픔":"😢","그리움":"💌","설렘":"💓","답답함":"😣","후회":"😞","부끄러움":"😊","화남":"😠","감동":"🥹","외로움":"🌙","당황":"😳","자신감":"💪","부담":"😥","감사":"🙏","속상함":"😢","미안함":"🙇","편안함":"😌","궁금함":"🤔","감격":"😭","뿌듯함":"😎","호기심":"🔍","평온":"🌿","일상":"🏠","인사":"👋","부탁":"🤲","전화":"📞","약속":"📅","사과":"🙇","길 묻기":"🧭","식사":"🍚","집안일":"🧹","운동":"🏃","쇼핑":"🛍️","가족":"👨‍👩‍👧","날씨":"⛅","건강":"🩺","여행":"🧳","교통":"🚗","휴식":"🛋️","이웃":"🏘️","모임":"🫂","분실물":"🔎","약속 변경":"🗓️","이웃과 인사":"👋","음식 준비":"🍳","집안 정리":"🧺","전화 통화":"📱","대중교통 이용":"🚏","날씨 변화":"🌦️","부탁과 거절":"🙅","경상도":"⛰️","전라도":"🌾","충청도":"🌄","제주도":"🏝️","서비스직":"🙋","교육":"👩‍🏫","의료":"🩺","운송":"🚚","요리":"🍳","미용":"💇","소방":"🚒","도서관 사서":"📚","수리":"🛠️","사진":"📷","간호":"👩‍⚕️","우편":"✉️","제빵":"🍞","음악":"🎵","운동 지도":"🏋️","환경미화":"🧹","원예":"🪴","안경사":"👓","재봉":"🪡","목수":"🪚","반려동물 미용":"🐩","박물관 해설":"🏛️","제빵사":"🥐","사진가":"📸","정원사":"🌻","사서":"📖","정비사":"🔧","조리사":"👨‍🍳","재봉사":"🧵","수의사":"🐾","우편집배원":"📬"};
function get(k,def={}){try{return JSON.parse(localStorage.getItem(k))??def;}catch{return def;}}
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}
const profile='female'; // legacy storage namespace; not a public gender selection
let saved=get('saved'),history=get('dialect.pitchHistory.v014'),current=0,cat='전체',busy=false,recording=null,requestStop=null,playURL=null,ctx=null;const refStore=References.create(),refs=new Map();let sharedReference=null;let metadata={},storageReady=false,packState='unchecked';
const sourceLabel=r=>r.source==='recording'?'직접 녹음':r.source==='batch'?'일괄 파일 등록':'파일 등록';
function refreshCoverage(){const c=ReferenceBatch.coverage(rows,metadata);$('batchCoverage').textContent=`여성형 ${c.female}/${c.total} · 남성형 ${c.male}/${c.total} · 남녀 모두 ${c.both}/${c.total} (등록 수, 음성 검증 수 아님)`+(!storageReady?' · 영구 저장 미지원':'');$('batchImport').disabled=busy||!storageReady||!$('batchFiles').files.length;}
const legacyHistory={'0.4':get('dialect.pitchHistory.v04'),'0.3':get('dialect.pitchHistory.v03'),'0.2':get('dialect.pitchHistory')};
function evaluationMetadata(){const m={...metadata};for(const row of rows){const b=VoiceProfile.embedded(row);if(b?.verifiedStandard)m[References.key(row.id,profile)]={revision:b.sha256,source:'embedded'};}return m;}
let historyView=PitchHistory.index(rows,{'0.14':history,...legacyHistory},evaluationMetadata());
const activeHistory=(id,p)=>historyView.active(id,p);
function renderHistory(){const records=allRecords(rows[current].id),panel=$('historyPanel'),items=$('historyRecords');items.replaceChildren();panel.hidden=!records.length;for(const r of records){const li=document.createElement('li');const label=document.createElement('strong');label.textContent=r.current?'현재 기준 음원':`이전 기록${r.legacyMale?' (구 남성형)':''} · v${r.version} · ${r.revision?r.revision.slice(0,12):'음원 버전 미기록'}`;const summary=document.createElement('p');summary.className='hint';summary.textContent=`첫 ${r.first}점 · 최근 ${r.last}점 · 최고 ${r.best}점 · ${r.attempts}회`+(r.current?` · 첫 기록 대비 ${r.last-r.first>0?'+':''}${r.last-r.first}점`:'');li.append(label,summary);items.append(li);}}
// Preserve old saved indices, but do not mix historical scores from different algorithms/voice types.
const key=()=>References.key(rows[current].id,profile);
const report=t=>{$('status').textContent=t;};
function selectedVoice(){return VoiceProfile.select(synth?.getVoices()||[]);}
function bundled(){return VoiceProfile.embedded(rows[current]);}
function allRecords(id){return [...historyView.forSentence(id,profile),...historyView.forSentence(id,'male').map(r=>({...r,current:false,legacyMale:true}))];}
function refreshVoices(){if(!$('lesson').hidden)refreshRef();}
function refreshRef(){const r=refs.get(key()),b=bundled();$('refState').textContent=b?(b.verifiedStandard?'내장 검수 음원 · 듣기와 억양 비교에 동일 파일 사용':'내장 AI 합성 음원 · WAV 유사도 연습용'):developerMode&&r?'개발용 등록 음원 · 듣기 전용':selectedVoice().voice?'기기 한국어 TTS · 듣기 전용 (파일 추출 불가)':'내장 음원 미등록 · 기기 음성 확인 중 또는 미지원';$('clearRef').disabled=busy||!r;}
async function loadCurrent(){lock(true);const k=key();try{if(storageReady){refs.clear();const r=await refStore.get(k);if(r){refs.set(k,r);metadata[k]={revision:r.revision,source:r.source,updatedAt:r.updatedAt};}else delete metadata[k];list();}}catch(e){delete metadata[k];refs.delete(k);list();report('기준 음원 불러오기 실패: '+e.message);}finally{lock(false);}}
async function storeReference(k,blob,pitch,source){const r={blob,pitch,pitchVersion:Pitch.VERSION,source,revision:await References.revision(blob),updatedAt:new Date().toISOString()};if(storageReady)await refStore.save(k,r);refs.set(k,r);metadata[k]={revision:r.revision,source:r.source,updatedAt:r.updatedAt};refreshRef();refreshCoverage();list();}
function resetResult(){$('graph').hidden=true;$('graphLegend').hidden=true;$('rhythmGraph').hidden=true;$('rhythmLegend').hidden=true;$('transcript').textContent='';$('retryHint').textContent='';$('result').textContent='';$('graph').getContext('2d').clearRect(0,0,560,180);$('play').hidden=true;report('');}
function lock(v){busy=v;for(const id of ['batchManifest','batchFiles','listen','record','ref','refFile','speed','auto','next','voiceSearch','packCheck','search','subcategory','save','back','updateApp'])$(id).disabled=v;$('nav').querySelectorAll('button').forEach(b=>b.disabled=v);$('subnav').querySelectorAll('button').forEach(b=>b.disabled=v);$('items').querySelectorAll('button').forEach(b=>b.disabled=v);refreshRef();refreshCoverage();refreshPager();$('packInstall').disabled=v||packState!=='downloadable'||typeof SR?.install!=='function';if(!v)applyPendingRelease();}
function initializeVoice(){refreshVoices();resetResult();list();loadCurrent();}
if(synth){synth.addEventListener('voiceschanged',refreshVoices);}
function refreshPager(){const p=LessonSearch.page(matches,pageNumber);$('prevPage').disabled=busy||p.number===0;$('nextPage').disabled=busy||p.number>=p.pages-1;$('next').disabled=busy||!p.total; $('pager').hidden=screen!=='list'||p.pages===1;}
function list(reset=false){if(reset===true)pageNumber=0;historyView=PitchHistory.index(rows,{'0.14':history,...legacyHistory},evaluationMetadata());renderHistory();matches=searchIndex.find({query:$('search').value,category:cat,subcategory:$('subcategory').value,saved:i=>!!saved[i],history:id=>allRecords(id).length>0});const p=LessonSearch.page(matches,pageNumber);pageNumber=p.number;$('items').replaceChildren();const fragment=document.createDocumentFragment();for(const i of p.items){const r=rows[i],record=activeHistory(r.id,profile),b=document.createElement('button');b.disabled=busy;const label=document.createElement('span'),sentence=document.createElement('span'),meta=document.createElement('small'),arrow=document.createElement('span');sentence.className='sentence';sentence.textContent=r.text;meta.className='sentence-meta';meta.textContent=r.category+' · '+r.subcategory+(record?' · 억양 최고 '+record.best+'점':allRecords(r.id).length?' · 이전 기록 있음':'');arrow.className='chevron';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');label.append(sentence,meta);b.append(label,arrow);b.onclick=()=>open(i);fragment.append(b);}$('items').append(fragment);if(!p.total)$('items').textContent='해당 문장이 없습니다.';$('resultCount').textContent=p.total?`${$('search').value.trim()?'검색 결과':'문장'} ${p.total.toLocaleString('ko-KR')}개 · ${p.number*50+1}–${p.number*50+p.items.length}번째`:'문장 0개';$('pageLabel').textContent=`${p.number+1} / ${p.pages}`;renderBrowse();refreshPager();}
function createTile(name,handler){const b=document.createElement('button'),icon=document.createElement('span'),label=document.createElement('span');b.className='tile';icon.className='tile-icon';icon.textContent=tileIcons[name]||'💬';icon.setAttribute('aria-hidden','true');label.className='tile-label';label.textContent=name;b.append(icon,label);b.setAttribute('aria-label',name);b.disabled=busy;b.onclick=()=>{if(!busy)handler();};return b;}
function renderBrowse(){const searching=!!$('search').value.trim();$('nav').hidden=screen!=='home';$('subnav').hidden=screen!=='sub';$('items').hidden=screen!=='list';$('resultCount').hidden=screen!=='list';$('lesson').hidden=screen!=='lesson';$('back').hidden=screen==='home';$('trail').textContent=screen==='home'?'카테고리':screen==='sub'?cat:screen==='lesson'?rows[current].category+' · '+rows[current].subcategory:searching?'검색 결과':cat+($('subcategory').value?' · '+$('subcategory').value:'');}
function selectCategory(c){cat=c;const sub=$('subcategory');sub.replaceChildren(new Option('하위 분류 전체',''));const names=searchIndex.subcategories(c);for(const name of names)sub.add(new Option(name,name));sub.value='';sub.parentElement.hidden=true;$('subnav').replaceChildren();const choose=name=>{sub.value=name;screen='list';list(true);};$('subnav').append(createTile('하위 분류 전체',()=>choose('')));for(const name of names)$('subnav').append(createTile(name,()=>choose(name)));screen=$('search').value.trim()||['전체','취약 문장','학습 기록'].includes(c)||!names.length?'list':'sub';list(true);}
function goHome(){screen='home';cat='전체';$('search').value='';$('subcategory').value='';list(true);applyPendingRelease();}
function goBack(){if(busy)return;if(screen==='lesson'){screen=lessonFrom;list();applyPendingRelease();}else if(screen==='list'&&!$('search').value.trim()&&!['전체','취약 문장','학습 기록'].includes(cat)&&searchIndex.subcategories(cat).length){screen='sub';list(true);}else if(screen!=='home')goHome();else showExitDialog();}
$('back').onclick=goBack;
// A PWA needs a same-document history entry for Android's system Back.
const navHistory=window.history;
const navKey='dialectBackGuardV1';
let leavingApp=false;
const exitDialog=document.createElement('dialog');
exitDialog.setAttribute('aria-label','앱 종료 확인');
exitDialog.style.cssText='background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:20px;width:min(320px,85vw)';
const exitText=document.createElement('p');exitText.textContent='앱을 종료하시겠습니까?';
const exitActions=document.createElement('div');exitActions.className='action-row';
const stayButton=document.createElement('button');stayButton.type='button';stayButton.textContent='취소';stayButton.autofocus=true;
const exitButton=document.createElement('button');exitButton.type='button';exitButton.textContent='종료';exitButton.className='primary';
exitActions.append(stayButton,exitButton);exitDialog.append(exitText,exitActions);document.body.append(exitDialog);
function showExitDialog(){if(!exitDialog.open)exitDialog.showModal();}
stayButton.onclick=()=>exitDialog.close();
function armBackGuard(){
 if(navHistory.state?.[navKey]==='guard')return;
 navHistory.replaceState({...navHistory.state,[navKey]:'base'},'');
 navHistory.pushState({...navHistory.state,[navKey]:'guard'},'');
}
exitButton.onclick=()=>{
 exitDialog.close();leavingApp=true;
 // Browser-hosted PWAs cannot reliably close their own OS window.
 // Release the guard so native Back can leave if window.close is disallowed.
 window.close();
 if(navHistory.state?.[navKey]==='guard')navHistory.back();
};
window.addEventListener('popstate',()=>{
 if(leavingApp){leavingApp=false;return;}
 armBackGuard();
 if(exitDialog.open){exitDialog.close();return;}
 goBack();
});
window.addEventListener('pageshow',()=>{if(!leavingApp)armBackGuard();});
document.addEventListener('pointerdown',()=>{if(!leavingApp)armBackGuard();},{capture:true});
document.addEventListener('keydown',()=>{if(!leavingApp)armBackGuard();},{capture:true});
armBackGuard();
const theme=$('themeSelect');const themes=['dark','navy','green'];function applyTheme(v){if(document.documentElement)document.documentElement.setAttribute('data-theme',v);theme.value=v;}const initialTheme=get('dialect.theme','dark');applyTheme(themes.includes(initialTheme)?initialTheme:'dark');theme.onchange=()=>{if(themes.includes(theme.value)){applyTheme(theme.value);put('dialect.theme',theme.value);}};
$('prevPage').onclick=()=>{if(!busy){pageNumber--;list();}};$('nextPage').onclick=()=>{if(!busy){pageNumber++;list();}};$('subcategory').onchange=()=>list(true);
function renderPronunciation(row){const notes=PronunciationGuide.forSentence(row),panel=$('pronunciationGuide'),list=$('pronunciationNotes');list.replaceChildren();panel.hidden=!notes.length;panel.open=false;for(const note of notes){const li=document.createElement('li');const strong=document.createElement('strong');strong.textContent=note.written+' → ['+note.reading+']';const detail=document.createElement('p');detail.className='hint';detail.textContent=note.explanation+' (제'+note.articles.join('·제')+'항)';li.append(strong,detail);list.append(li);}}
function open(i){if(busy)return;if(screen!=='lesson')lessonFrom=screen==='list'?'list':'home';screen='lesson';renderBrowse();if(current!==i)sharedReference=null;current=i;$('lesson').hidden=false;$('tag').textContent=rows[i].category+' · '+rows[i].subcategory;$('target').textContent=rows[i].text;$('dialect').textContent=rows[i].dialect?'교정 전 참고 표현: '+rows[i].dialect:'';$('dialect').hidden=!rows[i].dialect;renderPronunciation(rows[i]);renderHistory();$('historyPanel').open=false;resetResult();refreshRef();$('save').textContent=saved[i]?'★ 저장 해제':'☆ 취약 문장 저장';loadCurrent();$('lesson').scrollIntoView({behavior:'smooth'});}
for(const c of ['장소','상황','감정','지역별 교정','직업','전체','취약 문장','학습 기록'])$('nav').append(createTile(c,()=>selectCategory(c)));renderBrowse();
$('search').oninput=()=>{if(busy)return;if($('search').value.trim())selectCategory('전체');else goHome();};$('next').onclick=()=>{const i=LessonSearch.next(matches,current);if(i!==null){pageNumber=Math.floor(matches.indexOf(i)/50);list();open(i);}};$('save').onclick=()=>{saved[current]=!saved[current];put('saved',saved);$('save').textContent=saved[current]?'★ 저장 해제':'☆ 취약 문장 저장';list();};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function showPack(result){packState=result.state;const needsSetup=['downloadable','downloading'].includes(packState);$('packPanel').hidden=!developerMode&&!needsSetup;if(needsSetup)$('packDetails').open=true;const labels={unchecked:'아직 확인하지 않았습니다.',available:'한국어 기기 내 음성 인식 팩 사용 가능',downloadable:'한국어 팩 설치 가능 · 아래 버튼을 누르세요.',downloading:'한국어 팩 다운로드 중 · 잠시 후 상태를 다시 확인하세요.',unavailable:'이 기기 또는 브라우저에서는 한국어 팩을 지원하지 않습니다.',unsupported:'기기 내 음성 인식 API를 지원하지 않습니다.',unknown:'알 수 없는 팩 상태입니다.',failed:'설치되지 않았습니다. 상태를 다시 확인하세요.',error:'상태 확인 또는 설치 실패'};$('packStatus').textContent=(labels[packState]||labels.unknown)+(result.reason?' · '+result.reason:'');$('packInstall').disabled=busy||packState!=='downloadable'||typeof SR?.install!=='function';}
async function maybeShowPack(){try{showPack(await Utterance.packStatus(SR));}catch{}}
$('packCheck').onclick=async()=>{if(busy)return;lock(true);try{$('packStatus').textContent='한국어 팩 확인 중…';showPack(await Utterance.packStatus(SR));}finally{lock(false);}};
$('packInstall').onclick=async()=>{if(busy||packState!=='downloadable')return;lock(true);$('packStatus').textContent='한국어 팩 설치 요청 중…';try{showPack(await Utterance.installPack(SR));}finally{lock(false);$('packInstall').disabled=packState!=='downloadable'||typeof SR?.install!=='function';}};
$('voiceSearch').onclick=async()=>{if(busy)return;lock(true);$('voiceSearchStatus').textContent='기기 내 음성 검색 준비 중… 말씀하세요.';try{const result=await Utterance.searchSpeech(SR);if(result.transcript){$('search').value=result.transcript;selectCategory('전체');$('voiceSearchStatus').textContent='음성 검색 완료';}else {await maybeShowPack();$('voiceSearchStatus').textContent=packState==='downloadable'?'음성 검색을 하려면 한국어 음성 준비가 필요합니다.':'음성 검색을 이용할 수 없습니다. 문장을 직접 입력하세요.';}}catch(e){$('voiceSearchStatus').textContent='음성 검색 실패: '+e.message;}finally{lock(false);}};
function deadline(work,ms,message){let timer;return Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms);})]).finally(()=>clearTimeout(timer));}
// Playback and assessment share one actual clip, not two independent fetches.
function getSharedReference(row,b=VoiceProfile.embedded(row)){
 if(!b)return Promise.resolve(null);
 const identity=JSON.stringify([row.id,row.text,b.path,b.sha256,b.voice,b.verifiedStandard]);
 if(sharedReference?.identity===identity)return sharedReference.promise;
 const slot={identity};
 sharedReference=slot;
 slot.promise=deadline(async()=>{
  const response=await fetch(b.path);
  if(!response.ok)throw Error('HTTP '+response.status);
  const blob=await response.blob();
  if(!blob.size||blob.size>20*1024*1024)throw Error('기준 음원 파일 크기 오류');
  if(await References.revision(blob)!==b.sha256)throw Error('음원 파일 검증 실패');
  return {blob,revision:b.sha256,verifiedStandard:b.verifiedStandard===true,source:'embedded'};
 },12000,'기준 음원 다운로드 또는 확인 시간 초과').catch(e=>{if(sharedReference===slot)sharedReference=null;throw e;});
 return slot.promise;
}
function finishRecognition(recognizer){return deadline(()=>recognizer?recognizer.finish():{transcript:'',reason:'인식기가 시작되지 않았습니다.'},6000,'음성 인식 응답 시간 초과').catch(e=>{try{recognizer?.cancel();}catch{}return {transcript:'',reason:e.message};});}
async function decode(blob,withFeatures=false){const AudioCtor=window.AudioContext||window.webkitAudioContext||globalThis.AudioContext;if(!AudioCtor)throw Error('이 기기는 음원 디코딩을 지원하지 않습니다.');ctx=ctx||new AudioCtor();const active=ctx;let a;try{a=await deadline(async()=>active.decodeAudioData(await blob.arrayBuffer()),12000,'녹음 파일 디코딩 시간 초과');}catch(e){if(ctx===active){ctx=null;try{Promise.resolve(active.close?.()).catch(()=>{});}catch{}}throw e;}if(a.duration>60)throw Error('60초 이하의 음원만 지원합니다.');const samples=a.getChannelData(0);let {contour,reason}=Pitch.analyze(samples,a.sampleRate),relaxed=false;if(withFeatures&&['too-little-voicing','sparse-voicing','duration-or-rate'].includes(reason)){const retry=Pitch.analyze(samples,a.sampleRate,true);if(!retry.reason){contour=retry.contour;reason=null;relaxed=true;}}const reasons={clipping:'녹음 음량이 너무 큽니다. 마이크에서 조금 떨어져 다시 녹음하세요.', 'too-little-voicing':'음성 구간이 너무 짧거나 불명확합니다. 문장 전체를 다시 말해 주세요.', 'sparse-voicing':'소음 또는 긴 내부 무음으로 억양을 확인하기 어렵습니다. 조용한 곳에서 다시 녹음하세요.', nonfinite:'손상된 음성 데이터입니다.'};if(reason)throw Error(reasons[reason]||'음원 길이 또는 형식이 지원되지 않습니다.');if(!withFeatures)return contour;let features=Acoustic.features(samples,a.sampleRate);if(!features){features=Acoustic.features(samples,a.sampleRate,true);relaxed=true;}if(features&&relaxed)features.relaxed=true;return {contour,features};}
$('batchFiles').onchange=()=>{refreshCoverage();$('batchStatus').textContent=$('batchFiles').files.length+'개 선택';$('batchResults').replaceChildren();};
$('batchManifest').onclick=()=>{if(busy)return;const url=URL.createObjectURL(new Blob([ReferenceBatch.manifest(rows,metadata)],{type:'text/tab-separated-values;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='reference-audio-list.tsv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('batchImport').onclick=async()=>{if(busy||!storageReady)return;const files=Array.from($('batchFiles').files);lock(true);$('batchResults').replaceChildren();try{metadata=await refStore.metadata();const entries=ReferenceBatch.plan(files,rows,metadata);const results=await ReferenceBatch.run(entries,{prepare:async blob=>({blob,pitch:await decode(blob),pitchVersion:Pitch.VERSION,source:'batch',revision:await References.revision(blob),updatedAt:new Date().toISOString()}),insert:(k,r)=>refStore.insertIfAbsent(k,r),onProgress:(n,total,r)=>{const li=document.createElement('li');li.textContent=r.name+' · '+r.reason;$('batchResults').append(li);$('batchStatus').textContent=`처리 중 ${n}/${total}`;}});const count=status=>results.filter(r=>r.status===status).length;$('batchStatus').textContent=`신규 ${count('added')}개 · 기존 보존 ${count('existing')}개 · 중복 ${count('duplicate')}개 · 잘못된 파일 ${count('invalid')}개 · 실패 ${count('failed')}개`;if(results.some(r=>r.status==='added'))resetResult();}catch(e){$('batchStatus').textContent='일괄 등록 오류: '+e.message;}finally{try{metadata=await refStore.metadata();refs.clear();const r=await refStore.get(key());if(r)refs.set(key(),r);list();}catch(e){refs.clear();$('batchStatus').textContent+=' / 등록 현황 재조회 실패: '+e.message;}$('batchFiles').value='';lock(false);}};
$('refFile').onchange=async()=>{const f=$('refFile').files[0];if(!f||busy)return;const k=key();lock(true);try{if(f.size>20*1024*1024)throw Error('20MB 이하의 음원만 지원합니다.');await storeReference(k,f,await decode(f),'file');resetResult();report('기준 음원 등록 완료. '+(storageReady?'기기에 저장했습니다.':'현재 세션에만 저장했습니다.')+' 음원 내용과 성별은 직접 확인해야 합니다.');}catch(e){report(e.message);}finally{$('refFile').value='';lock(false);}};
$('clearRef').onclick=async()=>{if(busy)return;const k=key();lock(true);try{if(storageReady)await refStore.remove(k);refs.delete(k);delete metadata[k];resetResult();list();report('기준 음원을 해제했습니다. 과거 점수는 별도 보존합니다.');}catch(e){report('기준 음원 해제 실패: '+e.message);}finally{lock(false);}};
let listenSession=null;
async function speak(signal){
 const {voice:v}=await VoiceProfile.waitForVoice(synth);
 if(signal.aborted)return;
 if(!v)throw Error('내장 한국어 음원이 아직 준비되지 않았고, 기기에서 한국어 TTS를 찾지 못했습니다.');
 return new Promise((resolve,reject)=>{
  const options=VoiceProfile.speechOptions(rows[current].text,$('speed').value);
  const u=new SpeechSynthesisUtterance(options.text);u.voice=v;u.lang=v.lang;u.rate=options.rate;u.pitch=options.pitch;
  let ended=false;const finish=e=>{if(ended)return;ended=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);u.onend=null;u.onerror=null;e?reject(e):resolve();};
  const cancel=()=>{finish();synth.cancel();};
  const timer=setTimeout(()=>{finish(Error('음성 재생 시간이 초과되었습니다.'));synth.cancel();},60000);
  u.onend=()=>finish();u.onerror=e=>finish(Error('TTS 재생 실패: '+e.error));
  signal.addEventListener('abort',cancel,{once:true});if(signal.aborted){cancel();return;}
  try{synth.cancel();synth.speak(u);}catch(e){finish(e);}
 });
}
function playAudio(url,revoke=false,signal){
 return new Promise((resolve,reject)=>{
  const a=new Audio(url);let ended=false;
  const finish=e=>{if(ended)return;ended=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);a.onended=null;a.onerror=null;a.pause();if(revoke)URL.revokeObjectURL(url);e?reject(e):resolve();};
  const cancel=()=>finish();const timer=setTimeout(()=>finish(Error('음원 재생 시간이 초과되었습니다.')),120000);
  a.playbackRate=Number($('speed').value);if('preservesPitch' in a)a.preservesPitch=true;
  a.onended=()=>finish();a.onerror=()=>finish(Error('음원 재생 실패'));
  signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted){cancel();return;}
  try{a.play().catch(finish);}catch(e){finish(e);}
 });
}
function playRef(r,signal){return playAudio(URL.createObjectURL(r.blob),true,signal);}
$('listen').onclick=async()=>{
 if(busy&&!listenSession)return;
 listenSession?.abort();
 const session=new AbortController();listenSession=session;
 lock(true);$('listen').disabled=false;resetResult();
 try{
  const r=refs.get(key()),b=bundled();report(b?'내장 AI 음원 재생 중…':'표준어 듣기 중…');
  if(b){const shared=await getSharedReference(rows[current],b);if(session.signal.aborted)return;await playRef(shared,session.signal);}
  else if(developerMode&&r)await playRef(r,session.signal);else await speak(session.signal);
  if(session.signal.aborted||listenSession!==session)return;
  if($('auto').checked){listenSession=null;$('listen').disabled=true;await start('user',true);return;}
  report('재생 완료. 다시 듣거나 따라 말하기를 눌러 주세요.');
 }catch(e){if(listenSession===session&&!session.signal.aborted)report(e.message);}
 finally{if(listenSession===session){listenSession=null;lock(false);}}
};
function draw(a,b){$('graph').hidden=false;$('graphLegend').hidden=false;$('graphLegend').textContent=a.length?'파랑: 기준 음성 / 주황: 내 음성':'주황: 내 음성의 상대 높낮이 (표준어 기준 비교 아님)';const c=$('graph').getContext('2d');c.clearRect(0,0,560,180);c.strokeStyle='#d2dceb';c.beginPath();c.moveTo(10,90);c.lineTo(550,90);c.stroke();const scale=Math.max(6,...a.map(Math.abs),...b.map(Math.abs));for(const [v,color] of [[a,'#3468d4'],[b,'#e78a36']]){c.strokeStyle=color;c.lineWidth=3;c.beginPath();Pitch.resample(v).forEach((n,i)=>{const x=10+i*540/47,y=90-n/scale*75;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}}
function drawRhythm(a,b){if(!a?.envelope?.length||!b?.envelope?.length)return;const canvas=$('rhythmGraph'),c=canvas.getContext('2d');canvas.hidden=false;$('rhythmLegend').hidden=false;c.clearRect(0,0,560,100);for(const [v,color] of [[a.envelope,'#3468d4'],[b.envelope,'#e78a36']]){c.strokeStyle=color;c.lineWidth=2;c.beginPath();v.forEach((n,i)=>{const x=10+540*i/Math.max(1,v.length-1),y=90-80*n;i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}}
async function start(mode,fromPlayback=false){if(busy&&!fromPlayback)return;lock(true);resetResult();let stream,recognizer;try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('마이크는 HTTPS 또는 localhost에서 지원됩니다.');stream=await navigator.mediaDevices.getUserMedia({audio:true});const prepared=mode==='user'?await Utterance.prepare(SR):null;if(mode==='user'&&!prepared?.recognition)void maybeShowPack();const rec=new MediaRecorder(stream),chunks=[],k=key(),idx=current;let timer,stopTimer,finished=false;recording=rec;rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};const fail=message=>{if(finished)return;finished=true;clearTimeout(timer);clearTimeout(stopTimer);try{recognizer?.cancel();}catch{}stream.getTracks().forEach(t=>t.stop());recording=null;requestStop=null;$('stop').disabled=true;report(message);lock(false);};
requestStop=()=>{if(finished||rec.state!=='recording')return;$('stop').disabled=true;report('녹음 종료 중… 분석을 준비합니다.');stopTimer=setTimeout(()=>fail('녹음 종료 응답 시간 초과. 다시 녹음해 주세요.'),8000);try{rec.stop();}catch(e){fail('녹음 종료 실패: '+e.message);}};
rec.onerror=()=>fail('녹음에 실패했습니다.');rec.onstop=async()=>{if(finished)return;finished=true;clearTimeout(timer);clearTimeout(stopTimer);recording=null;requestStop=null;$('stop').disabled=true;report('녹음 분석 중…');const recognitionResult=finishRecognition(recognizer);const textCheck=recognitionResult.then(recognized=>{stream.getTracks().forEach(t=>t.stop());if(mode!=='user')return {gate:'unavailable',recognized};const gate=Utterance.check(rows[idx].text,recognized?.transcript);$('transcript').textContent=recognized?.transcript?'인식된 문장: '+recognized.transcript+' · '+(gate==='match'?'문장 일치 확인 (발음 정확도 아님)':'문장 불일치 (인식 오류 가능)'):developerMode?'문장 일치 확인 불가 · '+(recognized?.reason||'인식 결과 없음')+' · 기준 WAV 비교는 문장 확인과 별개입니다.':'';if(gate==='mismatch')$('retryHint').textContent=Utterance.describeDifferences(rows[idx].text,recognized.transcript);return {gate,recognized};});try{const blob=new Blob(chunks,{type:rec.mimeType});if(!blob.size)throw Error('녹음된 음성이 없습니다.');if(playURL)URL.revokeObjectURL(playURL);playURL=URL.createObjectURL(blob);$('play').src=playURL;$('play').hidden=false;if(mode==='ref'){const p=await decode(blob);await storeReference(k,blob,p,'recording');report('기준 음성 직접 등록 완료. '+(storageReady?'기기에 저장했습니다.':'현재 세션에만 저장했습니다.')+' 표준어 여부는 직접 확인해 주세요.');return;}let p=[],userFeatures=null,pitchError='';try{const decoded=await decode(blob,true);p=decoded.contour;userFeatures=decoded.features;}catch(e){pitchError=e.message;}if(p.length)draw([],p);
$('result').textContent=p.length?'내 억양 분석 완료 · 기준 WAV 비교 중…':'억양 분석 불가: '+pitchError;
const b=VoiceProfile.embedded(rows[idx]);
if(!p.length){$('result').textContent+='\n5단계 평가 불가 · 다시 녹음해 주세요.';report('음성 품질 부족으로 점수는 보류합니다.');return;}
if(!b){$('result').textContent+='\n5단계 평가 불가 · 비교 음원 없음';report('비교할 내장 음원이 없어 점수는 보류합니다.');return;}
let r,referencePitch;try{r=await getSharedReference(rows[idx],b);if(!r.analysis)r.analysis=await decode(r.blob,true);referencePitch=r.analysis.contour;}catch(e){$('result').textContent+='\n5단계 평가 불가';report('기준 WAV 분석 실패: '+e.message);return;}
draw(referencePitch,p);
 drawRhythm(r.analysis.features,userFeatures);
 if(b.verifiedStandard!==true||r.verifiedStandard!==true)$('graphLegend').textContent+=' (AI 기준 음원)';
 report('WAV 비교 완료 · 한국어 인식 결과 확인 중…');
const {gate,recognized}=await textCheck;
const targetLength=Array.from(Utterance.normalize?.(rows[idx].text)||'').length,edits=gate==='mismatch'?Utterance.differences?.(rows[idx].text,recognized?.transcript):null;const nearMatch=gate==='mismatch'&&targetLength>=5&&Array.isArray(edits)&&edits.length>0&&edits.length<=Math.max(1,Math.floor(targetLength*.15));
// Hash-checked WAV similarity is available for practice; review gates history only.
 if(r.revision!==b.sha256){
  $('result').textContent='5단계 평가 불가';report('기준 음원 파일 검증 실패');return;
 }
 const reviewed=b.verifiedStandard===true&&r.verifiedStandard===true;
 if(gate==='mismatch'&&!nearMatch){
  $('result').textContent='5단계 평가 보류 · 다른 문장으로 인식되었습니다.';
  report('인식 오류 가능 · 같은 문장을 다시 녹음해 주세요.');return;
 }
 const recordEligible=reviewed&&gate==='match'&&!userFeatures?.relaxed&&!r.analysis.features?.relaxed;
 const score=Pitch.compare(referencePitch,p);if(score===null){$('result').textContent='5단계 평가 불가';report('평가 가능한 음성 구간이 부족합니다.');return;}
 const comparison=Acoustic.compare(r.analysis.features,userFeatures),assessment=Acoustic.practiceScores(score,comparison);
 if(assessment===null){$('result').textContent='5단계 평가 불가 · 소리 패턴 또는 리듬 분석 부족';report('비교 가능한 음성 특징이 부족해서 점수는 보류합니다.');return;}
const practice=assessment.total,l=Acoustic.level(practice),labels=['','다시 따라 해 봐요','기준 음성과 차이가 커요','조금만 더 연습해요','기준 음성과 비슷해요','기준 음성과 매우 비슷해요'];
const summary='음성 유사도 (연습용'+(reviewed?'':' · AI 기준')+')\n'+'★'.repeat(l)+'☆'.repeat(5-l)+'  '+l+'/5단계 · '+practice+'점 · '+labels[l]+'\n억양 '+assessment.intonation+'점 · 소리 패턴 '+assessment.sound+'점 · 리듬 '+assessment.rhythm+'점 · 속도 '+assessment.speed+'점';
$('result').textContent=summary;
const weakest=[['억양',assessment.intonation,'파란 그래프와 주황 그래프의 올라가고 내려가는 부분을 비교해 보세요.'],['소리 패턴',assessment.sound,'기준 음원을 다시 듣고 각 음절을 또렷하게 따라 말해 보세요.'],['리듬',assessment.rhythm,'끊어 읽는 위치와 강세를 맞춰 보세요.'],['속도',assessment.speed,comparison.userDuration>comparison.referenceDuration?'조금 더 자연스럽게 이어 말해 보세요.':'조금 더 천천히 문장 전체를 말해 보세요.']].sort((a,b)=>a[1]-b[1])[0];
$('retryHint').textContent=weakest[1]>=90?'잘 따라 했어요! 지금의 억양과 리듬을 유지해 보세요.':weakest[0]+' 연습: '+weakest[2];
if(gate==='mismatch')$('retryHint').textContent=(nearMatch?'일부 음절 인식 차이 · ': '문장 일치 미확인 · ')+'WAV 음성 유사도 참고 점수입니다. '+$('retryHint').textContent;
report(recordEligible?'억양 연습 기록 저장 완료.':'');
 if(!recordEligible)return;
 const hk=References.historyKey(k,r.revision);history[hk]=References.addScore(PitchHistory.valid(history[hk])?history[hk]:null,score);if(!put('dialect.pitchHistory.v014',history))report($('status').textContent+' · 저장 공간 오류: 점수는 현재 세션에만 유지됩니다.');if(score<70){saved[idx]=true;put('saved',saved);$('save').textContent='★ 저장 해제';}list();}catch(e){report(e.message);}finally{await textCheck;lock(false);}};rec.start();if(mode==='user')recognizer=Utterance.begin(prepared,stream.getAudioTracks()[0]);$('stop').disabled=false;report('녹음 중… 말을 마치면 녹음 종료를 누르세요.');timer=setTimeout(()=>requestStop?.(),30000);}catch(e){recognizer?.cancel();stream?.getTracks().forEach(t=>t.stop());recording=null;requestStop=null;report('마이크 사용 불가: '+e.message+' · 브라우저의 마이크 권한을 허용한 후 다시 눌러 주세요.');$('stop').disabled=true;lock(false);}}
$('ref').onclick=()=>start('ref');$('record').onclick=()=>start('user');$('stop').onclick=()=>requestStop?.();
async function init(){lock(true);try{metadata=await refStore.metadata();storageReady=true;$('storageNote').textContent='기준 음원은 이 기기에 저장됩니다. 앱 데이터 삭제 시 함께 지워집니다.';}catch(e){$('storageNote').textContent='영구 저장 불가: 현재 세션에만 유지합니다. '+e.message;}finally{lock(false);initializeVoice();}}
// Update the shell without clearing learning records or WAV storage.
const APP_RELEASE=48;
let pendingRelease=0,refreshing=false,releaseCheck=null,lastReleaseCheck=0;
function freshStart(version=APP_RELEASE){if(refreshing)return;refreshing=true;const next=new URL(location.href);next.searchParams.set('v',String(version).padStart(3,'0'));next.searchParams.set('refresh',Date.now().toString());location.replace(next.href);}
function applyPendingRelease(){
 if(pendingRelease<=APP_RELEASE||refreshing)return;
 // Never interrupt an utterance, a download, or an on-screen result.
 if(!busy&&screen!=='lesson'&&$('offlineCancel').disabled){
  // Limit retries if a CDN edge has advertised the new version before serving its shell.
  const marker='dialect.updateAttempt.'+pendingRelease;try{const previous=Number(sessionStorage.getItem(marker)||0);if(Date.now()-previous<30000)return;sessionStorage.setItem(marker,String(Date.now()));}catch{}
  freshStart(pendingRelease);
 }
 else $('updateApp').textContent='새 버전 준비 · 학습 후 자동 적용';
}
function queueRelease(version){if(Number.isSafeInteger(version)&&version>APP_RELEASE){pendingRelease=Math.max(pendingRelease,version);applyPendingRelease();}}
async function checkRelease(force=false){
 if(releaseCheck)return releaseCheck;
 if(!force&&Date.now()-lastReleaseCheck<10000)return;
 lastReleaseCheck=Date.now();
 releaseCheck=(async()=>{try{
  const url=new URL('./release.json',location.href);url.searchParams.set('check',Date.now().toString());
  const response=await fetch(url,{cache:'no-store'});if(!response.ok)return;
  const published=await response.json();queueRelease(published.version);
 }catch{}finally{releaseCheck=null;}})();return releaseCheck;
}
$('updateApp').onclick=()=>{if(!busy&&$('offlineCancel').disabled)freshStart(Math.max(APP_RELEASE,pendingRelease));else if(!busy)$('offlineStatus').textContent='음원 저장이 끝난 뒤 새로고침해 주세요.';};

init();
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 const service=navigator.serviceWorker;let registration=null;
 function activateWaiting(){registration?.waiting?.postMessage({type:'dialect-activate-update'});}
 function checkUpdate(force=false){checkRelease(force);activateWaiting();registration?.update().then(activateWaiting).catch(()=>{});applyPendingRelease();}
 service.addEventListener('controllerchange',()=>{checkUpdate(true);});
 service.addEventListener('message',e=>{if(e.data?.type==='dialect-release')queueRelease(e.data.version);});
 service.register('./sw.js',{updateViaCache:'none'}).then(reg=>{registration=reg;reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')activateWaiting();});});activateWaiting();checkUpdate(true);}).catch(()=>checkRelease(true));
 function resumed(){if(document.visibilityState!=='hidden')checkUpdate();}
 document.addEventListener('visibilitychange',resumed);
 window.addEventListener('pageshow',resumed);window.addEventListener('focus',resumed);window.addEventListener('online',()=>checkUpdate(true));
 setInterval(()=>{if(document.visibilityState==='visible')checkUpdate();},60000);
}
