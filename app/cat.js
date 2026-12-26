'use strict';
/* ===== Общие справочники с сервера (5.99, картинки с 6.00): питание, упражнения, комплексы, инвентарь (6.15) =====
   Справочники, зашитые в приложение (fooddb.js, nutdb.js, data.js, lib.js), остаются запасными. Сервер отдаёт их свежую
   копию (/api/cat), телефон хранит последнюю скачанную (localStorage nf-cat) и при запуске накладывает её на зашитую:
   запись с тем же id обновляется, новая добавляется. Без интернета работает последняя скачанная копия.
   Это данные, не код: из каждой записи берутся только известные поля известного вида, остальное отбрасывается;
   запись с незнакомой мышцей, снарядом или видом пропускается целиком (приложение старше справочника).
   Личное не трогается: свои упражнения (S.custom, id на «u»), свои комплексы (S.cx) и свой справочник еды живут отдельно.
   Формат записи (на вырост, для режима тренера и обмена): id устойчивый; src — источник или автор (нет поля = общий
   справочник NookFit); v — версия записи. Версия всего справочника — отпечаток его содержимого. */
/* CAT_KINDS — порядок строк на экране; CAT_APPLY — порядок наложения: инвентарь первым, упражнения ссылаются на него, комплексы на упражнения */
const CAT_KEY='nf-cat',CAT_FMT=1,CAT_KINDS=['food','ex','cx','eq'],CAT_APPLY=['eq','food','ex','cx'];
/* 6.32: версия программы, при которой копия скачана (av). Копия от прошлой версии старше зашитого: она только добавляет новое, исправленные числа не затирает.
   Совпадает с APP_VER (app.js грузится позже), это проверяет тест */
