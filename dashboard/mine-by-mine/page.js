/* Story layout for the NCL Agri-PV dashboard.
   Runs on the existing engine: the land-suitability calculation (weights, rules, parcels, map) and the
   compiled financial workbook (FM). Nothing here stores results: every number is read live. */
minFontWatch=function(){};minFont=function(){};stackAll=function(){};
(function(){
'use strict';
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)];
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const N=(x,d=0)=>typeof x==='number'&&isFinite(x)?x.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
const P=(x,d=1)=>typeof x==='number'&&isFinite(x)?N(x*100,d)+'%':'–';
const g=k=>{const v=FM.get(k);return v&&typeof v==='object'?NaN:v};
const DB='Dashboard!';
const cr=(x,u='crore')=>typeof x==='number'&&isFinite(x)?`₹${N(x,Math.abs(x)<100?1:0)}<small>${u}<\/small>`:'–';
const crT=x=>typeof x==='number'&&isFinite(x)?`₹${N(x,Math.abs(x)<100?1:0)} crore`:'–';
const S={tab:'fin',capWant:500,model:2,ver:0,raf:0,base:null,lastEdit:0,touched:new Set(),labels:{},imp:null,cmpTab:'land',cmpSort:null,cmpDir:-1,cmp:null,cmpVer:-1,sens:null,sensVer:-1,page:null,flash:{}};
const MODEL={1:'NCL uses part, sells the rest',2:'NCL uses all the power'},MODEL_L={1:'part used by NCL, the rest sold',2:'all the power used by NCL'};
const mc=()=>S.model===1?'C':'D';
const story=document.getElementById('story');

