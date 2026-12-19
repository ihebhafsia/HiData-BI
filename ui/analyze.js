import {qualityPanel} from './quality.js';
import {icon} from './icons.js';
import {maxFileMB} from './file-limits.js';
// Files and profiles live only in this tab. No raw values go to the report API.
function createAnalyzer({safe,fmt,pct,section,download,getReport,setFile}){
  let result=null,name='',error='',job=null,selected=0,reader=null;
  const root=document.getElementById('view');
  const controls=`<input hidden type="file" id="localFile" accept=".csv,.json,.parquet">`;
  function render(){
    const action=(cmd,text,glyph,style='control')=>`<button class="${style}" data-file="${cmd}">${icon(glyph)} ${text}</button>`;
    if(job)return `<section class="card drop"><h2 role="status">Analyzing ${safe(name)}…</h2>${action('reset','Cancel','close')}</section>`;
    if(!result)return `${controls}
      <section class="card drop" id="drop">
        <span class="upload-icon">${icon('upload')}</span>
        <h2>Drop a dataset here</h2>
        <p>CSV, JSON or Parquet · Up to ${maxFileMB} MB</p>
        <div class="filters">${action('choose','Choose file','upload','primary')}
        ${getReport()?action('example','Try sample data','table'):''}</div>
        ${error?`<p class="coral" role="alert">${safe(error)}</p>`:''}
        <small>${icon('shield')} Files stay on this device</small>
      </section>
      <div class="pair">
        ${section('What you’ll see','<p>Get a quality score and inspect the rows behind missing values, duplicates, type conflicts and numeric outliers. Export the results as JSON.</p>')}
        ${section('File requirements','<p>Use a CSV with unique headers, a JSON array of flat objects or a flat Parquet table. Limit files to 50,000 rows, 100 columns and 500,000 cells.</p>')}
      </div>`;
    const {fields,rows,missing,duplicates,cells,preview}=result;
    const stats=[
      ['Rows',fmt(rows),'layers','gold'],['Columns',fields.length,'table','blue'],
      ['Complete cells',pct(cells-missing,cells),'check','mint'],['Duplicate rows',fmt(duplicates),'help','purple']
    ];
    const mixed=fields.filter(c=>c.type==='Mixed');
    const worst=fields.reduce((a,b)=>a.missing>=b.missing?a:b);
    const findings=[
      [missing?`${fmt(missing)} empty cells`:'All cells populated',missing?`${safe(worst.name)} has the most gaps, with ${fmt(worst.missing)} missing values (${pct(worst.missing,rows)}).`:'No nulls, absent fields or blank strings found.'],
      [`${fmt(duplicates)} repeated rows`,duplicates?'Check whether repeated records represent separate events before removing any.':'Each row is distinct after grouping blank cells and nulls.'],
      [`${mixed.length} mixed-type columns`,mixed.length?`Review the format of ${mixed.slice(0,3).map(f=>safe(f.name)).join(', ')} before aggregation.`:'Values within each populated column follow a consistent inferred type.']
    ];
    const fieldTable=`<div class="scroll" tabindex="0"><table><thead><tr><th>Column</th><th>Type</th><th>Distinct</th><th>Missing</th><th>Complete</th><th>Min</th><th>Max</th></tr></thead>
      <tbody>${fields.map(c=>`<tr><td>${safe(c.name)}</td><td>${c.type}</td><td>${fmt(c.distinct)}</td><td>${fmt(c.missing)}</td><td>${pct(rows-c.missing,rows)}</td><td>${c.min??'—'}</td><td>${c.max??'—'}</td></tr>`).join('')}</tbody></table></div>`;
    const sample=`<div class="scroll preview" tabindex="0"><table><thead><tr>${fields.map(c=>`<th>${safe(c.name)}</th>`).join('')}</tr></thead><tbody>
      ${preview.map(row=>`<tr>${row.map(v=>`<td>${v===null?'<small>Empty</small>':safe(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `${controls}<div class="filebar"><b>${icon('table')}${safe(name)}</b>
      <a class="control file-ask" href="#analyst">${icon('spark')}Ask HiData</a>
      ${action('choose','New file','upload')}${action('save','Summary JSON','download','primary')}${action('reset','Clear','close')}</div>
      <div class="metrics">${stats.map(([key,value,glyph,color])=>`<article class="card metric ${color}"><h2>${icon(glyph)}${key}</h2><strong>${value}</strong></article>`).join('')}</div>
      ${qualityPanel(result,{safe,fmt})}
      <div class="pair">${section('Frequent values',`<select id="field" aria-label="Profile column">${fields.map((c,i)=>`<option value="${i}" ${selected===i?'selected':''}>${safe(c.name)}</option>`).join('')}</select><div id="frequencies">${frequencies()}</div>`)}
      ${section(icon('spark')+'Quality findings',findings.map(([title,desc])=>`<div class="finding"><b>${title}</b><p>${desc}</p></div>`).join(''))}</div>
      ${section('Column profile',fieldTable)}${section('Data preview',`<p>First ${preview.length} rows. Long text is truncated here.</p>`+sample)}`;
  }
  function frequencies(){
    const {top,missing}=result.fields[selected];
    const n=result.rows-missing;
    if(!n)return '<p>This column has no populated cells.</p>';
    return `<p>Up to six values · Share of ${fmt(n)} populated cells</p>`+
      top.map(([value,count])=>`<div class="row"><span>${safe(value)}</span><b>${fmt(count)} · ${pct(count,n)}</b>
        <div class="track gold"><i style="width:${100*count/n}%"></i></div></div>`).join('');
  }
  function dispose(){
    reader?.terminate();
    reader=null;
    setFile(null);
    if(job){clearTimeout(job.timeout);job.worker.terminate()}
    job=null;
    result=null;
    name=error='';
    selected=0;
  }
  function repaint(){
    if(location.hash==='#analyze')root.innerHTML=render();
  }
  function open(file){
    if(!file)return;
    dispose();
    name=file.name;
    const worker=new Worker(new URL('./file-worker.js',import.meta.url),{type:'module'});
    function finish(data){
      if(job?.worker!==worker)return;
      clearTimeout(job.timeout);
      job=null;
      error=data.error||'';
      result=data.profile;
      if(result){
        reader=worker;
        let pending=null;
        worker.onmessage=({data})=>{
          if(!pending)return;
          const {resolve,reject}=pending;
          pending=null;
          if(data.answer)resolve(data.answer);
          else reject(Error('Analysis failed'));
        };
        worker.onerror=()=>{pending?.reject(Error('Worker stopped'));pending=null;reader=null;setFile(null)};
        function ask(question,context){
          return new Promise((resolve,reject)=>{
            if(reader!==worker||pending)return reject(Error('File unavailable'));
            pending={resolve,reject};
            worker.postMessage({question,context});
          });
        }
        setFile({name,profile:result,ask});
      }else worker.terminate();
      repaint();
    }
    job={worker,timeout:setTimeout(()=>finish({error:'Analysis timed out. Try a smaller file.'}),20000)};
    worker.onmessage=e=>finish(e.data);
    worker.onerror=()=>finish({error:'The analysis worker failed. Reload the page and try again.'});
    worker.postMessage(file);
    repaint();
  }
  root.addEventListener('change',e=>{
    if(e.target.id==='localFile')open(e.target.files[0]);
    if(e.target.id==='field'){
      selected=Number(e.target.value);
      document.getElementById('frequencies').innerHTML=frequencies();
    }
  });
  root.addEventListener('click',e=>{
    const rule=e.target.closest('[data-rule]');
    if(rule){
      root.querySelectorAll('[data-rule]').forEach(tab=>tab.setAttribute('aria-pressed',tab===rule));
      root.querySelectorAll('[data-review]').forEach(panel=>panel.hidden=panel.dataset.review!==rule.dataset.rule);
      return;
    }
    switch(e.target.closest('[data-file]')?.dataset.file){
      case 'choose':document.getElementById('localFile').click();break;
      case 'reset':dispose();repaint();break;
      case 'example':{
        const rows=getReport().licenses.map(({source_license,eligibility,tasks})=>({source_license,eligibility,tasks}));
        open(new File([JSON.stringify(rows)],'UltraTerminal-licenses.json'));break;
      }
      case 'save':{
        // Omit both the data preview and the top cell values from the export.
        const {rows,missing,cells,duplicates,fields,quality:{score,passed,checks,numeric}}=result;
        const summary={rows,missing,cells,duplicates,fields:fields.map(({top,...stats})=>stats),
          quality:{score,passed,checks,numeric:numeric.map(({column,...band})=>({field:fields[column].name,...band}))}};
        download('column-profile.json',JSON.stringify(summary,null,2),'application/json');
      }
    }
  });
  for(const event of ['dragover','drop','dragleave'])root.addEventListener(event,e=>{
    const drop=e.target.closest('#drop');
    if(!drop)return;
    e.preventDefault();
    drop.classList.toggle('over',event==='dragover');
    if(event==='drop')open(e.dataTransfer.files[0]);
  });
  return {render,dispose};
}
export {createAnalyzer};