const CAT_APP='6.37';
const catUse=(k,q)=>catApply(k,q.items,q.av!==CAT_APP);
/* сколько записей каждого справочника эта версия программы не поняла и пропустила (им нужна программа новее) */
const CAT_SKIP={};
const CAT_NAME={food:['🥗','Питание','#f5a623',['продукт','продукта','продуктов']],ex:['🏋️','Упражнения','#5b6cf0',['упражнение','упражнения','упражнений']],cx:['📋','Комплексы','#9d7bff',['комплекс','комплекса','комплексов']],eq:['🔧','Инвентарь','#19b5a5',['позиция','позиции','позиций']]};
/* устойчивый id из названия: для записей, у которых своего id в исходнике нет (продукты, готовые комплексы) */
function catSlug(n){const T={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};return String(n).toLowerCase().split('').map(c=>T[c]!==undefined?T[c]:c).join('').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,60)}
/* id продукта в сами записи не кладём (они копируются в личные записи пользователя): помним его отдельно */
const CAT_FID=new WeakMap();
const catFoodId=x=>CAT_FID.get(x)||x.id||'f_'+catSlug(x.n),catCxId=t=>t.id||'tpl_'+catSlug(t.name);
function catRead(){try{const o=JSON.parse(localStorage.getItem(CAT_KEY)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return{}}}
function catWrite(o){try{localStorage.setItem(CAT_KEY,JSON.stringify(o));return true}catch(e){return false}}
/* что было зашито в приложение: по этому видно, какие записи пришли с сервера */
/* все зашитые упражнения: основные, тренажёры зала (LIB_GYM) и внешняя база */
const catAllEx=()=>LIB.concat(typeof LIB_GYM!=='undefined'?LIB_GYM:[],typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:[]);
const CAT_BAKED={ex:new Set(catAllEx().map(e=>e.id)),img:new Set(catAllEx().map(e=>e.img).concat(typeof IMG!=='undefined'?Object.values(IMG):[]).filter(Boolean)),cx:new Map(TEMPLATES.map(t=>[catCxId(t),t.cover||'']))};
/* знакам разметки в названиях и подсказках взяться неоткуда: такая строка не берётся */
const catStr=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!/[<>]/.test(v)?v.trim():null;
const catList=(v,max,n)=>Array.isArray(v)?v.map(x=>catStr(x,max)).filter(Boolean).slice(0,n):[];
const catNum=(v,lo,hi)=>typeof v==='number'&&isFinite(v)&&v>=lo&&v<=hi?v:null;
const catKeys=(v,dict)=>Array.isArray(v)&&v.every(k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(dict,k))&&v.length<=16?v.slice():null;
function catMeta(x,o){const s=catStr(x.src,40);if(s)o.src=s;if(catNum(x.v,0,1e9)!=null)o.v=x.v;return o}
function catCleanEx(x){if(!x||typeof x!=='object')return null;const id=catStr(x.id,80);if(!id||!/^[a-z][a-z0-9_]*$/.test(id))return null;
 if(/^u/.test(id)&&!CAT_BAKED.ex.has(id))return null;/* id на «u» заняты своими упражнениями */
 const n=catStr(x.n,80),m=catKeys(x.m,MUS),m2=catKeys(x.m2||[],MUS),eq=catKeys(x.eq,EQUIP);if(!n||!m||!m2||!eq||!eq.length||!Object.prototype.hasOwnProperty.call(TYPES,x.t))return null;
 const o={id,n,t:x.t,eq,m,m2,lv:catNum(x.lv,1,3)||1,tips:catList(x.tips,400,12),bad:catList(x.bad,400,12)};
 if(x.k==='reps'||x.k==='time'||x.k==='cardio')o.k=x.k;const aka=catStr(x.aka,120);if(aka)o.aka=aka;const sy=catStr(x.sy,200);if(sy)o.sy=sy;
 if(typeof x.p==='string'&&typeof POSE!=='undefined'&&POSE[x.p])o.p=x.p;if(typeof x.w==='string'&&/^[a-z]{1,12}$/.test(x.w))o.w=x.w;if(typeof x.chk==='string'&&/^[a-z]{1,20}$/.test(x.chk))o.chk=x.chk;
 /* фото: известное приложению (в APK лежит не каждое, mediaIsPh) или то, что сервер обещает отдать (ph) — тогда оно подгрузится по требованию */
 if(typeof x.img==='string'&&(CAT_BAKED.img.has(x.img)||(x.ph===1&&/^[A-Za-z0-9_.\-]{1,80}$/.test(x.img)&&!x.img.includes('..'))))o.img=x.img;if(x.one===true||x.one===1)o.one=true;if(x.alt===true||x.alt===1)o.alt=true;if(x.mc!=null&&x.mc!==''){if(typeof x.mc==='string'&&typeof MACH!=='undefined'&&Object.prototype.hasOwnProperty.call(MACH,x.mc))o.mc=x.mc;else return null}/* незнакомый тренажёр: без него упражнение показалось бы доступным с любым */
 /* тренажёры зала: asst — вес это помощь тренажёра, w0 — стартовый вес, stp — шаг груза */
 if(x.asst===1||x.asst===true)o.asst=1;{const w0=catNum(x.w0,0,500),stp=catNum(x.stp,0.25,50);if(w0!=null)o.w0=w0;if(stp!=null)o.stp=stp;/* 6.33: расход занятия (MET) и шагов в минуту */const met=catNum(x.met,1,20),spm=catNum(x.spm,0,220);if(met!=null)o.met=met;if(spm)o.spm=spm;const ic=catStr(x.ic,12);if(ic)o.ic=ic}
 return catMeta(x,o)}
function catCleanCx(x,known){if(!x||typeof x!=='object')return null;const name=catStr(x.name,80);if(!name)return null;const id=catStr(x.id,80)||'tpl_'+catSlug(name);if(!/^[a-z][a-z0-9_]*$/.test(id)||!Array.isArray(x.items)||!x.items.length||x.items.length>30)return null;
 const items=[];for(const i of x.items){if(!i||typeof i.ex!=='string'||!known(i.ex))return null;const sets=catNum(i.sets,1,20),reps=catNum(i.reps,1,600),w=catNum(i.w==null?0:i.w,0,500),rest=catNum(i.rest==null?90:i.rest,0,900);if(sets==null||reps==null||w==null||rest==null)return null;items.push({ex:i.ex,sets,reps,w,rest})}
 const o={id,name,emoji:catStr(x.emoji,8)||'🏋️',lv:catNum(x.lv,1,3)||1,desc:catStr(x.desc,200)||'',items};
 if(typeof x.cover==='string'&&CAT_BAKED.cx.get(id)===x.cover)o.cover=x.cover;return catMeta(x,o)}
function catCleanFood(x){if(!x||typeof x!=='object')return null;const n=catStr(x.n,80);if(!n)return null;const id=catStr(x.id,80)||'f_'+catSlug(n);if(!/^[a-z][a-z0-9_]*$/.test(id))return null;
 const k=catNum(x.k,0,950),p=catNum(x.p,0,100),f=catNum(x.f,0,100),c=catNum(x.c,0,100);if(k==null||p==null||f==null||c==null)return null;
 const o={id,n,k,p,f,c,g:catNum(x.g,1,5000)||100,al:typeof x.al==='string'?x.al.slice(0,200):''};['fb','sg','sl'].forEach(q=>{const v=catNum(x[q],0,100);if(v!=null)o[q]=v});return catMeta(x,o)}
/* ===== Инвентарь (6.15): оборудование, тренажёры, кардио и подкатегории тренажёров =====
   Запись: id, n (название), k (вид): inv — простой инвентарь, cardio — кардио, eqm — тренажёр, записанный в упражнении как
   вид оборудования (блоки, Смит), mach — тренажёр, записанный полем mc, base — служебные («Свой вес», «Тренажёры»),
   grp — подкатегория тренажёров. g — подкатегория (у eqm и mach), gym:1 — есть в обычном зале, ph — фото (лежит в
   приложении или подгружается с нашего адреса, как картинки упражнений). */
const CAT_EQK={inv:1,cardio:1,eqm:1,mach:1,base:1,grp:1},catHas=(d,k)=>Object.prototype.hasOwnProperty.call(d,k);
function catCleanEq(x){if(!x||typeof x!=='object'||typeof MACH_REF==='undefined')return null;const id=catStr(x.id,24),n=catStr(x.n,40);if(!id||!n||!/^[a-z][a-z0-9_]*$/.test(id)||id in{}||!catHas(CAT_EQK,x.k))return null;
 const o={id,n,k:x.k},mref=MACH_REF.find(m=>m.id===id);
 if(x.k==='grp')return o;
 if(x.k==='base')return catHas(EQUIP,id)&&!mref&&!EQ_SIMPLE.includes(id)&&!EQ_CARDIO.includes(id)?o:null;
 if(x.k==='mach'||x.k==='eqm'){if(typeof x.g!=='string'||!catHas(MACH_GRP,x.g))return null;o.g=x.g;if(mref?!!mref.eq!==(x.k==='eqm'):catHas(EQUIP,id))return null}
 else if(mref||(catHas(EQUIP,id)&&!(x.k==='inv'?EQ_SIMPLE:EQ_CARDIO).includes(id)))return null;/* id уже занят другим видом */
 if(x.gym===1&&x.k!=='mach')o.gym=1;
 if(typeof x.ph==='string'&&/^img\/[A-Za-z0-9_.\-]{1,80}\/[A-Za-z0-9_.\-]{1,40}\.jpg$/.test(x.ph)&&!x.ph.includes('..'))o.ph=x.ph;
 return o}
function catApplyEq(items,r){const set=(d,k,v)=>{if(d[k]===v)return 0;const nw=!catHas(d,k);d[k]=v;return nw?2:1},addTo=(a,id)=>{if(!a.includes(id))a.push(id)};
 /* подкатегории первыми: тренажёры ссылаются на них */
 items.filter(x=>x&&x.k==='grp').concat(items.filter(x=>!x||x.k!=='grp')).forEach(x=>{const o=catCleanEq(x);if(!o){r.skip++;return}let c=0;
  if(o.k==='grp')c=set(MACH_GRP,o.id,o.n);else if(o.k==='base')c=set(EQUIP,o.id,o.n);
  else if(o.k==='inv'||o.k==='cardio'){c=set(EQUIP,o.id,o.n);addTo(o.k==='inv'?EQ_SIMPLE:EQ_CARDIO,o.id)}
  else{const ref=MACH_REF.find(m=>m.id===o.id);if(ref){if(ref.n!==o.n||ref.g!==o.g){ref.n=o.n;ref.g=o.g;c=1}}else{MACH_REF.push(o.k==='eqm'?{id:o.id,n:o.n,g:o.g,eq:1}:{id:o.id,n:o.n,g:o.g});c=2}
   if(o.k==='eqm'){set(EQUIP,o.id,o.n);addTo(EQ_MACH,o.id)}else set(MACH,o.id,o.n)}
  if(o.gym)addTo(EQ_GYM,o.id);
  if(o.ph){CAT_MEDIA.add(o.ph);if(EQ_PH[o.id]!==o.ph){EQ_PH[o.id]=o.ph;c=c||1}}
  if(c===2)r.add++;else if(c===1)r.upd++})}
/* клетчатку, сахар и соль дневник берёт из NUT_BASE (nutri.js) по названию */
function catNut(o){if(typeof NUT_BASE!=='undefined'&&o.fb!=null&&o.sg!=null&&o.sl!=null)NUT_BASE.set(fnorm(o.n),{fb:o.fb,sg:o.sg,sl:o.sl})}
/* наложить справочник на то, что в памяти. onlyNew — только добавить чего нет. Возвращает, сколько записей добавлено (add), обновлено (upd) и пропущено как непонятные (skip) */
function catApply(kind,items,onlyNew){const r={add:0,upd:0,skip:0};if(!Array.isArray(items))return r;const put=(old,o)=>{if(old&&onlyNew)return true;if(old){if(JSON.stringify(Object.assign({},old,o))!==JSON.stringify(old)){Object.assign(old,o);r.upd++}return true}return false};
 if(kind==='ex'){const X=typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:null,by=new Map(catAllEx().map(e=>[e.id,e]));
  items.forEach(x=>{const o=catCleanEx(x);if(!o){r.skip++;return}catMediaNote(x,o);if(put(by.get(o.id),o))return;if(!X)return;X.push(o);by.set(o.id,o);if(typeof ALLX!=='undefined')ALLX.push(o);r.add++});catMediaSync();
  if(typeof libFix==='function')try{libFix()}catch(e){}}
 else if(kind==='cx'){const ids=new Set(catAllEx().map(e=>e.id)),by=new Map(TEMPLATES.map(t=>[catCxId(t),t]));
  items.forEach(x=>{const o=catCleanCx(x,id=>ids.has(id));if(!o){r.skip++;return}const old=by.get(o.id);if(old){const c=Object.assign({},o);delete c.id;if(put(old,c))return}TEMPLATES.push(o);by.set(o.id,o);r.add++})}
 else if(kind==='food'&&typeof FOOD_DB!=='undefined'){const by=new Map(FOOD_DB.map(x=>[catFoodId(x),x]));
  items.forEach(x=>{const o=catCleanFood(x);if(!o){r.skip++;return}const id=o.id;delete o.id;if(typeof FOOD_WAS!=='undefined'&&catHas(FOOD_WAS,o.n))return;/* повтор убран, а в скачанной раньше копии он ещё есть */const old=by.get(id);if(old){if(!o.al)delete o.al;/* пустое не стирает зашитое */if(!onlyNew)catNut(o);put(old,o);CAT_FID.set(old,id);return}CAT_FID.set(o,id);catNut(o);FOOD_DB.push(o);by.set(id,o);r.add++});if(typeof refDbReset==='function')refDbReset()/* имена могли поменяться: указатель базы собрать заново */}
 else if(kind==='eq'&&typeof MACH_REF!=='undefined')catApplyEq(onlyNew?items.filter(x=>!(x&&(x.k==='grp'?catHas(MACH_GRP,x.id):catHas(EQUIP,x.id)||MACH_REF.some(m=>m.id===x.id)))):items,r);
 CAT_SKIP[kind]=r.skip;return r}
function catLate(){try{mediaPrefetch();document.addEventListener('visibilitychange',()=>{if(!document.hidden)mediaPrefetch()});if(typeof save==='function'){const sv=save;save=function(){const r=sv.apply(this,arguments);mediaPrefetch(5000);return r}}}catch(e){}
 try{catMediaSync();const c=catRead();if(c.food&&c.food.fmt===CAT_FMT)catUse('food',c.food)}catch(e){}}

/* ===== Картинки и анимации по требованию (6.00) =====
   Справочник с сервера говорит, у каких упражнений есть анимация (an), рисунок (art) и фото (ph). Если такого файла
   нет в установленном приложении (приложение старше справочника), картинка не загрузится, и мы один раз берём её
   с нашего адреса, кладём в хранилище телефона (Cache Storage nf-media) и дальше показываем оттуда, в том числе без интернета.
   Качается только то, что назвал справочник; настройка «Только Wi-Fi» не даёт тратить мобильный интернет. */
const MEDIA_BASE='https://nookfit.app/app/',/* site/build.mjs */MEDIA_WAS='https://raw.githubusercontent.com/rufat2024/technique-check/main/app/';/* до 6.36 картинки брали с GitHub: под этим адресом лежат уже скачанные, второй раз их не качаем. Он же запасной, если сайт не отдал файл */
/* предельное время: у части провайдеров большие файлы с Cloudflare зависают на середине */
async function mediaLoad(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),window.MEDIA_TMO||25000);try{const f=await fetch(url,{cache:'no-store',signal:c.signal});if(!f.ok)throw new Error('http');return await f.blob()}finally{clearTimeout(t)}}
const CAT_MEDIA=new Set(),CAT_AN=new Set(),CAT_ART=new Set(),MEDIA_URL=new Map(),MEDIA_JOB=new Map();
function catMediaNote(x,o){if(x.an===1){CAT_AN.add(o.id);CAT_MEDIA.add('img/an/'+o.id+'.webp');if(x.at===1)CAT_MEDIA.add('img/at/'+o.id+'.webp')}if(x.art===1){CAT_ART.add(o.id);CAT_MEDIA.add('img/ex/'+o.id+'-0.webp');CAT_MEDIA.add('img/ex/'+o.id+'-1.webp')}if(x.ph===1&&o.img){CAT_MEDIA.add('img/'+o.img+'/0.jpg');CAT_MEDIA.add('img/'+o.img+'/1.jpg')}}
/* приложение показывает анимацию и рисунок по своим спискам: дополняем их тем, что обещал сервер */
function catMediaSync(){try{if(typeof EX_ANI!=='undefined')CAT_AN.forEach(id=>EX_ANI.add(id));if(typeof EX_ART!=='undefined')CAT_ART.forEach(id=>EX_ART.add(id))}catch(e){}}
const mediaWifi=()=>typeof S==='undefined'||!S.settings||S.settings.mediaWifi!==false;
const mediaNetOk=()=>!(mediaWifi()&&navigator.connection&&navigator.connection.type==='cellular');
function mediaPath(src){try{const u=new URL(src,location.href);if(u.origin!==location.origin)return null;const base=new URL('.',location.href).pathname,p=decodeURIComponent(u.pathname);return p.startsWith(base)?p.slice(base.length):null}catch(e){return null}}
/* only=true: взять только из хранилища телефона, из сети не качать */
function mediaGet(path,only){if(MEDIA_URL.has(path))return Promise.resolve(MEDIA_URL.get(path));if(MEDIA_JOB.has(path)&&!only)return MEDIA_JOB.get(path);
 const type=/\.webp$/.test(path)?'image/webp':'image/jpeg',tail=path.split('/').map(encodeURIComponent).join('/'),url=MEDIA_BASE+tail;
 const job=(async()=>{const cache=await caches.open('nf-media');let r=await cache.match(url)||await cache.match(MEDIA_WAS+tail);
  if(!r){if(only)throw new Error('nocache');if(!mediaNetOk())throw new Error('wifi');const b=await mediaLoad(url).catch(()=>mediaLoad(MEDIA_WAS+tail));if(b.size<100||b.size>12e6)throw new Error('size');
   r=new Response(b,{headers:{'Content-Type':type}});await cache.put(url,r.clone())}
  const u=URL.createObjectURL(new Blob([await r.blob()],{type}));MEDIA_URL.set(path,u);return u})();
 if(!only){MEDIA_JOB.set(path,job);job.catch(()=>{}).then(()=>MEDIA_JOB.delete(path))}return job}
