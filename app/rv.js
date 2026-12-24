/* ===== Ревизии записей для синхронизации (5.21) =====
   Тренировки, еда, замеры и заметки получают отметку правки mt (у заметок она в S.nmt).
   Удалённое запоминается в S.tomb ('тип:ключ' → время), чтобы при слиянии запись не вернулась.
   Хеши содержимого лежат только на телефоне (S._rv), на сервер не уходят.
   Тип: h тренировка (ключ id), f запись еды (id, день входит в содержимое: перенос = правка), m замер (дата), n заметка (ключ). */
const RV_KEEP_DAYS=120;
function rvHash(x){const j=JSON.stringify(x,(k,v)=>k==='mt'||k==='kcalSrc'?undefined:v)||'';let h=5381;for(let i=0;i<j.length;i++)h=(h*33+j.charCodeAt(i))|0;return h}
const rvIdH=h=>h.id||(h.ts?String(h.ts):h.date+'|'+h.title);
/* все записи состояния: [тип, ключ, объект для mt, что хешировать] */
function rvList(s){const L=[];
 (s.hist||[]).forEach(h=>{if(!h||typeof h!=='object')return;if(!h.id)h.id=rvIdH(h);L.push(['h',h.id,h,Object.assign({},h,{kcal:h.kcalMan?h.kcal:0})])});
 const D=(s.food&&s.food.days)||{};for(const d in D)((D[d]&&D[d].items)||[]).forEach(i=>{if(i&&i.id)L.push(['f',i.id,i,[d,i]])});
 (s.meas||[]).forEach(m=>{if(m&&m.date)L.push(['m',m.date,m,m])});
 const N=s.notes||{};for(const k in N)L.push(['n',k,null,N[k]]);
 /* 5.29: поля профиля, настроек, доступа ИИ, расписания; инвентарь и ограничения целиком (отметка в s.fmt) */
 RV_FIELDS.forEach(([t,sec])=>{const O=s[sec];if(O&&typeof O==='object')for(const k in O)if(!(t==='s'&&RV_SET_LOCAL.includes(k)))L.push([t,k,null,O[k]])});
 ['inv','med'].forEach(k=>{if(s[k]!=null)L.push(['S',k,null,s[k]])});
 /* 6.27: цели питания (пустые не считаем правкой, пока их не задавали) и отметки привычек «день|привычка» */
 {const G=s.food&&s.food.goals;if(G&&(Object.keys(G).length||s.fmt&&s.fmt['S:foodGoals']))L.push(['S','foodGoals',null,G]);const H=(s.habits&&s.habits.days)||{};for(const d in H)for(const k in H[d]||{})L.push(['hb',d+'|'+k,null,H[d][k]?1:0])}
 /* комплексы, свои упражнения, самочувствие, близость, справочник и избранное еды: отметка mt в самом объекте */
 RV_LISTS.forEach(([t,get,key])=>{(get(s)||[]).forEach(o=>{if(o&&typeof o==='object'){const k=key(o);if(k)L.push([t,k,o,o])}})});
 /* избранные упражнения: только присутствие */
 (s.fav||[]).forEach(id=>{if(id!=null)L.push(['fv',String(id),null,1])});
 return L}
/* настройки, которые относятся к этому телефону и не синхронизируются */
const RV_SET_LOCAL=['hrDevice','hrName','hrBg','hrDay','scaleName','camIn','camFace','pip','pipKind','pipA','awake','duck','debug','vc','vcWake'];
const RV_FIELDS=[['p','profile'],['s','settings'],['sh','share'],['w','week']];
const rvLow=t=>String(t||'').toLowerCase().replace(/ё/g,'е').trim();
const RV_LISTS=[['c',s=>s.cx,o=>o.id],['dv',s=>Array.isArray(s.devices)?s.devices:[],o=>o.id],['x',s=>s.custom,o=>o.id],/* 6.23: тренировки на будущую дату */['dp',s=>s.dated,o=>o.id],['lm',s=>s.life&&s.life.mood,o=>o.id],['li',s=>s.life&&s.life.intim,o=>o.id],
 ['fr',s=>s.food&&s.food.ref,o=>o.n&&rvLow(o.n)],['fs',s=>s.food&&s.food.star,o=>o.n&&(o.t||'')+'|'+rvLow(o.n)],['fm',s=>s.food&&s.food.meals,o=>o.id]];
