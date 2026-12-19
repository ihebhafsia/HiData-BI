import {t,fileError} from './i18n.js';
import {createVisuals,nameOf} from './visuals.js';
import {qualityPanel} from './quality.js';
import {icon} from './icons.js';
import {maxFileMB} from './file-limits.js';
// Files and profiles live only in this tab. No raw values go to the report API.
function createAnalyzer({safe,fmt,pct,section,download,getReport,setFile}){
  let result=null,name='',error='',job=null,selected=0,reader=null;
  let visuals,page='charts',record=0;
  const root=document.getElementById('view');
  const controls=`<input hidden type="file" id="localFile" accept=".csv,.json,.parquet">`;
  function render(){
    const action=(cmd,text,glyph,style='control')=>`<button class="${style}" data-file="${cmd}">${icon(glyph)} ${text}</button>`;
    if(job)return `<section class="card drop"><h2 role="status">${t("Analyzing {0}…",safe(name))}</h2>${action('reset',t("Cancel"),'close')}</section>`;
    if(!result)return `${controls}
      <section class="card drop" id="drop">
        <span class="upload-icon">${icon('upload')}</span>
        <h2>${t("Drop a dataset here")}</h2>
        <p>${t("CSV, JSON or Parquet · Up to {0} MB",maxFileMB)}</p>
        <div class="filters">${action('choose',t("Choose file"),'upload','primary')}
        ${getReport()?action('example',t("Try sample data"),'table'):''}</div>
        ${error?`<p class="coral" role="alert">${safe(fileError(error))}</p>`:''}
        <small>${icon('shield')} ${t("Files stay on this device")}</small>
      </section>
      <div class="pair">
        ${section(t("What you’ll see"),`<p>${t("Explore trends and compare groups with interactive charts. Review data quality, inspect records and export a JSON summary.")}</p>`)}
        ${section(t("File requirements"),`<p>${t("Use a CSV with unique headers, a JSON array of flat objects or a flat Parquet table. Limit files to 50,000 rows, 100 columns and 500,000 cells.")}</p>`)}
      </div>`;
    const {fields,rows,missing,duplicates,cells,preview}=result;
    const tabs=[['charts',t("Charts"),'chart'],['quality',t("Quality"),'shield'],['data',t("Data"),'table']];
    const file=`${controls}<div class="file-head">
      <div class="file-name"><span>${icon('table')}</span><div><b title="${safe(name)}">${safe(name)}</b><small>${fmt(rows)} ${t(rows===1?'row':'rows')} · ${fields.length} ${t(fields.length===1?'column':'columns')}</small></div></div>
      <div class="file-actions"><a href="#analyst" class="control file-ask">${icon('spark')}${t("Ask HiData")}</a>
      ${action('choose',t("New file"),'upload')}
      <button class="icon" title="${t("Download summary JSON")}" aria-label="${t("Download summary JSON")}" data-file="save">${icon('download')}</button>
      <button class="icon" title="${t("Clear file")}" aria-label="${t("Clear file")}" data-file="reset">${icon('close')}</button></div></div>
      <div class="file-tabs" role="group" aria-label="${t("Analysis views")}">${tabs.map(([key,label,glyph])=>`<button data-page="${key}" aria-pressed="${page===key}">${icon(glyph)}${label}</button>`).join('')}</div>`;
    if(page==='charts')return file+visuals.render();
    if(page==='quality'){
      const stats=[
        [t("Rows"),fmt(rows),'layers','gold'],[t("Columns"),fields.length,'table','blue'],
        [t("Complete cells"),pct(cells-missing,cells),'check','mint'],[t("Duplicate rows"),fmt(duplicates),'help','purple']
      ];
      const mixed=fields.filter(c=>c.type==='Mixed');
      const worst=fields.reduce((a,b)=>a.missing>=b.missing?a:b);
      const findings=[
        [missing?`${t("{0} empty cells",fmt(missing))}`:t("All cells populated"),missing?`${t("{0} has the most gaps, with {1} missing values ({2}).",safe(worst.name),fmt(worst.missing),pct(worst.missing,rows))}`:t("No nulls, absent fields or blank strings found.")],
        [`${t("{0} repeated rows",fmt(duplicates))}`,duplicates?t("Check whether repeated records represent separate events before removing any."):t("Each row is distinct after grouping blank cells and nulls.")],
        [`${t("{0} mixed-type columns",mixed.length)}`,mixed.length?`${t("Review the format of {0} before aggregation.",mixed.slice(0,3).map(f=>safe(f.name)).join(', '))}`:t("Values within each populated column follow a consistent inferred type.")]
      ];
      return file+`<div class="metrics">${stats.map(([key,value,glyph,color])=>`<article class="card metric ${color}"><h2>${icon(glyph)}${key}</h2><strong>${value}</strong></article>`).join('')}</div>`+
        qualityPanel(result,{safe,fmt})+section(icon('spark')+t("Quality findings"),findings.map(([title,desc])=>`<div class="finding"><b>${title}</b><p>${desc}</p></div>`).join(''));
    }
    const cell=v=>v===null?`<small>${t("Empty")}</small>`:safe(v);
    const fieldTable=`<div class="scroll field-table" tabindex="0"><table><thead><tr><th>${t("Column")}</th><th>${t("Type")}</th><th>${t("Distinct")}</th><th>${t("Missing")}</th><th>${t("Complete")}</th><th>${t("Min")}</th><th>${t("Max")}</th></tr></thead>
      <tbody>${fields.map(c=>`<tr><td>${safe(c.name)}</td><td>${t(c.type)}</td><td>${fmt(c.distinct)}</td><td>${fmt(c.missing)}</td><td>${pct(rows-c.missing,rows)}</td><td>${c.min??'—'}</td><td>${c.max??'—'}</td></tr>`).join('')}</tbody></table></div>
      <div class="field-stack">${fields.map(c=>`<details><summary>${safe(nameOf(c.name))}<small>${t(c.type)}</small></summary><small>${safe(c.name)}</small>
        <p>${t("{0} distinct · {1} missing · {2} complete",fmt(c.distinct),fmt(c.missing),pct(rows-c.missing,rows))}</p>
        ${c.type==='Number'?`<p>${t("Min {0} · Max {1}",c.min,c.max)}</p>`:''}</details>`).join('')}</div>`;
    const sample=`<div class="scroll preview" tabindex="0"><table><thead><tr>${fields.map(c=>`<th>${safe(c.name)}</th>`).join('')}</tr></thead><tbody>
      ${preview.map(row=>`<tr>${row.map(v=>`<td>${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="record-stack"><select aria-label="${t("Preview row")}" id="record">${preview.map((_,i)=>`<option value="${i}" ${record===i?'selected':''}>${t("Row {0} of {1}",i+1,preview.length)}</option>`).join('')}</select>
      <dl>${fields.map((f,i)=>`<dt>${safe(nameOf(f.name))}</dt><dd>${cell(preview[record][i])}</dd>`).join('')}</dl></div>`;
    return file+section(t("Data preview"),`<p>${t("First {0} rows of the full file. Long text is truncated.",preview.length)}</p>`+sample)+
      section(t("Column profile"),fieldTable)+section(t("Frequent values"),`<select id="field" aria-label="${t("Profile column")}">${fields.map((c,i)=>`<option value="${i}" ${selected===i?'selected':''}>${safe(c.name)}</option>`).join('')}</select><div id="frequencies">${frequencies()}</div>`);
  }
  function frequencies(){
    const {top,missing}=result.fields[selected];
    const n=result.rows-missing;
    if(!n)return `<p>${t("This column has no populated cells.")}</p>`;
    return `<p>${t("Up to six values · Share of {0} populated cells",fmt(n))}</p>`+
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
    selected=record=0;
    page='charts';
    visuals=null;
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
        visuals=createVisuals({safe,fmt,pct,root,profile:result,options:data.options,charts:data.charts,worker});
        let pending=null;
        worker.onmessage=({data})=>{
          if(data.chartRequest){visuals.receive(data);return}
          if(!pending)return;
          const {resolve,reject}=pending;
          pending=null;
          if(data.answer)resolve(data.answer);
          else reject(Error('Analysis failed'));
        };
        worker.onerror=()=>{pending?.reject(Error('Worker stopped'));pending=null;reader=null;setFile(null)};
        function ask(question,context,language){
          return new Promise((resolve,reject)=>{
            if(reader!==worker||pending)return reject(Error('File unavailable'));
            pending={resolve,reject};
            worker.postMessage({question,context,language});
          });
        }
        setFile({name,profile:result,ask});
      }else worker.terminate();
      repaint();
    }
    job={worker,timeout:setTimeout(()=>finish({error:"Analysis timed out. Try a smaller file."}),20000)};
    worker.onmessage=e=>finish(e.data);
    worker.onerror=()=>finish({error:"The analysis worker failed. Reload the page and try again."});
    worker.postMessage(file);
    repaint();
  }
  root.addEventListener('change',e=>{
    if(e.target.id==='localFile')open(e.target.files[0]);
    if(e.target.matches('select[data-viz]'))visuals.change(e.target);
    if(e.target.id==='record'){
      record=Number(e.target.value);
      repaint();
      root.querySelector('#record').focus({preventScroll:true});
    }
    if(e.target.id==='field'){
      selected=Number(e.target.value);
      document.getElementById('frequencies').innerHTML=frequencies();
    }
  });
  root.addEventListener('input',e=>{
    if(e.target.matches('.viz-plot input'))visuals.inspect(Number(e.target.value));
  });
  root.addEventListener('click',e=>{
    const tab=e.target.closest('.file-tabs button');
    if(tab){
      page=tab.dataset.page;
      repaint();
      root.querySelector('.file-tabs [aria-pressed=true]').focus({preventScroll:true});
      return;
    }
    const chartButton=e.target.closest('.viz button');
    if(chartButton){visuals.click(chartButton);return}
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
