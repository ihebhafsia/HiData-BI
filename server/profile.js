import {assess} from './quality.js';
const limits={bytes:5*1024*1024,rows:50000,columns:100,cells:500000};

function checkSize(rows,columns){
  if(rows>limits.rows||columns>limits.columns||rows*columns>limits.cells)
    throw Error('Use up to 50,000 rows, 100 columns and 500,000 cells.');
}
function normalize(value){
  if(value==null)return null;
  if(value instanceof Date)return value.toISOString();
  if(typeof value==='bigint')return value.toString();
  if(typeof value==='object')throw Error('Use a flat table. Nested fields and binary cells are unsupported.');
  if(typeof value==='number'&&!Number.isFinite(value))throw Error('This file contains non-finite numbers.');
  if(typeof value!=='string')return value;
  return value.trim()===''?null:value;
}
function kind(value){
  if(typeof value==='number')return 'Number';
  if(typeof value==='boolean')return 'Boolean';
  const str=value.trim();
  if(/^(true|false)$/i.test(str))return 'Boolean';
  if(/^[+-]?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(str)&&Number.isFinite(Number(str))){
    return Number.isInteger(Number(str))&&!Number.isSafeInteger(Number(str))?'Text':'Number';
  }
  if(/^\d{4}-\d\d-\d\d$/.test(str)&&!isNaN(Date.parse(str))&&new Date(str).toISOString().startsWith(str))return 'Date';
  return 'Text';
}
function profile(rows,retain){
  if(!Array.isArray(rows)||!rows.length)throw Error('Select a file with at least one data row.');
  const keys=new Set();
  for(const row of rows){
    if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Use an array of flat JSON objects.');
    for(const name of Object.keys(row)){
      if(!name.trim()||name.length>200)throw Error('Use nonempty column names up to 200 characters.');
      keys.add(name);
      checkSize(rows.length,keys.size);
    }
  }
  if(!keys.size)throw Error('No columns found.');
  const columns=[...keys].map(name=>({name,series:[],missing:0,values:new Map(),types:new Set(),min:Infinity,max:-Infinity}));
  const unique=new Map(),duplicateRows=[],preview=[];
  for(const [index,row] of rows.entries()){
    const cells=columns.map(c=>{
      const v=normalize(Object.hasOwn(row,c.name)?row[c.name]:null);
      c.series.push(v);
      if(v===null){c.missing++;return null}
      c.values.set(v,(c.values.get(v)||0)+1);
      const type=kind(v);
      c.types.add(type);
      if(type==='Number'){
        c.min=Math.min(c.min,Number(v));
        c.max=Math.max(c.max,Number(v));
      }
      return v;
    });
    const fingerprint=JSON.stringify(cells);
    if(unique.has(fingerprint))duplicateRows.push([index,unique.get(fingerprint)]);
    else unique.set(fingerprint,index);
    if(preview.length<8)preview.push(cells.map(v=>typeof v==='string'&&v.length>160?v.slice(0,160)+'…':v));
  }
  const fields=columns.map(({name,values,types,missing,min,max})=>{
    const type=types.size>1?'Mixed':[...types][0]||'Empty';
    const top=[...values].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([v,n])=>[String(v).slice(0,100),n]);
    return {name,type,missing,distinct:values.size,top,...(type==='Number'?{min,max}:{})};
  });
  const missing=fields.reduce((n,f)=>n+f.missing,0);
  const cells=rows.length*fields.length;
  const quality=assess(columns,rows.length,duplicateRows,kind);
  retain?.(columns.map(c=>c.series));
  return {rows:rows.length,fields,missing,cells,duplicates:duplicateRows.length,preview,quality};
}
export {limits,checkSize,profile};
