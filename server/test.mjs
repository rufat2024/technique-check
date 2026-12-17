// Тесты сервера без Cloudflare: node server/test.mjs. База и Google подменяются.
import assert from 'node:assert';
import worker from './src/index.js';
const T={state:new Map(),users:new Map(),sessions:new Map()};
const DB={prepare(sql){return{a:[],bind(...a){this.a=a;return this},
 async first(){const a=this.a;if(/FROM state/.test(sql)){const r=T.state.get(a[0]);return r||null}
  if(/FROM users WHERE sub/.test(sql))return T.users.get(a[0])||null;if(/FROM users WHERE mcp/.test(sql))return[...T.users.values()].find(u=>u.mcp===a[0])||null;
  if(/FROM sessions/.test(sql))return T.sessions.get(a[0])||null;throw new Error('sql? '+sql)},
 async run(){const a=this.a;if(/INSERT INTO state/.test(sql))T.state.set(a[0],{json:a[1],updated:a[2]});else if(/DELETE FROM state/.test(sql))T.state.delete(a[0]);
  else if(/INSERT INTO users/.test(sql))T.users.set(a[0],{sub:a[0],email:a[1],name:a[2],mcp:a[3]});else if(/UPDATE users SET email/.test(sql))Object.assign(T.users.get(a[2]),{email:a[0],name:a[1]});
  else if(/UPDATE users SET mcp/.test(sql))T.users.get(a[1]).mcp=a[0];else if(/DELETE FROM users/.test(sql))T.users.delete(a[0]);
  else if(/INSERT INTO sessions/.test(sql))T.sessions.set(a[0],{sub:a[1]});else if(/DELETE FROM sessions WHERE hash/.test(sql))T.sessions.delete(a[0]);
  else if(/DELETE FROM sessions WHERE sub/.test(sql))for(const[k,v]of T.sessions)if(v.sub===a[0])T.sessions.delete(k);else throw new Error('sql? '+sql)}}}};
const CID='test-client.apps.googleusercontent.com';const env={DB,PODHOD_TOKEN:'owner-token-owner-token-owner-12',GOOGLE_CLIENT_ID:CID};
const G={good1:{aud:CID,iss:'https://accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'111',email:'a@example.com',email_verified:'true',name:'Аня'},
 good2:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'222',email:'b@example.com',email_verified:'true',name:'Боря'},
 foreign:{aud:'other.apps.googleusercontent.com',iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'333'},
 old:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000-10|0),sub:'444'}};
globalThis.fetch=async u=>{const id=decodeURIComponent(String(u).split('id_token=')[1]).slice(0,-120);return G[id]?{ok:true,json:async()=>G[id]}:{ok:false,json:async()=>({})}};
const tk=k=>k+'x'.repeat(120);
const call=async(path,{method='GET',token,body}={})=>{const r=await worker.fetch(new Request('https://x'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined}),env);return{status:r.status,body:await r.json().catch(()=>null)}};
const mcp=(tok,name,args)=>call('/mcp/'+tok,{method:'POST',body:{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args||{}}}});
const st=(name,extra)=>({v:2,profile:{name,age:30,height:170,goal:'keep',freq:3,equip:['none']},cx:[],week:{},hist:[],meas:[{date:'2026-12-01',weight:70}],custom:[],...extra});
let n=0;const t=async(name,f)=>{try{await f();n++;console.log('✓',name)}catch(e){console.log('✗',name,'\n   ',e.message);process.exitCode=1}};

await t('без токена и с чужим токеном доступа нет',async()=>{assert.equal((await call('/api/state')).status,401);assert.equal((await call('/api/state',{token:'nope'})).status,401);assert.equal((await mcp('a'.repeat(40),'get_overview')).status,401)});
await t('вход Google: чужое приложение, просроченный и поддельный токены отклоняются',async()=>{for(const k of ['foreign','old','fake'])assert.equal((await call('/api/auth/google',{method:'POST',body:{idToken:tk(k)}})).status,401,k);assert.equal(T.users.size,0)});
let A,B;
await t('вход Google создаёт аккаунт, повторный вход даёт тот же MCP-адрес и новую сессию',async()=>{A=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.ok(A.token.length>=40&&A.mcp.length===40&&A.hasState===false&&A.user.name==='Аня');
 const A2=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.equal(A2.mcp,A.mcp);assert.notEqual(A2.token,A.token);assert.equal(T.users.size,1);B=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good2')}})).body});
await t('данные пользователей раздельные, владелец по старому токену отдельно',async()=>{
 assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:st('Аня'),base:0}})).status,200);assert.equal((await call('/api/state',{method:'PUT',token:B.token,body:{state:st('Боря'),base:0}})).status,200);
 assert.equal((await call('/api/state',{method:'PUT',token:env.PODHOD_TOKEN,body:{state:st('Руфат'),base:0}})).status,200);
 assert.equal((await call('/api/state',{token:A.token})).body.state.profile.name,'Аня');assert.equal((await call('/api/state',{token:B.token})).body.state.profile.name,'Боря');assert.equal((await call('/api/state',{token:env.PODHOD_TOKEN})).body.state.profile.name,'Руфат');assert.equal(T.state.size,3)});
