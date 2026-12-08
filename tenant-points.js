/* Stable illustrative household locations, not observed addresses or individual agents. */
(function(root) {
  'use strict';
  const hash = n => { const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v); };
  function points(snapshot,buildings,metadata) {
    if(!snapshot || !buildings.length) return [];
    const result=[];
    // Enumerate the actual original lots; stable even when parcels are merged
    // or the renderer depth-sorts its building array.
    const lots=buildings.flatMap(b=>{const [block,row,start]=b.id.split('-');return Array.from({length:b.count},(_,i)=>({b,key:`${block}-${row}-${Number(start)+i}`}));}).sort((a,b)=>a.key.localeCompare(b.key,undefined,{numeric:true}));
    for(const [cohort,counts] of [['original',snapshot.originalByBand],['new',snapshot.newcomersByBand]]) {
      counts.forEach((count,band) => {
        // Last point has fractional opacity: visual weights equal exact cohort counts.
        for(let i=0;i<Math.ceil(count);i++) {
          const seed=band*100003+i*17+(cohort==='original'?7:900001);
          const b=lots[Math.floor(hash(seed)*lots.length)].b;
          const x=b.x+b.w*(.12+.76*hash(seed+1)),y=b.y+b.d*(.12+.76*hash(seed+2));
          const nominalIncome=metadata.incomes[band]*(1+metadata.incomeGrowth)**snapshot.year;
          const referenceAMI=metadata.referenceAMI*(1+metadata.incomeGrowth)**snapshot.year;
          result.push({id:`${cohort}-${band}-${i}`,buildingId:b.id,cohort,band,x,y,buildingZ:2+hash(seed+3)*Math.max(1,b.h-3),
            ami:nominalIncome/referenceAMI*100,income:nominalIncome,weight:Math.min(1,count-i)});
        }
      });
    }
    return result;
  }
  function composition(points,buildings) {
    const result=new Map(buildings.map(b=>[b.id,{original:0,newcomers:0,total:0,share:null}]));
    for(const p of points){const mix=result.get(p.buildingId);if(!mix)continue;mix[p.cohort==='original'?'original':'newcomers']+=p.weight;mix.total+=p.weight;}
    for(const mix of result.values())if(mix.total>0)mix.share=mix.newcomers/mix.total;
    return result;
  }
  function color(share,shade=1) {
    if(share===null)return `rgb(${[207,214,221].map(c=>Math.round(c*shade)).join(',')})`;
    const t=Math.max(0,Math.min(1,share));
    return `rgb(${[178,239,53].map((c,i)=>Math.round((c+([54,139,250][i]-c)*t)*shade)).join(',')})`;
  }
  const api={points,composition,color};if(typeof module!=='undefined')module.exports=api;else root.TenantPoints=api;
})(globalThis);
