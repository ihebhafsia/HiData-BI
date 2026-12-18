import test from 'node:test';
import assert from 'node:assert/strict';
import {profile} from '../server/profile.js';
import {qualityPanel} from '../ui/quality.js';
import report from '../analytics/bi-report.json' with {type:'json'};

test('overlapping issues count once per row and keep original row numbers',()=>{
  const {quality:q}=profile([{a:'x',b:1},{a:'x',b:1},{a:'',b:2},{a:null,b:2},{a:'y',b:'bad'}]);
  assert.equal(q.passed,1);
  assert.equal(q.score,20);
  assert.deepEqual(q.checks,{duplicate:2,missing:2,type:1,outlier:0});
  assert.equal(q.examples.duplicate[1].note,'Matches row 3');
  assert.equal(q.examples.type[0].row,5);
});
test('empty columns and ties cannot produce perfect scores',()=>{
  assert.equal(profile([{a:null},{a:' '}]).quality.score,0);
  const tie=profile([{v:'text'},{v:42}]).quality;
  assert.equal(tie.score,0);
  assert.equal(tie.checks.type,2);
});
test('both tails flagged separately, without reducing structural score',()=>{
  const {quality:q}=profile([-200,1,2,3,4,5,6,700].map(v=>({v})));
  assert.equal(q.score,100);
  assert.deepEqual(q.examples.outlier.map(x=>x.row),[1,8]);
  assert.equal(q.numeric[0].median,3.5);
  for(const values of [[1,2,3,4,5,6,999],[1,1,1,1,1,1,1,999]]){
    assert.deepEqual(profile(values.map(v=>({v}))).quality.numeric,[]);
  }
});
test('UltraTerminal sample flags two groups and reconciles all 4923 tasks',()=>{
  const rows=report.licenses.map(({source_license,eligibility,tasks})=>({source_license,eligibility,tasks}));
  assert.equal(rows.reduce((n,r)=>n+r.tasks,0),4923);
  const q=profile(rows).quality;
  assert.equal(q.passed,22);
  assert.equal(q.score,100);
  assert.deepEqual(q.examples.outlier.map(x=>x.value),['763','1805']);
});
test('review details are capped and escaped',()=>{
  const p=profile(Array.from({length:150},(_,i)=>({'<name>':null,value:i===1?'<script>':i})));
  assert.equal(p.quality.checks.missing,150);
  assert.equal(p.quality.examples.missing.length,100);
  const html=qualityPanel(p,{safe:s=>s.replaceAll('<','&lt;'),fmt:String});
  assert.ok(!html.includes('<script>')&&!html.includes('<name>'));
});
