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
 occupancy:['Occupancy',pct],retention:['Originals retained',pct],exits:['Original exits',num],
 newcomerShare:['New tenant share',pct],burdened:['Rent burdened',pct],waiting:['Unmet demand',num],
 units:['Housing units',num],protectedUnits:['Set-aside units',num],extended:['Buildings extended',num],
 approved:['Permits this year',num],pending:['In construction',num],far:['Built FAR',v=>v.toFixed(2)],area:['Floor area (m²)',num],
 original:['Original households',num],newcomers:['New households',num],vacant:['Vacant units',num]
};
const base=Extensions.simulate();
let scenario=base, results, target=3500, builder=false, timer=null;
const legend='<div class="cols"><span></span><span>No policy</span><span>Scenario</span></div>';
$('figures').innerHTML=legend+Object.entries(metrics).map(([k,[label]])=>
 (k==='units'?'<h3>Spatial results</h3>':'')+`<div class="cols"><span>${label}</span><span id="base-${k}"></span><b id="live-${k}"></b></div>`).join('');
$('metric').innerHTML='<option value="households">Household composition</option>'+Object.entries(metrics).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');
function bars(){
 const keys=$('metric').value==='households'?['original','newcomers','vacant']:[$('metric').value];
 const max=metrics[keys[0]][1]===pct?100:Math.max(1,...keys.flatMap(k=>[results.baseline[k],results.scenario[k]]));
 $('bars').innerHTML=keys.map(k=>`<h3>${metrics[k][0]}</h3>`+['baseline','scenario'].map(side=>{
   const value=results[side][k];
   return `<div class="row"><span>${side==='scenario'?'Scenario':'No policy'}</span><b>${metrics[k][1](value)}</b></div><div class="track ${k}"><i class="${side}" style="width:${100*value/max}%"></i></div>`;
 }).join('')).join('');
}
function rentPlot(){
 const scale=Math.max(target,base.at(20).effectiveRent,scenario.at(20).effectiveRent)*1.08;
 const y=v=>96-94*v/scale, x=m=>3+274*m/240;
 const line=run=>run.history.map((s,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(s.effectiveRent).toFixed(1)).join('');
 $('plot').innerHTML=`
 <path d="M3 4V96H277M140 4V96M277 4V96M3 50H277" stroke="#dedfd9" fill="none"/>
 <path d="${line(base)}" stroke="#969c9a" stroke-dasharray="4 3" stroke-width="2" fill="none"/>
 <path d="${line(scenario)}" fill="none" stroke="#292d2b" stroke-width="2"/>
 <path d="M3 ${y(target)}h274" stroke="#b14c3e" stroke-dasharray="5 4" stroke-width="1.4"/>
 <path id="cursor" d="M0 4V96" stroke="#656863" stroke-width="1"/>
 <circle id="marker" r="4" stroke="white"/>`;
}
function render(){
 const m=Number($('timeline').value),y=m/12;
 const display=run=>{
   const raw=run.at(y);
   return {...raw,...DisplayCounts.totals(raw)};
 };
 results={baseline:display(base),scenario:display(scenario)};
 const s=results.scenario, over=s.effectiveRent>target;
 $('year').textContent=m%12?y.toFixed(1):String(y).padStart(2,'0');
 $('timeline').ariaValueText='Year '+Math.floor(y)+', month '+m%12;
 $('timeline').style.setProperty('--progress',100*m/240+'%');
 $('rent').textContent=money(s.effectiveRent);
 $('warning').textContent=over?'Above target':'Within target';
 $('rent').parentElement.classList.toggle('over',over);
 const x=3+274*m/240;
 $('cursor').setAttribute('transform','translate('+x+' 0)');
 $('marker').setAttribute('cx',x);
 $('marker').setAttribute('cy',96-94*s.effectiveRent/(Math.max(target,base.at(20).effectiveRent,scenario.at(20).effectiveRent)*1.08));
 $('marker').setAttribute('fill',over?'#af3126':'#292d2b');
 for(const [k,[,fmt]] of Object.entries(metrics)){
   $('base-'+k).textContent=fmt(results.baseline[k]);
   $('live-'+k).textContent=fmt(s[k]);
 }
 $('live-effectiveRent').classList.toggle('over',over);
 if(!$('charts').hidden)bars();
 if(builder)workflow.update(s);
 else city.render(results,{baseline:base,scenario});
}
function recompute(p){
 scenario=Extensions.simulate(p);
 rentPlot();render();
}
$('target').oninput=()=>{
 const n=$('target').valueAsNumber;
 if(n>=1&&n<=99999){target=n;rentPlot();render();}
};
$('target').onchange=()=>$('target').value=target;
$('metric').onchange=bars;
for(const mode of ['metrics','graphs'])$(mode).onclick=()=>{
 $('metrics').ariaPressed=String(mode==='metrics');
 $('graphs').ariaPressed=String(mode==='graphs');
 $('figures').hidden=mode==='graphs';$('charts').hidden=mode==='metrics';bars();
};
$('collapse').onclick=()=>{
 $('report').hidden=!$('report').hidden;
 $('collapse').ariaExpanded=String(!$('report').hidden);
 $('panel').classList.toggle('collapsed',$('report').hidden);
};
function view(open){
 builder=open;
 $('workspace').classList.toggle('expanded',open);
 $('scene').hidden=$('summary').hidden=open;
 $('builder').hidden=!open;
 $('flip').ariaExpanded=String(open);
 $('flip').innerHTML=open?icon('cube')+'View neighborhood':icon('flow')+'Build workflow';
 if(open)workflow.layout();
 render();
}
$('flip').onclick=()=>view(!builder);
$('edit').onclick=()=>view(true);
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
}
function rewind(){play(false);$('timeline').value=0;render();}
$('rewind').onclick=rewind;
$('play').onclick=()=>play(timer===null);
$('timeline').oninput=()=>{play(false);render();};
$('reset').onclick=()=>{rewind();workflow.reset();};
workflow.init();
play(false);
view(false);
