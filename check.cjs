const assert = require('node:assert/strict');
const {build,measure} = require('./geometry-model.js');
const base = build();
assert.equal(base.length,180);
assert.equal(measure(base).land,72000);
assert.deepEqual(build(),base,'Seeded heights must remain stable');
assert.ok(new Set(base.map(b=>b.floors)).size>=7,'Height distribution should be varied');
for(let lots=1;lots<=5;lots++) for(const height of [3,12,30]) for(const coverage of [25,70,90]) for(const far of [1,8,15]) {
  const bs=build({lots,height,coverage,far}),m=measure(bs);
  assert.equal(m.land,72000);
  assert.equal(bs.length,18*Math.ceil(10/lots));
  assert.ok(m.far<=far+1e-9);
  for(const b of bs){assert.ok(b.floors<=height);assert.equal(b.h,b.floors*3);assert.ok(b.w>0&&b.d>0);assert.ok(Math.abs(b.w*b.d-b.footprint)<1e-7);}
}
assert.deepEqual(build({interest:10,subsidy:40}),base,'Economic policies must not silently change geometry');
assert.ok(measure(build({height:3})).area<measure(base).area);
assert.ok(measure(build({far:1})).area<measure(base).area);
assert.ok(Math.abs(measure(build({coverage:50})).open-50)<1e-9);
console.log('Passed: 405 policy combinations, FAR and height constraints, parcel counts, land conservation, economic isolation.');
const Housing=require('./housing-model.js'),Tenants=require('./tenant-points.js');
const Extensions=require('./extensions.js');
const DisplayCounts=require('./display-counts.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const cases=[{}, {enabled:true},{enabled:true,affordable:20,subsidy:10},
  {enabled:true,chance:0},{enabled:true,trigger:0,chance:100,cap:100,lag:0,density:100,height:30,far:15},
  ...[1,2,3,4,5].map(lots=>({enabled:true,lots,density:35,lag:1,affordable:40,subsidy:25}))
];
let start, extensionOccupied=false, extensionVacant=false;
for(const policy of cases){
  const run=Extensions.simulate(policy);
  const before=JSON.stringify(run.history);
  const place=Tenants.placement(run,Housing.metadata);
  const originals=new Map();
  let final;
  for(let m=0;m<=240;m++){
    const s=run.at(m/12), layer=place(m/12);
    if(!m){
      start??=layer;
      assert.deepEqual(layer,start,'All scenarios must share the same initial residents');
    }
    const byCohort={original:Array(6).fill(0),new:Array(6).fill(0)};
    for(const p of layer.points){
      const {b}=layer.buildings.get(p.buildingId);
      assert(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.d);
      byCohort[p.cohort][p.band]+=p.weight;
    }
    s.originalByBand.forEach((n,i)=>near(n,byCohort.original[i]));
    s.newcomersByBand.forEach((n,i)=>near(n,byCohort.new[i]));
    let original=0,newcomers=0,vacant=0;
    assert.equal(layer.buildings.size,180);
    for(const home of layer.buildings.values()){
      near(home.total+home.vacant,home.b.units);
      assert(home.total<=home.b.units+1e-7);
      if(home.total>1e-9)near(home.share,home.newcomers/home.total);
      original+=home.original;newcomers+=home.newcomers;vacant+=home.vacant;
      let capacity=0,added=0;
      for(const unit of home.units){
        near(unit.original+unit.newcomers+unit.vacant,unit.capacity);
        assert(unit.original<=(originals.get(unit.id)??(m?0:1))+1e-8,'No original household can relocate');
        originals.set(unit.id,unit.original);
        assert(unit.top<=home.b.floors && unit.bottom<unit.top);
        capacity+=unit.capacity;
        if(unit.bottom>0){
          added+=unit.capacity;
          extensionOccupied ||= unit.newcomers>0;
          extensionVacant ||= unit.vacant>0;
        }
      }
      near(home.b.units,capacity);near(home.b.added,added);
    }
    near(original,s.original);near(newcomers,s.newcomers);near(vacant,s.vacant);
    final=layer;
  }
  place(3);
  assert.deepEqual(place(20),final,'Rewind and scrub must reproduce the same placements');
  const reverse={history:run.history,at:y=>{const s=run.at(y);return {...s,buildings:[...s.buildings].reverse()};}};
  assert.deepEqual(Tenants.placement(reverse,Housing.metadata)(20).points,final.points);
  assert.equal(JSON.stringify(run.history),before,'Placement must not mutate the economic history');
}
assert(extensionOccupied && extensionVacant);
assert.equal(Tenants.color(0),'rgb(178,239,53)');
assert.equal(Tenants.color(1),'rgb(54,139,250)');
assert.equal(Tenants.color(null),'rgb(207,214,221)');
console.log('Passed:',cases.length*241,'snapshots: capacity, original unit continuity, vacancy, extension uptake, cohorts, history, replay and draw order.');

for(const policy of cases){
  const model=Extensions.simulate(policy);
  const before=JSON.stringify(model.history);
  const display=DisplayCounts.forRun(model);
  const place=Tenants.placement(display,Housing.metadata);
  let previous;
  for(let m=0;m<=240;m++){
    const y=m/12,s=model.at(y),counts=display.at(y),layer=place(y);
    for(const [key,value] of Object.entries(DisplayCounts.totals(s))){
      assert(Number.isInteger(value) && value>=0);
      assert.equal(counts[key],value);
    }
    for(const key of ['effectiveRent','apartmentPrice','occupancy','retention','burdened','far'])
      assert.equal(counts[key],s[key]);
    assert.equal(counts.original+counts.exits,800);
    assert.equal(counts.units,counts.occupied+counts.vacant);
    assert.equal(counts.units,Math.round(s.units));
    assert.equal(layer.points.length,counts.occupied);
    let original=0,newcomers=0,vacant=0;
    for(const [id,home] of layer.buildings){
      assert.equal(home.original+home.newcomers+home.vacant,home.b.units);
      assert.equal(home.b.units,home.units.length);
      const roof=start.buildings.get(id).b.floors;
      const rows=DisplayCounts.cubeRows(home,roof);
      assert.equal(rows.length,2*home.b.floors);
      assert(!rows.slice(2*roof).includes('original'));
      const order=['original','newcomers','vacant','shell'];
      assert(rows.every((key,i)=>!i || order.indexOf(key)>=order.indexOf(rows[i-1])));
      for(const key of ['original','newcomers','vacant'])assert.equal(rows.includes(key),home[key]>0);
      assert.equal(rows.includes('shell'),!home.b.added && home.b.floors>roof);
      assert(home.units.every(u=>u.capacity===1 && [u.original,u.newcomers,u.vacant].every(Number.isInteger)));
      if(previous){
        const prior=previous.buildings.get(id);
        assert(home.original<=prior.original);
        assert(home.b.units>=prior.b.units);
        if(home.b.units>prior.b.units)assert(home.b.floors>prior.b.floors);
      }
      original+=home.original;newcomers+=home.newcomers;vacant+=home.vacant;
    }
    assert.deepEqual([original,newcomers,vacant],[counts.original,counts.newcomers,counts.vacant]);
    previous=layer;
  }
  place(0);
  assert.deepEqual(place(20),previous);
  assert.equal(JSON.stringify(model.history),before);
}
console.log('Passed:',cases.length*241,'whole-count frames: per-building sums, display totals, replay and unchanged model results.');
