'use strict';
const $ = id=>document.getElementById(id);
const icons={
 restart:'M3 4v6h6 M3 10a9 9 0 1 1 1 7',plus:'M5 12h14M12 5v14', minus:'M5 12h14',
 left:'M3 5v6h6M3 11a9 9 0 1 1 1 6',right:'M21 5v6h-6M21 11a9 9 0 1 0-1 6',
 fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',close:'m5 5 14 14M19 5 5 19',
 split:'M2 4h8v16H2zM14 4h8v16h-8z', collapse:'M3 4h18v16H3zM14 4v16M7 9l3 3-3 3',
 cloud:'M4 12h1M11 12h1M18 12h1M7 6h1M15 6h1M7 18h1M15 18h1',
 bars:'M4 20V9h3v11zM11 20V4h3v16zM18 20v-7h3v7z',
 table:'M3 5h18v14H3zM3 12h18M10 5v14', flow:'M3 3h6v6H3zM15 15h6v6h-6zM6 9v9h9M15 6h6M18 3v6',
 cube:'m12 2 10 5v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10',
 play:'M6 4v16l13-8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z'
};
function icon(key){
 return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${['play','pause'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="${key==='cloud'?3:1.65}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
}
for(const b of document.querySelectorAll('[data-icon]')){
 b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));
 if(b.ariaLabel)b.title=b.ariaLabel;
}
const num=n=>Math.round(n).toLocaleString('en-US');
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
const pct=n=>n.toFixed(1)+'%';
const metrics={
 effectiveRent:['Average rent',money],rent:['Market rent',money],apartmentPrice:['Apartment value',money],
 localAmi:['Local AMI reference',money],medianIncome:['Median household income',n=>n===null?'—':money(n)],
 occupancy:['Occupancy',pct],retention:['Originals retained',pct],exits:['Original exits',num],
 newcomerShare:['New tenant share',pct],burdened:['Rent burdened',pct],waiting:['Unmet demand',num],
 deliveredUnits:['New units completed',num],units:['Housing units',num],protectedUnits:['Set-aside units',num],extended:['Buildings extended',num],
 completed:['Buildings completed this year',num],approved:['Permits this year',num],pending:['In construction',num],far:['Built FAR',v=>v.toFixed(2)],area:['Floor area (m²)',num],
 original:['Original households',num],newcomers:['New households',num],vacant:['Vacant units',num]
};
const initialConditions=Object.freeze({
 columns:SpatialModel.layout.columns,rows:SpatialModel.layout.rows,lotColumns:SpatialModel.layout.lotColumns,
 units:HousingModel.defaults.units,occupancy:HousingModel.defaults.occupancy*100,rent:HousingModel.defaults.rent
});
let starting={...initialConditions};
function startingConfig(){
 return {units:starting.units,occupancy:starting.occupancy/100,rent:starting.rent,
   layout:{columns:starting.columns,rows:starting.rows,lotColumns:starting.lotColumns}};
}
function startingLots(){
 return starting.columns*starting.rows*starting.lotColumns*SpatialModel.layout.lotRows;
}
let base=Extensions.simulate({},startingConfig());
let scenario=base, results, target=3500, scenarioPolicies={}, builder=false, timer=null;
function startingFields(){
 const fields=[
   ['columns','Block columns',1,5,1,starting.columns],['rows','Block rows',1,5,1,starting.rows],
   ['lotColumns','Lots per block row',2,12,1,starting.lotColumns],
   ['units','Housing units',1,5000,1,starting.units],
   ['households','Original households',0,starting.units,1,Math.round(starting.units*starting.occupancy/100)],
   ['occupancy','Occupancy (%)',0,100,.01,Number(starting.occupancy.toFixed(2))],
   ['rent','Starting market rent ($/mo)',1,20000,1,starting.rent]
 ];
 return `<p class="starting-hint">These inputs set Year 0 for both scenarios.</p>
 <div class="starting-fields">${fields.map(([key,label,min,max,step,value])=>`<label><span>${label}</span><input type="number" min="${min}" max="${max}" step="${step}" value="${value}" data-starting="${key}"></label>`).join('')}
 <div class="starting-lots"><span>Original lots</span><output data-original-lots>${num(startingLots())}</output></div></div>
 <button type="button" data-reset-starting>Reset starting conditions</button>`;
}
function startingValue(key){
 if(key==='households')return Math.round(starting.units*starting.occupancy/100);
 if(key==='occupancy')return Number(starting.occupancy.toFixed(2));
 return starting[key];
}
function syncStartingFields(source){
 for(const field of document.querySelectorAll('[data-starting]')){
   if(field.dataset.starting==='households')field.max=starting.units;
   if(field!==source)field.value=startingValue(field.dataset.starting);
 }
 for(const output of document.querySelectorAll('[data-original-lots]'))output.textContent=num(startingLots());
}
function refreshStarting(source){
 syncStartingFields(source);
 base=Extensions.simulate({},startingConfig());
 recompute(scenarioPolicies);
}
$('scenario-starting-fields').innerHTML=startingFields();
document.addEventListener('input',e=>{
 const field=e.target,key=field.dataset?.starting;
 if(!key||!field.validity.valid||!Number.isFinite(field.valueAsNumber))return;
 if(key==='households')starting.occupancy=field.valueAsNumber/starting.units*100;
 else starting[key]=field.valueAsNumber;
 refreshStarting(field);
});
document.addEventListener('focusout',e=>{
 const key=e.target.dataset?.starting;
 if(key)e.target.value=startingValue(key);
});
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-reset-starting]'))return;
 starting={...initialConditions};
 refreshStarting();
});
const primaryResultGroups=[
 ['Rents & value',['effectiveRent','rent','apartmentPrice']],
 ['Households & affordability',['occupancy','original','retention','newcomers','newcomerShare','exits','medianIncome','localAmi','burdened','waiting']],
 ['Housing stock',['units','vacant','protectedUnits','far','area']],
 ['Construction',['approved','pending','completed','extended','deliveredUnits']]
];
const metricAccent=Object.fromEntries(primaryResultGroups.flatMap(([group,keys])=>
 keys.map(k=>[k,group==='Rents & value'?'money':group==='Construction'||k==='far'||k==='area'?'construction':'effect'])));