await t('MCP: у каждого свой адрес и только свои данные',async()=>{const a=await mcp(A.mcp,'get_measurements'),b=await mcp(B.mcp,'update_profile',{age:41});assert.ok(a.body.result.content[0].text.includes('70'));assert.ok(!b.body.result.isError,JSON.stringify(b.body));
 assert.equal((await call('/api/state',{token:B.token})).body.state.profile.age,41);assert.equal((await call('/api/state',{token:A.token})).body.state.profile.age,30);
 const o=await mcp(env.PODHOD_TOKEN,'get_overview');assert.ok(o.body.result.content[0].text.includes('Руфат'))});
await t('галочки: скрытое не отдаётся, запись запрещается',async()=>{const s=st('Аня',{share:{meas:false,edit:false}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const m=await mcp(A.mcp,'get_measurements');assert.ok(m.body.result.isError&&/отключил/.test(m.body.result.content[0].text));const w=await mcp(A.mcp,'update_profile',{age:50});assert.ok(w.body.result.isError);
 const ov=JSON.parse((await mcp(A.mcp,'get_overview')).body.result.content[0].text);assert.ok(ov.hidden_by_user.includes('meas'))});
await t('близость: запись и чтение только по галочке',async()=>{const s=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const off=await mcp(A.mcp,'log_intimacy',{entries:[{date:'2026-07-12',type:'sex'}]});assert.ok(off.body.result.isError);
 const s2=st('Аня',{share:{intimW:true}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s2,force:true}});
 const w=JSON.parse((await mcp(A.mcp,'log_intimacy',{entries:[{date:'2026-07-12',type:'sex',my_count:1,partner_count:2},{date:'2026-07-12',type:'sex',my_count:1,partner_count:2},{date:'12.07'}]})).body.result.content[0].text);assert.equal(w.added,1);assert.equal(w.skipped,2);
 const got=(await call('/api/state',{token:A.token})).body.state.life.intim;assert.equal(got.length,1);assert.equal(got[0].pn,2);
 const ov=(await mcp(A.mcp,'get_overview')).body.result.content[0].text;assert.ok(!/intim/.test(ov));
 const g=JSON.parse((await mcp(A.mcp,'get_intimacy',{days:3650})).body.result.content[0].text);assert.equal(g.count,1);assert.equal(g.entries[0].partner_count,2);
 const s3=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s3,force:true}});assert.ok((await mcp(A.mcp,'get_intimacy',{})).body.result.isError)});
await t('самочувствие, цикл и журнал отладки: только по галочкам',async()=>{const s=st('Аня',{share:{}});s.life={mood:[{id:'m1',d:new Date().toISOString().slice(0,10),t:'10:00',m:4,note:'ок'}],cycle:{periods:[{s:'2026-12-01',e:'2026-12-05'}],days:{}},intim:[]};s.dbgLog={ts:1,data:{a:1}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 assert.ok((await mcp(A.mcp,'get_mood',{})).body.result.isError);assert.ok((await mcp(A.mcp,'get_cycle',{})).body.result.isError);assert.ok(!(await mcp(A.mcp,'get_debug_log',{})).body.result.isError);
 s.share={mood:true,cycle:true,dbg:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 assert.equal(JSON.parse((await mcp(A.mcp,'get_mood',{})).body.result.content[0].text).entries[0].mood,4);assert.equal(JSON.parse((await mcp(A.mcp,'get_cycle',{})).body.result.content[0].text).periods[0].end,'2026-12-05');
 assert.ok(JSON.parse((await mcp(A.mcp,'log_mood',{mood:5})).body.result.content[0].text).ok);assert.ok((await mcp(A.mcp,'get_debug_log',{})).body.result.isError)});
await t('питание: запись и чтение по MCP, галочка скрывает',async()=>{const s=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const w=JSON.parse((await mcp(A.mcp,'log_food',{date:'2026-12-15',name:'Творог',kcal:180,protein_g:30,water_ml:300})).body.result.content[0].text);assert.equal(w.kcal,180);assert.equal(w.water_ml,300);
 const n=JSON.parse((await mcp(A.mcp,'get_nutrition',{days:3650})).body.result.content[0].text);const d=n.days.find(x=>x.date==='2026-12-15');assert.equal(d.protein_g,30);assert.equal(d.items[0].name,'Творог');
 const st2=(await call('/api/state',{token:A.token})).body.state;st2.share={food:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:st2,force:true}});
 const h=await mcp(A.mcp,'get_nutrition');assert.ok(h.body.result.isError&&/отключил/.test(h.body.result.content[0].text))});
