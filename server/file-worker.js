import {analyze} from './read-file.js';
import {answerFile} from '../ui/questions.js';

// Keep the normalized columns inside the file's worker until the user clears it.
let profile,columns;
self.onmessage=async ({data})=>{
  if(data.question){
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
    self.postMessage({profile});
  }catch(e){self.postMessage({error:e.message})}
};
