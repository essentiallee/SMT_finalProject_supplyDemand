'use strict';
const assert=require('node:assert/strict');
const model=require('./extensions');
const spatial=require('./geometry-model');
const base=model.simulate(),run=model.simulate({enabled:true});
assert.equal(run.at(8).approved,17);
assert.equal(run.at(11-1/12).units,1000);
assert.equal(run.at(11).extended,17);
assert.equal(base.at(20).units,1000);
assert.deepEqual(run.history,model.simulate({enabled:true}).history);
const stress={enabled:true,chance:100,trigger:0,lag:0};
assert.equal(model.simulate(stress).at(1).approved,45);
assert.equal(model.simulate({...stress,trigger:100,threshold:500}).at(1).approved,45);
assert.equal(model.simulate({...stress,trigger:100,threshold:12000}).at(1).approved,0);
for(const opt of [{chance:0},{cap:0},{density:0},{far:1}]){
 assert.equal(model.simulate({...stress,...opt}).at(20).units,1000);
}
assert.ok(model.simulate({...stress,affordable:50,ami:30}).at(12).effectiveRent<model.simulate(stress).at(12).effectiveRent);
for(const lots of [1,2,3,4,5])for(const density of [5,20,100])for(const lag of [0,3,5]){
 const sim=model.simulate({...stress,lots,density,lag,cap:13,affordable:35,height:15,far:10});
 for(let m=0;m<=240;m++){
   const s=sim.at(m/12),prior=sim.at((m-1)/12);
   assert.ok(s.occupied<=s.units+1e-6&&s.units>=prior.units);
   assert.ok(s.approved<=23);
   assert.ok(Math.abs(s.protectedUnits-(s.units-1000)*.35)<1e-6);
   assert.ok(Math.abs(s.units-s.buildings.reduce((n,b)=>n+b.units,0))<1e-6);
   assert.ok(Math.abs(spatial.measure(s.buildings).area-s.area)<1e-6);
   assert.ok(s.buildings.every((b,i)=>b.floors>=prior.buildings[i].floors&&b.floors<=14&&b.h===b.floors*3&&b.footprint===280));
   if(m%12!==0||m<=lag*12)assert.equal(prior.units,s.units);
 }
}
const fixed=model.simulate({...stress,fixedRent:3500,affordable:50,ami:30});
assert.equal(fixed.at(0).rent,3500);
assert.equal(fixed.at(20).rent,3500);
assert.equal(fixed.at(1).localAmi,82400);
const nextYear=fixed.at(13/12);
assert.equal(nextYear.localAmi,82400*fixed.at(1).medianIncome/fixed.at(0).medianIncome);
assert.ok(Math.abs(nextYear.protectedRent-nextYear.localAmi*.30*.30/12)<1e-8);
assert.ok(fixed.at(12).effectiveRent<3500);
for(const cost of [{land:500000},{labor:5000},{materials:5000}]){
 assert.ok(model.simulate({...stress,...cost}).at(1).approved<model.simulate(stress).at(1).approved);
}
const amiOverride=model.simulate({...stress,fixedLocalAmi:67754,affordable:50,ami:60});
for(const year of [0,1,10,20]){
 const snapshot=amiOverride.at(year);
 assert.equal(snapshot.localAmi,67754);
 assert.equal(snapshot.protectedRent,67754*.60*.30/12);
}
assert.equal(model.simulate({...stress,fixedLocalAmi:-1}).at(0).localAmi,82400);
assert.notEqual(model.simulate(stress).at(20).localAmi,82400);
const customStart={units:1200,occupancy:.75,rent:1800,layout:{columns:2,rows:2,lotColumns:8}};
for(const rules of [{},stress]){
 const custom=model.simulate(rules,customStart);
 const start=custom.at(0);
 assert.equal(start.units,1200);
 assert.equal(Math.round(start.original),900);
 assert.ok(Math.abs(start.occupancy-75)<1e-9);
 assert.equal(start.rent,1800);
 assert.equal(start.buildings.length,64);
 assert.equal(start.buildings.reduce((sum,b)=>sum+b.units,0),1200);
 const year1=custom.at(1);
 assert.equal(Math.round(year1.original+year1.exits),900);
 assert.ok(year1.approved<=16);
}
assert.equal(model.simulate({}, {units:1,occupancy:0}).at(0).retention,0);
console.log('Extension checks passed: both triggers, annual caps, delays, floor limits, set-asides, 45 monthly runs, replay and geometry reconciliation.');
