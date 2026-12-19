// All chart calculations run on the file worker's original, normalized columns.
const idLike=/(^|[_ ])(id|code|zip|year|index|key|identifier|number|phone|postcode)($|[_ ])/i;
const flagLike=/(^|[_ ])(is|has|flag)[_ ]/i;
const rateLike=/(^|[_ ])(price|percent|percentage|ratio|rate|average|temperature|score|age)($|[_ ])/i;
const clean=v=>String(v).slice(0,100);
function chartOptions({fields},columns){
  const indexes=fields.map((_,i)=>i);
  const flag=indexes.find(i=>/(^|[_ ])is[_ ]aggregate$/i.test(fields[i].name)&&
    fields[i].distinct===2&&columns[i].every(v=>v!==null&&/^(0|1|true|false)$/i.test(v))&&
    columns[i].some(v=>/^(0|false)$/i.test(v))&&columns[i].some(v=>/^(1|true)$/i.test(v)))??-1;
  const numbers=indexes.filter(i=>fields[i].type==='Number'&&i!==flag);
  const dates=indexes.filter(i=>fields[i].type==='Date');
  const categories=indexes.filter(i=>fields[i].distinct>0&&i!==flag&&
    (['Text','Boolean','Mixed'].includes(fields[i].type)||
    (fields[i].type==='Number'&&(flagLike.test(fields[i].name)||idLike.test(fields[i].name)))));
  const measure=numbers.find(i=>!idLike.test(fields[i].name)&&!flagLike.test(fields[i].name))??-1;
  const useful=categories.filter(i=>fields[i].distinct>1);
  const rank=useful.find(i=>/country/i.test(fields[i].name)&&fields[i].distinct>3)
    ??useful.find(i=>/region|market$|city|state$|categor(y|ies)|brand/i.test(fields[i].name)&&fields[i].distinct>3)
    ??useful.find(i=>fields[i].distinct>=4)??useful[0]??categories[0]??-1;
  const split=useful.filter(i=>i!==rank).sort((a,b)=>fields[a].distinct-fields[b].distinct)[0]??rank;
  const average=numbers.filter(i=>rateLike.test(fields[i].name));
  return {numbers,dates,categories,flag,average,defaults:{measure,rank,split,date:dates[0]??-1,
    method:average.includes(measure)?'avg':'sum',scope:flag<0?'all':'detail',filters:[]}};
}

function aggregate(profile,columns,options,settings=options.defaults){
  const {measure,rank,split,date,scope,method,filters}=settings;
  const {flag}=options;
  const avg=measure>=0&&method==='avg';
  const byRank=new Map(),bySplit=new Map(),monthly=new Map(),values=[];
  let matched=0,total=0,negative=false;
  function add(groups,key,value,row){
    let g=groups.get(key);
    if(!g){
      g={missing:key===null,label:key===null?'(Missing)':clean(key),row,count:0,total:0};
      groups.set(key,g);
    }
    g.count++;
    g.total+=value;
  }
  for(let r=0;r<profile.rows;r++){
    if(flag>=0&&scope!=='all'&&/^(1|true)$/i.test(columns[flag][r])!==(scope==='aggregate'))continue;
    if(filters.some(({field,row})=>columns[field][r]!==columns[field][row]))continue;
    matched++;
    const raw=measure<0?1:columns[measure][r];
    if(raw===null)continue;
    const value=Number(raw);
    values.push(value);
    total+=value;
    if(value<0)negative=true;
    if(rank>=0)add(byRank,columns[rank][r],value,r);
    if(split>=0)add(bySplit,columns[split][r],value,r);
    if(date>=0&&columns[date][r]!==null)add(monthly,columns[date][r].trim().slice(0,7),value,r);
  }
  if(!Number.isFinite(total))throw Error('Range exceeded');
  const shareCount=avg||negative||total===0;
  const valueOf=g=>avg?g.total/g.count:g.total;
  function ranked(groups,counts){
    return [...groups.values()].map(g=>({missing:g.missing,label:g.label,row:g.row,value:counts?g.count:valueOf(g)}))
      .sort((a,b)=>b.value-a.value);
  }
  const ranking=ranked(byRank,false).slice(0,7);
  const slices=ranked(bySplit,shareCount);
  if(slices.length>5){
    const rest=slices.splice(4);
    slices.push({other:rest.length,label:`Other (${rest.length})`,value:rest.reduce((s,g)=>s+g.value,0),row:-1});
  }
  const points=[...monthly].sort(([a],[b])=>a.localeCompare(b));
  const monthNumber=key=>Number(key.slice(0,4))*12+Number(key.slice(5))-1;
  let timeline=[],period='month';
  if(points.length){
    const first=monthNumber(points[0][0]),last=monthNumber(points.at(-1)[0]);
    // Preserve gaps. For long spans use weighted yearly or multi-year buckets.
    let step=1;
    if(last-first>=144){
      const years=Math.ceil((Math.floor(last/12)-Math.floor(first/12)+1)/100);
      step=12*years;
      period=years===1?'year':years+' years';
    }
    const start=step===1?first:Math.floor(first/12)*12;
    const buckets=new Map();
    for(const [date,g] of points){
      const key=Math.floor((monthNumber(date)-start)/step);
      const group=buckets.get(key)??{total:0,count:0};
      group.total+=g.total;group.count+=g.count;
      buckets.set(key,group);
    }
    for(let i=0;start+i*step<=last;i++){
      const m=start+i*step,year=Math.floor(m/12),g=buckets.get(i);
      const label=step===1?String(year).padStart(4,'0')+'-'+String(m%12+1).padStart(2,'0'):
        step===12?String(year):year+'–'+Math.min(year+step/12-1,Math.floor(last/12));
      timeline.push({label,value:g?valueOf(g):null,count:g?.count??0});
    }
  }
  const bins=[];
  if(measure>=0&&values.length&&timeline.length<2){
    const min=Math.min(...values),max=Math.max(...values);
    const n=min===max?1:Math.min(12,Math.ceil(Math.sqrt(values.length)));
    const width=(max-min)/n;
    if(Number.isFinite(width)&&(width>0||n===1)){
      for(let i=0;i<n;i++)bins.push({lo:min+i*width,hi:i===n-1?max:min+(i+1)*width,value:0});
      for(const v of values)bins[width?Math.min(n-1,Math.floor((v-min)/width)):0].value++;
    }
  }
  return {matched,used:values.length,total:values.length?(avg?total/values.length:total):null,
    ranking,rankCount:byRank.size,slices,shareCount,period,timeline,bins,
    dated:timeline.reduce((s,d)=>s+d.count,0)};
}
export {chartOptions,aggregate};
