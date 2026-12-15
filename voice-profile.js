'use strict';
// Browser speech synthesis does not expose gender. Only use a documented
// Microsoft voice identifier or an explicit, unambiguous gender label.
// A single listening voice may use any Korean system voice; no gender guarantee.
// No external TTS API or credentials are used.
(function(root){
  const female=['heami','sunhi','jimin','seohyeon','soonbok','yujin'];
  const male=['injoon','bongjin','gookmin','hyunsu'];
  function gender(v){
    if(!/^ko(?:[-_]|$)/i.test(v?.lang||''))return null;
    const name=String(v.name||'').toLowerCase();
    const uri=String(v.voiceURI||'').toLowerCase();
    const hasFemale=/\b(?:female|woman|여성형?)\b/u.test(name)||/(?:^|[\s(/-])여성(?:형)?(?:$|[\s)/-])/u.test(name);
    const hasMale=/\b(?:male|man|남성형?)\b/u.test(name)||/(?:^|[\s(/-])남성(?:형)?(?:$|[\s)/-])/u.test(name);
    const names=[name,uri];
    const matches=id=>names.some(s=>new RegExp('(?:^microsoft\\s+'+id+'(?:\\b|$)|^ko-kr-'+id+'(?:neural|multilingualneural|:dragonhdlatestneural)$)','i').test(s));
    const f=hasFemale||female.some(matches),m=hasMale||male.some(matches);
    return f===m?null:f?'female':'male';
  }
  function select(voices,profile){
    // Single profile: prefer a known female voice, but never reject a Korean voice by gender.
    const list=Array.from(voices||[]).filter(v=>/^ko(?:[-_]|$)/i.test(v?.lang||''));
    // Prefer the browser's explicitly labelled natural/neural/enhanced voice
    // within the same gender, then local service and the system default.
    // These are quality hints, not proof of human speech or native prosody.
    const natural=v=>/(?:natural|neural|enhanced|premium|자연스러운|고품질)/i.test(v.name+' '+v.voiceURI);
    const sort=(a,b)=>Number(natural(b))-Number(natural(a))||Number(!!b.localService)-Number(!!a.localService)||Number(!!b.default)-Number(!!a.default);
    const preferred=list.filter(v=>gender(v)==='female').sort(sort)[0];
    const voice=preferred||list.sort(sort)[0];
    return voice?{voice,kind:'listening-only'}:{voice:null,kind:'unavailable'};
  }
  function speechOptions(text,multiplier=1){
    // Let the Korean engine interpret punctuation in one continuous utterance.
    // Do not manufacture a final pitch rise by changing the whole voice pitch.
    const spoken=String(text??'').trim().replace(/\s+/gu,' ').replace(/？/gu,'?');
    const question=/\?["'”’」』)]*$/u.test(spoken);
    const speed=Number(multiplier);
    // Modest question-specific pacing, preserving the selected speed ratio.
    const rate=Number.isFinite(speed)&&speed>0?speed:1;
    return {text:spoken,rate:Math.max(0.1,Math.min(10,rate)),pitch:1,question};
  }
  function embedded(row,pack=root.JESSY_AUDIO){
    if(!row||!/^s\d+$/.test(row.id)||!pack||pack.format!==1||typeof pack.voice!=='string'||!pack.voice.trim()||pack.rightsConfirmed!==true||pack.synthetic!==true||!Object.prototype.hasOwnProperty.call(pack.entries||{},row.id))return null;
    const entry=pack.entries[row.id];
    if(!entry||entry.text!==row.text||entry.path!=='audio/'+row.id+'.wav'||!(/^[a-f0-9]{64}$/).test(entry.sha256||''))return null;
    return {path:entry.path,voice:pack.voice,synthetic:true,sha256:entry.sha256,verifiedStandard:pack.reviewFormat===1&&entry.assessmentApprovedSha256===entry.sha256};
  }
  function waitForVoice(synth,timeout=1000){
    const read=()=>select(synth?.getVoices?.()||[]);
    const initial=read();
    if(initial.voice||!synth?.addEventListener)return Promise.resolve(initial);
    return new Promise(resolve=>{
      let timer;
      const finish=()=>{const result=read();clearTimeout(timer);synth.removeEventListener('voiceschanged',check);resolve(result);};
      const check=()=>{if(read().voice)finish();};
      synth.addEventListener('voiceschanged',check);timer=setTimeout(finish,timeout);check();
    });
  }
  const api={gender,select,speechOptions,embedded,waitForVoice};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.VoiceProfile=api;
})(globalThis);