await t('фото блюда через ИИ и миниатюры на сервере',async()=>{const s=st('Аня',{share:{edit:true}});s.food={days:{}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const e1=await mcp(A.mcp,'set_food_photo',{name:'Манты'});assert.ok(e1.body.result.isError);const e2=await mcp(A.mcp,'set_food_photo',{name:'Манты',image_url:'http://x/y.jpg'});assert.ok(e2.body.result.isError);
 const e3=await mcp(A.mcp,'set_food_photo',{name:'Манты',image_base64:'aGVsbG8gd29ybGQ='});assert.ok(e3.body.result.isError);
 const ok=JSON.parse((await mcp(A.mcp,'set_food_photo',{name:'Манты',image_base64:'data:image/jpeg;base64,/9j/4AAQSkZJRg==',date:'2026-12-17'})).body.result.content[0].text);assert.ok(ok.ok);
 const g=(await call('/api/state',{token:A.token})).body.state;assert.equal(g.food.aiph.length,1);assert.equal(g.food.aiph[0].st,'wait');assert.ok(g.food.aiph[0].data.startsWith('data:image/jpeg;base64,/9j/'));assert.equal(g.food.aiph[0].d,'2026-12-17');
 const p=await call('/api/thumbs',{method:'PUT',token:A.token,body:{set:{m1:'data:image/jpeg;base64,AAAA',bad:'javascript:1','x y':'data:image/jpeg;base64,AA'}}});assert.equal(p.body.saved,1);
 const r=await call('/api/thumbs?keys=m1,zz',{token:A.token});assert.deepEqual(r.body.th,{m1:'data:image/jpeg;base64,AAAA'});
 const o=await call('/api/thumbs?keys=m1',{token:B.token});assert.deepEqual(o.body.th,{});
 const g2=(await call('/api/state',{token:A.token})).body.state;assert.ok(!JSON.stringify(g2).includes('AAAA'))});
await t('еда по фото: ИИ получает снимок и записывает блюда по photo_id',async()=>{const s=st('Аня',{share:{edit:false}});s.food={days:{},snaps:[{id:'ph1',ts:1,d:'2026-12-16',st:'wait',data:'data:image/jpeg;base64,/9j/4AAQ'}]};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const g=(await mcp(A.mcp,'get_food_photos')).body.result.content;assert.ok(g.some(c=>c.type==='image'&&c.mimeType==='image/jpeg')&&g.some(c=>/ph1/.test(c.text||'')));
 await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Плов',kcal:400,protein_g:15,fat_g:14,carbs_g:50,grams:250});await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Салат',kcal:120,note:'Оценка примерная'});
 const f=(await call('/api/state',{token:A.token})).body.state.food;assert.equal(f.snaps[0].st,'done');assert.equal(f.snaps[0].data,undefined);assert.equal(f.snaps[0].kcal,520);assert.equal(f.snaps[0].n,2);assert.equal(f.days['2026-12-16'].items.length,2);assert.equal(f.days['2026-12-16'].items[0].g,250);
 const e=await mcp(A.mcp,'log_food',{photo_id:'nope',name:'x',kcal:1});assert.ok(e.body.result.isError);const w=await mcp(A.mcp,'log_food',{name:'x',kcal:1});assert.ok(w.body.result.isError);
 const n=JSON.parse((await mcp(A.mcp,'get_food_photos')).body.result.content[0].text);assert.ok(/нет/.test(n.note))});
