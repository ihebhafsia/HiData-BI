import {language,t,decimal,locale} from './i18n.js';
import {reportQuery,fileQuery} from './query-language.js';
import {classify,clean} from './intents.js';
const fmt=n=>n.toLocaleString(locale,{maximumSignificantDigits:10});
const pct=(n,d)=>d?decimal(100*n/d,2)+'%':'—';
const display=s=>s.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const refuse=detail=>({unsupported:true,title:t("I need a different question"),detail,method:t("No calculation performed.")});
const includes=(text,key)=>key&&(' '+text+' ').includes(' '+key+' ');
const top=rows=>[...rows].sort((a,b)=>b[1]-a[1]).slice(0,6);
const unsupported=/\b(predict|forecast|tomorrow|yesterday|future|trends?|correlation|regression|next month|last year|last month|delete|update|remove|sql|draw|image|weather|caused|why did|yoy|monthly|yearly)\b/;
const limits=()=>t("Ask for one count, a percentage or a breakdown. The published tables contain aggregate counts for one revision.");
const fileHelp=()=>t("Try the quality score, missing values or a calculation using an exact column name.");

function answerReport(question,report,context={}){
  const q=reportQuery(question);
  if(!q||unsupported.test(q)||/[<>!=]/.test(question))return refuse(limits());
  const {overview:o,splits,licenses,coverage}=report;
  const matches=splits.filter(s=>includes(q,clean(s.split)));
  const single=matches.length===1?matches[0]:null;
  const follow=/^(and |what about|how about|et |in |for |only |just )/.test(q);
  const split=single||(!matches.length&&follow&&!/\b(all|every|overall|total|by split)\b/.test(q)
    ?splits.find(s=>s.split===context.split):null);
  const base=split||o;
  const scope=split?display(split.split):t("All splits");
  const intent=classify(q);
  const licenseNames=[...new Set(licenses.map(r=>r.source_license))];
  const names=licenseNames.filter(l=>includes(q,clean(l)));
  const license=names.length||/\blicen[cs]es?\b/.test(q)||intent==='license';
  const bySplit=matches.length>1||/\b(splits|by split|each split|per split|which split|what split|compare|across split|quel split)\b/.test(q);
  if(!matches.length&&(/\b(?:in|for|from) (?:the )?\w+ split\b/.test(q)&&!bySplit||/\b(?:in|from) (?!the |this |my |all |each |every |ultraterminal|training|total|our |dataset|known |a )\w+$/.test(q)&&!names.length&&!coverage.some(c=>includes(q,clean(c.field)))))
    return refuse(t("Available splits include {0}.",splits.map(s=>display(s.split)).join(", ")));
  if(/\b(unqualified|not qualified|not unknown|not ineligible|neither|without|vs|versus)\b/.test(q)&&matches.length<2)return refuse(limits());
  if(/\bineligible\b/.test(q)&&/\beligible\b/.test(q))return refuse(limits());
  const wantsRate=/\b(rates?|percentages?|percent|shares?|proportions?|taux)\b/.test(q)||question.includes('%');
  const metrics=[];
  if(/\b(ineligible|not eligible|non eligible|not admissible|excluded|non eligibles)\b/.test(q))metrics.push('not_eligible');
  else if(/\b(eligible|eligibles|eligibility|admissible|training ready|allowed|trainable)\b/.test(q))metrics.push('eligible');
  if(/\b(unknown|undecided|unresolved|inconnu|inconnus|unclassified|missing permissions)\b/.test(q)){
    if(metrics[0]==='eligible'&&q.includes('eligibility')&&!q.includes('eligible'))metrics.pop();
    metrics.push('unknown');
  }
  if(/\b(qualified|nine point|qualifies)\b/.test(q))metrics.push('qualified');
  if(metrics.length>1)return refuse(t("Please ask about one status at a time. Qualification and training status are separate measures."));
  const metric=metrics[0]||({eligible:'eligible',excluded:'not_eligible',unknown:'unknown',qualified:'qualified'})[intent]||
    ((follow||single&&q===clean(single.split))&&context.metric)||'tasks';
  const metricName={eligible:t("eligible tasks"),not_eligible:t("ineligible tasks"),unknown:t("tasks with unknown eligibility"),qualified:t("nine-point qualified tasks"),tasks:t('tasks')}[metric];
  const value=s=>metric==='not_eligible'?s.tasks-s.eligible-s.unknown:s[metric];
  const answer=(title,detail,method,bars=[],ctx={metric,split:split?.split})=>({title,detail,method,bars,context:ctx});
  if(/\b(salary|sales|revenue|profit|cost|price|users|customers|income|age|average|median)\b/.test(q))return refuse(limits());
  if(/\b(where .* equals|excluding|except|yesterday|less than|more than|at least|202[0-9])\b/.test(q))return refuse(limits());
  if(/\b(quality score|duplicates?|outliers?|anomalies)\b/.test(q))return refuse(t("Row-level checks require a file. Use Analyze file to calculate a quality score and inspect outliers."));
  if(license){
    if(split||bySplit||metric==='qualified')return refuse(t("Licenses are grouped by training status only. A split or qualification breakdown by license is unavailable."));
    if(names.length>1)return refuse(t("Please name one license at a time."));
    const groups=new Map();
    for(const row of licenses){
      if(metric==='tasks'||row.eligibility===metric)groups.set(row.source_license,(groups.get(row.source_license)||0)+row.tasks);
    }
    if(wantsRate&&metric!=='tasks'){
      const totals=new Map();
      for(const row of licenses)totals.set(row.source_license,(totals.get(row.source_license)||0)+row.tasks);
      const rates=[...totals].filter(([key,n])=>n>0&&(!names.length||key===names[0]))
        .map(([key,n])=>[key,100*(groups.get(key)||0)/n]);
      rates.sort((a,b)=>/\b(lowest|smallest)\b/.test(q)?a[1]-b[1]:b[1]-a[1]);
      if(!rates.length)return refuse(limits());
      const [key,r]=rates[0];
      return {...answer(`${key} · ${decimal(r,2)}%`,`${t("{0} of {1} tasks with this label are in the selected category ({2}).",fmt(groups.get(key)||0),fmt(totals.get(key)),metricName)}`,t("Licenses · Within-license percentage"),rates.slice(0,6),{}),percent:true};
    }
    const bars=top([...groups]);
    const key=names[0]||bars[0]?.[0];
    if(!key||(!names.length&&/\b(for|under|with)\s+\w+/.test(q)&&!q.includes('for training')))return refuse(t("Try “Which licenses have the most eligible tasks?” or name an exact license."));
    const n=groups.get(key)||0;
    const total=licenses.filter(r=>r.source_license===key).reduce((s,r)=>s+r.tasks,0);
    return answer(`${key} · ${fmt(n)} ${metricName}`,`${t("{0} tasks carry this exact license label. {1} of all {2} carry it.",fmt(total),pct(n,value(o)),metricName)}`,t("License groups · Sum of task counts"),names.length?[[key,n]]:bars,{});
  }
  const field=coverage.find(c=>includes(q,clean(c.field)));
  if((intent==='missing'||/\b(coverage|completeness|metadata|missing|data quality|nulls?|blanks?|manquant\w*)\b/.test(q))&&metric==='tasks'){
    if(split||bySplit)return refuse(t("Field coverage is only available across all splits."));
    const bars=top(coverage.map(c=>[t(display(c.field)),c.tasks-c.populated]));
    const cells=coverage.reduce((n,c)=>n+c.tasks,0);
    const filled=coverage.reduce((n,c)=>n+c.populated,0);
    if(field)return answer(`${t("{0} missing in {1}",fmt(field.tasks-field.populated),field.field)}`,`${t("{0} of {1} values are present. {2} are missing.",fmt(field.populated),fmt(field.tasks),pct(field.tasks-field.populated,field.tasks))}`,t("Coverage · Tasks minus populated cells"),[],{});
    return answer(`${t("{0}% metadata completeness",fmt(o.metadata_completeness_pct))}`,`${t("{0} of {1} cells are populated. {2} has the most gaps, with {3} missing.",fmt(filled),fmt(cells),bars[0][0],fmt(bars[0][1]))}`,t("Coverage · Missing cells by field"),bars.filter(b=>b[1]),{});
  }
  if(intent==='priority'||/\b(prioritize|investigate|review first|fix first)\b/.test(q)){
    if(split)return refuse(t("Ask which split to review first across the dataset."));
    const bars=top(splits.map(s=>[display(s.split),s.unknown]));
    if(!o.unknown)return answer(t("No unknown statuses"),t("Every task has a recorded training status."),t("Overview · Unknown count"),[],{});
    return answer(`${t("Review {0} first",bars[0][0])}`,`${t("{0} of {1} unknowns ({2}) are in this split. Resolving them would leave {3} unknown. Check permissions before training.",fmt(bars[0][1]),fmt(o.unknown),pct(bars[0][1],o.unknown),fmt(o.unknown-bars[0][1]))}`,t("Splits · Ranked by unknown task count"),bars,{metric:'unknown'});
  }
  if(/\b(why|pourquoi)\b/.test(q)){
    if(metric==='unknown')return answer(t("Training status is missing"),`${t("{0} tasks in {1} have no recorded training decision. The report cannot establish why the source omitted it.",fmt(base.unknown),scope)}`,t("Training admissibility · Missing metadata"));
    return refuse(t("These aggregates describe counts and rates. They do not establish causes."));
  }
  if(/\bknown (training )?(eligibility|status|decisions)\b/.test(q)&&!(/\b(among|of known|eligible|rate)\b/.test(q))){
    if(bySplit)return refuse(limits());
    const knownCount=base.tasks-base.unknown;
    return answer(`${t("{0} known decisions",fmt(knownCount))}`,`${t("{0} · {1} of all {2} tasks have a recorded decision.",scope,pct(knownCount,base.tasks),fmt(base.tasks))}`,t("Total tasks minus unknown tasks"),[],{});
  }
  if(bySplit&&/\b(no|zero)\b/.test(q)){
    const empty=splits.filter(s=>value(s)===0).map(s=>display(s.split));
    return answer(empty.join(', ')||t("No matching splits"),`${t("{0} splits have zero {1}.",empty.length,metricName)}`,t("Splits · Count equals zero"),[],{metric});
  }
  const known=/\b(among known|of known|with known|known status|known decisions)\b/.test(q);
  if(known&&(metric!=='eligible'||bySplit))return refuse(t("Try “What is the eligibility rate among known decisions?” for one split or the full dataset."));
  if(metric==='tasks'&&wantsRate&&(split||bySplit)){
    const bars=top(splits.map(s=>[display(s.split),s.tasks/o.tasks*100]));
    const selected=split||splits.find(s=>display(s.split)===bars[0][0]);
    return {...answer(`${display(selected.split)} · ${pct(selected.tasks,o.tasks)}`,`${t("{0} of {1} tasks are in this split.",fmt(selected.tasks),fmt(o.tasks))}`,t("Split count ÷ all tasks"),bars,{metric,split:split?.split}),percent:true};
  }
  if(bySplit||(!split&&(intent==='split'||/\b(biggest|largest|smallest|highest|lowest|most|fewest)\s+split\b/.test(q)))){
    const rate=metric!=='tasks'&&wantsRate;
    const ascending=/\b(least|lowest|smallest|fewest)\b/.test(q);
    const bars=(matches.length>1?matches:splits).map(s=>[display(s.split),rate?100*value(s)/s.tasks:value(s)])
      .sort((a,b)=>ascending?a[1]-b[1]:b[1]-a[1]);
    const n=bars[0][1];
    const leaders=bars.filter(b=>b[1]===n).map(b=>b[0]).join(language==='ar'?' و':language==='fr'?' et ':' and ');
    return {...answer(`${leaders} · ${rate?decimal(n,2)+'%':fmt(n)+' '+metricName}`,t("Ranked by {0}, {1} first.",rate?t("within-split percentage of {0}",metricName):metricName,t(ascending?'lowest':'highest')),t("Split comparison")+' · '+(rate?t("Count divided by split size"):t("Task count")),bars,{metric}),percent:rate};
  }
  if(metric!=='tasks'){
    const n=value(base),denom=known?base.tasks-base.unknown:base.tasks;
    if(!denom)return answer(t("No known training decisions"),`${t("All {0} tasks in {1} have unknown eligibility.",fmt(base.tasks),scope)}`,t("Splits · No denominator"));
    const bars=split||known?[]:top(splits.map(s=>[display(s.split),value(s)]));
    return answer(`${fmt(n)} ${metricName}`,`${t("{0} · {1} of {2} {3}.",scope,pct(n,denom),fmt(denom),known?t("tasks with known status"):t('tasks'))}`+(metric==='unknown'?' '+t("Training decisions are missing for these tasks."):''),`${scope} · ${fmt(n)} ÷ ${fmt(denom)}`,bars);
  }
  if(split||intent==='count'||intent==='summary'||/\b(total tasks|how many (tasks|records|rows)|summarize|summary|overview|combien de taches)\b/.test(q)){
    const bars=[[t("Eligible"),base.eligible],[t("Not eligible"),base.tasks-base.eligible-base.unknown],[t("Unknown"),base.unknown]];
    return answer(`${t("{0} tasks",fmt(base.tasks))} · ${scope}`,`${t("{0} eligible for training, {1} unknown and {2} ineligible. {3} carry the nine-point quality flag.",fmt(base.eligible),fmt(base.unknown),fmt(base.tasks-base.eligible-base.unknown),fmt(base.qualified))}`,scope+' · '+t("Training status counts"),bars);
  }
  return refuse(limits());
}
function fieldMentions(question,fields){
  // Quoting a field disambiguates names like "total" or "quality score".
  const used=[],names=[];
  let rest=' '+clean(question)+' ';
  const quotes=Array.from(question.matchAll(/"([^"]+)"/g),m=>m[1]);
  const candidates=fields.map((field,i)=>({i,key:clean(field.name),name:field.name})).sort((a,b)=>b.key.length-a.key.length);
  for(const {i,key,name} of candidates){
    if(quotes.length&&!quotes.includes(name))continue;
    if(!key||!rest.includes(' '+key+' '))continue;
    if(!quotes.length&&candidates.filter(c=>c.key===key).length>1)return {error:true};
    used.push(i);
    names.push(name);
    rest=rest.replace(' '+key+' ',' ');
  }
  if(quotes.some(q=>!names.includes(q)))return {error:true};
  return {used,rest:rest.trim()};
}
const operators=[
  ['average',/\b(mean|avg|average|moyenne)\b/],['median',/\b(median|mediane)\b/],
  ['max',/\b(maximum|max|highest|largest|biggest|plus grand)\b/],['min',/\b(minimum|min|lowest|smallest|plus petit)\b/],
  ['sum',/\b(sum|total|add up|somme)\b/],['distinct',/\b(distinct|unique|uniques)\b/],
  ['frequency',/\b(top|most common|distribution|frequent|frequency|breakdown|repartition)\b/]
];
function compute(op,values){
  if(op==='distinct')return new Set(values).size;
  if(op==='count')return values.length;
  if(!values.length)return null;
  const nums=values.map(Number);
  if(op==='median'){
    nums.sort((a,b)=>a-b);
    const i=Math.floor(nums.length/2);
    return nums.length%2?nums[i]:nums[i-1]/2+nums[i]/2;
  }
  if(op==='min'||op==='max')return nums.reduce((a,b)=>Math[op](a,b));
  const sum=nums.reduce((a,b)=>a+b,0);
  return op==='average'?sum/nums.length:sum;
}
function answerFile(question,p,series,context={}){
  const {rows,fields,quality,missing,duplicates}=p;
  const {used,rest:raw,error}=fieldMentions(question,fields);
  if(error)return refuse(t("Use the exact column name in double quotes."));
  const rest=fileQuery(raw);
  const leftoverFilter=/\b(in|from|for|with) (?!the (file|data|dataset|table)$|this (file|dataset|table)$|my (data|file|dataset)$|each |every |all |the column|the field|my file)\w+/.test(rest);
  if(!question.trim()||leftoverFilter||unsupported.test(rest)||/[<>!=]/.test(question)||/\b(where|filter|excluding|except|greater than|less than|above|below|between|only|over|under|when|if|without)\b/.test(rest))
    return refuse(t("Filters, predictions and time comparisons are unavailable.")+' '+fileHelp());
  const intent=classify(rest);
  const result=(title,detail,method,bars=[],ctx={})=>({title,detail,method,bars,context:ctx});
  const checks=quality.checks;
  const isGroup=/\b(by|per|par|grouped)\b/.test(rest);
  const mentions=used.map(i=>fields[i]);
  if(!isGroup&&used.length<=1){
    if(/\b(missing|empty|gaps|blanks?|nulls?|manquant\w*|completeness)\b/.test(rest)||intent==='missing'){
      const f=mentions[0],n=f?f.missing:missing,d=f?rows:p.cells;
      const bars=f?[]:top(fields.map(c=>[c.name,c.missing]).filter(([,x])=>x));
      return result(t("{0} missing cells",fmt(n)),t("{0} of {1} cells {2} are empty.",pct(n,d),fmt(d),f?t("in {0}",f.name):t("in this file"))+(bars.length?` ${t("Start with {0}.",bars[0][0])}`:''),t("Null, absent or blank cells"),bars);
    }
    if(!used.length&&(intent==='duplicate'||/\b(duplicate\w*|repeated rows|rows are repeated|doublons)\b/.test(rest)))
      return result(`${t("{0} repeated rows",fmt(duplicates))}`,`${t("{0} distinct rows remain when later copies are excluded. Confirm that repetitions are unintentional.",fmt(rows-duplicates))}`,t("All columns · Normalized blanks"));
    if(intent==='outlier'||/\b(outliers?|anomal\w*|unusual|extreme|aberrant\w*)\b/.test(rest)){
      const scanned=quality.numeric.filter(b=>!used.length||b.column===used[0]);
      if(!scanned.length)return refuse(t("Outlier checks need a numeric column with at least eight values and a positive interquartile range."));
      const bars=top(scanned.map(b=>[fields[b.column].name,series[b.column].filter(v=>v!==null&&(Number(v)<b.low||Number(v)>b.high)).length]));
      const n=used.length?bars[0][1]:checks.outlier;
      return result(`${t("{0} numeric outliers",fmt(n))}`,`${t("{0} numeric column(s) checked.",scanned.length)} ${n?t("Inspect the flagged rows in Analyze file before excluding values."):t("No values outside the calculated ranges.")}`,t("1.5 × interquartile range rule"),bars.filter(([,n])=>n));
    }
    if(!used.length&&(intent==='quality'||/\b(quality|clean|issues|qualite)\b/.test(rest)))
      return result(`${t("Quality score · {0}/100",quality.score)}`,`${t("{0} of {1} rows passed all structural checks. Outliers are reviewed separately.",fmt(quality.passed),fmt(rows))}`,t("Complete, distinct and type-consistent rows ÷ all rows"),[[t("Missing cells"),missing],[t("Repeated rows"),duplicates],[t("Type conflicts"),checks.type]]);
    if(!used.length&&intent==='type')return result(`${t("{0} type conflicts",fmt(checks.type))}`,fields.filter(c=>c.type==='Mixed').map(c=>c.name).join(', ')||t("No mixed columns found."),t("Majority type among populated values"));
    if(!used.length&&(intent==='columns'||/\b(columns|fields|schema|colonnes)\b/.test(rest)))return result(`${t("{0} columns",fields.length)}`,fields.map(f=>f.name+' ('+t(f.type)+')').join(', '),t("Inferred types · All rows"));
    if(!used.length&&(intent==='summary'||intent==='count'||/\b(row|rows|records|lignes|summary|summarize|overview|data points)\b/.test(rest))&&!/\b(sum|average|median|mean|minimum|maximum)\b/.test(rest))
      return result(`${t("{0} rows · {1} columns",fmt(rows),fields.length)}`,`${t("{0} missing cells, {1} duplicate rows and {2} numeric outliers. Quality score {3}/100.",fmt(missing),fmt(duplicates),fmt(checks.outlier),quality.score)}`,t("Full file · Structural checks and outlier scan"));
  }
  if(operators.filter(([,re])=>re.test(rest)).length>1)return refuse(t("Please ask for one calculation at a time."));
  let op=operators.find(([,re])=>re.test(rest))?.[0];
  if(!op&&operators.some(([key])=>key===intent))op=intent;
  if(/\b(count|how many|combien)\b/.test(rest)&&!['distinct','frequency'].includes(op))op='count';
  const follow=/^(and|what about|how about|et |its |same |now )/.test(rest)||/\b(its|that column|it)\b/.test(rest);
  if(!op&&follow)op=context.op;
  if(!used.length&&context.field!==undefined&&(follow||/^(what is |whats )?(the )?(average|sum|mean|median|max|min|maximum|minimum)$/.test(rest)))used.push(context.field);
  if(isGroup){
    const parts=question.split(/\s+(?:grouped\s+)?(?:by|per|par|حسب)\s+/i);
    if(parts.length!==2)return refuse(t("Use “sum of [numeric column] by [group column]”."));
    const left=fieldMentions(parts[0],fields),right=fieldMentions(parts[1],fields);
    if(left.error||right.error||right.used.length!==1||left.used.length>1)return refuse(t("Name one grouping field after “by”."));
    const group=right.used[0],measure=left.used[0];
    if(!op&&/\b(rows|records|lignes)\b/.test(rest))op='count';
    if(!op||op==='frequency'||(measure===undefined&&op!=='count'))return refuse(t("Try “count rows by” followed by a column name."));
    if(!['count','distinct'].includes(op)&&fields[measure].type!=='Number')return refuse(t("Choose a numeric column for this calculation."));
    const groups=new Map();
    let included=0;
    for(let i=0;i<rows;i++){
      const groupValue=series[group][i],v=measure===undefined?1:series[measure][i];
      if(groupValue===null||v===null)continue;
      if(!groups.has(groupValue))groups.set(groupValue,[]);
      groups.get(groupValue).push(v);
      included++;
    }
    const bars=top([...groups].map(([label,vs])=>[String(label).slice(0,120),compute(op,vs)]));
    if(!bars.length||bars.some(([,v])=>!Number.isFinite(v)))return refuse(t("No usable values or the calculation exceeds numeric limits."));
    return result(`${t("{0} of {1} by {2}",t(display(op)),fields[measure]?.name??t('rows'),fields[group].name)}`,`${t("{0} ranks first at {1}. Showing {2} of {3} groups.",bars[0][0],fmt(bars[0][1]),bars.length,fmt(groups.size))}`,`${t("{0} rows with populated inputs · Descending",fmt(included))}`,bars);
  }
  if(used.length!==1||/\b(are|is) (eligible|unknown|qualified|ineligible)\b/.test(rest))return refuse(fileHelp());
  const index=used[0],f=fields[index],ctx={field:index,op};
  if(op==='frequency'||(!op&&(!rest||/^(describe|summarize|tell me about|profile)$/.test(rest)))){
    if(!f.top.length)return refuse(t("This column contains no populated values."));
    return result(`${f.name} · ${t("{0} distinct values",fmt(f.distinct))}`,`${t(f.type)} · ${t("{0} missing",fmt(f.missing))}.${f.type==='Number'?` ${t("Range {0} to {1}.",fmt(f.min),fmt(f.max))}`:''}`,t("Most frequent values · Counts excluding blanks"),f.top,ctx);
  }
  if(!op)return refuse(fileHelp());
  if(!['count','distinct'].includes(op)&&f.type!=='Number')return refuse(`${t("{0} is {1}. Choose a numeric column or ask for its most common values.",f.name,t(f.type).toLowerCase())}`);
  const values=series[index].filter(v=>v!==null);
  const n=compute(op,values);
  if(!Number.isFinite(n))return refuse(t("The calculation has no usable values or exceeds numeric limits."));
  return result(op==='distinct'?`${t("{0} distinct values in {1}",fmt(n),f.name)}`:`${t("{0} of {1} · {2}",t(display(op)),f.name,fmt(n))}`,`${t("{0} populated values used. {1} missing values excluded.",fmt(values.length),fmt(f.missing))}`,`${t("{0} · {1} over all populated rows",f.name,language==='en'?op:t(display(op)))}`,[],ctx);
}
export {answerFile,answerReport};
