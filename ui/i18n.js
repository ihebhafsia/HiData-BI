import {messages} from './messages.js';

const supported={en:'en-US',fr:'fr-FR',ar:'ar-TN-u-nu-latn'};
export let language='en';
export let locale=supported.en;
export function setLanguage(code){
  language=Object.hasOwn(supported,code)?code:'en';
  locale=supported[language];
}
export function t(key,...values){
  const message=language==='en'||!Object.hasOwn(messages,key)?key:messages[key][language==='fr'?0:1];
  return values.length?message.replace(/\{(\d+)\}/g,(_,n)=>String(values[n])):message;
}
export const decimal=(value,digits)=>value.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
export function fileError(message){
  const size=/^This file exceeds the (\d+) MB limit\.$/.exec(message);
  const width=/^Inconsistent CSV width at data row (\d+)\.$/.exec(message);
  if(size)return t('This file exceeds the {0} MB limit.',size[1]);
  if(width)return t('Inconsistent CSV width at data row {0}.',width[1]);
  return t(message);
}
export function mountLanguage(onChange){
  const select=document.getElementById('language');
  function apply(){
    document.documentElement.lang=language;
    document.documentElement.dir=language==='ar'?'rtl':'ltr';
    select.value=language;
    document.getElementById('lang-code').textContent=language==='ar'?'عربي':language.toUpperCase();
    for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=t(el.dataset.i18n);
    for(const el of document.querySelectorAll('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label));
  }
  try{setLanguage(localStorage.getItem('hidata-language'))}catch{}
  apply();
  select.addEventListener('change',()=>{
    setLanguage(select.value);
    try{localStorage.setItem('hidata-language',language)}catch{}
    apply();
    onChange();
  });
}
