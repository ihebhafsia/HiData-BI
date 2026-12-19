import {clean} from './intents.js';
import {messages} from './messages.js';

// Keep exact dashboard shortcuts in sync with both translated prompt lists.
const prompts=new Map();
for(const key of ['Which split has the most unknown tasks?','Compare eligibility rates by split',
  'Which fields have missing values?','What should I prioritize?']){
  for(const phrase of messages[key])prompts.set(clean(phrase),clean(key));
}
function vocabulary(groups){
  const terms=new Map();
  for(const [key,variants] of Object.entries(groups)){
    for(const phrase of variants.split('|'))terms.set(clean(phrase),key);
  }
  // Match whole terms, longest phrases first. Input has already been normalized.
  const keys=[...terms.keys()].sort((a,b)=>b.length-a.length);
  const pattern=new RegExp('(?:^| )('+keys.join('|')+')(?= |$)','gu');
  return q=>q.replace(pattern,(_,term)=>' '+terms.get(term)).trim();
}
const common=vocabulary({
  'how many':'combien de|كم عدد|كم',
  count:'nombre de|عدد|احسب عدد',
  missing:'valeurs manquantes|valeur manquante|manquantes|قيم مفقودة|القيم المفقودة|مفقودة|فارغة',
  summary:'résumé|résumer|ملخص|لخص|نظرة عامة',
  'quality score':'درجة جودة بياناتي|درجة الجودة|جودة البيانات|جودة الملف|score de qualité',
  duplicates:'combien de lignes sont répétées|doublons|lignes répétées|الصفوف المكررة|صفوف مكررة|التكرارات',
  outliers:'valeurs aberrantes|valeurs atypiques|القيم العددية الشاذة|القيم الشاذة',
  rows:'lignes|ligne|الصفوف|صفوف|سجلات|السجلات',
  columns:'colonnes|champs|أعمدة|الأعمدة|حقول|الحقول',
  average:'moyenne|متوسط|المتوسط|معدل',
  sum:'somme|مجموع|المجموع|إجمالي',
  distinct:'uniques|distinctes|فريدة|الفريدة',
  frequency:'valeurs les plus fréquentes|القيم الأكثر تكرارا|التوزيع|توزيع|répartition',
  median:'médiane|الوسيط|وسيط',
  max:'plus grande valeur|القيمة القصوى|أكبر قيمة|أعلى قيمة',
  min:'plus petite valeur|القيمة الدنيا|أقل قيمة|أصغر قيمة',
  by:'حسب',
  'what about':'ماذا عن|وماذا عن|et pour',
  filter:'حيث|فقط|بدون|باستثناء|دون|أكبر من|أقل من|بين|uniquement|sauf|sans|supérieur à|inférieur à|entre',
  forecast:'prévision|prédire|تنبؤ|توقع|غدا|الشهر القادم'
});
const reportTerms=vocabulary({
  'by split':'par groupe|حسب القسم|حسب الأقسام',
  'which split':'quel groupe|أي قسم',
  compare:'comparer|قارن|مقارنة',
  tasks:'tâches|tâche|مهام|المهام|مهمة',
  ineligible:'non admissibles|غير المؤهلة|غير مؤهلة',
  eligible:'admissibles|admissibilité|éligibilité|الأهلية|أهلية|المؤهلة|مؤهلة|المؤهلة للتدريب',
  unknown:'statut inconnu|statuts inconnus|مجهولة الأهلية|المجهولة|غير معروفة|مجهولة',
  rate:'taux|pourcentage|نسب|نسبة|النسبة',
  licenses:'التراخيص|تراخيص|الرخص|ترخيص',
  priority:'الأولوية|en priorité',
  qualified:'qualifiées|مستوفية للمعايير',
  why:'لماذا',
  coverage:'تغطية|couverture'
});
export function reportQuery(question){
  const q=clean(question);
  return prompts.get(q)??common(reportTerms(q));
}
// File queries are normalized after exact field extraction, preserving user names.
export const fileQuery=common;
