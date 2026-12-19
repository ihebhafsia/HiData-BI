import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {messages} from '../ui/messages.js';
import {language,setLanguage,t,fileError} from '../ui/i18n.js';
import {answerFile,answerReport} from '../ui/questions.js';
import {profile} from '../server/profile.js';
import {chartOptions,aggregate} from '../server/charts.js';
import {createVisuals} from '../ui/visuals.js';
const report=JSON.parse(readFileSync('analytics/bi-report.json','utf8'));
const slots=s=>s.match(/\{\d+\}/g)?.sort()??[];
afterEach(()=>setLanguage('en'));

test('catalog preserves interpolation slots and covers static UI messages',()=>{
  for(const [key,translations] of Object.entries(messages)){
    assert.equal(translations.length,2);
    for(const text of translations){
      assert.ok(text.trim());
      assert.deepEqual(slots(text),slots(key),key);
    }
  }
  const shell=readFileSync('index.html','utf8');
  for(const [,key] of shell.matchAll(/data-(?:i18n|label)="([^"]+)"/g))assert.ok(Object.hasOwn(messages,key),key);
  for(const page of ['dashboard','analyze','analyst','questions','visuals','quality']){
    const code=readFileSync('ui/'+page+'.js','utf8');
    for(const [,key] of code.matchAll(/\bt\("([^"]+)"[,)]/g))assert.ok(Object.hasOwn(messages,key),key);
  }
});
test('missing and invalid preferences fall back to English',()=>{
  for(const pref of [null,'xx','toString','__proto__']){
    setLanguage(pref);
    assert.equal(language,'en');
    assert.equal(t('Analyze file'),'Analyze file');
  }
});
test('Arabic and French file errors retain limits, row numbers and literal values',()=>{
  setLanguage('ar');
  assert.equal(fileError('This file exceeds the 20 MB limit.'),'يتجاوز الملف الحد الأقصى البالغ 20 ميغابايت.');
  assert.equal(t('Filter by {0}','$&{1}'),'تصفية حسب $&{1}');
  setLanguage('fr');
  assert.equal(fileError('Inconsistent CSV width at data row 38.'),'Nombre de champs incorrect à la ligne 38.');
});
test('translated report questions preserve rankings, counts and percentages',()=>{
  for(const code of ['en','fr','ar']){
    setLanguage(code);
    for(const key of ['Which split has the most unknown tasks?','Compare eligibility rates by split','Which fields have missing values?','What should I prioritize?']){
      const answer=answerReport(t(key),report);
      assert.ok(!answer.unsupported,key);
      assert.ok(answer.bars.length);
      if(key.includes('unknown'))assert.deepEqual(answer.bars[0],['Hard',1166]);
      if(key.startsWith('Compare'))assert.equal(answer.percent,true);
    }
    const q={en:'How many tasks are eligible?',fr:'Combien de tâches sont admissibles ?',ar:'كم عدد المهام المؤهلة للتدريب؟'}[code];
    assert.equal(answerReport(q,report).title,'917 '+t('eligible tasks'));
  }
});
test('quoted Arabic file columns and category values survive localized calculations',()=>{
  let columns;
  const data=profile([{قيمة:4,مكان:'Tunis'},{قيمة:8,مكان:'Tunis'},{قيمة:1,مكان:'Sousse'}],c=>columns=c);
  for(const code of ['en','fr','ar']){
    setLanguage(code);
    const ask=key=>answerFile(t(key,'"قيمة"','"مكان"'),data,columns);
    assert.deepEqual(ask('Sum of {0} by {1}').bars,[['Tunis',12],['Sousse',1]]);
    assert.equal(ask('How many rows are repeated?').title,t('{0} repeated rows',0));
    assert.equal(ask('Which columns have missing values?').title,t('{0} missing cells',0));
    assert.match(ask('What is the average of {0}?').title,/قيمة/);
    assert.ok(ask('What is my data quality score?').title.includes('100/100'));
  }
});
test('language change updates a live chart while the dataset stays intact',()=>{
  let columns;
  const p=profile([{day:'2025-01-01',city:'Total',value:2},{day:'2025-02-01',city:'Tunis',value:9}],c=>columns=c);
  const options=chartOptions(p,columns);
  const view=createVisuals({profile:p,options,charts:aggregate(p,columns,options),safe:String,fmt:String,pct:String});
  for(const code of ['fr','ar','en']){
    setLanguage(code);
    const html=view.render();
    assert.ok(html.includes(t('Monthly trend')));
    assert.ok(html.includes(t('Monthly heatmap')));
    assert.ok(html.includes('>Total</span>'));
    assert.ok(html.includes('>11</strong>'));
    assert.doesNotMatch(html,/NaN|undefined|\{\d+\}/);
  }
});
