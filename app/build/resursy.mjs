// Таблица картинок в RESURSY.md строится по тому, что лежит в app/img. Запуск после добавления картинок: node app/build/resursy.mjs
// С ключом --check ничего не пишет и завершается ошибкой, если таблица отстала (так его зовёт тест 6.29 в app/tests/more/31-meta.mjs, без него APK не собирается).
// Колонки «Дата создания» и «Подтверждение» человек заполняет руками: при пересборке они сохраняются. «В проекте с» — дата первого коммита файла.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'..','..'),img=path.join(here,'..','img'),md=path.join(here,'RESURSY.md');
const A='<!-- таблица: начало (строит resursy.mjs) -->',B='<!-- таблица: конец -->',ls=d=>fs.readdirSync(path.join(img,d)).sort();
const GEM='Gemini (Nano Banana)',ASK='источник уточнить';
/* папки с картинками, которые учитываются целиком: [что это, источник] */
const DIRS={bd:['фигуры тела',GEM],cy:['значки цикла',GEM],ic:['значки',GEM],in:['картинки близости',GEM],sp:['картинки раздела',GEM],bn:['баннеры',GEM],ex:['кадры упражнений',ASK+' (вероятно Gemini)'],eq:['фото инвентаря',ASK]};
/* учтены в разделах выше: шрифты, модели тела; у анимаций своя таблица */
const SKIP=new Set(['fn','3d','an','at']);
const old=fs.readFileSync(md,'utf8').replace(/\r\n/g,'\n'),i=old.indexOf(A),j=old.indexOf(B);if(i<0||j<i)throw new Error('в RESURSY.md нет отметок таблицы');
/* заполненное руками: файл → [в проекте с, дата создания, подтверждение] */
const was=new Map();old.slice(i,j).split('\n').forEach(l=>{const c=l.split('|').map(x=>x.trim());if(c.length>5&&/^img\//.test(c[1])){const k=c[1].split(' ')[0];was.set(k,c.slice(-4,-1))}});
const born=f=>{try{return execFileSync('git',['log','--diff-filter=A','--format=%as','--','app/'+f],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim().split('\n').pop()||''}catch(e){return''}};
const row=(key,name,...cells)=>{const w=was.get(key)||[born(key)||'уточнить','заполнить','нет'];return'| '+[name,...cells,...w].join(' | ')+' |'};
const dirs=fs.readdirSync(img).filter(d=>fs.statSync(path.join(img,d)).isDirectory()).sort(),loose=fs.readdirSync(img).filter(d=>!fs.statSync(path.join(img,d)).isDirectory()),err=[];
if(loose.length)err.push('картинки вне папок: '+loose.join(', '));
const an=ls('an'),at=ls('at');at.filter(f=>!an.includes(f)).forEach(f=>err.push('кадр без анимации: at/'+f));an.filter(f=>!at.includes(f)).forEach(f=>err.push('анимация без кадра: an/'+f));
/* у каждого шрифта рядом лежит его лицензия */ls('fn').filter(f=>/\.woff2$/.test(f)).forEach(f=>{const n=f.replace(/-(cyrillic|latin).*$/,'');if(!fs.existsSync(path.join(img,'fn','LICENSE-'+n+'.txt')))err.push('шрифт без лицензии: fn/'+f)});
/* фото упражнений: папка с двумя кадрами. Любая другая незнакомая папка — ошибка, пока её не опишут в DIRS */
const isPhoto=d=>ls(d).join()==='0.jpg,1.jpg',photo=dirs.filter(d=>!SKIP.has(d)&&!DIRS[d]&&isPhoto(d));dirs.filter(d=>!SKIP.has(d)&&!DIRS[d]&&!isPhoto(d)).forEach(d=>err.push('неизвестная папка img/'+d+': опиши её в app/build/resursy.mjs'));
const out=[A,'',`Папки и группы (всего анимаций ${an.length}, у каждой неподвижный кадр в img/at/; фото упражнений ${photo.length}):`,'','| Что | Описание | Источник | В проекте с | Дата создания | Подтверждение |','|---|---|---|---|---|---|',
 row('img/<упражнение>/',`img/<упражнение>/ (папок ${photo.length}, по 2 фото)`,'фото упражнений','github.com/yuhonas/free-exercise-db, заявлено public domain'),
 ...Object.keys(DIRS).filter(d=>dirs.includes(d)).map(d=>row(`img/${d}/`,`img/${d}/ (файлов ${ls(d).length})`,...DIRS[d])),'',
 `Анимации: ${GEM}, промпт из проекта, собраны из кадров; автор Rufat. Кадр img/at/ того же имени сделан из анимации (an_thumbs.py).`,'','| Анимация | В проекте с | Дата создания | Подтверждение |','|---|---|---|---|',...an.map(f=>row('img/an/'+f,'img/an/'+f)),'',B].join('\n');
if(err.length){console.log('Реестр ресурсов:\n  '+err.join('\n  '));process.exit(1)}
const next=old.slice(0,i)+out+old.slice(j+B.length);
if(process.argv.includes('--check')){if(next!==old){console.log('RESURSY.md отстал от app/img: запусти node app/build/resursy.mjs');process.exit(1)}console.log('RESURSY.md совпадает с app/img')}
else{fs.writeFileSync(md,next);console.log(`RESURSY.md: анимаций ${an.length}, папок с фото ${photo.length}`)}
