// Дописывает в LICENSES.txt внутри APK лицензии того, что приходит из npm при сборке (Capacitor и плагины): MIT и Apache требуют показывать их вместе с программой.
// Запуск из папки сборки: node ../app/build/licenses.mjs <папка с package.json и node_modules> <LICENSES.txt>. Пакет без лицензии останавливает сборку.
import fs from 'node:fs';import path from 'node:path';
const [dir,out]=process.argv.slice(2),nm=path.join(dir,'node_modules'),read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
/* инструмент сборки, в APK не попадает */const TOOL=new Set(['@capacitor/cli']);
const seen=new Map(),miss=[],walk=(name,deep)=>{if(seen.has(name)||TOOL.has(name))return;const d=path.join(nm,name),pj=path.join(d,'package.json');if(!fs.existsSync(pj)){if(!deep)miss.push(name+': пакета нет в node_modules');return}/* зависимость зависимости npm может положить глубже или не поставить: это не ошибка сборки */
 const p=read(pj),f=fs.readdirSync(d).filter(x=>/^(licen[sc]e|copying|notice)/i.test(x)&&fs.statSync(path.join(d,x)).isFile()).sort(),lic=typeof p.license==='string'?p.license:p.license&&p.license.type||'',text=f.map(x=>fs.readFileSync(path.join(d,x),'utf8').replace(/\r\n/g,'\n').trim()).join('\n\n');
 seen.set(name,{v:p.version,lic,text,who:typeof p.author==='string'?p.author:p.author&&p.author.name||''});if(!lic&&!text)miss.push(name+': лицензия не указана');
 Object.keys(p.dependencies||{}).concat(Object.keys(p.peerDependencies||{})).forEach(n=>walk(n,true))};
Object.keys(read(path.join(dir,'package.json')).dependencies||{}).forEach(n=>walk(n));
if(!seen.size)miss.push('в package.json нет зависимостей');
if(miss.length){console.error('Лицензии:\n  '+miss.join('\n  '));process.exit(1)}
/* одинаковые тексты не повторяем */
const by=new Map();[...seen].sort((a,b)=>a[0]<b[0]?-1:1).forEach(([n,x])=>{const k=x.text||'Лицензия '+x.lic+(x.who?', © '+x.who:'')+'. Файла с текстом в пакете нет.';by.set(k,(by.get(k)||[]).concat(n+' '+x.v+(x.lic?' ('+x.lic+')':'')))});
fs.appendFileSync(out,'\n---\nБиблиотеки Capacitor и плагины этой сборки:\n\n'+[...by].map(([t,L])=>L.join('\n')+'\n\n'+t+'\n').join('\n---\n'));
console.log('лицензии: пакетов '+seen.size+', разных текстов '+by.size);
