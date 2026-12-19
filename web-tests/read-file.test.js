import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from '../server/read-file.js';

const maxBytes=20*1024*1024;
test('CSV analysis accepts exactly 20 MB and reads the last row',async()=>{
  const row='x'.repeat(1023)+'\n';
  const header='name\n';
  const rows=maxBytes/row.length;
  const file=new File([header,row.repeat(rows-1),'z'.repeat(row.length-header.length)],'limit.csv');
  assert.equal(file.size,maxBytes);
  const result=await analyze(file);
  assert.equal(result.rows,rows);
  assert.equal(result.fields[0].distinct,2);
});
test('rejects one byte above 20 MB for every format and reports empty files separately',async()=>{
  const large=new Blob([new Uint8Array(maxBytes+1)]);
  for(const ext of ['csv','json','parquet']){
    await assert.rejects(analyze(new File([large],'large.'+ext)),/20 MB limit/);
    await assert.rejects(analyze(new File([],'empty.'+ext)),/file is empty/);
  }
});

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
