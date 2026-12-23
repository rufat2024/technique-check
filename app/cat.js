'use strict';
/* ===== Общие справочники с сервера (5.99): питание, упражнения, комплексы =====
   Справочники, зашитые в приложение (fooddb.js, nutdb.js, data.js, lib.js), остаются запасными. Сервер отдаёт их свежую
   копию (/api/cat), телефон хранит последнюю скачанную (localStorage nf-cat) и при запуске накладывает её на зашитую:
   запись с тем же id обновляется, новая добавляется. Без интернета работает последняя скачанная копия.
   Это данные, не код: из каждой записи берутся только известные поля известного вида, остальное отбрасывается;
   запись с незнакомой мышцей, снарядом или видом пропускается целиком (приложение старше справочника).
   Личное не трогается: свои упражнения (S.custom, id на «u»), свои комплексы (S.cx) и свой справочник еды живут отдельно.
   Формат записи (на вырост, для режима тренера и обмена): id устойчивый; src — источник или автор (нет поля = общий
   справочник NookFit); v — версия записи. Версия всего справочника — отпечаток его содержимого. */
const CAT_KEY='nf-cat',CAT_FMT=1,CAT_KINDS=['food','ex','cx'];
const CAT_NAME={food:['🥗','Питание','#f5a623',['продукт','продукта','продуктов']],ex:['🏋️','Упражнения','#5b6cf0',['упражнение','упражнения','упражнений']],cx:['📋','Комплексы','#9d7bff',['комплекс','комплекса','комплексов']]};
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
const catStr=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():null;
const catList=(v,max,n)=>Array.isArray(v)?v.map(x=>catStr(x,max)).filter(Boolean).slice(0,n):[];
const catNum=(v,lo,hi)=>typeof v==='number'&&isFinite(v)&&v>=lo&&v<=hi?v:null;
const catKeys=(v,dict)=>Array.isArray(v)&&v.every(k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(dict,k))&&v.length<=16?v.slice():null;
function catMeta(x,o){const s=catStr(x.src,40);if(s)o.src=s;if(catNum(x.v,0,1e9)!=null)o.v=x.v;return o}
function catCleanEx(x){if(!x||typeof x!=='object')return null;const id=catStr(x.id,80);if(!id||!/^[a-z][a-z0-9_]*$/.test(id))return null;
 if(/^u/.test(id)&&!CAT_BAKED.ex.has(id))return null;/* id на «u» заняты своими упражнениями */
 const n=catStr(x.n,80),m=catKeys(x.m,MUS),m2=catKeys(x.m2||[],MUS),eq=catKeys(x.eq,EQUIP);if(!n||!m||!m2||!eq||!eq.length||!Object.prototype.hasOwnProperty.call(TYPES,x.t))return null;
 const o={id,n,t:x.t,eq,m,m2,lv:catNum(x.lv,1,3)||1,tips:catList(x.tips,400,12),bad:catList(x.bad,400,12)};
 if(x.k==='reps'||x.k==='time'||x.k==='cardio')o.k=x.k;const aka=catStr(x.aka,120);if(aka)o.aka=aka;
 if(typeof x.p==='string'&&typeof POSE!=='undefined'&&POSE[x.p])o.p=x.p;if(typeof x.w==='string'&&/^[a-z]{1,12}$/.test(x.w))o.w=x.w;if(typeof x.chk==='string'&&/^[a-z]{1,20}$/.test(x.chk))o.chk=x.chk;
 /* фото есть только у зашитых упражнений; у новых оно появится вместе с подгрузкой картинок */
 if(typeof x.img==='string'&&CAT_BAKED.img.has(x.img))o.img=x.img;if(x.one===true)o.one=true;
 /* тренажёры зала: asst — вес это помощь тренажёра, w0 — стартовый вес, stp — шаг груза */
 if(x.asst===1||x.asst===true)o.asst=1;{const w0=catNum(x.w0,0,500),stp=catNum(x.stp,0.25,50);if(w0!=null)o.w0=w0;if(stp!=null)o.stp=stp}
 return catMeta(x,o)}
