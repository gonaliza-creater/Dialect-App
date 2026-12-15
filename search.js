'use strict';
// Precompute normalized fields once; retain original indices for existing saved lessons.
(function(root){
 const normalize=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[\p{P}\s]+/gu,'');
 function create(rows){
  const entries=rows.map((row,i)=>({i,row,fields:[row.category,row.subcategory,row.text,row.dialect].map(normalize)}));
  return {find({query='',category='전체',subcategory='',saved=()=>false,history=()=>false}={}){
   const terms=String(query).normalize('NFC').trim().split(/\s+/u).map(normalize).filter(Boolean);
   const phrase=normalize(query), matches=[];
   for(const e of entries){
    if(category==='취약 문장'? !saved(e.i):category==='학습 기록'? !history(e.row.id):category!=='전체'&&e.row.category!==category)continue;
    if(subcategory&&e.row.subcategory!==subcategory)continue;
    if(!terms.length||e.fields.some(f=>f.includes(phrase))||terms.every(t=>e.fields.some(f=>f.includes(t))))matches.push(e.i);
   }
   return matches;
  },subcategories(category){return [...new Set(entries.filter(e=>e.row.category===category).map(e=>e.row.subcategory))].sort((a,b)=>a.localeCompare(b,'ko-KR'));}};
 }
 function page(indices,requested=0,size=50){
  if(!Number.isInteger(size)||size<1||size>200)throw Error('Invalid page size');
  const pages=Math.max(1,Math.ceil(indices.length/size));const number=Math.max(0,Math.min(pages-1,Number.isInteger(requested)?requested:0));
  return {number,pages,total:indices.length,items:indices.slice(number*size,(number+1)*size)};
 }
 function next(indices,current){if(!indices.length)return null;return indices[(indices.indexOf(current)+1)%indices.length];}
 const api={create,page,next};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LessonSearch=api;
})(globalThis);
