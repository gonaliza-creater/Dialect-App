/* Experimental relative pitch contour analysis; not phoneme scoring. */
(function(root){
'use strict';
function median(a){const s=[...a].sort((x,y)=>x-y);return (s[(s.length-1)>>1]+s[s.length>>1])/2;}
function normalize(hz){if(!hz||hz.length<8||Array.from(hz).some(x=>!Number.isFinite(x)||x<=0))return [];const log=hz.map(x=>12*Math.log2(x));const m=median(log);return log.map(x=>x-m);}
const VERSION='f0-quality-v1';
const reject=(reason)=>({contour:[],reason});
// Conservative provisional signal-quality gates, not a speech detector or calibrated clinical thresholds.
function analyze(input,sr,relaxed=false){
 if(!input||!Number.isFinite(sr)||sr<8000||sr>192000||input.length/sr<(relaxed?.28:.35)||input.length/sr>60)return reject('duration-or-rate');
 let clipped=0;for(const v of input){if(!Number.isFinite(v))return reject('nonfinite');if(Math.abs(v)>=.999)clipped++;}
 if(clipped/input.length>=.01)return reject('clipping');
 const stride=Math.max(1,Math.floor(sr/8000)),rate=sr/stride,x=[];
 for(let i=0;i+stride<=input.length;i+=stride){let v=0;for(let j=0;j<stride;j++)v+=input[i+j];x.push(v/stride);}
 const n=Math.floor(rate*.05),hop=Math.floor(rate*.02),lo=Math.ceil(rate/500),hi=Math.floor(rate/65),out=[];let firstActive=-1,lastActive=-1,frame=0;
 for(let p=0;p+n<=x.length;p+=hop,frame++){
   let avg=0;for(let i=0;i<n;i++)avg+=x[p+i];avg/=n;
   const f=x.slice(p,p+n).map(v=>v-avg);let rms=Math.sqrt(f.reduce((s,v)=>s+v*v,0)/n);if(rms<(relaxed?.0035:.005))continue;
   if(firstActive<0)firstActive=frame;lastActive=frame;
   const corr=[];for(let k=lo-1;k<=hi+1;k++){let a=0,b=0,c=0;for(let j=0;j<n-k;j++){let u=f[j],v=f[j+k];a+=u*v;b+=u*u;c+=v*v;}corr[k]=a/Math.sqrt(b*c||1);}
   let peaks=[];for(let k=lo;k<=hi;k++)if(corr[k]>=corr[k-1]&&corr[k]>corr[k+1]&&corr[k]>=.65)peaks.push(k);
   if(!peaks.length)continue;const best=Math.max(...peaks.map(k=>corr[k]));const k=peaks.find(k=>corr[k]>=Math.max(.65,best-.08));
   const den=corr[k-1]-2*corr[k]+corr[k+1],delta=den?Math.max(-.5,Math.min(.5,.5*(corr[k-1]-corr[k+1])/den)):0;out.push(rate/(k+delta));
 }
 if(out.length<(relaxed?8:12))return reject('too-little-voicing');
 const coverage=out.length/(lastActive-firstActive+1);
 if(coverage<(relaxed?.25:.35))return reject('sparse-voicing');
 const contour=normalize(out);return contour.length?{contour,reason:null}:reject('invalid-contour');
}
function extract(input,sr){return analyze(input,sr).contour;}
async function referenceContour(record,decode){
 if(record?.pitchVersion===VERSION&&Array.isArray(record.pitch)&&record.pitch.length>=12&&record.pitch.every(Number.isFinite))return record.pitch;
 if(!record?.blob)throw Error('기준 음원 파일이 없습니다.');
 const contour=await decode(record.blob);
 if(!Array.isArray(contour)||contour.length<12||!contour.every(Number.isFinite))throw Error('기준 음원 분석 데이터가 불명확합니다.');
 return contour;
}
function resample(a,n=48){if(!a.length)return [];return Array.from({length:n},(_,i)=>{let p=i*(a.length-1)/(n-1),j=Math.floor(p);return a[j]+(a[Math.min(j+1,a.length-1)]-a[j])*(p-j);});}
function compare(a,b){if(!a||!b||a.length<8||b.length<8||Array.from(a).some(x=>!Number.isFinite(x))||Array.from(b).some(x=>!Number.isFinite(x)))return null;const x=resample(a),y=resample(b),n=x.length,band=5;const costs=Array.from({length:n+1},()=>Array(n+1).fill(Infinity)),steps=Array.from({length:n+1},()=>Array(n+1).fill(0));costs[0][0]=0;
 for(let i=1;i<=n;i++)for(let j=Math.max(1,i-band);j<=Math.min(n,i+band);j++){const options=[[i-1,j-1,0],[i-1,j,.35],[i,j-1,.35]];let [u,v,p]=options.reduce((a,b)=>costs[a[0]][a[1]]+a[2]<=costs[b[0]][b[1]]+b[2]?a:b);costs[i][j]=costs[u][v]+p+Math.abs(x[i-1]-y[j-1]);steps[i][j]=steps[u][v]+1;}
 const error=costs[n][n]/steps[n][n];return Math.max(0,Math.min(100,Math.round(100-12*error)));}
function level(s){return !Number.isFinite(s)||s<0||s>100?null:s>=90?5:s>=80?4:s>=70?3:s>=50?2:1;}
const api={VERSION,analyze,extract,referenceContour,normalize,resample,compare,level};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Pitch=api;
})(globalThis);
