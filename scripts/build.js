import {cpSync, mkdirSync, existsSync} from 'node:fs';
import {build} from 'esbuild';

mkdirSync('dist',{recursive:true});
for(const path of ['index.html','ui','analytics/bi-report.json']){
  cpSync(path,'dist/'+path,{recursive:true});
}
if (existsSync("server/file-worker.js")) await build({entryPoints:['server/file-worker.js'],bundle:true,format:'esm',
  platform:'browser',target:'es2022',outfile:'dist/ui/file-worker.js',minify:true});
