import {t,locale,language} from './i18n.js';
import {icon} from './icons.js';
const monthNames=new Map();
function months(){
  if(!monthNames.has(locale)){
    const formatter=new Intl.DateTimeFormat(locale,{month:'short'});
    monthNames.set(locale,Array.from({length:12},(_,i)=>formatter.format(new Date(2020,i,1))));
  }
  return monthNames.get(locale);
}
const nameOf=s=>s.replace(/[_]+/g,' ').replace(/^./,c=>c.toUpperCase()).replace(/\b(eur|usd|gbp|eu|id)\b/gi,c=>c.toUpperCase());
const number=n=>n==null?'—':n.toLocaleString(locale,{maximumSignificantDigits:12});
const short=n=>Math.abs(n)<1000?Number(n.toPrecision(3)).toLocaleString(locale,{maximumSignificantDigits:3}):n.toLocaleString(locale,{notation:'compact',maximumSignificantDigits:3});
const dateLabel=s=>s[4]==='-'?months()[+s.slice(5)-1]+' '+s.slice(0,4):s;
const tones=['#14b8a6','#f7b640','#6686f5','#ed7968','#aa84e6'];
const plotIcon=area=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${area?'M3 17l6-9 5 4 7-8':'M5 19v-6m7 6V5m7 14V9'}"/></svg>`;

function plot(points,area,index){
  const data=points.map(d=>d.value).filter(v=>v!==null);
  const high=Math.max(0,...data)||(+!Math.min(...data)),low=Math.min(0,...data);
  const scale=Math.max(high,-low)||1;
  const y=v=>100*(high/scale-v/scale)/(high/scale-low/scale);
  const x=i=>100*(i+.5)/points.length;
  const ticks=[0,.25,.5,.75,1].map(t=>`<div style="top:${100*t}%"><small>${short(high*(1-t)+low*t)}</small></div>`).join('');
  let marks='',segment=[];
  function draw(){
    if(!segment.length)return;
    const path=segment.map(([x,y],i)=>`${i?'L':'M'}${x},${y}`).join(' ');
    const start=segment[0][0],end=segment.at(-1)[0];
    marks+=segment.length===1?`<path d="${path}h.01" class="viz-trace" stroke-linecap="round"/>`:
      `<path d="${path}L${end},${y(0)}H${start}Z" fill="url(#viz-fill)"/><path d="${path}" class="viz-trace"/>`;
    segment=[];
  }
  points.forEach(({value},i)=>{
    if(value===null){draw();return}
    if(area)segment.push([x(i),y(value)]);
    else{
      const width=Math.min(14,76/points.length);
      marks+=`<rect x="${x(i)-width/2}" y="${Math.min(y(value),y(0))}" width="${width}" height="${Math.abs(y(0)-y(value))}" rx="${Math.min(.85,width/4)}" fill="url(#viz-bars)"/>`;
    }
  });
  draw();
  const labels=[...new Set([0,Math.floor((points.length-1)/2),points.length-1])];
  return `<div class="viz-plot">
    ${ticks}<div class="viz-zero" style="top:${y(0)}%"></div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>${['fill','bars'].map((id,i)=>`<linearGradient id="viz-${id}" x2="0" y2="1"><stop stop-color="var(--sea)" stop-opacity="${i?1:.38}"/><stop offset="1" stop-color="var(--sea)" stop-opacity="${i?.55:.01}"/></linearGradient>`).join('')}</defs>${marks}
    </svg>
    <i class="viz-cursor" style="left:${x(index)}%"><b style="top:${y(points[index].value??0)}%" ${points[index].value==null?'hidden':''}></b></i>
    <input type="range" min="0" max="${points.length-1}" value="${index}" aria-label="${t("Explore chart values")}" aria-valuetext="${points[index].label}, ${number(points[index].value)}">
    <div class="viz-axis">${labels.map(i=>`<small>${points[i].tick}</small>`).join('')}</div>
  </div>`;
}

