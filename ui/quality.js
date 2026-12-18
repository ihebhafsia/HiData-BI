import {icon} from './icons.js';
const rules={
  missing:['Missing cells','Use the original source to check empty cells before filling gaps.'],
  duplicate:['Repeated rows','Only later copies are listed. Confirm whether each is a separate event.'],
  type:['Type conflicts','Check the column format. If no type has a majority, review every populated value in that column.'],
  outlier:['Numeric outliers','Check units and source records. Unusually large or small values can be valid.']
};
function qualityPanel(result,{safe,fmt}){
  const {rows,fields,quality:{score,passed,checks,numeric,examples}}=result;
  const first=Object.keys(rules).find(k=>checks[k]>0)||'outlier';
  const scoreLabel=passed<rows&&score===100?'>99.9':passed>0&&!score?'&lt;0.1':score;
  const color=passed===rows?'mint':'gold';
  const formatBound=n=>n.toLocaleString('en-US',{maximumSignificantDigits:6});
  const tabs=Object.entries(rules).map(([key,[title]])=>`
    <button data-rule="${key}" aria-pressed="${first===key}" aria-controls="review-${key}">
      <span>${title}</span><b class="${checks[key]?'gold':'mint'}">${fmt(checks[key])}</b>
    </button>`).join('');
  const panels=Object.entries(rules).map(([key,[title,tip]])=>{
    const items=examples[key];
    const empty=key==='outlier'&&!numeric.length?'No numeric columns met the sample size and spread requirements.':`No ${title.toLowerCase()} found.`;
    const list=items.length?`<div class="scroll reviewRows" tabindex="0">
      <table aria-label="${title}"><thead><tr><th>Row</th><th>Column</th><th>Value</th><th>Review</th></tr></thead>
      <tbody>${items.map(({row,column,value,note})=>`<tr><td>${fmt(row)}</td>
      <td>${column===null?'Entire row':safe(fields[column].name)}</td><td>${safe(value)}</td><td>${safe(note)}</td></tr>`).join('')}</tbody></table>
      </div><p>Showing ${fmt(items.length)} of ${fmt(checks[key])} flags. Data rows start at 1 and exclude headers.</p>`:'';
    const thresholds=key==='outlier'&&numeric.length?`<details class="ranges"><summary>Numeric ranges (${numeric.length})</summary>
      ${numeric.map(({column,low,high,median})=>`<p><b>${safe(fields[column].name)}</b> · ${formatBound(low)} to ${formatBound(high)} · Median ${formatBound(median)}</p>`).join('')}</details>`:'';
    return `<div id="review-${key}" data-review="${key}" ${first===key?'':'hidden'}><p>${items.length?tip:empty}</p>${list}${thresholds}</div>`;
  }).join('');
  return `<section class="card quality-panel">
    <div class="heading"><h2>${icon('shield')}Data quality</h2></div>
    <div class="score-grid">
      <div class="score-block ${color}">
        <div class="score-dial" style="--rate:${100*passed/rows}%"><strong>${scoreLabel}</strong><small>/ 100</small></div>
        <div><b>${fmt(passed)} of ${fmt(rows)} rows passed</b><p>Numeric outliers are flagged separately.</p></div>
      </div>
      <div class="review-tabs">${tabs}</div>
    </div>
    <div aria-live="polite">${panels}</div>
    <details class="method"><summary>How the score works</summary>
      <p>The score is the percentage of complete, non-repeated rows that match the most common type in each column. Each row can lose credit once. The first copy of a row passes the duplicate check. Mixed columns require a type present in more than half of populated cells.</p>
      <p>Numeric columns with at least eight values and a positive interquartile range are checked for values beyond 1.5 times that range below the first quartile or above the third. Review these separately. A high score cannot guarantee factual accuracy.</p>
    </details>
  </section>`;
}
export {qualityPanel};
