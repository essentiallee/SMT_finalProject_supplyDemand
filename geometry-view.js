(function () {
  'use strict';
  const mount = document.getElementById('model-mount');
  mount.innerHTML = `<div class="model-heading"><h1>A NEIGHBORHOOD OF POSSIBILITIES</h1><p>9 fictional blocks / 180 original lots<br>Spatial capacity, not a development forecast.</p></div>
    <div class="building-color-control"><label for="building-color">BUILDING COLOR</label><select id="building-color"><option value="opportunity">Development opportunity</option><option value="affordable">Affordable housing density</option></select><div class="building-color-ramp"></div><div class="building-color-labels"><span id="building-color-low">0%</span><span id="building-color-high">100%</span></div><p id="building-color-description"></p></div><div class="model-toolbar"><button id="tenant-mode" aria-pressed="false">AMI cloud</button><button id="scene-play" type="button" aria-label="Play simulation" aria-pressed="false" aria-controls="timeline">▶ Play</button><button id="tenant-original" aria-pressed="true">Original</button><button id="tenant-new" aria-pressed="true">New</button><button id="geometry-baseline" aria-pressed="false">View baseline</button><button id="rotate-left" aria-label="Rotate left">↶</button><button id="rotate-right" aria-label="Rotate right">↷</button><button id="zoom-in" aria-label="Zoom in">＋</button><button id="zoom-out" aria-label="Zoom out">−</button><button id="reset-view">Reset view</button><span id="spatial-live-status" role="status" style="font-size:10px;align-self:center;padding:4px 8px">Live scenario</span></div>
    <div class="tenant-legend"><span class="original-key">● Original tenants</span><span class="new-key">● New tenants</span><span>1 point = 1 household · partial points fade</span></div><div class="tenant-summary" aria-label="Live scenario summary" aria-live="off"></div><canvas id="neighborhood-canvas" tabindex="0" aria-label="Fictional neighborhood. Drag or use left and right arrow keys to rotate. Scroll or use plus and minus to zoom."></canvas>
    <div class="model-inspector" hidden></div><details class="scene-stats"><summary>Spatial statistics</summary><div class="model-stats" aria-label="Spatial results"></div></details>
    <p class="model-caption">Drag to rotate · Scroll to zoom · Click a building<br><span id="geometry-status">Scenario / baseline spatial rules</span><br>Points follow the household model and year. Spatial controls change illustrative placement; they do not change household outcomes. In AMI view, height = income / inflation-adjusted reference AMI.</p>
    <details class="model-notes"><summary>Spatial model / assumptions</summary><div class="notes-body"><p>All geometry is synthetic: 3 × 3 blocks, each 100 × 80 m, with twenty 10 × 40 m lots. Streets are 20 m wide; each floor is 3 m tall. This is not a real NYC neighborhood or a zoning-compliance model.</p><p>Baseline: 12-floor height limit, 70% lot coverage, unmerged lots, maximum FAR 8. Coverage sets the footprint. Floors = floor(min(height limit, FAR / coverage fraction) × build-out factor), with a minimum of one floor.</p><p>Each original lot has a fixed, seeded illustrative factor of 0.25–0.98. Merged lots average their factors. Merging joins adjacent lots within a block row; any remainder stays as a smaller parcel. Land area is conserved.</p><p>Spatial policies combine simultaneously, not in chain order. Removing a policy restores its baseline parameter. Realized FAR is gross floor area divided by parcel land area, excluding streets. Uncovered land is not necessarily public space.</p><p>Interest, affordable units, density bonus and subsidy affect the separate 20-year household model. Height, coverage, lot merging and FAR affect this geometry only. Geometry does not feed housing-unit counts or rent. The household model includes illustrative construction timing and affordability exits; neither model is a validated forecast.</p></div></details>`;
  const dataDock=document.createElement('div');dataDock.className='scene-data-dock';
  const colorSelect=mount.querySelector('#building-color');
  colorSelect.insertAdjacentHTML('afterbegin','<option value="tenants">Tenant mix</option>');
  colorSelect.value='tenants';
  mount.append(dataDock);
  ['.tenant-legend','.tenant-summary','.building-color-control'].forEach(selector=>dataDock.append(mount.querySelector(selector)));
  const panelControls=document.createElement('nav');
  panelControls.className='scene-panel-controls';
  panelControls.setAttribute('aria-label','Scene panels');
  panelControls.innerHTML='<button id="toggle-policies" aria-pressed="true">Policies</button><button id="scene-focus" aria-pressed="false">Focus view</button><button id="toggle-results" aria-pressed="true">Results</button>';
  document.body.append(panelControls);
  const left=document.querySelector('.tool-panel'),right=document.querySelector('.right-column');
  left.id='policy-panel';right.id='results-panel';
  document.getElementById('toggle-policies').setAttribute('aria-controls',left.id);
  document.getElementById('toggle-results').setAttribute('aria-controls',right.id);
  let focusRestore=null;
  function syncPanels(){
    const lh=document.body.classList.contains('scene-hide-left'),rh=document.body.classList.contains('scene-hide-right');
    left.inert=lh;right.inert=rh;
    left.setAttribute('aria-hidden',String(lh));right.setAttribute('aria-hidden',String(rh));
    document.getElementById('toggle-policies').setAttribute('aria-pressed',String(!lh));
    document.getElementById('toggle-results').setAttribute('aria-pressed',String(!rh));
    document.getElementById('scene-focus').setAttribute('aria-pressed',String(lh&&rh));
    document.getElementById('scene-focus').textContent=lh&&rh?'Show panels':'Focus view';
    requestAnimationFrame(()=>{if(typeof layoutScene==='function')layoutScene();});
  }
  document.getElementById('toggle-policies').onclick=()=>{document.body.classList.toggle('scene-hide-left');if(innerWidth<700&&!document.body.classList.contains('scene-hide-left'))document.body.classList.add('scene-hide-right');syncPanels();};
  document.getElementById('toggle-results').onclick=()=>{document.body.classList.toggle('scene-hide-right');if(innerWidth<700&&!document.body.classList.contains('scene-hide-right'))document.body.classList.add('scene-hide-left');syncPanels();};
  document.getElementById('scene-focus').onclick=()=>{
    if(document.body.classList.contains('scene-hide-left')&&document.body.classList.contains('scene-hide-right')){
      document.body.classList.toggle('scene-hide-left',focusRestore?.left??false);
      document.body.classList.toggle('scene-hide-right',focusRestore?.right??false);
    }else{
      focusRestore={left:document.body.classList.contains('scene-hide-left'),right:document.body.classList.contains('scene-hide-right')};
      document.body.classList.add('scene-hide-left','scene-hide-right');
    }syncPanels();
  };
  // Escape dismisses transient inspectors/popovers; it must not unexpectedly
  // reopen both side panels (which cover one another on narrow screens).
  syncPanels();
  const compareButton=document.createElement('button');compareButton.id='compare-scenes';compareButton.textContent='Compare';compareButton.setAttribute('aria-pressed','false');
  mount.querySelector('.model-toolbar').prepend(compareButton);
  const comparisonLabels=document.createElement('div');comparisonLabels.className='comparison-labels';comparisonLabels.hidden=true;comparisonLabels.innerHTML='<span>No policy</span><span>Your scenario</span>';mount.append(comparisonLabels);
  const ghost=document.createElement('section');ghost.className='building-ghost';ghost.hidden=true;ghost.setAttribute('aria-label','Selected building households');mount.append(ghost);
  const graphButton=document.createElement('button');graphButton.id='toggle-graphs';graphButton.textContent='Graphs';graphButton.setAttribute('aria-expanded','false');graphButton.setAttribute('aria-controls','results-graphs');panelControls.append(graphButton);
  const graphs=document.createElement('section');graphs.id='results-graphs';graphs.className='results-graphs';graphs.hidden=true;graphs.setAttribute('aria-label','Results bar graphs');
  graphs.innerHTML='<header><h2>Results at a glance</h2><button id="close-graphs" aria-label="Close graphs">×</button></header><label for="graph-metric">Show</label><select id="graph-metric"><option value="households">Household composition</option><option value="rent">Monthly market rent</option><option value="apartmentPrice">Estimated apartment price</option><option value="retention">Original tenants retained</option><option value="occupancy">Housing occupancy</option><option value="newcomerShare">New tenant share</option><option value="burdened">Rent-burdened households</option><option value="units">Housing supply</option><option value="waiting">Unmet housing demand</option></select><p class="graph-context"></p><div class="graph-content"></div><p class="graph-note">Same-year comparison · illustrative model results. Each chart starts at zero; both scenarios use the same scale.</p>';
  mount.append(graphs);
  let graphRestore=null;
  function toggleGraphs(open){
    if(open===!graphs.hidden)return;
    if(open){
      graphRestore={left:document.body.classList.contains('scene-hide-left'),right:document.body.classList.contains('scene-hide-right'),expanded:left.open};
      document.body.classList.remove('scene-hide-left','scene-hide-right');left.open=true;
      selected=null;ghost.hidden=true;
      for(const p of mount.querySelectorAll('.model-notes,.scene-stats'))p.open=false;
    }else if(graphRestore){
      document.body.classList.toggle('scene-hide-left',graphRestore.left);document.body.classList.toggle('scene-hide-right',graphRestore.right);left.open=graphRestore.expanded;
    }
    graphs.hidden=!open;document.body.classList.toggle('is-graph-view',open);
    canvas.inert=open;canvas.setAttribute('aria-hidden',String(open));
    graphButton.setAttribute('aria-expanded',String(open));graphButton.textContent=open?'Back to 3D':'Graphs';
    for(const id of ['toggle-policies','toggle-results','scene-focus'])document.getElementById(id).disabled=open;
    syncPanels();draw();
    if(open)document.getElementById('graph-metric').focus({preventScroll:true});else graphButton.focus({preventScroll:true});
  }
  graphButton.onclick=()=>toggleGraphs(graphs.hidden);
  document.getElementById('close-graphs').onclick=()=>toggleGraphs(false);
  document.getElementById('graph-metric').onchange=()=>renderGraphs();
  let comparing=false,selectedSide='scenario',comparisonPanels=null;
  compareButton.onclick=()=>{comparing=!comparing;compareButton.setAttribute('aria-pressed',String(comparing));compareButton.textContent=comparing?'Single view':'Compare';comparisonLabels.hidden=!comparing;document.body.classList.toggle('is-comparing',comparing);document.getElementById('geometry-baseline').disabled=comparing;
    if(comparing){comparisonPanels={left:document.body.classList.contains('scene-hide-left'),right:document.body.classList.contains('scene-hide-right')};document.body.classList.add('scene-hide-left','scene-hide-right');}
    else if(comparisonPanels){document.body.classList.toggle('scene-hide-left',comparisonPanels.left);document.body.classList.toggle('scene-hide-right',comparisonPanels.right);}
    syncPanels();draw();};
  const canvas = document.getElementById('neighborhood-canvas'), ctx = canvas.getContext('2d');
  const inspector = mount.querySelector('.model-inspector');
  let colorMode="tenants";
  let snapshots=null, cloud=false, showOriginal=true, showNew=true, pointHits=[];
  let policies = {}, baseline = false, angle = -.65, zoom = 1, hits = [], selected = null;
  let renderedBuildings=[], transitionFrom=new Map(),transitionStart=-Infinity,sceneFrame=null;
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  const spatialKeys=['height','coverage','lots','far','density'];
  const baseMetrics = SpatialModel.measure(SpatialModel.build());
  const toolbar=mount.querySelector('.model-toolbar');
  function layoutScene(){
    const height=toolbar.getBoundingClientRect().height;
    mount.style.setProperty('--toolbar-height',`${height}px`);
    document.documentElement.style.setProperty('--panel-bottom',`${height+62}px`);
    draw();
  }
  new ResizeObserver(layoutScene).observe(toolbar);
  new ResizeObserver(()=>requestAnimationFrame(draw)).observe(dataDock);
  if(innerWidth<700){document.body.classList.add('scene-hide-left','scene-hide-right');syncPanels();}
  for(const popup of mount.querySelectorAll('.model-notes,.scene-stats')){
    popup.addEventListener('toggle',()=>{if(popup.open){for(const other of mount.querySelectorAll('.model-notes,.scene-stats'))if(other!==popup)other.open=false;ghost.hidden=true;selected=null;}});
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){for(const p of mount.querySelectorAll('.model-notes,.scene-stats'))p.open=false;}});
  function draw() {
    if(!graphs.hidden){renderGraphs();return;}
    for(const id of ['tenant-original','tenant-new'])document.getElementById(id).hidden=!cloud;
    mount.querySelector('.tenant-legend span:last-child').textContent=cloud?'1 point = 1 household · partial points fade':'Building color = tenant mix · click to inspect';
    const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(box.width*dpr);canvas.height=Math.round(box.height*dpr);
    const allHits=[],allPoints=[],top=innerWidth<700?105:155;
    const dockBox=dataDock.getBoundingClientRect();
    const height=Math.max(120,(dockBox.height?dockBox.top:toolbar.getBoundingClientRect().top)-top-12);
    const l=left.getBoundingClientRect(),r=right.getBoundingClientRect();
    const start=!comparing&&l.width&&innerWidth>=1100?l.right+12:0;
    const end=!comparing&&r.width&&innerWidth>=1100?r.left-12:box.width;
    for(const [base,offset,width] of comparing?[[true,0,box.width/2],[false,box.width/2,box.width/2]]:[[baseline,start,Math.max(160,end-start)]]){
      ctx.save();ctx.setTransform(dpr,0,0,dpr,offset*dpr,top*dpr);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
      drawScene(base,width,height);
      allHits.push(...hits.map(f=>({...f,side:base?'baseline':'scenario',points:f.points.map(p=>[p[0]+offset,p[1]+top])})));
      allPoints.push(...pointHits.map(p=>({...p,px:p.px+offset,py:p.py+top})));
      ctx.restore();
    }
    hits=allHits;pointHits=allPoints;
    inspector.hidden=true;
    renderGhost();
    renderGraphs();
  }
  function drawScene(baseline,W,H) {
    if(sceneFrame!==null){cancelAnimationFrame(sceneFrame);sceneFrame=null;}

    const scale = Math.max(.02, Math.min(W / 520, H / (cloud ? 560 : 330))) * zoom;
    const co = Math.cos(angle), si = Math.sin(angle);
    const project = (x, y, z = 0) => { x -= 170; y -= 140; return [W / 2 + (x * co - y * si) * scale, (cloud ? H * .65 : H * .54) + (x * si + y * co) * .48 * scale - z * scale]; };
    hits = []; pointHits=[];
    function poly(vertices, color, b, unassigned=false) {
      const points = vertices.map(v => project(...v));
      ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath();
      ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = b?.id === selected ? '#35495c' : unassigned ? '#626d77' : '#68758255'; ctx.lineWidth = b?.id === selected ? 1.6 : unassigned ? 1 : .45; ctx.stroke();
      if (b) hits.push({ points, b });
    }
    poly([[-16,-16],[356,-16],[356,296],[-16,296]], '#c5cbd1');
    for (let y = 0; y < SpatialModel.layout.rows; y++) for (let x = 0; x < SpatialModel.layout.columns; x++) poly([[x*120-3,y*100-3],[x*120+103,y*100-3],[x*120+103,y*100+83],[x*120-3,y*100+83]], '#e6e9ec');
    const snapshot=snapshots?.[baseline?'baseline':'scenario'];
    const colorPolicies=baseline?{}:policies;
    const targetBuildings=SpatialModel.build(colorPolicies);
    const elapsed=comparing||motionPreference.matches?1:Math.min(1,(performance.now()-transitionStart)/320);
    const eased=1-(1-elapsed)**3;
    const bs=targetBuildings.map(b=>{
      const from=transitionFrom.get(b.id);
      if(!from || from.count!==b.count || elapsed>=1)return b;
      const next={...b};
      ['x','y','w','d','h','footprint','floors'].forEach(k=>next[k]=from[k]+(b[k]-from[k])*eased);
      return next;
    });
    renderedBuildings=bs.map(b=>({...b}));
    const all=TenantPoints.points(snapshot,bs,HousingModel.metadata);
    const composition=TenantPoints.composition(all,bs);
    const colorData=new Map(bs.map(b=>[b.id,SpatialModel.indicators(b,colorPolicies,snapshot,snapshots?.baseline)]));
    document.getElementById('building-color-high').textContent=colorMode==='tenants'?'All newcomers':colorMode==='affordable'?'4.0+ FAR':'100 index';
    document.getElementById('building-color-low').textContent=colorMode==='tenants'?'All original':colorMode==='affordable'?'0 FAR':'0 index';
    mount.querySelector('.building-color-ramp').style.background=colorMode==='tenants'?'linear-gradient(90deg,#b2ef35,#368bfa)':'linear-gradient(90deg,#fff,#182e53)';
    document.getElementById('building-color-description').textContent=colorMode==='tenants'?'Newcomer share of assigned households. Grey outline = none assigned, not confirmed vacancy. Illustrative allocation.':colorMode==='affordable'?'White = zero; navy = more occupied affordable floor area. Uniform policy share; illustrative.':'White = low; navy = more capacity × relative asset value. Illustrative opportunity index, not profit.';

    canvas.dataset.colorRange=JSON.stringify(bs.map(b=>{const d=colorData.get(b.id);return colorMode==='tenants'?composition.get(b.id).share:colorMode==='affordable'?d.affordableFAR/4:d.opportunity;}));
    canvas.dataset.colorMode=colorMode;canvas.dataset.cloud=String(cloud);
    canvas.dataset.tenantMix=JSON.stringify([...composition].map(([id,m])=>({id,...m})));
    bs.sort((a,b) => ((a.x+a.w/2)*si+(a.y+a.d/2)*co)-((b.x+b.w/2)*si+(b.y+b.d/2)*co));
    for (const b of bs) {
      const {x,y,w,d,h} = b;
      const indicator=colorData.get(b.id), score=colorMode==='affordable'?indicator.affordableFAR/4:indicator.opportunity;
      const fill=(shade=1)=>colorMode==='tenants'?TenantPoints.color(composition.get(b.id).share,shade):SpatialModel.color(score,shade);
      const unassigned=colorMode==='tenants'&&composition.get(b.id).share===null;
      if(cloud) { poly([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],fill(),b,unassigned); continue; }
      const faces = [ [[x,y,0],[x+w,y,0],[x+w,y,h],[x,y,h]], [[x+w,y,0],[x+w,y+d,0],[x+w,y+d,h],[x+w,y,h]], [[x+w,y+d,0],[x,y+d,0],[x,y+d,h],[x+w,y+d,h]], [[x,y+d,0],[x,y,0],[x,y,h],[x,y+d,h]] ];
      // Visible Y face is determined by cos(angle), X face by sin(angle).
      // Swapping these tests renders back faces and makes the boxes look broken.
      poly(co < 0 ? faces[0] : faces[2], fill(.82), b,unassigned);
      poly(si > 0 ? faces[1] : faces[3], fill(.92), b,unassigned);
      poly([[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]], fill(), b,unassigned);
    }
    if(snapshot) {
      const visible=cloud?all.filter(p=>(p.cohort==='original'?showOriginal:showNew)):[];
      const sorted=visible.map(p=>({...p,screen:project(p.x,p.y,cloud?p.ami*1.45:p.buildingZ)})).sort((a,b)=>a.screen[1]-b.screen[1]);
      // Points overlay translucent building massing to expose internal occupancy.
      for(const p of sorted) {
        const [px,py]=p.screen;
        ctx.globalAlpha=p.weight*.88;ctx.beginPath();ctx.arc(px,py,Math.max(1.5,2.8*Math.sqrt(scale)),0,Math.PI*2);
        ctx.fillStyle=p.cohort==='original'?'#b2ef35':'#368bfa';ctx.fill();ctx.strokeStyle=p.cohort==='original'?'#648b20':'#2362ae';ctx.lineWidth=.45;ctx.stroke();
        pointHits.push({...p,px,py});
      }
      ctx.globalAlpha=1;
      if(cloud) {
        const origin=project(-30,-25,0), top=project(-30,-25,190*1.45);
        ctx.strokeStyle='#7b8490';ctx.fillStyle='#59636f';ctx.lineWidth=1;ctx.font='10px monospace';ctx.beginPath();ctx.moveTo(...origin);ctx.lineTo(...top);ctx.stroke();
        [0,30,50,80,120,165].forEach(t=>{const [x,y]=project(-30,-25,t*1.45);ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.stroke();ctx.fillText(`${t}%`,x+7,y+3);});
        ctx.fillText('AMI %',top[0]-4,top[1]-9);
      }
      const vacancy=Math.max(0,snapshot.units-snapshot.occupied);
      const shares=[snapshot.original,snapshot.newcomers,vacancy].map(n=>n/snapshot.units*100);
      mount.querySelector('.tenant-summary').innerHTML=`<div class="tenant-counts">YEAR ${snapshot.year.toFixed(1)} · ${baseline?'NO POLICY':'YOUR SCENARIO'}<br><span class="original-key">${Math.round(snapshot.original)} original</span> · <span class="new-key">${Math.round(snapshot.newcomers)} new</span> · ${Math.round(vacancy)} vacant</div><div class="tenant-composition" aria-label="Housing composition"><i style="width:${shares[0]}%;background:#b2ef35"></i><i style="width:${shares[1]}%;background:#368bfa"></i><i style="width:${shares[2]}%;background:#d8dde2"></i></div><div class="scene-live-metrics"><div><span>RENT / MO</span><strong>$${Math.round(snapshot.rent).toLocaleString('en-US')}</strong></div><div><span>OCCUPANCY</span><strong>${snapshot.occupancy.toFixed(1)}%</strong></div><div><span>ORIGINAL RETAINED</span><strong>${snapshot.retention.toFixed(1)}%</strong></div></div>`;
      canvas.dataset.pointWeight=all.reduce((n,p)=>n+p.weight,0).toFixed(6);
      canvas.dataset.visiblePoints=String(visible.length);
      canvas.dataset.original=String(snapshot.original);canvas.dataset.newcomers=String(snapshot.newcomers);
    }
    const m = SpatialModel.measure(bs), fmt = n => n.toLocaleString(undefined,{maximumFractionDigits:1});
    const delta = (n,b,u='') => Math.abs(n-b)<.01 ? 'Same as baseline' : `${n>b?'+':''}${fmt(n-b)}${u} vs baseline`;
    mount.querySelector('.model-stats').innerHTML = [ [m.parcels,'BUILDING PARCELS',delta(m.parcels,baseMetrics.parcels)], [m.far.toFixed(2),'REALIZED GROSS FAR',delta(m.far,baseMetrics.far,'×')], [fmt(Math.round(m.area)),'GROSS FLOOR AREA / M²',delta(m.area,baseMetrics.area)], [fmt(m.open)+'%','UNCOVERED LOT AREA',delta(m.open,baseMetrics.open,' pp')] ].map(([v,l,d])=>`<div class="model-stat"><strong>${v}</strong><span>${l}</span><small>${d}</small></div>`).join('');
    document.getElementById('geometry-status').textContent = baseline ? 'BASELINE / spatial policies excluded' : `SCENARIO / ${Object.keys(policies).filter(k=>k in SpatialModel.baseline).length} active spatial rules`;
    const picked = bs.find(b=>b.id===selected); inspector.hidden = !picked;
    if(elapsed<1)sceneFrame=requestAnimationFrame(draw);
    if (picked) inspector.innerHTML = `<b>PARCEL ${picked.id}</b><br>${picked.count} original lot(s)<br>${fmt(picked.floors)} floors / ${fmt(picked.h)} m<br>${fmt(picked.land)} m² land<br>${fmt(picked.footprint)} m² footprint<br>Affordable density: ${colorData.get(picked.id).affordableFAR.toFixed(2)} FAR<br>Opportunity index: ${(colorData.get(picked.id).opportunity*100).toFixed(1)} / 100`;
  }
  document.getElementById('building-color').onchange=e=>{colorMode=e.target.value;draw();};
  document.addEventListener('simulation:update', e => {
    const next=e.detail.policies;
    const changed=JSON.stringify(next)!==JSON.stringify(policies);
    const spatialChanged=spatialKeys.some(k=>next[k]!==policies[k]);
    if(changed){
      transitionFrom=new Map(renderedBuildings.map(b=>[b.id,{...b}]));
      transitionStart=performance.now();
      // Editing a scenario should reveal it, even after viewing the baseline.
      baseline=false;
      const baselineButton=document.getElementById('geometry-baseline');
      baselineButton.setAttribute('aria-pressed','false');baselineButton.textContent='View baseline';
      if(spatialChanged){
        cloud=false;
        const modeButton=document.getElementById('tenant-mode');
        modeButton.setAttribute('aria-pressed','false');modeButton.textContent='AMI cloud';
      }
      document.getElementById('spatial-live-status').textContent=spatialChanged?'Building shape + color updated':'Policy color updated';
    }
    policies={...next};snapshots=e.detail.results;draw();
  });
  document.getElementById('tenant-mode').onclick=e=>{cloud=!cloud;e.currentTarget.setAttribute('aria-pressed',String(cloud));e.currentTarget.textContent=cloud?'Buildings':'AMI cloud';selected=null;draw();};
  document.getElementById('tenant-original').onclick=e=>{showOriginal=!showOriginal;e.currentTarget.setAttribute('aria-pressed',String(showOriginal));draw();};
  document.getElementById('tenant-new').onclick=e=>{showNew=!showNew;e.currentTarget.setAttribute('aria-pressed',String(showNew));draw();};
  document.getElementById('geometry-baseline').onclick = e => { baseline = !baseline; transitionStart=-Infinity; e.currentTarget.setAttribute('aria-pressed',String(baseline)); e.currentTarget.textContent = baseline ? 'View scenario' : 'View baseline'; draw(); };
  const rotate = d => { angle += d; draw(); }, magnify = d => { zoom = Math.max(.5,Math.min(2.5,zoom*d)); draw(); };
  document.getElementById('rotate-left').onclick = ()=>rotate(-.25); document.getElementById('rotate-right').onclick = ()=>rotate(.25);
  document.getElementById('zoom-in').onclick = ()=>magnify(1.15); document.getElementById('zoom-out').onclick = ()=>magnify(1/1.15);
  document.getElementById('reset-view').onclick = ()=>{angle=-.65;zoom=1;selected=null;draw();};
  let drag = null;
  canvas.onpointerdown = e => { if(e.button!==0)return; drag={x:e.clientX,y:e.clientY,last:e.clientX,moved:false}; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if(!drag)return; drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5; angle+=(e.clientX-drag.last)*.008;drag.last=e.clientX;draw(); };
  const inside = (p,vs) => { let yes=false;for(let i=0,j=vs.length-1;i<vs.length;j=i++){const a=vs[i],b=vs[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes; };
  canvas.onpointerup = e => { if(drag&&!drag.moved){const r=canvas.getBoundingClientRect(); const px=e.clientX-r.left,py=e.clientY-r.top;
      const point=[...pointHits].reverse().find(p=>Math.hypot(p.px-px,p.py-py)<7);
      const picked=[...hits].reverse().find(f=>inside([px,py],f.points));selected=picked?.b.id??null;selectedSide=picked?.side??'scenario';if(selected)for(const p of mount.querySelectorAll('.model-notes,.scene-stats'))p.open=false;draw();if(selected)document.getElementById('close-ghost')?.focus({preventScroll:true});}drag=null; };
  canvas.onpointercancel = canvas.onlostpointercapture = ()=>{drag=null;};
  canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.onkeydown = e => { if(['ArrowLeft','ArrowRight','+','-'].includes(e.key)){e.preventDefault();if(e.key.startsWith('Arrow'))rotate(e.key==='ArrowLeft'?-.15:.15);else magnify(e.key==='+'?1.1:1/1.1);} };
  new ResizeObserver(draw).observe(canvas); draw();
  function renderGhost(){
    if(!selected||!snapshots){ghost.hidden=true;return;}
    ghost.hidden=false;
    const side=baseline&&!comparing?'baseline':selectedSide;
    const sourceBuildings=SpatialModel.build(side==='baseline'?{}:policies);
    const source=sourceBuildings.find(b=>b.id===selected);
    if(!source){selected=null;ghost.hidden=true;return;}
    const views=comparing?['baseline','scenario']:[side];
    ghost.innerHTML=`<header><b>BUILDING ${selected}</b><button id="close-ghost" aria-label="Close building inspection">×</button></header><div class="ghost-views">${views.map(s=>{
      const buildings=SpatialModel.build(s==='baseline'?{}:policies);
      // Match the geographic extent of the selected parcel, even after lot merging.
      const [block,row,start]=source.id.split('-'),first=Number(start);
      const matched=buildings.filter(b=>{const [bb,rr,cc]=b.id.split('-');return bb===block&&rr===row&&Number(cc)<first+source.count&&Number(cc)+b.count>first;});
      const points=TenantPoints.points(snapshots[s],buildings,HousingModel.metadata).filter(p=>matched.some(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.d));
      const original=points.filter(p=>p.cohort==='original').reduce((n,p)=>n+p.weight,0),newcomers=points.filter(p=>p.cohort==='new').reduce((n,p)=>n+p.weight,0);
      return `<div class="ghost-view" data-side="${s}"><h3>${s==='baseline'?'No policy':'Your scenario'} · Year ${snapshots[s].year.toFixed(1)}</h3>${matched.map(b=>{const members=points.filter(p=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.d);return ghostSVG(b,members);}).join('')}<div class="ghost-counts"><span class="original-key">${original.toFixed(1)} original</span><span class="new-key">${newcomers.toFixed(1)} newcomers</span></div>${matched.length>1?'<p>Matching original lots shown as separate buildings.</p>':''}</div>`;
    }).join('')}</div><p class="ghost-note">Lime = original households · blue = newcomers.<br>One block = one household; a faded block is fractional. Illustrative allocation, not measured building occupancy. Empty space does not represent vacancy.</p>`;
    document.getElementById('close-ghost').onclick=()=>{selected=null;ghost.hidden=true;draw();canvas.focus();};
  }
  function ghostSVG(b,points){
    const assignmentNote=points.length?'':'<p class="unassigned-note">No households assigned.<br>This does not establish vacancy.</p>';
    const W=b.w,D=b.d,H=b.h,cols=Math.max(1,Math.ceil(Math.sqrt(points.length*W/D))),rows=Math.max(1,Math.ceil(points.length/cols));
    const cells=points.map((p,i)=>({x:(i%cols+.15)*W/cols,y:(Math.floor(i/cols)+.15)*D/rows,z:H*.12,w:W/cols*.7,d:D/rows*.7,h:H*.5,p}));
    const extent=(W+D)*.72,scale=Math.min(220/Math.max(extent,1),200/(H+(W+D)*.35));
    const project=(x,y,z)=>[130+(x-y-(W-D)/2)*.72*scale,225+((x+y-(W+D))*.35-z)*scale];
    const poly=(vs,fill,opacity=1)=>`<polygon points="${vs.map(v=>project(...v).join(',')).join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="#647687" stroke-width=".7"/>`;
    const box=(x,y,z,w,d,h,color,opacity)=>poly([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],color,opacity)+poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],color,opacity)+poly([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],color,opacity);
    const edges=[[[0,0,0],[W,0,0],[W,D,0],[0,D,0],[0,0,0]],[[0,0,H],[W,0,H],[W,D,H],[0,D,H],[0,0,H]],...[[0,0],[W,0],[W,D],[0,D]].map(([x,y])=>[[x,y,0],[x,y,H]])];
    return `<svg viewBox="0 0 260 250" role="img" aria-label="Ghosted parcel ${b.id} with household blocks"><title>Parcel ${b.id}: ${b.floors} floors, ${b.h} meters</title>${box(0,0,0,W,D,H,'#d6e1ea',.12)}${cells.sort((a,b)=>a.x+a.y-b.x-b.y).map(c=>box(c.x,c.y,c.z,c.w,c.d,c.h,c.p.cohort==='original'?'#b2ef35':'#368bfa',c.p.weight*.9)).join('')}${edges.map(vs=>`<polyline points="${vs.map(v=>project(...v).join(',')).join(' ')}" fill="none" stroke="#6d8193" stroke-width="1.2"/>`).join('')}<text x="130" y="245" text-anchor="middle" font-size="11" fill="#536473">${b.id} · ${b.floors} floors · ${b.h} m</text></svg>${assignmentNote}`;
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected){selected=null;draw();}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!graphs.hidden)toggleGraphs(false);});
  function renderGraphs(){
    if(graphs.hidden||!snapshots)return;
    const metric=document.getElementById('graph-metric').value;
    const percent=['retention','occupancy','newcomerShare','burdened'].includes(metric);
    const money=['rent','apartmentPrice'].includes(metric);
    const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
    const format=n=>money?'$'+Math.round(n).toLocaleString('en-US'):number(n)+(percent?'%':'');
    const definitions=metric==='households'?[['Original households','original','#b2ef35'],['Newcomers','newcomers','#368bfa'],['Vacant units','vacant','#aeb9c5']]:[[document.getElementById('graph-metric').selectedOptions[0].textContent,metric,'#708aa7']];
    const value=(s,key)=>key==='vacant'?Math.max(0,s.units-s.occupied):s[key];
    const max=percent?100:Math.max(1,...definitions.flatMap(([,key])=>[value(snapshots.baseline,key),value(snapshots.scenario,key)]))*1.1;
    const units={households:'Households / units',rent:'Nominal $ / month',apartmentPrice:'Nominal $ / unit · illustrative valuation',retention:'% of the initial 800 households',occupancy:'% of available housing units',newcomerShare:'% of occupied households',burdened:'% of occupied households · rent exceeds 30% of income + support',units:'Completed housing units',waiting:'Households seeking a unit'};
    graphs.querySelector('.graph-context').textContent=`Year ${snapshots.scenario.year.toFixed(1)} · ${units[metric]}`;
    graphs.querySelector('.graph-content').innerHTML=definitions.map(([label,key,color])=>`<section class="bar-group"><h3>${label}</h3>${['baseline','scenario'].map(side=>{const n=value(snapshots[side],key);return `<div class="bar-row" data-side="${side}" data-metric="${key}" data-value="${n}"><span>${side==='baseline'?'No policy':'Your scenario'}</span><strong>${format(n)}</strong><div class="bar-track"><i style="width:${Math.min(100,Math.max(0,n/max*100))}%;background:${color};${side==='baseline'?'opacity:.55':''}"></i></div></div>`;}).join('')}</section>`).join('')+`<div class="bar-axis"><span>0</span><span>${format(max)}</span></div>`;
  }
})();
