'use strict';
/* ===== Синхронизация частями (6.29) =====
   Раньше каждая правка отправляла всё состояние, до нескольких мегабайт ради одного стакана воды, и каждое открытие столько же скачивало.
   Телефон помнит текст состояния, который сервер подтвердил на версии S.sync.base (DT, в базе ключ syncbase, на сервер не уходит), и шлёт только
   отличия от него; сервер так же отдаёт только изменения или «ничего нового». Отличия считаются по тексту, поэтому новый раздел не нужно никуда вписывать.
   Это только ускорение: push и pull в app.js получают те же ответы, что и раньше (r.body.state целиком), конфликт и слияние прежние.
   Любое сомнение (нет текста, не сошлась сумма, прежний сервер, ошибка) — обычный обмен целиком.
   Функции до dtSum такие же, как в server/src/delta.js: одинаковость проверяет server/test.mjs. */

/* границы кусков: 0 — после записи («},» и «],»), 1 — перед полем («,"») */
function dtCuts(t,i,e,lv){const L=[i];
 if(lv)for(let p=t.indexOf(',"',i+1);p>0&&p<e;p=t.indexOf(',"',p+2))L.push(p);
 else{let p=t.indexOf('},',i),q=t.indexOf('],',i);for(;;){const c=p<0?q:q<0?p:Math.min(p,q);if(c<0||c+2>=e)break;L.push(c+2);if(c===p)p=t.indexOf('},',c+2);else q=t.indexOf('],',c+2)}}
 L.push(e);return L}
/* отличия b от a: [откуда, сколько, 'новый текст', откуда, сколько, …] — числа копируют кусок a, строка вставляется как есть */
function dtDiff(a,b){const o=[],K=o=>typeof o==='number';
 const put=s=>{if(!s)return;const n=o.length-1;if(typeof o[n]==='string')o[n]+=s;else o.push(s)};
 /* короткий кусок дешевле послать текстом, чем двумя числами */
 const copy=(p,n)=>{const k=o.length;if(!n)return;if(K(o[k-1])&&o[k-2]+o[k-1]===p)o[k-1]+=n;else if(n<12)put(a.substr(p,n));else o.push(p,n)};
 /* общее начало (d=1) и общий конец (d=-1): сравниваем блоками, это в сотни раз быстрее, чем по букве */
 const same=(i,j,m,d)=>{let n=0,s=4096,up=true;while(n<m){s=Math.min(s,m-n);const x=d>0?i+n:i-n-s,y=d>0?j+n:j-n-s;if(a.slice(x,x+s)===b.slice(y,y+s)){n+=s;if(up)s*=4}else if(s===1)break;else{up=false;s>>=1}}return n};
 const walk=(i,ie,j,je,lv)=>{const p=same(i,j,Math.min(ie-i,je-j),1);copy(i,p);i+=p;j+=p;const q=same(ie,je,Math.min(ie-i,je-j),-1);ie-=q;je-=q;
  if(i===ie||lv>1||je-j<40)put(b.slice(j,je));
  else{const A=dtCuts(a,i,ie,lv),B=dtCuts(b,j,je,lv),n=A.length-1;let M=null,x=0,gx=i,gy=j;
   const eq=(k,s)=>k<n&&A[k+1]-A[k]===s.length&&a.startsWith(s,A[k]);
   /* где такой же кусок в a: следующий по порядку, рядом (вставка, удаление, правка) или где угодно (перенос) */
   const find=s=>{for(let k=x;k<x+8&&k<n;k++)if(eq(k,s))return k;if(s.length<24)return -1;
    if(!M){M=new Map();for(let k=n-1;k>=0;k--)M.set(a.slice(A[k],A[k+1]),k)}const k=M.get(s);return k===undefined?-1:k};
   for(let y=0;y<B.length-1;y++){const k=find(b.slice(B[y],B[y+1]));if(k<0)continue;
    if(gy<B[y])walk(A[k]>gx?gx:A[k],A[k],gy,B[y],lv+1);copy(A[k],A[k+1]-A[k]);x=k+1;gx=A[k+1];gy=B[y+1]}
   if(gy<je)walk(gx<ie?gx:ie,ie,gy,je,lv+1)}
  copy(ie,q)};
 walk(0,a.length,0,b.length,0);return o}
/* собрать b из a и отличий; null — отличия не от этого текста или результат длиннее max */
function dtApply(a,o,max){if(!Array.isArray(o))return null;const L=[];let n=0;for(let k=0;k<o.length;k++){const x=o[k];if(typeof x==='string'){L.push(x);n+=x.length}
  else{const s=o[++k];if(!Number.isInteger(x)||!Number.isInteger(s)||x<0||s<1||x+s>a.length)return null;L.push(a.substr(x,s));n+=s}if(n>max)return null}return L.join('')}
