// Какие картинки должны лежать в APK (6.30). Зовёт app/build/prepare.py: node app/build/photos.mjs → JSON {photos,need}.
// photos — фото упражнений, которые видны на экране; остальные в APK не кладутся (в репозитории остаются: их качают старые версии и cat.js, MEDIA_BASE).
// need — все файлы картинок, без которых на экране было бы пустое место.
// Списка руками здесь нет: справочник берётся из data.js и lib.js, а правила показа — из самого app.js. Правило не нашлось или файла нет — сборка останавливается.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const app=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),rd=f=>fs.readFileSync(path.join(app,f),'utf8').replace(/\r\n/g,'\n'),src=rd('app.js');
const take=(re,n)=>{const m=re.exec(src);if(!m)throw new Error('photos.mjs: в app.js не найдено: '+n);return m[1]};
const line=n=>take(new RegExp('^(.*\\bconst '+n+'=.*)$','m'),n);/* строка целиком: в ней может быть несколько объявлений */
const ex=new Function(rd('data.js')+'\n'+rd('lib.js')+`
const svgFig=()=>'',esc=x=>x;${[...new Set(['hasAnim','EX_ANI','EX_ART','artAnim','exPh','actIc','thumb','photoAnim'].map(line))].join('\n')}
LIB.forEach(e=>{if(IMG[e.id])e.img=IMG[e.id]});/* как libFix */
/* что карточка показывает первым: v — анимация (пока её нет, кадр img/at), g — рисунок, p — фото */
const card=E=>{const fb=${take(/const fb=([^;]+);const demo=/,'вид показа в карточке (fb)')};return ${take(/\bdemo\((EX_ANI\.has\(E\.id\)\?'v':fb)\);/,'первый показ в карточке')}};
return LIB.concat(LIB_GYM,LIB_EXTRA).map(E=>{const c=card(E);return thumb(E)+(c==='p'?photoAnim(E):c==='g'?artAnim(E):c==='v'?'img/at/'+E.id+'.webp':'')})`)();
const need=new Set(),add=t=>(t.match(/img\/[\w.\-]+\/[\w.\-]+\.(?:jpg|png|webp|svg|woff2)/g)||[]).forEach(p=>{if(!p.startsWith('img/an/'))need.add(p)});
ex.forEach(add);/* пути, записанные в коде целиком: фото инвентаря (EQ_PH), обложки комплексов, шрифты */fs.readdirSync(app).filter(f=>/\.(js|html)$/.test(f)).forEach(f=>add(rd(f)));
const no=[...need].filter(p=>!fs.existsSync(path.join(app,p)));if(no.length)throw new Error('photos.mjs: нет файлов: '+no.join(', '));
/* фото упражнения: папка ровно с двумя кадрами (так же их узнаёт resursy.mjs) */
const isPh=p=>fs.readdirSync(path.join(app,path.dirname(p))).sort().join()==='0.jpg,1.jpg',L=[...need].sort();
console.log(JSON.stringify({photos:L.filter(isPh),need:L}));
