/* Reviewed, context-bound practice cues, not a general Korean G2P or an acoustic score.
 * Readings use Hangul sound notation; length and permitted variants are not exhaustive.
 * Rule reference: https://korean.go.kr/kornorms/m/m_regltn.do?regltn_code=0002
 */
(function(root){
'use strict';
const rules=Object.freeze({
 9:'받침 대표음: 뒤에 자음이 오면 받침 소리가 제한됩니다.',
 12:'ㅎ 발음: 뒤 소리와 합쳐지거나 모음 앞에서 탈락할 수 있습니다.',
 13:'연음: 조사나 어미 앞에서 받침을 다음 음절 첫소리로 이어 발음합니다.',
 18:'비음화: 장애음 받침이 ㄴ이나 ㅁ 앞에서 코소리로 바뀝니다.',
 23:'된소리되기: 특정 받침 뒤의 예사소리가 된소리로 바뀝니다.'
});
// [sentence ID, exact written span, one practice reading, applicable rule numbers]
const entries=[
 ['s001','받아','바다',[13]],
 ['s003','끝나요','끈나요',[9,18]],
 ['s006','괜찮아','괜차나',[12]],
 ['s009','먹었어','머거써',[13]],
 ['s016','탑승구','탑씅구',[23]],
 ['s016','있나요','인나요',[9,18]],
 ['s017','예약한','예야칸',[12]],
 ['s018','약은','야근',[13]],
 ['s018','먹어야','머거야',[13]],
 ['s020','갈아타면','가라타면',[13]],
 ['s022','따뜻한','따뜨탄',[12]],
 ['s024','듣고','듣꼬',[23]],
 ['s025','싶어요','시퍼요',[13]],
 ['s026','됐어요','돼써요',[13]],
 ['s027','많이','마니',[12]],
 ['s029','같은','가튼',[13]],
 ['s031','감사합니다','감사함니다',[18]],
 ['s032','늦어서','느저서',[13]],
 ['s033','먹을','머글',[13]],
 ['s034','있으면','이쓰면',[13]],
 ['s035','숨을','수믈',[13]],
 ['s037','것이','거시',[13]],
 ['s039','들어와','드러와',[13]],
 ['s040','괜찮아요','괜차나요',[12]],
];
const source='https://korean.go.kr/kornorms/m/m_regltn.do?regltn_code=0002';
function validate(rows){
 const byId=new Map(rows.map(r=>[r.id,r]));const seen=new Set();
 for(const [id,written,reading,articles] of entries){
  const row=byId.get(id),key=id+'|'+written;
  if(!row||!row.text.includes(written)||row.text.indexOf(written)!==row.text.lastIndexOf(written)||seen.has(key))throw Error('Missing, ambiguous or duplicate pronunciation span: '+key);
  if(!/^[가-힣]+$/.test(written)||!/^[가-힣]+$/.test(reading)||written===reading||!articles.length||articles.some(n=>!rules[n]))throw Error('Invalid pronunciation entry: '+key);
  seen.add(key);
 }
 return {entries:entries.length,sentences:new Set(entries.map(e=>e[0])).size,rules:Object.keys(rules).length};
}
function forSentence(row){
 if(!row||typeof row.text!=='string')return [];
 return entries.filter(e=>e[0]===row.id&&row.text.includes(e[1])&&row.text.indexOf(e[1])===row.text.lastIndexOf(e[1])).map(([id,written,reading,articles])=>({written,reading,articles:[...articles],explanation:articles.map(n=>rules[n]).join(' ')}));
}
const api={validate,forSentence,source};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PronunciationGuide=api;
})(globalThis);
