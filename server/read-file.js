import Papa from 'papaparse';
import {parquetMetadata,parquetReadObjects} from 'hyparquet';
import {compressors} from 'hyparquet-compressors';
import {checkSize,profile} from './profile.js';
import {maxFileMB,maxFileBytes} from '../ui/file-limits.js';

function csv(text){
  let headers;
  const rows=[];
  Papa.parse(text,{
    delimitersToGuess:[',',';','\t','|'],skipEmptyLines:true,
    step({data,errors}){
      if(errors.some(e=>e.code!=='UndetectableDelimiter'))throw Error('Malformed CSV. Check quotes and delimiters.');
      if(!headers){
        headers=data.map(s=>s.trim());
        if(new Set(headers).size!==headers.length)throw Error('CSV column names must be unique.');
        checkSize(0,headers.length);
        return;
      }
      if(headers.length!==data.length)throw Error('Inconsistent CSV width at data row '+(rows.length+1)+'.');
      checkSize(rows.length+1,headers.length);
      rows.push(Object.fromEntries(headers.map((name,i)=>[name,data[i]])));
    }
  });
  return rows;
}
async function parquet(file){
  try{
    const metadata=parquetMetadata(file);
    const rows=Number(metadata.num_rows);
    const columns=metadata.schema.length-1;
    checkSize(rows,columns);
    const size=metadata.row_groups.reduce((sum,g)=>sum+Number(g.total_byte_size),0);
    if(!Number.isSafeInteger(size)||size<0||size>24*1024*1024)throw Error('Expanded Parquet data exceeds 24 MB.');
    return await parquetReadObjects({file,compressors});
  }catch(e){
    if(/^(Use up to|Expanded Parquet)/.test(e.message))throw e;
    throw Error('Unable to read this Parquet file. Use a flat, unencrypted table.');
  }
}
async function analyze(file,retain){
  if(!file.size)throw Error('This file is empty. Choose a file with data.');
  if(file.size>maxFileBytes)throw Error(`This file exceeds the ${maxFileMB} MB limit.`);
  const ext=file.name.split('.').pop().toLowerCase();
  const buffer=await file.arrayBuffer();
  if(ext==='parquet')return profile(await parquet(buffer),retain);
  if(!['csv','json'].includes(ext))throw Error('Choose a CSV, JSON or Parquet file.');
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}
  catch{throw Error('Save the file as UTF-8 and try again.')}
  if(ext==='csv')return profile(csv(text),retain);
  let rows;
  try{rows=JSON.parse(text)}
  catch{throw Error('Invalid JSON. Use an array of objects.')}
  return profile(rows,retain);
}
export {analyze};
