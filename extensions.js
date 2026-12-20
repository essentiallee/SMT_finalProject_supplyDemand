'use strict';
// Geometry and household histories share a single ledger of permits and deliveries.
const Extensions = (() => {
  const spatial = typeof module === 'undefined' ? SpatialModel : require('./geometry-model.js');
  const housing = typeof module === 'undefined' ? HousingModel : require('./housing-model.js');
  const defaults = Object.freeze({
    trigger:90, threshold:3500, chance:10, cap:25, lag:3, density:20,
    height:12, far:8, lots:1, interest:5, affordable:0, ami:80, subsidy:0,
    land:0, labor:0, materials:0, ltv:80, mortgage:30, tax:0
  });
   function floorLimit(p){return Math.min(p.height,Math.floor(p.far/.7));}
  function expansion(b,p){
    const floors=Math.max(b.floors,Math.min(floorLimit(p),b.floors+Math.ceil(b.floors*p.density/100)));
    return {floors,added:b.units*Math.min(p.density/100,(floors-b.floors)/b.floors),
      floorArea:b.footprint*(floors-b.floors)};
  }
  function draw(year,index) {
    let n = Math.imul(year,0x9e3779b1) ^ Math.imul(index+1,0x85ebca6b);
    n = Math.imul(n^(n>>>16),0x7feb352d);
    n = Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }

  function simulate(settings={},conditions={}) {
    const p={...defaults,...settings};
    const config={...housing.defaults,...conditions};
    const layout={...spatial.layout,...conditions.layout};
    const stock=spatial.build({},layout);
    const base=spatial.measure(stock);
    const initialOccupied=config.units*config.occupancy;
    let cumulative=0,assigned=0;
    const buildings=stock.map(b=>{
      cumulative+=config.units*b.floors*b.footprint/base.area;
      const total=Math.round(cumulative);
      const units=total-assigned;
      assigned=total;
      return {...b,units,added:0,protectedUnits:0};
    });
    const ceiling=floorLimit(p);
    const groups=[];
    // A merged permit shares a draw, not a footprint. Never pool across streets.
    for(let row=0;row<buildings.length;row+=layout.lotColumns) {
      for(let i=row;i<row+layout.lotColumns;i+=p.lots) groups.push(buildings.slice(i,Math.min(i+p.lots,row+layout.lotColumns)));
    }
    const finance={loanToValue:p.ltv/100,loanYears:p.mortgage,annualTax:p.tax};
    const hasProjectCosts=p.land+p.labor+p.materials>0;
    const ledger=[buildings.slice()];
    const pending=new Map();
    const limit=Math.floor(buildings.length*p.cap/100);
    let approved=0, deliveredUnits=0, completed=0, triggerStatus=null, extended=0, protectedUnits=0, area=base.area;
    const plan={
      get protectedUnits(){return protectedUnits;},
      amiTarget:p.ami/100,
      stats:()=>({extended,approved,completed,deliveredUnits,triggerStatus,pending:pending.size,protectedUnits,area}),
      step(year,snapshot){
        approved=0;
        completed=0;
        let delivered=0;
        triggerStatus={occupancy:snapshot.occupancy>=p.trigger,rent:snapshot.effectiveRent>=p.threshold};
        if(p.enabled && p.density>0 && (snapshot.occupancy>=p.trigger || snapshot.effectiveRent>=p.threshold)) {
          let projectValue=0;
          if(hasProjectCosts){
            const projectRent=snapshot.rent+(Math.min(snapshot.rent,snapshot.protectedRent)-snapshot.rent)*p.affordable/100;
            projectValue=housing.apartmentValuation(projectRent,snapshot.occupancy/100,p.interest,finance).apartmentPrice;
          }
          const candidates=groups.map(group=>({
            group:group.filter(b=>{
              if(!b.units||b.floors>=ceiling||pending.has(b.id))return false;
              if(!hasProjectCosts)return true;
              const {added,floorArea}=expansion(b,p);
              return added>0 && projectValue*added>=p.land*added+(p.labor+p.materials)*floorArea;
            }),
            score:draw(year,buildings.indexOf(group[0]))
          })).filter(x=>x.group.length && x.score<p.chance/100).sort((a,b)=>a.score-b.score);
          for(const {group} of candidates){
            if(approved+group.length>limit)continue;
            for(const b of group)pending.set(b.id,year+p.lag);
            approved+=group.length;
          }
        }
        for(let i=0;i<buildings.length;i++){
          const b=buildings[i];
          if(pending.get(b.id)!==year) continue;
          pending.delete(b.id);
          completed++;
          const {floors,added,floorArea}=expansion(b,p);
          // Fractional unit equivalents avoid rounding every small extension up.
          const reserved=added*p.affordable/100;
          delivered+=added;
          protectedUnits+=reserved;
          area+=floorArea;
          if(!b.added)extended++;
          buildings[i]={...b,completedYear:year,floors,h:3*floors,units:b.units+added,added:b.added+added,
            protectedUnits:b.protectedUnits+reserved};
        }
        deliveredUnits+=delivered;
        ledger.push(buildings.slice());
        return delivered;
      }
    };
    const history=housing.simulate(p,{...config,plan,...finance});
    function at(year) {
      const month=Math.max(0,Math.min(240,Math.round(year*12)));
      const s=history[month];
      return {...s,buildings:ledger[Math.floor(month/12)],far:s.area/base.land,
        vacant:Math.max(0,s.units-s.occupied),exits:initialOccupied-s.original};
    }
    return {history,at,layout};
  }
  return {defaults,simulate,floorLimit,expansion};
})();
if(typeof module!=='undefined')module.exports=Extensions;
