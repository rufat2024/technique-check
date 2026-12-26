/* ===== Надёжное хранение =====
   Основное хранилище: IndexedDB (нет лимита 5 МБ, не блокирует экран). localStorage остаётся быстрой копией для старта.
   Плюс авто-копии по дням (последние 7 дней, когда что-то записывалось), из которых можно восстановиться. */
const DBS={db:null,ok:false,busy:false,next:null,snapT:0,KEEP:7,
 open(){return new Promise(res=>{try{const r=indexedDB.open('podhod',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');
   r.onsuccess=()=>{this.db=r.result;this.ok=true;res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false)}catch(e){res(false)}})},
 tx(mode,fn){return new Promise(res=>{if(!this.ok)return res(null);try{const t=this.db.transaction('kv',mode);const q=fn(t.objectStore('kv'));
   if(mode==='readonly'){q.onsuccess=()=>res(q.result==null?null:q.result);q.onerror=()=>res(null)}else{t.oncomplete=()=>res(true);t.onerror=()=>res(false);t.onabort=()=>res(false)}}catch(e){res(null)}})},
 get(k){return this.tx('readonly',s=>s.get(k))},
 put(k,v){return this.tx('readwrite',s=>s.put(v,k))},
 del(k){return this.tx('readwrite',s=>s.delete(k))},
 keys(){return this.tx('readonly',s=>s.getAllKeys()).then(k=>k||[])},
 /* запись состояния: без очереди из сотни записей, пишется всегда самое свежее.
    Ответ приходит только после завершения транзакции; кто встал в очередь, получает результат той записи, что его накрыла */
 waiters:[],last:null,
 async save(json){if(!this.ok)return false;this.last=json;if(this.busy){this.next=json;return new Promise(r=>this.waiters.push(r))}this.busy=true;const ok=!!(await this.put('state',json));
  const now=Date.now();if(ok&&now-this.snapT>3e5){this.snapT=now;await this.snap(json)}
  this.busy=false;if(this.next){const n=this.next,w=this.waiters;this.next=null;this.waiters=[];this.save(n).then(r=>w.forEach(f=>f(r)))}return ok},
 /* при сворачивании: копия дня с самыми последними изменениями, без ожидания 5 минут */
 async flush(){if(this.ok&&this.last){this.snapT=Date.now();await this.snap(this.last)}},
 day(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
 /* авто-копия дня: последнее состояние за день; пустое состояние копию не затирает */
 has(s){const n=x=>Array.isArray(x)?x.length:x&&typeof x==='object'?Object.keys(x).length:0;const L=s.life||{};
  return!!(n(s.hist)||n(s.meas)||n(s.cx)||n(s.custom)||n(s.exg)||n(s.habG)||n(s.notes)||Object.values((s.food&&s.food.days)||{}).some(d=>d&&(n(d.items)||d.water>0))||n(s.food&&s.food.my)||n(L.mood)||n(L.intim)||n(L.cycle&&L.cycle.periods)||n(s.habits&&s.habits.days)||n(s.himp&&s.himp.days))},
 /* авто-копия дня: последнее состояние за день по любым записям пользователя (тренировки, еда, замеры, личное); пустое состояние копию не затирает */
 async snap(json){try{const s=JSON.parse(json);if(!this.has(s))return;const ok=await this.put('snap:'+this.day(),json);if(ok)try{localStorage.setItem('nf-snap-at',String(Date.now()))}catch(e){}
   const ks=(await this.keys()).filter(k=>String(k).startsWith('snap:')&&String(k).length===15).sort();while(ks.length>this.KEEP)await this.del(ks.shift())}catch(e){}},
 /* состояние перед загрузкой копии: ключ с временем («snap:2026-12-24 14:30»), хранятся две последние, копии дней не вытесняют */
 async before(json){try{if(!this.has(JSON.parse(json)))return true;const d=new Date(),p=n=>String(n).padStart(2,'0');let key='snap:'+this.day()+' '+p(d.getHours())+':'+p(d.getMinutes());/* вторая копия за ту же минуту не затирает первую */if((await this.keys()).includes(key))key+=':'+p(d.getSeconds());const ok=!!(await this.put(key,json));
   const ks=(await this.keys()).filter(k=>String(k).startsWith('snap:')&&String(k).length>15).sort();while(ks.length>2)await this.del(ks.shift());return ok}catch(e){return false}},
 async snaps(){const ks=(await this.keys()).filter(k=>String(k).startsWith('snap:')).sort().reverse();const out=[];
  for(const k of ks){try{const j=await this.get(k);const s=JSON.parse(j);out.push({k,d:k.slice(5,15),at:k.slice(16),hist:(s.hist||[]).length,meas:(s.meas||[]).length,cx:(s.cx||[]).length,food:Object.values((s.food&&s.food.days)||{}).filter(d=>d&&(d.items||[]).length).length,kb:Math.round(j.length/1024)})}catch(e){}}return out},/* одно чтение на копию (разбор 5.37) */
 async wipe(){for(const k of await this.keys())await this.del(k)}};
DBS.ready=DBS.open().then(ok=>{try{if(ok&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}return ok});