const RV_FMT=new Set(['p','s','sh','w','S','fv','hb']);
const rvMt=(s,t,k,o)=>t==='n'?((s.nmt&&s.nmt[k])||0):RV_FMT.has(t)?((s.fmt&&s.fmt[t+':'+k])||0):((o&&o.mt)||0);
function rvSetMt(s,t,k,o,v){if(t==='n'){s.nmt=s.nmt||{};s.nmt[k]=v}else if(RV_FMT.has(t)){s.fmt=s.fmt||{};s.fmt[t+':'+k]=v}else o.mt=v}
/* mode 'save': изменённым ставится mt, исчезнувшим отметка удаления; 'base': только запомнить текущее (после загрузки и слияния) */
function rvTrack(s,mode){const now=Date.now(),H=s._rv&&typeof s._rv==='object'?s._rv:(s._rv={}),seen={};s.tomb=s.tomb||{};const sv=mode==='save';
 rvList(s).forEach(([t,k,o,x])=>{const id=t+':'+k,h=rvHash(x);seen[id]=1;
  /* запись, которой в прошлый раз не было: новая или возвращённая после удаления (прежний план, копия). Возвращённой нужна свежая
     отметка правки, иначе старая проиграет отметке удаления и при слиянии запись снова исчезнет */
  if(H[id]===undefined){H[id]=h;if(sv){const mt=rvMt(s,t,k,o);if(!mt||rvDead(s.tomb,t,k,mt))rvSetMt(s,t,k,o,now);delete s.tomb[id]}}
  else if(H[id]!==h){H[id]=h;if(sv)rvSetMt(s,t,k,o,now)}});
 const dead=[];for(const id in H)if(!seen[id]){if(sv){s.tomb[id]=now;dead.push(id)}delete H[id];if(s.fmt)delete s.fmt[id]}
 if(s.nmt)for(const k in s.nmt)if(!(s.notes&&k in s.notes))delete s.nmt[k];
 const old=now-RV_KEEP_DAYS*864e5;for(const id in s.tomb)if(!(s.tomb[id]>old))delete s.tomb[id];return dead}
/* слияние отметок удаления: берётся более поздняя */
function rvTombs(a,b){const t=Object.assign({},a||{});for(const k in (b||{}))if(!(t[k]>=b[k]))t[k]=b[k];return t}
const rvDead=(tomb,t,k,mt)=>tomb[t+':'+k]!=null&&tomb[t+':'+k]>=(mt||0);
/* одна коллекция: Map ключ→запись с обеих сторон; побеждает более свежая mt, при равной — сервер.
   conf: обе стороны правили запись после прошлой синхронизации (since) и разошлись — запоминаем проигравшую */
function rvPick(t,k,sv,lv,since,conf,hashOf){if(!sv)return lv;if(!lv)return sv;const a=sv.mt||0,b=lv.mt||0;const win=b>a?lv:sv,lose=win===lv?sv:lv;
 if(conf&&since&&a>since&&b>since&&rvHash(hashOf?hashOf(sv):sv)!==rvHash(hashOf?hashOf(lv):lv))conf.push({t,k,mine:lv,cloud:sv,win:win===lv?'mine':'cloud'});return win}
/* тренировки */
function rvMergeHist(sh,lh,tomb,since,conf){const S2=new Map(),L2=new Map();(sh||[]).forEach(h=>S2.set(rvIdH(h),h));(lh||[]).forEach(h=>L2.set(rvIdH(h),h));
 const out=[];const hk=h=>Object.assign({},h,{kcal:h.kcalMan?h.kcal:0});
 new Set([...S2.keys(),...L2.keys()]).forEach(k=>{const w=rvPick('h',k,S2.get(k),L2.get(k),since,conf,hk);if(!rvDead(tomb,'h',k,w.mt)){if(!w.id)w.id=k;out.push(w)}});
 return out.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)))}
/* записи еды по id через весь дневник: правка, удаление и перенос на другой день */
function rvMergeFood(sd,ld,tomb,since,conf){const all=(D,M,loose)=>{for(const d in (D||{}))((D[d]&&D[d].items)||[]).forEach(i=>{if(!i)return;if(i.id)M.set(i.id,{d,i,mt:i.mt||0});else loose.push({d,i})})};
 const SM=new Map(),LM=new Map(),loose=[];all(sd,SM,loose);all(ld,LM,loose);const at={};
 /* день входит в сравнение: перенос на разные дни на двух телефонах тоже конфликт (5.29) */
 new Set([...SM.keys(),...LM.keys()]).forEach(id=>{const w=rvPick('f',id,SM.get(id),LM.get(id),since,conf,x=>[x.d,x.i]);if(!rvDead(tomb,'f',id,w.mt))(at[w.d]=at[w.d]||[]).push(w.i)});
 /* записи без id (очень старые): без повторов по содержимому */
 const seen=new Set();loose.forEach(({d,i})=>{const j=d+JSON.stringify(i);if(seen.has(j))return;seen.add(j);(at[d]=at[d]||[]).push(i)});
 for(const d in at)at[d].sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);return at}
