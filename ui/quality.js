import {t,locale} from './i18n.js';
import {icon} from './icons.js';
function rulesForLanguage(){return {
  missing:[t("Missing cells"),t("Use the original source to check empty cells before filling gaps.")],
  duplicate:[t("Repeated rows"),t("Only later copies are listed. Confirm whether each is a separate event.")],
  type:[t("Type conflicts"),t("Check the column format. If no type has a majority, review every populated value in that column.")],
  outlier:[t("Numeric outliers"),t("Check units and source records. Unusually large or small values can be valid.")]
};
}
function noteText(note){
  if(note.startsWith('Matches row '))return t("Matches row {0}",note.slice(12));
  if(note.startsWith('Expected '))return t("Expected {0}",t(note[9].toUpperCase()+note.slice(10)));
  return t(note);
}
function qualityPanel(result,{safe,fmt}){
  const rules=rulesForLanguage();
  const {rows,fields,quality:{score,passed,checks,numeric,examples}}=result;
  const first=Object.keys(rules).find(k=>checks[k]>0)||'outlier';
  const scoreLabel=passed<rows&&score===100?'>99.9':passed>0&&!score?'&lt;0.1':score;
  const color=passed===rows?'mint':'gold';
  const formatBound=n=>n.toLocaleString(locale,{maximumSignificantDigits:6});
  const tabs=Object.entries(rules).map(([key,[title]])=>`
    <button data-rule="${key}" aria-pressed="${first===key}" aria-controls="review-${key}">
      <span>${title}</span><b class="${checks[key]?'gold':'mint'}">${fmt(checks[key])}</b>
    </button>`).join('');
  const panels=Object.entries(rules).map(([key,[title,tip]])=>{
    const items=examples[key];
    const empty=key==='outlier'&&!numeric.length?t("No numeric columns met the sample size and spread requirements."):`${t("No {0} found.",title.toLowerCase())}`;
    const list=items.length?`<div class="scroll reviewRows" tabindex="0">
      <table aria-label="${title}"><thead><tr><th>${t("Row")}</th><th>${t("Column")}</th><th>${t("Value")}</th><th>${t("Review")}</th></tr></thead>
      <tbody>${items.map(({row,column,value,note})=>`<tr><td>${fmt(row)}</td>
      <td>${column===null?t("Entire row"):safe(fields[column].name)}</td><td>${safe(key==="missing"||key==="duplicate"?t(value):value)}</td><td>${safe(noteText(note))}</td></tr>`).join('')}</tbody></table>
      </div><p>${t("Showing {0} of {1} flags. Data rows start at 1 and exclude headers.",fmt(items.length),fmt(checks[key]))}</p>`:'';
    const thresholds=key==='outlier'&&numeric.length?`<details class="ranges"><summary>${t("Numeric ranges ({0})",numeric.length)}</summary>
      ${numeric.map(({column,low,high,median})=>`<p><b>${safe(fields[column].name)}</b> · ${t("{0} to {1} · Median {2}",formatBound(low),formatBound(high),formatBound(median))}</p>`).join('')}</details>`:'';
    return `<div id="review-${key}" data-review="${key}" ${first===key?'':'hidden'}><p>${items.length?tip:empty}</p>${list}${thresholds}</div>`;
  }).join('');
  return `<section class="card quality-panel">
    <div class="heading"><h2>${icon('shield')}${t("Data quality")}</h2></div>
    <div class="score-grid">
      <div class="score-block ${color}">
        <div class="score-dial" style="--rate:${100*passed/rows}%"><strong>${scoreLabel}</strong><small>/ 100</small></div>
        <div><b>${t("{0} of {1} rows passed",fmt(passed),fmt(rows))}</b><p>${t("Numeric outliers are flagged separately.")}</p></div>
      </div>
      <div class="review-tabs">${tabs}</div>
    </div>
    <div aria-live="polite">${panels}</div>
    <details class="method"><summary>${t("How the score works")}</summary>
      <p>${t("The score is the percentage of complete, non-repeated rows that match the most common type in each column. Each row can lose credit once. The first copy of a row passes the duplicate check. Mixed columns require a type present in more than half of populated cells.")}</p>
      <p>${t("Numeric columns with at least eight values and a positive interquartile range are checked for values beyond 1.5 times that range below the first quartile or above the third. Review these separately. A high score cannot guarantee factual accuracy.")}</p>
    </details>
  </section>`;
}
export {qualityPanel};
