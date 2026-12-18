// A nearest-neighbor intent classifier. Examples and weights stay on device.
// Word features separate topics. Character trigrams help with typos and inflections.
const examples={
  summary:['Give me an overview','Summarize my data','What stands out in the dataset','Describe this file','Key insights','Résumé des données'],
  count:['How many rows','Total number of tasks','How big is my dataset','How many records are there','Count rows','Combien de lignes','nombre de tâches'],
  columns:['Which columns are in the file','List the fields','What are the types','Show the schema','How many columns','quelles colonnes'],
  quality:['Data quality score','How reliable is this dataset','Is my file clean','What should I fix first','Check the quality','score de qualité'],
  duplicate:['How many duplicates','Which rows repeat','Are there identical records','Show duplicate rows','doublons'],
  outlier:['Any unusual numbers','Detect anomalies','Anomalies','Anomaly detection','Show outliers','Which values look suspicious','Unexpected extremes','valeurs aberrantes'],
  missing:['Which column has the most missing values','How complete is the metadata','Show blanks','How much data is missing','Null cells','coverage','valeurs manquantes'],
  type:['Mixed types','Which fields have inconsistent formats','Are there type conflicts','types mixtes'],
  average:['What is the average','Calculate mean','On average','moyenne'],
  sum:['What is the sum','Add up','Calculate the total','somme'],
  median:['What is the median','Middle value','50th percentile','médiane'],
  max:['Maximum','Largest number','highest value','plus grande valeur'],
  min:['Minimum','Lowest value','smallest number','plus petite valeur'],
  distinct:['How many distinct values','count unique','unique categories','valeurs uniques'],
  frequency:['Top values','most frequent','Which is most common','distribution','Breakdown','répartition'],
  eligible:['How many are eligible for training','Eligibility rate','can be used for training','admissible','éligibles'],
  unknown:['What is the unknown training status','How many are undecided','unresolved permissions','statut inconnu'],
  excluded:['How many are not eligible','ineligible for training','excluded tasks','non éligibles'],
  qualified:['How many are qualified','Nine point criteria','Which tasks passed the quality gate','qualifiés'],
  split:['Which split is the biggest','Compare splits','Where are most tasks','Breakdown by split','répartition des tâches'],
  license:['Which license is most common','What licenses are used','Top licenses by task count','licences'],
  priority:['Where should I start reviewing','What should I prioritize','Best place to start','Which split should I investigate first','quelle priorité']
};
function clean(value){
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function features(text){
  const words=clean(text).split(' ').filter(w=>w&&!/^(i|what|how|my|the|is|in|on|a|an|it|and|are|does|of|for|to|me|which|le|la|les|de|des|du|please|can|you|show|give|this|there)$/.test(w));
  const v=new Map();
  for(const word of words){
    v.set(word,1.4);
    const padded='^'+word+'$';
    for(let i=0;i+2<padded.length;i++)v.set('#'+padded.slice(i,i+3),.95);
  }
  return v;
}
const samples=Object.entries(examples).flatMap(([label,rows])=>rows.map(q=>({label,v:features(q)})));
const df=new Map();
for(const {v} of samples)for(const k of v.keys())df.set(k,(df.get(k)||0)+1);
function unit(v){
  let norm=0;
  for(const [term,value] of v){
    const weight=value*Math.log(1+samples.length/(1+(df.get(term)||0)));
    v.set(term,weight);
    norm+=weight**2;
  }
  for(const [k,w] of v)v.set(k,w/Math.sqrt(norm));
  return v;
}
samples.forEach(s=>unit(s.v));

function classify(text){
  const q=unit(features(text));
  const scores=new Map();
  for(const {label,v} of samples){
    let score=0;
    for(const [k,w] of v)score+=w*(q.get(k)||0);
    scores.set(label,Math.max(scores.get(label)||0,score));
  }
  const [[intent,best],[,second]]=[...scores].sort((a,b)=>b[1]-a[1]);
  return best>=.35&&best-second>.035?intent:null;
}
export {classify,clean};