/* ===== Анимации вынесены из приложения (6.04, решение Rufat 23.12: «Вынести, свои качать заранее») =====
   Файлов img/an в APK больше нет. Анимации упражнений из своих комплексов скачиваются заранее, остальные — когда
   упражнение открыли (карточка, экран тренировки). В списках показывается уже скачанная анимация, а пока её нет —
   рисунок, фото или фигурка упражнения. */
/* img/at/<id>.webp — неподвижный кадр анимации для списков (6.16): лежит в приложении, у новых упражнений с сервера подгружается */
const mediaAtId=p=>{const m=/^img\/at\/([a-z0-9_]+)\.webp$/.exec(p);return m?m[1]:null};
const mediaAnId=p=>{const m=/^img\/an\/([a-z0-9_]+)\.webp$/.exec(p);return m?m[1]:null};
const mediaIsAn=id=>!!id&&typeof EX_ANI!=='undefined'&&EX_ANI.has(id);
function mediaMine(){const ids=new Set();try{(S.cx||[]).forEach(c=>(c.items||[]).forEach(i=>ids.add(i.ex)));if(S.active&&S.active.ex)S.active.ex.forEach(e=>ids.add(e.id))}catch(e){}return ids}
/* 6.30: фото упражнений лежат в APK только те, что видны на экране (app/build/photos.mjs), остальные при надобности качаются, как анимации */
const mediaIsPh=p=>{const m=/^img\/([A-Za-z0-9_.\-]{1,80})\/[01]\.jpg$/.exec(p);return!!m&&CAT_BAKED.img.has(m[1])};
/* фото не нашлось и не скачалось: у упражнения кадр или фигурка, плитка инвентаря остаётся с подписью. Битой картинки быть не должно */
function mediaNoPh(im){if(im.dataset.mph){if(im.classList.contains('b'))im.remove();else mediaFallback(im,im.dataset.mph)}else if(im.closest('.eqt'))im.remove();else try{im.dispatchEvent(new Event('error'))}catch(x){}}
function mediaFallback(im,id){try{if(!im.dataset.at&&mediaIsAn(id)){im.dataset.at='1';delete im.dataset.mx;im.src='img/at/'+id+'.webp';return}if(typeof EX_ART!=='undefined'&&EX_ART.has(id)&&!im.dataset.mph){im.src='img/ex/'+id+'-1.webp';return}const E=EX(id);if(E&&E.img&&!im.dataset.mph){im.dataset.mph=id;delete im.dataset.mx;im.src='img/'+E.img+'/0.jpg';return}if(typeof svgFig==='function'){(im.closest('.xf')||im).outerHTML=svgFig(E);return}}catch(e){}try{im.dispatchEvent(new Event('error'))}catch(x){}}
/* картинка не нашлась в приложении: подставляем скачанную; не вышло — рисунок, фото или обычная замена */
document.addEventListener('error',e=>{const im=e.target;if(!im||im.tagName!=='IMG'||im.dataset.mx)return;const p=mediaPath(im.getAttribute('src')||'');if(!p)return;const id=mediaAnId(p),an=mediaIsAn(id),at=mediaAtId(p);if(!an&&!at&&!CAT_MEDIA.has(p)&&!mediaIsPh(p))return;
 e.stopImmediatePropagation();im.dataset.mx='1';/* 6.28: у открытого упражнения пока качается, стоит неподвижный кадр: он лежит в приложении, и экран не прыгает */const big=an&&im.classList.contains('exani');if(big)im.src='img/at/'+id+'.webp';else im.style.visibility='hidden';
 /* кадра нет в приложении: берём обещанный сервером, иначе уже скачанную анимацию, иначе рисунок, фото или фигурку */
 if(at){im.dataset.at='1';const show=u=>{im.src=u;im.style.visibility=''};(CAT_MEDIA.has(p)?mediaGet(p):Promise.reject()).then(show).catch(()=>mediaGet('img/an/'+at+'.webp',true).then(show)).catch(()=>{im.style.visibility='';mediaFallback(im,at)});return}
 /* анимацию качаем, когда упражнение открыто (карточка, тренировка) или стоит в своём комплексе; в списках берём только скачанное */
 const only=an&&!(im.classList.contains('exani')||mediaMine().has(id));
 mediaGet(p,only).then(u=>{im.src=u;im.style.visibility=''}).catch(()=>{im.style.visibility='';if(an)mediaFallback(im,id);else mediaNoPh(im)})},true);
