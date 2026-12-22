/* Local reference-audio comparison. No speech-to-text or phoneme accuracy claims. */
(function(root){
'use strict';
const RATE=16000,N=512,HOP=320,BANDS=24;
const clamp=x=>Math.max(0,Math.min(100,Math.round(x)));
function spectrum(x,start){
 const re=new Float64Array(N),im=new Float64Array(N);
 for(let i=0,j=0;i<N;i++){
  re[j]=((x[start+i]||0)-.95*(x[start+i-1]||0))*(.5-.5*Math.cos(2*Math.PI*i/(N-1)));
  let bit=N>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
 }
 for(let len=2;len<=N;len*=2){for(let k=0;k<len/2;k++){const a=-2*Math.PI*k/len,c=Math.cos(a),s=Math.sin(a);for(let i=k;i<N;i+=len){const j=i+len/2,u=re[j]*c-im[j]*s,v=re[j]*s+im[j]*c;re[j]=re[i]-u;im[j]=im[i]-v;re[i]+=u;im[i]+=v;}}}
 const mel=f=>2595*Math.log10(1+f/700),inv=m=>700*(10**(m/2595)-1),edges=Array.from({length:BANDS+2},(_,i)=>inv(mel(100)+(mel(7700)-mel(100))*i/(BANDS+1))*N/RATE);
 return Array.from({length:BANDS},(_,i)=>{let p=0;for(let k=Math.ceil(edges[i]);k<=Math.floor(edges[i+2]);k++){const w=k<edges[i+1]?(k-edges[i])/(edges[i+1]-edges[i]):(edges[i+2]-k)/(edges[i+2]-edges[i+1]);p+=(re[k]**2+im[k]**2)*Math.max(0,w);}return Math.log(Math.max(1e-10,p));});
}
function features(input,sr,relaxed=false){
 if(!input?.length||!Number.isFinite(sr)||sr<8000||input.length/sr>60)return null;
 const x=new Float32Array(Math.floor(input.length*RATE/sr));
 // Window averaging when downsampling; interpolated when upsampling.
 for(let i=0;i<x.length;i++){const p=i*sr/RATE,q=(i+1)*sr/RATE;if(sr>=RATE){let sum=0,w=0;for(let j=Math.floor(p);j<Math.ceil(q)&&j<input.length;j++){const a=Math.min(q,j+1)-Math.max(p,j);sum+=input[j]*a;w+=a;}x[i]=sum/(w||1);}else{const j=Math.floor(p);x[i]=input[j]+((input[j+1]??input[j])-input[j])*(p-j);}}
 const frames=[];let peak=0;
 for(let k=0;k+N<=x.length;k+=HOP){let e=0;for(let j=0;j<N;j++)e+=x[k+j]**2;e=Math.sqrt(e/N);frames.push({k,e});peak=Math.max(peak,e);}
 const threshold=Math.max(relaxed?.002:.003,peak*.06),first=frames.findIndex(f=>f.e>=threshold),last=frames.findLastIndex(f=>f.e>=threshold);
 if(first<0||last-first<(relaxed?8:12))return null;
 const span=frames.slice(first,last+1),step=Math.max(1,Math.ceil(span.length/160));
 const spectra=[],envelope=[];
 for(let i=0;i<span.length;i+=step){const f=span[i];envelope.push(Math.min(1,f.e/(peak||1)));if(f.e<threshold){spectra.push(null);continue;}
  const v=spectrum(x,f.k),mean=v.reduce((s,a)=>s+a,0)/BANDS;
  spectra.push(v.map(a=>a-mean));
 }
 // Partially remove utterance-wide spectral coloration (speaker/microphone),
 // retaining most of the spectral envelope and all frame-to-frame changes.
 const voiced=spectra.filter(Boolean);if(voiced.length<(relaxed?6:8))return null;
 const mean=Array.from({length:BANDS},(_,k)=>voiced.reduce((sum,v)=>sum+v[k],0)/voiced.length);
 const vectors=spectra.map(v=>{if(!v)return null;const centered=v.map((x,k)=>x-.25*mean[k]),norm=Math.hypot(...centered);return norm>1e-5?centered.map(x=>x/norm):null;});
 if(vectors.filter(Boolean).length<(relaxed?6:8))return null;
 return {duration:span.length*HOP/RATE,vectors,envelope};
}
// Fail closed on malformed feature objects; null frames represent missing spectral data.
// This is a structural integrity check, not a calibrated speech-quality classifier.
function validComparisonFeatures(f){
 if(!f||!Number.isFinite(f.duration)||f.duration<=0||f.duration>60)return false;
 const {vectors,envelope}=f;
 if(!Array.isArray(vectors)||!Array.isArray(envelope)||vectors.length<6||vectors.length>160||envelope.length!==vectors.length)return false;
 let present=0;
 for(let i=0;i<vectors.length;i++){
  const e=envelope[i],v=vectors[i];
  if(!Number.isFinite(e)||e<0||e>1)return false;
  if(v===null)continue;
  if(!Array.isArray(v)||v.length!==BANDS)return false;
  for(let k=0;k<BANDS;k++)if(!Number.isFinite(v[k]))return false;
  const norm=Math.hypot(...v);
  if(Math.abs(norm-1)>1e-6)return false;
  present++;
 }
 return present>=6;
}
function compare(a,b){
 if(!validComparisonFeatures(a)||!validComparisonFeatures(b))return null;
 // Compare at a common normalized duration, so uniform tempo differences
 // are not also charged by the DTW insertion/deletion penalty.
 const count=Math.max(a.vectors.length,b.vectors.length);
 if(!Number.isFinite(count)||count<6||count>160)return null;
 const resample=v=>Array.from({length:count},(_,i)=>v[Math.round(i*(v.length-1)/(count-1))]);
 const av=resample(a.vectors),bv=resample(b.vectors),n=av.length,m=bv.length,dp=Array.from({length:n+1},()=>new Float64Array(m+1).fill(Infinity)),steps=Array.from({length:n+1},()=>new Uint16Array(m+1));dp[0][0]=0;
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
  if(Math.abs(i/n-j/m)>.25)continue;
  const x=av[i-1],y=bv[j-1];const d=x&&y?Math.min(1,Math.max(0,(1-x.reduce((s,v,k)=>s+v*y[k],0))/2)):(x||y)?0.6:0;
  const options=[[i-1,j-1,0],[i-1,j,.12],[i,j-1,.12]].sort((u,v)=>dp[u[0]][u[1]]+u[2]-dp[v[0]][v[1]]-v[2]);const [u,v,p]=options[0];dp[i][j]=dp[u][v]+p+d;steps[i][j]=steps[u][v]+1;
 }
 if(!Number.isFinite(dp[n][m])||!steps[n][m])return null;
 const sample=(v,i)=>v[Math.min(v.length-1,Math.round(i*(v.length-1)/47))];let env=0;
 for(let i=0;i<48;i++)env+=Math.abs(sample(a.envelope,i)-sample(b.envelope,i))/48;
 const duration=Math.abs(Math.log(a.duration/b.duration));
 if(!Number.isFinite(duration)||!Number.isFinite(env))return null;
 const rawSound=clamp(100-150*dp[n][m]/steps[n][m]);
 // Bounded tolerance for small spectral differences; do not inflate weak matches.
 const sound=clamp(rawSound+Math.min(7,(100-rawSound)*.25,Math.max(0,rawSound-60)*.25));
 const rhythm=clamp(100-135*Math.max(0,env-.02));
 // Full speed credit within a 1.2x ratio (roughly 83–120% of reference duration).
 const speed=clamp(100-110*Math.max(0,duration-Math.log(1.2)));
 return {sound,rhythm,speed,referenceDuration:a.duration,userDuration:b.duration};
}
// Practice-scale adjustment only; do not modify the legacy pitch-history metric.
function practiceScores(pitch,comparison){
 if(!comparison||![pitch,comparison.sound,comparison.rhythm,comparison.speed].every(x=>Number.isFinite(x)&&x>=0&&x<=100))return null;
 const intonation=clamp(pitch+Math.min(8,(100-pitch)*.35,Math.max(0,pitch-50)*.25));
 const {sound,rhythm,speed}=comparison;
 const total=clamp(.40*intonation+.30*sound+.20*rhythm+.10*speed);
 return {intonation,sound,rhythm,speed,total};
}
function grade(pitch,comparison){return practiceScores(pitch,comparison)?.total??null;}
function level(s){return !Number.isFinite(s)||s<0||s>100?null:s>=85?5:s>=80?4:s>=60?3:s>=45?2:1;}
function reviewedPracticeLevel(s){return !Number.isFinite(s)||s<0||s>100?null:s>=90?5:s>=80?4:s>=70?3:s>=50?2:1;}
const api={features,compare,practiceScores,grade,level,reviewedPracticeLevel};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Acoustic=api;
})(globalThis);
