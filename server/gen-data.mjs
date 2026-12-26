// Собирает server/src/data.js из app/data.js и app/lib.js (библиотека упражнений для сервера). Запускается перед тестами и деплоем.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),app=path.join(here,'..','app');
const out=fs.readFileSync(path.join(app,'data.js'),'utf8')+'\n'+fs.readFileSync(path.join(app,'lib.js'),'utf8')+'\nconst LIB_ALL=LIB.concat(LIB_GYM,LIB_EXTRA);\nexport {LIB_ALL as LIB,MUS,EQUIP,EQ_GYM,MACH,TEMPLATES,TYPES};\n';
fs.writeFileSync(path.join(here,'src','data.js'),out);console.log('server/src/data.js готов');
/* 6.31: расчёт программы на недели один на приложение и сервер */
fs.writeFileSync(path.join(here,'src','progc.js'),'/* Собрано gen-data.mjs из app/progc.js, руками не править. */\n'+fs.readFileSync(path.join(app,'progc.js'),'utf8')+'\nexport {PG_N,PG_ST,pgOkD,pgDay,pgDiff,pgMon,pgFix,pgCounts,pgWalk,pgWhoOf,pgSch,pgClose,pgSchNow,pgMerge,pgBack};\n');

/* цели по упражнениям: расчёт один на приложение и сервер. Даты считает progc.js */
fs.writeFileSync(path.join(here,'src','habgc.js'),'/* Собрано gen-data.mjs из app/habgc.js, руками не править. */\n'+fs.readFileSync(path.join(app,'habgc.js'),'utf8')+'\nexport {HG_MAX,HG_GOOD,HG_BAD,HG_NUT,HG_CAT,HG_KEEP,HG_HAND,hgOwnK,hgApart,hgIsT,hgTm,hgMin,hgRule,hgFix,hgBad,hgByHand,hgKey,hgName,hgSec,hgCheck,hgReal,hgNeed,hgSame,HG_EXK};\n');
fs.writeFileSync(path.join(here,'src','exgoalc.js'),'/* Собрано gen-data.mjs из app/exgoalc.js, руками не править. */\nimport {pgDay,pgDiff,pgMon,pgOkD} from \'./progc.js\';\n'+fs.readFileSync(path.join(app,'exgoalc.js'),'utf8')+'\nexport {EG_MIN,egFix,egSplit,egCalc,egUnit,egLow};\n');

/* 6.32: поиск один на приложение и сервер */
fs.writeFileSync(path.join(here,'src','find.js'),'/* Собрано gen-data.mjs из app/find.js, руками не править. */\n'+fs.readFileSync(path.join(app,'find.js'),'utf8')+'\nexport {ffFind};\n');

/* ===== Общие справочники для приложения (5.99): server/src/cat.js =====
   Собираются из тех же файлов приложения, что зашиты в APK: питание (fooddb.js + nutdb.js), упражнения (data.js + lib.js),
   готовые комплексы (data.js), инвентарь и тренажёры (data.js, с 6.15). Телефон сверяет отпечаток (v) и скачивает справочник, только когда он изменился.
   Запись: устойчивый id; необязательные src (источник или автор, нет поля = общий справочник NookFit) и v (версия записи)
   оставлены на вырост для режима тренера и обмена. */
