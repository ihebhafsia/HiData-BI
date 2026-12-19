import {t,locale,decimal,mountLanguage} from './i18n.js';
import {createAnalyst} from './analyst.js';
import {createAnalyzer} from './analyze.js';
import {mountArt} from './art.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString(locale);
const pct=(n,total)=>total ? decimal(n/total*100,1)+'%' : '—';
const safe=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=key=>safe(t(key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())));
const pages={
  overview:['Overview','overview','Dataset overview'],
  eligibility:['Eligibility','ring','Training eligibility'],
  governance:['Governance','shield','Data governance'],
  explorer:['Data explorer','table','Data explorer'],
  analyst:['AI analyst','spark','Ask HiData'],
  analyze:['Analyze file','upload','Analyze a dataset'],
  powerbi:['Power BI','chart','Power BI workspace'],
  method:['Methodology','book','Methodology']
};
const statuses=[['eligible','Eligible','mint'],['not_eligible','Not eligible','coral'],['unknown','Unknown','purple']];
const modal=$('modal');
const state={page:'overview',percent:false,dataset:'splits',sort:'',ascending:true,query:'',license:''};
let report,summary,splits;
const selection=()=>splits.find(s=>s.split===$('split').value)||summary;
const scope=s=>s.split?label(s.split):t("All splits");
const link=(key,text)=>`<a class="more" href="#${key}">${text} ${icon('arrow')}</a>`;
const expand=(key,name)=>`<button class="icon expand" data-action="${key}" aria-label="${t('Expand '+name)}">${icon('expand')}</button>`;
const section=(title,body,action='',classes='')=>`<section class="card ${classes}"><div class="heading"><h2>${title}</h2>${action}</div>${body}</section>`;
const analyst=createAnalyst({safe,download,getReport:()=>report});
const analyzer=createAnalyzer({safe,fmt,pct,section,download,getReport:()=>report,setFile:analyst.setFile});
const navLink=key=>`<a href="#${key}">${icon(pages[key][1])}${t(pages[key][0])}</a>`;