/* сумма всего текста: телефон и сервер сверяют её после каждой сборки, поэтому разойтись молча они не могут */
async function dtSum(t){const d=new Uint8Array(await crypto.subtle.digest('SHA-256',typeof t==='string'?new TextEncoder().encode(t):t));let s='';for(let i=0;i<16;i++)s+=(d[i]<16?'0':'')+d[i].toString(16);return s}

/* ---------- телефон ---------- */
const DT={v:0,t:'',got:false,miss:0,off:0};/* miss: сколько отправок частями подряд осталось без ответа; off: до какого времени частями не шлём */
const dtCan=()=>!!(window.crypto&&crypto.subtle&&window.TextEncoder);
/* текст версии v, если он есть; из базы читается один раз за запуск */
async function dtBase(v){if(!DT.got){let x=null;try{x=await DBS.get('syncbase')}catch(e){}if(!DT.got){DT.got=true;if(x&&x.v&&typeof x.t==='string'){DT.v=x.v;DT.t=x.t}}}return v&&DT.v===v&&dtCan()?DT.t:null}
/* запомнить подтверждённый текст; пустой t — текст неизвестен, следующая отправка пойдёт целиком */
function dtKeep(v,t){const had=!DT.got||DT.v;DT.got=true;DT.v=t?v:0;DT.t=t||'';if(t)DBS.put('syncbase',{v,t});else if(had)DBS.del('syncbase')}
/* ответ с отличиями → обычный ответ с состоянием; r.text — точный текст состояния. null: собрать не вышло, нужно состояние целиком */
async function dtOpen(r){const b=r.body,x=r.text;r.text='';if(!b||!b.dt)return r;
 if(Array.isArray(b.d)){let t=await dtBase(b.from);for(const o of b.d)if(t!=null)t=dtApply(t,o,1e7);if(t==null||await dtSum(t)!==b.sum)return null;b.state=JSON.parse(t);r.text=t}
 else if(b.state&&x){const i=x.indexOf(',"state":');if(i>0)r.text=x.slice(i+9,-1)}
 return r}
/* отправка состояния j поверх S.sync.base: отличиями, а если нельзя — целиком. Ответ как у PUT /api/state; status 0 — пока считали, вошли под другим аккаунтом */
async function dtPush(j,force){const base=+S.sync.base||0,tk=S.sync.token,D=(S.food&&S.food.days)||{},n=[(S.hist||[]).length,(S.meas||[]).length,Object.values(D).filter(d=>d&&(d.items||[]).length).length,(S.cx||[]).length],gone={status:0,body:null};
 if(!force&&base){const t=await dtBase(base);if(t!=null&&DT.miss<2&&Date.now()>DT.off){const d=dtDiff(t,j),body=JSON.stringify({base,sum:await dtSum(j),n,d});if(S.sync.token!==tk)return gone;
   if(body.length<j.length*.6){/* ответ дважды не дошёл: может, по дороге не пускают именно этот адрес */DT.miss++;let r=await api('/api/state/delta',{method:'PUT',raw:1,body});DT.miss=0;if(S.sync.token!==tk)return gone;
    if(r.status===200&&r.body&&r.body.dt&&r.body.updated>base||[401,413,429].includes(r.status))return r;
    if(r.status===409){r=await dtOpen(r);if(r&&r.body&&r.body.state)return r}
    /* сервер спотыкается именно на новом обмене: десять минут шлём целиком */if(r&&r.status>=500)DT.off=Date.now()+6e5;dtKeep(0)}}
  DT.miss=0}
 if(S.sync.token!==tk)return gone;
 return dtOpen(await api('/api/state?dt=1',{method:'PUT',raw:1,body:'{"state":'+j+',"base":'+base+',"force":'+!!force+'}'}))}
/* чтение облака: «ничего нового» (body.same), отличия или всё целиком */
async function dtPull(){const base=+S.sync.base||0,tk=S.sync.token,t=base?await dtBase(base):null;if(S.sync.token!==tk)return{status:0,body:null};
 let r=await dtOpen(await api('/api/state?dt=1'+(base?'&have='+base+(t!=null?'&parts=1':''):''),{raw:1}));
 if(!r&&(+S.sync.base||0)!==base)return dtPull();/* пока ждали, другая синхронизация ушла вперёд */
 if(!r){dtKeep(0);r=await dtOpen(await api('/api/state?dt=1',{raw:1}))}
 return r}
