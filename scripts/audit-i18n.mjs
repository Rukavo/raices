import fs from 'node:fs';
import {parsers} from 'prettier/plugins/typescript';
const en=JSON.parse(fs.readFileSync('src/locales/en.json','utf8'));
const used=new Set();
function walk(n,p,file){
 if(!n||typeof n!=='object')return;
 if(n.type==='Literal' && typeof n.value==='string'){
  if(p?.type==='CallExpression' && p.callee.name==='t' && p.arguments[0]===n) used.add(n.value);
  else if(Object.hasOwn(en,n.value) || /[áéíóúñ¿¡]/.test(n.value)) console.log(file+':'+n.loc.start.line,JSON.stringify(n.value));
 }
 if(n.type==='JSXText' && /[a-z]/i.test(n.value))console.log(file+':'+n.loc.start.line,JSON.stringify(n.value.trim()));
 for(const [k,v] of Object.entries(n))if(!['loc','range','comments','tokens'].includes(k)){
  if(Array.isArray(v))v.forEach(x=>walk(x,n,file));else if(v&&typeof v==='object')walk(v,n,file);
 }
}
for(const f of fs.readdirSync('src').filter(f=>/\.(ts|tsx)$/.test(f)&&!/test|demo|i18n/.test(f)))walk(parsers.typescript.parse(fs.readFileSync('src/'+f,'utf8')),null,f);
console.log('Missing:',[...used].filter(k=>!Object.hasOwn(en,k)));
