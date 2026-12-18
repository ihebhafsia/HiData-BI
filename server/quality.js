// Linear interpolation at the fractional rank (n - 1) * p.
function quantile(sorted,p){
  const rank=(sorted.length-1)*p;
  const left=Math.floor(rank);
  const weight=rank-left;
  return sorted[left]*(1-weight)+sorted[Math.ceil(rank)]*weight;
}

function bounds(values){
  if(values.length<8)return null;
  const sorted=values.map(Number).sort((a,b)=>a-b);
  const q1=quantile(sorted,.25),q3=quantile(sorted,.75);
  const width=q3-q1;
  if(width<=0)return null;
  const low=q1-1.5*width,high=q3+1.5*width;
  if(!Number.isFinite(low)||!Number.isFinite(high))return null;
  return {low,high,median:quantile(sorted,.5)};
}

function assess(columns,rowCount,duplicateRows,kind){
  const checks={};
  const rejected=new Set();
  const numeric=[];
  const examples={};
  const ruleNames=['missing','duplicate','type','outlier'];
  for(const rule of ruleNames){
    checks[rule]=0;
    examples[rule]=[];
  }
  function flag(rule,index,column,value,note){
    checks[rule]++;
    // Unusual measurements can be real. Review them separately from the score.
    if(rule!=='outlier')rejected.add(index);
    if(examples[rule].length<100){
      examples[rule].push({row:index+1,column,value:String(value).slice(0,120),note});
    }
  }
  for(const [index,original] of duplicateRows){
    flag('duplicate',index,null,'Repeated row','Matches row '+(original+1));
  }
  columns.forEach((column,i)=>{
    const {series,types}=column;
    const present=series.filter(v=>v!==null);
    let majority='';
    if(types.size>1){
      const frequencies=new Map();
      for(const value of present){
        const type=kind(value);
        frequencies.set(type,(frequencies.get(type)||0)+1);
      }
      for(const [type,n] of frequencies)if(n>present.length/2)majority=type;
    }
    const band=types.size===1&&types.has('Number')?bounds(present):null;
    if(band)numeric.push({column:i,...band});
    series.forEach((value,index)=>{
      if(value===null)flag('missing',index,i,'Empty','Check the source');
      else if(types.size>1&&kind(value)!==majority){
        flag('type',index,i,value,majority?'Expected '+majority.toLowerCase():'No majority type');
      }else if(band&&(Number(value)<band.low||Number(value)>band.high)){
        flag('outlier',index,i,value,Number(value)<band.low?'Below range':'Above range');
      }
    });
  });
  const passed=rowCount-rejected.size;
  return {score:Math.round(1000*passed/rowCount)/10,passed,checks,numeric,examples};
}
export {assess};