await t('здоровье для ИИ: сон не длиннее окна, REM и пульс покоя без данных = null',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[{d:'2026-12-10',avg:125,min:101,max:160,rest:102,calc:102}],sleep:[{d:'2026-12-10',min:1068,deep:200,light:868,rem:0,awake:0,start:'2026-12-10T00:10:00.000Z',end:'2026-12-10T09:10:00.000Z',staged:true}]};
 await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});const h=JSON.parse((await mcp(A.mcp,'get_health')).body.result.content[0].text);
 assert.ok(h.sleep_by_night[0].minutes<=540,'сон '+h.sleep_by_night[0].minutes);assert.equal(h.sleep_by_night[0].rem,null);assert.equal(h.heart_rate_by_day[0].resting,null)});
await t('загрузка старой истории: import_health_history и get_health_history',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[],sleep:[],arc:{st:{'2026-12-16':9000}}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const r=JSON.parse((await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-01',steps:8123,sleep_min:431,hr_rest:61,hr_min:50,hr_max:140},{date:'2025-07-02',steps:4000},{date:'bad',steps:1}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]})).body.result.content[0].text);
 assert.equal(r.days_saved,2);assert.equal(r.workouts_saved,1);assert.equal(r.skipped,1);await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-02',steps:4500}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]});
 const stt=(await call('/api/state',{token:A.token})).body.state;assert.equal(stt.himp.days['2025-07-02'].st,4500);assert.equal(stt.himp.days['2025-07-01'].sl,431);assert.equal(stt.himp.wo.length,1);
 const g=JSON.parse((await mcp(A.mcp,'get_health_history',{from:'2025-01-01'})).body.result.content[0].text);assert.equal(g.days,3);assert.equal(g.by_day[0].steps,8123);assert.equal(g.by_day[2].steps,9000);assert.equal(g.imported_workouts[0].km,5.1);
 assert.ok((await mcp(A.mcp,'import_health_history',{days:[]})).body.result.isError);
 const w=JSON.parse((await mcp(A.mcp,'log_workout',{date:'2025-07-03',title:'Силовая',minutes:40,kcal:300,hr_avg:120,exercises:[{id:'bench',sets:[{reps:10,weight:20}]}]})).body.result.content[0].text);assert.equal(w.saved.exercises,1);assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-03',minutes:10,exercises:[{id:'nope'}]})).body.result.isError);
 await mcp(A.mcp,'log_habit',{date:'2025-07-03',habit:'alc'});assert.ok((await mcp(A.mcp,'log_habit',{habit:'zzz'})).body.result.isError);const s5=(await call('/api/state',{token:A.token})).body.state;assert.equal(s5.hist.filter(h=>h.date==='2025-07-03').length,1);assert.equal(s5.hist.find(h=>h.date==='2025-07-03').ex[0].sets[0].w,20);assert.equal(s5.habits.days['2025-07-03'].alc,1);
 const fi=JSON.parse((await mcp(A.mcp,'save_food_item',{name:'Манты домашние',kcal_100:210,protein_100:9,fat_100:10,carbs_100:20,portion_g:300,kind:'dish',favorite:true})).body.result.content[0].text);assert.ok(fi.created);await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220});
 const fr=JSON.parse((await mcp(A.mcp,'get_food_reference',{})).body.result.content[0].text);assert.equal(fr.my_items.length,1);assert.equal(fr.my_items[0].kcal_100,220);assert.equal(fr.favorites[0].portion_g,300);
 s5.share={edit:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s5,force:true}});assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-04',minutes:10})).body.result.isError)});
await t('смена MCP-адреса, выход, удаление аккаунта',async()=>{const r=(await call('/api/mcp/rotate',{method:'POST',token:A.token})).body;assert.equal((await mcp(A.mcp,'get_overview')).status,401);assert.equal((await mcp(r.mcp,'get_overview')).status,200);
 assert.equal((await call('/api/auth/logout',{method:'POST',token:B.token})).status,200);assert.equal((await call('/api/state',{token:B.token})).status,401);
 assert.equal((await call('/api/account',{method:'DELETE',token:A.token})).status,200);assert.equal((await call('/api/state',{token:A.token})).status,401);assert.ok(!T.state.has('u:111')&&!T.users.has('111'));assert.ok(T.state.has('u:222')&&T.state.has('main'))});
console.log(n+' из 10');
