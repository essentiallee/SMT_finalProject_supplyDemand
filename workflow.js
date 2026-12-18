'use strict';
const workflow=(()=>{
 const specs={
   construction:['Construction','policy','At each year-end, test neighborhood occupancy OR average rent. Eligible buildings get a repeatable draw. The annual limit counts buildings; no second permit while work is pending.','Permits ≤ floor(180 × annual cap) · completion = permit year + delay',['trigger','threshold','chance','cap','lag']],
   affordable:['Set-aside','policy','Reserve a share of newly completed units. Target income is relative to an illustrative local AMI of $82,400, rising 3.3% annually. This is a blended rent, not individual placement.','Reserved units = added units × set-aside · rent limit = AMI × income target × 30% ÷ 12',['affordable','ami']],
   interest:['Interest rate','input','Financing changes the apartment valuation, not the rent charged to households. The base loan is 30 years at 80% financing.','Monthly mortgage rate = annual interest ÷ 12',['interest']],
   subsidy:['Rent subsidy','policy','Increase household budgets without changing asking rent. This affects who can move in or stay.','Supported income = income × (1 + subsidy)',['subsidy']],
   height:['Height limit','geometry','Cap total floors for future extensions. Existing buildings never shrink. Each floor is 3 m tall.','Allowed floors = min(height limit, floor(FAR ÷ 0.70))',['height']],
   far:['Max FAR','geometry','Floor area ratio limits total floor space. Coverage stays fixed at 70% of parcel land.','Floor area = footprint × floors · FAR = floor area ÷ land area',['far']],
   lots:['Lot merging','geometry','Share a permit draw across adjacent lots in each row. Buildings keep their footprints and height limits. Groups that exceed the remaining annual cap wait.','1 shared draw per group · 10 lots per row',['lots']],
   density:['Density bonus','geometry','Add floors only when construction finishes. The unit gain is capped by the available floors. Fractional units are modeled equivalents.','Extra floors = ceil(floors × bonus) within limits · units added = units × min(bonus, extra floors ÷ floors)',['density']],
   supply:['Housing supply','result','Start with 1,000 units in 180 buildings. New units become available only after completion.','Supply = starting units + completed units',[]],
   rent:['Average rent','result','Market rent rises by 8.3% annually plus up to 10 percentage points of demand pressure. Reserved units pay the lower of market and the rent limit.','Average rent = (market units × market rent + reserved units × protected rent) ÷ units',[]],
   movement:['Households','result','60 applicants arrive annually. Higher budgets enter first, up to a 40% rent burden. Existing tenants face a rising exit probability above 30%.','Annual exit probability = clamp(0.8 × (rent burden − 30%), 0%, 85%)',[]],
   price:['Unit value','result','Estimated apartment value from income after 30% operating expenses. The illustrative equity return is 6%.','Value = 12 × average rent × occupancy × 70% ÷ (80% × mortgage constant + 20% × 6%)',[]]
 };
 const fields={
   trigger:['Occupancy',0,100,1,'%'],threshold:['Monthly rent',500,12000,50,'$'],chance:['Annual chance',0,100,1,'%'],
   cap:['Annual cap',0,100,1,'%'],lag:['Delay',0,5,1,' yr'],affordable:['Reserved',0,80,1,'%'],ami:['Target AMI',30,120,5,'%'],
   interest:['Annual interest',0,25,.5,'%'],subsidy:['Budget boost',0,50,1,'%'],height:['Height cap',3,30,1,' floors'],
   far:['Maximum FAR',1,15,.5,'×'],lots:['Group size',1,5,1,' lots'],density:['Unit increase',0,100,5,'%']
 };
 const primary=['construction','affordable','subsidy','interest'], geo=['density','height','far','lots'];
 const active=new Set();
 let settings, selected, nodes, edges;
 function fmt(k){return fields[k][4]==='$'?money(settings[k]):settings[k]+fields[k][4];}
 function parameters(){
   const p={enabled:active.has('construction')};
   for(const k of active)for(const field of specs[k][4])p[field]=settings[field];
   if(p.enabled)p.density=settings.density;
   return p;
 }
 function library(id,keys){
   const el=$(id);
   el.innerHTML=keys.map(k=>`<button data-add="${k}" class="${specs[k][1]}" aria-pressed="false">${specs[k][0]}</button>`).join('');
   el.onclick=e=>{
     const k=e.target.closest('button')?.dataset.add;
     if(!k)return;
     if(active.has(k)){
       active.delete(k);
       if(k==='construction'||k==='density')for(const dep of [...geo,'affordable','construction'])active.delete(dep);
       if(k==='density')settings.density=20;
       selected=null;
     }else{
       if(geo.includes(k)||k==='affordable')active.add('construction');
       active.add(k);if(active.has('construction'))active.add('density');selected=k;
     }
     build();
   };
 }
 function build(){
   const enabled=active.has('construction');
   for(const b of document.querySelectorAll('[data-add]'))b.ariaPressed=String(active.has(b.dataset.add));
   $('count').textContent=active.size+' added';
   const order=['height','far','lots','density','construction','affordable','interest','subsidy'];
   $('mini').innerHTML='<div class="miniNode input">Base conditions</div>'+
     order.filter(k=>active.has(k)).map(k=>`<div data-mini="${k}" class="miniNode ${specs[k][1]}">${specs[k][0]} <b>${fmt(k==='construction'?'chance':k)}</b></div>`).join('')+
     '<div class="miniNode result">Supply &amp; demand</div><div class="miniNode result">Rent &amp; turnover</div>';
   nodes={supply:[2,1],rent:[3,1],movement:[4,1],price:[4,2]};
   edges=[['supply','rent'],['rent','movement'],['rent','price']];
   function add(k,c,r,to){
     if(!active.has(k))return;
     nodes[k]=[c,r];edges.push([k,to]);
   }
   if(enabled){
     add('height',0,0,'density');add('far',0,1,'density');add('lots',0,2,'construction');
     add('density',1,0,'supply');add('construction',1,2,'supply');
     add('affordable',2,0,'rent');
     if(active.has('affordable'))edges.push(['supply','affordable']);
   }
   add('subsidy',3,0,'movement');add('interest',3,2,'price');
   const start=Math.min(...Object.values(nodes).map(a=>a[0]));
   const cols=5-start;
   $('network').style.setProperty('--cols',cols);
   $('network').innerHTML='<svg aria-hidden="true"></svg>'+Object.entries(nodes).map(([k,[x,y]])=>
     `<button id="node-${k}" data-node="${k}" class="node ${specs[k][1]}" style="grid-column:${1+x-start};grid-row:${1+y}"><span>${specs[k][0]}</span><b></b></button>`).join('');
   edit(selected);
   recompute(parameters());
 }
 function layout(){
   if($('builder').hidden)return;
   const rect=$('network').getBoundingClientRect();
   const box=k=>$('node-'+k).getBoundingClientRect();
   $('network').querySelector('svg').innerHTML='<defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#626965"/></marker></defs>'+edges.map(([a,b])=>{
     const from=box(a),to=box(b),vertical=nodes[a][0]===nodes[b][0];
     const x=from.left-rect.left+from.width*(vertical?.5:1),y=from.top-rect.top+(vertical?0:from.height/2);
     const u=to.left-rect.left+(vertical?to.width/2:0),v=to.top-rect.top+to.height*(vertical?1:.5);
     const path=vertical?`M${x} ${y}V${v}`:`M${x} ${y}C${(x+u)/2} ${y} ${(x+u)/2} ${v} ${u} ${v}`;
     const lit=a===selected||b===selected;
     return `<path d="${path}" fill="none" stroke="${lit?'#262c29':'#848c87'}" stroke-width="${lit?2.2:1.2}" marker-end="url(#arrow)" opacity="${!selected||lit?1:.35}"/>`;
   }).join('');
 }
 function edit(k){
   selected=k;
   const connected=edges.filter(e=>e.includes(k)).flat();
   for(const b of document.querySelectorAll('.node')){
     b.ariaPressed=String(b.dataset.node===k);
     b.classList.toggle('linked',connected.includes(b.dataset.node));
   }
   if(!k){
     $('editor').innerHTML='<h3>Explore the workflow</h3><p>Choose a library item to add or remove it. Select a node to see its equation and adjust its inputs. Geometry and set-asides include construction and density automatically.</p>';
   }else{
     const [label,type,desc,formula,keys]=specs[k];
     $('editor').innerHTML=`<div class="row"><h2 class="${type}">${label}</h2><button id="dismiss" class="plain" aria-label="Close component">${icon('close')}</button></div>
     <p>${desc}</p><div class="equation">${formula}</div>
     <div class="fields">${keys.map(f=>{
       const [title,min,max,step]=fields[f];
       return `<label><span class="row">${title}<output id="val-${f}">${fmt(f)}</output></span><input data-field="${f}" aria-label="${title}" type="range" min="${min}" max="${max}" step="${step}" value="${settings[f]}"></label>`;
     }).join('')}</div>`;
     $('dismiss').onclick=()=>{$('node-'+k).focus();edit(null);};
     const node=$('node-'+k), board=$('board');
     const rect=node.getBoundingClientRect(),frame=board.getBoundingClientRect();
     if(rect.left<frame.left||rect.right>frame.right)board.scrollLeft+=rect.left-frame.left-20;
     if(board.scrollLeft<40)board.scrollLeft=0;
     if(rect.bottom>frame.bottom||rect.top<frame.top)board.scrollTop+=rect.top-frame.top-10;
   }
   layout();
 }
 function update(s){
   const labels={rent:money(s.effectiveRent),supply:num(s.units)+' units',movement:num(s.occupied),price:money(s.apartmentPrice)};
   for(const k of Object.keys(nodes)){
     const value=labels[k]??(k==='construction'?fmt('chance')+' / yr':fmt(k));
     $('node-'+k).querySelector('b').textContent=value;
     const badge=document.querySelector('[data-mini="'+k+'"] b');
     if(badge)badge.textContent=value;
   }
 }
 function reset(){
   settings={...Extensions.defaults,affordable:20,interest:4,subsidy:10,height:18,far:12,lots:2};
   selected=null;active.clear();build();
 }
 function init(){
   library('policies',primary);library('geometry',geo);
   $('clear').onclick=reset;
   $('builder').onclick=e=>{
     if(!e.target.closest('#board'))return;
     const key=e.target.closest('.node')?.dataset.node;
     edit(key===selected?null:key);
   };
   $('editor').oninput=e=>{
     const f=e.target.dataset.field;
     if(!f)return;
     settings[f]=e.target.valueAsNumber;
     $('val-'+f).textContent=fmt(f);
     recompute(parameters());
   };
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected&&!$('builder').hidden)$('dismiss').click();});
   new ResizeObserver(layout).observe($('network'));
   reset();
 }
 return {layout,init,reset,update};
})();
