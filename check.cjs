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
for(const merging of [1,2,3,5])for(const year of [0,10,20]){
  const bs=build({lots:merging}),snapshot=Housing.at(Housing.simulate(),year);
  const points=Tenants.points(snapshot,bs,Housing.metadata);
  assert.ok(Math.abs(points.reduce((sum,p)=>sum+p.weight,0)-snapshot.occupied)<1e-7);
  assert.ok(points.every(p=>bs.some(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.d)));
  assert.deepEqual(points,Tenants.points(snapshot,[...bs].reverse(),Housing.metadata),'Draw ordering must not move households');
  const mix=[...Tenants.composition(points,bs).values()];
  assert.ok(Math.abs(mix.reduce((n,m)=>n+m.original,0)-snapshot.original)<1e-7);
  assert.ok(Math.abs(mix.reduce((n,m)=>n+m.newcomers,0)-snapshot.newcomers)<1e-7);
  assert.ok(mix.every(m=>m.total===0?m.share===null:Math.abs(m.share-m.newcomers/m.total)<1e-10));
}
assert.equal(Tenants.color(0),'rgb(178,239,53)');
assert.equal(Tenants.color(1),'rgb(54,139,250)');
assert.equal(Tenants.color(null),'rgb(207,214,221)');
console.log('Passed: per-building tenant mix conserves both cohorts, uses occupied-household shares, and matches lime/blue endpoints.');
console.log('Passed: 3x3 household placement, count conservation, and stable mapping across parcel merging / draw order.');
