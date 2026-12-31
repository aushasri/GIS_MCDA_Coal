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
/* money: ₹ crore, or $ million at the exchange rate on the Inputs sheet (Inputs!B143). lk() is for lakh amounts, rs() for plain rupees. */
const RATE=()=>+FM.raw('Inputs!B143')||92.91,USD=()=>S.cur==='usd',M=x=>USD()?x*10/RATE():x,CU=()=>USD()?'$':'₹',UN=()=>USD()?'million':'crore';
const mN=x=>{const v=M(x);return N(v,Math.abs(v)<100&&v!==0?1:0)};
const cr=x=>typeof x==='number'&&isFinite(x)?`${CU()}${mN(x)}<small>${UN()}<\/small>`:'–';
const crT=x=>typeof x==='number'&&isFinite(x)?`${CU()}${mN(x)} ${UN()}`:'–';
const lk=x=>typeof x==='number'&&isFinite(x)?(USD()?`$${N(x*100/RATE(),1)} thousand`:`₹${N(x,1)} lakh`):'–';
const rs=x=>typeof x==='number'&&isFinite(x)?(USD()?'$'+N(x/RATE()):'₹'+N(x)):'–';
const pc=x=>typeof x==='number'&&isFinite(x)?+(x*100).toFixed(2)+'%':'–';
const S={tab:'fin',jobs:'run',capWant:100,model:2,cur:'inr',windOn:false,ver:0,raf:0,base:null,lastEdit:0,touched:new Set(),labels:{},imp:null,cmpTab:'land',cmpSort:null,cmpDir:-1,cmp:null,cmpVer:-1,sens:null,sensVer:-1,page:null,flash:{},oth:{}};
const MODEL={1:'NCL uses part, sells the rest',2:'NCL uses all the power it can'},MODEL_L={1:'part used by NCL, the rest sold',2:'all the power used by NCL'};
const mc=()=>S.model===1?'C':'D';
const story=document.getElementById('story');
/* starting values of this version: the plant takes all of the suitable land, and the all-mines row carries the engine's own name for it */
try{Object.assign(FM_START,{'Dashboard!C13':'Full mine','Dashboard!C15':1,'Site_NCL!A16':FM_ALL})}catch(e){}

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
  return`<div class="f${o.cls?' '+o.cls:''}" data-f="${k}"${o.when?` data-when="${o.when}"`:''}${o.dcr?` data-dcr="${o.dcr}"`:''}><span class="f-l">${E(label)}${o.hint?`<small>${E(o.hint)}<\/small>`:''}<\/span><span class="f-c">${c}<\/span>${c2}<\/div>`}
/* a control that drives one of the land-study inputs (kept in the original page's own elements) */
function lfld(id,label,o={}){const al=` aria-label="${E(label)}"`;
  return`<div class="f" data-f="l:${id}"><span class="f-l">${E(label)}${o.hint?`<small>${E(o.hint)}<\/small>`:''}<\/span><span class="f-c"><input type="number" step="${o.nstep||'any'}" data-lg="${id}"${al}>${o.unit?`<span>${E(o.unit)}<\/span>`:''}<\/span>${o.min!=null?`<input type="range" data-lg="${id}" min="${o.min}" max="${o.max}" step="${o.step}"${al}>`:''}<\/div>`}
const lchk=(id,label)=>`<label class="chk"><input type="checkbox" data-lg="${id}"> ${E(label)}<\/label>`;
function inputRows(a,b){let h='';for(let r=a;r<=b;r++){const k='Inputs!B'+r,raw=FM.raw(k);if(raw==null||FM.isFormula(k)||FM_LINKED[k])continue;if(typeof raw!=='number'&&!FM_DV[k])continue;h+=fld(k,{hint:S.hints?clean(FM.raw('Inputs!D'+r)):''})}return h}
/* tariff region without the note on where its values came from */
const reg=x=>String(x??'').replace(/\s*\(SECL model\)/,'');
const more=(t,h)=>`<details class="more"><summary><i class="chev sm"><\/i>${E(t)}<\/summary>${h}<\/details>`;
const fig=(b,v,s,cls)=>`<div class="fig${cls?' '+cls:''}"><b>${b}<\/b><strong>${v}<\/strong>${s?`<span>${s}<\/span>`:''}<\/div>`;
const brow=(l,v,max,txt,col)=>`<div class="brow"><span>${E(l)}<\/span><i style="width:${Math.max(0,v/max*100)}%${col?';background:'+col:''}"><\/i><span>${txt}<\/span><\/div>`;

/* how much of the suitable land the plant takes: before the map's tick boxes. */
const LAND_K='Dashboard!C15',LAND_USE=`<label class="landuse">Use <input type="number" min="1" max="100" step="any" data-k="${LAND_K}" data-pct="1" aria-label="Share of the suitable land to use"> % of Suitable Land<\/label>`;
/* ---------- jobs created ----------
   Solar work by MW: Almeida et al. (2026), Fig. 4, ground-mounted solar. The first three are one-time work; running the
   plant comes back every year (skills: Fig. 7). Farming by hectare: Reddy et al. (2014), Table 5, Madhya Pradesh.
   The figures and formulas are on the workbook's Labour sheet, which also turns the jobs into wage costs. */
const JOB_W=[[22,'Business development'],[23,'Design and pre-construction'],[24,'Construction and commissioning']],JOB_SK=[['Highly skilled',6,32,'engineers'],['Semi-skilled',7,33,'technicians and electricians'],['Low-skilled',8,34,'guarding, grass cutting, upkeep']],
  FARM_K='Labour!B35',FARM_R=[30,100];
function jobs(){const L=k=>g('Labour!'+k),days=L('B36');
  return{mw:g(DB+'C18'),ha:g('Crops!H23'),days,dha:L('B35'),build:[...JOB_W.map(([r,n])=>[n,L('C'+r),L('B'+r)]),['Setting up the farm',L('C26'),L('B26'),`${N(L('B41'))} days a hectare × ${N(g('Crops!H23'))} hectares under crops ÷ ${N(days)} working days.`]],once:L('B27'),omr:L('B31'),om:L('B6')+L('B7')+L('B8'),
    skills:JOB_SK.map(([n,r,p,who])=>({n,who,jobs:L('B'+r),share:L('B'+p),pay:L('D'+r)/100})),farm:L('B12')/days,farmPay:L('D12')/100,wash:L('B10')/days,washPay:L('D10')/100,sup:L('B13'),supPay:L('D13')/100,guard:L('B9'),guardPay:L('D9')/100,
    year:L('B17'),total:L('B18'),yrs:L('C18'),pay:(L('D6')+L('D7')+L('D8')+L('D9')+L('D10')+L('D12')+L('D13'))/100,local:L('D19')/100}}
const farmField=()=>fld(FARM_K,{label:'Farm labour on each hectare',unit:'days/ha',min:FARM_R[0],max:FARM_R[1],step:1,hint:'54 is the figure for Madhya Pradesh (Reddy et al., 2014).'});
const jobFields=()=>fld('Labour!B31',{label:'Running the solar plant',unit:'job-years/MW, every year'})+JOB_W.map(([r,n])=>fld('Labour!C'+r,{label:n,unit:'job-years/MW'})).join('')
  +fld('Labour!B41',{label:'Setting up the farm, once',unit:'days/ha',hint:'70 days a hectare, based on industry standards.'})+fld('Labour!B36',{label:'Working days in a full-time job',unit:'days',hint:'260 is a five-day week (Almeida et al., 2026).'});
const skillFields=()=>fld('Labour!B32',{label:'Highly skilled share of solar jobs'})+fld('Labour!B33',{label:'Semi-skilled share of solar jobs',hint:'The rest are low-skilled.'});
const washFields=()=>fld('Inputs!B96',{label:'Washes in a year',unit:'washes',hint:'Twice a month, based on industry standards.'})+fld('Inputs!B98',{label:'Panels one person washes in a day',unit:'panels',hint:'Based on industry standards.'});
const extraFields=()=>fld('Labour!B39',{label:'Security guards at each mine',unit:'guards'})+fld('Labour!B38',{label:'Farm supervisors for each hectare',unit:'per hectare',hint:'0.02 is one supervisor for every 50 hectares under crops.'});
/* pay: a table of day wages with three columns (Government of India minimum wages, Coal India HPC wages, your own); Inputs!B147 picks the column */
const WAGE=[[149,'Farm work (unskilled)'],[150,'Farm supervisor (semi-skilled)'],[151,'Security guard (watch and ward)'],[152,'Panel washing and low-skilled solar work'],[153,'Solar technician (skilled)'],[154,'Solar engineer (highly skilled)']],wageCol=()=>['B','C','D'][(+FM.raw('Inputs!B147')||1)-1]||'B';
const wageFields=()=>fld('Inputs!B147',{label:'Wage table',opts:[1,2,3],select:1,names:['Government of India minimum wages','Coal India wages for contractors’ workers (HPC)','Your own figures']})+'<div class="wage-f"><\/div>'+fld('Inputs!B155',{label:'Paid days in a month',unit:'days',hint:'Turns a day wage into a monthly salary.'})+fld('Inputs!B91',{label:'Yearly rise in wages'});
function buildWages(){const c=wageCol();qa('.wage-f').forEach(el=>{if(el.dataset.c===c)return;el.dataset.c=c;el.innerHTML=WAGE.map(([r,l])=>fld('Inputs!'+c+r,{label:l,unit:'₹ a day'})).join('');sync(el)})}

/* ---------- reading the model ---------- */
const sel=()=>selected<0?union:results[selected];
/* how many mines there are, as a figure and as a word */
const NM=()=>D.mines.length,NW=()=>['ten','eleven'][NM()-10]||NM(),NWc=()=>{const w=String(NW());return w[0].toUpperCase()+w.slice(1)};
const mineName=()=>selected<0?`all ${NM()} mines`:D.mines[selected].name;
const siteRow=()=>selected<0?16:finRow(selected);
function kp(){const t=sel(),c=mc();return{suit:t.medium+t.high,used:g(DB+'C19'),mw:g(DB+'C18'),inv:g(DB+c+'70'),irr:g(DB+c+'81'),pay:FM.get(DB+c+'84'),jobs:jobs().year}}
function lcoe(){for(const c of'BCDEFGH'){const v=FM.get('Opex!'+c+'27');if(typeof v==='number')return v}return NaN}
const tariffRow=()=>43+(+g(DB+'D35')||1);
const scenCol=()=>['B','C','D'][(+FM.raw(DB+'C40')||1)-1]||'B';
function fin(){const c=mc();return{mw:g(DB+'C18'),land:g(DB+'C19'),inv:g(DB+c+'70'),irr1:g(DB+'C81'),irr2:g(DB+'D81'),irr:g(DB+c+'81'),npv:g(DB+c+'83'),pay:FM.get(DB+c+'84'),units:g(DB+'H6'),
  profit:g(DB+c+'80'),cult:g('Inputs!B135'),crop:g('Opex!G17')/100,farmNet:g('Opex!G22')/100,wNeed:g('Water!B19')/1e5,wAvail:g('Water!B20')/1e5,
  co2:g('Model2_SelfUse!B9')*100*g('Inputs!B15'),tariff:g(DB+'C48'),region:reg(FM.get(DB+'C35'))}}
/* a mine with no data in a criterion marked blank (no land-use plate): its results are left blank */
const blankMine=i=>{if(!blankCell||i<0)return false;const ids=mineIds[i];let n=0;for(const x of ids)n+=blankCell[x];return n>.99*ids.length};
/* a mine where no land is suitable under the current scoring: its land figures are 0 and it has no financial results */
const noLand=i=>{const t=i<0?union:results[i];return !blankMine(i)&&!(t.medium+t.high>0)};
const NO_PLATE_MSG='No land use plate, so this mine is left blank.';
/* every mine at its own suitable land, with the current settings */
function allMines(){if(S.cmpVer===S.ver&&S.cmp)return S.cmp;const k12=FM.raw(DB+'C12'),k13=FM.raw(DB+'C13');FM.set(DB+'C13','Full mine');
  const rows=[...D.mines.map((m,i)=>i),-1].map(i=>{FM.set(DB+'C12',i<0?FM_ALL:D.mines[i].name);const t=i<0?union:results[i],f=fin();
    return{i,name:i<0?`All ${NM()} mines`:D.mines[i].name,total:t.total,suit:t.medium+t.high,share:(t.medium+t.high)/t.total,high:t.high,medium:t.medium,low:t.low,excl:t.excluded,state:i<0?'':FM.raw('Site_NCL!O'+finRow(i)),...f,...(blankMine(i)?{blank:true,suit:NaN,share:NaN,mw:NaN,cult:NaN,inv:NaN,profit:NaN,irr:NaN}:noLand(i)?{mw:0,cult:0,inv:NaN,profit:NaN,irr:NaN}:{}),...(S.crit[i<0?D.mines.length:i])}});
  FM.set(DB+'C12',k12);FM.set(DB+'C13',k13);S.cmp=rows;S.cmpVer=S.ver;return rows}
/* average site conditions per mine, straight from the study's 30 m rasters */
function critMeans(){const out=[];const mean=(ids,j)=>{let s=0,n=0;const v=raw[j];if(ids){for(const i of ids){const x=v[i];if(x===x&&x>-9000){s+=x;n++}}}else for(let i=0;i<D.count;i++){const x=v[i];if(x===x&&x>-9000){s+=x;n++}}return n?s/n:NaN};
  for(let m=0;m<=D.mines.length;m++){const o={};D.criteria.forEach((c,j)=>{if(c.type==='numeric'&&c.key!=='aspect')o['c_'+c.key]=mean(m<D.mines.length?mineIds[m]:null,j)});out.push(o)}return out}

