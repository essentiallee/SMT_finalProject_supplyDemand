/* Pure spatial model. All dimensions and build-out factors are illustrative. */
(function (root) {
  'use strict';
  const baseline = Object.freeze({ height: 12, coverage: 70, lots: 1, far: 8 });
  const layout = Object.freeze({columns:3, rows:3, blockWidth:100, blockDepth:80, street:20, lotColumns:10, lotRows:2});
  // Fixed per-lot pseudo-random variation: identical on replay and in both views.
  function buildOutFactor(bx,by,row,col) {
    let n=(397 ^ Math.imul(bx+1,73856093) ^ Math.imul(by+1,19349663) ^ Math.imul(row+1,83492791) ^ Math.imul(col+1,2654435761))>>>0;
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return .25+.73*((n^(n>>>16))>>>0)/4294967296;
  }
  function build(policies = {}, dimensions = layout) {
    const s = { ...baseline, ...policies };
    const merge = Math.max(1, Math.min(5, Math.round(s.lots)));
    const coverage = Math.max(.25, Math.min(.9, s.coverage / 100));
    const cap = Math.max(3, Math.min(30, s.height));
    const far = Math.max(1, Math.min(15, s.far));
    const buildings = [];
    const {rows,columns,blockWidth,blockDepth,street,lotRows,lotColumns}=dimensions;
    const lotWidth=blockWidth/lotColumns, lotDepth=blockDepth/lotRows;
    for (let by = 0; by < rows; by++) for (let bx = 0; bx < columns; bx++) {
      for (let row = 0; row < lotRows; row++) for (let col = 0; col < lotColumns; col += merge) {
        const count = Math.min(merge,lotColumns-col);
        let factor = 0;
        for (let j = 0; j < count; j++) factor += buildOutFactor(bx,by,row,col+j);
        factor /= count;
        const floors = Math.max(1, Math.floor(Math.min(cap, far / coverage) * factor));
        const k = Math.sqrt(coverage), land = count*lotWidth*lotDepth;
        buildings.push({ id: `${bx + 1}${by + 1}-${row + 1}-${col + 1}`,
          x: bx*(blockWidth+street)+col*lotWidth+count*lotWidth*(1-k)/2,
          y: by*(blockDepth+street)+row*lotDepth+lotDepth*(1-k)/2,
          w: count*lotWidth*k, d: lotDepth*k, h: floors * 3, floors,
          land, footprint: land * coverage, count });
      }
    }
    return buildings;
  }
  function measure(buildings) {
    const land = buildings.reduce((sum, b) => sum + b.land, 0);
    const footprint = buildings.reduce((sum, b) => sum + b.footprint, 0);
    const area = buildings.reduce((sum, b) => sum + b.footprint * b.floors, 0);
    return { parcels: buildings.length, land, area, far: area / land, open: 100 * (1 - footprint / land) };
  }
  // Aggregate affordability share applied uniformly; no per-building allocation exists.
  function indicators(building, policies = {}, snapshot = null, reference = null) {
    const rules={...baseline,...policies};
    const realizedFAR=building.footprint*building.floors/building.land;
    const occupancy=snapshot ? snapshot.occupancy/100 : 1;
    const affordableFAR=realizedFAR*Math.max(0,Math.min(1,(policies.affordable || 0)/100))*occupancy;
    const capacityFAR=Math.min(rules.height*rules.coverage/100,rules.far)*(1+(policies.density || 0)/100);
    const valueRatio=snapshot?.apartmentPrice && reference?.apartmentPrice ? snapshot.apartmentPrice/reference.apartmentPrice : 1;
    const opportunity=capacityFAR>0?Math.max(0,Math.min(1,(capacityFAR-realizedFAR)/capacityFAR*valueRatio)):0;
    return {realizedFAR,affordableFAR,capacityFAR,opportunity};
  }
  function color(score,shade=1) {
    const t=Math.max(0,Math.min(1,score));
    const pale=[223,223,223],navy=[80,80,80];
    return `rgb(${pale.map((v,i)=>Math.round(Math.max(0,Math.min(255,(v+(navy[i]-v)*t)*(1-(1-shade)*(.15+.85*t)))))).join(',')})`;
  }
  const api = { baseline, layout, build, measure, indicators, color };
  if (typeof module !== 'undefined') module.exports = api;
  else root.SpatialModel = api;
})(globalThis);
