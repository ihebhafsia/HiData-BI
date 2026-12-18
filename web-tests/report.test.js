import test from 'node:test';
import assert from 'node:assert/strict';
import report from '../analytics/bi-report.json' with {type:'json'};
import {connect,current,publish,validate} from '../server/reports.js';
import handler from '../api/report.js';

test('reconcile all aggregate tables',()=>{
  assert.equal(validate(report).overview.tasks,4923);
  for(const key of ['splits','licenses','quality','coverage']){
    const bad=structuredClone(report);
    bad[key][0].tasks++;
    assert.throws(()=>validate(bad));
  }
  const altered=structuredClone(report);
  altered.splits[0].revision='other';
  assert.throws(()=>validate(altered));
});
test('read-only API with no database',async()=>{
  const previous=process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  try{
    const res={setHeader(){},end(body){return body}};
    const data=JSON.parse(await handler({method:'GET'},res));
    assert.deepEqual(data,{source:'snapshot',report});
    await handler({method:'POST'},res);
    assert.equal(res.statusCode,405);
  }finally{if(previous)process.env.DATABASE_URL=previous}
});
test('PostgreSQL round trip and idempotent publish',{skip:!process.env.TEST_DATABASE_URL},async()=>{
  const pool=await connect(process.env.TEST_DATABASE_URL);
  try{
    await publish(pool,report);
    await publish(pool,report);
    assert.deepEqual(await current(pool),report);
    assert.equal((await pool.query('SELECT count(*) FROM public.hidata_reports')).rows[0].count,'1');
  }finally{await pool.end()}
});

test('API reads published PostgreSQL data and follows a new revision',{skip:!process.env.TEST_DATABASE_URL},async()=>{
  const old=process.env.DATABASE_URL;
  const pool=await connect(process.env.TEST_DATABASE_URL);
  const updated=JSON.parse(JSON.stringify(report).replaceAll(report.overview.revision,'a'.repeat(40)));
  try{
    process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
    const headers={};
    const response={setHeader(k,v){headers[k]=v},end(body){return body}};
    for(const candidate of [report,updated]){
      await publish(pool,candidate);
      const data=JSON.parse(await handler({method:'GET'},response));
      assert.equal(headers['X-HiData-Source'],'postgresql');
      assert.deepEqual(data,{source:'postgresql',report:candidate});
    }
  }finally{
    if(old)process.env.DATABASE_URL=old;
    else delete process.env.DATABASE_URL;
    await pool.end();
  }
});