import crypto from 'node:crypto';
const rd=f=>fs.readFileSync(path.join(app,f),'utf8');
const slugSrc=(rd('cat.js').match(/^function catSlug\(n\)\{.*\}$/m)||[])[0];if(!slugSrc)throw new Error('catSlug не найден в app/cat.js');
const D=new Function(rd('data.js').replace("'use strict';",'')+'\n'+rd('lib.js')+'\n'+rd('fooddb.js')+'\n'+rd('nutdb.js')+'\n'+slugSrc+'\nreturn {LIB,LIB_GYM,LIB_EXTRA,IMG,TEMPLATES,FOOD_DB,NUT_DB,catSlug,EQUIP,EQ_GYM,MACH_GRP,MACH_REF,EQ_CARDIO,EQ_SIMPLE,EQ_PH}')();
const fnorm=t=>String(t).toLowerCase().replace(/ё/g,'е').trim();
const uniq=(items,what)=>{const s=new Set();items.forEach(x=>{if(!/^[a-z][a-z0-9_]*$/.test(x.id))throw new Error(what+': плохой id «'+x.id+'»');if(s.has(x.id))throw new Error(what+': повтор id «'+x.id+'»');s.add(x.id)});return items};
const pick=(o,keys)=>{const r={};keys.forEach(k=>{if(o[k]!==undefined&&o[k]!==''&&o[k]!==null)r[k]=o[k]});return r};
const exKeys=['id','n','aka','sy','t','eq','m','m2','lv','k','p','w','chk','img','one','alt','asst','w0','stp','mc','met','spm','ic','tips','bad','src','v'];
/* у упражнений по очереди на каждую сторону (alt) пометку one не шлём: версия 6.25 знает только её и вдвое занизила бы поднятый вес */
const noOne=e=>{if(e.alt)delete e.one;return e};
const ex=uniq(D.LIB.map(e=>pick({...e,img:e.img||D.IMG[e.id]},exKeys)).concat(D.LIB_GYM.map(e=>pick(e,exKeys)),D.LIB_EXTRA.map(e=>pick(e,exKeys))).map(noOne),'упражнения');
/* картинки по требованию (6.00): что из картинок упражнения лежит в репозитории и может быть отдано телефону */
const has=f=>fs.existsSync(path.join(app,'img',f));
/* показывать анимацию или рисунок решает само приложение (списки EX_ANI и EX_ART в app.js): берём те же списки */
const setOf=n=>{const m=rd('app.js').match(new RegExp('\\b'+n+'=new Set\\((\\[[^\\]]*\\])\\)'));if(!m)throw new Error(n+' не найден в app/app.js');return new Set(new Function('return '+m[1])())};
const ANI=setOf('EX_ANI'),ART=setOf('EX_ART');
ex.forEach(e=>{if(ANI.has(e.id)&&has('an/'+e.id+'.webp')){e.an=1;if(has('at/'+e.id+'.webp'))e.at=1}if(ART.has(e.id)&&has('ex/'+e.id+'-0.webp')&&has('ex/'+e.id+'-1.webp'))e.art=1;if(e.img&&/^[A-Za-z0-9_.\-]{1,80}$/.test(e.img)&&has(e.img+'/0.jpg')&&has(e.img+'/1.jpg'))e.ph=1});
/* 6.33: упражнения «только по желанию» телефону не отдаём: версии до 6.33 не знают этого запрета и поставили бы их в автоплан. В новой версии они уже зашиты */
const noPlan=new Set(new Function('return '+(rd('plan.js').match(/const NO_PLAN=new Set\((\[[^\]]*\])\)/)||[])[1])());if(noPlan.size<10)throw new Error('NO_PLAN не найден в app/plan.js');for(let i=ex.length;i--;)if(/^n_/.test(ex[i].id)&&noPlan.has(ex[i].id))ex.splice(i,1);
if(ex.some(e=>/^u/.test(e.id)))throw new Error('упражнения: id на «u» заняты своими упражнениями пользователей');
const nut=new Map();D.NUT_DB.split('\n').forEach(l=>{const a=l.split('|');if(a.length>3)nut.set(fnorm(a[0]),{fb:+a[1],sg:+a[2],sl:+a[3]})});
const food=uniq(D.FOOD_DB.map(x=>({id:x.id||'f_'+D.catSlug(x.n),n:x.n,k:x.k,p:x.p,f:x.f,c:x.c,g:x.g,...(x.al?{al:x.al}:{}),...(nut.get(fnorm(x.n))||{})})),'питание');
const cx=uniq(D.TEMPLATES.map(t=>({id:t.id||'tpl_'+D.catSlug(t.name),...pick(t,['name','emoji','lv','desc','cover','src','v']),items:t.items.map(i=>pick(i,['ex','sets','reps','w','rest']))})),'комплексы');
const exIds=new Set(ex.map(e=>e.id));cx.forEach(t=>t.items.forEach(i=>{if(!exIds.has(i.ex))throw new Error('комплекс «'+t.name+'»: нет упражнения '+i.ex)}));
/* инвентарь (6.15): подкатегории тренажёров, служебные виды, простой инвентарь, кардио, тренажёры; формат описан в app/cat.js */
const eqPh=id=>{const p=D.EQ_PH[id];if(!p)return{};if(!/^img\/[A-Za-z0-9_.\-]{1,80}\/[A-Za-z0-9_.\-]{1,40}\.jpg$/.test(p)||!fs.existsSync(path.join(app,p)))throw new Error('инвентарь: нет фото «'+p+'» ('+id+')');return{ph:p}};
const eqGym=id=>D.EQ_GYM.includes(id)?{gym:1}:{},eqRow=(id,k)=>({id,n:D.EQUIP[id],k,...eqGym(id),...eqPh(id)});
const eqMach=new Set(D.MACH_REF.map(m=>m.id)),eqBase=Object.keys(D.EQUIP).filter(id=>!eqMach.has(id)&&!D.EQ_SIMPLE.includes(id)&&!D.EQ_CARDIO.includes(id));
const eq=uniq(Object.entries(D.MACH_GRP).map(([id,n])=>({id:'g_'+id,n,k:'grp'})),'подкатегории тренажёров').map(x=>({...x,id:x.id.slice(2)}))
 .concat(uniq(eqBase.map(id=>eqRow(id,'base')).concat(D.EQ_SIMPLE.map(id=>eqRow(id,'inv')),D.EQ_CARDIO.map(id=>eqRow(id,'cardio')),
  D.MACH_REF.map(m=>{if(!D.MACH_GRP[m.g])throw new Error('тренажёр '+m.id+': нет подкатегории '+m.g);if(!!m.eq!==!!D.EQUIP[m.id])throw new Error('тренажёр '+m.id+': eq и EQUIP расходятся');return{id:m.id,n:m.n,k:m.eq?'eqm':'mach',g:m.g,...eqGym(m.id),...eqPh(m.id)}})),'инвентарь'));