const notableThreshold={far:.1,area:100,original:10,newcomers:10,exits:10,waiting:10,vacant:10,units:5};
const resultLabels={
 effectiveRent:'Average monthly rent',apartmentPrice:'Value per home',original:'Original households remaining',
 approved:'Buildings permitted this year',pending:'Buildings under construction',
 completed:'Buildings completed this year',deliveredUnits:'New homes completed to date'
};
const resultRow=k=>`<tr><th scope="row">${resultLabels[k]??metrics[k][0]}</th><td id="base-${k}"></td><td id="live-${k}" data-category="${metricAccent[k]}"></td></tr>`;
$('figures').innerHTML=`<table aria-label="Results for the selected year"><thead><tr><th scope="col">Measure</th><th scope="col">No policy</th><th scope="col">Scenario</th></tr></thead>
 ${primaryResultGroups.map(([title,keys])=>`<tbody><tr class="result-group group-${metricAccent[keys[0]]}"><th scope="rowgroup" colspan="3">${title}</th></tr>${keys.map(resultRow).join('')}</tbody>`).join('')}</table>`;
$('metric').innerHTML='<option value="households">Household composition</option>'+Object.entries(metrics).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');
function bars(){
 const keys=$('metric').value==='households'?['original','newcomers','vacant']:[$('metric').value];
 const max=metrics[keys[0]][1]===pct?100:Math.max(1,...keys.flatMap(k=>[results.baseline[k],results.scenario[k]]));
 $('bars').innerHTML=keys.map(k=>`<h3>${metrics[k][0]}</h3>`+['baseline','scenario'].map(side=>{
   const value=results[side][k];
   return `<div class="row"><span>${side==='scenario'?'Scenario':'No policy'}</span><b>${metrics[k][1](value)}</b></div><div class="track ${k}"><i class="${side}" style="width:${100*value/max}%"></i></div>`;
 }).join('')).join('');
}
function rentScale(){
 return Math.max($('rent-lock').checked?target:0,...[base,scenario].flatMap(run=>run.history.map(s=>s.effectiveRent)))*1.08;
}
function rentPlot(){
 const scale=rentScale();
 const y=v=>96-94*v/scale, x=m=>3+274*m/240;
 const line=run=>run.history.map((s,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(s.effectiveRent).toFixed(1)).join('');
 $('plot').innerHTML=`
 <path d="M3 4V96H277M140 4V96M277 4V96M3 50H277" stroke="#dedfd9" fill="none"/>
 <path d="${line(base)}" stroke="#969c9a" stroke-dasharray="4 3" stroke-width="2" fill="none"/>
 <path d="${line(scenario)}" fill="none" stroke="#a16d49" stroke-width="2"/>
 ${$('rent-lock').checked?`<path d="M3 ${y(target)}h274" stroke="#8b4a22" stroke-dasharray="5 4" stroke-width="1.4"/><text x="8" y="${Math.max(9,y(target)-4)}" font-size="8" fill="#7a431d">Fixed market rent</text>`:''}
 <path id="cursor" d="M0 4V96" stroke="#656863" stroke-width="1"/>
 <circle id="marker" r="4" stroke="white"/>`;
}
const phoneLayout=matchMedia('(max-width:760px)');
let mobileView='neighborhood';
function render(){
 const m=Number($('timeline').value),y=m/12;
 const display=run=>{
   const raw=run.at(y);
   return {...raw,...DisplayCounts.totals(raw)};
 };
 results={baseline:display(base),scenario:display(scenario)};
 const s=results.scenario;
 $('mobile-rent').textContent=money(s.effectiveRent);
 $('mobile-occupancy').textContent=pct(s.occupancy);
 $('mobile-added').textContent=num(s.deliveredUnits);
 $('results-year').textContent=m%12?`Year ${Math.floor(y)} · Month ${m%12}`:`Year ${y}`;

 $('year').textContent=m%12?y.toFixed(1):String(y).padStart(2,'0');
 $('timeline').ariaValueText='Year '+Math.floor(y)+', month '+m%12;
 $('timeline').style.setProperty('--progress',100*m/240+'%');
 const x=3+274*m/240;
 $('cursor').setAttribute('transform','translate('+x+' 0)');
 $('marker').setAttribute('cx',x);
 $('marker').setAttribute('cy',96-94*s.effectiveRent/rentScale());
 $('marker').setAttribute('fill','#a16d49');
 for(const [k,[,fmt]] of Object.entries(metrics)){
   $('base-'+k).textContent=fmt(results.baseline[k]);
   const cell=$('live-'+k);
   cell.textContent=fmt(s[k]);
   const delta=s[k]===null||results.baseline[k]===null?0:Math.abs(s[k]-results.baseline[k]);
   const minimum=notableThreshold[k]??(fmt===pct?2:fmt===money?Math.max(50,Math.abs(results.baseline[k])*.05):1);
   cell.dataset.change=delta>=minimum?metricAccent[k]:'';
   if(cell.dataset.change)cell.title='Notable difference from no policy at this year';
   else cell.removeAttribute('title');
 }
 if($('charts').open)bars();
 if(builder)workflow.update(s);
 else city.render(results,{baseline:base,scenario});
}
const constructionResults=['approved','pending','completed','extended','deliveredUnits','units','far','area'];
const financeResults=['apartmentPrice'];
const directResults={
 construction:constructionResults, density:constructionResults, height:constructionResults, far:constructionResults,
 lots:constructionResults, trigger:constructionResults, threshold:constructionResults, chance:constructionResults,
 cap:constructionResults, lag:constructionResults,
 land:constructionResults,labor:constructionResults,materials:constructionResults,
 affordable:['protectedUnits','effectiveRent'],ami:['effectiveRent'],localAmi:['localAmi','effectiveRent'],
 interest:financeResults,ltv:financeResults,mortgage:financeResults,tax:financeResults,
 subsidy:['original','newcomers','retention','exits','occupancy','burdened','waiting']
};
const impactAnimations=new Map();
let impactTimer, constructionImpact;
function affectedResults(edits,beforePolicies,afterPolicies){
 const keys=new Set(edits.flatMap(edit=>directResults[edit]??[]));
 const usesFeasibility=[beforePolicies,afterPolicies].some(p=>p.enabled&&(p.land+p.labor+p.materials)>0);
 if(usesFeasibility&&edits.some(key=>['affordable','ami','localAmi','interest','ltv','mortgage','tax'].includes(key))){
   constructionResults.forEach(key=>keys.add(key));
 }
 return [...keys];
}
function changedResults(keys,before,after){
 return keys.filter(k=>metrics[k][1](before[k])!==metrics[k][1](after[k]));
}
function flashResults(keys,before,context=''){
 for(const [cell,animation] of impactAnimations){
   animation?.cancel();
   cell.classList.remove('impact-static');
 }
 impactAnimations.clear();
 clearTimeout(impactTimer);
 const note=$('impact-note'),mobileNote=$('mobile-impact');
 document.querySelectorAll('[data-live-metric]').forEach(card=>{
   card.classList.toggle('live-affected',keys.includes(card.dataset.liveMetric));
 });
 if(!keys.length){note.hidden=true;mobileNote.hidden=true;return;}
 const changed=changedResults(keys,before,results.scenario);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(const key of keys){
   const cell=$('live-'+key);
   const strength=changed.includes(key)?'46%':'23%';
   if(reduced||!cell.animate){
     cell.classList.add('impact-static');
     impactAnimations.set(cell,null);
     continue;
   }
   const accent=getComputedStyle(cell).getPropertyValue('--accent').trim();
   const resting=getComputedStyle(cell).backgroundColor;
   impactAnimations.set(cell,cell.animate([
     {backgroundColor:`color-mix(in srgb,${accent} ${strength},${resting})`},
     {backgroundColor:resting}
   ],{duration:900,easing:'cubic-bezier(.2,.7,.25,1)'}));
 }
 const names=(changed.length?changed:keys).map(k=>resultLabels[k]??metrics[k][0]);
 const shown=names.slice(0,3).join(' · ')+(names.length>3?` · +${names.length-3} more`:'');
 note.textContent=context||(changed.length?`Updated: ${shown}`:`Linked results: ${shown}. No change at this time.`);
 note.hidden=false;
 mobileNote.textContent=context||(changed.length?`Updated: ${shown}`:`Linked results: ${shown}`);
 mobileNote.hidden=false;
 impactTimer=setTimeout(()=>{
   note.hidden=true;
   mobileNote.hidden=true;
   document.querySelectorAll('.live-affected').forEach(card=>card.classList.remove('live-affected'));
   for(const cell of impactAnimations.keys())cell.classList.remove('impact-static');
   impactAnimations.clear();
 },2400);
}
function findConstructionImpact(previous,next,month){
 const compare=m=>{
   const before=previous.at(m/12),after=next.at(m/12);
   return changedResults(constructionResults,before,after).length?{month:m,before,after}:null;
 };
 const here=compare(month);
 if(here)return here;
 for(let m=Math.ceil((month+1)/12)*12;m<=240;m+=12){
   const later=compare(m);
   if(later)return later;
 }
 for(let m=12;m<month;m+=12){
   const earlier=compare(m);
   if(earlier)return earlier;
 }
 return null;
}
function constructionImpactText(){
 if(!constructionImpact)return '';
 const {change}=constructionImpact;
 const month=Number($('timeline').value);
 if(!change)return 'No construction totals changed over 20 years with these settings.';
 const fields=changedResults(constructionResults,change.before,change.after);
 const key=fields[0];
 const [label,format]=metrics[key];
 const year=Math.floor(change.month/12);
 const time=change.month%12?`Year ${year}, month ${change.month%12}`:`Year ${year}`;
 const prefix=change.month===month?'':change.month>month?'Next change · ':'Earlier change · ';
 return `${prefix}${time}: ${label} ${format(change.before[key])} → ${format(change.after[key])}.`;
}
function showConstructionFeedback(snapshot){
 const status=$('construction-at-time');
 if(!status||!snapshot)return;
 const year=Math.floor(snapshot.year);
 status.textContent=year===0?'The first permit draw is at the end of Year 1.':
   `Year ${year}: ${num(snapshot.approved)} permitted · ${num(snapshot.pending)} in progress · ${num(snapshot.completed)} completed.`;
 const output=$('construction-impact'),jump=$('construction-jump');
 const message=constructionImpactText();
 if(output.textContent!==message)output.textContent=message;
 output.hidden=!message;
 const change=constructionImpact?.change;
 jump.hidden=!change||change.month===Number($('timeline').value);
 jump.onclick=()=>{
   $('timeline').value=change.month;
   play(false);
   flashResults(constructionResults,change.before);
 };
}
function recompute(p,edits=[]){
 const previousRun=scenario;
 const before=results?.scenario;
 const beforePolicies=scenarioPolicies;
 scenarioPolicies=p;
 scenario=Extensions.simulate({...p,fixedRent:$('rent-lock').checked?target:undefined},startingConfig());
 const keys=affectedResults(edits,beforePolicies,p);
 const constructionEdit=keys.some(key=>constructionResults.includes(key));
 if(constructionEdit){
   const month=Number($('timeline').value);
   constructionImpact={change:findConstructionImpact(previousRun,scenario,month)};
 }else constructionImpact=null;
 rentPlot();render();
 if(before&&edits.length)flashResults(keys,before,constructionEdit?constructionImpactText():'');
}
$('rent-lock').onchange=()=>recompute(scenarioPolicies);
$('target').onchange=()=>{
 const n=$('target').valueAsNumber;
 if($('target').validity.valid&&Number.isFinite(n)){
   target=n;
   $('rent-lock').checked=true;
   recompute(scenarioPolicies);
 }else $('target').value=target;
};
$('metric').onchange=bars;
$('charts').ontoggle=()=>{if($('charts').open)bars();};
const folds=[
 ['summary','scenario-body','collapse-scenario','Scenario'],
 ['panel','report','collapse','Results']
];
const foldAnimations=new WeakMap();
function isFolded([,,button]){return $(button).ariaExpanded==='false';}
function applyFold([panelId,bodyId,buttonId,label],folded){
 const panel=$(panelId),body=$(bodyId),button=$(buttonId);
 if(isFolded([panelId,bodyId,buttonId])===folded)return;
 const before=panel.getBoundingClientRect();
 for(const animation of foldAnimations.get(panel)??[])animation.cancel();
 button.ariaExpanded=String(!folded);
 button.ariaLabel=`${folded?'Unfold':'Fold'} ${label}`;
 button.title=button.ariaLabel;
 const commit=()=>{
   body.hidden=folded;
   body.inert=folded;
   panel.classList.toggle('collapsed',folded);
 };
 if(builder||!panel.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){
   commit();
   return;
 }
 const movement=panelId==='summary'?-8:8;
 const animations=[];
 foldAnimations.set(panel,animations);
 const resize=()=>{
   commit();
   const after=panel.getBoundingClientRect();
   const motion=panel.animate([
     {width:before.width+'px',height:before.height+'px'},
     {width:after.width+'px',height:after.height+'px'}
   ],{duration:240,easing:'cubic-bezier(.24,.68,.32,1)'});
   animations.push(motion);
 };
 if(folded&&!body.hidden){
   body.inert=true;
   if(body.contains(document.activeElement))button.focus();
   const exit=body.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${movement}px)`}],
     {duration:115,easing:'ease-out',fill:'forwards'});
   animations.push(exit);
   exit.finished.then(()=>{resize();exit.cancel();},()=>{});
 }else{
   resize();
   animations.push(body.animate([
     {opacity:0,transform:`translateX(${movement}px)`},
     {opacity:1,transform:'translateX(0)'}
   ],{duration:225,delay:30,easing:'ease-out',fill:'backwards'}));
 }
}
function bothFolded(){return folds.every(isFolded);}
function syncFoldControl(){
 $('focus-scene').textContent=bothFolded()?'Unfold panels':'Fold panels';
}
for(const fold of folds){
 const [,,button]=fold;
 $(button).onclick=()=>{applyFold(fold,!isFolded(fold));syncFoldControl();};
}
function syncScenePanels(){
 document.body.classList.toggle('neighborhood-view',!builder);
 document.querySelector('.panel-switch').hidden=builder;
 $('summary').hidden=builder;
 syncFoldControl();
}
$('focus-scene').onclick=()=>{
 const fold=!bothFolded();
 folds.forEach(panel=>applyFold(panel,fold));
 syncFoldControl();
};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!builder&&bothFolded()){
   folds.forEach(panel=>applyFold(panel,false));
   syncFoldControl();
   $('focus-scene').focus();
 }
});
function view(target,record=true){
 const isPhone=phoneLayout.matches;
 if(!isPhone&&target==='results')target='neighborhood';
 const last=mobileView;
 mobileView=target;
 builder=target==='workflow';
 document.body.dataset.view=target;
 $('workspace').hidden=isPhone&&target==='results';
 $('panel').hidden=isPhone&&target!=='results';
 $('workspace').classList.toggle('expanded',builder);
 $('scene').hidden=target!=='neighborhood';
 syncScenePanels();
 $('builder').hidden=!builder;
 $('flip').ariaPressed=String(builder);
 $('neighborhood').ariaPressed=String(target==='neighborhood');
 $('mobile-results').ariaPressed=String(target==='results');
 if(isPhone&&target==='results'&&isFolded(folds[1]))applyFold(folds[1],false);
 if(last!==target)workflow.closeInspector();
 if(builder)workflow.layout();
 if(isPhone&&record&&location.hash!=='#'+target)history.pushState(null,'','#'+target);
 if(isPhone&&last!==target)window.scrollTo(0,0);
 render();
}
function viewFromLocation(){
 const name=location.hash.slice(1);
 return ['neighborhood','workflow','results'].includes(name)?name:'neighborhood';
}
$('flip').onclick=()=>view('workflow');
$('neighborhood').onclick=()=>view('neighborhood');
$('mobile-results').onclick=()=>view('results');
$('edit').onclick=()=>view('workflow');
window.addEventListener('popstate',()=>view(viewFromLocation(),false));
phoneLayout.addEventListener('change',()=>view(mobileView,false));
function play(on){
 clearInterval(timer);timer=null;
 if(on){
   if(+$('timeline').value===240){$('timeline').value=0;render();}
   timer=setInterval(()=>{
     $('timeline').stepUp();
     if(+$('timeline').value===240)play(false);
     render();
   },250);
 }
 $('play').innerHTML=icon(on?'pause':'play');
 $('play').ariaLabel=on?'Pause simulation':'Play simulation';
 render();
}
function rewind(){play(false);$('timeline').value=0;render();}
$('rewind').onclick=rewind;
$('play').onclick=()=>play(timer===null);
$('timeline').oninput=()=>{play(false);render();};
$('reset').onclick=()=>{rewind();workflow.reset();};
workflow.init();
play(false);
view(phoneLayout.matches?viewFromLocation():'neighborhood',false);
