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
function features(input,sr){
 if(!input?.length||!Number.isFinite(sr)||sr<8000||input.length/sr>60)return null;
 const x=new Float32Array(Math.floor(input.length*RATE/sr));
 // Window averaging when downsampling; interpolated when upsampling.
 for(let i=0;i<x.length;i++){const p=i*sr/RATE,q=(i+1)*sr/RATE;if(sr>=RATE){let sum=0,w=0;for(let j=Math.floor(p);j<Math.ceil(q)&&j<input.length;j++){const a=Math.min(q,j+1)-Math.max(p,j);sum+=input[j]*a;w+=a;}x[i]=sum/(w||1);}else{const j=Math.floor(p);x[i]=input[j]+((input[j+1]??input[j])-input[j])*(p-j);}}
 const frames=[];let peak=0;
 for(let k=0;k+N<=x.length;k+=HOP){let e=0;for(let j=0;j<N;j++)e+=x[k+j]**2;e=Math.sqrt(e/N);frames.push({k,e});peak=Math.max(peak,e);}
 const threshold=Math.max(.003,peak*.06),first=frames.findIndex(f=>f.e>=threshold),last=frames.findLastIndex(f=>f.e>=threshold);
 if(first<0||last-first<12)return null;
 const span=frames.slice(first,last+1),step=Math.max(1,Math.ceil(span.length/160));
 const vectors=[],envelope=[];
 for(let i=0;i<span.length;i+=step){const f=span[i];envelope.push(Math.min(1,f.e/(peak||1)));if(f.e<threshold){vectors.push(null);continue;}
  const v=spectrum(x,f.k),mean=v.reduce((s,a)=>s+a,0)/BANDS;
  const centered=v.map(a=>a-mean),norm=Math.hypot(...centered);vectors.push(norm>1e-5?centered.map(a=>a/norm):null);
 }
 if(vectors.filter(Boolean).length<8)return null;
 return {duration:span.length*HOP/RATE,vectors,envelope};
}
function compare(a,b){
 if(!a||!b)return null;
 const n=a.vectors.length,m=b.vectors.length,dp=Array.from({length:n+1},()=>new Float64Array(m+1).fill(Infinity)),steps=Array.from({length:n+1},()=>new Uint16Array(m+1));dp[0][0]=0;
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
  if(Math.abs(i/n-j/m)>.25)continue;
  const x=a.vectors[i-1],y=b.vectors[j-1];const d=x&&y?Math.min(1,Math.max(0,(1-x.reduce((s,v,k)=>s+v*y[k],0))/2)):(x||y)?0.6:0;
  const options=[[i-1,j-1,0],[i-1,j,.12],[i,j-1,.12]].sort((u,v)=>dp[u[0]][u[1]]+u[2]-dp[v[0]][v[1]]-v[2]);const [u,v,p]=options[0];dp[i][j]=dp[u][v]+p+d;steps[i][j]=steps[u][v]+1;
 }
 if(!Number.isFinite(dp[n][m])||!steps[n][m])return null;
 const sample=(v,i)=>v[Math.min(v.length-1,Math.round(i*(v.length-1)/47))];let env=0;
 for(let i=0;i<48;i++)env+=Math.abs(sample(a.envelope,i)-sample(b.envelope,i))/48;
 const duration=Math.abs(Math.log(a.duration/b.duration));
 return {sound:clamp(100-150*dp[n][m]/steps[n][m]),rhythm:clamp(100-65*duration-65*env),referenceDuration:a.duration,userDuration:b.duration};
}
function grade(pitch,comparison){if(!Number.isFinite(pitch)||!comparison)return null;return clamp(.50*pitch+.30*comparison.sound+.20*comparison.rhythm);}
const api={features,compare,grade};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Acoustic=api;
})(globalThis);
