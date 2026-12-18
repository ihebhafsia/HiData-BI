import {readFileSync} from 'node:fs';
import {connect,publish} from '../server/reports.js';

if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL for the target PostgreSQL database.');
const report=JSON.parse(readFileSync(process.argv[2]??'analytics/bi-report.json','utf8'));
const pool=await connect(process.env.DATABASE_URL);
try{
  await publish(pool,report);
  console.log('Published',report.overview.revision,report.overview.tasks,'tasks');
}finally{await pool.end()}
