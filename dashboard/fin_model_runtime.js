/* Recalculation engine for the compiled financial-model workbook (FM_VALS, FM_FNS). */
class XErr extends Error{constructor(c){super(c);this.code=c}}
function makeModel(VALS,FNS){
 const vals={...VALS},memo=new Map(),COL=s=>{let n=0;for(const ch of s)n=n*26+ch.charCodeAt(0)-64;return n},
  colL=n=>{let s='';while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26}return s},
  split=a=>{const m=/^([A-Z]+)(\d+)$/.exec(a);return[COL(m[1]),+m[2]]};
 const isE=v=>v instanceof XErr;
 function G(sh,a){const k=sh+'!'+a;if(memo.has(k)){const v=memo.get(k);if(isE(v))throw v;return v}
  const f=FNS[k];if(!f){const v=vals[k];return v===undefined?null:v}
  memo.set(k,new XErr('#CYCLE'));let v;try{v=f(G,R,F,O)}catch(e){v=e instanceof XErr?e:new XErr(String(e&&e.message||e))}
  if(typeof v==='number'&&!isFinite(v))v=new XErr('#NUM!');memo.set(k,v);if(isE(v))throw v;return v}
 function R(sh,a,b){const[c1,r1]=split(a),[c2,r2]=split(b),out=[];for(let r=r1;r<=r2;r++){const row=[];for(let c=c1;c<=c2;c++){let v;try{v=G(sh,colL(c)+r)}catch(e){v=e}row.push(v)}out.push(row)}out.range=true;return out}
 const num=v=>{if(isE(v))throw v;if(v==null||v==='')return 0;if(typeof v==='boolean')return v?1:0;if(typeof v==='number')return v;const n=Number(v);if(v.trim()!==''&&isFinite(n))return n;throw new XErr('#VALUE!')};
 const str=v=>{if(isE(v))throw v;if(v==null)return'';if(typeof v==='boolean')return v?'TRUE':'FALSE';if(typeof v==='number'){return String(+v.toPrecision(15))}return String(v)};
 const truthy=v=>{if(isE(v))throw v;if(typeof v==='string'){const u=v.toUpperCase();if(u==='TRUE')return true;if(u==='FALSE')return false;throw new XErr('#VALUE!')}return!!num(v)};
 const scal=v=>Array.isArray(v)?v[0][0]:v;
 const O={num:v=>num(scal(v)),neg:v=>-num(scal(v)),add:(a,b)=>num(scal(a))+num(scal(b)),sub:(a,b)=>num(scal(a))-num(scal(b)),mul:(a,b)=>num(scal(a))*num(scal(b)),
  div:(a,b)=>{const d=num(scal(b));if(d===0)throw new XErr('#DIV/0!');return num(scal(a))/d},pow:(a,b)=>Math.pow(num(scal(a)),num(scal(b))),cat:(a,b)=>str(scal(a))+str(scal(b)),
  cmp:(op,a,b)=>{a=scal(a);b=scal(b);if(isE(a))throw a;if(isE(b))throw b;if(a==null)a=typeof b==='string'?'':typeof b==='boolean'?false:0;if(b==null)b=typeof a==='string'?'':typeof a==='boolean'?false:0;
   const rank=v=>typeof v==='number'?0:typeof v==='string'?1:2;let c;if(rank(a)!==rank(b))c=rank(a)-rank(b);else if(typeof a==='string'){const x=a.toLowerCase(),y=b.toLowerCase();c=x<y?-1:x>y?1:0}else c=(+a)-(+b);
   return op==='='?c===0:op==='<>'?c!==0:op==='<'?c<0:op==='>'?c>0:op==='<='?c<=0:c>=0}};
 const flat=(args,opts={})=>{const out=[];for(const t of args){const v=t();if(Array.isArray(v)){for(const row of v)for(const x of row){if(isE(x))throw x;if(typeof x==='number')out.push(x)}}else{if(isE(v))throw v;if(v==null)continue;if(typeof v==='number')out.push(v);else if(typeof v==='boolean')out.push(v?1:0);else out.push(num(v))}}return out};
 const crit=(c)=>{if(typeof c==='number')return x=>typeof x==='number'&&x===c;const m=/^(<=|>=|<>|<|>|=)?(.*)$/.exec(String(c)),op=m[1]||'=',rhs=m[2],n=Number(rhs),isN=rhs!==''&&isFinite(n);
  return x=>{if(isN){if(typeof x!=='number')return op==='<>';return O.cmp(op,x,n)}return O.cmp(op,x==null?'':String(x),rhs)}};
 const cells=v=>Array.isArray(v)?v.flat():[v];
 const TEXT=(v,f)=>{const n=num(v),dec=(f.split('.')[1]||'').replace(/[^0]/g,'').length,pct=f.endsWith('%');let x=pct?n*100:n;
  let s=Math.abs(x).toFixed(dec);if(f.includes(',')){const[i,d]=s.split('.');s=i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(d?'.'+d:'')}return(x<0&&+s.replace(/,/g,'')!==0?'-':'')+s+(pct?'%':'')};
 const irr=cf=>{const npv=r=>cf.reduce((a,c,t)=>a+c/Math.pow(1+r,t),0);let r=0.1;for(let i=0;i<100;i++){const f=npv(r),d=cf.reduce((a,c,t)=>a-t*c/Math.pow(1+r,t+1),0);if(!isFinite(f)||!d)break;const n=r-f/d;if(Math.abs(n-r)<1e-12){r=n;return r}r=n;if(r<=-0.9999)r=-0.9999}
  let lo=-0.9999,hi=10;if(npv(lo)*npv(hi)>0)throw new XErr('#NUM!');for(let i=0;i<300;i++){const m=(lo+hi)/2;if(npv(lo)*npv(m)<=0)hi=m;else lo=m}return(lo+hi)/2};
 const F={
  IF:(c,a,b)=>truthy(scal(c()))?(a?a():true):(b?b():false),
  IFERROR:(a,b)=>{try{const v=a();if(isE(v))return b();return v}catch(e){if(e instanceof XErr)return b();throw e}},
  ISNUMBER:a=>{try{return typeof scal(a())==='number'}catch(e){return false}},
  AND:(...a)=>a.every(t=>cells(t()).every(x=>x==null||truthy(x))),OR:(...a)=>a.some(t=>cells(t()).some(x=>x!=null&&truthy(x))),
  SUM:(...a)=>flat(a).reduce((s,x)=>s+x,0),MIN:(...a)=>{const f=flat(a);return f.length?Math.min(...f):0},MAX:(...a)=>{const f=flat(a);return f.length?Math.max(...f):0},
  ABS:a=>Math.abs(num(scal(a()))),MOD:(a,b)=>{const x=num(scal(a())),d=num(scal(b()));if(d===0)throw new XErr('#DIV/0!');return x-d*Math.floor(x/d)},
  RADIANS:a=>num(scal(a()))*Math.PI/180,COS:a=>Math.cos(num(scal(a()))),SIN:a=>Math.sin(num(scal(a()))),TAN:a=>Math.tan(num(scal(a()))),
  ROUNDUP:(a,b)=>{const x=num(scal(a())),d=b?num(scal(b())):0,p=Math.pow(10,d),y=Math.abs(x)*p,r=Math.abs(y-Math.round(y))<1e-9?Math.round(y):Math.ceil(y);return Math.sign(x)*r/p},
  CHOOSE:(i,...a)=>{const k=Math.floor(num(scal(i())));if(k<1||k>a.length)throw new XErr('#VALUE!');return a[k-1]()},
  INDEX:(r,i,j)=>{const a=r(),ri=Math.floor(num(scal(i()))),ci=j?Math.floor(num(scal(j()))):0;if(!Array.isArray(a))return a;let v;
   if(a.length===1&&!j)v=a[0][ri-1];else if(a[0].length===1&&!j)v=(a[ri-1]||[])[0];else v=(a[ri-1]||[])[(ci||1)-1];if(v===undefined)throw new XErr('#REF!');if(isE(v))throw v;return v},
  MATCH:(v,r,t)=>{const x=scal(v()),arr=cells(r()),ty=t?num(scal(t())):1;if(ty===0){const i=arr.findIndex(y=>!isE(y)&&y!=null&&O.cmp('=',y,x));if(i<0)throw new XErr('#N/A');return i+1}
   let best=-1;for(let i=0;i<arr.length;i++){const y=arr[i];if(y==null||isE(y))continue;if(ty>0?O.cmp('<=',y,x):O.cmp('>=',y,x))best=i;else break}if(best<0)throw new XErr('#N/A');return best+1},
  TEXT:(v,f)=>TEXT(scal(v()),str(scal(f()))),
  NPV:(r,...a)=>{const k=num(scal(r()));return flat(a).reduce((s,c,t)=>s+c/Math.pow(1+k,t+1),0)},
  IRR:(a)=>irr(flat([a])),
  SMALL:(a,k)=>{const f=flat([a]).sort((x,y)=>x-y),n=Math.floor(num(scal(k())));if(n<1||n>f.length)throw new XErr('#NUM!');return f[n-1]},
  COUNTIF:(r,c)=>{const t=crit(scal(c()));return cells(r()).filter(x=>!isE(x)&&t(x)).length},
  SUMIF:(r,c,s)=>{const t=crit(scal(c())),a=cells(r()),b=s?cells(s()):a;let tot=0;a.forEach((x,i)=>{if(!isE(x)&&t(x)&&typeof b[i]==='number')tot+=b[i]});return tot}};
 return{get(k){const i=k.indexOf('!');try{return G(k.slice(0,i),k.slice(i+1))}catch(e){return e instanceof XErr?e:(()=>{throw e})()}},
  set(k,v){vals[k]=v;memo.clear()},raw:k=>vals[k],isFormula:k=>!!FNS[k],clear(){memo.clear()},reset(){for(const k in vals)delete vals[k];Object.assign(vals,VALS);memo.clear()}};}