document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function navigation(){
$('nav').innerHTML=`<small>${t("Analytics")}</small>`+Object.keys(pages).slice(0,4).map(navLink).join('')+
  navLink('analyst')+navLink('analyze')+`<small>${t("Resources")}</small>`+['powerbi','method'].map(navLink).join('');
}
mountLanguage(()=>{
  const draft=$('askText')?.value;
  navigation();
  theme();
  if(report||$('view').querySelector('section,[role=alert]'))render();
  if(draft&&$('askText'))$('askText').value=draft;
});
navigation();
mountArt(document.querySelector('canvas'));
if(!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector('kbd').textContent='Ctrl K';
function theme(){
  const light=document.documentElement.classList.contains('light');
  $('theme').innerHTML=icon(light?'moon':'sun');
  $('theme').setAttribute('aria-label',light?t("Switch to dark mode"):t("Switch to light mode"));
  document.querySelector('[name=theme-color]').content=light?'#f6f7fa':'#0c0d0f';
}
theme();

function dial(fraction) {
  const lines=Array.from({length:48},(_,i)=>`<path transform="rotate(${i*7.5} 36 36)" d="M36 3v10" stroke="${i<Math.round(fraction*48)?'currentColor':'var(--track)'}"/>`);
  return `<svg class="meter" aria-hidden="true" viewBox="0 0 72 72" stroke-width="2.2" stroke-linecap="round">${lines.join('')}</svg>`;
}
function metrics(s){
  const values=[
    [t("Total tasks"),'layers','gold',s.tasks,summary.tasks,s.split?t("of dataset"):`${t("Across {0} splits",splits.length)}`],
    [t("Training eligible"),'check','mint',s.eligible,s.tasks,t("of tasks")],
    [t("Unknown status"),'help','purple',s.unknown,s.tasks,t("of tasks")],
    [t("Qualified"),'award','blue',s.qualified,s.tasks ,t('nine-point')]
  ];
  return `<div class="metrics">${values.map(([title,glyph,color,value,base,subtitle],i)=>`
    <article class="card metric ${color}">
      <h2>${icon(glyph)}${title}</h2>
      <strong>${fmt(value)}</strong>
      <small>${i||s.split?`<b>${pct(value,base)}</b> `:''}${subtitle}</small>
      ${dial(value/base)}
    </article>`).join('')}</div>`;
}
function distribution(){
  const sorted=[...splits].sort((a,b)=>b.tasks-a.tasks);
  const step=Math.max(1,Math.ceil(sorted[0].tasks/500)*100);
  const upper=state.percent?Math.ceil(sorted[0].tasks/summary.tasks*10)*10:step*5;
  const axis=Array.from({length:6},(_,i)=>`<span style="bottom:${i*20}%">${fmt(upper*i/5)}${state.percent?'%':''}</span>`).join('');
  const bars=sorted.map(s=>{
    const value=state.percent?s.tasks/summary.tasks*100:s.tasks;
    return `<button data-split="${safe(s.split)}" class="column" aria-pressed="${s.split===$('split').value}"
      aria-label="${label(s.split)}, ${t("{0} tasks",fmt(s.tasks))}, ${t("{0} of total",pct(s.tasks,summary.tasks))}">
      <span class="bar" style="height:${value/upper*100}%"><b>${state.percent?pct(s.tasks,summary.tasks):fmt(s.tasks)}</b></span>
      <span class="xlabel">${label(s.split)}</span>
      <span class="tooltip">${state.percent?t("{0} tasks",fmt(s.tasks)):t("{0} of total",pct(s.tasks,summary.tasks))}<br>${t("{0} eligible",fmt(s.eligible))}</span>
    </button>`;
  }).join('');
  return `<div class="plot ${$('split').value?'filtered':''}">${axis}<div class="columns">${bars}</div></div>`;
}
function chartControls(){
  return `<div class="toggle"><button data-action="count" aria-pressed="${!state.percent}">${t("Count")}</button><button data-action="percent" aria-pressed="${state.percent}" aria-label="${t("Percentage")}">%</button></div>`;
}
function donut(s) {
  let offset=0;
  const arcs=statuses.map(([key,name,color])=>{
    const share=s[key]/s.tasks*100;
    const gap=Math.min(.65,share*.15,(100-share)*.15);
    const start=offset+gap/2;
    offset+=share;
    return share?`<circle class="${color}" cx="100" cy="100" r="84" pathLength="100" stroke-dasharray="${share-gap} 100" stroke-dashoffset="${-start}" stroke="currentColor"><title>${t(name)} · ${fmt(s[key])}</title></circle>`:'';
  }).join('');
  return `<div class="mix">
    <div class="ring" aria-live="polite">
      <svg viewBox="0 0 200 200" fill="none" stroke-width="25" aria-hidden="true">${arcs}</svg>
      <div><strong>${fmt(s.tasks)}</strong><small>${t("Total tasks")}</small></div>
    </div>
    <div class="legend">${statuses.map(([key,name,color])=>`<button class="${color}" data-status="${key}" aria-pressed="false">
      <span><i></i>${t(name)}</span><b>${fmt(s[key])}</b><small>${pct(s[key],s.tasks)}</small></button>`).join('')}</div>
  </div>`;
}
function finding(s){
  const allUnknown=s.tasks===s.unknown;
  const leading=[...splits].sort((a,b)=>b.unknown-a.unknown)[0];
  const known=s.tasks-s.unknown;
  const title=allUnknown?`${t("All {0} tasks lack a training decision",fmt(s.tasks))}`:
    `${t("{0} of tasks have unknown eligibility",pct(s.unknown,s.tasks))}`;
  const desc=!s.split?`${t("{0} accounts for {1} of the {2} unknowns. Review this split first.",label(leading.split),fmt(leading.unknown),fmt(s.unknown))}`:
    allUnknown?t("Review training permissions before using this split. A quality label alone cannot establish eligibility."):
    `${t("{0} of {1} tasks with a known status are eligible for training.",fmt(s.eligible),fmt(known))}`;
  return `<div class="finding"><b>${title}</b><p>${desc}</p></div>`;
}
function coverage(){
  return report.coverage.slice().sort((a,b)=>a.coverage_pct-b.coverage_pct).map(c=>`
    <div class="coverage ${c.coverage_pct===100?'mint':'gold'}">
      <span>${label(c.field)}</span><div class="track"><i style="width:${c.coverage_pct}%"></i></div>
      <b>${fmt(c.coverage_pct)}%</b><small>${t("{0} missing",fmt(c.tasks-c.populated))}</small>
    </div>`).join('');
}
function overview(s){
  const charts=section(t("Task distribution"),distribution(),chartControls()+expand('bars','task distribution'),'distribution')+
    section(t("Training eligibility"),donut(s),expand('ring','training eligibility'),'eligibility');
  const complete=report.coverage.filter(c=>c.tasks===c.populated).length;
  const insights=section(icon('spark')+t("Key findings"),finding(s)+`
    <div class="finding"><b>${t("{0} of {1} fields are complete",complete,report.coverage.length)}</b>
    <p>${t("Across all splits, {0}% of metadata cells contain a value.",fmt(summary.metadata_completeness_pct))}</p></div>`,link('eligibility',t("Details")),'findings');
  return metrics(s)+`<div class="pair charts">${charts}</div>
    <div class="pair">${section(t("Metadata coverage"),`<p>${t("All splits · {0}% complete",fmt(summary.metadata_completeness_pct))}</p>`+coverage(),link('governance',t("Governance")))}${insights}</div>`;
}
// Only the split aggregate contains both dimensions needed to draw these ribbons.
function flow(){
  const scale=206/summary.tasks;
  const targets=statuses.map((_,i)=>statuses.slice(0,i).reduce((sum,[k])=>sum+summary[k]*scale,0)+i*30);
  let y=0;
  const left=[],right=[];
  const ribbons=splits.map(s=>{
    const start=y;
    left.push(`<button data-split="${safe(s.split)}" aria-pressed="${selection()===s}" style="top:${(start+s.tasks*scale/2)/266*100}%">${label(s.split)}<small>${fmt(s.tasks)}</small></button>`);
    const lanes=statuses.map(([key,name,color],i)=>{
      const h=s[key]*scale;
      if(!h)return '';
      const end=targets[i];
      targets[i]+=h;
      const path=`M0 ${y}C180 ${y} 180 ${end} 360 ${end}v${h}C180 ${end+h} 180 ${y+h} 0 ${y+h}Z`;
      y+=h;
      return `<path d="${path}" class="${color}" fill="currentColor"><title>${label(s.split)} · ${t(name)} · ${fmt(s[key])}</title></path>
        <rect x="0" y="${y-h}" width="5" height="${h}" class="${color}" fill="currentColor"/>`;
    }).join('');
    y+=20;
    return `<g class="${selection()===summary||selection()===s?'active':''}">${lanes}</g>`;
  });
  statuses.forEach(([key,name,color],i)=>{
    const h=summary[key]*scale;
    right.push(`<div class="${color}" style="top:${(targets[i]-h/2)/266*100}%">${t(name)}<small>${fmt(summary[key])}</small></div>`);
    ribbons.push(`<rect x="355" width="5" y="${targets[i]-h}" height="${h}" fill="currentColor" class="${color}"/>`);
  });
  return `<div class="flow"><div>${left.join('')}</div>
    <svg viewBox="0 0 360 266" preserveAspectRatio="none" aria-hidden="true">${ribbons.join('')}</svg>
    <div>${right.join('')}</div></div><p>${t("Select a split to highlight its contribution to each status. Ribbon width represents task count.")}</p>`;
}
function eligibility(s){
  return metrics(s)+section(t("Eligibility by split"),flow(),link('explorer',t("Data explorer")))+
    `<div class="pair">${section(scope(s),donut(s))}${section(t("Training decisions"),finding(s)+`<div class="finding"><b>${t("{0} marked ineligible",fmt(s.not_eligible))}</b><p>${s.unknown===s.tasks?t("No tasks in this split have a known status."):t("{0} eligible among tasks with a known status.",pct(s.eligible,s.tasks-s.unknown))}</p></div>`)}</div>`;
}
function rowsChart(rows){
  return rows.sort((a,b)=>b[1]-a[1]).map(([name,value])=>`<div class="row"><span>${safe(name)}</span><b>${fmt(value)}</b>
    <div class="track gold"><i style="width:${100*value/summary.tasks}%"></i></div></div>`).join('');
}
function governance(){
  const map=new Map();
  for(const {source_license:name,eligibility,tasks} of report.licenses){
    if(state.license && eligibility!==state.license) continue;
    map.set(name,(map.get(name)||0)+tasks);
  }
  const heat=report.coverage.map(c=>`<div class="tile ${c.populated===c.tasks?'mint':'gold'}">${label(c.field)}
    <strong>${fmt(c.coverage_pct)}%</strong><small>${t("{0} missing",fmt(c.tasks-c.populated))}</small></div>`).join('');
  const filter=`<select id="license" aria-label="${t("License status")}"><option value="">${t("All statuses")}</option>
    ${statuses.map(([key,name])=>`<option value="${key}" ${key===state.license?'selected':''}>${t(name)}</option>`)}</select>`;
  return `<div class="pair">${section(t("Field coverage"),`<div class="heat">${heat}</div><p>${t("{0}% of metadata cells are populated across all splits.",fmt(summary.metadata_completeness_pct))}</p>`)}
    ${section(t("Quality criteria"),rowsChart(report.quality.map(r=>[r.quality_bar,r.tasks]))+`<p>${t("Counts reflect quality labels supplied with the dataset.")}</p>`)}</div>`+
    section(t("Source licenses"),`<p>${t("Bars show the share of all tasks for the selected status.")}</p>`+rowsChart([...map]),filter);
}
function filtered(){
  const {sort,query,ascending,dataset}=state;
  const rows=report[dataset].filter(r=>Object.keys(r).some(k=>k!=='revision'&&(String(r[k])+' '+label(String(r[k]))).toLowerCase().includes(query.trim().toLowerCase())));
  return sort?rows.sort((a,b)=>(typeof a[sort]==='number'?a[sort]-b[sort]:String(a[sort]).localeCompare(String(b[sort])))*(ascending?1:-1)):rows;
}
function table(){
  const keys=Object.keys(report[state.dataset][0]).filter(k=>k!=='revision');
  const rows=filtered();
  $('matches').textContent=t("{0} aggregate rows",fmt(rows.length));
  $('filtered').disabled=!rows.length;
  $('table').innerHTML=`<thead><tr>${keys.map(k=>{
    const active=state.sort===k;
    return `<th aria-sort="${active?state.ascending?'ascending':'descending':'none'}"><button data-sort="${safe(k)}">${label(k)} ${active?state.ascending?'↑':'↓':'↕'}</button></th>`;
  }).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${keys.map(k=>`<td>${typeof r[k]==='number'?fmt(r[k])+(k.endsWith('_pct')?'%':''):['eligibility','field'].includes(k)?label(r[k]):safe(r[k])}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${keys.length}">${t("No matches. Try another search.")}</td></tr>`}</tbody>`;
}
function explorer(){
  return section(t("Aggregate tables"),`<div class="filters">
    <select aria-label="${t("Table")}" id="dataset">${['splits','licenses','coverage','quality'].map(k=>`<option value="${k}" ${k===state.dataset?'selected':''}>${label(k)}</option>`).join('')}</select>
    <input type="search" aria-label="${t("Search table")}" id="query" placeholder="${t("Search table…")}" value="${safe(state.query)}">
    <button class="control" data-action="filtered" id="filtered">${icon('download')} ${t("Filtered CSV")}</button>
    </div><p id="matches" role="status"></p><div class="scroll" tabindex="0"><table id="table"></table></div>`);
}
const github='https://github.com/ihebhafsia/HiData-BI';
function powerbi(){
  return section('Power BI Desktop',`<p>${t("Download the five aggregate tables and import them separately. Each table groups tasks differently. Joining them on the shared revision would multiply the counts.")}</p>
    <div class="resources">${[[t("CSV tables"),'tree/main/powerbi/data','table'],[t("DAX measures"),'blob/main/powerbi/measures.dax','code'],[t("Model guide"),'blob/main/powerbi/README.md','book']].map(([title,path,glyph])=>`<a href="${github}/${path}" target="_blank" rel="noopener">${icon(glyph)}${title}${icon('external')}</a>`).join('')}</div>`)+
    section(t("Eligibility rate"),`<pre>Eligibility Rate = DIVIDE([Eligible Tasks], [Total Tasks])</pre><p>${t("Check your result against the full snapshot. {0} of {1} tasks are eligible ({2}%).",fmt(summary.eligible),fmt(summary.tasks),fmt(summary.eligible_pct))}</p>`);
}
function method(){
  const stages=[
    [t("Source"),`${t("UltraTerminal revision {0} on Hugging Face.",' <code>'+safe(summary.revision)+`</code>`)}`],
    ['ETL',t("Python extracts and normalizes the source metadata.")],
    [t("Warehouse"),t("The pipeline loads the records into PostgreSQL during CI.")],
    ['SQL',t("SQL groups tasks by split, license and quality criteria, and measures field coverage.")],
    [t("Report"),t("The pipeline publishes a JSON snapshot of the aggregate tables.")],
    ['Vercel',t("The API reads the latest PostgreSQL publication when connected. A validated snapshot keeps the dashboard available if the database is offline.")]
  ];
  return section(t("Data pipeline"),`<div class="pipeline">${stages.map(([name,desc],i)=>`<button data-stage="${i}" aria-pressed="${!i}">${name}</button><p id="stage${i}" ${i?'hidden':''}>${desc}</p>`).join('')}</div>`)+
    section(t("How to read the report"),`<p>${t("Eligibility uses the training admissibility field. Unknown means the field was missing. Among the {0} tasks with a known status, {1}% are eligible.",fmt(summary.tasks-summary.unknown),fmt(summary.eligible_among_known_pct))}</p><p>${t("Qualified counts tasks with the nine-point flag. This is a quality label and has no bearing on permissions.")}</p><p>${t("Metadata completeness divides populated cells by all cells across the {0} tracked fields. Split filters apply only to split-level counts.",report.coverage.length)}</p>`);
}
function render(){
  const key=state.page;
  document.querySelector('h1').textContent=t(pages[key][2]);
  $('pageName').textContent=t(pages[key][0]);
  document.title=t(pages[key][2])+' · HiData BI';
  const local=key==='analyze'||key==='analyst';
  $('reportLabel').hidden=local;
  $('privateLabel').hidden=!local;
  document.querySelector('.tools').hidden=local||!report;
  document.querySelector('footer').hidden=local;
  $('privacy').hidden=key!=='analyze';
  document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+key?'page':'false'));
  if(local){$('view').innerHTML=key==='analyze'?analyzer.render():analyst.render();return}
  if(!report){
    $('view').innerHTML=`<p role="alert">${t("The report is unavailable.")} <a class="more" href="#analyze">${t("Analyze a local file")}</a><a class="more" href="">${t("Retry")}</a></p>`;
    return;
  }
  $('splitWrap').hidden=!['overview','eligibility'].includes(key);
  $('splitWrap').dataset.text=$('split').selectedOptions[0].text;
  $('view').innerHTML=({overview,eligibility,governance,explorer,powerbi,method})[key](selection());
  if(key==='explorer')table();
}
function download(name,body,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([body],{type}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function csv(name,rows){
  if(!rows.length)return;
  const keys=Object.keys(rows[0]);
  const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
  download(name+'.csv',[keys.join(','),...rows.map(row=>keys.map(k=>quote(row[k])).join(','))].join('\r\n'),'text/csv');
}
function show(title,body,wide=false){
  modal.className=wide?'wide':'';
  modal.innerHTML=`<div class="heading"><h2 id="modalTitle">${title}</h2><button class="icon" aria-label="${t("Close")}" data-action="close">${icon('close')}</button></div>${body}`;
  if(!modal.open)modal.showModal();
}
function menu(){
  show(t("Export report"),`<div class="options">
    <button data-action="json">${icon('code')}${t("Full dataset report · JSON")}</button>
    <button data-action="csv">${icon('table')}${t("All splits · CSV")}</button>
    ${!$('splitWrap').hidden&&selection().split?`<button data-action="selected">${icon('layers')}${scope(selection())} · CSV</button>`:''}
    <button data-action="print">${icon('print')}${t("Print current view / Save PDF")}</button></div>`);
}
function search(){
  show(t("Search dashboard"),`<input id="jump" placeholder="${t("Find a page or split…")}" aria-label="${t("Find a page or split")}">
    <div class="options" id="results">${Object.keys(pages).map(navLink).join('')}${(report?splits:[]).map(s=>`<button data-jump="${safe(s.split)}">${icon('layers')}${label(s.split)} · ${t("Split")}</button>`).join('')}</div>
    <p hidden id="empty">${t("No matching page or split.")}</p>`);
  $('jump').focus();
}
function go(){
  document.body.classList.remove('open');
  modal.close();
  const hash=location.hash.slice(1);
  if(hash==='content'&&$('view').querySelector('section'))return;
  state.page=Object.hasOwn(pages,hash)?hash:'overview';
  render();
  window.scrollTo(0,0);
}
function switchChart(percent){
  state.percent=percent;
  render();
  if(modal.open)actions.bars();
  (modal.open?modal:$('view')).querySelector('.toggle [aria-pressed=true]')?.focus({preventScroll:true});
}
const actions={
  nav:()=>{
    if(matchMedia('(max-width: 900px)').matches){
      const opened=document.body.classList.toggle('open');
      document.querySelector(opened?'aside button':'header button').focus();
    }else document.body.classList.toggle('collapsed');
  },
  theme:()=>{
    const light=document.documentElement.classList.toggle('light');
    theme();
    try{localStorage.setItem('hidata-theme',light?'light':'dark')}catch{}
  },
  info:()=>show(t("About HiData BI"),`<p>${t("Explore a published snapshot of UltraTerminal. Select a column to isolate a split, or select it again to reset. Choose a legend item to focus on one status.")}</p>`+link('method',t("How the data is prepared"))),
  search,export:menu,close:()=>modal.close(),
  json:()=>{modal.close(); download('bi-report.json',JSON.stringify(report,null,2),'application/json')},
  print:()=>{modal.close();window.print()},
  csv:()=>{modal.close();csv('splits',report.splits)},
  selected:()=>{modal.close();csv('selection',[selection()])},
  filtered:()=>csv(state.dataset,filtered()),
  percent:()=>switchChart(true),count:()=>switchChart(false),
  bars:()=>show(t("Task distribution"),chartControls()+distribution()+`<p>${t("Select a column to filter the overview.")}</p>`,true),
  ring:()=>show(t("Training eligibility")+' · '+scope(selection()),donut(selection())+finding(selection()),true)
};
document.addEventListener('click',event=>{
  const target=event.target.closest('button,a');
  if(!target)return;
  const {action,split,status,sort,stage,jump}=target.dataset;
  if(action)actions[action]();
  if(target.matches('a[href^="#"]')){
    modal.close();
    document.body.classList.remove('open');
    if(target.hash==='#content'){event.preventDefault();$('content').focus();return}
    if(target.hash===location.hash)go();
    if(target.hash==='#explorer'&&state.page==='eligibility')Object.assign(state,{dataset:'splits',query:'',sort:''});
  }
  if(split||jump){
    $('split').value=jump||(split===$('split').value?'':split);
    modal.close();
    if(jump&&state.page!=='overview')location.hash='overview';
    else {
      render();
      if(jump)window.scrollTo(0,0);
      else document.querySelector(`[data-split="${CSS.escape(split)}"]`)?.focus({preventScroll:true});
    }
  }
  if(status){
    const mix=target.closest('.mix');
    const on=target.getAttribute('aria-pressed')!=='true';
    mix.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',on&&b===target));
    const color=statuses.find(([key])=>key===status)[2];
    mix.querySelectorAll('circle').forEach(c=>c.style.opacity=on&&!c.classList.contains(color) ? .17 : 1);
    mix.querySelector('strong').textContent=fmt(selection()[on?status:'tasks']);
    mix.querySelector('.ring small').textContent=on?label(status):t("Total tasks");
  }
  if(sort){
    state.ascending=state.sort!==sort||!state.ascending;
    state.sort=sort;
    table();
    document.querySelector(`[data-sort="${CSS.escape(sort)}"]`).focus();
  }
  if(stage){
    document.querySelectorAll('[data-stage]').forEach(b=>{
      b.setAttribute('aria-pressed',b===target);
      $('stage'+b.dataset.stage).hidden=b!==target;
    });
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.body.classList.remove('open');
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
  if(e.target.id==='jump'&&e.key==='Enter')$('results').querySelector(':not([hidden])')?.click();
});
document.addEventListener('input',e=>{
  if(e.target.id==='query'){state.query=e.target.value;table()}
  if(e.target.id==='jump'){
    const children=[...$('results').children];
    children.forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase()));
    $('empty').hidden=children.some(b=>!b.hidden);
  }
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='dataset')Object.assign(state,{dataset:value,sort:'',query:''});
  if(id==='license')state.license=value;
  if(['dataset','split','license'].includes(id)){render();$(id).focus({preventScroll:true})}
});
window.addEventListener('hashchange',go);
try{
  let source='snapshot';
  try{
    const res=await fetch('/api/report',{signal:AbortSignal.timeout(7500)});
    if(!res.ok)throw Error('API unavailable');
    ({report,source}=await res.json());
    if(!report?.overview)throw Error('Invalid report');
  }catch{
    const res=await fetch('./analytics/bi-report.json');
    if(!res.ok)throw Error('Report unavailable');
    report=await res.json();
    source='fallback';
  }
  const sourceKey=source==='postgresql'?"PostgreSQL report":source==='snapshot'?"Published snapshot":"Backup snapshot";
  $('source-status').dataset.i18n=sourceKey;
  $('source-status').textContent=t(sourceKey);
  summary=report.overview;
  splits=report.splits.map(s=>({...s,not_eligible:s.tasks-s.eligible-s.unknown}));
  if(!summary.tasks||splits.reduce((n,s)=>n+s.tasks,0)!==summary.tasks)throw Error('Invalid totals');
  for(const s of splits)$('split').insertAdjacentHTML('beforeend',`<option value="${safe(s.split)}">${label(s.split)}</option>`);
  $('rev').innerHTML=icon('branch')+safe(summary.revision.slice(0,8));
  go();

}catch(error){
  console.error(error);
  report=null;
  go();
}
