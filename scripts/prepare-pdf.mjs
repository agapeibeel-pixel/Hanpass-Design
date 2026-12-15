import {cp, mkdir} from 'node:fs/promises';
const source=new URL('../node_modules/pdfjs-dist/',import.meta.url);
const dest=new URL('../dist/vendor/pdfjs/',import.meta.url);
await mkdir(dest,{recursive:true});
for(const name of ['build/pdf.min.mjs','build/pdf.worker.min.mjs','cmaps','standard_fonts','wasm','iccs','LICENSE']){
  await cp(new URL(name,source),new URL(name,dest),{recursive:true});
}
