'use strict';
// Presentation only. The simulator still uses continuous weights for rents,
// probabilities, affordability, construction and every percentage.
const DisplayCounts = (() => {
  const sum = values => values.reduce((a,b)=>a+b,0);

  // Balance the category counts to a known total, rather than rounding each
  // independently. For original tenants, never put a departure back in a band.
  function distribute(values,total,limits=values.map(Math.ceil)){
    const counts=values.map((v,i)=>Math.min(Math.floor(v),limits[i]));
    let remaining=total-sum(counts);
    while(remaining>0){
      let best=-1;
      for(let i=0;i<values.length;i++){
        if(counts[i]>=limits[i])continue;
        if(best<0 || values[i]-counts[i]>values[best]-counts[best])best=i;
      }
      if(best<0)throw new Error('Display count exceeds available capacity');
      counts[best]++;
      remaining--;
    }
    return counts;
  }

  function totals(s){
    const units=Math.round(s.units), occupied=Math.min(units,Math.round(s.occupied));
    const original=Math.min(occupied,Math.round(s.original));
    return {units,occupied,original,newcomers:occupied-original,vacant:units-occupied,
      exits:Math.round(s.original+s.exits)-original,waiting:Math.round(s.waiting),
      protectedUnits:Math.round(s.protectedUnits)};
  }

  // Assign only this delivery's new units. Rounding a later extension should
  // never move previously displayed capacity from one building to another.
  function delivery(stock,last,previous,total){
    if(!last)return stock.map(b=>({...b}));
    const gain=stock.map((b,i)=>b.units-last[i].units);
    const delta=total-sum(previous.map(b=>b.units));
    const added=distribute(gain,delta);
    return stock.map((b,i)=>({...b,units:previous[i].units+added[i],
      added:previous[i].added+added[i]}));
  }

  function forRun(run){
    // Build on demand: workflow edits need only the totals, not a replay.
    const frames=[];
    let lastStock;
    function at(year){
      const target=Math.max(0,Math.min(run.history.length-1,Math.round(year*12)));
      while(frames.length<=target){
        const raw=run.at(frames.length/12);
        const previous=frames.at(-1);
        const counts=totals(raw);
        const buildings=raw.buildings===lastStock ? previous.buildings :
          delivery(raw.buildings,lastStock,previous?.buildings,counts.units);
        lastStock=raw.buildings;
        const originalByBand=distribute(raw.originalByBand,counts.original,previous?.originalByBand);
        const newcomersByBand=distribute(raw.newcomersByBand,counts.newcomers);
        frames.push({...raw,...counts,buildings,originalByBand,newcomersByBand});
      }
      return frames[target];
    }
    return {history:run.history,at};
  }
  // A schematic stack, independent of lease order. Keep the original
  // capacity at the dashed roof and give each cube row a single color.
  function cubeRows({b,original,newcomers},originalFloors){
    const height=2*b.floors;
    const roof=2*originalFloors;
    const starting=b.units-b.added;
    const boundary=count=>count===0?0:Math.round(count<=starting
      ? roof*count/starting
      : roof+(height-roof)*(count-starting)/b.added);
    const lime=boundary(original),blue=boundary(original+newcomers);
    const rows=Array(height).fill('vacant').fill('original',0,lime).fill('newcomers',lime,blue);
    // An extension that rounded to zero extra units is only an outline.
    if(!b.added)rows.fill('shell',roof);
    return rows;
  }
  return {forRun,totals,cubeRows};
})();
if(typeof module!=='undefined')module.exports=DisplayCounts;