eq.forEach(x=>{if(!x.n)throw new Error('инвентарь: нет названия у '+x.id);if(x.k!=='grp'&&x.k!=='base'&&!x.ph)throw new Error('инвентарь: нет фото у '+x.id)});
{const known=new Set(Object.keys(D.EQUIP)),mc=new Set(D.MACH_REF.filter(m=>!m.eq).map(m=>m.id));ex.forEach(e=>{e.eq.forEach(q=>{if(!known.has(q))throw new Error('упражнение '+e.id+': нет оборудования '+q)});if(e.mc&&!mc.has(e.mc))throw new Error('упражнение '+e.id+': нет тренажёра '+e.mc)})}
const eqN=eq.filter(x=>x.k!=='grp'&&x.k!=='base').length;
const ver=items=>crypto.createHash('sha256').update(JSON.stringify(items)).digest('hex').slice(0,12);
const CAT={fmt:1,v:{food:ver(food),ex:ver(ex),cx:ver(cx),eq:ver(eq)},n:{food:food.length,ex:ex.length,cx:cx.length,eq:eqN},items:{food,ex,cx,eq}};
fs.writeFileSync(path.join(here,'src','cat.js'),'/* Собрано gen-data.mjs, руками не править. */\nexport const CAT='+JSON.stringify(CAT)+';\n');
console.log('server/src/cat.js готов:',JSON.stringify(CAT.n),JSON.stringify(CAT.v));
