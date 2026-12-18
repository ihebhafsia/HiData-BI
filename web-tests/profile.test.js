import test from 'node:test';
import assert from 'node:assert/strict';
import {profile,checkSize} from '../server/profile.js';

test('sparse fields, normalized missing values and duplicate rows',()=>{
  const p=profile([{id:1,name:null},{name:' ',id:1},{id:2,name:'A',flag:true}]);
  assert.equal(p.missing,4);
  assert.equal(p.cells,9);
  assert.equal(p.duplicates,1);
  assert.deepEqual(p.fields[0],{name:'id',type:'Number',missing:0,distinct:2,min:1,max:2,top:[['1',2],['2',1]]});
  assert.equal(p.fields[2].type,'Boolean');
});
test('mixed columns, dates, identifiers and empty cells',()=>{
  const p=profile([{a:'001',b:'2024-02-29',c:2,d:null},{a:'003',b:'2024-03-01',c:'x'}]);
  assert.deepEqual(p.fields.map(f=>f.type),['Text','Date','Mixed','Empty']);
});
test('rejects nested data, empty datasets and excessive dimensions',()=>{
  for(const rows of [[],[{}],[null],[{x:[]}]])assert.throws(()=>profile(rows));
  assert.throws(()=>checkSize(10001,50));
  assert.throws(()=>checkSize(1,101));
});
