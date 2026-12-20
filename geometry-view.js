'use strict';
const city=(()=>{
 const el=id=>document.getElementById(id);
 const canvas=el('city'),ctx=canvas.getContext('2d'),ghost=el('ghost');
 let results,angle=-.65,zoom=1,selected=null,hits=[],cloud=false,comparing=false;
 let showOriginal=true,showNew=true,drag=null;
 const layers={}, layouts={}, placements=new WeakMap();
 function render(next,runs){
   results=next;
   for(const [side,run] of Object.entries(runs)){
     if(!placements.has(run))placements.set(run,TenantPoints.placement(DisplayCounts.forRun(run),HousingModel.metadata));
     layouts[side]=run.layout;
     layers[side]=placements.get(run)(results[side].year);
   }
   if(selected&&!layers.scenario.buildings.has(selected))selected=null;
   draw();
 }
 function draw(){
   if(!results||!canvas.clientWidth)return;
   const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
   const vertical=comparing&&w<h*1.3;
   const width=comparing&&!vertical?w/2:w,height=vertical?h/2:h;
   el('labels').hidden=!comparing;
   el('labels').classList.toggle('vertical',vertical);
   el('cohorts').hidden=!cloud;
   el('stage').classList.toggle('cloud',cloud);
   const mix=el('building-color').value==='tenants';
   const changes=new Map();
   const baselineBuildings=layers.baseline.buildings;
   for(const current of layers.scenario.buildings.values()){
     const prior=baselineBuildings.get(current.b.id);
     if(!prior)continue;
     const built=current.b.floors>prior.b.floors;
     const occupancyDelta=Math.abs((current.b.units?current.total/current.b.units:0)-(prior.b.units?prior.total/prior.b.units:0));
     const mixDelta=current.share!==null&&prior.share!==null?Math.abs(current.share-prior.share):0;
     const effect=occupancyDelta>=.15||mixDelta>=.15||current.b.protectedUnits>prior.b.protectedUnits;
     if(built||effect)changes.set(current.b.id,built?'construction':'effect');
   }
   const labels=new Set(changes.values());
   el('completion-key').hidden=!labels.size;
   el('completion-key').innerHTML=[labels.has('construction')?'<span class="change-construction">Added floors</span>':'',labels.has('effect')?'<span class="change-effect">Household or affordability change</span>':''].join('');
   el('keyA').textContent=mix?'Original':'0%';
   el('keyB').textContent=mix?'New tenants':'50%+ reserved';
   el('composition').classList.toggle('affordable',!mix);
   el('guide').textContent=cloud?'Height = income as % of regional AMI · 1 point per displayed household':'Drag to rotate · Scroll to zoom · Select a building to inspect';
   if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
     canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   }
   ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
   hits=[];
   for(const side of comparing?['baseline','scenario']:['scenario']){
     const dx=side==='scenario'&&comparing&&!vertical?width:0,dy=side==='scenario'&&vertical?height:0;
     ctx.save();ctx.setTransform(dpr,0,0,dpr,dx*dpr,dy*dpr);
     ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
     drawScene(side,width,height,dx,dy,mix,changes);
     ctx.restore();
   }
   const s=results.scenario;
   el('composition-counts').innerHTML='<div class="row"><h3>Household composition</h3><small>Scenario</small></div>'+
     '<div class="stack">'+['original','newcomers','vacant'].map(k=>'<i style="width:'+100*s[k]/s.units+'%"></i>').join('')+'</div>'+
     '<div class="row compositionLabels">'+['Original','New','Vacant'].map((label,i)=>'<span>'+label+' <b>'+num([s.original,s.newcomers,s.vacant][i])+'</b></span>').join('')+'</div>';
   inspect();
 }
 function drawScene(side,W,H,dx,dy,mix,changes){
   const snapshot=results[side],bs=[...snapshot.buildings];
   const {rows,columns,blockWidth,blockDepth,street}=layouts[side];
   const strideX=blockWidth+street,strideY=blockDepth+street;
   const extentX=columns*strideX-street,extentY=rows*strideY-street;
   const size=Math.max(.60,extentX/340,extentY/280);
   const scale=Math.max(.02,Math.min(W/((cloud?570:528)*size),H/((cloud?550:318)*size)))*zoom;
   const co=Math.cos(angle),si=Math.sin(angle);
   const project=(x,y,z=0)=>{x-=extentX/2;y-=extentY/2;return [W/2+(x*co-y*si)*scale,H*.5+((cloud?89:10)+(x*si+y*co)*.52-z)*scale];};
    function poly(vertices, color, b, unassigned=false, roof=false) {
      const points = vertices.map(v => project(...v));
      ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath();
      const change=roof&&side==='scenario'&&changes.get(b?.id);
      const outline=change==='construction'?'#8a6da3':change==='effect'?'#5e876f':null;
      ctx.fillStyle=color; ctx.fill();
      ctx.strokeStyle=outline||(b?.id===selected?'#606060':unassigned?'#757575':'#66666688');
      ctx.lineWidth=b?.id===selected?1.8:outline?1.5:unassigned?.9:.45;
      ctx.stroke();
      if (b) hits.push({points:points.map(([x,y])=>[x+dx,y+dy]),b});
    }
    const ground=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
    poly(ground(-16,-16,extentX+32,extentY+32),'#c4c4c4');
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      poly(ground(x*strideX-3,y*strideY-3,blockWidth+6,blockDepth+6),'#dcdcdc');
    }

    const {points:all,buildings:composition}=layers[side];
    bs.sort((a,b) => ((a.x+a.w/2)*si+(a.y+a.d/2)*co)-((b.x+b.w/2)*si+(b.y+b.d/2)*co));
    if(!cloud)for(const {x,y,w,d,h} of bs){
      const shadow=h*.24;
      poly([[x,y],[x+w,y],[x+w+shadow,y+shadow*.5],[x+w+shadow,y+d+shadow*.5],[x+shadow,y+d+shadow*.5],[x,y+d]],'#30303023');
    }
    for(const b of bs){
      const {x,y,w,d,h}=b;
      const fill=(shade=1)=>mix?TenantPoints.color(composition.get(b.id).share,shade):SpatialModel.color(b.units?2*b.protectedUnits/b.units:0,shade);
      const unassigned=mix&&composition.get(b.id).share===null;
      if(cloud) { poly([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],fill(),b,unassigned); continue; }
      const faces = [ [[x,y,0],[x+w,y,0],[x+w,y,h],[x,y,h]], [[x+w,y,0],[x+w,y+d,0],[x+w,y+d,h],[x+w,y,h]], [[x+w,y+d,0],[x,y+d,0],[x,y+d,h],[x+w,y+d,h]], [[x,y+d,0],[x,y,0],[x,y,h],[x,y+d,h]] ];
      // Visible Y face is determined by cos(angle), X face by sin(angle).
      // Swapping these tests renders back faces and makes the boxes look broken.
      poly(co < 0 ? faces[0] : faces[2], fill(.75), b,unassigned);
      poly(si > 0 ? faces[1] : faces[3], fill(.90), b,unassigned);
      poly([[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]], fill(), b,unassigned,true);
      // Draw only exposed seams rather than thousands of hidden boxes.
      // 3 x 12 cells per floor follows the footprint's 1:4 proportions.
      if(scale>.66){
        const a=co<0?y:y+d,bx=si>0?x+w:x;
        const columns=scale<1.15?2:3;
        const line=(v,end)=>{ctx.moveTo(...project(...v));ctx.lineTo(...project(...end));};
        ctx.beginPath();
        for(let z=3;z<h;z+=3){
          line([x,a,z],[x+w,a,z]);line([bx,y,z],[bx,y+d,z]);
        }
        for(let i=1;i<columns;i++){
          const u=x+w*i/columns;
          line([u,a,0],[u,a,h]);line([u,y,h],[u,y+d,h]);
        }
        for(let i=1;i<4*columns;i++){
          const v=y+d*i/(4*columns);
          line([bx,v,0],[bx,v,h]);line([x,v,h],[x+w,v,h]);
        }
        ctx.strokeStyle=scale<1?'#30303024':'#30303040';
        ctx.lineWidth=Math.min(.85,.35+scale*.13);
        ctx.stroke();
        if(scale>=1.25){
          ctx.save();ctx.translate(0,.65);
          ctx.strokeStyle='#ffffff47';ctx.lineWidth=.5;ctx.stroke();ctx.restore();
        }
      }
    }
    if(snapshot) {
      const visible=cloud?all.filter(p=>(p.cohort==='original'?showOriginal:showNew)):[];
      const sorted=visible.map(p=>({...p,screen:project(p.x,p.y,p.ami*1.45)})).sort((a,b)=>a.screen[1]-b.screen[1]);

      for(const p of sorted) {
        const [px,py]=p.screen;
        ctx.globalAlpha=p.weight*.88;ctx.beginPath();ctx.arc(px,py,Math.max(1.5,2.8*Math.sqrt(scale)),0,Math.PI*2);
        ctx.fillStyle=p.cohort==='original'?'#ffffff':'#151515';ctx.fill();ctx.strokeStyle=p.cohort==='original'?'#666666':'#050505';ctx.lineWidth=.45;ctx.stroke();

      }
      ctx.globalAlpha=1;
      if(cloud) {
        const origin=project(-30,-25,0), top=project(-30,-25,190*1.45);
        ctx.strokeStyle='#7b8490';ctx.fillStyle='#59636f';ctx.lineWidth=1;ctx.font='10px monospace';ctx.beginPath();ctx.moveTo(...origin);ctx.lineTo(...top);ctx.stroke();
        [0,30,50,80,120,165].forEach(t=>{const [x,y]=project(-30,-25,t*1.45);ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.stroke();ctx.fillText(`${t}%`,x+7,y+3);});
        ctx.fillText('AMI %',top[0]-4,top[1]-9);
      }

    }
  }
  function inspect(){
    ghost.hidden=!selected;
    if(!selected)return;
    el('address').textContent='Building '+selected;
    const sides=comparing?['baseline','scenario']:['scenario'];
    const tallest=Math.max(...sides.map(side=>layers[side].buildings.get(selected).b.floors));
    const originalFloors=layers.baseline.buildings.get(selected).b.floors;
    el('ghostContent').innerHTML=sides.map(side=>{
      const home=layers[side].buildings.get(selected);
      const {b}=home;
      const label=side==='baseline'?'No policy':'Scenario';
      const counts=[['original','Original'],['newcomers','New'],['vacant','Vacant']];
      return `<section data-side="${side}">
        <h3>${label}</h3>
        ${ghostSVG(home,tallest,originalFloors,side)}
        <div class="capacity">${b.floors} floors · ${num(b.units)} ${b.units===1?'unit':'units'}</div>
        <dl>${counts.map(([k,name])=>`<dt class="${k}">${name}</dt><dd>${num(home[k])}</dd>`).join('')}</dl>
        <div class="addition">${b.added?'+'+num(b.added)+(b.added===1?' unit':' units'):b.floors>originalFloors?'Extended · no whole unit added':'No extension'}</div>
      </section>`;
    }).join('');
    el('roofKey').hidden=tallest===originalFloors;
  }

  function ghostSVG(home,tallest,originalFloors,side){
    const {b}=home;
    const rows=DisplayCounts.cubeRows(home,originalFloors);
    const nx=7,ny=4,nz=rows.length;
    const pitch=Math.min(17,207/(2*tallest+.4*(nx+ny)));
    const x0=106-(nx-ny)*pitch*.45;
    const y0=224-(nx+ny)*pitch*.4;
    const point=(i,j,k)=>[x0+(i-j)*pitch*.9,y0+((i+j)*.4-k)*pitch];
    const coords=(...args)=>point(...args).map(v=>v.toFixed(2)).join(' ');
    const palette={
      original:['#e5e5e5','#dedede','#c9c9c9'],
      newcomers:['#666666','#565656','#454545'],
      vacant:['#c9c9c9','#b8b8b8','#9a9a9a'],
      shell:['none','none','none']
    };
    const symbols=Object.entries(palette).map(([key,[top,left,right]])=>
      `<g id="cube-${side}-${key}" stroke="#273a42" stroke-opacity=".28" stroke-width=".05" stroke-linejoin="round">
        <path fill="${left}" d="M-.9 0L0 .4V1.4L-.9 1Z"/>
        <path fill="${right}" d="M.9 0L0 .4V1.4L.9 1Z"/>
        <path fill="${top}" d="M0 -.4L.9 0 0 .4 -.9 0Z"/>
      </g>`).join('');
    const cubes=[];
    for(let z=0;z<nz;z++){
      const key=rows[z];
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
        // Skip interior cubes occluded by the three visible faces.
        if(i<nx-1 && j<ny-1 && z<nz-1)continue;
        cubes.push(`<use href="#cube-${side}-${key}" transform="translate(${coords(i+.5,j+.5,z+1)}) scale(${(pitch*.92).toFixed(2)})"/>`);
      }
    }
    const rim=z=>`M${coords(0,0,z)}L${coords(nx,0,z)} ${coords(nx,ny,z)} ${coords(0,ny,z)}Z`;
    const roof=originalFloors*2;
    const outline=nz>roof?`<path d="M${coords(-.5,ny,roof)}L${coords(nx,ny,roof)} ${coords(nx,-.5,roof)}" stroke="#212b2c" stroke-width="1.7" stroke-dasharray="4 3" fill="none"/>`:'';
    return `<svg viewBox="0 0 212 233" role="img" aria-label="Building ${b.id}, ${b.floors} floors, ${b.units} units">
      <defs>${symbols}</defs>
      <path d="${rim(0)}${rim(nz)}" fill="#dce5e6" opacity=".45"/>
      <path d="M${coords(0,ny,0)}L${coords(0,ny,nz)} M${coords(nx,0,0)}L${coords(nx,0,nz)}" stroke="#a1aead" stroke-width=".8"/>
      ${cubes.join('')}${outline}
    </svg>`;
  }


  const rotate=d=>{angle+=d;draw();},magnify=d=>{zoom=Math.max(.5,Math.min(3,zoom*d));draw();};
  function select(id){
    selected=id;draw();(id?el('close'):canvas).focus({preventScroll:true});
  }
  el('close').onclick=()=>select(null);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&selected&&canvas.clientWidth)select(null);
  });
  el('rotate-left').onclick=()=>rotate(-.25);el('rotate-right').onclick=()=>rotate(.25);
  el('zoom-in').onclick=()=>magnify(1.15);el('zoom-out').onclick=()=>magnify(1/1.15);
  el('fit').onclick=()=>{angle=-.65;zoom=1;selected=null;draw();};
  el('building-color').onchange=draw;
  el('compare').onclick=e=>{comparing=!comparing;e.currentTarget.ariaPressed=String(comparing);draw();};
  el('original').onclick=e=>{showOriginal=!showOriginal;e.currentTarget.ariaPressed=String(showOriginal);draw();};
  el('new').onclick=e=>{showNew=!showNew;e.currentTarget.ariaPressed=String(showNew);draw();};
  canvas.onpointerdown = e => { if(e.button!==0)return; drag={x:e.clientX,y:e.clientY,last:e.clientX,moved:false}; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if(!drag)return; drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5; angle+=(e.clientX-drag.last)*.008;drag.last=e.clientX;draw(); };
  const inside = (p,vs) => { let yes=false;for(let i=0,j=vs.length-1;i<vs.length;j=i++){const a=vs[i],b=vs[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes; };
  canvas.onpointerup = e => { if(drag&&!drag.moved){const r=canvas.getBoundingClientRect(); const px=e.clientX-r.left,py=e.clientY-r.top;

    const picked=hits.findLast(f=>inside([px,py],f.points));select(picked?.b.id??null);
    }drag=null;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = ()=>{drag=null;};
  canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.onkeydown = e => {
    if(e.key==='Enter'){
      e.preventDefault();
      select(results.scenario.buildings[0].id);
    }else if(['ArrowLeft','ArrowRight','+','-'].includes(e.key)){
      e.preventDefault();
      if(e.key.startsWith('Arrow'))rotate(e.key==='ArrowLeft'?-.15:.15);
      else magnify(e.key==='+'?1.1:1/1.1);
    }
  };

  new ResizeObserver(draw).observe(canvas);
  return {render};
})();
