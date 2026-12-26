/* Миниатюры фото еды (150 px) хранятся и на сервере с данными пользователя: на другом телефоне всё на месте.
   Плюс фото, которые ИИ поставил блюду или продукту (set_food_photo): телефон уменьшает и раскладывает. */
const THS={busy:false,miss:new Set(),t:null};
function thQ(set){let q=[];try{q=JSON.parse(localStorage.getItem('podhod-thq')||'[]')}catch(e){}if(set){try{localStorage.setItem('podhod-thq',JSON.stringify([...new Set(set)].slice(-300)))}catch(e){}return set}return q}
/* миниатюры лежат одной строкой на 1–2 МБ. Разбирать её на каждое фото в списке долго, поэтому разобранное держим в памяти, пока строка та же */
const THC={j:null,m:{}},TH_MAX=250;
function thAll(){let j='{}';try{j=localStorage.getItem('podhod-snapth')||'{}'}catch(e){}if(j!==THC.j){let m=null;try{m=JSON.parse(j)}catch(e){}THC.m=m&&typeof m==='object'?m:{};THC.j=j}return THC.m}
/* добавить фото. Не записалось: в памяти остаётся то же, что на диске, ответ false */
function thPut(add){const M=Object.assign({...thAll()},add);thTrim(M,add);try{const j=JSON.stringify(M);localStorage.setItem('podhod-snapth',j);THC.m=M;THC.j=j;return true}catch(e){return false}}
/* больше предела не храним. Первыми уходят миниатюры, на которые никто не ссылается, потом снимки дневника от старых дней к свежим; фото справочника остаются: их снимали один раз и надолго */
function thTrim(M,add){const K=Object.keys(M),n=K.length-TH_MAX;if(n<=0)return;const W=thWanted(),R=new Set(((S.food||{}).ref||[]).map(r=>r&&r.ph));K.filter(k=>!W.has(k)).concat([...W].reverse().filter(k=>!R.has(k))).filter(k=>M[k]&&!(k in add)).slice(0,n).forEach(k=>delete M[k])}
{const st=snapTh;snapTh=function(id,set){const r=st.apply(this,arguments);if(set&&id){thQ(thQ().concat([id]));thSoon()}return r}}
function thSoon(ms){clearTimeout(THS.t);THS.t=setTimeout(thSync,ms||2500)}
/* какие фото нужны экрану, по важности: справочник, снимки на расчёт, избранное, записи дневника от свежих дней к старым */
function thWanted(){const f=S.food||{},W=new Set(),D=f.days||{};(f.ref||[]).forEach(r=>{if(r.ph)W.add(r.ph)});(f.snaps||[]).forEach(x=>{if(x.st!=='del')W.add(x.id)});(f.star||[]).concat(f.fav||[]).forEach(x=>{if(x&&x.ph)W.add(x.ph)});Object.keys(D).sort().reverse().forEach(d=>((D[d]&&D[d].items)||[]).forEach(i=>{if(i&&i.ph)W.add(i.ph)}));return W}
/* «Убрать» у фото: миниатюра больше никому не нужна, значит, её нет ни на телефоне, ни на сервере. Одно фото бывает у нескольких записей: пока ссылка есть, оно остаётся */
function thDel(set){let q=[];try{q=JSON.parse(localStorage.getItem('podhod-thdel')||'[]')}catch(e){}if(set){try{localStorage.setItem('podhod-thdel',JSON.stringify([...new Set(set)].slice(-300)))}catch(e){}return set}return q}
function thDrop(id){if(!id||thWanted().has(id))return;if(id in thAll()){const M={...thAll()};delete M[id];try{localStorage.setItem('podhod-snapth',JSON.stringify(M))}catch(e){}}thDel(thDel().concat(id));thSoon()}
/* снимок разобранной тарелки (f…) живёт, пока на него ссылается хоть одна запись дневника или корзины: удалили навсегда — уходит и он, и его копия в аккаунте */
function thLost(){const K=Object.keys(thAll()).filter(k=>k[0]==='f');if(!K.length)return;const W=thWanted(),L=K.filter(k=>!W.has(k));if(!L.length)return;const T=JSON.stringify(S.trash||[]);L.filter(k=>!T.includes('"'+k+'"')).forEach(thDrop)}
async function thSync(){if(THS.busy||typeof syncOn!=='function'||!syncOn())return;THS.busy=true;
 try{try{thLost()}catch(e){}/* первый раз: всё, что уже есть на телефоне, уходит на сервер */
  if(!localStorage.getItem('podhod-thmig')){const W=thWanted();thQ(thQ().concat(Object.keys(thAll()).filter(k=>W.has(k))));localStorage.setItem('podhod-thmig','1')}
  /* 5.29: после ответа очередь перечитывается заново: убираются только отправленные ключи, чьё фото не поменялось за время запроса.
     Новые задания, добавленные во время отправки, остаются */
  const tried=new Set();
  for(;;){const q=thQ().filter(k=>!tried.has(k));if(!q.length)break;const part=q.slice(0,20),M0=thAll(),set={};part.forEach(k=>{tried.add(k);if(M0[k])set[k]=M0[k]});
   if(Object.keys(set).length){const r=await api('/api/thumbs',{method:'PUT',body:JSON.stringify({set})});if(r.status!==200)break}
   const cur=thAll();thQ(thQ().filter(k=>!(part.includes(k)&&(!set[k]||cur[k]===set[k]))))}
  {const del=thDel().filter(k=>!thWanted().has(k)),n=thDel().length;if(n){if(del.length){const r=await api('/api/thumbs',{method:'PUT',body:JSON.stringify({del})});if(r.status===200)thDel(thDel().filter(k=>!del.includes(k)))}else thDel([])}}
  const M=thAll(),W=[...thWanted()];
  /* качаем не больше, чем поместится, иначе старые и новые фото вытесняли бы друг друга при каждой синхронизации */
  const need=W.filter(k=>!M[k]&&!THS.miss.has(k)).slice(0,Math.max(0,TH_MAX-W.filter(k=>M[k]).length));let got=0;
  for(let i=0;i<need.length&&i<240;i+=40){const part=need.slice(i,i+40);const r=await api('/api/thumbs?keys='+encodeURIComponent(part.join(',')));if(r.status!==200)break;const th=(r.body&&r.body.th)||{};const add={};part.forEach(k=>{if(th[k]){add[k]=th[k];got++}else THS.miss.add(k)});thPut(add)}
  if(got){try{if(typeof dbgLog==='function')dbgLog('данные','фото еды с сервера: '+got)}catch(e){}thRedraw()}
 }catch(e){}finally{THS.busy=false}
 try{await aiPhApply()}catch(e){}}
