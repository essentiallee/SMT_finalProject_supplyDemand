/* Spatial interpretation of monthly cohort totals. Never writes to the simulation. */
(function(root) {
  'use strict';
  const EPS = 1e-11;
  const hash = n => { const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v); };

  // One ledger per run. Forward playback processes changes only; rewind deterministically
  // rebuilds from month zero. Apartment IDs are independent of camera drawing order.
  function placement(run,metadata) {
    let month, current, homes, vacancies, head, cohorts, cached;
    function reset() {
      month=-1;
      current=null;
      homes=new Map();
      vacancies=[];
      head=0;
      cohorts=['original','new'].flatMap(cohort=>metadata.incomes.map((_,band)=>({
        cohort,band,leases:[],count:0
      })));
      cached=null;
    }
    reset();

    function addCapacity() {
      const openings=[];
      const stock=[...current.buildings].sort((a,b)=>a.id.localeCompare(b.id));
      for (const b of stock) {
        let home=homes.get(b.id);
        if (!home) {
          home={seed:homes.size+1,units:0,floors:0,slots:[]};
          homes.set(b.id,home);
        }
        const gain=b.units-home.units;
        if(gain<=EPS)continue;
        // Give each delivery its own floor range. A fractional last slot represents
        // a fractional unit equivalent, not an extra full apartment.
        const n=Math.ceil(gain-EPS);
        for(let i=0;i<n;i++){
          const index=home.slots.length;
          const slot={
            id:b.id+':'+index,buildingId:b.id,capacity:Math.min(1,gain-i),
            bottom:home.floors,top:b.floors,index:i,batchSize:n,
            seed:home.seed+index*1009
          };
          home.slots.push(slot);
          openings.push({slot,free:slot.capacity});
        }
        home.units=b.units;
        home.floors=b.floors;
      }
      // Stable shuffled order within each delivery, so no block is filled first by default.
      openings.sort((a,b)=>hash(a.slot.seed)-hash(b.slot.seed));
      vacancies.push(...openings);
    }

    function advance() {
      const previous=current;
      current=run.at(++month/12);
      if(!previous||previous.units!==current.units)addCapacity();
      // The model exposes net changes per band, not named residents. Release space
      // from the end of each band's allocation without moving any other occupants.
      for(const c of cohorts){
        const counts=c.cohort==='original'?current.originalByBand:current.newcomersByBand;
        c.target=counts[c.band];
        let loss=c.count-c.target;
        while(loss>EPS){
          const lease=c.leases.at(-1);
          const free=Math.min(loss,lease.weight);
          vacancies.push({slot:lease.slot,free});
          loss-=free;
          lease.weight-=free;
          if(lease.weight<EPS)c.leases.pop();
        }
      }
      // Fill the oldest vacancies first, including completed extensions. Accommodate
      // fractional weights exactly rather than rounding each income band separately.
      for(const c of cohorts){
        let gain=c.target-c.count;
        while(gain>EPS){
          const open=vacancies[head];
          if(!open){
            if(gain<1e-7)break;
            throw new Error('Insufficient unit capacity at month '+month);
          }
          const weight=Math.min(gain,open.free);
          c.leases.push({slot:open.slot,weight});
          gain-=weight;
          open.free-=weight;
          if(open.free<EPS)head++;
        }
        c.count=c.target;
      }
      cached=null;
    }

    function snapshot(){
      const buildings=new Map();
      const slots=new Map();
      const points=[];
      const growth=(1+metadata.incomeGrowth)**current.year;
      for(const b of current.buildings){
        const units=homes.get(b.id).slots.map(slot=>{
          const unit={...slot,original:0,newcomers:0,vacant:slot.capacity};
          slots.set(unit.id,unit);
          return unit;
        });
        buildings.set(b.id,{b,units,original:0,newcomers:0,vacant:b.units,total:0,share:null});
      }
      for(const {cohort,band,leases} of cohorts){
        const key=cohort==='original'?'original':'newcomers';
        const income=metadata.incomes[band]*growth;
        // Several admissions can fill the same fractional slot. Draw them once
        // per band so overlapping AMI points don't distort their opacity.
        const weights=new Map();
        for(const {slot,weight} of leases)weights.set(slot,(weights.get(slot)||0)+weight);
        for(const [slot,weight] of weights){
          const unit=slots.get(slot.id), home=buildings.get(slot.buildingId);
          const {b}=home;
          unit[key]+=weight;
          unit.vacant=Math.max(0,unit.vacant-weight);
          home[key]+=weight;
          points.push({id:slot.id,buildingId:b.id,cohort,band,weight,income,
            ami:100*metadata.incomes[band]/metadata.referenceAMI,
            x:b.x+b.w*(.1+.8*hash(slot.seed+193)),
            y:b.y+b.d*(.1+.8*hash(slot.seed+791))});
        }
      }
      for(const home of buildings.values()){
        home.total=home.original+home.newcomers;
        home.vacant=Math.max(0,home.b.units-home.total);
        home.share=home.total>EPS?home.newcomers/home.total:null;
      }
      return {buildings,points};
    }
    return year=>{
      const target=Math.max(0,Math.min(run.history.length-1,Math.round(year*12)));
      if(target<month)reset();
      while(month<target)advance();
      return cached??=snapshot();
    };
  }
  function color(share,shade=1) {
    if(share===null)return `rgb(${[207,214,221].map(c=>Math.round(c*shade)).join(',')})`;
    const t=Math.max(0,Math.min(1,share));
    return `rgb(${[178,239,53].map((c,i)=>Math.round((c+([54,139,250][i]-c)*t)*shade)).join(',')})`;
  }
  const api={placement,color};if(typeof module!=='undefined')module.exports=api;else root.TenantPoints=api;
})(globalThis);