/* замеры по дате */
function rvMergeMeas(sm,lm,tomb,since,conf){const S2=new Map(),L2=new Map();(sm||[]).forEach(x=>S2.set(x.date,x));(lm||[]).forEach(x=>L2.set(x.date,x));const out=[];
 new Set([...S2.keys(),...L2.keys()]).forEach(d=>{const s=S2.get(d),l=L2.get(d);let w;
  /* старые замеры без отметок: поля объединяются, как раньше */
  if(s&&l&&!(s.mt||0)&&!(l.mt||0))w={...s,...l};else w=rvPick('m',d,s,l,since,conf);
  if(!rvDead(tomb,'m',d,w.mt))out.push({...w})});
 return out.sort((a,b)=>a.date<b.date?-1:1)}
/* заметки к упражнениям */
function rvMergeNotes(server,local,tomb){const sn=server.notes||{},ln=local.notes||{},st=server.nmt||{},lt=local.nmt||{};const notes={},nmt={};
 new Set([...Object.keys(sn),...Object.keys(ln)]).forEach(k=>{const a=k in sn?(st[k]||0):-1,b=k in ln?(lt[k]||0):-1;const useL=b>a;const v=useL?ln[k]:sn[k],t=useL?b:a;
  if(rvDead(tomb,'n',k,Math.max(0,t)))return;notes[k]=v;if(t>0)nmt[k]=t});
 return{notes,nmt}}

/* ===== 5.29: поля и списки, которые раньше при конфликте всегда брались с сервера ===== */
/* поля объекта (профиль, настройки, доступ ИИ, расписание): по каждому ключу побеждает более свежая правка.
   Без отметок с обеих сторон остаётся серверное, как раньше; настройки этого телефона всегда свои */
function rvMergeFields(t,so,lo,sf,lf,tomb,since,conf,localKeys){so=so||{};lo=lo||{};sf=sf||{};lf=lf||{};const out={};
 new Set([...Object.keys(so),...Object.keys(lo)]).forEach(k=>{if(localKeys&&localKeys.includes(k)){if(k in lo)out[k]=lo[k];else out[k]=so[k];return}
  const a=k in so?(sf[t+':'+k]||0):-1,b=k in lo?(lf[t+':'+k]||0):-1;const useL=b>a;const v=useL?lo[k]:so[k],mt=Math.max(0,useL?b:a);
  if(conf&&t==='p'&&since&&a>since&&b>since&&JSON.stringify(so[k])!==JSON.stringify(lo[k]))conf.push({t,k,mine:{v:lo[k],mt:b},cloud:{v:so[k],mt:a},win:useL?'mine':'cloud'});
  if(rvDead(tomb,t,k,mt))return;out[k]=v});return out}
/* список объектов по ключу (комплексы, свои упражнения, самочувствие, близость): свежая правка побеждает, удалённое не возвращается; порядок как на сервере */
function rvMergeObjs(t,sl,ll,key,tomb,since,conf){const S2=new Map(),L2=new Map(),order=[];(sl||[]).forEach(o=>{if(!o)return;const k=key(o);if(k==null)return;S2.set(k,o);order.push(k)});(ll||[]).forEach(o=>{if(!o)return;const k=key(o);if(k==null)return;L2.set(k,o);if(!S2.has(k))order.push(k)});
 const out=[];order.forEach(k=>{const w=rvPick(t,k,S2.get(k),L2.get(k),since,['c','x'].includes(t)?conf:null);if(!rvDead(tomb,t,k,w.mt))out.push(w)});return out}
/* отметки правки полей: максимум с обеих сторон */
function rvFmt(a,b){const o=Object.assign({},a||{});for(const k in (b||{}))if(!(o[k]>=b[k]))o[k]=b[k];return o}
/* общая точка слияния: основное merge (с дополнениями модулей) и затем правила удаления для того, что дописывают модули.
   push и pull вызывают только её (отчёт 5.26, п. 15) */
function mergeAll(server,local,since,conf){const m=merge(server,local,since,conf);try{rvPost(m,server,local)}catch(e){}return m}
function rvPost(m,server,local){const tomb=m.tomb||{};const fmt=m.fmt||{};
 if(m.food){if(Array.isArray(m.food.ref))m.food.ref=m.food.ref.filter(o=>!(o&&o.n&&rvDead(tomb,'fr',rvLow(o.n),o.mt)));
  if(Array.isArray(m.food.star))m.food.star=m.food.star.filter(o=>!(o&&o.n&&rvDead(tomb,'fs',(o.t||'')+'|'+rvLow(o.n),o.mt)))}
 if(Array.isArray(m.fav))m.fav=m.fav.filter(id=>!rvDead(tomb,'fv',String(id),fmt['fv:'+id]))}