/* ---------- edits ---------- */
const sizeMode=()=>({'Full mine':'full','Type MW':'type'})[FM.raw(DB+'C13')]||'ncl';
/* power sold to the grid: none is the option where NCL uses all it can; any other share is the part-sold option with that split */
const SOLD=[[0,'None'],[20,'20%'],[30,'30%'],[50,'50%']],soldPct=()=>S.model===2?0:+(100*(1-FM.raw(DB+'C28'))).toFixed(1);
function setSold(s){s=Math.min(Math.max(s,0),100);S.base=null;if(s<=0){S.model=2;touch();return}S.model=1;setK(DB+'C28',1-s/100)}
/* the share of the suitable land the plant takes, however its size was set */
const luPct=()=>{const t=sel(),a=t.medium+t.high;return a?+(100*g(DB+'C19')/a).toFixed(1):0};
function setSize(mode,k,v){FM.set(DB+'C13',mode);S.touched.add(DB+'C13');setK(k,v)}
/* the two drop-downs above the map: a share that is not in the list shows as Other, with a box to type it */
const LU_OPT=[25,50,75,100],luShown=()=>sizeMode()==='full'?+(100*FM.raw(LAND_K)).toFixed(1):luPct();
const soldCtl=()=>`<span class="chips" data-sold role="group" aria-label="Power sold to the grid">${SOLD.map(([v,l])=>`<button type="button" data-sv="${v}">${l}<\/button>`).join('')}<\/span><label class="soldn">or <input type="number" min="0" max="100" step="1" data-soldn aria-label="Share of the power sold to the grid, percent"> %<\/label>`;
const capMax=()=>Math.max(1,Math.floor((union.medium+union.high)*dens()*10)/10);
function clampCap(){const m=capMax(),v=Math.min(Math.max(S.capWant,1),m);if(!same(FM.raw(DB+'C14'),v))FM.set(DB+'C14',v);
  qa('input[type=range][data-k="Dashboard!C14"]').forEach(e=>e.max=m);qa('input[type=number][data-k="Dashboard!C14"]').forEach(e=>{e.max=m;e.min=1});
  qa('[data-f="Dashboard!C14"] .f-l small').forEach(e=>e.textContent=`Any size up to ${N(m,1)} MW, the most the suitable land of all ${NM()} mines can hold.`)}
function beginEdit(){const now=Date.now();if(now-S.lastEdit>1500)S.base=kp();S.lastEdit=now}
function touch(){S.ver++;if(!S.raf)S.raf=requestAnimationFrame(()=>{S.raf=0;render()})}
function setK(k,v){if(k===LAND_K)v=Math.min(Math.max(v,.01),1);if(k===FARM_K)v=Math.min(Math.max(v,FARM_R[0]),FARM_R[1]);if(k===DB+'C14'){S.capWant=v;v=Math.min(Math.max(v,1),capMax())}beginEdit();FM.set(k,v);S.touched.add(k);touch()}
function setL(id,v){beginEdit();const e=$(id);if(e.type==='checkbox'){e.checked=!!v;e.dispatchEvent(new Event('change'))}else{if(id==='min-width')v=v>0?Math.max(2,Math.ceil(v/30-1e-6)):0;e.value=v;e.dispatchEvent(new Event('input'))}touch()}
const lval=id=>{const e=$(id);return e.type==='checkbox'?e.checked:id==='min-width'?(+e.value>1?+e.value*30:0):+e.value};
const L_DEF={'density':0.42,'job-years':5.5,'min-parcel':5,'min-width':3,'use-area':true,'use-width':false};
const L_NAME={'density':'Solar capacity per hectare','job-years':'Job-years per MW','min-parcel':'Smallest parcel','min-width':'Narrowest parcel','use-area':'Minimum parcel size','use-width':'Minimum parcel width'};
/* the criteria weights as typed, in %; NaN is a blank box. All blank means equal weights, and the boxes then show that equal number; the first change fills the others in with it.
   Nothing is adjusted for the user: the results change only when the total is 100%, and keep the last weights that did until then. */
/* Wind speed is left out of the score unless its box is ticked: every square is far below the rule's 20 m/s, so it scores the same everywhere. */
const WIND=()=>D.criteria.findIndex(c=>c.key==='wind'),wOn=j=>S.windOn||j!==WIND(),wAct=()=>S.imp.map((x,j)=>j).filter(wOn);
const wBlankAll=()=>{S.wset=[];return D.criteria.map(()=>NaN)},wEmpty=()=>S.imp.every((x,j)=>x!==x||!wOn(j));
const shareTotal=()=>S.imp.reduce((a,b,j)=>a+(wOn(j)?b||0:0),0),sharesOk=()=>wEmpty()||Math.abs(shareTotal()-100)<.05;
function shares(){const n=wAct().length;return wEmpty()?S.imp.map((x,j)=>wOn(j)?100/n:0):S.imp.map((x,j)=>wOn(j)?x||0:0)}
/* the button under the list: what is left of the 100% goes in equal parts to the boxes still blank */
const wBlank=()=>wAct().filter(j=>S.imp[j]!==S.imp[j]);
function shareRest(){const a=wBlank(),left=100-shareTotal();if(!a.length||left<=0||wEmpty())return;beginEdit();a.forEach(j=>S.imp[j]=+(left/a.length).toFixed(4));applyWeights();touch()}
/* above 100%: keep the shares set by hand and split what is left equally over the other criteria. When the ones set by hand already
   use up the 100%, only the last one is kept. */
function splitPlan(){const at=a=>a.reduce((t,j)=>t+(S.imp[j]||0),0),act=wAct();let keep=S.wset.filter(j=>wOn(j)&&S.imp[j]===S.imp[j]),rest=act.filter(j=>!keep.includes(j));
  if(!rest.length||at(keep)>=100){keep=keep.slice(-1);rest=act.filter(j=>!keep.includes(j)&&S.imp[j]>0)}
  const left=100-at(keep);return keep.length&&rest.length&&left>0?{keep,rest,left,each:left/rest.length}:null}
function splitRest(){const p=splitPlan();if(!p)return;beginEdit();p.rest.forEach(j=>S.imp[j]=+p.each.toFixed(4));S.wset=S.wset.filter(j=>!p.rest.includes(j));applyWeights();touch()}
function splitText(){const p=splitPlan(),n=x=>+x.toFixed(2);return p?`<button type="button" class="link" data-wsplit="1">Keep ${p.keep.length===1?E(D.criteria[p.keep[0]].label)+' at '+n(S.imp[p.keep[0]])+'%':'the '+p.keep.length+' you changed'} and split the other ${n(p.left)}% equally over the other ${p.rest.length} criteria (${n(p.each)}% each)<\/button>`:''}
function setShare(j,p){beginEdit();S.wset=S.wset.filter(i=>i!==j).concat(j);if(wEmpty())wAct().forEach(i=>S.imp[i]=Math.round(100/wAct().length/W_STEP)*W_STEP);S.imp[j]=isFinite(p)?Math.max(0,Math.min(100,Math.round(p/W_STEP)*W_STEP)):NaN;applyWeights();touch()}
function applyWeights(){clearTimeout(S.wt);if(sharesOk())S.wt=setTimeout(()=>{const w=shares();if(w.every((x,i)=>Math.abs(x-weights[i])<1e-9))return;weights=w;wDraft=weights.slice();calculate()},70)}
function changes(){const out=[];for(const k of S.touched)if(changed(k))out.push(S.labels[k]||k);
  for(const id in L_DEF){const e=$(id),v=e.type==='checkbox'?e.checked:+e.value;if(!same(v,L_DEF[id]))out.push(L_NAME[id])}
  {const w=shares().filter((x,j)=>wOn(j));if(w.some(x=>Math.abs(x-w[0])>1e-6))out.push('Criteria weights')};if(S.windOn)out.push('Wind speed counted in the score');if(luCats().some(x=>catScores.landuse[x.code]!==x.score))out.push('Land use');if(S.rules)out.push('Scoring rules');return out}
function resetAll(){beginEdit();S.oth={};FM.reset();S.capWant=100;S.touched.clear();clearTimeout(S.wt);S.imp=wBlankAll();S.rules=false;S.windOn=false;S.model=2;
  for(const id of['density','job-years','min-parcel','min-width']){const e=$(id);e.value=L_DEF[id];e.dispatchEvent(new Event('input'))}
  $('use-area').checked=true;$('use-width').checked=false;
  $('reset-r').click();weights=shares();wDraft=weights.slice();calculate();S.base=null;touch()}

/* ---------- page shell ---------- */
const TABS=[['fin','Finance results'],['jobs','Jobs created'],['crops','Crops'],['others','Others']];
const H=(m,tab)=>'#/mine/'+(m<0?'all':m)+'/'+(tab||S.tab);
const chev='<i class="chev"><\/i>';
const mineOpts=()=>`<option value="-1">All ${NM()} mines<\/option>`+D.mines.map((m,i)=>`<option value="${i}">${E(m.name)}<\/option>`).join('');
/* the criteria weights and what land to leave out: beside the map (MAP_WEIGHTS) or in the land section */
const MAP_WEIGHTS=true; // build_dashboard.py sets this to true for the version with the weights beside the map
/* the ten spatial criteria under the headings of the method page; wind speed sits by its own box */
const W_STEP=5,W_GROUPS=[['Solar PV','sun',['ghi','slope','aspect','substation']],['Land Availability and Soil Type','leaf',['soil','pm25','landuse']],['Current and Future Water Availability','water',['reservoir','rain','minewater']]];
/* four ready-made sets of weights, in %: the group in focus has 60, the other two groups 20 each. Equal weights are the starting point. */
const W_SCEN=[['Equal Weights','',null],
  ['Solar PV Focus','sun',{ghi:25,slope:10,aspect:10,substation:15,soil:5,pm25:5,landuse:10,reservoir:10,rain:5,minewater:5}],
  ['Land and Soil Focus','leaf',{ghi:5,slope:5,aspect:5,substation:5,soil:25,pm25:10,landuse:25,reservoir:10,rain:5,minewater:5}],
  ['Water Availability Focus','water',{ghi:5,slope:5,aspect:5,substation:5,soil:5,pm25:5,landuse:10,reservoir:20,rain:15,minewater:25}]];
const scenOn=i=>{const w=shares();return sharesOk()&&(W_SCEN[i][2]?D.criteria.every((c,j)=>Math.abs(w[j]-(W_SCEN[i][2][c.key]||0))<.01):wAct().every(j=>Math.abs(w[j]-100/wAct().length)<.01))};
function setScen(i){beginEdit();S.imp=wBlankAll();const p=W_SCEN[i][2];if(p)S.imp=D.criteria.map((c,j)=>c.key in p?p[c.key]:wOn(j)?0:NaN);applyWeights();touch()}
const scenBtns=()=>`<div class="w-scen" role="group" aria-label="Criteria weights">${W_SCEN.map(([n,cls],i)=>`<button type="button" class="${cls}" data-wscen="${i}">${n}<\/button>`).join('')}<\/div>`;
/* a group in a side panel that opens and closes; cls gives it the colour of its box on the method page */
const pgrp=(t,h,cls)=>`<details class="wgrp${cls?' '+cls:''}"><summary><span>${t}<\/span>${chev}<\/summary>${h}<\/details>`;
/* land use in the side panel: one button for each group, blue when it counts as suitable and orange when not (as on the map).
   Suitable gives a class its supplied score, or 2 (medium) if that is Unsuitable; a group with both kinds shows as "some". */
const LU_BTN={Agriculture:'Agriculture','Plantation Area':'Plantation',Scrubs:'Scrubs',Forest:'Forest','Waste Land':'Waste land',Settlements:'Settlements','Mining Area':'Mining area','Water Body':'Water body'};
const luCats=()=>(D.criteria.find(c=>c.key==='landuse')||{categories:[]}).categories,luOk=x=>{const v=catScores.landuse[x.code];return v>0&&v<4};
const luIn=g=>luCats().filter(x=>x.group===g),luState=g=>{const a=luIn(g),n=a.filter(luOk).length;return !n?'no':n===a.length?'yes':'some'};
const luChips=()=>`<h3>Land use and reclamation<\/h3><p>Click to make suitable (blue). Orange is unsuitable<\/p><div class="lu-chips" role="group" aria-label="Land use that counts as suitable">${Object.entries(LU_BTN).map(([g,n])=>`<span class="lu-chip"><button type="button" data-lug="${g}">${n}<\/button>${luIn(g).length>1?`<button type="button" class="lu-more" data-lum="${g}" aria-expanded="false" aria-label="${n}: choose subcategories" title="Choose subcategories">${chev}<\/button>`:''}<\/span>`).join('')}<div class="lu-sub" hidden><\/div><\/div>`;
/* the arrow on a group opens its subcategories, each a blue or orange button */
function luSub(root){qa('.lu-sub',root).forEach(el=>{const g=S.lum||'';if(el.dataset.g!==g){el.dataset.g=g;el.hidden=!g;el.innerHTML=g?`<b>${LU_BTN[g]}<\/b>${luIn(g).map(x=>`<label><input type="checkbox" data-luc="${x.code}"><span>${E(x.name)}<\/span><\/label>`).join('')}`:''}
  qa('[data-luc]',el).forEach(i=>i.checked=luOk(luCats().find(x=>String(x.code)===i.dataset.luc)))});qa('[data-lum]',root).forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.lum===S.lum)))}
