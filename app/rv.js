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
 return L}
const rvMt=(s,t,k,o)=>t==='n'?((s.nmt&&s.nmt[k])||0):((o&&o.mt)||0);
function rvSetMt(s,t,k,o,v){if(t==='n'){s.nmt=s.nmt||{};s.nmt[k]=v}else o.mt=v}
/* mode 'save': изменённым ставится mt, исчезнувшим отметка удаления; 'base': только запомнить текущее (после загрузки и слияния) */
function rvTrack(s,mode){const now=Date.now(),H=s._rv&&typeof s._rv==='object'?s._rv:(s._rv={}),seen={};s.tomb=s.tomb||{};const sv=mode==='save';
 rvList(s).forEach(([t,k,o,x])=>{const id=t+':'+k,h=rvHash(x);seen[id]=1;
  if(H[id]===undefined){H[id]=h;if(sv&&!rvMt(s,t,k,o))rvSetMt(s,t,k,o,now)}
  else if(H[id]!==h){H[id]=h;if(sv)rvSetMt(s,t,k,o,now)}});
 for(const id in H)if(!seen[id]){if(sv)s.tomb[id]=now;delete H[id]}
 if(s.nmt)for(const k in s.nmt)if(!(s.notes&&k in s.notes))delete s.nmt[k];
 const old=now-RV_KEEP_DAYS*864e5;for(const id in s.tomb)if(!(s.tomb[id]>old))delete s.tomb[id]}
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
function rvMergeFood(sd,ld,tomb,since,conf){const all=(D,M,loose)=>{for(const d in (D||{}))((D[d]&&D[d].items)||[]).forEach(i=>{if(!i)return;if(i.id)M.set(i.id,{d,i});else loose.push({d,i})})};
 const SM=new Map(),LM=new Map(),loose=[];all(sd,SM,loose);all(ld,LM,loose);const at={};
 new Set([...SM.keys(),...LM.keys()]).forEach(id=>{const s=SM.get(id),l=LM.get(id);const w=rvPick('f',id,s&&s.i,l&&l.i,since,conf);const src=w===(l&&l.i)?l:s;if(!rvDead(tomb,'f',id,w.mt))(at[src.d]=at[src.d]||[]).push(w)});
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