function createVisuals({safe,fmt,pct,root,profile,options,charts,worker}){
  const {fields}=profile,{numbers,categories,dates,flag,defaults}=options;
  const settings={...defaults};
  let area=true,index=-1,request=0,points=[],focus='',busy=false;
  const field=i=>safe(nameOf(fields[i].name));
  const select=(key,label,items)=>`<select data-viz="${key}" aria-label="${label}">${items.map(([i,text])=>`<option value="${i}" ${settings[key]===i?'selected':''}>${text}</option>`).join('')}</select>`;
  const choices=list=>list.map(i=>[i,field(i)]);
  const dimension=(key,list,label)=>list.length>1?select(key,label,choices(list)):`<span>${field(settings[key])}</span>`;
  const metric=()=>settings.measure<0?t("Rows"):field(settings.measure);
  const operation=()=>settings.measure<0?t("Row count"):settings.method==='avg'?t("Average"):t("Total");
  function tools(){
    const {filters,measure,scope}=settings;
    return `<div class="viz-tools">
      ${numbers.length?select('measure',t("Measure"),[...choices(numbers),[-1,t("Row count")]]):''}
      ${measure>=0?select('method',t("Calculation"),[['sum',t("Total")],['avg',t("Average")]]):''}
      ${flag>=0?select('scope',t("Row selection"),[['detail',t("Detail rows")],['aggregate',t("Aggregate rows")],['all',t("All rows")]]):''}
      ${filters.map(f=>`<button class="viz-reset" data-viz-clear="${f.field}" aria-label="${t("Remove filter for {0}",field(f.field))} · ${safe(groupName(f))}">${field(f.field)} · ${safe(groupName(f))} ${icon('close')}</button>`).join('')}
    </div>
    ${flag>=0?`<small class="viz-note">${icon('layers')} ${scope==='all'?t("Includes aggregate rows. Totals may double-count."):scope==='detail'?t("Aggregate rows excluded to avoid double counting."):t("Only rows marked as aggregate.")}</small>`:''}`;
  }
  function reading(){
    const p=points[index];
    const unit=p.bin?' '+t(p.value===1?'row':'rows'):'';
    return `<span>${p.label}</span><b>${p.value===null?t("No data"):number(p.value)+unit}</b>`;
  }
  function main(){
    const {used,matched,total,timeline,bins,dated,period}=charts;
    const timed=timeline.length>1;
    points=timed?timeline.map(p=>({...p,label:dateLabel(p.label),tick:dateLabel(p.label)})):
      bins.map(({lo,hi,value},i)=>({label:lo===hi?number(lo):t("{0} to {1}",number(lo),(i<bins.length-1?'&lt; ':'')+number(hi)),tick:short(lo),value,bin:true}));
    if(!timed&&points.length)points.at(-1).tick=short(bins.at(-1).hi);
    const peak=points.reduce((best,p,i)=>p.value!==null&&(best<0||p.value>points[best].value)?i:best,-1);
    if(index<0)index=peak;
    const insight=peak<0?'':timed?
      (period==='month'?t("Highest month"):period==='year'?t("Highest year"):t("Highest period"))+' · '+points[peak].label:
      t("Rows by value range");
    const title=timed?period==='month'?t("Monthly trend"):period==='year'?t("Yearly trend"):t("Trend by {0} years",period.split(' ')[0]):
      points.length?t("Value distribution"):t("Overview");
    return `<section class="card viz-main">
      <div class="viz-title"><h2>${title}</h2>
      ${timed?`<div class="viz-mode">${[true,false].map(a=>`<button data-plot="${a}" aria-label="${a?t("Area chart"):t("Column chart")}" aria-pressed="${a===area}">${plotIcon(a)}</button>`).join('')}</div>`:''}</div>
      <div class="viz-total"><strong>${number(total)}</strong>
      <span>${operation()}${settings.measure<0?'':' · '+metric()}</span></div>
      <small>${t("{0} of {1} rows used",fmt(used),fmt(profile.rows))}${matched>used?` · ${t("{0} missing values skipped",fmt(matched-used))}`:''}</small>
      ${points.length?`${plot(points,timed&&area,index)}
        <div class="viz-read" aria-live="polite">${reading()}</div>
        <div class="viz-caption"><span>${insight}</span>
        <span>${t("Tap to explore")}</span></div>
        ${timed&&used!==dated?`<small>${t("{0} undated rows excluded from the trend.",fmt(used-dated))}</small>`:''}`:''}
      ${dates.length>1?dimension('date',dates,t("Time field")):''}
      ${!used?`<p>${t("No values match. Change the measure or remove the filter.")}</p>`:''}
    </section>`;
  }
  const groupName=g=>g.row===-1?t("Other ({0})",g.other):g.missing?t("(Missing)"):g.label;
  function filterButton(g,key,html){
    const enabled=g.row>=0;
    return enabled?`<button data-slice="${key}" data-row="${g.row}" title="${t("Filter by {0}",safe(groupName(g)))}">${html}</button>`:`<div>${html}</div>`;
  }
  function splitCard(){
    const {slices,shareCount,used,total}=charts;
    const sum=shareCount?used:total;
    let offset=0;
    const arc=slices.map(({value},i)=>{
      const length=value/sum*100;
      const gap=slices.length===1?0:Math.min(.65,length*.15);
      const result=`<circle cx="60" cy="60" r="49" fill="none" pathLength="100" stroke="${tones[i]}" stroke-width="16" stroke-dasharray="${length-gap} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
      offset+=length;
      return result;
    }).join('');
    return `<section class="card viz-share"><div class="viz-title"><h2>${t("Breakdown")}</h2>${dimension('split',categories,t("Breakdown by"))}</div>
      <small>${shareCount||settings.measure<0?t("Share of rows"):t("Share of total")+' · '+metric()}</small>
      <div class="viz-wheel"><svg viewBox="0 0 120 120" aria-hidden="true">${arc}</svg>
        <div><b>${short(sum)}</b><small>${shareCount||settings.measure<0?t("Rows"):t("Total")}</small></div></div>
      <div class="viz-list">${slices.map((g,i)=>filterButton(g,'split',`<i style="background:${tones[i]}"></i><span>${safe(groupName(g))}</span><small>${short(g.value)}</small><b>${pct(g.value,sum)}</b>`)).join('')}</div>
      <small>${t("Select a category to filter the charts.")}</small></section>`;
  }
  function rankCard(){
    const {ranking,rankCount}=charts;
    const min=Math.min(0,...ranking.map(r=>r.value)),max=Math.max(0,...ranking.map(r=>r.value));
    const scale=Math.max(max,-min)||1;
    const pos=v=>100*(v/scale-min/scale)/(max/scale-min/scale||1);
    return `<section class="card viz-rank"><div class="viz-title"><h2>${t("Ranking")}</h2>${dimension('rank',categories,t("Rank by"))}</div>
      <small>Top ${t("{0} of {1} · {2}",ranking.length,fmt(rankCount),settings.measure>=0?operation()+' · ':'')}${metric()}</small>
      ${ranking.map((g,i)=>filterButton(g,'rank',`<small>${i+1}</small><span>${safe(groupName(g))}</span><b>${number(g.value)}</b>
        <div><i style="left:${Math.min(pos(0),pos(g.value))}%;width:${Math.abs(pos(g.value)-pos(0))}%;background:${g.value<0?'var(--coral)':i?'var(--blue)':'var(--sea)'}"></i></div>`)).join('')}
      <small>${t("Select a row to filter the charts.")}</small></section>`;
  }
  function calendar(){
    const names=months();
    const {timeline}=charts,first=+timeline[0].label.slice(5)-1;
    const years=[...new Set(timeline.map(d=>d.label.slice(0,4)))];
    const values=timeline.map(d=>d.value).filter(v=>v!==null);
    const lo=Math.min(...values),hi=Math.max(...values);
    return `<section class="card viz-calendar"><h2>${t("Monthly heatmap")}</h2>
      <small>${operation()}${settings.measure<0?'':' · '+metric()} · ${field(settings.date)}</small>
      <div class="viz-matrix"><span></span>${names.map((m,i)=>`<span>${language==='ar'?i+1:m[0]}</span>`).join('')}
      ${years.map((y,j)=>`<span>${y}</span>`+names.map((m,k)=>{
        const i=j*12+k-first,d=timeline[i];
        if(d?.value==null)return `<i></i>`;
        const scale=Math.max(hi,-lo)||1;
        const alpha=lo===hi?100:14+86*(d.value/scale-lo/scale)/(hi/scale-lo/scale);
        return `<button data-month="${i}" aria-label="${m} ${y}, ${number(d.value)}" aria-pressed="${i===index}" style="--intensity:${alpha}%"></button>`;
      }).join('')).join('')}</div>
      <div class="viz-key">${short(lo)} <i></i> ${short(hi)} <b></b> ${t("No data")}</div>
      <div class="viz-read" aria-live="polite">${reading()}</div>
      <small>${t("Select a month to see its value.")}</small></section>`;
  }
  function render(){
    const body=!charts?`<section class="card">${t("Could not calculate these charts. Try another measure.")}</section>`:
      main()+(charts.slices.length?splitCard():'')+(charts.ranking.length&&(categories.length>1||charts.rankCount>5||charts.shareCount&&settings.measure>=0)?rankCard():'')+
      (charts.period==='month'&&charts.timeline.length>1?calendar():'');
    return `<div class="viz" aria-busy="${busy}">${tools()}<div class="viz-grid">${body}</div></div>`;
  }
  function refresh(){
    const el=root.querySelector('.viz');
    if(!el)return;
    el.outerHTML=render();
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    focus='';
  }
  function update(){
    busy=true;index=-1;
    root.querySelector('.viz')?.setAttribute('aria-busy','true');
    worker.postMessage({chartRequest:++request,settings});
  }
  function receive(data){
    if(data.chartRequest!==request)return;
    busy=false;charts=data.charts;refresh();
  }
  function change(select){
    const key=select.dataset.viz;
    settings[key]=key==='method'||key==='scope'?select.value:Number(select.value);
    if(key==='measure')settings.method=options.average.includes(settings.measure)?'avg':'sum';
    if(key==='scope')settings.filters=[];
    focus=`[data-viz="${key}"]`;
    update();
  }
  function inspect(i){
    if(!points[i]||busy)return;
    index=i;
    const slider=root.querySelector('.viz-plot input');
    const cursor=root.querySelector('.viz-cursor');
    const value=points[i].value;
    slider.value=i;
    slider.setAttribute('aria-valuetext',points[i].label.replace('&lt;','<')+', '+(value===null?t("No data"):number(value)));
    cursor.style.left=100*(i+.5)/points.length+'%';
    const vals=points.map(p=>p.value).filter(v=>v!==null);
    const hi=Math.max(0,...vals)||(+!Math.min(...vals)),lo=Math.min(0,...vals);
    cursor.firstElementChild.hidden=value===null;
    const scale=Math.max(hi,-lo)||1;
    cursor.firstElementChild.style.top=100*(hi/scale-value/scale)/(hi/scale-lo/scale)+'%';
    root.querySelectorAll('.viz-read').forEach(el=>el.innerHTML=reading());
    root.querySelectorAll('[data-month]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.month)===i));

  }
  function click(button){
    const {plot,slice,row,month}=button.dataset;
    if(busy)return;
    if(plot){area=plot==='true';focus=`[data-plot="${plot}"]`;refresh()}
    if(month!==undefined)inspect(Number(month));
    if(slice||button.hasAttribute('data-viz-clear')){
      const group=slice&&(slice==='rank'?charts.ranking:charts.slices).find(g=>g.row===+row);
      const field=group?settings[slice]:Number(button.dataset.vizClear);
      settings.filters=settings.filters.filter(f=>f.field!==field);
      if(group)settings.filters.push({field,row:+row,label:group.label,missing:group.missing});
      focus=group?`[data-viz-clear="${field}"]`:'[data-viz="measure"]';
      update();
      root.querySelector('.viz').scrollIntoView({block:'start'});
    }
  }
  return {render,receive,change,inspect,click};
}
export {createVisuals,nameOf};