function setLandUse(g,code,v){beginEdit();const on=code?v:luState(g)!=='yes';(code?luCats().filter(x=>String(x.code)===code):luIn(g)).forEach(x=>catScores.landuse[x.code]=on?(x.score>0&&x.score<4?x.score:2):4);reclass(D.criteria.findIndex(c=>c.key==='landuse'));buildRules();calculate();touch()}
/* the sliders: under Step 5 of the Agri-PV assumptions */
function weightInputs(){
  const row=j=>{const c=D.criteria[j];return `<div class="f" data-w="${j}"><span class="f-l">${E(c.label)}<\/span><span class="f-c"><input type="number" min="0" max="100" step="${W_STEP}" data-wn="${j}" aria-label="${E(c.label)}, share of the score"><span>%<\/span><\/span><input type="range" min="0" max="100" step="${W_STEP}" data-wr="${j}" aria-label="${E(c.label)}, share of the score"><\/div>`};
  const at=k=>D.criteria.findIndex(c=>c.key===k),W=W_GROUPS.map(([n,cls,ks])=>`<div class="wset ${cls}"><h4>${n}<\/h4><div class="wrow">${ks.map(k=>row(at(k))).join('')}<\/div><\/div>`).join('');
  return `${scenBtns()}<p>Adjust the weights for spatial criteria based on importance of each criteria, and suitability results will update<\/p>${W}${WIND()<0?'':`<div class="wset oth"><label class="chk"><input type="checkbox" id="w-wind"> Count wind speed in the score<\/label><p class="wnote">Wind is an optional land criteria<\/p><div class="wrow">${row(WIND())}<\/div><\/div>`}<p class="w-sum" hidden><\/p><p class="w-warn" role="alert" hidden><\/p>`}
function landInputs(){
  return `${luChips()}<h3>GIS Criteria Weights <button class="link" type="button" data-wown="1">Set your own<\/button><\/h3><p>Click to change the weights and update the map<\/p>${scenBtns()}${pgrp('Other',`
    <h4>What land to leave out<\/h4>${lchk('use-area','Leave out parcels smaller than a minimum')}
    ${lfld('min-parcel','Smallest parcel kept',{unit:'ha',min:0,max:25,step:0.5})}`,'oth')}
    <p style="margin-top:10px"><a href="#/method">How each criterion is scored, and how to change the scoring<\/a><\/p>`}
function shell(){story.innerHTML=`<div class="wrap">
 <header class="top"><a class="brand" href="#/"><i><\/i>Agri-PV on NCL mine land<\/a>
  <nav class="nav" aria-label="Pages"><a href="#/mine/all/fin" data-p="mine">Mine by mine<\/a><a href="#/compare" data-p="compare">Compare mines<\/a><a href="#/method" data-p="method">Method and assumptions<\/a><span class="seg" id="cur" role="group" aria-label="Currency"><button type="button" data-cur="inr">₹ INR<\/button><button type="button" data-cur="usd">$ USD<\/button><\/span><\/nav><\/header>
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
  <div class="mhead-l"><p class="crumb">Mine by mine<\/p><label class="title-wrap"><span class="title-sel" id="mine-title-txt" aria-hidden="true"><\/span><select id="mine-title" class="title-pick" aria-label="Mine">${mineOpts()}<\/select><\/label><button type="button" class="reset" data-reset="1" id="reset-all" disabled>Reset everything<\/button>
   <div class="setup">
    <span class="su"><label class="su-l">Suitable Land Used for Agri-PV <select data-lusel aria-label="Share of the suitable land used">${LU_OPT.map(v=>`<option value="${v}">${v}%<\/option>`).join('')}<option value="x">Other %<\/option><\/select><\/label><label class="soldn" data-luo hidden><input type="number" min="1" max="100" step="1" data-lus aria-label="Share of the suitable land used, percent"> %<\/label><label class="soldn">or <input type="number" min="1" step="any" data-mws aria-label="Capacity in MW" style="width:76px"> MW<\/label><span class="su-n" id="su-note"><\/span><\/span>
    <span class="su"><label class="su-l">Power sold to the grid <select data-soldsel aria-label="Share of the power sold to the grid">${SOLD.map(([v,l])=>`<option value="${v}">${l}<\/option>`).join('')}<option value="x">Other %<\/option><\/select><\/label><label class="soldn" data-soldo hidden><input type="number" min="0" max="100" step="1" data-soldn aria-label="Share of the power sold to the grid, percent"> %<\/label><span class="su-n" id="sold-note"><\/span><\/span>
   <\/div><\/div>
  <div class="mhead-r"><div id="map-mine"><\/div><\/div>${MAP_WEIGHTS?`<aside class="adj" aria-label="Criteria weights">${landInputs()}<\/aside>`:''}
  <p class="overw" id="over-w" role="status" hidden><\/p>
 <\/section>
 <div id="bar-sent"><\/div>
 <div id="bar-t" class="bar bar-t" hidden><div class="bar-2" id="bar-2"><\/div><\/div>
 <main id="pg-mine" hidden><\/main><main id="pg-compare" hidden><\/main><main id="pg-method" hidden><\/main><\/div>`}

const TAX_URL='https://www.incometaxindia.gov.in/w/depreciation-under-the-income-tax-act';
/* sources added with the 30 Dec 2026 changes; buildMethod puts them into the reference list in alphabetical order */
const REFS=[['Assam Agricultural University. Dinanath grass cultivation guidance (two cuts a year).',''],['Department of Animal Husbandry and Dairying. Green fodder rate in a daily feed budget, ₹2 a kg.',''],['ICAR-Indian Grassland and Fodder Research Institute. Bundel Dinanath-3: 28.8 t/ha average, 43.6 t/ha potential.',''],['ICRISAT. Stylo: 30 to 35 fresh t/ha a year, p. 39.',''],['Livestock practices handbook. Stylo, p. 173 (three to four cuts a year).',''],['National Horticulture Board. Lemongrass (four mature cuts a year).',''],
 ['Financial Benchmarks India Pvt Ltd (2026). Reference rate, rupees per US dollar, 23 December 2026.','https://www.fbil.org.in/'],
 ['Northern Coalfields Limited (2023). Annual Report 2022-23, p. 95: total energy use of 477 million units.','https://d3u7ubx0okog7j.cloudfront.net/documents/NCL_0hr674y.pdf'],
 ['Coal India Limited (2026). Office order CIL/C-5B/JBCCI/JC/VDA/47, 12 October 2026: wages of contractors’ workers in mining activities, 1 October 2026 to 31 March 2027.',''],
 ['Income Tax Department, Government of India (2026). Depreciation under the Income-tax Act; Income-tax Act, 2025, section 33.',TAX_URL],
 ['Madhya Pradesh Electricity Regulatory Commission (2026). Aggregate Revenue Requirement and Retail Supply Tariff Order for FY 2026-27, Tariff Schedule HV-2 Coal Mines.','https://portal.mpcz.in/upload_files/pdf/mperc_regulation/tariff_details/HT_tariff/Tariff_HT_Year_26_27.pdf'],
 ['Ministry of Labour and Employment, Chief Labour Commissioner (Central) (2026). Order of 30 September 2026: minimum wages with variable dearness allowance from 1 October 2026.',''],
 ['Ministry of New and Renewable Energy (2026). Office Memorandum No. 283/80/2026-GRID SOLAR, 16 December 2026: ALMM List-II for solar cells in net-metering and open-access projects.','https://mnre.gov.in/static/uploads/2026/12/73b53fd0821e88221b88f0d1e32eb0e8.pdf'],
 ['U.P. Power Corporation Limited (2026). Approved tariff for FY 2026-27, HV-2 Large and Heavy Power.','https://www.dvvnl.org/UploadFiles/tariffPlan/Press%20English_FY%202026-27.pdf']];
