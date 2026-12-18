import {analyze} from './read-file.js';
self.onmessage=async ({data:file})=>{
  try{self.postMessage({profile:await analyze(file)})}
  catch(e){self.postMessage({error:e.message})}
};
