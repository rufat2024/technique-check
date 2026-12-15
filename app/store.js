/* ===== Надёжное хранение =====
   Основное хранилище: IndexedDB (нет лимита 5 МБ, не блокирует экран). localStorage остаётся быстрой копией для старта.
   Плюс авто-копии по дням за последнюю неделю, из которых можно восстановиться. */
const DBS={db:null,ok:false,busy:false,next:null,snapT:0,KEEP:7,
 open(){return new Promise(res=>{try{const r=indexedDB.open('podhod',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');
   r.onsuccess=()=>{this.db=r.result;this.ok=true;res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false)}catch(e){res(false)}})},
 tx(mode,fn){return new Promise(res=>{if(!this.ok)return res(null);try{const t=this.db.transaction('kv',mode);const q=fn(t.objectStore('kv'));
   if(mode==='readonly'){q.onsuccess=()=>res(q.result==null?null:q.result);q.onerror=()=>res(null)}else{t.oncomplete=()=>res(true);t.onerror=()=>res(false);t.onabort=()=>res(false)}}catch(e){res(null)}})},
 get(k){return this.tx('readonly',s=>s.get(k))},
 put(k,v){return this.tx('readwrite',s=>s.put(v,k))},
 del(k){return this.tx('readwrite',s=>s.delete(k))},
 keys(){return this.tx('readonly',s=>s.getAllKeys()).then(k=>k||[])},
 /* запись состояния: без очереди из сотни записей, пишется всегда самое свежее */
 async save(json){if(!this.ok)return false;if(this.busy){this.next=json;return true}this.busy=true;let ok=await this.put('state',json);
  const now=Date.now();if(ok&&now-this.snapT>3e5){this.snapT=now;await this.snap(json)}
  this.busy=false;if(this.next){const n=this.next;this.next=null;return this.save(n)}return!!ok},
 day(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
 /* авто-копия дня: последнее состояние за день; пустое состояние копию не затирает */
 async snap(json){try{const s=JSON.parse(json);if(!((s.hist||[]).length||(s.meas||[]).length||(s.cx||[]).length))return;await this.put('snap:'+this.day(),json);
   const ks=(await this.keys()).filter(k=>String(k).startsWith('snap:')).sort();while(ks.length>this.KEEP)await this.del(ks.shift())}catch(e){}},
 async snaps(){const ks=(await this.keys()).filter(k=>String(k).startsWith('snap:')).sort().reverse();const out=[];
  for(const k of ks){try{const s=JSON.parse(await this.get(k));out.push({k,d:k.slice(5),hist:(s.hist||[]).length,meas:(s.meas||[]).length,cx:(s.cx||[]).length,kb:Math.round((await this.get(k)).length/1024)})}catch(e){}}return out},
 async wipe(){for(const k of await this.keys())await this.del(k)}};
DBS.ready=DBS.open().then(ok=>{try{if(ok&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}return ok});