function addRefs(){const ul=q('#m-refs ul.refs');if(!ul||ul.dataset.x)return;ul.dataset.x=1;REFS.forEach(([t,u])=>{const li=document.createElement('li');li.textContent=t+' ';if(u){const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';a.textContent=u;li.appendChild(a)}
  const nx=[...ul.children].find(x=>x.textContent.trim().localeCompare(t)>0);ul.insertBefore(li,nx||null)})}
const DCR_HINT='Solar plants like this one commissioned after 31 December 2026 must use cells from the approved Indian list (MNRE, 16 December 2026). Choose No only if the plant has an exemption.';
/* what each scenario does, as a table; the column in use is highlighted (sync sets data-on) */
const SCEN=[[125,'Building cost'],[126,'Power made'],[127,'Power prices'],[128,'Crop yield'],[129,'Crop price'],[130,'Running cost']];
const scenTable=()=>{const d=x=>Math.abs(x-1)<1e-9?'as entered':x>1?N((x-1)*100)+'% higher':N((1-x)*100)+'% lower';
  return`<table class="t scen-t"><tr><th><\/th><th>Base<\/th><th>Conservative<\/th><th>Optimistic<\/th><\/tr>${SCEN.map(([r,l])=>`<tr><td>${l}<\/td>${'BCD'.split('').map(c=>`<td>${d(+FM.raw('Inputs!'+c+r))}<\/td>`).join('')}<\/tr>`).join('')}<\/table><p class="wnote">Each scenario changes these six groups of numbers together. The shaded column is the one in use.<\/p>`};
/* first year in which income tax is paid (0 if never in 25 years), from the yearly income tax row of the model sheet in use */
const taxYear=()=>{const sh=S.model===1?'Model1_Mix':'Model2_SelfUse';if(!/income tax/i.test(String(FM.raw(sh+'!A52'))))return-1;for(let i=0;i<25;i++){const n=6+i,col=n<26?String.fromCharCode(65+n):'A'+String.fromCharCode(65+n-26);if(g(sh+'!'+col+'52')>0)return i+1}return 0};
function buildMine(){
  const body=(ans,adj)=>`<div class="ch-b${adj?'':' solo'}"><div class="ans">${ans}<\/div>${adj?`<aside class="adj" aria-label="Inputs for this section">${adj}<\/aside>`:''}<\/div>`;
  const tab=(id,ans,adj)=>`<section class="tabp" id="t-${id}" hidden><div class="ch-h"><h2 id="h-${id}"><\/h2><p id="p-${id}"><\/p><\/div>${body(ans,adj)}<\/section>`;
  const acc=(id,ans,adj)=>`<details class="acc" id="acc-${id}"><summary><span class="acc-t" id="h-${id}"><\/span><span class="acc-s" id="p-${id}"><\/span>${chev}<\/summary><div class="acc-b">${body(ans,adj)}<\/div><\/details>`;
  const o=id=>`<div id="o-${id}" class="og"><\/div>`;
  const model=`<div class="f f-sold"><span class="f-l">Power sold to the grid<small>None: NCL uses all the power it can. The rest of the choices sell that share and NCL uses what is left.<\/small><\/span><div class="sold-row">${soldCtl()}<\/div><\/div>`;
  q('#pg-mine').innerHTML=
  tab('fin',o('fin'),
   `<h3>Funding<\/h3>${fld(DB+'C22',{label:'Share paid for with a bank loan',min:0,max:80,step:5,hint:'0% means Coal India pays for everything from its own funds.'})}${fld(DB+'C24',{label:'Loan interest rate',min:6,max:12,step:0.1})}${fld(DB+'C25',{label:'Loan tenure',unit:'years',min:5,max:25,step:1})}
    ${fld(DB+'C26',{label:'Return Coal India requires',min:6,max:14,step:0.5,hint:'Industry standard is 8%. It does not change the return (IRR). It is the bar the return is judged against, and the rate used for the value created (NPV).'})}
    ${fld(DB+'C40',{label:'Scenario',opts:[1,2,3],names:['Base','Conservative','Optimistic']})}${pgrp('What each scenario changes',scenTable())}${pgrp('Who uses the power',model)}${pgrp('Currency',fld('Inputs!B143',{label:'Rupees to one US dollar',unit:'₹',hint:'Used when the page is switched to $ USD.'}))}
    ${pgrp('Tax, depreciation and construction',inputRows(116,122)+`<p class="wnote"><a href="${TAX_URL}" target="_blank" rel="noopener">Income Tax Department: depreciation rules<\/a><\/p>`)}${pgrp('Running costs of the solar plant',inputRows(82,87))}`)
  +tab('jobs',o('jobs'),
   `<h3>Jobs created<\/h3>${farmField()}
    <h4>Extra staff on top of the published figures<\/h4>${extraFields()}
    ${pgrp('Pay, day wages',wageFields())}`)
  +tab('crops',`<div class="card"><h3>Crop plan <small>tick a crop to grow it; the shares should add up to 100%<\/small><\/h3><p class="swipe">Swipe the table sideways to see yield, price and sales.<\/p><div class="f crop-sc"><span class="f-l">Yield scenario<\/span><span class="f-c"><span class="seg" data-k="Crops!B47" role="group" aria-label="Yield scenario"><button type="button" data-v="Low">Low<\/button><button type="button" data-v="Base">Base<\/button><button type="button" data-v="High">High<\/button><\/span><\/span><\/div><div class="scroll"><table class="t" id="crop-t"><\/table><\/div><p class="w-warn" id="crop-warn" role="alert" hidden><\/p><p class="note">Sales are area × harvests × yield × price, before losses from panel shade. Six crops were tested on NCL mine soil (BHU study), so their yields count in full from the first year. Turmeric and lemongrass were not, so their sales start lower and rise over three years.<\/p><\/div>`+o('crops'),
   `<h3>Farm and water<\/h3>${fld(DB+'C17',{label:'Share of the land kept under crops',min:50,max:95,step:1,hint:'88% of an Agri-PV site stays farmable (Singh et al., 2025).'})}${fld('Site_NCL!P'+siteRow(),{label:'Mine water available',unit:'lakh kL/yr',cls:'water-f'})}${fld('Inputs!B100',{label:'Irrigation water saved by panel shade'})}
    ${fld('Inputs!B110',{label:'First-year yield of untested crops',hint:'As a share of full yield.'})}${fld('Inputs!B111',{label:'Second-year yield of untested crops'})}${fld('Inputs!B108',{label:'Yearly rise in crop prices'})}${fld('Inputs!B122',{label:'Share of crop profit kept by NCL'})}
    ${pgrp('All water assumptions',inputRows(100,106))}${pgrp('All crop assumptions',inputRows(108,114))}`)
  +`<section class="tabp" id="t-others" hidden><div class="ch-h"><h2>The details behind the answer<\/h2><p>${MAP_WEIGHTS?'Power':'Land, power'}, building cost, who uses the electricity, and which numbers matter most. Open a heading to see it and change its numbers.<\/p><\/div>`
  +(MAP_WEIGHTS?'':acc('land',`<div class="mapcard mirror"><canvas id="map2" aria-label="Map of suitable and unsuitable land"><\/canvas><\/div>`+o('land'),
   landInputs()))
  +acc('solar',o('solar'),
   `<h3>Size of the plant<\/h3>${fld(DB+'C13',{label:'How to set the size',names:['Type a size','% of Suitable Land Used','What NCL can use']})}
    ${fld(DB+'C15',{label:'Share of the suitable land used',min:1,max:100,step:1,when:'full'})}${fld(DB+'C14',{label:'Capacity',unit:'MW',when:'type',hint:' ',min:1,max:2190,step:1})}
    ${lfld('density','Solar capacity per hectare',{unit:'MW/ha',min:0.1,max:1.5,step:0.01,hint:'0.42 leaves wide rows for crops. Ordinary solar parks pack in about 1.'})}
    <h4>Panels and losses<\/h4>${fld('Inputs!B24',{label:'DC to AC ratio',unit:''})}${fld('Inputs!B21',{label:'Tilt of the panels',unit:'degrees'})}${fld('Inputs!B23',{label:'Height of the lower panel edge',unit:'m'})}${fld('Inputs!B31',{label:'Output lost to coal dust on the panels',min:0,max:15,step:0.5})}
    ${fld('Inputs!B39',{label:'Panel output lost in the first year'})}${fld('Inputs!B40',{label:'Panel output lost each later year'})}${fld('Inputs!B15',{label:'CO₂ per unit of grid power',unit:'t/MWh'})}
    ${more('All panel and energy assumptions',inputRows(17,40))}`)
  +acc('cost',o('cost'),
   `<h3>Cost settings<\/h3>${fld(DB+'C37',{label:'Can NCL’s existing substation and line be used?'})}${fld(DB+'C38',{label:'Capacity the existing substation can carry',unit:'MW'})}
    ${fld(DB+'C39',{label:'All building costs, higher or lower',unit:'×',min:0.8,max:1.3,step:0.01,hint:'1.00 is the model’s cost. 1.10 makes everything 10% dearer.'})}
    ${fld(DB+'C40',{label:'Scenario',opts:[1,2,3],names:['Base','Conservative','Optimistic']})}${scenTable()}
    <h4>Biggest cost items<\/h4>${fld('Inputs!B42',{label:'Use Indian-made (DCR) panels?',hint:DCR_HINT})}${fld('Inputs!B43',{label:'Panel price, ordinary panels',dcr:'No'})}${fld('Inputs!B44',{label:'Panel price, Indian-made panels',dcr:'Yes'})}${fld('Inputs!B46',{label:'Steel in the raised structure'})}${fld('Inputs!B144',{label:'Extra steel for storm-wind design',min:0,max:30,step:1,hint:'Wind is a design check (IS 875 Part 3), not a land score. Enter what the structural engineer asks for.'})}${fld('Inputs!B48',{label:'Price of fabricated steel'})}
    ${more('All solar cost assumptions',inputRows(45,66))}${more('All farm set-up costs',inputRows(68,80))}`)
  +acc('power',o('power'),
   `<h3>Who uses the power<\/h3>${model}
    ${fld(DB+'C33',{label:'Electricity NCL uses in a year',unit:'crore units',hint:'477 million units in 2022-23. NCL cannot use more solar power than this: anything above it is sold to the grid.'})}
    <h4>Prices<\/h4>${fld(DB+'C34',{label:'Tariff region',select:1,names:FM_DV[DB+'C34'].map(reg)})}<div id="tariff-f"><\/div><p class="wnote">Madhya Pradesh: the energy charge for coal mines in the state tariff order for 2026-27 (₹7.53 a unit up to 50% load factor, ₹6.54 above it; the mid-point is used). Uttar Pradesh: the energy charge for large industry at 33 kV in the state tariff for 2026-27 (₹6.80 a unit). All mines together: the two weighted by suitable land. Fixed charges are left out, because solar does not reduce them.<\/p>
    <h4>Getting the power to NCL<\/h4>${fld(DB+'C30',{label:'Route',select:1})}${fld(DB+'C31',{label:'Share of self-use power that is banked',min:0,max:50,step:1,hint:'Banking: power NCL cannot use at noon is lent to the grid and taken back later.'})}${fld(DB+'C32',{label:'Units the distribution company keeps as a banking fee',min:0,max:15,step:0.5})}
    ${fld('Inputs!B120',{label:'Yearly rise in the grid sale price'})}`)
  +acc('sens',o('sens'),'')+`<\/section>`;
  buildCrops();buildTariff();buildWages();sync(q('#pg-mine'));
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
/* the yield boxes show, and change, the figures of the yield scenario in use */
const cropYieldKeys=root=>qa('[data-cy]',root).forEach(el=>el.dataset.k='Crops!'+({Low:'D',High:'F'}[FM.raw('Crops!B47')]||'E')+el.dataset.cy);
function buildCrops(){S.labels['Crops!B47']='Yield scenario';let h='<tr><th>Crop<\/th><th>Grow<\/th><th>Share of land<\/th><th>Area<\/th><th>Harvests a year<\/th><th>Yield each harvest<\/th><th>Price<\/th><th>Sales at full yield<\/th><\/tr>';
  for(let r=53;r<=60;r++){const c=r-41,n=String(FM.raw(DB+'B'+r)),al=` aria-label="${E(n)}`;S.labels[DB+'C'+r]=n+': grown';S.labels[DB+'D'+r]=n+': land share';S.labels['Crops!C'+(r-4)]=n+': harvests a year';['D','E','F'].forEach((l,i)=>S.labels['Crops!'+l+(r-4)]=n+': '+['low','base','high'][i]+' yield');S.labels['Crops!L'+c]=n+': price';
    h+=`<tr class="croprow" data-r="${r}"><td>${E(n)}<div class="wsum">${E(String(FM.raw('Crops!D'+c)||'').replace(/^Zone \d – /,'').replace(/^./,x=>x.toUpperCase()))}${FM.raw('Crops!K'+c)==='Yes'?', tested on NCL soil':''}<\/div><\/td>
     <td><input type="checkbox" class="tog" data-k="${DB}C${r}"${al}, grow"><\/td><td><input type="number" step="any" data-k="${DB}D${r}" data-pct="1" data-share min="0" max="100"${al}, share of land"> %<\/td><td data-o="${DB}F${r}"><\/td>
     <td><input type="number" min="0" step="1" data-k="Crops!C${r-4}"${al}, harvests a year" style="width:56px"><\/td><td><input type="number" min="0" step="any" data-k="Crops!E${r-4}" data-cy="${r-4}"${al}, yield for each harvest"> t/ha<\/td><td>₹ <input type="number" step="any" data-k="Crops!L${c}"${al}, price" style="width:84px"> /t<\/td><td data-o="Crops!R${c}"><\/td><\/tr>`}
  q('#crop-t').innerHTML=h+'<tr class="tot"><td>Total<\/td><td><\/td><td id="crop-tp"><\/td><td id="crop-ta"><\/td><td><\/td><td><\/td><td><\/td><td id="crop-ts"><\/td><\/tr>'}


/* ---------- keeping controls in step with the model ---------- */
function sync(root){root=root||story;cropYieldKeys(root);
  qa('[data-k]',root).forEach(el=>{if(el.closest('#m-score,#m-study')&&!el.closest('.wbox'))return;const k=el.dataset.k,raw=FM.raw(k);
    if(el.classList.contains('seg'))qa('button',el).forEach(b=>b.setAttribute('aria-pressed',String(String(b.dataset.v)===String(raw))));
    else if(el.type==='checkbox')el.checked=raw==='Yes';
    else if('share' in el.dataset&&(el.disabled=FM.raw(k.replace('!D','!C'))!=='Yes'))el.value=''; // a crop that is not grown has no share
    else if(el!==document.activeElement){if(el.tagName==='SELECT')el.value=String(raw);else el.value='cy' in el.dataset?+(+raw).toFixed(2):'share' in el.dataset?+(raw*100).toFixed(2):typeof raw==='number'?+((el.dataset.pct?raw*100:raw).toPrecision(10)):raw??''}
    const f=el.closest('.f');if(f)f.classList.toggle('changed',changed(k))});
  qa('[data-lg]',root).forEach(el=>{const id=el.dataset.lg,v=lval(id);if(el.type==='checkbox')el.checked=v;else if(el!==document.activeElement)el.value=v;
    const f=el.closest('.f');if(f)f.classList.toggle('changed',!same($(id).type==='checkbox'?$(id).checked:+$(id).value,L_DEF[id]))});
  {const eq=wEmpty()?String(+(100/wAct().length).toFixed(1)):'';qa('[data-wn]',root).forEach(el=>{const v=S.imp[+el.dataset.wn];if(el!==document.activeElement)el.value=v===v?+v.toFixed(2):eq;el.placeholder='0'});
   qa('[data-w]',root).forEach(el=>el.classList.toggle('off',!wOn(+el.dataset.w)));qa('#w-wind',root).forEach(el=>el.checked=S.windOn)}
  qa('[data-wscen]',root).forEach(b=>b.setAttribute('aria-pressed',String(scenOn(+b.dataset.wscen))));
  luSub(root);qa('[data-lug]',root).forEach(b=>{const t=luState(b.dataset.lug);b.className=t;b.setAttribute('aria-pressed',t==='some'?'mixed':String(t==='yes'));b.title={yes:'Suitable',no:'Unsuitable',some:'Partly suitable: set class by class on the method page'}[t]});
  qa('[data-wr]',root).forEach(el=>{if(el!==document.activeElement){const v=wEmpty()?100/wAct().length:S.imp[+el.dataset.wr]||0;el.step=Math.abs(v/W_STEP-Math.round(v/W_STEP))<1e-6?W_STEP:'any';el.value=v}});
  {const t=shareTotal(),over=!sharesOk()&&t>100,T=+t.toFixed(2);qa('.w-warn:not(#crop-warn)',root).forEach(el=>{el.hidden=!over;const m=over?`<b>Criteria above 100%<\/b> The total is ${T}%. Lower one or more; the results update at 100%.${splitText()}`:'';if(el.innerHTML!==m)el.innerHTML=m});
    qa('.w-sum',root).forEach(el=>{el.hidden=wEmpty()||over;const nb=wBlank().length,left=+(100-t).toFixed(2),m=`Total: <b>${T}%<\/b>${sharesOk()?'':'. The results update at 100%.'}${!sharesOk()&&t<100&&nb&&left/nb%W_STEP===0?` <button type="button" class="link" id="w-rest">Share the other ${left}% equally over the ${nb} blank ${nb===1?'box':'boxes'}<\/button>`:''}`;if(el.innerHTML!==m)el.innerHTML=m})}
  const md=sizeMode(),dcr=String(FM.raw('Inputs!B42'));qa('[data-when]',root).forEach(el=>el.classList.toggle('off',el.dataset.when!==md));qa('[data-dcr]',root).forEach(el=>el.classList.toggle('off',el.dataset.dcr!==dcr));
  {const u=luShown(),mw=g(DB+'C18'),o=S.oth.lu||!LU_OPT.includes(u);qa('[data-lusel]',root).forEach(el=>el.value=o?'x':String(u));qa('[data-luo]',root).forEach(el=>el.hidden=!o);qa('[data-lus]',root).forEach(el=>{if(el!==S.typ)el.value=u});qa('[data-mws]',root).forEach(el=>{el.max=capMax();if(el!==S.typ)el.value=+mw.toFixed(1)})}
  qa('[data-lu]',root).forEach(b=>b.setAttribute('aria-pressed',String(md==='full'&&same(FM.raw(LAND_K),+b.dataset.lu/100))));
  {const s=soldPct(),chip=SOLD.some(x=>x[0]===s),o=S.oth.sold||!chip;qa('[data-soldsel]',root).forEach(el=>el.value=o?'x':String(s));qa('[data-soldo]',root).forEach(el=>el.hidden=!o);qa('[data-sold] button',root).forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sv===s)));qa('input[data-soldn]',root).forEach(e=>{if(e!==document.activeElement)e.value=s;e.classList.toggle('on',!chip)})}
  qa('#cur button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cur===S.cur)));qa('.scen-t').forEach(t=>t.dataset.on=String(FM.raw(DB+'C40')))}

/* ---------- charts ---------- */
function cashChart(){const a=[],b=[];for(let i=0;i<26;i++){const col=i<24?String.fromCharCode(67+i):'A'+String.fromCharCode(65+i-24);a.push(M(g(DB+col+'124')));b.push(M(g(DB+col+'125')))}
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
    tip.hidden=false;tip.style.left=(X/c.W*r.width)+'px';tip.style.top=(e.clientY-r.top)+'px';tip.innerHTML=`<b>${i?'Year '+i:'Start'}<\/b><br>NCL uses all: ${CU()}${N(c.b[i])} ${UN()}<br>Part sold: ${CU()}${N(c.a[i])} ${UN()}`});
  el.addEventListener('pointerleave',()=>{const ln=q('#cash-x',el),tip=q('#cash-tip',el);if(ln)ln.setAttribute('visibility','hidden');if(tip)tip.hidden=true})}


/* the most labour days a hectare at which the farm covers its costs, tried in the model itself; the straight-line answer is the starting guess */
function labourBreakEven(est,now){if(!(est>0))return 0;const k=FM.raw(FARM_K),ok=d=>{FM.set(FARM_K,d);return g('Opex!G21')/100<=fin().crop};
  let d=Math.min(Math.ceil(est)+3,Math.ceil(now)-1);const lo=Math.max(1,Math.floor(est)-3);while(d>=lo&&!ok(d))d--;FM.set(FARM_K,k);return d>=lo?d:0}