/* ---------- small pieces ---------- */
const clean=t=>{t=String(t??'');try{t=finClean(t)}catch(e){}t=t.replace(/\s*\(as in the SECL model\)/g,'').replace(/Coal India practice: SECL 40 MW model/g,'Industry standard:').replace(/(Coal India's )?SECL( 40 MW)?( ground-mount)? (model|project)/g,'industry standard').replace(/SECL/g,'industry standard').replace(/^industry standard/,'Industry standard');t=t.replace(/Your GIS dashboard/g,'The land study').replace(/NCL dashboard \(/g,'Land study (').replace(/\s*\([^()]*\b(sheet|Capex)\b[^()]*\)/g,'');return t.split(/(?<=[.!?])\s+/).filter(s=>!/ask ncl/i.test(s)&&!/\b(sheet|Capex|on Inputs)\b/.test(s)).join(' ').replace(/\s*\(?ask NCL\)?/ig,'').trim()};
const defOf=k=>k in FM_START?FM_START[k]:FM_VALS[k];
const same=(a,b)=>typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<1e-9:String(a)===String(b);
const changed=k=>!same(FM.raw(k),defOf(k));
function fld(k,o={}){
  const raw=FM.raw(k),dv=o.opts||FM_DV[k],pct=o.pct??(typeof raw==='number'&&finPct(k)),row=/^Inputs!B(\d+)$/.exec(k),drow=/^Dashboard!C(\d+)$/.exec(k);
  const label=o.label||(row?clean(FM.raw('Inputs!A'+row[1])):drow?clean(FM.raw('Dashboard!B'+drow[1])):k);
  let unit=o.unit??(pct?'%':row?String(FM.raw('Inputs!C'+row[1])??''):'');if(pct&&!/^%/.test(unit))unit='%';if(/^(x|text|Yes \/ No)$/.test(unit))unit='';unit=unit.replace(/INR\s?/g,'₹').replace(/^% of .*/,'%').replace(/^%\/yr$/,'% a year');
  S.labels[k]=label;
  const al=` aria-label="${E(label)}"`,pa=pct?' data-pct="1"':'';let c,c2='';
  if(dv){const nm=i=>E(o.names?o.names[i]:dv[i]);
    c=dv.length<=3&&!o.select?`<span class="seg" data-k="${k}" role="group"${al}>${dv.map((x,i)=>`<button type="button" data-v="${E(x)}">${nm(i)}<\/button>`).join('')}<\/span>`
      :`<select data-k="${k}"${al}>${dv.map((x,i)=>`<option value="${E(x)}">${nm(i)}<\/option>`).join('')}<\/select>`}
  else if(typeof raw==='number'){c=`<input type="number" step="any" data-k="${k}"${pa}${al}>${unit?`<span>${E(unit)}<\/span>`:''}`;
    if(o.min!=null)c2=`<input type="range" data-k="${k}"${pa} min="${o.min}" max="${o.max}" step="${o.step||1}"${al}>`}
  else c=`<input type="text" data-k="${k}"${al} style="width:150px;text-align:left">`;
  return`<div class="f${o.cls?' '+o.cls:''}" data-f="${k}"${o.when?` data-when="${o.when}"`:''}><span class="f-l">${E(label)}${o.hint?`<small>${E(o.hint)}<\/small>`:''}<\/span><span class="f-c">${c}<\/span>${c2}<\/div>`}
/* a control that drives one of the land-study inputs (kept in the original page's own elements) */
function lfld(id,label,o={}){const al=` aria-label="${E(label)}"`;
  return`<div class="f" data-f="l:${id}"><span class="f-l">${E(label)}${o.hint?`<small>${E(o.hint)}<\/small>`:''}<\/span><span class="f-c"><input type="number" step="${o.nstep||'any'}" data-lg="${id}"${al}>${o.unit?`<span>${E(o.unit)}<\/span>`:''}<\/span>${o.min!=null?`<input type="range" data-lg="${id}" min="${o.min}" max="${o.max}" step="${o.step}"${al}>`:''}<\/div>`}
const lchk=(id,label)=>`<label class="chk"><input type="checkbox" data-lg="${id}"> ${E(label)}<\/label>`;
function inputRows(a,b){let h='';for(let r=a;r<=b;r++){const k='Inputs!B'+r,raw=FM.raw(k);if(raw==null||FM.isFormula(k)||FM_LINKED[k])continue;if(typeof raw!=='number'&&!FM_DV[k])continue;h+=fld(k,{hint:S.hints?clean(FM.raw('Inputs!D'+r)):''})}return h}
/* the model inside the v7 HTML staffs each mine with a fixed crew; the Excel workbook staffs by MW and hectares */
const PER_MINE=FM_VALS['Labour!A41']!=null;
/* staffing inputs, as laid out on the workbook's Labour sheet (rows 31-36) and Crops sheet (column E) */
const staffRows=()=>fld('Labour!B31',{label:'One site engineer for every',unit:'MW'})+fld('Labour!B32',{label:'One technician or electrician for every',unit:'MW'})+fld('Labour!B33',{label:'One security post for every',unit:'MW'})+fld('Labour!B34',{label:'Guards for each security post',unit:'guards',hint:'To cover the shifts.'})+fld('Labour!B35',{label:'One farm supervisor for every',unit:'ha under crops'});
const minRows=()=>fld('Labour!C31',{label:'Site engineers, at least',unit:''})+fld('Labour!C32',{label:'Technicians and electricians, at least',unit:''})+fld('Labour!C33',{label:'Security guards, at least',unit:''})+fld('Labour!C35',{label:'Farm supervisors, at least',unit:''});
const fieldRows=()=>[28,29,30,31,32,33,34,35].map(r=>fld('Crops!E'+r,{label:String(FM.raw(DB+'B'+(r+25)))+', field labour',unit:'days/ha'})).join('');
/* tariff region without the note on where its values came from */
const reg=x=>String(x??'').replace(/\s*\(SECL model\)/,'');
const more=(t,h)=>`<details class="more"><summary><i class="chev sm"><\/i>${E(t)}<\/summary>${h}<\/details>`;
const fig=(b,v,s,cls)=>`<div class="fig${cls?' '+cls:''}"><b>${b}<\/b><strong>${v}<\/strong>${s?`<span>${s}<\/span>`:''}<\/div>`;
const brow=(l,v,max,txt,col)=>`<div class="brow"><span>${E(l)}<\/span><i style="width:${Math.max(0,v/max*100)}%${col?';background:'+col:''}"><\/i><span>${txt}<\/span><\/div>`;

/* ---------- jobs created ----------
   Solar work by MW: Almeida et al. (2026), Fig. 4, ground-mounted solar. The first three are one-time work; running the
   plant comes back every year (skills: Fig. 7). Farming by acre: Shilpa et al. (2017), Table 2, Madhya Pradesh.
   The starting values are the Jobs!B cells set in build_dashboard.py. */
const JOB_W=[[1,'Business development'],[2,'Design and pre-construction'],[3,'Construction and commissioning']],JOB_SK=[['Highly skilled',.16],['Semi-skilled',.32],['Low-skilled',.52]],
  JOB_F=['Harrowing','Farmyard manure transport and application','Chemical fertilizer application','Sowing','Weeding','Plant protection spraying','Irrigation canal preparation','Irrigation','Harvesting','Threshing'],HA_ACRE=2.4711;
function jobs(){const v=i=>+FM.raw('Jobs!B'+i)||0,mw=g(DB+'C18'),acres=g('Crops!H23')*HA_ACRE,days=Math.max(v(5),1),tasks=JOB_F.map((n,i)=>[n,v(11+i)]),pd=tasks.reduce((s,t)=>s+t[1],0);
  const build=JOB_W.map(([i,n])=>[n,v(i),v(i)*mw]),once=build.reduce((s,b)=>s+b[2],0),om=v(4)*mw,farm=pd*acres/days;
  return{mw,acres,days,tasks,pd,build,once,omr:v(4),om,farm,year:om+farm,yrs:+FM.raw('Labour!C25')||25}}
const jobFields=()=>JOB_W.map(([i,n])=>fld('Jobs!B'+i,{label:n,unit:'job-years/MW'})).join('')+fld('Jobs!B4',{label:'Running the solar plant',unit:'jobs/MW'})+fld('Jobs!B5',{label:'Working days in a full-time job',unit:'days',hint:'260 is a five-day week (Almeida et al., 2026).'});
const taskFields=()=>JOB_F.map((n,i)=>fld('Jobs!B'+(11+i),{label:n,unit:'days/acre'})).join('');

/* ---------- reading the model ---------- */
const sel=()=>selected<0?union:results[selected];
/* how many mines there are, as a figure and as a word */
const NM=()=>D.mines.length,NW=()=>['ten','eleven'][NM()-10]||NM(),NWc=()=>{const w=String(NW());return w[0].toUpperCase()+w.slice(1)};
const mineName=()=>selected<0?`all ${NM()} mines`:D.mines[selected].name;
const siteRow=()=>selected<0?16:finRow(selected);
function kp(){const t=sel(),c=mc();return{suit:t.medium+t.high,mw:g(DB+'C18'),inv:g(DB+c+'70'),irr:g(DB+c+'81'),pay:FM.get(DB+c+'84'),jobs:jobs().year}}
function lcoe(){for(const c of'BCDEFGH'){const v=FM.get('Opex!'+c+'27');if(typeof v==='number')return v}return NaN}
const tariffRow=()=>43+(+g(DB+'D35')||1);
const scenCol=()=>['B','C','D'][(+FM.raw(DB+'C40')||1)-1]||'B';
function fin(){const c=mc();return{mw:g(DB+'C18'),land:g(DB+'C19'),inv:g(DB+c+'70'),irr1:g(DB+'C81'),irr2:g(DB+'D81'),irr:g(DB+c+'81'),npv:g(DB+c+'83'),pay:FM.get(DB+c+'84'),units:g(DB+'H6'),
  profit:g(DB+c+'80'),cult:g('Inputs!B135'),crop:g('Opex!G17')/100,farmNet:g('Opex!G22')/100,wNeed:g('Water!B19')/1e5,wAvail:g('Water!B20')/1e5,staff:g('Labour!B17'),wages:g('Labour!D19')/100,
  co2:g('Model2_SelfUse!B9')*100*g('Inputs!B15'),tariff:g(DB+'C48'),region:reg(FM.get(DB+'C35'))}}
/* a mine with no data in a criterion marked blank (no land-use plate): its results are left blank */
const blankMine=i=>{if(!blankCell||i<0)return false;const ids=mineIds[i];let n=0;for(const x of ids)n+=blankCell[x];return n>.99*ids.length};
const NO_PLATE_MSG='No land use plate, so this mine is left blank.';
/* every mine at its own suitable land, with the current settings */
function allMines(){if(S.cmpVer===S.ver&&S.cmp)return S.cmp;const k12=FM.raw(DB+'C12'),k13=FM.raw(DB+'C13');FM.set(DB+'C13','Full mine');
  const rows=[...D.mines.map((m,i)=>i),-1].map(i=>{FM.set(DB+'C12',i<0?FM_ALL:D.mines[i].name);const t=i<0?union:results[i],f=fin();
    return{i,name:i<0?`All ${NM()} mines`:D.mines[i].name,total:t.total,suit:t.medium+t.high,share:(t.medium+t.high)/t.total,high:t.high,medium:t.medium,low:t.low,excl:t.excluded,state:i<0?'':FM.raw('Site_NCL!O'+finRow(i)),...f,...(blankMine(i)?{blank:true,suit:NaN,share:NaN,mw:NaN,cult:NaN,inv:NaN,profit:NaN,irr:NaN}:{}),...(S.crit[i<0?D.mines.length:i])}});
  FM.set(DB+'C12',k12);FM.set(DB+'C13',k13);S.cmp=rows;S.cmpVer=S.ver;return rows}
/* average site conditions per mine, straight from the study's 30 m rasters */
function critMeans(){const out=[];const mean=(ids,j)=>{let s=0,n=0;const v=raw[j];if(ids){for(const i of ids){const x=v[i];if(x===x&&x>-9000){s+=x;n++}}}else for(let i=0;i<D.count;i++){const x=v[i];if(x===x&&x>-9000){s+=x;n++}}return n?s/n:NaN};
  for(let m=0;m<=D.mines.length;m++){const o={};D.criteria.forEach((c,j)=>{if(c.type==='numeric'&&c.key!=='aspect')o['c_'+c.key]=mean(m<D.mines.length?mineIds[m]:null,j)});out.push(o)}return out}

/* ---------- edits ---------- */
const capMax=()=>Math.max(1,Math.floor((union.medium+union.high)*dens()*10)/10);
function clampCap(){const m=capMax(),v=Math.min(Math.max(S.capWant,1),m);if(!same(FM.raw(DB+'C14'),v))FM.set(DB+'C14',v);
  qa('input[type=range][data-k="Dashboard!C14"]').forEach(e=>e.max=m);qa('input[type=number][data-k="Dashboard!C14"]').forEach(e=>{e.max=m;e.min=1});
  qa('[data-f="Dashboard!C14"] .f-l small').forEach(e=>e.textContent=`Any size up to ${N(m,1)} MW, the most the suitable land of all ${NM()} mines can hold.`)}
function beginEdit(){const now=Date.now();if(now-S.lastEdit>1500)S.base=kp();S.lastEdit=now}
function touch(){S.ver++;if(!S.raf)S.raf=requestAnimationFrame(()=>{S.raf=0;render()})}
function setK(k,v){if(k===DB+'C14'){S.capWant=v;v=Math.min(Math.max(v,1),capMax())}beginEdit();FM.set(k,v);S.touched.add(k);touch()}
function setL(id,v){beginEdit();const e=$(id);if(e.type==='checkbox'){e.checked=!!v;e.dispatchEvent(new Event('change'))}else{if(id==='min-width')v=v>0?Math.max(2,Math.ceil(v/30-1e-6)):0;e.value=v;e.dispatchEvent(new Event('input'))}touch()}
const lval=id=>{const e=$(id);return e.type==='checkbox'?e.checked:id==='min-width'?(+e.value>1?+e.value*30:0):+e.value};
const L_DEF={'density':0.42,'job-years':5.5,'min-parcel':5,'min-width':3,'use-area':true,'use-width':false,'use-active':true};
const L_NAME={'density':'Solar capacity per hectare','job-years':'Job-years per MW','min-parcel':'Smallest parcel','min-width':'Narrowest parcel','use-area':'Minimum parcel size','use-width':'Minimum parcel width','use-active':'Active mining excluded'};
/* the criteria weights as shares in %; S.imp holds them scaled so that equal weights are 5 each */
function shares(){return S.imp.map(x=>x*20/S.imp.length)}
const shareTotal=()=>shares().reduce((a,b)=>a+b,0),sharesOk=()=>Math.abs(shareTotal()-100)<.05;
/* set one criterion's share to any value from 0 to 100%. The criteria below it share out what is left, in the proportions they had;
   the ones above never change. When that cannot give 100%, a warning shows and the results keep the last weights that did.
   While the total is above 100%, lowering a criterion only lowers the total, until it is back to 100%. */
function setShare(j,p,sh=shares()){const n=sh.length,low=sh.slice(j+1).reduce((a,b)=>a+b,0);p=Math.max(0,Math.min(100,p));
  const rest=100-sh.slice(0,j).reduce((a,b)=>a+b,0);
  if(Math.abs(p-sh[j])<=.005)p=sh[j];else if(Math.abs(p-rest)<=.0051)p=Math.max(0,rest); // the boxes show two decimals: a retyped value means the exact one
  const left=Math.max(0,rest-p);
  const was=sh.reduce((a,b)=>a+b,0),keep=was>100.05&&was-sh[j]+p>=99.95;
  S.imp=sh.map((x,i)=>i===j?p:i<j||keep?x:low>1e-9?x*left/low:left/(n-1-j)).map(x=>x*n/20);applyWeights();return p}
function applyWeights(){clearTimeout(S.wt);if(sharesOk())S.wt=setTimeout(()=>{weights=shares();wDraft=weights.slice();calculate()},70)}
function changes(){const out=[];for(const k of S.touched)if(changed(k))out.push(S.labels[k]||k);
  for(const id in L_DEF){const e=$(id),v=e.type==='checkbox'?e.checked:+e.value;if(!same(v,L_DEF[id]))out.push(L_NAME[id])}
  if(S.imp.some(x=>Math.abs(x-5)>1e-6))out.push('Criteria weights');if(S.rules)out.push('Scoring rules');return out}
function resetAll(){beginEdit();FM.reset();S.capWant=500;S.touched.clear();S.imp=D.criteria.map(()=>5);S.rules=false;
  for(const id of['density','job-years','min-parcel','min-width']){const e=$(id);e.value=L_DEF[id];e.dispatchEvent(new Event('input'))}
  $('use-area').checked=true;$('use-width').checked=false;$('use-active').checked=true;useActive=true;
  $('reset-r').click();weights=shares();wDraft=weights.slice();calculate();S.base=null;touch()}

/* ---------- page shell ---------- */
const TABS=[['fin','Finance results'],['jobs','Jobs created'],['crops','Crops'],['others','Others']];
const H=(m,tab)=>'#/mine/'+(m<0?'all':m)+'/'+(tab||S.tab);
const chev='<i class="chev"><\/i>';
const mineOpts=()=>`<option value="-1">All ${NM()} mines<\/option>`+D.mines.map((m,i)=>`<option value="${i}">${E(m.name)}<\/option>`).join('');
/* the criteria weights and what land to leave out: beside the map (MAP_WEIGHTS) or in the land section */
const MAP_WEIGHTS=false; // build_dashboard.py sets this to true for the version with the weights beside the map
function landInputs(){
  const W=D.criteria.map((c,j)=>`<div class="f" data-w="${j}"><span class="f-l">${E(c.label)}<\/span><span class="f-c"><input type="number" min="0" max="100" step="any" data-wn="${j}" aria-label="${E(c.label)}, share of the score"><span>%<\/span><\/span><input type="range" min="0" max="100" step="0.1" data-wr="${j}" aria-label="${E(c.label)}, share of the score"><\/div>`).join('');
  return `<h3>Criteria weights <button class="link" type="button" id="w-eq">Equal weights<\/button><\/h3><p>Work down the list: drag a criterion or type its share. The criteria below it change to keep the total at 100%.<\/p>${W}<p class="w-warn" role="alert" hidden><\/p>
    <h4>What land to leave out<\/h4>${lchk('use-active','Leave out land still being mined')}${lchk('use-area','Leave out parcels smaller than a minimum')}
    ${lfld('min-parcel','Smallest parcel kept',{unit:'ha',min:0,max:25,step:0.5})}${lchk('use-width','Leave out parcels narrower than a minimum')}${lfld('min-width','Narrowest parcel kept',{unit:'m',nstep:30,min:0,max:600,step:30})}
    <p style="margin-top:10px"><a href="#/method">How each criterion is scored, and how to change the scoring<\/a><\/p>`}
function shell(){story.innerHTML=`<div class="wrap">
 <header class="top"><a class="brand" href="#/"><i><\/i>Agri-PV on NCL mine land<\/a>
  <nav class="nav" aria-label="Pages"><a href="#/mine/all/fin" data-p="mine">Mine by mine<\/a><a href="#/compare" data-p="compare">Compare mines<\/a><a href="#/method" data-p="method">Method and assumptions<\/a><\/nav><\/header>
 <main id="pg-home" hidden>
  <section class="home">
   <div class="home-l">
    <h1>Can solar panels and crops pay their way on NCL’s mine land?<\/h1>
    <p class="lede">${NWc()} NCL mines in Singrauli, checked 30 metres at a time for land where panels and crops can share the ground, joined to a full financial model.<\/p>
    <ol class="steps3">
     <li><b>Click a mine on the map.<\/b><span>Point at a mine to see its numbers, click to open it.<\/span><\/li>
     <li><b>Read its results.<\/b><span>Money, jobs and crops, each on its own tab.<\/span><\/li>
     <li><b>Put in your own numbers.<\/b><span>Tariff, funding, staffing, crops. The results update as you type.<\/span><\/li><\/ol>
    <p class="start"><a class="btn" href="#/mine/all/fin">See all ${NM()} mines together<\/a><\/p>
   <\/div>
   <div class="home-r"><div id="map-home" style="position:absolute;inset:0"><\/div><span class="maphint">Click a mine to open it<\/span><\/div>
  <\/section>
  <section class="doors" aria-label="Where to go">
   <a class="door d1" href="#/mine/all/fin"><b>Mine by mine<\/b><span>What one mine, or all ${NW()}, would cost and earn. The jobs it creates and the crops it grows.<\/span><\/a>
   <a class="door d2" href="#/compare"><b>Compare mines<\/b><span>The ${NW()} mines side by side: land, suitable area, investment and profit.<\/span><\/a>
   <a class="door d3" href="#/method"><b>Method and assumptions<\/b><span>How the land was scored, and every number behind the results, open to change.<\/span><\/a>
  <\/section>
 <\/main>
 <div id="bar" class="bar bar-k" hidden><div class="kpis" id="kpis" aria-live="polite"><\/div><\/div>
 <section id="mhead" class="mhead${MAP_WEIGHTS?' mapw':''}" hidden>
  <div class="mhead-l"><p class="crumb">Mine by mine<\/p><select id="mine-title" class="title-sel" aria-label="Mine">${mineOpts()}<\/select>
   <span class="seg" id="bar-model" role="group" aria-label="Who uses the electricity"><button type="button" data-m="2">NCL uses all the power<\/button><button type="button" data-m="1">Part sold to the grid<\/button><\/span><\/div>
  <div class="mhead-r"><div id="map-mine"><\/div><\/div>${MAP_WEIGHTS?`<aside class="adj" aria-label="Criteria weights">${landInputs()}<\/aside>`:''}
 <\/section>
 <div id="bar-sent"><\/div>
 <div id="bar-t" class="bar bar-t" hidden><div class="bar-2" id="bar-2"><\/div><\/div>
 <main id="pg-mine" hidden><\/main><main id="pg-compare" hidden><\/main><main id="pg-method" hidden><\/main><\/div>`}

function buildMine(){
  const body=(ans,adj)=>`<div class="ch-b${adj?'':' solo'}"><div class="ans">${ans}<\/div>${adj?`<aside class="adj" aria-label="Inputs for this section">${adj}<\/aside>`:''}<\/div>`;
  const tab=(id,ans,adj)=>`<section class="tabp" id="t-${id}" hidden><div class="ch-h"><h2 id="h-${id}"><\/h2><p id="p-${id}"><\/p><\/div>${body(ans,adj)}<\/section>`;
  const acc=(id,ans,adj)=>`<details class="acc" id="acc-${id}"><summary><span class="acc-t" id="h-${id}"><\/span><span class="acc-s" id="p-${id}"><\/span>${chev}<\/summary><div class="acc-b">${body(ans,adj)}<\/div><\/details>`;
  const o=id=>`<div id="o-${id}" class="og"><\/div>`;
  const model=`<div class="f"><span class="f-l">Who uses the electricity<\/span><span class="f-c"><span class="seg" data-model role="group" aria-label="Who uses the electricity"><button type="button" data-m="2">NCL uses all<\/button><button type="button" data-m="1">Part sold<\/button><\/span><\/span><\/div>`;
  q('#pg-mine').innerHTML=
  tab('fin',o('fin'),
   `<h3>Funding<\/h3>${model}${fld(DB+'C22',{label:'Share paid for with a bank loan',min:0,max:80,step:5,hint:'0% means Coal India pays for everything from its own funds.'})}${fld(DB+'C24',{label:'Loan interest rate',min:6,max:12,step:0.1})}${fld(DB+'C25',{label:'Loan tenure',unit:'years',min:5,max:25,step:1})}
    ${fld(DB+'C26',{label:'Return Coal India requires',min:6,max:14,step:0.5,hint:'Industry standard is 8%. The value created (NPV) is measured against this rate.'})}
    ${more('Tax, depreciation and construction',inputRows(116,122))}${more('Running costs of the solar plant',inputRows(82,87))}`)
  +tab('jobs',o('jobs'),
   `<h3>Jobs created<\/h3>${jobFields()}
    ${more('Farm work on each acre',taskFields())}
    <h3 class="sub-h">Staffing for the wage costs<\/h3>
${PER_MINE?`    <h4>Staff kept at each mine<\/h4>${fld('Labour!B31',{label:'Site engineers',unit:'a mine'})}${fld('Labour!B32',{label:'Technicians, electricians and supervisors',unit:'a mine'})}${fld('Labour!B33',{label:'Security guards',unit:'a mine',hint:NM()===11?'11 a mine gives about 120 across the 11 mines.':`11 a mine gives ${11*NM()} across the ${NM()} mines.`})}${fld('Labour!B34',{label:'Farm supervisors',unit:'a mine',hint:`4 a mine gives ${4*NM()} across the ${NM()} mines.`})}
    <h4>Field labour<\/h4>${fld('Labour!B35',{label:'Plantation crew',unit:'people a mine'})}${fld('Labour!B37',{label:'Days the plantation crew works in a year',unit:'days'})}${fld('Labour!B38',{label:'Upkeep workers for every 10 acres under crops',unit:'people'})}`:`    <h4>Staff to run the plant<\/h4>${staffRows()}
    ${more('Smallest number on any plant',minRows())}
    ${more('Field labour for each crop',fieldRows())}`}
    <h4>Panel washing<\/h4>${fld('Inputs!B96',{label:'Washes in a year',unit:'washes'})}${fld('Inputs!B98',{label:'Panels one person washes in a day',unit:'panels'})}${fld('Labour!B36',{label:'Working days in a year',unit:'days'})}
    ${more('Wages and salaries',inputRows(89,95))}`)
  +tab('crops',`<div class="card"><h3>Crop plan <small>tick a crop to grow it; the shares should add up to 100%<\/small><\/h3><p class="swipe">Swipe the table sideways to see yield, price and sales.<\/p><div class="scroll"><table class="t" id="crop-t"><\/table><\/div><p class="w-warn" id="crop-warn" role="alert" hidden><\/p><p class="note">Six crops were tested on NCL mine soil (BHU study): their yields are used in full from the first year. Turmeric and lemongrass were not, so their sales start lower and rise over three years.<\/p><\/div>`+o('crops'),
   `<h3>Farm and water<\/h3>${fld(DB+'C17',{label:'Share of the land kept under crops',min:50,max:95,step:1})}${fld('Site_NCL!P'+siteRow(),{label:'Mine water available',unit:'lakh kL/yr',cls:'water-f'})}${fld('Inputs!B100',{label:'Irrigation water saved by panel shade'})}
    ${fld('Inputs!B110',{label:'First-year yield of untested crops',hint:'As a share of full yield.'})}${fld('Inputs!B111',{label:'Second-year yield of untested crops'})}${fld('Inputs!B108',{label:'Yearly rise in crop prices'})}${fld('Inputs!B122',{label:'Share of crop profit kept by NCL'})}
    ${more('All water assumptions',inputRows(100,106))}${more('All crop assumptions',inputRows(108,114))}`)
  +`<section class="tabp" id="t-others" hidden><div class="ch-h"><h2>The details behind the answer<\/h2><p>${MAP_WEIGHTS?'Power':'Land, power'}, building cost, who uses the electricity, and which numbers matter most. Open a heading to see it and change its numbers.<\/p><\/div>`
  +(MAP_WEIGHTS?'':acc('land',`<div class="mapcard mirror"><canvas id="map2" aria-label="Map of suitable and unsuitable land"><\/canvas><\/div>`+o('land'),
   landInputs()))
  +acc('solar',o('solar'),
   `<h3>Size of the plant<\/h3>${fld(DB+'C13',{label:'How to set the size',names:['Type a size','Use the suitable land']})}
    ${fld(DB+'C15',{label:'Share of the suitable land used',min:10,max:100,step:1,when:'full'})}${fld(DB+'C14',{label:'Capacity',unit:'MW',when:'type',hint:' ',min:1,max:2190,step:1})}
    ${lfld('density','Solar capacity per hectare',{unit:'MW/ha',min:0.1,max:1.5,step:0.01,hint:'0.42 leaves wide rows for crops. Ordinary solar parks pack in about 1.'})}
    <h4>Panels and losses<\/h4>${fld('Inputs!B24',{label:'DC to AC ratio',unit:''})}${fld('Inputs!B21',{label:'Tilt of the panels',unit:'degrees'})}${fld('Inputs!B23',{label:'Height of the lower panel edge',unit:'m'})}${fld('Inputs!B31',{label:'Output lost to coal dust on the panels',min:0,max:15,step:0.5})}
    ${fld('Inputs!B39',{label:'Panel output lost in the first year'})}${fld('Inputs!B40',{label:'Panel output lost each later year'})}${fld('Inputs!B15',{label:'CO₂ per unit of grid power',unit:'t/MWh'})}
    ${more('All panel and energy assumptions',inputRows(17,40))}`)
  +acc('cost',o('cost'),
   `<h3>Cost settings<\/h3>${fld(DB+'C37',{label:'Can NCL’s existing substation and line be used?'})}${fld(DB+'C38',{label:'Capacity the existing substation can carry',unit:'MW'})}
    ${fld(DB+'C39',{label:'All building costs, higher or lower',unit:'×',min:0.8,max:1.3,step:0.01,hint:'1.00 is the model’s cost. 1.10 makes everything 10% dearer.'})}
    ${fld(DB+'C40',{label:'Scenario',opts:[1,2,3],names:['Base','Conservative','Optimistic']})}
    <h4>Biggest cost items<\/h4>${fld('Inputs!B42',{label:'Use Indian-made (DCR) panels?'})}${fld('Inputs!B43',{label:'Panel price, ordinary panels'})}${fld('Inputs!B44',{label:'Panel price, Indian-made panels'})}${fld('Inputs!B46',{label:'Steel in the raised structure'})}${fld('Inputs!B48',{label:'Price of fabricated steel'})}
    ${more('All solar cost assumptions',inputRows(45,66))}${more('All farm set-up costs',inputRows(68,80))}`)
  +acc('power',o('power'),
   `<h3>Who uses the power<\/h3>${model}
    ${fld(DB+'C28',{label:'When part is sold: share NCL uses itself',min:0,max:100,step:5})}
    ${fld(DB+'C33',{label:'Electricity NCL buys from the grid in a year',unit:'crore units',hint:'Self-use cannot be more than NCL actually uses.'})}
    <h4>Prices<\/h4>${fld(DB+'C34',{label:'Tariff region',select:1,names:FM_DV[DB+'C34'].map(reg)})}<div id="tariff-f"><\/div>
    <h4>Getting the power to NCL<\/h4>${fld(DB+'C30',{label:'Route',select:1})}${fld(DB+'C31',{label:'Share of self-use power that is banked',min:0,max:50,step:1,hint:'Banking: power NCL cannot use at noon is lent to the grid and taken back later.'})}${fld(DB+'C32',{label:'Units the distribution company keeps as a banking fee',min:0,max:15,step:0.5})}
    ${fld('Inputs!B120',{label:'Yearly rise in the grid sale price'})}`)
  +acc('sens',o('sens'),'')+`<\/section>`;
  buildCrops();buildTariff();sync(q('#pg-mine'));
  qa('#pg-mine details.acc').forEach(d=>d.addEventListener('toggle',()=>{if(d.open){if(d.id==='acc-land'){draw();mirror()}if(d.id==='acc-sens'){S.sensVer=-1;renderSens()}}}))}
/* a live copy of the map, shown beside the criteria weights */
function mirror(){const c2=$('map2');if(!c2||!c2.offsetParent||!canvas.width)return;if(c2.width!==canvas.width||c2.height!==canvas.height){c2.width=canvas.width;c2.height=canvas.height}const x=c2.getContext('2d');x.clearRect(0,0,c2.width,c2.height);x.drawImage(canvas,0,0)}

function buildTariff(){const r=tariffRow(),TH={C:['Grid power price NCL pays today','₹/unit'],D:['Yearly rise in that price','%'],E:['Price the grid pays for power sold to it','₹/unit'],F:['Open-access charge','₹/unit'],G:['Grid loss on self-use power','%']};
  const el=q('#tariff-f');if(!el||el.dataset.r==r)return;el.dataset.r=r;el.innerHTML=Object.entries(TH).map(([c,[l,u]])=>fld(DB+c+r,{label:l,unit:u})).join('');sync(el)}
/* crop land shares: equal at the start. Ticking a crop on or off keeps them equal until a share is typed.
   The model scales whatever is typed to 100%, so the land is never counted twice; the note says so. */
const CROPS=[53,54,55,56,57,58,59,60],cropOn=()=>CROPS.filter(r=>FM.raw(DB+'C'+r)==='Yes');
const cropTotal=()=>cropOn().reduce((s,r)=>s+100*(+FM.raw(DB+'D'+r)||0),0);
function setCrop(k,v){const on=cropOn(),eq=on.every(r=>same(FM.raw(DB+'D'+r),1/on.length));setK(k,v);
  if(eq){const now=cropOn();now.forEach(r=>{FM.set(DB+'D'+r,1/now.length);S.touched.add(DB+'D'+r)})}}
function buildCrops(){let h='<tr><th>Crop<\/th><th>Grow<\/th><th>Share of land<\/th><th>Area<\/th><th>Yield<\/th><th>Price<\/th><th>Sales at full yield<\/th><\/tr>';
  for(let r=53;r<=60;r++){const c=r-41,n=String(FM.raw(DB+'B'+r)),al=` aria-label="${E(n)}`;S.labels[DB+'C'+r]=n+': grown';S.labels[DB+'D'+r]=n+': land share';S.labels['Crops!I'+c]=n+': yield';S.labels['Crops!L'+c]=n+': price';
    h+=`<tr class="croprow" data-r="${r}"><td>${E(n)}<div class="wsum">${E(String(FM.raw('Crops!D'+c)||'').replace(/^Zone \d – /,'').replace(/^./,x=>x.toUpperCase()))}${FM.raw('Crops!K'+c)==='Yes'?', tested on NCL soil':''}<\/div><\/td>
     <td><input type="checkbox" class="tog" data-k="${DB}C${r}"${al}, grow"><\/td><td><input type="number" step="any" data-k="${DB}D${r}" data-pct="1" data-share min="0" max="100"${al}, share of land"> %<\/td><td data-o="${DB}F${r}"><\/td>
     <td><input type="number" step="any" data-k="Crops!I${c}"${al}, yield"> t/ha<\/td><td>₹ <input type="number" step="any" data-k="Crops!L${c}"${al}, price" style="width:84px"> /t<\/td><td data-o="${DB}G${r}"><\/td><\/tr>`}
  q('#crop-t').innerHTML=h+'<tr class="tot"><td>Total<\/td><td><\/td><td id="crop-tp"><\/td><td id="crop-ta"><\/td><td><\/td><td><\/td><td id="crop-ts"><\/td><\/tr>'}


/* ---------- keeping controls in step with the model ---------- */
function sync(root){root=root||story;
  qa('[data-k]',root).forEach(el=>{if(el.closest('#m-score,#m-study'))return;const k=el.dataset.k,raw=FM.raw(k);
    if(el.classList.contains('seg'))qa('button',el).forEach(b=>b.setAttribute('aria-pressed',String(String(b.dataset.v)===String(raw))));
    else if(el.type==='checkbox')el.checked=raw==='Yes';
    else if('share' in el.dataset&&(el.disabled=FM.raw(k.replace('!D','!C'))!=='Yes'))el.value=''; // a crop that is not grown has no share
    else if(el!==document.activeElement){if(el.tagName==='SELECT')el.value=String(raw);else el.value='share' in el.dataset?+(raw*100).toFixed(2):typeof raw==='number'?+((el.dataset.pct?raw*100:raw).toPrecision(10)):raw??''}
    const f=el.closest('.f');if(f)f.classList.toggle('changed',changed(k))});
  qa('[data-lg]',root).forEach(el=>{const id=el.dataset.lg,v=lval(id);if(el.type==='checkbox')el.checked=v;else if(el!==document.activeElement)el.value=v;
    const f=el.closest('.f');if(f)f.classList.toggle('changed',!same($(id).type==='checkbox'?$(id).checked:+$(id).value,L_DEF[id]))});
  const sh=shares();qa('[data-wn]',root).forEach(el=>{if(el!==document.activeElement)el.value=+sh[+el.dataset.wn].toFixed(2)});
  qa('[data-wr]',root).forEach(el=>{if(el!==document.activeElement)el.value=sh[+el.dataset.wr]});
  {const t=shareTotal(),ok=sharesOk();qa('.w-warn:not(#crop-warn)',root).forEach(el=>{el.hidden=ok;const m=ok?'':`<b>Criteria ${t>100?'above':'below'} 100%<\/b> The total is ${+t.toFixed(2)}%. The results will update when it is 100%.`;if(el.innerHTML!==m)el.innerHTML=m})}
  const full=FM.raw(DB+'C13')==='Full mine';qa('[data-when]',root).forEach(el=>el.classList.toggle('off',(el.dataset.when==='full')!==full));
  qa('[data-model] button,#bar-model button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.m===S.model)))}

/* ---------- charts ---------- */
function cashChart(){const a=[],b=[];for(let i=0;i<26;i++){const col=i<24?String.fromCharCode(67+i):'A'+String.fromCharCode(65+i-24);a.push(g(DB+col+'124'));b.push(g(DB+col+'125'))}
  const W=680,H=280,L=56,R=118,T=14,B=30,all=[...a,...b].filter(isFinite);let lo=Math.min(0,...all),hi=Math.max(0,...all);if(hi===lo)hi=lo+1;
  const st=(()=>{const r=(hi-lo)/5,p=Math.pow(10,Math.floor(Math.log10(r))),m=r/p;return(m<=1?1:m<=2?2:m<=5?5:10)*p})();lo=Math.floor(lo/st)*st;hi=Math.ceil(hi/st)*st;
  const x=i=>L+i*(W-L-R)/25,y=v=>T+(hi-v)*(H-T-B)/(hi-lo),path=s=>s.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join('');
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative cash to NCL over 25 years, both options">`;
  for(let v=lo;v<=hi+1e-9;v+=st)s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="${Math.abs(v)<1e-9?'#77847C':'#E7ECE2'}"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${N(v)}<\/text>`;
  for(let i=0;i<=25;i+=5)s+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">${i?'Year '+i:'Start'}<\/text>`;
  const ser=[[a,'var(--m1)','Part sold',1],[b,'var(--m2)','NCL uses all',2]];let y1=y(a[25]),y2=y(b[25]);if(Math.abs(y1-y2)<16){const m=(y1+y2)/2;if(y1<y2){y1=m-8;y2=m+8}else{y1=m+8;y2=m-8}}
  ser.forEach(([v,c,n,m],i)=>{s+=`<path d="${path(v)}" fill="none" stroke="${c}" stroke-width="${m===S.model?3:2}" stroke-linejoin="round"/><circle cx="${x(25)}" cy="${y(v[25])}" r="4" fill="${c}" stroke="#fff" stroke-width="2"/><text class="lab" x="${x(25)+10}" y="${(i?y2:y1)+4}">${n}<\/text>`});
  const cur=S.model===1?a:b,pb=cur.findIndex(v=>v>=0);if(pb>0)s+=`<circle cx="${x(pb)}" cy="${y(cur[pb])}" r="5" fill="#fff" stroke="${S.model===1?'var(--m1)':'var(--m2)'}" stroke-width="2.5"/><text class="lab" x="${x(pb)+9}" y="${y(cur[pb])+18}">Money back in year ${pb}<\/text>`;
  s+=`<line id="cash-x" y1="${T}" y2="${H-B}" stroke="#16241D" stroke-dasharray="3 3" visibility="hidden"/><\/svg><div class="tip" id="cash-tip" hidden><\/div>`;
  S.cash={a,b,L,R,W};return s}
function hookCash(){const el=q('#cash-rel');if(!el||el.dataset.h)return;el.dataset.h=1;
  el.addEventListener('pointermove',e=>{const c=S.cash,svg=q('svg',el);if(!c||!svg)return;const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*c.W,i=Math.max(0,Math.min(25,Math.round((px-c.L)/((c.W-c.L-c.R)/25))));
    const X=c.L+i*(c.W-c.L-c.R)/25,ln=q('#cash-x',el),tip=q('#cash-tip',el);ln.setAttribute('x1',X);ln.setAttribute('x2',X);ln.setAttribute('visibility','visible');
    tip.hidden=false;tip.style.left=(X/c.W*r.width)+'px';tip.style.top=(e.clientY-r.top)+'px';tip.innerHTML=`<b>${i?'Year '+i:'Start'}<\/b><br>NCL uses all: ₹${N(c.b[i])} crore<br>Part sold: ₹${N(c.a[i])} crore`});
  el.addEventListener('pointerleave',()=>{const ln=q('#cash-x',el),tip=q('#cash-tip',el);if(ln)ln.setAttribute('visibility','hidden');if(tip)tip.hidden=true})}


/* ---------- the main page ---------- */
function renderMine(){const t=sel(),c=mc(),name=mineName(),suit=t.medium+t.high,f=fin(),set=(id,h)=>{const e=q('#'+id);if(e)e.innerHTML=h};
  buildTariff();
  const wf=q('#pg-mine .water-f');if(wf&&wf.dataset.f!=='Site_NCL!P'+siteRow()){wf.outerHTML=fld('Site_NCL!P'+siteRow(),{label:'Mine water available',unit:'lakh kL/yr',cls:'water-f'})}
  const full=FM.raw(DB+'C13')==='Full mine',irr=f.irr,pay=f.pay,payT=typeof pay==='number'?N(pay)+' years':E(String(pay)),ver=String(FM.get(DB+c+'87')||''),ok=/^Meets/.test(ver),pl0=S.model===1?91:107,p25=g(DB+c+'80');
  /* ----- finance results ----- */
  set('h-fin','Investment and returns');
  set('p-fin',`At ${E(name)}, Coal India invests <b>${crT(f.inv)}<\/b> and earns <b>${P(irr)} a year<\/b> on it. The money is back in <b>${payT}<\/b>, and the project makes <b>${crT(p25)}<\/b> in profit over 25 years.`);
  let pl='<tr><th><\/th>'+[1,2,3,4,5].map(i=>`<th>Year ${i}<\/th>`).join('')+'<th>5 years<\/th><\/tr>';
  for(let r=pl0;r<pl0+13;r++){const raw=String(FM.raw(DB+'B'+r)),lab=raw.replace(/^(Income|Expense) – /,'').replace(/ \(EBITDA\)/,''),totr=/^(TOTAL|NET|Operating)/.test(raw),lb=lab.toLowerCase().replace(/ncl/g,'NCL');
    pl+=`<tr class="${totr?'tot':''}"><td>${E(lb.charAt(0).toUpperCase()+lb.slice(1))}<\/td>${'CDEFGH'.split('').map(cc=>{const v=g(DB+cc+r);return`<td>${N(v,Math.abs(v)<100&&v!==0?1:0)}<\/td>`}).join('')}<\/tr>`}
  set('o-fin',`<div class="figs">${fig('Money invested',cr(f.inv),g(DB+c+'71')>0?`${crT(g(DB+c+'71'))} of it from a bank loan`:'all from Coal India’s own funds')}${fig('Return each year (IRR)',P(irr),'on Coal India’s own funds, over 25 years')}${fig('Money back in',typeof pay==='number'?N(pay)+'<small>years<\/small>':E(String(pay)),'')}${fig('Profit over 25 years',cr(p25),'after tax and depreciation')}${fig('Profit, first 5 years',cr(g(DB+c+'79')),'after tax and depreciation')}${fig('Value created today (NPV)',cr(f.npv),'at a required return of '+P(FM.raw(DB+'C26'),0))}<\/div>
   <div><span class="verdict${ok?'':' no'}">${E(ver)}<\/span> <span class="note">With “${MODEL[S.model]}”. The other option gives ${P(S.model===1?f.irr2:f.irr1)} a year.${String(FM.get(DB+c+'85'))!=='no loan'?` Loan cover (DSCR) at its lowest: ${E(typeof FM.get(DB+c+'85')==='number'?N(FM.get(DB+c+'85'),2)+'×':String(FM.get(DB+c+'85')))}; lenders look for at least ${N(FM.raw('Inputs!B7'),1)}×.`:''}<\/span><\/div>
   <div class="card"><h3>Cash to NCL, added up over 25 years <small>₹ crore<\/small><\/h3><div class="rel" id="cash-rel">${cashChart()}<\/div><\/div>
   <div class="card"><h3>Profit and loss, first five years <small>₹ crore, ${MODEL_L[S.model]}<\/small><\/h3><div class="scroll"><table class="t">${pl}<\/table><\/div><p class="note">Depreciation writes the plant off over ${N(FM.raw('Inputs!B117'))} years. Electricity falls a little each year as panels age (${P(FM.raw('Inputs!B39'),1)} in year 1, then ${P(FM.raw('Inputs!B40'),1)} a year).<\/p><\/div>`);
  const cr0=q('#cash-rel');if(cr0)delete cr0.dataset.h;hookCash();
  /* ----- jobs created ----- */
  const J=jobs(),L=k=>g('Labour!'+k),wd=FM.raw('Labour!B36'),nm=L('B41'),perM=k=>`${N(FM.raw('Labour!'+k))} at each mine × ${N(nm)} ${nm===1?'mine':'mines'}`,acres=g('Inputs!B135')*2.4711,per=(r,u)=>`One for every ${N(FM.raw('Labour!B'+r))} ${u}, and at least ${N(FM.raw('Labour!C'+r))}.`;
  set('h-jobs',`${N(J.year)} jobs each year, and ${N(J.once)} job-years to build it`);
  set('p-jobs',`Worked out from ${N(J.mw,1)} MW of solar and ${N(J.acres/HA_ACRE)} hectares under crops at ${E(name)}. A job-year is one person working full-time for one year.`);
  const jr=(a,b,d)=>`<tr><td>${a}<\/td><td><b>${b}<\/b><\/td><td class="how">${d}<\/td><\/tr>`;
  const JC=['var(--m2)','#8E6BB5','#B39CCF'],mwx=r=>`${N(r,2)} for each MW × ${N(J.mw,1)} MW`;
  set('o-jobs',`<div class="card"><h3>Jobs each year <small>full-time, while the project runs<\/small><\/h3><div class="stack" role="img" aria-label="Jobs each year by kind of work"><i style="flex:${J.farm};background:var(--green)"><\/i>${JOB_SK.map(([,p],i)=>`<i style="flex:${J.om*p};background:${JC[i]}"><\/i>`).join('')}<\/div>
    <div class="keys"><span><i class="sw" style="background:var(--green)"><\/i>Farming <b>${N(J.farm)}<\/b><\/span>${JOB_SK.map(([n,p],i)=>`<span><i class="sw" style="background:${JC[i]}"><\/i>Solar, ${n.toLowerCase()} <b>${N(J.om*p)}<\/b><\/span>`).join('')}<\/div>
    <div class="scroll"><table class="t jobs"><tr><th>Work<\/th><th>Jobs<\/th><th>How it is worked out<\/th><\/tr>
    ${jr('Farming',N(J.farm),`${N(J.pd,2)} person-days an acre × ${N(J.acres)} acres under crops ÷ ${N(J.days)} working days.`)}${jr('Running the solar plant',N(J.om),mwx(J.omr)+`. ${JOB_SK.map(([n,p])=>`${n} ${P(p,0)}`).join(', ')}.`)}
    <tr class="tot"><td>Each year<\/td><td>${N(J.year)}<\/td><td><\/td><\/tr><\/table><\/div>
    ${more('Farm work by task',`<div class="scroll"><table class="t"><tr><th>Task<\/th><th>Person-days an acre<\/th><th>Person-days a year<\/th><th>Jobs<\/th><\/tr>${J.tasks.map(([n,v])=>`<tr><td>${n}<\/td><td>${N(v,2)}<\/td><td>${N(v*J.acres)}<\/td><td>${N(v*J.acres/J.days)}<\/td><\/tr>`).join('')}<tr class="tot"><td>Total<\/td><td>${N(J.pd,2)}<\/td><td>${N(J.pd*J.acres)}<\/td><td>${N(J.farm)}<\/td><\/tr><\/table><\/div>`)}
    <p class="note">Farm work is measured on chickpea farms in Madhya Pradesh (Shilpa et al., 2017) and used here for every crop, with one crop a year. Solar figures: Almeida et al. (2026).<\/p><\/div>
   <div class="card"><h3>Work to build it <small>job-years, one time only<\/small><\/h3><div class="scroll"><table class="t jobs"><tr><th>Work<\/th><th>Job-years<\/th><th>How it is worked out<\/th><\/tr>${J.build.map(([n,r,v])=>jr(n,N(v),mwx(r)+'.')).join('')}<tr class="tot"><td>To build it<\/td><td>${N(J.once)}<\/td><td><\/td><\/tr>
    <tr><td>Added up over ${N(J.yrs)} years<\/td><td><b>${N(J.once+J.year*J.yrs)}<\/b><\/td><td class="how">${N(J.once)} to build it + ${N(J.year)} each year × ${N(J.yrs)} years.<\/td><\/tr><\/table><\/div><\/div>
   <div class="card"><h3>Staffing used for the wage costs<\/h3><p class="note">The financial results pay for this staffing, not for the published figures above.<\/p><div class="scroll"><table class="t jobs"><tr><th>Role<\/th><th>People<\/th><th>How it is worked out<\/th><\/tr>
${PER_MINE?`    ${jr('Site engineers',N(L('B6')),perM('B31'))}${jr('Technicians, electricians and supervisors',N(L('B7')),perM('B32'))}${jr('Security guards',N(L('B8')),perM('B33'))}${jr('Farm supervisors',N(L('B13')),perM('B34'))}
    ${jr('Panel washing',N(L('B42'))+` people<br><span class="wsum">${N(L('B10'))} person-days<\/span>`,`${N(g('Tech_Design!B13'))} panels × ${N(FM.raw('Inputs!B96'))} washes a year ÷ ${N(FM.raw('Inputs!B98'))} panels a person a day = ${N(L('B10'))} person-days. Divided by ${N(FM.raw('Labour!B36'))} working days = ${N(L('B42'))} people.`)}
    ${jr('Field labour: planting',N(L('B43'))+` people<br><span class="wsum">${N(L('B44'))} person-days<\/span>`,`${N(FM.raw('Labour!B35'))} people at each mine × ${N(nm)} ${nm===1?'mine':'mines'}, for ${N(FM.raw('Labour!B37'))} days a year.`)}
    ${jr('Field labour: upkeep',N(L('B45'))+` people<br><span class="wsum">${N(L('B46'))} person-days<\/span>`,`${N(FM.raw('Labour!B38'))} people for every 10 acres × ${N(acres)} acres under crops, all year.`)}`:`    ${jr('Site engineers',N(L('B6')),per(31,'MW'))}${jr('Technicians and electricians',N(L('B7')),per(32,'MW'))}${jr('Security guards',N(L('B8')),`${N(FM.raw('Labour!B34'))} for each post, with one post for every ${N(FM.raw('Labour!B33'))} MW, and at least ${N(FM.raw('Labour!C33'))}.`)}${jr('Farm supervisors',N(L('B13')),per(35,'hectares under crops'))}
    ${jr('Panel washing',N(L('B10')/wd)+` people<br><span class="wsum">${N(L('B10'))} person-days<\/span>`,`${N(g('Tech_Design!B13'))} panels × ${N(FM.raw('Inputs!B96'))} washes a year ÷ ${N(FM.raw('Inputs!B98'))} panels a person a day = ${N(L('B10'))} person-days. Divided by ${N(wd)} working days = ${N(L('B10')/wd)} people.`)}
    ${jr('Field labour',N(L('B12')/wd)+` people<br><span class="wsum">${N(L('B12'))} person-days<\/span>`,`The days of work each crop needs on a hectare × its area: ${N(L('B12')/g('Inputs!B135'),0)} days a hectare on average over ${N(g('Inputs!B135'))} hectares. Divided by ${N(wd)} working days = ${N(L('B12')/wd)} people.`)}`}
    <tr class="tot"><td>All together, full-time<\/td><td>${N(f.staff)}<\/td><td class="how">Engineers, technicians, guards and supervisors, plus washing and field person-days ÷ ${N(FM.raw('Labour!B36'))} working days.<\/td><\/tr><\/table><\/div><\/div>
   <div class="card"><h3>What they are paid in a year<\/h3><table class="t kv"><tr><td>Engineers, technicians and guards<\/td><td>${crT(L('D9')/100)}<\/td><\/tr><tr><td>Panel washing<\/td><td>${crT(L('D10')/100)}<\/td><\/tr><tr><td>Field labour<\/td><td>${crT(L('D12')/100)}<\/td><\/tr><tr><td>Farm supervisors<\/td><td>${crT(L('D13')/100)}<\/td><\/tr><tr class="tot"><td>Of which wages to local workers<\/td><td>${crT(f.wages)}<\/td><\/tr><\/table><p class="note">Local workers here means washing, field labour, farm supervisors and guards.<\/p><\/div>`);
  /* ----- crops ----- */
  qa('#crop-t [data-o]').forEach(td=>{const k=td.dataset.o,v=g(k);td.textContent=/F\d+$/.test(k)?N(v,1)+' ha':'₹'+N(v,1)+' lakh'});
  qa('#crop-t .croprow').forEach(tr=>tr.classList.toggle('offc',FM.raw(DB+'C'+tr.dataset.r)!=='Yes'));
  {const t=cropTotal(),n=cropOn().length,ok=!n||Math.abs(t-100)<0.05,w=$('crop-warn');set('crop-tp',(ok&&n?100:+t.toFixed(2))+' %');$('crop-tp').classList.toggle('over',!ok);
    w.hidden=ok;w.innerHTML=ok?'':`<b>Land shares ${t>100?'above':'below'} 100%<\/b> The total is ${+t.toFixed(2)}%. Until it is 100%, the results use the shares scaled ${t>100?'down':'up'} to 100%.`}
  set('crop-ta',N(g('Crops!H23'))+' ha');set('crop-ts','₹'+N(g('Crops!N23'),1)+' lakh');
  const wn=f.wNeed,wa=f.wAvail,wm=Math.max(wn,wa,g('Water!B22')/1e5)||1,grown=[];for(let r=53;r<=60;r++)if(FM.raw(DB+'C'+r)==='Yes')grown.push(String(FM.raw(DB+'B'+r)).replace(/\s*\(.*\)/,'').toLowerCase());
  const fl=L('D12')/100,cult=g('Opex!G18')/100;
  set('h-crops',`${N(f.cult)} hectares under ${grown.length} ${grown.length===1?'crop':'crops'}`);
  set('p-crops',`At ${E(name)} the land between and under the panels grows ${grown.length?E(grown.slice(0,-1).join(', ')+(grown.length>1?' and ':'')+grown.slice(-1)):'nothing yet'}. Sales begin at <b>${crT(f.crop)}<\/b> a year.`);
  set('o-crops',`<div class="two"><div class="card"><h3>Farm money, first year<\/h3><table class="t kv"><tr><td>Crop sales<\/td><td><b>${crT(f.crop)}<\/b><\/td><\/tr><tr><td>Field labour<\/td><td>${crT(fl)}<\/td><\/tr><tr><td>Seed, fertiliser, machinery and other costs<\/td><td>${crT(cult-fl)}<\/td><\/tr><tr><td>Water and farm supervisors<\/td><td>${crT((g('Opex!G19')+g('Opex!G20'))/100)}<\/td><\/tr><tr class="tot"><td>${f.farmNet<0?'Farm runs short by':'Left for NCL'}<\/td><td>${crT(Math.abs(f.farmNet))}<\/td><\/tr><\/table><p class="note">${f.farmNet<0?PER_MINE?'With upkeep at '+N(FM.raw('Labour!B38'))+' people for every 10 acres, field labour costs more than the crops earn. The solar income covers it. Change the staffing on the Jobs tab.':'Growing the crops costs more than they earn in the first year. The solar income covers it.':'Crops are a small part of the money. Their value is the land staying in farming, and the work.'}<\/p><\/div>
   <div class="card"><h3>Water <small>lakh kilolitres a year<\/small><\/h3><div class="bars">${brow('Needed by crops and panel washing',wn,wm,N(wn,1),'var(--green)')}${brow('Mine water available',wa,wm,N(wa,1),'#3B82B8')}${brow('Rain that can be caught off the panels',g('Water!B22')/1e5,wm,N(g('Water!B22')/1e5,1),'#9CC3DE')}<\/div><\/div><\/div>`);
  /* ----- others: land ----- */
  const uns=t.total-suit;
  set('h-land','How much of the land is suitable?');set('p-land',`${N(suit)} of ${N(t.total)} hectares (${P(suit/t.total,0)}) are suitable for panels and crops together`);
  set('o-land',`<div class="card"><h3>How the ${N(t.total)} hectares at ${E(name)} divide<\/h3><div class="stack" role="img" aria-label="Suitable and unsuitable land"><i style="flex:${suit};background:#0077BB" title="Suitable"><\/i><i style="flex:${uns};background:#F39A55" title="Unsuitable"><\/i><\/div>
    <div class="keys"><span><i class="sw" style="background:#0077BB"><\/i>Suitable <b>${N(suit)} ha<\/b><\/span><span><i class="sw" style="background:#F39A55"><\/i>Unsuitable <b>${N(uns)} ha<\/b><\/span><\/div>
    <p class="note">Suitable land scores well across the ${D.criteria.length} criteria. Unsuitable land scores low, is still being mined, has the wrong land cover, or is a parcel too small to use. The picture follows the map at the top of the page.<\/p><\/div>`);
  /* ----- others: power ----- */
  set('h-solar','How much power fits on that land?');set('p-solar',`${N(f.mw,1)} MW of panels, making about ${N(f.units,1)} crore units of electricity in the first year`);
  const en=[['Sunlight on flat ground',N(g('Energy!B4')),'kWh/m² a year'],['Sunlight on the tilted panels',N(g('Energy!B5')),'kWh/m² a year'],['Share left after dust, heat and wiring losses',P(g('Energy!B6')),''],['Electricity from each kW of panels',N(g('Energy!B7')),'units a year'],['Share of the year at full output',P(g('Energy!B8')),'']];
  set('o-solar',`${!full&&f.land>suit+0.5?`<p class="warn">This size needs ${N(f.land)} hectares, more than the ${N(suit)} suitable at ${E(name)}.<\/p>`:''}<div class="figs">${fig('Solar capacity',N(f.mw,1)+'<small>MW<\/small>',full?P(FM.raw(DB+'C15'),0)+' of the suitable land':'size typed in')}${fig('Electricity, first year',N(f.units,1)+'<small>crore units<\/small>','1 unit = 1 kWh')}${fig('Land under panels and crops',N(f.land)+'<small>ha<\/small>',N(f.cult)+' ha stay cultivated')}${fig('CO₂ avoided, first year',N(f.co2/1e5,2)+'<small>lakh tonnes<\/small>','against grid power')}<\/div>
   <div class="two"><div class="card"><h3>From sunlight to electricity<\/h3><table class="t kv">${en.map(([l,v,u])=>`<tr><td>${l}<\/td><td><b>${v}<\/b> ${u}<\/td><\/tr>`).join('')}<\/table><p class="note">Panels lose ${P(FM.raw('Inputs!B39'),1)} of their output in the first year and ${P(FM.raw('Inputs!B40'),1)} each year after. The 25-year results include this.<\/p><\/div>
   <div class="card"><h3>What gets built<\/h3><table class="t kv"><tr><td>Solar panels<\/td><td><b>${N(g('Tech_Design!B13'))}<\/b><\/td><\/tr><tr><td>Inverters<\/td><td><b>${N(g('Tech_Design!B32'))}<\/b><\/td><\/tr><tr><td>Output the inverters can deliver (AC)<\/td><td><b>${N(g('Tech_Design!B31'),1)}<\/b> MW<\/td><\/tr><tr><td>Steel for the raised structure<\/td><td><b>${N(g('Tech_Design!B35'))}<\/b> tonnes<\/td><\/tr><tr><td>Distance between panel rows<\/td><td><b>${N(g('Tech_Design!B20'),1)}<\/b> m<\/td><\/tr><tr><td>Open strip left for crops<\/td><td><b>${N(g('Tech_Design!B21'),1)}<\/b> m<\/td><\/tr><\/table><\/div><\/div>`);
  /* ----- others: cost ----- */
  const items=[];for(let r=128;r<=135;r++)items.push([String(FM.raw(DB+'B'+r)),g(DB+'C'+r)]);const top=[...items].sort((a,b)=>b[1]-a[1]),mx=top[0][1];
  set('h-cost','What does it cost to build?');set('p-cost',`${crT(f.inv)}, or ₹${N(f.inv/f.mw,2)} crore for each MW`);
  set('o-cost',`<div class="card"><h3>Where the investment goes <small>₹ crore<\/small><\/h3><div class="bars">${items.map(([l,v])=>brow(l,v,mx,N(v,v<100?1:0))).join('')}<\/div><div class="brow" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><span><b>Total<\/b><\/span><i style="width:0;min-width:0"><\/i><span>${N(f.inv)}<\/span><\/div>
    <p class="note">${E(top[0][0])} and ${E(top[1][0].toLowerCase())} are the two largest items.<\/p><\/div>`);
  /* ----- others: who uses the electricity ----- */
  const lc=lcoe(),tar=g(DB+'C48'),sale=g(DB+'E48'),pm=Math.max(lc,tar,sale),need=g(DB+c+'86'),buy=FM.raw(DB+'C33');
  set('h-power','Who uses the electricity?');set('p-power',`A unit costs ₹${N(lc,2)} to make, replaces grid power at ₹${N(tar,2)}, and sells for ₹${N(sale,2)}`);
  set('o-power',`<div class="card"><h3>One unit of electricity <small>₹ per unit, ${E(String(f.region))} tariff<\/small><\/h3><div class="bars">${brow('Cost to make it here',lc,pm,'₹'+N(lc,2),'var(--ink3)')}${brow('Grid price NCL pays today',tar,pm,'₹'+N(tar,2),'var(--m2)')}${brow('Price the grid pays for it',sale,pm,'₹'+N(sale,2),'var(--m1)')}<\/div><p class="note">That gap is why using the power pays better than selling it.<\/p><\/div>
   <div class="figs">${fig('Saving on NCL’s power bill, year 1',cr(g(DB+c+'73')),MODEL[S.model])}${fig('Sales to the grid, year 1',cr(g(DB+c+'74')),P(g(DB+c+'69'),0)+' of the power is sold')}${fig('Worth of each unit made',`₹${N(g(DB+c+'76'),2)}`,'after grid losses and charges')}${fig('Power NCL must be able to use',N(need,1)+'<small>crore units<\/small>',need>buy?`More than the ${N(buy,1)} crore units NCL buys: lower the self-use share or the size`:`NCL buys ${N(buy,1)} crore units a year`)}<\/div>`);
  set('h-sens','Which financial numbers move the results most?');set('p-sens',`How the yearly return (${P(irr)} now) changes if one number alone is different`);
  if(S.sensVer!==S.ver){clearTimeout(S.st);S.st=setTimeout(renderSens,250)}}
function renderSens(){if(S.page!=='mine'||S.tab!=='others'||!q('#acc-sens').open)return;const c=mc(),irr=()=>g(DB+c+'81'),base=irr(),sc=scenCol(),tr=tariffRow();
  const run=(k,v)=>{const o=FM.raw(k);FM.set(k,v);const r=irr();FM.set(k,o);return r},mul=(k,m)=>run(k,FM.raw(k)*m);
  const rows=[['Grid power price NCL pays','10% lower','10% higher',mul(DB+'C'+tr,.9),mul(DB+'C'+tr,1.1)],['Cost of building','10% dearer','10% cheaper',mul(DB+'C39',1.1),mul(DB+'C39',.9)],
   ['Electricity generated','5% less','5% more',mul('Inputs!'+sc+'126',.95),mul('Inputs!'+sc+'126',1.05)],['Running costs','10% higher','10% lower',mul('Inputs!'+sc+'130',1.1),mul('Inputs!'+sc+'130',.9)],
   ['Crop prices','20% lower','20% higher',mul('Inputs!'+sc+'129',.8),mul('Inputs!'+sc+'129',1.2)],['Bank loan','no loan','loan for 70%',run(DB+'C22',0),run(DB+'C22',.7)]];
  if(S.model===1)rows.push(['Share NCL uses itself','25%','75%',run(DB+'C28',.25),run(DB+'C28',.75)]);
  rows.sort((a,b)=>Math.abs(b[4]-b[3])-Math.abs(a[4]-a[3]));S.sensVer=S.ver;
  const vals=rows.flatMap(r=>[r[3],r[4]]).filter(isFinite),lo=Math.min(base,...vals),hi=Math.max(base,...vals),W=760,X0=330,X1=590,rh=34,H=rows.length*rh+30,x=v=>X0+(v-lo)/((hi-lo)||1)*(X1-X0);
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Change in yearly return when one number changes">`;
  rows.forEach((r,i)=>{const y=i*rh+6,lf=r[3]<=r[4]?[r[3],r[1]]:[r[4],r[2]],rt=r[3]<=r[4]?[r[4],r[2]]:[r[3],r[1]];
   s+=`<text class="lab" x="0" y="${y+16}">${E(r[0])}<\/text><rect x="${x(Math.min(r[3],base))}" y="${y+3}" width="${Math.abs(x(r[3])-x(base))}" height="18" rx="3" fill="#D9B9AE"/><rect x="${x(Math.min(r[4],base))}" y="${y+3}" width="${Math.abs(x(r[4])-x(base))}" height="18" rx="3" fill="var(--green)"/>
    <text x="${x(Math.min(lf[0],base))-8}" y="${y+16}" text-anchor="end">${Math.abs(lf[0]-base)<5e-4?'':E(lf[1])+': '+P(lf[0])}<\/text><text x="${x(Math.max(rt[0],base))+8}" y="${y+16}">${Math.abs(rt[0]-base)<5e-4?'':E(rt[1])+': '+P(rt[0])}<\/text>`});
  s+=`<line x1="${x(base)}" x2="${x(base)}" y1="0" y2="${H-22}" stroke="#16241D"/><text class="lab" x="${x(base)}" y="${H-6}" text-anchor="middle">Now ${P(base)}<\/text><\/svg>`;
  const e=q('#o-sens');if(e)e.innerHTML=`<div class="card"><h3>Yearly return if one number changes <small>green is the better case<\/small><\/h3>${s}<\/div>`}


/* ---------- compare ---------- */
const CMPC=[['total','Mine area','ha',0],['suit','Suitable land','ha',0],['share','Share suitable','%',0],['cult','Land under crops','ha',0],['inv','Investment','₹ crore',0],['profit','Profit over 25 years','₹ crore',0],['irr','Return a year','%',1]];
function renderCompare(){const pg=q('#pg-compare');if(!pg.dataset.b){pg.dataset.b=1;pg.innerHTML=`<div class="pagehead"><h1>The ${NW()} mines, side by side<\/h1><p id="cmp-lede"><\/p><\/div><p class="swipe">Swipe the table sideways to see every column.<\/p><div class="scroll"><table class="cmp" id="cmp-t"><\/table><\/div><p class="note" id="cmp-n"><\/p>`}
  const rows=allMines(),cols=CMPC,sk=S.cmpSort&&cols.some(c=>c[0]===S.cmpSort)?S.cmpSort:'suit';
  const val=(r,k)=>{let v=r[k];if(k==='share'||k==='irr')v=v*100;return typeof v==='number'?v:NaN};
  const mines=rows.filter(r=>r.i>=0).sort((a,b)=>{const x=val(a,sk),y=val(b,sk);return(isNaN(x)?1:isNaN(y)?-1:(x-y)*S.cmpDir)}),all=rows.find(r=>r.i<0),mx=Math.max(...mines.map(r=>val(r,sk)).filter(isFinite),1e-9);
  const grown=[];for(let r=53;r<=60;r++)if(FM.raw(DB+'C'+r)==='Yes')grown.push(String(FM.raw(DB+'B'+r)).replace(/\s*\(.*\)/,'').toLowerCase());
  q('#cmp-lede').innerHTML=`There are <b>${mines.length} mines<\/b> covering ${N(all.total)} hectares, and <b>${N(all.suit)} hectares<\/b> (${P(all.share,0)}) are suitable for panels and crops together. ${mines.some(r=>r.blank)?`${E(mines.filter(r=>r.blank).map(r=>r.name).join(', '))} has no land use plate, so it is left blank. Every other mine has suitable land`:'Every mine has suitable land'}, and the same crops can be grown at each: ${E(grown.join(', '))}. Click a column to sort; click a mine to open it.`;
  const cell=(r,[k,,u,d])=>{const v=val(r,k),t=isFinite(v)?N(v,d)+(u==='%'?'%':''):'–';return k===sk&&r.i>=0&&isFinite(v)?`<td class="bar-c"><i style="width:${Math.max(0,v/mx)*88}%"><\/i><span>${t}<\/span><\/td>`:`<td>${t}<\/td>`};
  q('#cmp-t').innerHTML=`<tr><th>Mine<\/th>${cols.map(([k,n,u])=>`<th data-s="${k}" class="${k===sk?'on':''}" tabindex="0">${n}${k===sk?(S.cmpDir<0?' ↓':' ↑'):''}${u&&u!=='%'?`<small>${u}<\/small>`:''}<\/th>`).join('')}<\/tr>`
   +mines.map(r=>`<tr><td><a href="${H(r.i,'fin')}">${E(r.name)}<\/a>${r.state?` <span class="wsum">${E(String(r.state))}<\/span>`:''}<\/td>${cols.map(c=>cell(r,c)).join('')}<\/tr>`).join('')
   +`<tr class="all"><td><a href="${H(-1,'fin')}">All ${NM()} mines<\/a><\/td>${cols.map(c=>cell(all,c)).join('')}<\/tr>`;
  q('#cmp-n').textContent=`Each mine uses all of its own suitable land, with the weights and assumptions as they stand now. Investment, profit and return are for the option “${MODEL[S.model]}”. Mines overlap a little, so the total is less than the sum of the rows.`}

/* ---------- method and assumptions ---------- */
const SUMS={J:()=>{const j=jobs();return`${N(j.once/j.mw||0,2)} job-years to build each MW, then ${N(j.omr,2)} jobs a year for each MW and ${N(j.pd,2)} person-days a year for each acre of crops`},
  T:()=>`In use: ${reg(FM.get(DB+'C35'))}. NCL pays ₹${N(g(DB+'C48'),2)} a unit to the grid; the grid pays ₹${N(g(DB+'E48'),2)} a unit`,
  1:()=>`Building starts in financial year ${FM.raw('Inputs!B6')}`,
  2:()=>`Sunlight ${N(g('Inputs!B9'),2)} kWh/m² a day; mine water ${N(g('Inputs!B11'),1)} lakh kL a year`,
  3:()=>`${N(FM.raw('Inputs!B17'))} W panels, tilted ${N(FM.raw('Inputs!B21'))}°, ${N(FM.raw('Inputs!B23'),1)} m above the ground, DC to AC ratio ${N(FM.raw('Inputs!B24'),2)}`,
  4:()=>`${P(g('Energy!B6'))} of the sunlight on the panels becomes electricity; panels lose ${P(FM.raw('Inputs!B39'),1)} in year 1, then ${P(FM.raw('Inputs!B40'),1)} a year`,
  5:()=>`Whole project ${crT(g(DB+'C136'))}, or ₹${N(g(DB+'C136')/g(DB+'C18'),2)} crore for each MW`,
  6:()=>`Farm set-up ${crT(g(DB+'C133'))}`,
  7:()=>`Running the solar plant costs ${crT(g('Opex!G14')/100)} in the first year`,
  8:()=>`${N(g('Labour!B17'))} people in a normal year; ${crT(g('Labour!D19')/100)} a year in local wages`,
  9:()=>`Crops and panel washing need ${N(g('Water!B19')/1e5,1)} lakh kL a year`,
  10:()=>`Crop sales ${crT(g('Opex!G17')/100)} in the first year`,
  11:()=>`Income tax ${P(FM.raw('Inputs!B121'),2)}; plant written off over ${N(FM.raw('Inputs!B117'))} years`};
const CRE={ghi:/ghi/i,slope:/^slope/i,aspect:/aspect/i,wind:/wind/i,substation:/substation/i,soil:/soil/i,pm25:/pm/i,lulc:/^land use/i,landuse:/^land use/i,reservoir:/reservoir/i,rain:/precip/i,minewater:/mine water/i};
/* turn a run of "heading, text, heading, text" into collapsible sections */
function accWrap(root,openRe){let cur=null;[...root.childNodes].forEach(n=>{if(n.nodeType===1&&n.tagName==='H3'){cur=document.createElement('details');cur.className='acc dacc';cur.innerHTML=`<summary><span class="acc-t">${E(n.textContent)}<\/span>${chev}<\/summary><div class="acc-b"><\/div>`;if(openRe&&openRe.test(n.textContent))cur.open=true;root.insertBefore(cur,n);n.remove()}else if(cur)cur.lastChild.appendChild(n)})}
function buildMethod(){const pg=q('#pg-method');S.hints=true;
  /* one line about each criterion, taken from the study's own text */
  S.ci={};S.cg=[];qa('#view-methods .crit-group').forEach(gp=>{const gn=(gp.querySelector('h4')||{}).textContent||'';S.cg.push(gn);qa('li',gp).forEach(li=>{const b=li.querySelector('b');if(!b)return;const c=D.criteria.find(c=>CRE[c.key]&&CRE[c.key].test(b.textContent));if(c)S.ci[c.key]={g:gn,t:li.textContent.replace(b.textContent,'').replace(/^\s*:\s*/,'')}})});
  pg.innerHTML=`<div class="pagehead"><h1>Method and assumptions<\/h1><p>How the land was scored, and every number behind the results. Change any of them and the results above follow at once.<\/p><\/div>
   <div class="tabs" id="m-tabs"><button type="button" class="mt-1" data-t="study" aria-pressed="true"><i><\/i>The study<\/button><button type="button" class="mt-2" data-t="score"><i><\/i>Agri-PV assumptions<\/button><button type="button" class="mt-3" data-t="asm"><i><\/i>Finance assumptions and labour<\/button><\/div>
   <div id="m-study"><div class="doc" id="m-study-doc"><\/div><h2 class="mh">${D.criteria.length===12?'Twelve':'Eleven'} things decide whether land is suitable<\/h2><p class="mp">Each 30 metre square of mine land gets a score of 1, 2 or 3 on every one of these.<\/p><div id="m-crit"><\/div><div class="doc" id="m-refs"><div class="panel"><\/div><\/div><\/div>
   <div class="doc" id="m-score" hidden><\/div><div id="m-asm" hidden><\/div>`;
  const iv=$('view-introduction'),mv=$('view-methods');if(iv)q('#m-study-doc').append(...iv.childNodes);if(mv)q('#m-score').append(...mv.childNodes);
  qa('.fin-step6,.next-page',pg).forEach(e=>e.remove());qa('#m-score details.page-refs').forEach(e=>e.remove());
  {const p=q('#m-study-doc .panel');if(p){const h=p.querySelector('h2');if(h){const h3=document.createElement('h3');h3.textContent='Introduction';h.replaceWith(h3)}accWrap(p,/Introduction/)}
   const r=q('#m-study-doc details.page-refs');if(r){r.className='acc dacc';const s=r.querySelector('summary');s.innerHTML=`<span class="acc-t">References<\/span>${chev}`;const b=document.createElement('div');b.className='acc-b';[...r.childNodes].forEach(n=>{if(n!==s)b.appendChild(n)});r.appendChild(b);q('#m-refs .panel').appendChild(r)}
   const m=q('#m-score .panel');if(m)accWrap(m,/Step 3/)}
  q('#m-score').addEventListener('change',()=>{S.rules=true;beginEdit()},true);
  const dk=(r,o)=>fld(DB+'C'+r,{hint:clean(FM.raw(DB+'E'+r)),...o}),grp=(id,t,body)=>`<details class="acc asm"><summary><span class="acc-t">${E(t)}<\/span><span class="acc-s" data-sum="${id}"><\/span>${chev}<\/summary><div class="acc-b">${body}<\/div><\/details>`;
  const sc=['Capital cost','Energy generation','Electricity tariff','Crop yield','Crop price','Operating cost'],pc=v=>Math.abs(v-1)<1e-9?'as entered':(v>1?N((v-1)*100)+'% higher':N((1-v)*100)+'% lower');
  let h=`<input class="asm-find" id="asm-find" type="search" placeholder="Find an assumption, for example steel or tariff" aria-label="Find an assumption">`;
  h+=`<div class="asm-g"><h3>Main settings<\/h3><div class="f"><span class="f-l">1 crore = 100 lakh<\/span><\/div>${fld(DB+'C13',{label:'How to set the size of the plant',names:['Type a size','Use the suitable land'],hint:'Use the suitable land: the plant fills the land the map finds suitable at the mine chosen above. Type a size: you enter the MW yourself.'})}${dk(14,{label:'Size of the plant when you type it',unit:'MW',when:'type',hint:' '})}${dk(15,{label:'Share of the suitable land used',when:'full'})}${[17,22,24,25,26,28,30,31,32,33,34,37,38,39].map(r=>dk(r,r===34?{select:1,names:FM_DV[DB+'C34'].map(reg)}:{select:1})).join('')}${lfld('density','Solar capacity per hectare (MW/ha)',{hint:clean(FM.raw(DB+'E16'))})}
    ${fld(DB+'C40',{label:'Scenario',opts:[1,2,3],names:['Base','Conservative','Optimistic'],hint:'A quick way to test a worse or a better case without changing each number.'})}
    <details class="more"><summary><i class="chev sm"><\/i>What base, conservative and optimistic mean<\/summary><p class="note" style="margin:4px 0 10px">Base uses every number exactly as entered. Conservative assumes things go worse than planned, optimistic that they go better. Each scenario nudges six groups of numbers at once:<\/p><div class="scroll"><table class="t"><tr><th><\/th><th>Base<\/th><th>Conservative<\/th><th>Optimistic<\/th><\/tr>${sc.map((n,i)=>`<tr><td>${n}<\/td>${'BCD'.split('').map(c=>`<td>${pc(FM.raw('Inputs!'+c+(125+i)))}<\/td>`).join('')}<\/tr>`).join('')}<\/table><\/div><\/details><\/div>`;
  h+=grp('J','Jobs created',jobFields()+`<h4 class="sub">Farm work on each acre<\/h4>`+taskFields());
  h+=grp('T','Tariff table',`<div class="scroll"><table class="t"><tr><th>Region<\/th>${'CDEFG'.split('').map(c=>`<th>${E(clean(FM.raw(DB+c+'43')))}<\/th>`).join('')}<\/tr>${[44,45,46,47].map(r=>`<tr><td>${E(reg(FM.raw(DB+'B'+r)))}<\/td>${'CDEFG'.split('').map(c=>{const k=DB+c+r,p=finPct(k);S.labels[k]=reg(FM.raw(DB+'B'+r))+' tariff';return`<td><input type="number" step="any" data-k="${k}"${p?' data-pct="1"':''} aria-label="${E(reg(FM.raw(DB+'B'+r))+', '+FM.raw(DB+c+'43'))}">${p?' %':''}<\/td>`}).join('')}<\/tr>`).join('')}<\/table><\/div>`);
  let cur=null,body='';const flush=()=>{if(cur){if(cur.id===8)body+=PER_MINE?`<h4 class="sub">Staff kept at each mine, and field labour<\/h4>`+[31,32,33,34,35,37,38,36].map(r=>fld('Labour!B'+r,{label:clean(FM.raw('Labour!A'+r)),unit:'',hint:clean(FM.raw('Labour!E'+r))})).join(''):`<h4 class="sub">Staff to run the plant, and field labour<\/h4>`+staffRows()+minRows()+fld('Labour!B36',{label:clean(FM.raw('Labour!A36')),unit:'days',hint:clean(FM.raw('Labour!E36'))})+fieldRows();h+=grp(cur.id,cur.t,body)}body=''};
  for(let r=4;r<=122;r++){const a=FM.raw('Inputs!A'+r),k='Inputs!B'+r,b=FM.raw(k);if(a==null)continue;
    if(b==null&&!FM.isFormula(k)&&/^\d+\./.test(String(a))){flush();cur={id:+String(a).match(/^\d+/)[0],t:clean(String(a).replace(/^\d+\.\s*/,'').replace(/\s*\(.*$/,''))};continue}
    if(b==null||FM.isFormula(k)||FM_LINKED[k]||(typeof b!=='number'&&!FM_DV[k]))continue;body+=fld(k,{hint:clean(FM.raw('Inputs!D'+r))})}
  flush();q('#m-asm').innerHTML=h;S.hints=false;sync(pg)}
function renderMethod(){qa('#m-asm [data-sum]').forEach(e=>{try{e.textContent=SUMS[e.dataset.sum]?SUMS[e.dataset.sum]():''}catch(x){e.textContent=''}});
  const tint=['sun','leaf','water'];
  q('#m-crit').innerHTML=S.cg.map((gn,gi)=>`<div class="cgrp ${tint[gi%3]}"><h3>${E(gn.replace(/ Criteria$/,''))}<\/h3><div class="cgrid">${D.criteria.map((c,j)=>S.ci[c.key]&&S.ci[c.key].g===gn?`<div class="ccard"><b>${E(c.label)}<\/b><span>${E(S.ci[c.key].t)}<\/span><\/div>`:'').join('')}<\/div><\/div>`).join('');}

/* ---------- bar, render, routes ---------- */
function renderBar(){const bl=blankMine(selected),k=kp(),b=S.base,T=[['suit','Suitable land',N(k.suit)+'<small>ha<\/small>',0],['mw','Solar capacity',N(k.mw,1)+'<small>MW<\/small>',1],['inv','Investment',cr(k.inv),0],['irr','Return a year',P(k.irr),null],['pay','Money back in',typeof k.pay==='number'?N(k.pay)+'<small>years<\/small>':E(String(k.pay)),0],['jobs','Jobs each year',N(k.jobs),0]];
  q('#kpis').innerHTML=T.map(([id,l,v,d])=>{let fl=false;if(b&&typeof k[id]==='number'&&typeof b[id]==='number'&&!same(k[id],b[id])){const df=id==='irr'?(k[id]-b[id])*100:k[id]-b[id];fl=Math.abs(df)>=(id==='irr'||d===1?0.05:0.5)}
    return`<div class="kpi${fl?' flash':''}" data-kpi="${id}"><b>${l}<\/b><strong>${bl?'–':v}<\/strong><\/div>`}).join('');
  qa('.lg-suit').forEach(e=>e.textContent=suitText());
  clearTimeout(S.ft);S.ft=setTimeout(()=>qa('.kpi.flash').forEach(e=>e.classList.remove('flash')),900);
  $('mine-title').value=selected;if(document.activeElement&&document.activeElement.id==='bar-mine')return;
  const ch=changes();q('#bar-2').innerHTML=(S.page==='mine'&&!bl?TABS.map(([id,n])=>`<button type="button" class="tab t-${id}${id===S.tab?' on':''}" data-tab="${id}"><i><\/i>${n}<\/button>`).join(''):'')+`<span class="sp"><\/span><label class="minesel">Mine <select id="bar-mine" aria-label="Mine">${mineOpts()}<\/select><\/label><span class="chg" title="${E(ch.join(', '))}">${ch.length?ch.length+(ch.length===1?' change':' changes')+' from the starting values':'Starting values'}<\/span>${ch.length?'<button type="button" class="reset" id="reset-all">Reset everything<\/button>':''}`;
  $('bar-mine').value=selected;barSizes()}
/* the result boxes stick to the top of the page and the tabs row sticks under them */
function barSizes(){const k=q('#bar').offsetHeight,t=q('#bar-t').offsetHeight,st=document.documentElement.style;st.setProperty('--kpih',k+'px');st.setProperty('--barh',k+t+'px');return k}
function fitMap(){const W=canvas.clientWidth,H0=canvas.clientHeight;if(!W||!H0)return;const pt=52,pb=8,Hh=H0-pt-pb,[x0,y0,x1,y1]=boundsOf(selected),s=Math.min(W/(x1-x0),Hh/(y1-y0));
  fit();view={s,tx:(W-(x1-x0)*s)/2-x0*s,ty:pt+(Hh-(y1-y0)*s)/2-y0*s};draw()}
function placeMap(host){if(!host)return;if(S.mapHost!==host){host.appendChild(S.map);S.mapHost=host}requestAnimationFrame(()=>requestAnimationFrame(fitMap))}
/* a card with the mine's numbers while the pointer is over it */
function hover(e){const card=S.hov;if(e.pointerType==='touch'||!card)return;const r=canvas.getBoundingClientRect(),ks=minesAt((e.clientX-r.left-view.tx)/view.s,(e.clientY-r.top-view.ty)/view.s),k=ks.length?(ks.find(x=>x!==selected)??ks[0]):null;
  canvas.style.cursor=k==null?'grab':'pointer';if(k==null){card.hidden=true;return}
  if(S.hovK!==k||S.hovV!==S.ver){const m=allMines().find(x=>x.i===k);S.hovK=k;S.hovV=S.ver;card.innerHTML=`<b>${E(m.name)}<\/b><span>${E(String(m.state||''))}<\/span>${m.blank?`<p>${NO_PLATE_MSG}<\/p>`:`<dl><dt>Suitable land<\/dt><dd>${N(m.suit)} ha<\/dd><dt>Solar that fits<\/dt><dd>${N(m.mw)} MW<\/dd><dt>To build<\/dt><dd>${crT(m.inv)}<\/dd><dt>Return a year<\/dt><dd>${P(m.irr)}<\/dd><\/dl>`}${k===selected?'':'<em>Click to open<\/em>'}`}
  card.hidden=false;const x=e.clientX-r.left,y=e.clientY-r.top,w=card.offsetWidth,hh=card.offsetHeight;card.style.left=Math.max(6,Math.min(r.width-w-6,x+14))+'px';card.style.top=Math.max(6,Math.min(r.height-hh-6,y+14))+'px'}
function render(){if(!S.ready)return;const p=S.page;clampCap();if(p==='home')return;renderBar();
  if(p==='mine'){q('#pg-mine').hidden=blankMine(selected);renderMine();sync(q('#pg-mine'))}else if(p==='compare')renderCompare();else if(p==='method'){sync(q('#pg-method'));renderMethod()}sync(q('#bar-t'));if(MAP_WEIGHTS)sync(q('#mhead'))}
function route(){if(!S.ready)return;const h=location.hash.replace(/^#\/?/,'').split('/'),was=S.page;let page=['compare','method','mine'].includes(h[0])?h[0]:'home',m=selected;
  if(page==='mine'){m=h[1]!=null&&h[1]!=='all'&&+h[1]>=0&&+h[1]<D.mines.length?+h[1]:-1;S.tab=TABS.some(t=>t[0]===h[2])?h[2]:'fin'}
  if(page==='home')m=-1;
  if(S.hov)S.hov.hidden=true;
  S.page=page;['home','mine','compare','method'].forEach(n=>q('#pg-'+n).hidden=n!==page);q('#mhead').hidden=page!=='mine';q('#bar').hidden=q('#bar-t').hidden=page==='home';
  qa('.nav a').forEach(a=>a.dataset.p===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(page==='method'&&!q('#pg-method').firstChild)buildMethod();
  if(page==='mine')TABS.forEach(([id])=>q('#t-'+id).hidden=id!==S.tab);
  if(page==='home')placeMap(q('#map-home'));else if(page==='mine')placeMap(q('#map-mine'));
  if(m!==selected){S.base=null;selectMine(m);requestAnimationFrame(fitMap)}else render();
  const top=q('#bar-sent').getBoundingClientRect().top+scrollY-barSizes();
  if(S.toBar){S.toBar=false;if(scrollY>top)scrollTo(0,top)}else if(was!==page)scrollTo(0,0)}

/* ---------- events ---------- */
function events(){
  story.addEventListener('input',e=>{const el=e.target;if(el.closest('#m-score,#m-study'))return;
    if(el.dataset.k&&el.tagName==='INPUT'&&el.type!=='checkbox'){if(el.type==='text'){setK(el.dataset.k,el.value);return}let v=parseFloat(el.value);if(!isFinite(v))return;if('share' in el.dataset)v=Math.min(Math.max(v,0),100);if(el.dataset.pct)v/=100;setK(el.dataset.k,v)}
    else if(el.dataset.lg&&el.type!=='checkbox'){const v=parseFloat(el.value);if(isFinite(v))setL(el.dataset.lg,v)}
    else if(el.dataset.wr){beginEdit();S.wDrag=S.wDrag||shares();setShare(+el.dataset.wr,+el.value,S.wDrag);sync(el.closest('.adj'))} // one drag always starts from the same shares, so dragging back undoes it
    else if(el.id==='asm-find'){const t=el.value.trim().toLowerCase();qa('#m-asm .f').forEach(f=>f.style.display=!t||f.textContent.toLowerCase().includes(t)?'':'none');
      qa('#m-asm .asm-g,#m-asm details.asm').forEach(gp=>{const hit=!t||qa('.f',gp).some(f=>f.style.display!=='none')||(gp.querySelector('table')&&gp.textContent.toLowerCase().includes(t));gp.style.display=hit?'':'none';if(gp.tagName==='DETAILS'&&t)gp.open=hit})}});
  story.addEventListener('change',e=>{const el=e.target;if(el.dataset.wr){S.wDrag=null;return}if(el.closest('#m-score,#m-study'))return;
    if(el.dataset.k===DB+'C14'&&el.type==='number'){const v=FM.raw(DB+'C14');S.capWant=v;el.value=v;return}
    if(el.closest('.croprow')&&el.type==='checkbox')setCrop(el.dataset.k,el.checked?'Yes':'No');
    else if('share' in el.dataset)el.value=+(100*FM.raw(el.dataset.k)).toFixed(2);
    else if(el.dataset.k&&el.type==='checkbox')setK(el.dataset.k,el.checked?'Yes':'No');
    else if(el.dataset.k&&el.tagName==='SELECT'){const o=FM.raw(el.dataset.k);setK(el.dataset.k,typeof o==='number'&&/^-?\d+(\.\d+)?$/.test(el.value)?+el.value:el.value)}
    else if(el.dataset.lg&&el.type==='checkbox')setL(el.dataset.lg,el.checked);
    else if(el.dataset.wn){const p=parseFloat(el.value),j=+el.dataset.wn;if(isFinite(p)){beginEdit();el.value=+setShare(j,p).toFixed(2)}else el.value=+shares()[j].toFixed(2);sync(el.closest('.adj'))}
    else if(el.id==='bar-mine'||el.id==='mine-title'){el.blur();if(S.page==='mine')location.hash=H(+el.value);else{S.base=null;selectMine(+el.value)}}});
  story.addEventListener('click',e=>{const b=e.target.closest('button,a,th');if(!b||b.closest('#m-score,#m-study'))return;
    if(b.dataset.m){S.model=+b.dataset.m;S.base=null;touch();return}
    if(b.dataset.v!=null&&b.parentElement.dataset.k){const k=b.parentElement.dataset.k,o=FM.raw(k);setK(k,typeof o==='number'?+b.dataset.v:b.dataset.v);return}
    if(b.dataset.tab){const t=b.dataset.tab;S.toBar=true;if(location.hash===H(selected,t)){S.tab=t;route()}else location.hash=H(selected,t);return}
    if(b.id==='reset-all'){resetAll();return}
    if(b.id==='w-eq'){beginEdit();S.imp=D.criteria.map(()=>5);applyWeights();sync(b.closest('.adj'));return}
    if(b.dataset.t&&b.closest('#m-tabs')){qa('#m-tabs button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));['study','score','asm'].forEach(n=>q('#m-'+n).hidden=n!==b.dataset.t);return}
    if(b.dataset.s){if(S.cmpSort===b.dataset.s)S.cmpDir=-S.cmpDir;else{S.cmpSort=b.dataset.s;S.cmpDir=-1}renderCompare();return}});
  story.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.s)e.target.click()});
  addEventListener('hashchange',route)}

/* ---------- land-use plates (only in the version that carries them) ---------- */
/* names, order, groups and box colours are those of the legend on the 2025 plates */
const PLATE_KEY=[['Settlements',[['Urban Settlements','bc5b8a'],['Rural Settlements','d54045'],['Industrial Settlements','e57a77']]],
  ['Forest',[['Dense Forest','3a6626'],['Open Forest','579a3d']]],
  ['Scrubs',[['Scrubs','75be5b']]],
  ['Plantation Area',[['Social Forestry','6f7c41'],['Plantation on OB Dump','9aaf6a'],['Plantation on Backfill','9aca47']]],
  ['Agriculture',[['Crop lands','e5db26'],['Fallow Land','d8fe90']]],
  ['Waste Land',[['Wastelands','aa8876'],['Barren Rocky Land','9268a2'],['Fly Ash','b7cce5'],['Sand Body','ffffff']]],
  ['Mining Area',[['Coal Quarry','40464d'],['Advance Quarry Site','e1e1e1'],['Barren OB Dump','ac9fa8'],['Coal Dump','3f3327'],['Barren Backfill','78755f'],['Waterfilled Quarry','318fce']]],
  ['Water Body',[['Water Body','3632ff']]]];
/* under the suitable / unsuitable legend: the number in the Suitable land box, out of the mine's hectares. renderBar writes it together with the box. */
const suitText=()=>{const t=sel();return blankMine(selected)?NO_PLATE_MSG:`${N(kp().suit)} of ${N(t.total)} hectares are suitable for Agri-PV`};
function suitLine(){const l0=legend;legend=function(){l0();if(!['final','onlyS','onlyU'].includes($('layer-sel').value))return;const lg=$('legend');
    lg.innerHTML=`<span class="lg-row">${lg.innerHTML}<\/span><span class="lg-suit">${suitText()}<\/span>`}}
function platesLayer(mapEl){const src=$('plates');if(!src)return;
  const P=JSON.parse(src.textContent),lab=q('#layer-sel',mapEl).closest('label');let on=false;mapEl.classList.add('has-plates');
  P.forEach(p=>{p.img=new Image();p.img.onload=()=>draw();p.img.src=p.src});
  const seg=document.createElement('span');seg.className='seg';seg.setAttribute('role','group');seg.setAttribute('aria-label','What the map shows');
  seg.innerHTML='<button type="button" data-v="0" aria-pressed="true">Suitable / unsuitable<\/button><button type="button" data-v="1" aria-pressed="false">Land Use and Reclamation<\/button>';q('.mapopts',mapEl).prepend(seg);
  seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||(b.dataset.v==='1')===on)return;const W=canvas.clientWidth,H=canvas.clientHeight;
    on=b.dataset.v==='1';qa('button',seg).forEach(x=>x.setAttribute('aria-pressed',x===b));lab.style.display=on?'none':'';legend();grow();draw();
    S.keepView=canvas.clientHeight!==H||canvas.clientWidth!==W}); // a pixel of rounding must not fit the map again
  const l0=legend,opts=q('.mapopts',mapEl);
  /* the land-use key is taller than the suitability one: the map card grows by the difference (--key in head.html), so the map keeps its size */
  function grow(){let d=0;if(on&&opts.offsetHeight){const h=opts.offsetHeight;on=false;legend();const h0=opts.offsetHeight;on=true;legend();d=h-h0}
    document.documentElement.style.setProperty('--key',d+'px')}
  let ow=0;new ResizeObserver(()=>{const w=opts.clientWidth;if(w&&w!==ow){ow=w;grow()}}).observe(opts);
  legend=function(){mapEl.classList.toggle('plates-on',on);if(!on)return l0();
    const sw=h=>`<span class="sw" style="background:#${h}${h==='ffffff'?';box-shadow:inset 0 0 0 1px #9AA59E':''}"><\/span>`;
    /* a box for each group; a group with one class is a single line */
    const K=PLATE_KEY.map(([g,c])=>c.length<2?`<div class="lg one"><b>${sw(c[0][1])}${g}<\/b><\/div>`:`<div class="lg"><b>${g}<\/b>${c.map(([n,h])=>`<span>${sw(h)}${n}<\/span>`).join('')}<\/div>`);
    /* Mining Area always stands next to Waste Land: six columns where they fit, else four */
    const col=a=>`<div class="lg-col">${a.map(i=>K[i]).join('')}<\/div>`,C=(opts.clientWidth>=800?[[0],[1,2],[3],[4,7],[5],[6]]:[[0,1],[2,3],[4,5],[6,7]]).map(col);
    $('legend').innerHTML=C.slice(0,-2).join('')+`<div class="lg-pair">${C.slice(-2).join('')}<\/div>`};
  /* the land-use map covers the results; land without a plate stays blank */
  mapOverlay=function(c){if(!on)return;const v=view;c.save();c.fillStyle='#fff';c.fillRect(0,0,canvas.clientWidth,canvas.clientHeight);
    c.imageSmoothingEnabled=true;const lay=(p,a)=>{if(p.img.complete){c.globalAlpha=a;c.drawImage(p.img,v.tx+p.x*v.s,v.ty+p.y*v.s,p.w*v.s,p.h*v.s)}};
    P.forEach(p=>{if(p.mine!==selected)lay(p,selected<0?1:.3)});P.forEach(p=>{if(p.mine===selected)lay(p,1)});c.restore()};
  }

/* ---------- start ---------- */
function boot(){S.imp=D.criteria.map(()=>5);S.crit=critMeans();
  /* the Excel's areas were made with parcels under 5 ha left out, so the page starts the same way */
  $('use-area').checked=true;$('min-parcel').value=5;$('parcel-out').value='5.00';applyParcels(true);
  shell();
  const mapEl=document.createElement('div');mapEl.className='mapcard';mapEl.style.height='100%';const tools=document.createElement('div');tools.className='map-tools';
  const fb=$('fit');fb.textContent='Fit';tools.append($('layer-sel').closest('label'),$('zin'),$('zout'),fb);mapEl.append(tools,q('.mapwrap'),q('.mapopts'));S.map=mapEl;
  suitLine();platesLayer(mapEl);
  S.hov=document.createElement('div');S.hov.className='hovcard';S.hov.hidden=true;q('.mapwrap',mapEl).appendChild(S.hov);canvas.addEventListener('pointermove',hover);canvas.addEventListener('pointerleave',()=>{S.hov.hidden=true});
  /* a click on a mine opens it */
  inspectAt=function(cx,cy){const r=canvas.getBoundingClientRect(),ks=minesAt((cx-r.left-view.tx)/view.s,(cy-r.top-view.ty)/view.s);if(!ks.length)return;const k=ks.find(x=>x!==selected);if(k!=null)location.hash=H(k)};
  const us=updateSummary;updateSummary=function(){us.apply(this,arguments);touch()};
  const lr=window.render;window.render=function(){lr.apply(this,arguments);mirror()};
  buildMine();events();
  let rw=0,rh=0,rt=0;new ResizeObserver(()=>{const w=canvas.clientWidth,hh=canvas.clientHeight;if(w&&(w!==rw||hh!==rh)){rw=w;rh=hh;clearTimeout(rt);if(S.keepView){S.keepView=false;return}rt=setTimeout(fitMap,80)}}).observe(canvas);
  /* once the page is scrolled past the top of the bar, the bar also offers the mine list */
  const bar=q('#bar-t');const stick=()=>{const top0=q('#bar-sent').getBoundingClientRect().top+scrollY-barSizes();bar.classList.toggle('stuck',!bar.hidden&&scrollY>top0+4)};
  addEventListener('scroll',stick,{passive:true});addEventListener('resize',stick);addEventListener('hashchange',()=>setTimeout(stick,50));
  setTimeout(()=>{try{allMines()}catch(e){}},400);
  S.ready=true;route();touch()}
story.innerHTML='<div class="wrap"><p class="loading">Loading the map of the mines…<\/p><\/div>';
const wait=setInterval(()=>{let ok=false;try{ok=typeof ready!=='undefined'&&ready&&union&&results&&FM}catch(e){}if(ok){clearInterval(wait);boot()}},60);
})();

