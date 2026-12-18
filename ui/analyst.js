import {icon} from './icons.js';
import {answerReport} from './questions.js';
function createAnalyst({getReport,safe,download}){
  const root=document.getElementById('view');
  const session=()=>({history:[],context:{},busy:false});
  const sessions={report:session(),file:session()};
  let active='report',file=null;
  const source=()=>active==='file'?file.name:'UltraTerminal';
  const format=(n,percent)=>percent?n.toFixed(2)+'%':n.toLocaleString('en-US',{maximumSignificantDigits:8});

  function setFile(next){
    file=next;
    sessions.file=session();
    active=file?'file':'report';
    if(location.hash==='#analyst')paint();
  }
  function prompts(){
    if(active==='report')return [
      'Which split has the most unknown tasks?',
      'Compare eligibility rates by split',
      'Which fields have missing values?',
      'What should I prioritize?'
    ];
    const fields=file.profile.fields;
    const numeric=fields.find(f=>f.type==='Number');
    const group=fields.find(f=>f.type==='Text'&&f.distinct<=100);
    const quote=f=>'"'+f.name+'"';
    return [
      'What is my data quality score?',
      'Which columns have missing values?',
      numeric?'What is the average of '+quote(numeric)+'?':'How many rows are repeated?',
      numeric&&group?'Sum of '+quote(numeric)+' by '+quote(group):numeric?'Show numeric outliers':'Most common values in '+quote(group||fields[0])
    ];
  }
  function bars(answer){
    if(!answer.bars?.length)return '';
    const max=Math.max(...answer.bars.map(([,v])=>Math.abs(v)),0);
    return `<div class="ask-bars">${answer.bars.map(([label,n])=>`
      <div><span>${safe(label)}</span><b>${format(n,answer.percent)}</b>
      <div class="track ${n<0?'coral':'gold'}"><i style="width:${max?100*Math.abs(n)/max:0}%"></i></div></div>`).join('')}</div>`;
  }
  function entry({question,answer}){
    return `<article class="exchange"><div class="question">${safe(question)}</div>
      <div class="reply"><span class="spark">${icon('spark')}</span>
      <div><h2>${safe(answer.title)}</h2><p>${safe(answer.detail)}</p>${bars(answer)}
      <small>${icon(answer.unsupported?'help':'database')}${safe(source())} · ${safe(answer.method)}</small></div></div></article>`;
  }
  function render(){
    const report=getReport();
    if(!file&&!report)return '<section class="card">Open a local dataset to start. <a class="more" href="#analyze">Analyze file</a></section>';
    const {history,busy}=sessions[active];
    const local=active==='file';
    const fields=local?file.profile.fields.map(f=>f.name):['Hard','Cyber','Coding','Knowledge work'];
    const examples=prompts();
    const buttons=examples.map((q,i)=>`<button type="button" data-prompt="${i}" ${busy?'disabled':''}>${icon(['spark','ring','table','layers'][i])}<span>${safe(q)}</span>${icon('arrow')}</button>`).join('');
    return `<section class="card ask-card">
      <div class="ask-tools">
        <label>${icon('database')}<select aria-label="Question dataset" id="askSource">
          ${report?`<option value="report" ${local?'':'selected'}>UltraTerminal</option>`:''}
          ${file?`<option value="file" ${local?'selected':''}>${safe(file.name)}</option>`:''}
        </select></label>
        <a href="#analyze" class="more">${icon(local?'table':'upload')}${local?'File profile':'Analyze file'}</a>
        ${history.length?`<button type="button" class="icon" title="Save conversation" aria-label="Save conversation" data-chat="save">${icon('download')}</button>
        <button type="button" class="control" data-chat="clear">New chat</button>`:''}
      </div>
      <div class="ask-log" role="log" tabindex="0" aria-label="Question history">
        ${history.length?history.map(entry).join(''):`<div class="ask-intro">
          <span class="spark">${icon('spark')}</span>
          <h2>What would you like to explore?</h2>
          <p>${local?`${file.profile.rows.toLocaleString('en-US')} rows · ${fields.length} columns`:`${report.overview.tasks.toLocaleString('en-US')} tasks · ${report.splits.length} splits`} · ${safe(source())}</p>
          <div class="ask-starters">${buttons}</div>
        </div>`}
        ${busy?'<p role="status">Calculating…</p>':''}
      </div>
      <details class="ask-guide"><summary>${local?'Columns and examples':'Splits and examples'}</summary>
        <p>${safe(fields.join(' · '))}</p>
        <p>${local?'Use double quotes around column names. Ask for a sum, average, median, minimum, maximum, distinct count, common values or a breakdown by category.':'Ask about training status, splits, licenses, qualification or field coverage. This report covers one dataset revision.'}</p>
        ${history.length?`<div class="ask-starters">${buttons}</div>`:''}
      </details>
      <form id="askForm" class="ask-input">
        <input id="askText" aria-label="Your question" autocomplete="off" spellcheck="false" required maxlength="480" placeholder="${local?'Ask about your file…':'Ask about UltraTerminal…'}">
        <button class="primary" aria-label="Send question" ${busy?'disabled':''}>${icon('arrow')}</button>
      </form>
      <small class="ask-notice">${icon('shield')} On-device analysis · Questions stay in this tab</small>
    </section>`;
  }
  function paint(){
    root.innerHTML=render();
    const log=root.querySelector('.ask-log');
    if(log)log.scrollTop=log.scrollHeight;
  }
  async function ask(text){
    const session=sessions[active],key=active;
    const question=text.trim();
    if(!question||session.busy)return;
    session.busy=true;
    let answer;
    try{
      if(key==='report')answer=answerReport(question,getReport(),session.context);
      else{
        paint();
        answer=await file.ask(question,session.context);
      }
    }catch{
      answer={title:'I couldn’t calculate that',detail:'Try a simpler question or reopen the file.',unsupported:true,method:'No result'};
    }
    if(session!==sessions[key])return;
    session.busy=false;
    if(answer.context)session.context=answer.context;
    session.history.push({question,answer});
    if(location.hash==='#analyst'&&active===key){
      paint();
      if(matchMedia('(pointer:fine)').matches)document.getElementById('askText').focus({preventScroll:true});
    }
  }
  root.addEventListener('submit',e=>{
    if(e.target.id!=='askForm')return;
    e.preventDefault();
    ask(document.getElementById('askText').value);
  });
  root.addEventListener('change',e=>{
    if(e.target.id==='askSource'){active=e.target.value;paint()}
  });
  root.addEventListener('click',e=>{
    if(file&&e.target.closest('.file-ask'))active='file';
    const button=e.target.closest('button');
    if(!button)return;
    const {prompt,chat}=button.dataset;
    if(prompt!==undefined)ask(prompts()[Number(prompt)]);
    if(chat==='clear'){sessions[active]=session();paint()}
    if(chat==='save'){
      const messages=sessions[active].history.map(({question,answer:a})=>[
        question,a.title,a.detail,...(a.bars||[]).map(([key,value])=>key+' · '+format(value,a.percent)),a.method
      ].join('\n'));
      download('hidata-conversation.txt',[source(),...messages].join('\n\n'),'text/plain;charset=utf-8');
    }
  });
  return {render,setFile};
}
export {createAnalyst};