/* what would make the farm pay: the gap in the first year, the two changes that would close it, and what each crop leaves on a hectare */
function farmPay(f,fl,J){const sales=f.crop,cost=g('Opex!G21')/100,gap=cost-sales,oth=cost-fl,dBe=fl>0?J.dha*(sales-oth)/fl:NaN,short=gap>0,dOk=short?labourBreakEven(dBe,J.dha):0;
  const rows=cropOn().map(r=>[String(FM.raw(DB+'B'+r)).replace(/\s*\(.*\)/,''),g('Crops!L'+(r-25)),g('Crops!K'+(r-25)),g('Crops!M'+(r-25))]).sort((a,b)=>b[3]-a[3]),good=rows.filter(x=>x[3]>0).map(x=>x[0].toLowerCase()),bad=rows.filter(x=>x[3]<0).map(x=>x[0]);
  return`<div class="card"><h3>${short?'What would make the farm pay':'What keeps the farm in profit'}<\/h3>
   <p class="note" style="margin-top:0">${short?`In the first year the farm earns ${crT(sales)} and costs ${crT(cost)}.${dOk&&good.length?' Ways to close the gap:':''}`:`In the first year the farm earns ${crT(sales)} and costs ${crT(cost)}, leaving ${crT(sales-cost)}.${bad.length?` ${E(bad.join(', '))} ${bad.length===1?'loses':'lose'} money on every hectare. The farm stays ahead because ${E(good.slice(0,2).join(' and '))} earn far more than they cost; moving land to them raises the profit.`:''}`}<\/p>
   ${short?`<ul class="pay">${dOk?`<li>Change field labour to <b>${N(dOk)} days a hectare<\/b> in place of ${N(J.dha)}.<\/li>`:`<li>Labour alone cannot do it: the other costs are already above the sales.<\/li>`}<li>${good.length?`Increase land under crops that earn more than they cost: <b>${E(good.join(', '))}<\/b>.`:'None of the crops grown now earns more than it costs on a hectare.'}<\/li><\/ul>`:''}
   <div class="scroll"><table class="t"><tr><th>For each hectare, at full yield<\/th><th>Sales<\/th><th>Cost<\/th><th>Left<\/th><\/tr>${rows.map(([n,s,k,m])=>`<tr><td>${E(n)}<\/td><td>${rs(s)}<\/td><td>${rs(k)}<\/td><td><b style="white-space:nowrap">${m<0?'−':''}${rs(Math.abs(m))}<\/b><\/td><\/tr>`).join('')}<\/table><\/div>
   <p class="note">Every crop is charged the same ${N(J.dha)} labour days a hectare at ${rs(g('Inputs!B89'))} a day. Untick a crop or change its share in the crop plan above and these figures follow.<\/p><\/div>`}
