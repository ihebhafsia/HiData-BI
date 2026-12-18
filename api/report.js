import {readFileSync} from 'node:fs';
import {connect,current,validate} from '../server/reports.js';

let connection;
const fallback=validate(JSON.parse(readFileSync('analytics/bi-report.json','utf8')));

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!['GET','HEAD'].includes(req.method)){
    res.setHeader('Allow','GET, HEAD');
    res.statusCode=405;
    return res.end();
  }
  let report=fallback,source='snapshot';
  if(process.env.DATABASE_URL){
    try{
      connection??=connect(process.env.DATABASE_URL);
      report=await current(await connection);
      source='postgresql';
    }catch{
      source='fallback';
      console.error('PostgreSQL report unavailable. Serving validated snapshot.');
    }
  }
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('X-HiData-Source',source);
  return res.end(req.method==='HEAD'?undefined:JSON.stringify({source,report}));
}