function thRedraw(){try{if($('fref')&&$('fref').classList.contains('on'))renderRef();else if(typeof render==='function')render()}catch(e){}}
/* фото от ИИ: уменьшаем, ставим позиции справочника и записям дневника с тем же названием */
async function aiPhApply(){const f=S.food||{};const L=(f.aiph||[]).filter(x=>x.st==='wait'&&x.data);if(!L.length)return 0;let n=0;
 for(const x of L){const th=await snapMini(x.data);delete x.data;x.ts=Date.now();if(!th){x.st='bad';continue}const key='a'+x.id;snapTh(key,th);let hit=0;
  let r=refState().find(q=>fnorm(q.n)===fnorm(x.n));if(!r){const b=refBase(x.n);if(b){r={id:uid(),n:b.n,k:b.k,p:b.p,f:b.f||0,c:b.c||0,g:b.g||100,kind:refKind(b),ts:Date.now()};if(b.al)r.al=b.al;refState().unshift(r)}}
  if(r){r.ph=key;r.ts=Date.now();hit++}
  const days=x.d?[x.d]:Object.keys(f.days||{}).sort().slice(-7);days.forEach(d=>((f.days[d]||{}).items||[]).forEach(i=>{if(fnorm(i.n)===fnorm(x.n)&&(x.d||!i.ph)){i.ph=key;hit++}}));
  x.st='done';x.hit=hit;n++}
 if(n){save();thRedraw();toast(n===1?'ИИ поставил фото: '+L[0].n:'ИИ поставил фото: '+n)}return n}
{const mg=merge;merge=function(server,local){const m=mg.apply(this,arguments);try{const a=((server.food||{}).aiph)||[],b=((local.food||{}).aiph)||[];if(a.length||b.length){const M=new Map(),rk={wait:1,bad:2,done:2};a.concat(b).forEach(x=>{/* 6.28: ИИ поставил, человек отменил */if((m.tomb||{})['ap:'+x.id])return;const o=M.get(x.id);if(!o||(rk[x.st]||0)>(rk[o.st]||0))M.set(x.id,x)});const old=Date.now()-7*864e5;m.food=m.food||{};m.food.aiph=[...M.values()].filter(x=>x.st==='wait'||(x.ts||0)>old)}}catch(e){}return m}}
{const p0=pull;pull=async function(){const r=await p0.apply(this,arguments);thSoon(400);return r};const u0=push;push=async function(){const r=await u0.apply(this,arguments);thSoon(1500);return r}}
setTimeout(()=>thSoon(3000),0);
