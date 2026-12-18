const count=n=>Number.isSafeInteger(n)&&n>=0;
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
function requireValid(condition){
  if(!condition)throw Error('Report failed reconciliation');
}

function validate(report){
  const {overview:o,splits,licenses,quality,coverage}=report;
  requireValid(/^[a-f0-9]{40}$/.test(o.revision)&&count(o.tasks)&&o.tasks>0);
  const statuses=['eligible','not_eligible','unknown'];
  for(const rows of [splits,licenses,quality,coverage]){
    requireValid(Array.isArray(rows)&&rows.length>0&&rows.every(r=>r.revision===o.revision&&count(r.tasks)));
    if(rows!==coverage)requireValid(sum(rows,'tasks')===o.tasks);
  }
  requireValid(statuses.every(k=>count(o[k])&&sum(licenses.filter(r=>r.eligibility===k),'tasks')===o[k]));
  requireValid(o.eligible+o.not_eligible+o.unknown===o.tasks);
  requireValid(new Set(splits.map(s=>s.split)).size===splits.length);
  for(const s of splits){
    requireValid(typeof s.split==='string'&&s.split&&s.tasks>0&&count(s.eligible)&&count(s.unknown)&&
      count(s.qualified)&&s.eligible+s.unknown<=s.tasks&&s.qualified<=s.tasks);
  }
  for(const k of ['eligible','unknown','qualified'])requireValid(sum(splits,k)===o[k]);
  requireValid(sum(quality,'qualified')===o.qualified);
  requireValid(coverage.length===8&&coverage.every(c=>c.tasks===o.tasks&&count(c.populated)&&c.populated<=o.tasks));
  requireValid(Math.abs(100*sum(coverage,'populated')/sum(coverage,'tasks')-o.metadata_completeness_pct)<=.005);
  return report;
}

async function connect(connectionString){
  const {Pool}=await import('pg');
  return new Pool({connectionString,max:2,connectionTimeoutMillis:3500,idleTimeoutMillis:10000,
    statement_timeout:5000,query_timeout:6000,allowExitOnIdle:true});
}

// Only the publisher needs write access. The public endpoint issues SELECTs.
async function publish(pool,report){
  validate(report);
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    await db.query(`CREATE TABLE IF NOT EXISTS public.hidata_reports (
      revision text PRIMARY KEY CHECK (revision ~ '^[a-f0-9]{40}$'),
      published_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      payload jsonb NOT NULL CHECK (payload->'overview'->>'revision' = revision)
    )`);
    await db.query(`INSERT INTO public.hidata_reports (revision,payload) VALUES ($1,$2::jsonb)
      ON CONFLICT (revision) DO UPDATE SET payload=excluded.payload,published_at=clock_timestamp()
      WHERE hidata_reports.payload IS DISTINCT FROM excluded.payload`,[report.overview.revision,JSON.stringify(report)]);
    await db.query('COMMIT');
  }catch(e){
    await db.query('ROLLBACK');
    throw e;
  }finally{db.release()}
}
async function current(pool){
  const {rows}=await pool.query('SELECT payload FROM public.hidata_reports ORDER BY published_at DESC, revision DESC LIMIT 1');
  return validate(rows[0]?.payload);
}
export {connect,publish,current,validate};
