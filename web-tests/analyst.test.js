import test from 'node:test';
import assert from 'node:assert/strict';
import {classify} from '../ui/intents.js';
import {answerFile,answerReport} from '../ui/questions.js';
import {profile} from '../server/profile.js';
import report from '../analytics/bi-report.json' with {type:'json'};

const ask=(q,ctx)=>answerReport(q,report,ctx);
function local(rows){
  let columns;
  const p=profile(rows,c=>columns=c);
  return (q,ctx)=>answerFile(q,p,columns,ctx);
}
const sample=local(report.licenses.map(({source_license,eligibility,tasks})=>({source_license,eligibility,tasks})));

test('classify paraphrases on device and abstain on unrelated input',()=>{
  assert.equal(classify('what should I prioritize?'),'priority');
  assert.equal(classify('show me anomaliees'),'outlier');
  assert.equal(classify('How reliable is my dataset?'),'quality');
  assert.equal(classify('purple planets around the sun'),null);
});

test('report starter questions and consistent denominators',()=>{
  assert.match(ask('Which split has the most unknown tasks?').title,/Hard · 1,166/);
  const rates=ask('Compare eligibility rates by split');
  assert.equal(rates.percent,true);
  assert.match(rates.title,/39.42%/);
  assert.match(ask('Which fields have missing values?').title,/82.99%/);
  assert.match(ask('What should I prioritize?').detail,/1,726/);
  assert.match(ask('What is the eligibility rate among known decisions?').detail,/45.15%/);
  assert.match(ask('How many have known eligibility?').title,/2,031/);
  assert.match(ask('Combien de tâches sont éligibles ?').title,/917/);
  assert.match(ask('How many tasks are ineligible?').title,/1,114/);
  assert.match(ask('Which license has the most eligible tasks?').title,/Apache-2.0 · 763/);
  assert.match(ask('Give me a summary').title,/4,923/);
});
test('split follow-ups preserve status, respect zeroes and handle ties',()=>{
  const first=ask('How many unknown tasks are in Hard?');
  assert.match(first.title,/1,166/);
  assert.match(ask('What about Coding?',first.context).title,/14 tasks/);
  assert.match(ask('How many are eligible in Cyber?').title,/^0 /);
  assert.match(ask('Which split has the highest unknown rate?').title,/Cyber and Knowledge work/);
  assert.match(ask('Which splits have no eligible tasks?').title,/Coding, Cyber, Knowledge work/);
});
test('refuse unsupported questions and unavailable cross-table filters',()=>{
  for(const q of ['Can I see a forecast?','How many eligible tasks in sports split?','How many cyber tasks under MIT license?',
    'How many tasks under Apache-2.0 in hard?', 'How many are unqualified?', 'How many tasks were there last month?',
    'What is the quality score?', 'Which planets are purple?', 'What is the average revenue?']){
    assert.equal(ask(q).unsupported,true,q);
  }
});
test('sample file computes over all 22 groups, including rows outside the preview',()=>{
  assert.match(sample('What is my data quality score?').title,/100\/100/);
  assert.match(sample('Which columns have missing values?').title,/0 missing/);
  const first=sample('What is the average of "tasks"?');
  assert.match(first.title,/223.77/);
  assert.match(sample('And the median?',first.context).title,/37$/);
  assert.match(sample('Sum of tasks').title,/4,923/);
  assert.match(sample('Show numeric outliers').title,/2 numeric/);
  assert.equal(sample('Sum of "tasks" by "source_license"').bars[0][1],2881);
  assert.deepEqual(sample('sum of tasks by eligibility').bars,[['unknown',2892],['not_eligible',1114],['eligible',917]]);
});
test('numeric and grouped queries keep zeroes, omit blanks and handle negative values',()=>{
  const file=local([{city:'A',price:'0'},{city:'A',price:'-4'},{city:'B',price:2},{city:'B',price:null}]);
  assert.deepEqual(file('average price by city').bars,[['B',2],['A',-2]]);
  assert.deepEqual(file('count rows by city').bars,[['A',2],['B',2]]);
  assert.match(file('how many distinct city values?').title,/^2 /);
  assert.match(file('minimum of price').title,/-4/);
  assert.match(file('how many missing values in price?').title,/1 missing/);
  assert.match(file('What is the median of price?').title,/· 0$/);
  for(const q of ['average unknown_column','sum of city','sum of price where city = A','average price in France','sum and average of price']){
    assert.equal(file(q).unsupported,true,q);
  }
});
test('avoid guessing overlapping, ambiguous or mixed columns',()=>{
  const file=local([{'Total Due':1,total_due:2,total:3,rating:'x'},{rating:2}]);
  assert.equal(file('sum of total due').unsupported,true);
  assert.match(file('sum of "Total Due"').title,/· 1$/);
  assert.equal(file('average rating').unsupported,true);
});
test('shares use the requested denominator for splits, licenses and coverage',()=>{
  assert.match(ask('What is the share of Hard?').title,/47.25%/);
  assert.match(ask('Which license has the highest eligibility rate?').title,/ODC-By-1.0 · 30.04%/);
  assert.match(ask('what percentage of MIT tasks are eligible?').title,/1.05%/);
  assert.match(ask('What is the percentage of missing usage?').detail,/77.37%/);
});
