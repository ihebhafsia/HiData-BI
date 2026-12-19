import {setLanguage} from '../ui/i18n.js';
import {analyze} from './read-file.js';
import {answerFile} from '../ui/questions.js';
import {chartOptions,aggregate} from './charts.js';

// Keep the normalized columns inside the file's worker until the user clears it.
let profile,columns,options;
self.onmessageerror=()=>self.postMessage({error:'Unable to read this file.'});
function charts(settings){
  try{return aggregate(profile,columns,options,settings)}
  catch{return null}
}
self.onmessage=async ({data})=>{
  if(data.chartRequest){
    self.postMessage({chartRequest:data.chartRequest,charts:charts(data.settings)});
    return;
  }
  if(data.question){
    setLanguage(data.language);
    try{
      const answer=answerFile(data.question,profile,columns,data.context);
      self.postMessage({answer});
    }catch{
      self.postMessage({error:'Unable to calculate this answer. Try a simpler question.'});
    }
    return;
  }
  try{
    profile=await analyze(data,series=>{columns=series});
    options=chartOptions(profile,columns);
    self.postMessage({profile,options,charts:charts(options.defaults)});
  }catch(e){self.postMessage({error:e.message})}
};