function catCleanCx(x,known){if(!x||typeof x!=='object')return null;const name=catStr(x.name,80);if(!name)return null;const id=catStr(x.id,80)||'tpl_'+catSlug(name);if(!/^[a-z][a-z0-9_]*$/.test(id)||!Array.isArray(x.items)||!x.items.length||x.items.length>30)return null;
 const items=[];for(const i of x.items){if(!i||typeof i.ex!=='string'||!known(i.ex))return null;const sets=catNum(i.sets,1,20),reps=catNum(i.reps,1,600),w=catNum(i.w==null?0:i.w,0,500),rest=catNum(i.rest==null?90:i.rest,0,900);if(sets==null||reps==null||w==null||rest==null)return null;items.push({ex:i.ex,sets,reps,w,rest})}
 const o={id,name,emoji:catStr(x.emoji,8)||'🏋️',lv:catNum(x.lv,1,3)||1,desc:catStr(x.desc,200)||'',items};
 if(typeof x.cover==='string'&&CAT_BAKED.cx.get(id)===x.cover)o.cover=x.cover;return catMeta(x,o)}
function catCleanFood(x){if(!x||typeof x!=='object')return null;const n=catStr(x.n,80);if(!n)return null;const id=catStr(x.id,80)||'f_'+catSlug(n);if(!/^[a-z][a-z0-9_]*$/.test(id))return null;
 const k=catNum(x.k,0,950),p=catNum(x.p,0,100),f=catNum(x.f,0,100),c=catNum(x.c,0,100);if(k==null||p==null||f==null||c==null)return null;
 const o={id,n,k,p,f,c,g:catNum(x.g,1,5000)||100,al:typeof x.al==='string'?x.al.slice(0,200):''};['fb','sg','sl'].forEach(q=>{const v=catNum(x[q],0,100);if(v!=null)o[q]=v});return catMeta(x,o)}
/* наложить справочник на то, что в памяти. Возвращает, сколько записей добавлено и обновлено */
function catApply(kind,items){const r={add:0,upd:0};if(!Array.isArray(items))return r;const put=(old,o)=>{if(old){if(JSON.stringify(Object.assign({},old,o))!==JSON.stringify(old)){Object.assign(old,o);r.upd++}return true}return false};
 if(kind==='ex'){const X=typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:null,by=new Map(catAllEx().map(e=>[e.id,e]));
  items.forEach(x=>{const o=catCleanEx(x);if(!o)return;if(put(by.get(o.id),o))return;if(!X)return;X.push(o);by.set(o.id,o);if(typeof ALLX!=='undefined')ALLX.push(o);r.add++});
  if(typeof libFix==='function')try{libFix()}catch(e){}}
 else if(kind==='cx'){const ids=new Set(catAllEx().map(e=>e.id)),by=new Map(TEMPLATES.map(t=>[catCxId(t),t]));
  items.forEach(x=>{const o=catCleanCx(x,id=>ids.has(id));if(!o)return;const old=by.get(o.id);if(old){const c=Object.assign({},o);delete c.id;if(put(old,c))return}TEMPLATES.push(o);by.set(o.id,o);r.add++})}
 else if(kind==='food'&&typeof FOOD_DB!=='undefined'){const by=new Map(FOOD_DB.map(x=>[catFoodId(x),x]));
  items.forEach(x=>{const o=catCleanFood(x);if(!o)return;const id=o.id;delete o.id;const old=by.get(id);if(old){if(!old.al)delete o.al;put(old,o);CAT_FID.set(old,id);return}CAT_FID.set(o,id);FOOD_DB.push(o);by.set(id,o);r.add++})}
 return r}
/* при запуске: упражнения и комплексы накладываются сразу (до того, как приложение соберёт свои списки), питание — когда загрузится его база (catLate) */
{const c=catRead();try{if(c.ex&&c.ex.fmt===CAT_FMT)catApply('ex',c.ex.items);if(c.cx&&c.cx.fmt===CAT_FMT)catApply('cx',c.cx.items)}catch(e){}}
function catLate(){try{const c=catRead();if(c.food&&c.food.fmt===CAT_FMT)catApply('food',c.food.items)}catch(e){}}