/* анимации своих комплексов качаем заранее, по одной, с учётом «Только Wi-Fi». Если анимации лежат в самом приложении (браузер, старая сборка), ничего не качаем */
let MEDIA_LOCAL=null,MEDIA_PF=0,MEDIA_RUN=false;const MEDIA_SKIP=new Set();
function mediaProbe(){return new Promise(res=>{if(MEDIA_LOCAL!==null)return res(MEDIA_LOCAL);try{const id=[...EX_ANI][0],im=new Image();im.onload=()=>res(MEDIA_LOCAL=true);im.onerror=()=>res(MEDIA_LOCAL=false);im.src='img/an/'+id+'.webp'}catch(e){res(MEDIA_LOCAL=true)}})}
function mediaPrefetch(ms){clearTimeout(MEDIA_PF);MEDIA_PF=setTimeout(async()=>{if(MEDIA_RUN)return;MEDIA_RUN=true;try{if(await mediaProbe())return;
  for(const id of mediaMine()){if(!mediaIsAn(id))continue;const p='img/an/'+id+'.webp';if(MEDIA_URL.has(p)||MEDIA_SKIP.has(p))continue;try{await mediaGet(p)}catch(e){if(e&&e.message==='wifi')return;MEDIA_SKIP.add(p)}}}catch(e){}finally{MEDIA_RUN=false}},ms==null?4000:ms)}
/* при запуске: инвентарь, упражнения и комплексы накладываются сразу (до того, как приложение соберёт свои списки), питание — когда загрузится его база (catLate) */
{const c=catRead();try{if(c.eq&&c.eq.fmt===CAT_FMT)catUse('eq',c.eq);if(c.ex&&c.ex.fmt===CAT_FMT)catUse('ex',c.ex);if(c.cx&&c.cx.fmt===CAT_FMT)catUse('cx',c.cx)}catch(e){}}
