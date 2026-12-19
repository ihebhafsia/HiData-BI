import test from 'node:test';
import assert from 'node:assert/strict';
import {profile} from '../server/profile.js';
import {aggregate,chartOptions} from '../server/charts.js';
import {createVisuals} from '../ui/visuals.js';
function dataset(rows){
  let columns;
  const p=profile(rows,series=>{columns=series});
  const options=chartOptions(p,columns);
  const calc=overrides=>aggregate(p,columns,options,{...options.defaults,...overrides});
  const render=()=>createVisuals({profile:p,options,charts:calc(),fmt:String,pct:(n,t)=>n/t,
    safe:s=>String(s).replaceAll('<','&lt;').replaceAll('"','&quot;')}).render();
  return {options,calc,render};
}

test('selects a real measure, separates rollups and combines country and flow filters',()=>{
  const {options,calc,render}=dataset([
    ['2026-04-01','a','TN','Import',0,20],
    ['2026-02-01','b','TN','Export',0,4],
    ['2026-02-01','c','US','Export',0,7],
    ['2026-02-01','d','IT','Export',0,3],
    ['2026-02-01','a','FR','Export',0,2],
    ['2026-02-01','a','TN','Import',1,36]
  ].map(([month_date,state,partner_country,trade_flow,product_is_aggregate,volume])=>
    ({month_date,state,partner_country,trade_flow,product_is_aggregate,volume})));
  const c=calc();
  assert.equal(options.defaults.measure,5);
  assert.equal(c.total,36);
  assert.equal(c.used,5);
  assert.equal(calc({scope:'all'}).total,72);
  assert.equal(calc({scope:'aggregate'}).used,1);
  assert.equal(c.ranking[0].label,'TN');
  assert.equal(c.ranking[0].value,24);
  assert.deepEqual(c.slices.map(g=>g.value),[20,16]);
  assert.deepEqual(c.timeline.map(d=>d.value),[16,null,20]);
  assert.equal(calc({filters:[{field:2,row:0},{field:3,row:1}]}).total,4);
  assert.match(render(),/Monthly heatmap/);
});
test('averages use all populated values and donut counts rows for signed or averaged data',()=>{
  const {calc}=dataset([{team:'A',price:4},{team:'B',price:-1},{team:'A',price:6},{team:null,price:null}]);
  const c=calc();
  assert.equal(c.total,3);
  assert.equal(c.ranking[0].value,5);
  assert.equal(c.shareCount,true);
  assert.deepEqual(c.slices.map(g=>g.value),[2,1]);
  assert.equal(calc({method:'sum'}).shareCount,true);
  assert.equal(calc({measure:-1}).total,4);
  assert.equal(calc({filters:[{field:0,row:3}]}).total,null);
});
test('rollup detection requires a complete binary flag',()=>{
  const {options,calc}=dataset([{is_aggregate:0,amount:20},{is_aggregate:1,amount:11},{is_aggregate:null,amount:9}]);
  assert.equal(options.flag,-1);
  assert.equal(calc().total,40);
});
test('numeric histogram includes maximum and constant data and handles zeroes',()=>{
  assert.match(dataset([{amount:763}]).render(),/>1 row</);
  for(const samples of [[0,0,0],[-23,2,3,45],[100],[1,2,3,4,5,6,7,8,9,10]]){
    const {calc,render}=dataset(samples.map(amount=>({amount})));
    const c=calc();
    assert.equal(c.bins.reduce((s,d)=>s+d.value,0),samples.length);
    assert.ok(c.bins.at(-1).value>0);
    assert.doesNotMatch(render(),/NaN|Infinity|undefined/);
  }
});
test('text-only breakdown includes the long tail, missing rows and escaped labels',()=>{
  const {calc,render}=dataset(['<script>','<script>','a','b','c','d','e','f',null].map(x=>({group:x})));
  const c=calc();
  assert.equal(c.total,9);
  assert.equal(c.slices.length,5);
  assert.equal(c.slices.at(-1).value,4);
  assert.equal(c.slices.at(-1).row,-1);
  assert.doesNotMatch(render(),/<script>/);
  assert.match(render(),/&lt;script/);
});
test('long date ranges are bounded and average by row, excluding undated rows only from trend',()=>{
  const {calc}=dataset([{day:'2000-01-10',price:2},{day:'2000-01-12',price:4},
    {day:'2000-02-10',price:9},{day:'2201-10-01',price:0},{day:null,price:10}]);
  const c=calc();
  assert.ok(c.timeline.length<=100);
  assert.equal(c.timeline[0].value,5);
  assert.equal(c.dated,4);
  assert.equal(c.total,5);
});
