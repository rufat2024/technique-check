/* ===== Синхронизация частями (6.29) =====
   Раньше каждая правка отправляла, а каждый приём скачивал всё состояние, до нескольких мегабайт ради одного стакана воды.
   Теперь телефон помнит текст состояния, который сервер подтвердил на версии base, и шлёт только отличия от него; сервер собирает
   новый текст из своей строки той же версии. Отличия считаются по тексту, а не по разделам: новый раздел не нужно никуда вписывать.
   Это только ускорение прежнего обмена: конфликт, слияние, копии и журнал те же, а при любом сомнении идёт состояние целиком.
   Функции dt* ниже такие же, как в app/delta.js: одинаковость проверяет server/test.mjs. */
import { sealText, openText } from './seal.js';

/* границы кусков: 0 — после записи («},» и «],»), 1 — перед полем («,"») */
export function dtCuts(t,i,e,lv){const L=[i];
 if(lv)for(let p=t.indexOf(',"',i+1);p>0&&p<e;p=t.indexOf(',"',p+2))L.push(p);
 else{let p=t.indexOf('},',i),q=t.indexOf('],',i);for(;;){const c=p<0?q:q<0?p:Math.min(p,q);if(c<0||c+2>=e)break;L.push(c+2);if(c===p)p=t.indexOf('},',c+2);else q=t.indexOf('],',c+2)}}
 L.push(e);return L}
/* отличия b от a: [откуда, сколько, 'новый текст', откуда, сколько, …] — числа копируют кусок a, строка вставляется как есть */
export function dtDiff(a,b){const o=[],K=o=>typeof o==='number';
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
export function dtApply(a,o,max){if(!Array.isArray(o))return null;const L=[];let n=0;for(let k=0;k<o.length;k++){const x=o[k];if(typeof x==='string'){L.push(x);n+=x.length}
  else{const s=o[++k];if(!Number.isInteger(x)||!Number.isInteger(s)||x<0||s<1||x+s>a.length)return null;L.push(a.substr(x,s));n+=s}if(n>max)return null}return L.join('')}
/* сумма всего текста: телефон и сервер сверяют её после каждой сборки, поэтому разойтись молча они не могут */
export async function dtSum(t){const d=new Uint8Array(await crypto.subtle.digest('SHA-256',typeof t==='string'?new TextEncoder().encode(t):t));let s='';for(let i=0;i<16;i++)s+=(d[i]<16?'0':'')+d[i].toString(16);return s}

/* ---------- журнал отличий: по нему другой телефон (или этот после правки ИИ) получает только изменения ----------
   Строка: версия base → версия updated, отличия и сумма итога. Цепочка обрывается, если кто-то записал состояние целиком: тогда и телефон
   получит его целиком. Журнал короткий, картинки в него не попадают: снятая галочка «Фото прогресса» обещает их убрать */
const LOG_KEEP = 60, LOG_DAYS = 7, ROW = 30000, SEND = 200000;
export async function dtLog(env, sid, updated, base, sum, ops) {
  try {
    const text = JSON.stringify(ops); if (!base || text.length > ROW || text.includes('data:image') || /[A-Za-z0-9+\/]{500,}/.test(text)) return; /* второе: картинка, у которой начало совпало с прежней */
    await env.DB.batch([
      env.DB.prepare('INSERT INTO state_log (sid, updated, base, sum, ops) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sid, updated) DO NOTHING').bind(sid, updated, base, sum, sealText(env, sid, text)),
      env.DB.prepare('DELETE FROM state_log WHERE sid = ? AND (updated < ? OR updated NOT IN (SELECT updated FROM state_log WHERE sid = ? ORDER BY updated DESC LIMIT ?))').bind(sid, updated - LOG_DAYS * 864e5, sid, LOG_KEEP),
    ]);
  } catch (e) { /* без журнала телефон получит состояние целиком */ }
}
/* отличия от версии have до версии cur; null — цепочки нет или она длиннее, чем стоит слать */
export async function dtChain(env, sid, have, cur) {
  try {
    const L = (await env.DB.prepare('SELECT updated, base, sum, ops FROM state_log WHERE sid = ? AND updated > ? AND updated <= ? ORDER BY updated').bind(sid, have, cur).all()).results;
    let at = have, n = 0; for (const x of L) { x.ops = openText(env, sid, x.ops); if (x.base !== at) return null; at = x.updated; n += x.ops.length; }
    return L.length && at === cur && n <= SEND ? { from: have, sum: L.at(-1).sum, d: L.map(x => JSON.parse(x.ops)) } : null;
  } catch (e) { return null; }
}
export const dtNightly = (env, now) => env.DB.prepare('DELETE FROM state_log WHERE updated < ?').bind(now - LOG_DAYS * 864e5).run();
