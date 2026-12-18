import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from '../server/read-file.js';

test('CSV quotes, delimiter detection and empty cells',async()=>{
  const p=await analyze(new File(['name;price\r\n"one;two";1\r\n"line\nbreak";\r\n'],'test.csv'));
  assert.equal(p.rows,2);
  assert.equal(p.missing,1);
  assert.equal(p.preview[0][0],'one;two');
});
test('malformed and unsupported files fail visibly',async()=>{
  for(const [name,body] of [['bad.json','{'],['bad.csv','a,a\n1,2'],['bad.csv','a,b\n1'],['bad.parquet','oops'],['bad.xls','x']]){
    await assert.rejects(analyze(new File([body],name)));
  }
});
test('JSON analysis includes every row and limits the preview',async()=>{
  const p=await analyze(new File([JSON.stringify(Array(21).fill({a:1}))],'rows.json'));
  assert.equal(p.rows,21);
  assert.equal(p.duplicates,20);
  assert.equal(p.preview.length,8);
});
