'use strict';
(function(root){
// Browser voice names are hints, not verified speaker gender. Fallback pitch is listening-only.
function selectVoice(voices, profile){
  const korean=Array.from(voices||[]).filter(v=>/^ko(?:[-_]|$)/i.test(v.lang||''));
  const classify=v=>{
    const name=String(v.name||'')+' '+String(v.voiceURI||'');
    if (/(?:\bfemale\b|여성|여자|heami|sunhi|yuna|seoyeon|jiyoung|서연|유나|선희|해미|지영)/i.test(name)) return 'female';
    if (/(?:\bmale\b|남성|남자|injoon|gukmin|hyunsu|bongjin|minjun|인준|국민|현수|봉진|민준)/i.test(name)) return 'male';
    return null;
  };
  const ordered=list=>list.slice().sort((a,b)=>Number(b.localService===true)-Number(a.localService===true)||Number(b.default===true)-Number(a.default===true));
  const matching=ordered(korean.filter(v=>classify(v)===profile))[0];
  if(matching)return {voice:matching,mode:'named',pitch:1};
  const fallback=ordered(korean.filter(v=>classify(v)===null))[0]||ordered(korean)[0];
  if(!fallback)return {voice:null,mode:'unavailable',pitch:1};
  return {voice:fallback,mode:'approximate',pitch:profile==='male'?0.8:1.15};
}
const api={selectVoice};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VoiceProfile=api;
})(globalThis);
