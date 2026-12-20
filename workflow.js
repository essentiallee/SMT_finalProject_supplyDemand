'use strict';
const workflow=(()=>{
 const specs={
   base:['Base conditions','input','Starting assumptions shared by the scenario and the no-policy comparison.','Starting occupied homes = housing stock × starting occupancy',[]],
   occupancy:['Occupancy rate','result','Compares occupied homes with the full housing stock.','Occupancy = occupied homes ÷ total homes',[]],
   income:['Income mix','policy','Sets the share of new homes assigned to the modeled income target.','Reserved homes = completed additions × set-aside share',[]],
   ami:['AMI target','policy','Applies the selected income percentage to the annual local AMI reference.','Monthly rent ceiling = local AMI × income target × 30% ÷ 12',[]],
   mix:['Apartment income mix','policy','Combines affordable and market-rate homes in the modeled housing stock.','Protected share = reserved homes ÷ total homes',[]],
   triggers:['Annual construction triggers','result','The occupancy or rent threshold can qualify projects for a permit draw.','Market check = occupancy ≥ occupancy threshold OR average rent ≥ rent threshold',[]],
   construction:['New Construction','decision','At each year-end, test neighborhood occupancy OR average rent. Eligible buildings get a repeatable draw. When development costs are entered, projected value must first cover those costs. The annual limit counts buildings; no second permit while work is pending.','Permits ≤ floor(starting buildings × annual cap) · completion = permit year + delay',['trigger','threshold','chance','cap','lag']],
   localAmi:['Local AMI reference','result','The reference updates each year using the median income of households in the neighborhood at the end of the previous year unless you fix the reference. Arrivals, departures, and income growth can all change that median.','Local AMI = $82,400 × prior year-end median ÷ starting median',[]],
   affordable:['Set-aside','policy','Reserve a share of newly completed units. The rent ceiling uses the modeled local AMI, updated annually from the household mix. Household affordability uses the resulting blended rent.','Reserved units = added units × set-aside · rent limit = AMI × income target × 30% ÷ 12',['affordable','ami']],
   interest:['Interest rate','policy','Interest changes estimated apartment value and project feasibility when development costs are entered.','Monthly mortgage rate = annual interest ÷ 12',['interest']],
   subsidy:['Rent subsidy','policy','Increase household budgets without changing asking rent. This affects who can move in or stay.','Supported income = income × (1 + subsidy)',['subsidy']],
   height:['Height limit','geometry','Cap total floors for future extensions. Existing buildings never shrink. Each floor is 3 m tall.','Allowed floors = min(height limit, floor(FAR ÷ 0.70))',['height']],
   far:['Max FAR','geometry','Floor area ratio limits total floor space. Coverage stays fixed at 70% of parcel land.','Floor area = footprint × floors · FAR = floor area ÷ land area',['far']],
   lots:['Grouped permits','geometry','Share a permit draw across adjacent lots in each row. Buildings keep their footprints and height limits. Groups that exceed the remaining annual cap wait.','1 shared draw per group · 10 lots per row',['lots']],
   density:['Density bonus','geometry','Add floors only when construction finishes. The unit gain is capped by the available floors. Fractional units are modeled equivalents.','Extra floors = ceil(floors × bonus) within limits · units added = units × min(bonus, extra floors ÷ floors)',['density']],
   supply:['Housing supply','result','Starting units come from Base conditions. New units become available only after construction is completed.','Supply = starting units + completed units',[]],
   rent:['Average rent','result','Market rent rises by 8.3% annually plus up to 10 percentage points of demand pressure. The average weights protected rents by the share of reserved units.','Average rent = (market units × market rent + reserved units × protected rent) ÷ units',[]],
   movement:['Households','result','60 applicants arrive annually. Higher budgets enter first, up to a 40% rent burden. Existing tenants face a rising exit probability above 30%.','Annual exit probability = clamp(0.8 × (rent burden − 30%), 0%, 85%)',[]],
   land:['Land price','input','Land cost allocated to each additional home. Enter a cost to enable the project feasibility check.','Land cost = cost per added home × new homes',['land']],
   labor:['Labor','input','Construction labor cost per square metre of added floor area.','Labor cost = rate × added floor area',['labor']],
   materials:['Materials','input','Materials cost per square metre of added floor area.','Materials cost = rate × added floor area',['materials']],
   ltv:['Loan-to-value','input','Share of apartment value financed with a mortgage.','Required yield = debt share × mortgage constant + equity share × equity yield',['ltv']],
   mortgage:['Mortgage term','input','Length of the amortizing loan used to estimate apartment value.','Number of payments = mortgage term × 12',['mortgage']],
   tax:['Recurring tax','input','Annual tax per home is deducted from operating income.','Net operating income = rental income after operating expenses − annual tax',['tax']],
   price:['Unit value','result','Estimated apartment value from income after 30% operating expenses. The illustrative equity return is 6%.','Value = net operating income ÷ required yield, floored at zero',[]]
 };
 const fields={
   land:['Cost per added home',0,500000,500,'$'],
   labor:['Labor cost per added m²',0,5000,10,'$'],
   materials:['Materials cost per added m²',0,5000,10,'$'],
   ltv:['Loan-to-value',0,100,0.5,'%'],
   mortgage:['Mortgage term',5,40,1,' years'],
   tax:['Annual tax per home',0,30000,50,'$'],
   trigger:['Occupancy trigger',0,100,0.1,'%'],threshold:['Average monthly rent trigger',500,12000,1,'$'],chance:['Draw chance per eligible group',0,100,0.1,'%'],
   cap:['Annual cap on buildings permitted',0,100,0.5,'%'],lag:['Delay',0,5,1,' yr'],affordable:['Reserved',0,80,1,'%'],ami:['Target AMI',30,120,1,'%'],localAmiAmount:['Fixed local AMI',1000,1000000,1,'$'],
   interest:['Annual interest rate',0,25,.05,'%'],subsidy:['Budget boost',0,50,1,'%'],height:['Height cap',3,30,1,' floors'],
   far:['Maximum FAR',1,15,.1,'×'],lots:['Group size',1,5,1,' lots'],density:['Unit increase',0,100,5,'%']
 };
 const neighborhoodReferences=[
   {name:'Ridgewood',zcta:'11385',income:88838,margin:4663},
   {name:'Inwood',zcta:'10034',income:67754,margin:8899},
   {name:'Gowanus',zcta:'11217',income:162863,margin:12941}
 ];
 const referenceSource='https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-b19013.dat';
 let reference=null;
 const diagram={
   base:[155,36,'Base conditions','base','Supply & demand'],
   affordable:[155,157,'Affordable set-aside','policy'],
   income:[55,291,'Income mix','policy','Reserved share and AMI target','affordable'],
   ami:[257,291,'AMI target','policy','Local reference','affordable'],
   mix:[55,477,'Apartment income mix','policy','Affordable and market units','affordable'],
   movement:[245,450,'Tenant movement','result'],
   localAmi:[55,557,'Local AMI reference','result'],
   density:[358,74,'Density amount','geometry'],
   lots:[580,18,'Grouped permits','geometry'],
   far:[580,84,'Maximum FAR','geometry'],
   height:[580,150,'Height limit','geometry'],
   supply:[819,78,'Housing supply','result'],
   occupancy:[819,157,'Occupancy rate','result'],
   construction:[543,264,'New Construction','decision'],
   land:[842,260,'Land price','input',''],
   labor:[842,326,'Labor','input',''],
   materials:[842,392,'Materials','input',''],
   ltv:[430,419,'Loan-to-value','input',''],
   mortgage:[430,485,'Mortgage term','input',''],
   tax:[430,551,'Recurring tax','input',''],
   interest:[622,435,'Interest rate','policy'],
   triggers:[820,480,'Annual construction triggers','result','','construction'],
   rent:[622,560,'Average monthly rent','result'],
   price:[820,578,'Estimated apartment value','result'],
   subsidy:[55,365,'Housing subsidy','policy']
 };
 const mobileGroups=[
   ['Starting conditions',['base']],
   ['Development rules',['density','height','far','lots','construction','triggers','affordable','income','ami','mix']],
   ['Financing and costs',['interest','ltv','mortgage','tax','land','labor','materials']],
   ['Neighborhood outcomes',['supply','occupancy','rent','movement','localAmi','price','subsidy']]
 ];
 let inspectorTrigger=null;
 function mobileWorkflow(){return matchMedia('(max-width:760px)').matches;}
 const edges=[
   ['base supply','M237 36V9H901V78','teal'],
   ['supply rent','M983 108H1032V629H704V614','teal'],
   ['base affordable','M237 90V157','orange'],['density affordable','M358 101H326V184H319','purple'],
   ['lots density','M580 45H554V101H522','purple'],['far density','M580 111H554V101','purple',false],['height density','M580 177H554V101','purple',false],
   ['construction affordable','M625 228V216H338V195H319','purple'],['construction supply','M707 291H783V105H819','purple'],
   ['affordable income','M197 211V247H137V291','orange'],['affordable ami','M266 211V247H339V291','orange'],
   ['income mix','M137 345H35V504H55','orange'],['ami construction','M339 345V375H520V291H543','orange',true,true],
   ['land construction','M842 287H766V291H707','gray'],['labor construction','M842 353H766V291','gray',false],['materials construction','M842 419H766V353','gray',false],
   ['ltv interest','M594 446H607V462H622','gray'],['mortgage interest','M594 512H607V462','gray',false],['tax interest','M594 578H607V512','gray',false],
   ['mix rent','M137 531V638H690V614','orange'],['interest price','M704 489V540H902V578','orange'],
   ['rent price','M786 587H820','orange'],['rent movement','M622 603H327V504','teal'],
   ['movement localAmi','M245 487H231V584H219','teal'],
   ['localAmi ami','M55 584H16V273H339V291','teal',true,true],
   ['supply occupancy','M901 144V157','teal'],['occupancy triggers','M983 184H1000V468H944V480','teal'],
   ['rent triggers','M786 571H805V507H820','teal'],
   ['triggers construction','M984 507H1022V217H681V263','teal'],
   ['subsidy movement','M219 392H233V477H245','orange']
 ];
 const coreRules=['construction','affordable'];
 const policy=['construction','affordable','subsidy','interest'];
 const geometry=['density','height','far','lots'];
 const inputs=['land','labor','materials','ltv','mortgage','tax'];
 const permanent=['base','occupancy','supply','rent','movement','price','localAmi','ami',...inputs];
 const active=new Set();
 let settings,selected,dragged,lastSnapshot;
 specs.supply[0]='Completed housing supply';
 specs.movement[0]='Occupied households';
 const label=k=>specs[k][0];

 function format(f){
   const unit=fields[f][4];
   return unit==='$'?money(settings[f]):settings[f]+unit;
 }
 function dissolve(el,entering){
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||!el.animate)return;
   return el.animate(entering?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],
     {duration:240,easing:'ease-in-out'});
 }
 function attach(k,focus=true){
   const previous=new Set(active);
   if(geometry.includes(k)||k==='affordable')active.add('construction');
   active.add(k);
   if(active.has('construction'))active.add('density');
   selected=k;
   const added=new Set([...active].filter(key=>!previous.has(key)));
   build([...added]);
   for(const el of $('network').querySelectorAll('[data-dissolve]')){
     if(el.dataset.dissolve.split(' ').some(key=>added.has(key)))dissolve(el,true);
   }
   if(focus)$('node-'+k).focus();
 }
 function dependents(k){
   return k==='construction'||k==='density'?[...geometry,'affordable','construction'].filter(key=>key!==k&&active.has(key)):[];
 }
 function remove(k){
   const removed=new Set([k,...dependents(k)]);
   const board=$('network');
   const fading=[...board.querySelectorAll('[data-dissolve]')]
     .filter(el=>el.dataset.dissolve.split(' ').some(key=>removed.has(key)))
     .map(el=>({copy:el.cloneNode(true),isPath:el.namespaceURI==='http://www.w3.org/2000/svg'}));
   for(const key of removed)active.delete(key);
   selected=null;
   build([...removed]);
   for(const {copy,isPath} of fading){
     copy.removeAttribute('id');
     copy.setAttribute('aria-hidden','true');
     copy.setAttribute('inert','');
     copy.classList.add('dissolving-out');
     (isPath?board.querySelector('svg'):board).append(copy);
     const animation=dissolve(copy,false);
     if(animation)animation.finished.then(()=>copy.remove(),()=>copy.remove());
     else copy.remove();
   }
   const focusTarget=coreRules.includes(k)?$('node-'+k):document.querySelector(`[data-add="${k}"]`);
   focusTarget?.focus();
 }
 function effectiveSettings(){
   const params={enabled:active.has('construction')};
   for(const k of [...active,...inputs])for(const f of specs[k][4])params[f]=settings[f];
   return {...Extensions.defaults,...params,ami:settings.ami,fixedLocalAmi:settings.fixLocalAmi?settings.localAmiAmount:undefined};
 }
 function refresh(edits=[]){recompute(effectiveSettings(),edits);}
 function library(id,keys){
   $(id).innerHTML=keys.map(k=>`<button draggable="true" data-add="${k}" class="${specs[k][1]}">${label(k)}</button>`).join('');
   $(id).onclick=e=>{
     const k=e.target.closest('[data-add]')?.dataset.add;
     if(k){inspectorTrigger=e.target.closest('[data-add]');attach(k,!mobileWorkflow());}
   };
 }
 function build(edits=[]){
   for(const b of document.querySelectorAll('[data-add]')){
     const added=active.has(b.dataset.add);
     b.classList.toggle('attached',added);
     b.setAttribute('aria-label',`${added?'Edit':'Add'} ${label(b.dataset.add)}`);
   }
   const flows=k=>active.has(diagram[k][5]||k)||permanent.includes(k)||k==='base'||k==='occupancy';
   const onDiagram=k=>flows(k)||coreRules.includes(k);
   $('network').classList.toggle('fixed-local-ami',settings.fixLocalAmi);
   $('count').textContent=active.size?'· '+active.size+' active':'· baseline';
   $('mini').innerHTML=Object.keys(diagram).filter(k=>active.has(k)).map(k=>`<div class="miniNode ${specs[k][1]}">${label(k)}</div>`).join('')||'<p>No policies are active.</p>';
   const colors={orange:'#b66724',purple:'#8240ca',teal:'#168778',gray:'#8b9096'};
   $('network').innerHTML=`<svg viewBox="0 0 1040 650" aria-hidden="true"><defs>${Object.entries(colors).map(([color,ink])=>`<marker id="edge-${color}" viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${ink}"/></marker>`).join('')}<radialGradient id="flow-glow"><stop stop-color="#fff"/><stop offset=".30" stop-color="#fcf8ff" stop-opacity=".94"/><stop offset="1" stop-color="#baa5ff" stop-opacity="0"/></radialGradient></defs>${edges.filter(([endpoints])=>endpoints.split(' ').every(flows)).map(([endpoints,path,color,arrow=true,dashed=false])=>`<g class="workflow-edge" data-dissolve="${endpoints.split(' ').map(k=>diagram[k][5]||k).join(' ')}" data-edge="${endpoints}">
       <path class="edge-line" d="${path}" stroke="${colors[color]}" fill="none" stroke-width="2" ${arrow?`marker-end="url(#edge-${color})"`:''} ${dashed?'stroke-dasharray="5 4"':''}/>
       <circle class="edge-glow" r="6" fill="url(#flow-glow)">
         <animateMotion path="${path}" dur="${Math.max(1.7,path.length/19).toFixed(1)}s" begin="indefinite" repeatCount="indefinite"/>
         <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.16;.84;1" dur="${Math.max(1.7,path.length/19).toFixed(1)}s" begin="indefinite" repeatCount="indefinite"/>
       </circle>
     </g>`).join('')}</svg>`+
     mobileGroups.map(([heading,keys])=>`<section class="mobile-flow-group"><h3>${heading}</h3><div class="mobile-flow-grid">${keys.map(k=>{
       const [x,y,title,type,hint,target]=diagram[k];
       const editable=target||specs[k];
       const block=`<span>${title}</span><b>${hint||''}</b>`;
       const key=target||k;
       const attrs=`data-dissolve="${key}" id="node-${k}" class="node ${type}${active.has(target||k)?' attached':''}${onDiagram(k)?'':' inactive-node'}${coreRules.includes(k)&&!active.has(k)?' core-off':''}" style="--x:${x};--y:${y}"`;
       const removeControl=!target&&active.has(k)?`<button class="remove-node" style="--x:${x};--y:${y}" data-remove="${k}" data-dissolve="${k}" aria-label="Remove ${label(k)}" title="Remove ${label(k)}">×</button>`:'';
       const node=editable?`<button ${attrs} data-node="${k}">${block}</button>${removeControl}`:`<div ${attrs}>${block}</div>`;
       return `<div class="mobile-flow-piece" data-active="${onDiagram(k)}">${node}</div>`;
     }).join('')}</div></section>`).join('')+
     '<span class="market-path-label">Market-rate path</span>'+
     (active.has('construction')?'<span class="feedback-label" data-dissolve="construction">↶ Next year’s permit check</span>':'');
   layout();
   edit(selected);
   refresh(edits);
 }
 function closeInspector(){
   $('editor').classList.remove('sheet-open');
 }
 function fieldControl(f){
   const [name,min,max,step,unit]=fields[f];
   const spokenUnit=unit==='$'?'dollars':unit.trim();
   return `<div class="control"><label for="slider-${f}">${name}</label><div class="precision"><input id="value-${f}" type="number" data-field="${f}" min="${min}" max="${max}" step="${step}" value="${settings[f]}" aria-label="${name} in ${spokenUnit}"><span>${unit}</span></div><input id="slider-${f}" data-field="${f}" type="range" min="${min}" max="${max}" step="${step}" value="${settings[f]}"><small>${num(min)}–${num(max)} ${unit}</small></div>`;
 }
 function neighborhoodOptions(){
   return `<div class="ami-references">
     <p>Use a 2020–24 ACS household-income estimate as the fixed local reference. These ZIP-based areas approximate the neighborhoods.</p>
     <div class="ami-reference-buttons">${neighborhoodReferences.map((r,index)=>`<button type="button" data-ami-reference="${index}" aria-pressed="${reference===r}"><span>${r.name}</span><small>${money(r.income)}</small></button>`).join('')}</div>
     <p data-ami-reference-detail></p><a href="${referenceSource}" target="_blank" rel="noopener noreferrer">U.S. Census Bureau · ACS B19013</a>
   </div>`;
 }
 function setAmiReference(selectedReference){
   reference=selectedReference;
   if(reference)settings.localAmiAmount=reference.income;
   settings.fixLocalAmi=!!reference;
   syncAmiControls();
   refresh(['localAmi']);
 }
 function handleReferenceClick(event){
   const button=event.target.closest('[data-ami-reference]');
   if(button)setAmiReference(neighborhoodReferences[Number(button.dataset.amiReference)]);
 }
 function amiControls(){
   return `<section class="ami-controls" aria-label="AMI settings">
     <label class="ami-lock"><input id="fix-local-ami" type="checkbox" ${settings.fixLocalAmi?'checked':''}> Fix local AMI</label>
     <p>Fix an annual dollar amount, or leave it off to follow the modeled household mix. Editing the amount turns the override on.</p>
     <div class="fields">${fieldControl('localAmiAmount')}${fieldControl('ami')}</div>
     <p>Target AMI is the percentage of the local reference used to calculate the set-aside rent ceiling.</p>
     <details class="ami-reference-options" open><summary>Neighborhood references</summary>${neighborhoodOptions()}</details>
   </section>`;
 }
 function syncAmiControls(){
   const lock=$('fix-local-ami');
   if(lock)lock.checked=settings.fixLocalAmi;
   for(const id of ['value-localAmiAmount','slider-localAmiAmount']){
     const field=$(id);
     if(field&&field.valueAsNumber!==settings.localAmiAmount)field.value=settings.localAmiAmount;
   }
   for(const button of document.querySelectorAll('[data-ami-reference]')){
     button.ariaPressed=String(reference===neighborhoodReferences[Number(button.dataset.amiReference)]);
   }
   const detailText=reference?
     `ZCTA ${reference.zcta} · ${money(reference.income)} ± ${money(reference.margin)} in 2024 dollars (90% margin of error).`:
     settings.fixLocalAmi?`Custom fixed reference: ${money(settings.localAmiAmount)} per year.`:'Using the modeled local reference.';
   for(const detail of document.querySelectorAll('[data-ami-reference-detail]'))detail.textContent=detailText;
   $('use-dynamic-ami').hidden=!settings.fixLocalAmi;
 }
 function edit(k){
   selected=k;
   $('editor').classList.toggle('sheet-open',!!k);
   for(const edge of $('network').querySelectorAll('[data-edge]')){
     const selectedEdge=edge.dataset.edge.split(' ').includes(k)||edge.dataset.dissolve.split(' ').includes(k);
     edge.classList.toggle('selected-edge',selectedEdge);
     const animateEdge=selectedEdge&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
     const length=animateEdge?edge.querySelector('.edge-line').getTotalLength():0;
     for(const animation of edge.querySelectorAll('animateMotion,animate')){
       if(animateEdge){
         animation.setAttribute('dur',Math.max(0.8,length/125)+'s');
         animation.beginElement?.();
       }else animation.endElement?.();
     }
   }
   for(const b of document.querySelectorAll('[data-node]'))b.ariaPressed=String(b.id==='node-'+k);
   if(!k){$('editor').innerHTML='<h2>Rule settings</h2><p>Select a piece to see what it changes. Use the slider or enter an exact value.</p>';return;}
   const [title,type,desc,equation,keys]=specs[k];
   const showsAmi=['ami','localAmi','affordable'].includes(k);
   const links=edges.filter(([pair])=>pair.split(' ').includes(k)).filter(([pair])=>
     pair.split(' ').every(key=>!$('node-'+key)?.classList.contains('inactive-node')&&
       (!coreRules.includes(key)||active.has(key))));
   const connections=links.map(([pair])=>{
     const [from,to]=pair.split(' ');
     return `<li>${from===k?'Feeds':'Uses'} <b>${diagram[from===k?to:from][2]}</b></li>`;
   });
   $('editor').innerHTML=`<div class="sheet-heading"><h2 class="${type}">${title}</h2><button class="mobile-only" id="close-sheet" aria-label="Close rule settings">Close</button></div><p>${desc}</p>`+
     (connections.length?`<details class="mobile-only flow-connections"><summary>Connections</summary><ul>${connections.join('')}</ul></details>`:'')+
     (coreRules.includes(k)&&!active.has(k)?`<button id="enable-rule">Enable ${title}</button>`:
     `<div class="fields">${keys.filter(f=>f!=='ami').map(fieldControl).join('')}</div>`)+
     (showsAmi?amiControls():'')+
     (k==='base'?startingFields():'')+
     (k==='construction'||k==='triggers'?'<section class="construction-feedback"><h3>Construction results</h3><p id="construction-at-time"></p><p id="construction-impact" aria-live="polite" hidden></p><button id="construction-jump" type="button" hidden>See changed year</button></section>':'')+
     `<details class="live-calculation" open><summary>Calculation</summary><div class="equation">${equation}</div><div id="calculation-inputs"></div></details>`+
     (diagram[k][5]?`<button id="edit-linked-rule">Edit ${label(diagram[k][5])}</button>`:'')+
     (active.has(k)?'<button id="remove-rule">Remove rule</button><div id="remove-confirm" hidden></div>':'');
   $('fix-local-ami')?.addEventListener('change',e=>{
     settings.fixLocalAmi=e.target.checked;
     if(!settings.fixLocalAmi)reference=null;
     syncAmiControls();
     refresh(['localAmi']);
   });
   $('close-sheet').onclick=()=>{closeInspector();if(inspectorTrigger?.isConnected)inspectorTrigger.focus({preventScroll:true});};
   $('edit-linked-rule')?.addEventListener('click',()=>{edit(diagram[k][5]);update(lastSnapshot);});
   $('enable-rule')?.addEventListener('click',()=>attach(k));
   if(showsAmi)syncAmiControls();
   if(k==='construction'||k==='triggers')showConstructionFeedback(lastSnapshot);
   $('remove-rule')?.addEventListener('click',()=>{
     const linked=dependents(k);
     if(!linked.length){remove(k);return;}
     const notice=$('remove-confirm');
     notice.hidden=false;
     notice.innerHTML=`<p>Also removes ${linked.map(label).join(', ')}.</p><div class="group"><button id="confirm-remove">Remove all</button><button id="cancel-remove">Cancel</button></div>`;
     $('confirm-remove').onclick=()=>remove(k);
     $('cancel-remove').onclick=()=>{notice.hidden=true;$('remove-rule').focus();};
     $('cancel-remove').focus();
   });
 }
 function updateCalculation(s){
   const container=$('calculation-inputs');
   if(!container||!s)return;
   const p=effectiveSettings(), b={...HousingModel.defaults,...startingConfig()};
   const year=Math.floor(s.year);
   const value=n=>Number.isFinite(n)?money(n):'—';
   const percent=n=>(n*100).toFixed(1)+'%';
   const decimal=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
   const knob=(key,note)=>[fields[key][0],p[key]+fields[key][4],note,
     inputs.includes(key)?'Assumption':active.has(key)||key==='ami'&&active.has('affordable')?'Active':'Default'];
   const row=(name,display,note)=>[name,display,note];
   const cap=Extensions.floorLimit(p), farCap=Math.floor(p.far/.7);
   const binding=farCap===p.height?'Both limits bind':farCap<p.height?'FAR binds':'Height limit binds';
   const used=[knob('height','Caps the total number of floors in a future extension.'),
     knob('far',`With 70% footprint coverage, this allows up to ${farCap} floors.`),
     row('Effective ceiling',cap+' floors',binding+'. Existing buildings keep their current height.')];
   const example=Extensions.expansion({floors:6,units:10,footprint:100},p);
   const funding=[
     knob('interest','Changes annual mortgage payments and the required yield.'),
     knob('ltv','Determines the share of the required yield that comes from debt.'),
     knob('mortgage','Sets the number of months over which the mortgage is repaid.'),
     knob('tax','Reduces the annual operating income per home before valuation.')];
   const costs=[
     knob('land','Multiplied by the number of added homes in each candidate extension.'),
     knob('labor','Multiplied by the added floor area in each candidate extension.'),
     knob('materials','Multiplied by the added floor area in each candidate extension.')];
   const threshold=[
     knob('trigger',`Occupancy is ${s.occupancy.toFixed(1)}% at the selected time.`),
     knob('threshold',`Average monthly rent is ${money(s.effectiveRent)}. Either threshold may qualify a project.`)];
   const affordability=[
     row('Local AMI reference',value(s.localAmi)+'/yr',settings.fixLocalAmi?'Fixed from Year 0 for this scenario.':'Uses the prior year-end resident income mix.'),
     knob('ami','Sets the income level used for the 30% rent-burden ceiling.'),
     row('Protected rent ceiling',value(s.protectedRent)+'/mo','Reserved rents are capped at the lower of this amount and market rent.')];
   const tenants=[
     row('Average rent',value(s.effectiveRent)+'/mo','Sets the rent burden used for departure and admission decisions.'),
     knob('subsidy','Raises household budgets for admission and lowers modeled rent burden.'),
     row('Applicants',b.annualArrivals+'/yr','Higher-budget applicants are admitted first when homes are vacant.'),
     row('Occupied homes',num(s.occupied),'Original and new households both count toward occupancy.')];
   const rentMix=[
     row('Market rent',value(s.rent)+'/mo','Applies to the market-rate share of the housing stock.'),
     row('Reserved homes',num(s.protectedUnits),'Determines the weight given to protected rent in the neighborhood average.'),
     ...affordability,
     row('Blended rent',value(s.effectiveRent)+'/mo','Feeds tenant decisions, permit triggers, and the valuation model.')];
   const details={
     base:[row('Starting supply',num(b.units),'Sets the initial stock shared by both scenarios.'),row('Starting occupancy',percent(b.occupancy),'Determines how many original households are present at Year 0.'),row('Starting market rent',value(b.rent)+'/mo','Used when the fixed market rent policy is off.'),row('Annual income growth',percent(b.incomeGrowth),'Raises modeled household incomes over time.')],
     occupancy:[row('Occupied homes',num(s.occupied),'Adds original and new households.'),row('Housing stock',num(s.units),'Includes completed extensions and sets the denominator.'),row('Occupancy',s.occupancy.toFixed(1)+'%','Feeds the annual construction trigger.')],
     triggers:threshold,
     density:[knob('density','Scales the proposed addition before height and FAR limits are applied.'),...used,
       knob('lots','Shares the permit draw across lots. It changes which projects can start, rather than how many floors an individual project can add.'),
       row('Worked example',`6 floors → ${example.floors} floors`,`An illustrative 10-home building gains ${decimal(example.added)} modeled homes if the extension is completed.`),
       row('Completed homes',num(s.deliveredUnits),'Actual scenario additions counted through the selected year.')],
     height:used,far:used,
     lots:[knob('lots','Adjacent buildings share one permit draw. Their individual footprints and floor limits still apply.'),knob('chance','Each eligible group gets this chance at the annual check.'),knob('cap','Groups that would exceed the annual cap on buildings wait.')],
     construction:[...threshold,knob('chance','An eligible group enters the permit draw at this probability.'),
       knob('cap',`The annual maximum is ${Math.floor(startingLots()*p.cap/100)} buildings.`),knob('lag','Delays the addition of permitted homes to the housing stock.'),...used,
       knob('density','Sets the size of the proposed extension served by each permit.'),knob('lots','Groups adjacent buildings into one permit draw.'),
       ...costs,...funding,knob('affordable','When active, protected rents enter the project revenue estimate.'),...affordability,
       row('Feasibility',p.land+p.labor+p.materials?'Cost test on':'Cost test off','With costs entered, projected project value must cover land, labor, and materials.'),
       row('This year',`${num(s.approved)} permitted · ${num(s.completed)} completed`,'Completed buildings count toward housing supply.')],
     supply:[row('Starting supply',num(b.units),'The common baseline before new construction.'),row('Completed additions',num(s.deliveredUnits),'Homes enter the stock after permitted extensions finish.'),knob('lag','Sets how long approved projects wait before completion.'),knob('density','Determines the scale of each extension within the floor limits.'),row('Total supply',num(s.units),'Starting supply plus completed additions.')],
     affordable:[knob('affordable','Reserves this share of new completions.'),...affordability,row('Completed additions',num(s.deliveredUnits),'Provides the pool from which homes are reserved.'),row('Reserved homes',num(s.protectedUnits),'The modeled protected stock at this time.')],
     income:[knob('affordable','Applies only to completed additions.'),knob('ami','Sets the income target for the protected share.'),row('Reserved homes',num(s.protectedUnits),'Contributes to the protected portion of the housing mix.')],
     ami:affordability,
     mix:rentMix,
     localAmi:[row('Starting reference',value(b.localAmiBase)+'/yr','The anchor for the modeled local AMI.'),row('Resident median',value(s.medianIncome)+'/yr','Changes with arrivals, departures, and income growth.'),row('Local AMI reference',value(s.localAmi)+'/yr',settings.fixLocalAmi?'Fixed from Year 0 for this scenario.':'Uses the previous year-end median relative to the starting median.')],
     rent:[...rentMix,row('Market rent rule',$('rent-lock').checked?'Fixed by user':'Demand and growth',$('rent-lock').checked?'The scenario uses the fixed monthly market rent.':'Market rent grows at the baseline rate plus demand pressure.')],
     movement:tenants,
     subsidy:tenants,
     price:[...funding,row('Average rent',value(s.effectiveRent)+'/mo','The modeled rental income per occupied home.'),row('Occupancy',s.occupancy.toFixed(1)+'%','Adjusts expected rental income for vacancies.'),row('Net operating income',value(s.netOperatingIncome)+'/yr','Rental income after operating expenses and annual tax.'),row('Required yield',percent(s.requiredYield),'Weights the mortgage payment rate and 6% equity yield.'),row('Estimated apartment value',value(s.apartmentPrice),'Net operating income divided by the required yield, with a floor of zero.')],
     interest:[...funding,row('Mortgage payment rate',percent(s.mortgageConstant),'Annual debt service as a share of the loan amount.'),row('Estimated apartment value',value(s.apartmentPrice),'Feeds permit feasibility when costs are entered.')],
     ltv:[...funding,row('Required yield',percent(s.requiredYield),'Combines debt and equity using the current loan-to-value ratio.')],
     mortgage:[...funding,row('Monthly payments',num(p.mortgage*12),'Used to amortize debt at the current interest rate.')],
     tax:[knob('tax','Deducted from operating income for each home.'),row('Net operating income',value(s.netOperatingIncome)+'/yr','Feeds apartment value and the project feasibility check.')],
     land:costs,labor:costs,materials:costs
   };
   container.innerHTML=`<h3>Inputs at Year ${year}</h3><dl>${details[selected].map(([name,display,note,state])=>`
     <div><dt>${name}${state?` <small>${state}</small>`:''}</dt><dd>${display}</dd><p>${note}</p></div>`).join('')}</dl>`;
 }
 function update(s){
   lastSnapshot=s;
   showConstructionFeedback(s);
   $('network').classList.toggle('fixed-local-ami',settings.fixLocalAmi);
   updateCalculation(s);
   const trigger=s.triggerStatus;
   const status=!active.has('construction')?'Disabled':!trigger?'First check at Year 1':
     (trigger.occupancy||trigger.rent?`${trigger.occupancy&&trigger.rent?'Both triggers':trigger.occupancy?'Occupancy trigger':'Rent trigger'} met`:'Below both triggers')+` · ${num(s.approved)} permitted`;
   const values={
     base:num(starting.units)+' homes · '+num(startingLots())+' lots',
     supply:num(s.units)+' total · '+num(s.deliveredUnits)+' added',
     rent:money(s.effectiveRent)+'/mo',movement:num(s.occupied)+' households',price:money(s.apartmentPrice),
     construction:status,affordable:active.has('affordable')?format('affordable')+' of new units':'Off · select to enable'
   };
   const resultLabels={...values,land:format('land')+' / new home',labor:format('labor')+' / m²',materials:format('materials')+' / m²',ltv:format('ltv'),mortgage:format('mortgage'),tax:format('tax')+' / home / yr',occupancy:s.occupancy.toFixed(1)+'% occupied',triggers:`≥${format('trigger')} occupancy or ≥${format('threshold')} rent`,ami:`${format('ami')} · ${money(s.protectedRent)}/mo cap`,localAmi:money(s.localAmi)+'/yr'+(settings.fixLocalAmi?' · fixed':''),income:`${format('affordable')} set-aside`};
   for(const k of Object.keys(diagram)){
     if(resultLabels[k]===undefined&&!specs[k])continue;
     $('node-'+k).querySelector('b').textContent=resultLabels[k]??(fields[k]?format(k):diagram[k][4]??'');
   }
 }
 function reset(notify=false){
   const edits=notify?[...active,...inputs.filter(key=>settings[key]!==Extensions.defaults[key]),...(settings.fixLocalAmi?['localAmi']:[])]:[];
   settings={...Extensions.defaults,affordable:20,interest:4,subsidy:10,height:18,far:12,lots:2,fixLocalAmi:false,localAmiAmount:HousingModel.defaults.localAmiBase};
   reference=null;
   $('rent-lock').checked=false;
   active.clear();selected=null;syncAmiControls();build(edits);
 }
 function clearDrag(){
   dragged=null;
   document.querySelectorAll('#network .accepts').forEach(node=>node.classList.remove('accepts'));
 }
 function init(){
   library('policies',policy);library('geometry',geometry);
   $('scenario-ami-references').innerHTML=neighborhoodOptions();
   $('scenario-ami-references').onclick=handleReferenceClick;
   $('editor').addEventListener('click',handleReferenceClick);
   $('use-dynamic-ami').onclick=()=>setAmiReference(null);
   $('clear').onclick=()=>reset(true);
   $('builder').addEventListener('dragstart',e=>{
     const k=e.target.closest('[data-add]')?.dataset.add;
     if(!k)return;
     dragged=k;
     e.dataTransfer.setData('text/plain',k);
     e.dataTransfer.effectAllowed='copy';
     $('node-'+k).classList.add('accepts');
   });
   $('builder').addEventListener('dragend',clearDrag);
   $('board').ondragover=e=>{
     if(dragged&&e.target.closest('.accepts')){e.preventDefault();e.dataTransfer.dropEffect='copy';}
   };
   $('board').ondrop=e=>{
     if(!dragged||!e.target.closest('.accepts'))return;
     e.preventDefault();const k=dragged;clearDrag();attach(k);
   };
   $('board').onclick=e=>{
     const removeKey=e.target.closest('[data-remove]')?.dataset.remove;
     if(removeKey){
       edit(removeKey);
       $('remove-rule').click();
       return;
     }
     const button=e.target.closest('[data-node]');
     const k=button?.dataset.node;
     if(button)inspectorTrigger=button;
     if(k&&!diagram[k][5]&&!active.has(k)&&!permanent.includes(k)&&!coreRules.includes(k))attach(k);
     else if(k){edit(k);updateCalculation(lastSnapshot);}
   };
   $('editor').oninput=e=>{
     const f=e.target.dataset.field;
     if(!f||!e.target.validity.valid||!Number.isFinite(e.target.valueAsNumber))return;
     if(settings[f]===e.target.valueAsNumber&&(f!=='localAmiAmount'||settings.fixLocalAmi))return;
     settings[f]=e.target.valueAsNumber;
     $(e.target.type==='range'?'value-'+f:'slider-'+f).value=settings[f];
     if(f==='localAmiAmount'){
       settings.fixLocalAmi=true;
       reference=null;
       syncAmiControls();
     }
     refresh([f==='localAmiAmount'?'localAmi':f]);
   };
   $('editor').addEventListener('focusout',e=>{
     const f=e.target.dataset.field;
     if(f&&e.target.type==='number')e.target.value=settings[f];
   });
   new ResizeObserver(layout).observe($('board'));
   reset();
 }
 function layout(){
   if(mobileWorkflow()){$('network').style.zoom=1;return;}
   const width=$('board').clientWidth;
   if(!width)return;
   const scale=Math.max(.67,Math.min(1.35,(width-20)/1040));
   $('network').style.zoom=scale;
 }
 return {init,reset,update,layout,closeInspector};
})();