/* ---------- the main page ---------- */
function renderMine(){const t=sel(),c=mc(),name=mineName(),suit=t.medium+t.high,f=fin(),set=(id,h)=>{const e=q('#'+id);if(e)e.innerHTML=h};
  buildTariff();buildWages();
  /* ----- under the mine name: what the size and the sold share come to, and a warning when the plant makes more than NCL can use ----- */
  {const md=sizeMode(),buy=+FM.raw(DB+'C33'),cap=g(DB+c+'88'),fit=g('Inputs!B146'),own=g(DB+c+'68'),sold=g(DB+c+'69'),over=cap<0.999;
   set('su-note',md==='ncl'?(f.mw<fit-0.05?`${N(f.mw,1)} MW, all the suitable land here. NCL could use the power of ${N(fit)} MW.`:`${N(f.mw,1)} MW makes the ${N(buy,1)} crore units NCL uses in a year.`):'');
   set('sold-note',over?`NCL can take ${P(own,0)}, so ${P(sold,0)} is sold.`:S.model===2?'':`NCL uses ${P(own,0)}.`);
   const ow=q('#over-w');if(ow){ow.hidden=!over;const m=over?`<b>This plant makes more power than NCL uses.<\/b> It makes ${N(f.units,1)} crore units a year and NCL uses ${N(buy,1)} crore. After grid losses NCL can take ${P(own,0)} of the power; the other ${P(sold,0)} is sold to the grid at ₹${N(g(DB+'E48'),2)} a unit, less than the ₹${N(lcoe(),2)} it costs to make. <button type="button" class="link" id="fit-ncl">Size the plant to what NCL uses<\/button>`:'';if(ow.dataset.m!==m){ow.dataset.m=m;ow.innerHTML=m}}}
  const wf=q('#pg-mine .water-f');if(wf&&wf.dataset.f!=='Site_NCL!P'+siteRow()){wf.outerHTML=fld('Site_NCL!P'+siteRow(),{label:'Mine water available',unit:'lakh kL/yr',cls:'water-f'})}
  const full=FM.raw(DB+'C13')==='Full mine',irr=f.irr,pay=f.pay,payT=typeof pay==='number'?N(pay)+' years':E(String(pay)),ver=String(FM.get(DB+c+'87')||''),ok=/^Meets/.test(ver),pl0=S.model===1?91:107,p25=g(DB+c+'80');
  /* ----- finance results ----- */
  set('h-fin','Investment and returns');
  set('p-fin',`At ${E(name)}, Coal India invests <b>${crT(f.inv)}<\/b> and earns <b>${P(irr)} a year<\/b> on it. The money is back in <b>${payT}<\/b>, and the project makes <b>${crT(p25)}<\/b> in profit over 25 years.`);
  let taxRow=0,pl='<tr><th><\/th>'+[1,2,3,4,5].map(i=>`<th>Year ${i}<\/th>`).join('')+'<th>5 years<\/th><\/tr>';
  for(let r=pl0;r<pl0+13;r++){const raw=String(FM.raw(DB+'B'+r)),lab=raw.replace(/^(Income|Expense) – /,'').replace(/ \(EBITDA\)/,''),totr=/^(TOTAL|NET|Operating)/.test(raw),lb=lab.toLowerCase().replace(/ncl/g,'NCL');
    pl+=`<tr class="${totr?'tot':''}"><td>${E(lb.charAt(0).toUpperCase()+lb.slice(1))}<\/td>${'CDEFGH'.split('').map(cc=>{const v=g(DB+cc+r);return`<td>${mN(v)}<\/td>`}).join('')}<\/tr>`;if(/tax/i.test(raw)&&!/before|after/i.test(raw))taxRow=r}
  set('o-fin',`<div class="figs">${fig('Money invested',cr(f.inv),g(DB+c+'71')>0?`${crT(g(DB+c+'71'))} of it from a bank loan`:'all from Coal India’s own funds')}${fig('Return each year (IRR)',P(irr),'on Coal India’s own funds, over 25 years')}${fig('Money back in',typeof pay==='number'?N(pay)+'<small>years<\/small>':E(String(pay)),'')}${fig('Profit over 25 years',cr(p25),'after tax and depreciation')}${fig('Profit, first 5 years',cr(g(DB+c+'79')),'after tax and depreciation')}${fig('Value created today (NPV)',cr(f.npv),'at a required return of '+P(FM.raw(DB+'C26'),0))}<\/div>
   <div><span class="verdict${ok?'':' no'}">${E(ver)}<\/span> <span class="note">The return of ${P(irr)} a year is ${irr>=FM.raw(DB+'C26')?'above':'below'} the ${pc(FM.raw(DB+'C26'))} Coal India requires.${String(FM.get(DB+c+'85'))!=='no loan'?` Loan cover (DSCR) at its lowest: ${E(typeof FM.get(DB+c+'85')==='number'?N(FM.get(DB+c+'85'),2)+'×':String(FM.get(DB+c+'85')))}; lenders look for at least ${N(FM.raw('Inputs!B7'),1)}×.`:''}<\/span><\/div>
   <div class="card"><h3>Cash to NCL, added up over 25 years <small>${CU()} ${UN()}<\/small><\/h3><div class="rel" id="cash-rel">${cashChart()}<\/div><\/div>
   <div class="card"><h3>Profit and loss, first five years <small>${CU()} ${UN()}, ${MODEL_L[S.model]}<\/small><\/h3><div class="scroll"><table class="t">${pl}<\/table><\/div><p class="note">Depreciation writes the plant off over ${N(FM.raw('Inputs!B117'))} years. Electricity falls a little each year as panels age (${P(FM.raw('Inputs!B39'),1)} in year 1, then ${P(FM.raw('Inputs!B40'),1)} a year).${taxRow&&g(DB+'C'+taxRow)===0?(ty=>` Income tax is nil ${ty>0?'until year '+ty:ty===0?'in all 25 years':'in the first years'}. Tax rules let ${pc(FM.raw('Inputs!B119'))} of the plant’s remaining value be written off each year. In the first years that write-off is bigger than the profit; the unused part is carried forward and set against later profits, and tax starts only when it is used up (<a href="${TAX_URL}" target="_blank" rel="noopener">Income Tax Department: depreciation<\/a>).`)(taxYear()):''}<\/p><\/div>`);
  const cr0=q('#cash-rel');if(cr0)delete cr0.dataset.h;hookCash();
  /* ----- jobs created ----- */
  const J=jobs(),L=k=>g('Labour!'+k);
  set('h-jobs',`<span><b>${N(J.once)}<\/b> job-years to build the plant and set up the farm<\/span> <span><b>${N(J.year)}<\/b> annual jobs in operations<i>, maintenance<\/i> and farming<\/span>`);
  set('p-jobs',`Worked out from ${N(J.mw,1)} MW of solar and ${N(J.ha)} hectares under crops at ${E(name)}. The same jobs set the wage costs in the financial results: about <b>${crT(J.pay)}<\/b> in the first year.`);
  const jr=(a,b,d)=>`<tr><td>${a}<\/td><td><b>${b}<\/b><\/td><td class="how">${d}<\/td><\/tr>`,jp=(a,b,p,d)=>`<tr><td>${a}<\/td><td><b>${b}<\/b><\/td><td>${crT(p)}<\/td><td class="how">${d}<\/td><\/tr>`;
  const sel_all=selected<0,dec=x=>String(+x.toPrecision(6)),JC=['var(--m2)','#8E6BB5','#B39CCF'],WC='#4F9C9A',GC='#5B6B7B',mwx=r=>`${N(r,2)} for each MW × ${N(J.mw,1)} MW`,W=k=>'₹'+N(g('Inputs!'+k)),dh=N(J.dha,J.dha%1?1:0);
  const jv=(v,l)=>`<button type="button" data-jv="${v}" aria-pressed="${S.jobs===v}">${l}<\/button>`,BC=['#C9CFCB','#8C9590','#4E5953','var(--green)'];
  set('o-jobs',`<div class="card"><div class="seg jobseg" role="group" aria-label="Which jobs to show">${jv('run','Operations and farming')}${jv('build','Building and farm set-up')}<\/div>
   <div${S.jobs==='run'?'':' hidden'}><h3>Jobs each year, and what they are paid <small>full-time, first-year pay<\/small><\/h3><div class="stack" role="img" aria-label="Jobs each year by kind of work"><i style="flex:${J.farm+J.sup};background:var(--green)"><\/i>${J.skills.map((k,i)=>`<i style="flex:${k.jobs};background:${JC[i]}"><\/i>`).join('')}<i style="flex:${J.wash};background:${WC}"><\/i>${J.guard?`<i style="flex:${J.guard};background:${GC}"><\/i>`:''}<\/div>
    <div class="keys"><span><i class="sw" style="background:var(--green)"><\/i>Farming <b>${N(J.farm+J.sup)}<\/b><\/span>${J.skills.map((k,i)=>`<span><i class="sw" style="background:${JC[i]}"><\/i>Solar, ${k.n.toLowerCase()} <b>${N(k.jobs)}<\/b><\/span>`).join('')}<span><i class="sw" style="background:${WC}"><\/i>Panel washing <b>${N(J.wash)}<\/b><\/span>${J.guard?`<span><i class="sw" style="background:${GC}"><\/i>Extra guards <b>${N(J.guard)}<\/b><\/span>`:''}<\/div>
    <div class="scroll"><table class="t jobs"><tr><th>Work<\/th><th>Jobs<\/th><th>Pay a year<\/th><th>How it is worked out<\/th><\/tr>
    ${jp('Farming',N(J.farm),J.farmPay,`${dh} days a hectare × ${N(J.ha)} hectares under crops ÷ ${N(J.days)} working days. ${W('B89')} a day.`)}
    ${J.skills.map((k,i)=>jp(`Solar, ${k.n.toLowerCase()}<div class="wsum">${k.who}<\/div>`,N(k.jobs),k.pay,`${mwx(J.omr)} × ${P(k.share,0)}. ${i===2?W('B90')+' a day.':W(i?'B93':'B92')+' a month.'}`)).join('')}
    ${jp('Panel washing',N(J.wash),J.washPay,`${N(g('Tech_Design!B13'))} panels × ${N(FM.raw('Inputs!B96'))} washes ÷ ${N(FM.raw('Inputs!B98'))} panels a person a day ÷ ${N(J.days)} working days. ₹${N(L('B37'))} a day.`)}${jp('Extra security guards',N(J.guard),J.guardPay,`${dec(L('B39'))} at each mine${sel_all?` × ${(n=>n+(n===1?' mine':' mines')+' with suitable land')(results.filter(t=>t.medium+t.high>0).length)}`:''}. ${W('B94')} a month.`)}${jp('Extra farm supervisors',N(J.sup),J.supPay,`${dec(L('B38'))} for each hectare × ${N(J.ha)} hectares under crops. ${W('B95')} a month.`)}
    <tr class="tot"><td>Each year<\/td><td>${N(J.year)}<\/td><td>${crT(J.pay)}<\/td><td class="how">${crT(J.local)} of it goes to low-skilled, panel-washing${J.guard?', guarding':''} and farm workers.<\/td><\/tr><\/table><\/div>
    <div class="eq"><b>Farm jobs per year<\/b> = days per hectare × hectares under crops ÷ working days in a year<br>= ${dh} × ${N(J.ha)} ÷ ${N(J.days)} = <b>${N(J.farm)} jobs<\/b><\/div>
    <p class="note">Farm labour is the Madhya Pradesh average (Reddy et al., 2014), used here for every crop and mine, with one crop a year. We apply the O&amp;M coefficient (${N(J.omr,2)} FTE job-years/MW) to each year of operation (Almeida et al., 2026).<\/p><\/div>
   <div${S.jobs==='build'?'':' hidden'}><h3>Job-years to plan and build it <small>one time only<\/small><\/h3><div class="stack" role="img" aria-label="Job-years by kind of work">${J.build.map(([n,r,v],i)=>`<i style="flex:${v};background:${BC[i]}"><\/i>`).join('')}<\/div>
    <div class="keys">${J.build.map(([n,r,v],i)=>`<span><i class="sw" style="background:${BC[i]}"><\/i>${n} <b>${N(v)}<\/b><\/span>`).join('')}<\/div>
    <div class="scroll"><table class="t jobs"><tr><th>Work<\/th><th>Job-years<\/th><th>How it is worked out<\/th><\/tr>${J.build.map(([n,r,v,how])=>jr(n,N(v),how||mwx(r)+'.')).join('')}<tr class="tot"><td>Total<\/td><td>${N(J.once)}<\/td><td><\/td><\/tr><\/table><\/div>
    <p class="note">One job-year is one person working full-time for a year. Solar figures: Almeida et al. (2026). Setting up the farm uses 70 days a hectare, based on industry standards.<\/p><\/div><\/div>`);
  /* ----- crops ----- */
  qa('#crop-t [data-o]').forEach(td=>{const k=td.dataset.o,v=g(k);td.textContent=/F\d+$/.test(k)?N(v,1)+' ha':lk(v)});
  qa('#crop-t .croprow').forEach(tr=>tr.classList.toggle('offc',FM.raw(DB+'C'+tr.dataset.r)!=='Yes'));
  {const t=cropTotal(),n=cropOn().length,ok=!n||Math.abs(t-100)<0.05,w=$('crop-warn');set('crop-tp',(ok&&n?100:+t.toFixed(2))+' %');$('crop-tp').classList.toggle('over',!ok);
    w.hidden=ok;w.innerHTML=ok?'':`<b>Land shares ${t>100?'above':'below'} 100%<\/b> The total is ${+t.toFixed(2)}%. Until it is 100%, the results use the shares scaled ${t>100?'down':'up'} to 100%.`}
  set('crop-ta',N(g('Crops!H23'))+' ha');set('crop-ts',lk(g('Crops!R23')));
  const wn=f.wNeed,wa=f.wAvail,wm=Math.max(wn,wa,g('Water!B22')/1e5)||1,grown=[];for(let r=53;r<=60;r++)if(FM.raw(DB+'C'+r)==='Yes')grown.push(String(FM.raw(DB+'B'+r)).replace(/\s*\(.*\)/,'').toLowerCase());
  const fl=L('D12')/100,cult=g('Opex!G18')/100;
  set('h-crops',`${N(f.cult)} hectares under ${grown.length} ${grown.length===1?'crop':'crops'}`);
  set('p-crops',`At ${E(name)} the land between and under the panels grows ${grown.length?E(grown.slice(0,-1).join(', ')+(grown.length>1?' and ':'')+grown.slice(-1)):'nothing yet'}. Sales begin at <b>${crT(f.crop)}<\/b> a year.`);
  set('o-crops',`<div class="two three"><div class="card"><h3>Farm money, first year<\/h3><table class="t kv"><tr><td>Crop sales<\/td><td><b>${crT(f.crop)}<\/b><\/td><\/tr><tr><td>Field labour<\/td><td>${crT(fl)}<\/td><\/tr><tr><td>Seed, fertiliser, machinery and other costs<\/td><td>${crT(cult-fl)}<\/td><\/tr><tr><td>Water and farm supervisors<\/td><td>${crT((g('Opex!G19')+g('Opex!G20'))/100)}<\/td><\/tr><tr class="tot"><td>${f.farmNet<0?'Farm runs short by':'Left for NCL'}<\/td><td>${crT(Math.abs(f.farmNet))}<\/td><\/tr><\/table><p class="note">${f.farmNet<0?'Growing the crops costs more than they earn in the first year. The solar income covers it.':'Crops are a small part of the money. Their value is the land staying in farming, and the work.'}<\/p><\/div>
   ${farmPay(f,fl,J)}<div class="card"><h3>Water <small>lakh kilolitres a year<\/small><\/h3><div class="bars">${brow('Needed by crops and panel washing',wn,wm,N(wn,1),'var(--green)')}${brow('Mine water available',wa,wm,N(wa,1),'#3B82B8')}${brow('Rain that can be caught off the panels',g('Water!B22')/1e5,wm,N(g('Water!B22')/1e5,1),'#9CC3DE')}<\/div><\/div><\/div>`);
  /* ----- others: land ----- */
  const uns=t.total-suit;
  set('h-land','How much of the land is suitable?');set('p-land',`${N(suit)} of ${N(t.total)} hectares (${P(suit/t.total,0)}) are suitable for panels and crops together`);
  set('o-land',`<div class="card"><h3>How the ${N(t.total)} hectares at ${E(name)} divide<\/h3><div class="stack" role="img" aria-label="Suitable and unsuitable land"><i style="flex:${suit};background:#0077BB" title="Suitable"><\/i><i style="flex:${uns};background:#F39A55" title="Unsuitable"><\/i><\/div>
    <div class="keys"><span><i class="sw" style="background:#0077BB"><\/i>Suitable <b>${N(suit)} ha<\/b><\/span><span><i class="sw" style="background:#F39A55"><\/i>Unsuitable <b>${N(uns)} ha<\/b><\/span><\/div>
    <p class="note">Suitable land scores well across the ${D.criteria.length} criteria. Unsuitable land scores low, has the wrong land cover, or is a parcel too small to use. The picture follows the map at the top of the page.<\/p><\/div>`);
  /* ----- others: power ----- */
  set('h-solar','How much power fits on that land?');set('p-solar',`${N(f.mw,1)} MW of panels, making about ${N(f.units,1)} crore units of electricity in the first year`);
  const en=[['Sunlight on flat ground',N(g('Energy!B4')),'kWh/m² a year'],['Sunlight on the tilted panels',N(g('Energy!B5')),'kWh/m² a year'],['Share left after dust, heat and wiring losses',P(g('Energy!B6')),''],['Electricity from each kW of panels',N(g('Energy!B7')),'units a year'],['Share of the year at full output',P(g('Energy!B8')),'']];
  set('o-solar',`${!full&&f.land>suit+0.5?`<p class="warn">This size needs ${N(f.land)} hectares, more than the ${N(suit)} suitable at ${E(name)}.<\/p>`:''}<div class="figs">${fig('Solar capacity',N(f.mw,1)+'<small>MW<\/small>',full?P(FM.raw(DB+'C15'),0)+' of the suitable land':sizeMode()==='ncl'?'sized to what NCL uses':'size typed in')}${fig('Electricity, first year',N(f.units,1)+'<small>crore units<\/small>','1 unit = 1 kWh')}${fig('Land under panels and crops',N(f.land)+'<small>ha<\/small>',N(f.cult)+' ha stay cultivated')}${fig('CO₂ avoided, first year',N(f.co2/1e5,2)+'<small>lakh tonnes<\/small>','against grid power')}<\/div>
   <div class="two"><div class="card"><h3>From sunlight to electricity<\/h3><table class="t kv">${en.map(([l,v,u])=>`<tr><td>${l}<\/td><td><b>${v}<\/b> ${u}<\/td><\/tr>`).join('')}<\/table><p class="note">Panels lose ${P(FM.raw('Inputs!B39'),1)} of their output in the first year and ${P(FM.raw('Inputs!B40'),1)} each year after. The 25-year results include this.<\/p><\/div>
   <div class="card"><h3>What gets built<\/h3><table class="t kv"><tr><td>Solar panels<\/td><td><b>${N(g('Tech_Design!B13'))}<\/b><\/td><\/tr><tr><td>Inverters<\/td><td><b>${N(g('Tech_Design!B32'))}<\/b><\/td><\/tr><tr><td>Output the inverters can deliver (AC)<\/td><td><b>${N(g('Tech_Design!B31'),1)}<\/b> MW<\/td><\/tr><tr><td>Steel for the raised structure<\/td><td><b>${N(g('Tech_Design!B35'))}<\/b> tonnes<\/td><\/tr><tr><td>Distance between panel rows<\/td><td><b>${N(g('Tech_Design!B20'),1)}<\/b> m<\/td><\/tr><tr><td>Open strip left for crops<\/td><td><b>${N(g('Tech_Design!B21'),1)}<\/b> m<\/td><\/tr><\/table><\/div><\/div>`);
  /* ----- others: cost ----- */
  const items=[];for(let r=128;r<=135;r++)items.push([String(FM.raw(DB+'B'+r)),g(DB+'C'+r)]);const top=[...items].sort((a,b)=>b[1]-a[1]),mx=top[0][1];
  set('h-cost','What does it cost to build?');set('p-cost',`${crT(f.inv)}, or ${CU()}${N(M(f.inv/f.mw),2)} ${UN()} for each MW`);
  set('o-cost',`<div class="card"><h3>Where the investment goes <small>${CU()} ${UN()}<\/small><\/h3><div class="bars">${items.map(([l,v])=>brow(l,v,mx,mN(v))).join('')}<\/div><div class="brow" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><span><b>Total<\/b><\/span><i style="width:0;min-width:0"><\/i><span>${mN(f.inv)}<\/span><\/div>
    <p class="note">${E(top[0][0])} and ${E(top[1][0].toLowerCase())} are the two largest items.<\/p><\/div>`);
  /* ----- others: who uses the electricity ----- */
  const lc=lcoe(),tar=g(DB+'C48'),sale=g(DB+'E48'),pm=Math.max(lc,tar,sale),need=g(DB+c+'86'),buy=FM.raw(DB+'C33');
  set('h-power','Who uses the electricity?');set('p-power',`A unit costs ₹${N(lc,2)} to make, replaces grid power at ₹${N(tar,2)}, and sells for ₹${N(sale,2)}`);
  set('o-power',`<div class="card"><h3>One unit of electricity <small>₹ per unit, ${E(String(f.region))} tariff<\/small><\/h3><div class="bars">${brow('Cost to make it here',lc,pm,'₹'+N(lc,2),'var(--ink3)')}${brow('Grid price NCL pays today',tar,pm,'₹'+N(tar,2),'var(--m2)')}${brow('Price the grid pays for it',sale,pm,'₹'+N(sale,2),'var(--m1)')}<\/div><p class="note">That gap is why using the power pays better than selling it.<\/p><\/div>
   <div class="figs">${fig('Saving on NCL’s power bill, year 1',cr(g(DB+c+'73')),MODEL[S.model])}${fig('Sales to the grid, year 1',cr(g(DB+c+'74')),P(g(DB+c+'69'),0)+' of the power is sold')}${fig('Worth of each unit made',`₹${N(g(DB+c+'76'),2)}`,'after grid losses and charges')}${fig('Power delivered to NCL, year 1',N(need,1)+'<small>crore units<\/small>',`NCL uses ${N(buy,1)} crore units a year${g(DB+c+'88')<0.999?'; the rest of the plant’s power is sold':''}`)}<\/div>`);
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
const landWords=(mines,other)=>{const z=mines.filter(r=>!r.blank&&!(r.suit>0));return z.length?`${E(z.map(r=>r.name).join(', ').replace(/, ([^,]*)$/,' and $1'))} ${z.length>1?'have':'has'} no suitable land. The other mines do`:`Every ${other?'other ':''}mine has suitable land`};
function renderCompare(){const pg=q('#pg-compare');if(!pg.dataset.b){pg.dataset.b=1;pg.innerHTML=`<div class="pagehead"><h1>The ${NW()} mines, side by side<\/h1><p id="cmp-lede"><\/p><\/div><p class="swipe">Swipe the table sideways to see every column.<\/p><div class="scroll"><table class="cmp" id="cmp-t"><\/table><\/div><p class="note" id="cmp-n"><\/p>`}
  const rows=allMines(),cols=CMPC,sk=S.cmpSort&&cols.some(c=>c[0]===S.cmpSort)?S.cmpSort:'suit';
  const val=(r,k)=>{let v=r[k];if(k==='share'||k==='irr')v=v*100;if(k==='inv'||k==='profit')v=M(v);return typeof v==='number'?v:NaN};
  const mines=rows.filter(r=>r.i>=0).sort((a,b)=>{const x=val(a,sk),y=val(b,sk);return(isNaN(x)?1:isNaN(y)?-1:(x-y)*S.cmpDir)}),all=rows.find(r=>r.i<0),mx=Math.max(...mines.map(r=>val(r,sk)).filter(isFinite),1e-9);
  const grown=[];for(let r=53;r<=60;r++)if(FM.raw(DB+'C'+r)==='Yes')grown.push(String(FM.raw(DB+'B'+r)).replace(/\s*\(.*\)/,'').toLowerCase());
  q('#cmp-lede').innerHTML=`There are <b>${mines.length} mines<\/b> covering ${N(all.total)} hectares, and <b>${N(all.suit)} hectares<\/b> (${P(all.share,0)}) are suitable for panels and crops together. ${mines.some(r=>r.blank)?`${E(mines.filter(r=>r.blank).map(r=>r.name).join(', '))} has no land use plate, so it is left blank. ${landWords(mines,true)}`:landWords(mines)}, and the same crops can be grown at each: ${E(grown.join(', '))}. Click a column to sort; click a mine to open it.`;
  const cell=(r,[k,,u,d])=>{const v=val(r,k),t=isFinite(v)?N(v,d)+(u==='%'?'%':''):'–';return k===sk&&r.i>=0&&isFinite(v)?`<td class="bar-c"><i style="width:${Math.max(0,v/mx)*88}%"><\/i><span>${t}<\/span><\/td>`:`<td>${t}<\/td>`};
  q('#cmp-t').innerHTML=`<tr><th>Mine<\/th>${cols.map(([k,n,u])=>`<th data-s="${k}" class="${k===sk?'on':''}" tabindex="0">${n}${k===sk?(S.cmpDir<0?' ↓':' ↑'):''}${u&&u!=='%'?`<small>${u==='₹ crore'?CU()+' '+UN():u}<\/small>`:''}<\/th>`).join('')}<\/tr>`
   +mines.map(r=>`<tr><td><a href="${H(r.i,'fin')}">${E(r.name)}<\/a>${r.state?` <span class="wsum">${E(String(r.state))}<\/span>`:''}<\/td>${cols.map(c=>cell(r,c)).join('')}<\/tr>`).join('')
   +`<tr class="all"><td><a href="${H(-1,'fin')}">All ${NM()} mines<\/a><\/td>${cols.map(c=>cell(all,c)).join('')}<\/tr>`;
  q('#cmp-n').textContent=`Each mine is shown with ${P(FM.raw(LAND_K),0)} of its own suitable land under panels, whatever size is chosen on the mine page, with the weights and assumptions as they stand now. Investment, profit and return are for the option “${MODEL[S.model]}”. Mines overlap a little, so the total is less than the sum of the rows.`}

/* ---------- method and assumptions ---------- */
const SUMS={J:()=>{const j=jobs();return`${N(j.once/j.mw||0,2)} job-years to build each MW, then ${N(j.omr,2)} job-years for each MW, every year, and ${N(j.dha,j.dha%1?1:0)} person-days a year for each hectare of crops`},
  T:()=>`In use: ${reg(FM.get(DB+'C35'))}. NCL pays ₹${N(g(DB+'C48'),2)} a unit to the grid; the grid pays ₹${N(g(DB+'E48'),2)} a unit`,
  1:()=>`Building starts in financial year ${FM.raw('Inputs!B6')}`,
  2:()=>`Sunlight ${N(g('Inputs!B9'),2)} kWh/m² a day; mine water ${N(g('Inputs!B11'),1)} lakh kL a year`,
  3:()=>`${N(FM.raw('Inputs!B17'))} W panels, tilted ${N(FM.raw('Inputs!B21'))}°, ${N(FM.raw('Inputs!B23'),1)} m above the ground, DC to AC ratio ${N(FM.raw('Inputs!B24'),2)}`,
  4:()=>`${P(g('Energy!B6'))} of the sunlight on the panels becomes electricity; panels lose ${P(FM.raw('Inputs!B39'),1)} in year 1, then ${P(FM.raw('Inputs!B40'),1)} a year`,
  5:()=>`Whole project ${crT(g(DB+'C136'))}, or ₹${N(g(DB+'C136')/g(DB+'C18'),2)} crore for each MW`,
  6:()=>`Farm set-up ${crT(g(DB+'C133'))}`,
  7:()=>`Running the solar plant costs ${crT(g('Opex!G14')/100)} in the first year`,
  8:()=>`Jobs cost ${crT(jobs().pay)} a year in wages; ${crT(g('Labour!D19')/100)} of it goes to low-skilled, panel-washing and farm workers`,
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
   <div id="m-study"><div class="doc" id="m-study-doc"><\/div><h2 class="mh">Ten things decide whether land is suitable<\/h2><p class="mp">Each 30 metre square of mine land gets a score of 1, 2 or 3 on every one of these.<\/p><div id="m-crit"><\/div><div class="doc" id="m-refs"><div class="panel"><\/div><\/div><\/div>
   <div class="doc" id="m-score" hidden><\/div><div id="m-asm" hidden><\/div>`;
  const iv=$('view-introduction'),mv=$('view-methods');if(iv)q('#m-study-doc').append(...iv.childNodes);if(mv)q('#m-score').append(...mv.childNodes);
  qa('.fin-step6,.next-page',pg).forEach(e=>e.remove());qa('#m-score details.page-refs').forEach(e=>e.remove());
  {const p=q('#m-study-doc .panel');if(p){const h=p.querySelector('h2');if(h){const h3=document.createElement('h3');h3.textContent='Introduction';h.replaceWith(h3)}accWrap(p,/Introduction/)}
   const r=q('#m-study-doc details.page-refs');if(r){r.className='acc dacc';const s=r.querySelector('summary');s.innerHTML=`<span class="acc-t">References<\/span>${chev}`;const b=document.createElement('div');b.className='acc-b';[...r.childNodes].forEach(n=>{if(n!==s)b.appendChild(n)});r.appendChild(b);q('#m-refs .panel').appendChild(r)}
   const m=q('#m-score .panel');if(m)accWrap(m,/Reclassify|Exclusion/)}
  /* the land use scores stand under step 2; the page's own code draws them with the soil types, so they move after every redraw */
  {const b0=buildRules,mv2=()=>{const t=q('#cat-rules .rule.grouped'),to=q('#lu-rules');if(t&&to)to.replaceChildren(t)};buildRules=function(){b0();mv2()};mv2()}
  q('#w-box').innerHTML=weightInputs();
  q('#m-score').addEventListener('change',e=>{if(e.target.closest('.wbox'))return;if(e.target.dataset.c!=='landuse')S.rules=true;beginEdit()},true);
  const dk=(r,o)=>fld(DB+'C'+r,{hint:clean(FM.raw(DB+'E'+r)),...o}),grp=(id,t,body)=>`<details class="acc asm"><summary><span class="acc-t">${E(t)}<\/span><span class="acc-s" data-sum="${id}"><\/span>${chev}<\/summary><div class="acc-b">${body}<\/div><\/details>`;
  const sc=['Capital cost','Energy generation','Electricity tariff','Crop yield','Crop price','Operating cost'],pc=v=>Math.abs(v-1)<1e-9?'as entered':(v>1?N((v-1)*100)+'% higher':N((1-v)*100)+'% lower');
  let h=`<input class="asm-find" id="asm-find" type="search" placeholder="Find an assumption, for example steel or tariff" aria-label="Find an assumption">`;
  h+=`<div class="asm-g"><h3>Main settings<\/h3><div class="f"><span class="f-l">1 crore = 100 lakh<\/span><\/div>${fld(DB+'C13',{label:'How to set the size of the plant',names:['Type a size','% of Suitable Land Used','What NCL can use'],hint:'What NCL can use: the size whose power NCL can use itself in a year, never more than the land holds. % of Suitable Land Used: the plant takes the share set below of the land the map finds suitable. Type a size: you enter the MW yourself.'})}${dk(14,{label:'Size of the plant when you type it',unit:'MW',when:'type',hint:' '})}${dk(15,{label:'Share of the suitable land used',when:'full'})}${[17,22,24,25,26,28,30,31,32,33,34,37,38,39].map(r=>dk(r,r===34?{select:1,names:FM_DV[DB+'C34'].map(reg)}:{select:1})).join('')}${lfld('density','Solar capacity per hectare (MW/ha)',{hint:clean(FM.raw(DB+'E16'))})}
    ${fld(DB+'C40',{label:'Scenario',opts:[1,2,3],names:['Base','Conservative','Optimistic'],hint:'A quick way to test a worse or a better case without changing each number.'})}
    <details class="more" open><summary><i class="chev sm"><\/i>What base, conservative and optimistic mean<\/summary><p class="note" style="margin:4px 0 10px">Base uses every number exactly as entered. Conservative assumes things go worse than planned, optimistic that they go better. Each scenario nudges six groups of numbers at once:<\/p><div class="scroll"><table class="t"><tr><th><\/th><th>Base<\/th><th>Conservative<\/th><th>Optimistic<\/th><\/tr>${sc.map((n,i)=>`<tr><td>${n}<\/td>${'BCD'.split('').map(c=>`<td>${pc(FM.raw('Inputs!'+c+(125+i)))}<\/td>`).join('')}<\/tr>`).join('')}<\/table><\/div><\/details><\/div>`;
  h+=grp('J','Jobs created',farmField()+jobFields()+'<h4 class="sub">Skills of the solar jobs<\/h4>'+skillFields()+'<h4 class="sub">Panel washing<\/h4>'+washFields()+'<h4 class="sub">Extra staff on top of the published figures<\/h4>'+extraFields()+'<h4 class="sub">Pay, day wages<\/h4>'+wageFields());
  h+=grp('T','Tariff table',`<div class="scroll"><table class="t"><tr><th>Region<\/th>${'CDEFG'.split('').map(c=>`<th>${E(clean(FM.raw(DB+c+'43')))}<\/th>`).join('')}<\/tr>${[44,45,46,47].map(r=>`<tr><td>${E(reg(FM.raw(DB+'B'+r)))}<\/td>${'CDEFG'.split('').map(c=>{const k=DB+c+r,p=finPct(k);S.labels[k]=reg(FM.raw(DB+'B'+r))+' tariff';return`<td><input type="number" step="any" data-k="${k}"${p?' data-pct="1"':''} aria-label="${E(reg(FM.raw(DB+'B'+r))+', '+FM.raw(DB+c+'43'))}">${p?' %':''}<\/td>`}).join('')}<\/tr>`).join('')}<\/table><\/div>`);
  let cur=null,body='';const flush=()=>{if(cur){h+=grp(cur.id,cur.t,body)}body=''};
  for(let r=4;r<=122;r++){const a=FM.raw('Inputs!A'+r),k='Inputs!B'+r,b=FM.raw(k);if(a==null)continue;
    if(b==null&&!FM.isFormula(k)&&/^\d+\./.test(String(a))){flush();cur={id:+String(a).match(/^\d+/)[0],t:clean(String(a).replace(/^\d+\.\s*/,'').replace(/\s*\(.*$/,''))};continue}
    if(b==null||FM.isFormula(k)||FM_LINKED[k]||(typeof b!=='number'&&!FM_DV[k]))continue;body+=fld(k,{hint:clean(FM.raw('Inputs!D'+r)),dcr:r===43?'No':r===44?'Yes':''})}
  flush();q('#m-asm').innerHTML=h;S.hints=false;buildWages();addRefs();sync(pg)}
function renderMethod(){qa('#m-asm [data-sum]').forEach(e=>{try{e.textContent=SUMS[e.dataset.sum]?SUMS[e.dataset.sum]():''}catch(x){e.textContent=''}});
  const tint=['sun','leaf','water'];
  q('#m-crit').innerHTML=S.cg.map((gn,gi)=>`<div class="cgrp ${tint[gi%3]}"><h3>${E(gn.replace(/ Criteria$/,''))}<\/h3><div class="cgrid">${D.criteria.map((c,j)=>S.ci[c.key]&&S.ci[c.key].g===gn?`<div class="ccard"><b>${E(c.label)}<\/b><span>${E(S.ci[c.key].t)}<\/span><\/div>`:'').join('')}<\/div><\/div>`).join('');}

/* ---------- bar, render, routes ---------- */
function renderBar(){const bl=blankMine(selected),nl=noLand(selected),NL={suit:'0<small>ha<\/small>',mw:'0<small>MW<\/small>'},k=kp(),b=S.base,part=!bl&&!nl&&N(k.used)!==N(k.suit), // one box for the land: the part used shows only when it is not all of it
   T=[['suit',part?'Suitable Land Used / Suitable Land Total':'Suitable Land Total',(part?N(k.used)+'<i>/<\/i>':'')+N(k.suit)+'<small>ha<\/small>',0],['mw','Solar capacity',N(k.mw,1)+'<small>MW<\/small>',1],['inv','Investment',cr(k.inv),0],['irr','Return a year',P(k.irr),null],['pay','Money back in',typeof k.pay==='number'?N(k.pay)+'<small>years<\/small>':E(String(k.pay)),0],['jobs','Jobs each year',N(k.jobs),0]];
  q('#kpis').innerHTML=T.map(([id,l,v,d])=>{let fl=false;if(b&&typeof k[id]==='number'&&typeof b[id]==='number'&&!same(k[id],b[id])){const df=id==='irr'?(k[id]-b[id])*100:k[id]-b[id];fl=Math.abs(df)>=(id==='irr'||d===1?0.05:0.5)}
    if(b&&id==='suit'&&Math.abs(k.used-b.used)>=.5)fl=true;
    return`<div class="kpi${fl?' flash':''}" data-kpi="${id}"><b>${l}<\/b><strong>${bl?'–':nl?NL[id]||'–':v}<\/strong><\/div>`}).join('');
  qa('.lg-suit').forEach(e=>e.textContent=suitText());qa('.lu-note').forEach(e=>{const h=landNote();if(!e.hidden&&e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}});
  clearTimeout(S.ft);S.ft=setTimeout(()=>qa('.kpi.flash').forEach(e=>e.classList.remove('flash')),900);
  $('mine-title').value=selected;{const o=$('mine-title').selectedOptions[0],t=$('mine-title-txt');if(t)t.textContent=o?o.textContent:''}if(document.activeElement&&document.activeElement.id==='bar-mine')return;
  const ch=changes();q('#bar-2').innerHTML=(S.page==='mine'&&!bl?TABS.map(([id,n])=>`<button type="button" class="tab t-${id}${id===S.tab?' on':''}" data-tab="${id}"><i><\/i>${n}<\/button>`).join(''):'')+`<span class="sp"><\/span><label class="minesel">Mine <select id="bar-mine" aria-label="Mine">${mineOpts()}<\/select><\/label><span class="chg" title="${E(ch.join(', '))}">${ch.length?ch.length+(ch.length===1?' change':' changes')+' from the starting values':'Starting values'}<\/span>${ch.length?'<button type="button" class="reset" data-reset="1" aria-label="Reset everything">Reset<span> everything<\/span><\/button>':''}`;$('reset-all').disabled=!ch.length;
  $('bar-mine').value=selected;barSizes()}
/* the result boxes stick to the top of the page and the tabs row sticks under them */
function barSizes(){const k=q('#bar').offsetHeight,t=q('#bar-t').offsetHeight,st=document.documentElement.style;st.setProperty('--kpih',k+'px');st.setProperty('--barh',k+t+'px');return k}
function fitMap(){const W=canvas.clientWidth,H0=canvas.clientHeight;if(!W||!H0)return;const pt=52,pb=8,Hh=H0-pt-pb,[x0,y0,x1,y1]=boundsOf(selected),s=Math.min(W/(x1-x0),Hh/(y1-y0));
  fit();view={s,tx:(W-(x1-x0)*s)/2-x0*s,ty:pt+(Hh-(y1-y0)*s)/2-y0*s};draw()}
function placeMap(host){if(!host)return;if(S.mapHost!==host){host.appendChild(S.map);S.mapHost=host}requestAnimationFrame(()=>requestAnimationFrame(fitMap))}
/* a card with the mine's numbers while the pointer is over it */
function hover(e){const card=S.hov;if(e.pointerType==='touch'||!card)return;const r=canvas.getBoundingClientRect(),ks=minesAt((e.clientX-r.left-view.tx)/view.s,(e.clientY-r.top-view.ty)/view.s),k=ks.length?(ks.find(x=>x!==selected)??ks[0]):null;
  canvas.style.cursor=k==null?'grab':'pointer';if(k==null){card.hidden=true;return}
  if(S.hovK!==k||S.hovV!==S.ver){const m=allMines().find(x=>x.i===k);S.hovK=k;S.hovV=S.ver;card.innerHTML=`<b>${E(m.name)}<\/b><span>${E(String(m.state||''))}<\/span>${m.blank?`<p>${NO_PLATE_MSG}<\/p>`:`<dl><dt>Suitable land<\/dt><dd>${N(m.suit)} ha<\/dd><dt>Solar capacity<\/dt><dd>${N(m.mw)} MW<\/dd><dt>To build<\/dt><dd>${crT(m.inv)}<\/dd><dt>Return a year<\/dt><dd>${P(m.irr)}<\/dd><\/dl>`}${k===selected?'':'<em>Click to open<\/em>'}`}
  card.hidden=false;const x=e.clientX-r.left,y=e.clientY-r.top,w=card.offsetWidth,hh=card.offsetHeight;card.style.left=Math.max(6,Math.min(r.width-w-6,x+14))+'px';card.style.top=Math.max(6,Math.min(r.height-hh-6,y+14))+'px'}
function render(){if(!S.ready)return;const p=S.page;clampCap();if(p==='home')return;renderBar();
  if(p==='mine'){q('#pg-mine').hidden=blankMine(selected)||noLand(selected);renderMine();sync(q('#pg-mine'))}else if(p==='compare')renderCompare();else if(p==='method'){sync(q('#pg-method'));renderMethod()}sync(q('#bar-t'));sync(q('#mhead'))}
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
  story.addEventListener('input',e=>{const el=e.target;if(el.closest('#m-score,#m-study')&&!el.closest('.wbox'))return;
    if('soldn' in el.dataset){const v=parseFloat(el.value);if(isFinite(v))setSold(v);return}
    if('lus' in el.dataset){S.typ=el;const v=parseFloat(el.value);if(v>0)setSize('Full mine',LAND_K,v/100);return}
    if('mws' in el.dataset){S.typ=el;const v=parseFloat(el.value);if(v>0)setSize('Type MW',DB+'C14',v);return}
    if(el.dataset.k&&el.tagName==='INPUT'&&el.type!=='checkbox'){if(el.type==='text'){setK(el.dataset.k,el.value);return}let v=parseFloat(el.value);if(!isFinite(v))return;if('share' in el.dataset)v=Math.min(Math.max(v,0),100);if(el.dataset.pct)v/=100;setK(el.dataset.k,v)}
    else if(el.dataset.lg&&el.type!=='checkbox'){const v=parseFloat(el.value);if(isFinite(v))setL(el.dataset.lg,v)}
    else if(el.dataset.wr){setShare(+el.dataset.wr,+el.value);sync(el.closest('.wbox'))}
    else if(el.dataset.wn){setShare(+el.dataset.wn,parseFloat(el.value));sync(el.closest('.wbox'))}
    else if(el.id==='asm-find'){const t=el.value.trim().toLowerCase();qa('#m-asm .f').forEach(f=>f.style.display=!t||f.textContent.toLowerCase().includes(t)?'':'none');
      qa('#m-asm .asm-g,#m-asm details.asm').forEach(gp=>{const hit=!t||qa('.f',gp).some(f=>f.style.display!=='none')||(gp.querySelector('table')&&gp.textContent.toLowerCase().includes(t));gp.style.display=hit?'':'none';if(gp.tagName==='DETAILS'&&t)gp.open=hit})}});
  story.addEventListener('focusin',e=>{if(e.target.dataset.wr)e.target.step=W_STEP}); // a share off the 5% steps moves back to them when its slider is used
  story.addEventListener('change',e=>{const el=e.target;if(el.dataset.wr)return;
    if('lusel' in el.dataset||'soldsel' in el.dataset){const lu='lusel' in el.dataset,k=lu?'lu':'sold',row=el.closest('.su');S.oth[k]=el.value==='x';if(!S.oth[k]){if(lu)setSize('Full mine',LAND_K,+el.value/100);else setSold(+el.value)}sync(row);
      if(S.oth[k]){const b=q(lu?'[data-lus]':'[data-soldn]',row);b.focus();b.select()}return}
    if(el.dataset.luc){setLandUse('',el.dataset.luc,el.checked);return}
    if(el.id==='w-wind'){beginEdit();S.windOn=el.checked;if(!S.windOn)S.imp[WIND()]=NaN;applyWeights();touch();return}if('soldn' in el.dataset){el.value=soldPct();return}if('lus' in el.dataset){S.typ=null;el.value=luShown();return}if('mws' in el.dataset){S.typ=null;el.value=+g(DB+'C18').toFixed(1);return}if(el.closest('#m-score,#m-study')&&!el.closest('.wbox'))return;
    if(el.dataset.k===FARM_K&&el.type==='number'){el.value=FM.raw(FARM_K);return}
    if(el.dataset.k===LAND_K&&el.type==='number'){el.value=+(100*FM.raw(LAND_K)).toFixed(2);return}
    if(el.dataset.k===DB+'C14'&&el.type==='number'){const v=FM.raw(DB+'C14');S.capWant=v;el.value=v;return}
    if(el.closest('.croprow')&&el.type==='checkbox')setCrop(el.dataset.k,el.checked?'Yes':'No');
    else if('share' in el.dataset)el.value=+(100*FM.raw(el.dataset.k)).toFixed(2);
    else if(el.dataset.k&&el.type==='checkbox')setK(el.dataset.k,el.checked?'Yes':'No');
    else if(el.dataset.k&&el.tagName==='SELECT'){const o=FM.raw(el.dataset.k);setK(el.dataset.k,typeof o==='number'&&/^-?\d+(\.\d+)?$/.test(el.value)?+el.value:el.value)}
    else if(el.dataset.lg&&el.type==='checkbox')setL(el.dataset.lg,el.checked);
    else if(el.dataset.wn){sync(el.closest('.wbox'));const v=S.imp[+el.dataset.wn];el.value=v===v?+v.toFixed(2):wEmpty()?+(100/wAct().length).toFixed(1):''}
    else if(el.id==='bar-mine'||el.id==='mine-title'){el.blur();if(S.page==='mine')location.hash=H(+el.value);else{S.base=null;selectMine(+el.value)}}});
  story.addEventListener('click',e=>{const b=e.target.closest('button,a,th');if(!b||b.closest('#m-score,#m-study')&&!b.closest('.wbox'))return;
    if(b.dataset.sv!=null){S.oth.sold=false;setSold(+b.dataset.sv);return}
    if(b.dataset.cur){S.cur=b.dataset.cur;S.sensVer=-1;touch();return}
    if(b.dataset.lu){setSize('Full mine',LAND_K,+b.dataset.lu/100);return}
    if(b.id==='w-rest'){shareRest();sync(b.closest('.wbox'));return}
    if(b.id==='fit-ncl'){setK(DB+'C13','Match NCL use');return}
    if(b.dataset.v!=null&&b.parentElement.dataset.k){const k=b.parentElement.dataset.k,o=FM.raw(k);setK(k,typeof o==='number'?+b.dataset.v:b.dataset.v);return}
    if(b.dataset.tab){const t=b.dataset.tab;S.toBar=true;if(location.hash===H(selected,t)){S.tab=t;route()}else location.hash=H(selected,t);return}
    if(b.dataset.jv){S.jobs=b.dataset.jv;renderMine();q(`[data-jv="${S.jobs}"]`).focus({preventScroll:true});return}
    if(b.dataset.reset){resetAll();return}
    if(b.dataset.lug){setLandUse(b.dataset.lug);return}
    if(b.dataset.lum){S.lum=S.lum===b.dataset.lum?'':b.dataset.lum;luSub(document);return}
    if(b.dataset.wsplit){splitRest();sync(b.closest('.wbox'));return}
    if(b.dataset.wscen){setScen(+b.dataset.wscen);sync(b.closest('.wbox,.adj'));return}
    if(b.dataset.wown){location.hash='#/method';setTimeout(()=>{q('#m-tabs [data-t=score]').click();const w=q('.wbox'),d=w.closest('details');if(d)d.open=true;scrollTo(0,w.getBoundingClientRect().top+scrollY-barSizes()-120)},60);return}
    if(b.dataset.t&&b.closest('#m-tabs')){qa('#m-tabs button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));['study','score','asm'].forEach(n=>q('#m-'+n).hidden=n!==b.dataset.t);return}
    if(b.dataset.s){if(S.cmpSort===b.dataset.s)S.cmpDir=-S.cmpDir;else{S.cmpSort=b.dataset.s;S.cmpDir=-1}renderCompare();return}});
  story.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.s)e.target.click()});
  story.addEventListener('focusout',e=>{if(e.target.matches('[data-lus],[data-mws]')){S.typ=null;touch()}});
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
/* which land uses count as suitable: read from the scores on the method page, so it follows any change there. A group whose classes differ is listed class by class. */
const LU_NAME={Agriculture:'agriculture areas',Settlements:'settlements',Forest:'forests','Plantation Area':'plantation',Scrubs:'scrubs','Waste Land':'waste land','Mining Area':'mining area','Water Body':'water body'};
function landNote(){const c=D.criteria.find(c=>c.key==='landuse');if(!c||!c.categories[0].group)return'';const G=new Map(),yes=[],no=[],sc=x=>{const v=catScores.landuse[x.code];return v>0&&v<4};
  c.categories.forEach(x=>{if(x.group)G.set(x.group,[...(G.get(x.group)||[]),x])});
  Object.keys(LU_NAME).filter(g=>G.has(g)).forEach(g=>{const a=G.get(g),n=a.filter(sc).length;if(n===a.length)yes.push(LU_NAME[g]||g.toLowerCase());else if(!n)no.push(LU_NAME[g]||g.toLowerCase());else a.forEach(x=>(sc(x)?yes:no).push(x.name.toLowerCase().replace(/\bob\b/,'OB')))});
  return`<span><b>Suitable<\/b> = ${E(yes.join(', ')||'none')}<\/span><span><b>Unsuitable<\/b> = ${E(no.join(', ')||'none')}<\/span>`}
function suitLine(){const l0=legend;legend=function(){l0();const on=['final','onlyS','onlyU'].includes($('layer-sel').value);qa('.lu-note').forEach(e=>{e.hidden=!on;if(on)e.innerHTML=landNote()});if(!on)return;const lg=$('legend');
    lg.innerHTML=`<span class="lg-row">${lg.innerHTML}<\/span><span class="lg-suit">${suitText()}<\/span>`}}
function platesLayer(mapEl){const src=$('plates');if(!src)return;
  const P=JSON.parse(src.textContent),lab=q('#layer-sel',mapEl).closest('label');let on=false;mapEl.classList.add('has-plates');
  P.forEach(p=>{p.img=new Image();p.img.onload=()=>draw();p.img.src=p.src});
  const seg=document.createElement('span');seg.className='seg';seg.setAttribute('role','group');seg.setAttribute('aria-label','What the map shows');
  seg.innerHTML='<button type="button" data-v="0" aria-pressed="true">Suitable / unsuitable<\/button><button type="button" data-v="1" aria-pressed="false">Land Use and Reclamation<\/button>';q('.mapopts',mapEl).prepend(seg);{const n=document.createElement('p');n.className='lu-note';q('#legend',mapEl).before(n)}
  seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||(b.dataset.v==='1')===on)return;const W=canvas.clientWidth,H=canvas.clientHeight;
    on=b.dataset.v==='1';qa('button',seg).forEach(x=>x.setAttribute('aria-pressed',x===b));lab.style.display=on?'none':'';legend();grow();draw();
    S.keepView=canvas.clientHeight!==H||canvas.clientWidth!==W}); // a pixel of rounding must not fit the map again
  const l0=legend,opts=q('.mapopts',mapEl);
  /* the land-use key is taller than the suitability one: the map card grows by the difference (--key in head.html), so the map keeps its size */
  function grow(){let d=0;if(on&&opts.offsetHeight){const h=opts.offsetHeight;on=false;legend();const h0=opts.offsetHeight;on=true;legend();d=h-h0}
    document.documentElement.style.setProperty('--key',d+'px')}
  let ow=0;new ResizeObserver(()=>{const w=opts.clientWidth;if(w&&w!==ow){ow=w;grow()}}).observe(opts);
  legend=function(){mapEl.classList.toggle('plates-on',on);if(!on)return l0();qa('.lu-note').forEach(e=>e.hidden=true);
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
function boot(){S.imp=wBlankAll();S.crit=critMeans();
  /* the Excel's areas were made with parcels under 5 ha left out, so the page starts the same way */
  $('use-area').checked=true;$('min-parcel').value=5;$('parcel-out').value='5.00';applyParcels(true);
  shell();applyWeights();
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

