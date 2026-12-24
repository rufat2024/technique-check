// Тесты сервера без Cloudflare: node server/test.mjs. База настоящая (SQLite в памяти, test-db.mjs), Google подменяется.
import assert from 'node:assert';
import worker from './src/index.js';
import {testDb} from './test-db.mjs';import {resetRate,LIMITS} from './src/rate.js';import {unpack} from './src/pack.js';import {ARGS,setting} from './src/check.js';
const T=testDb(),DB=T.DB;
const CID='test-client.apps.googleusercontent.com';const env={DB,PODHOD_TOKEN:'owner-token-owner-token-owner-12',GOOGLE_CLIENT_ID:CID};
const G={good1:{aud:CID,iss:'https://accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'111',email:'a@example.com',email_verified:'true',name:'Аня'},
 good2:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'222',email:'b@example.com',email_verified:'true',name:'Боря'},
 foreign:{aud:'other.apps.googleusercontent.com',iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'333'},
 old:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000-10|0),sub:'444'}};
globalThis.fetch=async u=>{T.google=(T.google||0)+1;const id=decodeURIComponent(String(u).split('id_token=')[1]).split('.')[2].slice(0,-120);return G[id]?{ok:true,json:async()=>G[id]}:{ok:false,json:async()=>({})}};
/* вид настоящего токена: заголовок.содержимое.подпись; подпись здесь — имя записи в G */
const tk=(k,p=G[k]||G.good1)=>'e30.'+Buffer.from(JSON.stringify(p)).toString('base64url')+'.'+k+'x'.repeat(120);
const call=async(path,{method='GET',token,body}={})=>{const r=await worker.fetch(new Request('https://x'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined}),env);return{status:r.status,body:await r.json().catch(()=>null)}};
const mcp=(tok,name,args)=>call('/mcp/'+tok,{method:'POST',body:{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args||{}}}});
const st=(name,extra)=>({v:2,profile:{name,age:30,height:170,goal:'keep',freq:3,equip:['none']},cx:[],week:{},hist:[],meas:[{date:'2026-12-01',weight:70}],custom:[],...extra});
const clone=o=>JSON.parse(JSON.stringify(o));let n=0,tot=0;const t=async(name,f)=>{tot++;resetRate();try{await f();n++;console.log('✓',name)}catch(e){console.log('✗',name,'\n   ',e.message);process.exitCode=1}};

await t('без токена и с чужим токеном доступа нет',async()=>{assert.equal((await call('/api/state')).status,401);assert.equal((await call('/api/state',{token:'nope'})).status,401);assert.equal((await mcp('a'.repeat(40),'get_overview')).status,401)});
await t('вход Google: чужое приложение, просроченный и поддельный токены отклоняются',async()=>{for(const k of ['foreign','old','fake'])assert.equal((await call('/api/auth/google',{method:'POST',body:{idToken:tk(k)}})).status,401,k);assert.equal(T.n('users'),0)});
let A,B;
await t('вход Google создаёт аккаунт, повторный вход даёт тот же MCP-адрес и новую сессию',async()=>{A=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.ok(A.token.length>=40&&A.mcp.length===40&&A.hasState===false&&A.user.name==='Аня');
 const A2=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.equal(A2.mcp,A.mcp);assert.notEqual(A2.token,A.token);assert.equal(T.n('users'),1);B=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good2')}})).body});
await t('данные пользователей раздельные, владелец по старому токену отдельно',async()=>{
 assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:st('Аня'),base:0}})).status,200);assert.equal((await call('/api/state',{method:'PUT',token:B.token,body:{state:st('Боря'),base:0}})).status,200);
 assert.equal((await call('/api/state',{method:'PUT',token:env.PODHOD_TOKEN,body:{state:st('Руфат'),base:0}})).status,200);
 assert.equal((await call('/api/state',{token:A.token})).body.state.profile.name,'Аня');assert.equal((await call('/api/state',{token:B.token})).body.state.profile.name,'Боря');assert.equal((await call('/api/state',{token:env.PODHOD_TOKEN})).body.state.profile.name,'Руфат');assert.equal(T.n('state'),3)});
await t('MCP 6.05: место тренировок и тренажёры в профиле, тренажёр в упражнении',async()=>{const J=r=>JSON.parse(r.body.result.content[0].text);
 let r=await mcp(B.mcp,'update_profile',{equip:['db','none']});r=await mcp(B.mcp,'update_profile',{place:'gym'});assert.ok(!r.body.result.isError,JSON.stringify(r.body));let p=J(r);
 assert.equal(p.profile.place,'gym');assert.ok(p.profile.equip.includes('mach')&&p.profile.equip.includes('cable')&&p.machines==='все');
 r=await mcp(B.mcp,'update_profile',{machines:['legpress','nope']});assert.ok(r.body.result.isError&&/nope/.test(r.body.result.content[0].text));
 r=await mcp(B.mcp,'update_profile',{machines:['legpress','pec']});assert.deepEqual(J(r).machines,['legpress','pec']);
 const L=J(await mcp(B.mcp,'list_exercises',{equipment:'mach'}));const ex=(L.exercises||L).find(e=>e.id==='x_m_legpress');assert.equal(ex.machine,'Жим ногами');
 r=await mcp(B.mcp,'update_profile',{place:'home'});p=J(r);assert.deepEqual(p.profile.equip,['db','none']);assert.equal(p.machines,'все');
 r=await mcp(B.mcp,'update_profile',{place:'gym'});assert.deepEqual(J(r).machines,['legpress','pec']);await mcp(B.mcp,'update_profile',{place:'home'})});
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
await t('цикл: запись истории по MCP, настройки по блокам',async()=>{const s=st('Аня',{share:{cycle:true}});s.settings={rest:90,mode:'auto',voice:true,debug:true};s.life={cycle:{periods:[{s:'2026-11-28',e:'2026-12-01'}],days:{}}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 let r=JSON.parse((await mcp(A.mcp,'log_cycle_periods',{periods:[{start:'2026-01-10',end:'2026-01-14'},{start:'2026-02-09'},{start:'2026-11-30',end:'2026-12-03'},{start:'2099-01-01'},{start:'2026-03-01',end:'2026-03-30'}]})).body.result.content[0].text);
 assert.equal(r.added,2);assert.equal(r.skipped,3);assert.equal(r.total_periods,3);
 r=JSON.parse((await mcp(A.mcp,'log_cycle_periods',{remove:['2026-02-09']})).body.result.content[0].text);assert.equal(r.removed,1);
 let g=(await call('/api/state',{token:A.token})).body.state.life.cycle;assert.equal(g.periods[0].s,'2026-01-10');assert.deepEqual(g.gone,['2026-02-09']);
 assert.ok((await mcp(A.mcp,'get_app_settings',{})).body.result.isError);assert.ok(!JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:60}})).body.result.content[0].text).ok);
 const s2=(await call('/api/state',{token:A.token})).body.state;s2.share={cycle:true,set_wo:true,w_set_wo:true,set_look:true,w_cycle:false,w_profile:false,w_food:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s2,force:true}});
 g=JSON.parse((await mcp(A.mcp,'get_app_settings',{})).body.result.content[0].text);assert.equal(g.settings.rest,90);assert.equal(g.settings.mode,'auto');assert.ok(!('debug' in g.settings)&&!g.profile);assert.ok((await mcp(A.mcp,'log_cycle_periods',{periods:[{start:'2026-04-01'}]})).body.result.isError);
 r=JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:60,mode:'dark',debug:false},profile:{goal:'keep'},food_goals:{kcal:2000}})).body.result.content[0].text);assert.deepEqual(r.changed,['rest']);assert.equal(r.rejected.length,4);
 r=JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:'быстро'}})).body.result.content[0].text);assert.ok(!r.ok);
 const s3=(await call('/api/state',{token:A.token})).body.state;assert.equal(s3.settings.rest,60);assert.equal(s3.settings.mode,'auto');assert.equal(s3.settings.debug,true);assert.ok(!s3.share.w_set_look);
 s3.share={food:true,w_food:false,plan:true,w_plan:true,w_meas:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s3,force:true}});assert.ok((await mcp(A.mcp,'log_food',{name:'Яблоко',kcal:50})).body.result.isError);assert.ok((await mcp(A.mcp,'add_measurement',{weight:80})).body.result.isError);assert.ok(!(await mcp(A.mcp,'set_schedule',{day:1,complex_id:null})).body.result.isError)});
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
await t('6.28: запись по фото без времени получает время снимка, лишними уходят миниатюры без ссылок, а не фото справочника',async()=>{
 const ts=Date.parse('2026-12-16T03:05:00Z'),d='2026-12-16',s=st('Боря',{tz:'Asia/Tashkent',share:{edit:false,w_food:true}});s.food={days:{[d]:{items:[{id:'i1',n:'Суп',kcal:1,ph:'mday'}],water:0}},ref:[{id:'r1',n:'Плов',ph:'rold'}],snaps:[{id:'sn1',ts,d,st:'wait',data:'data:image/jpeg;base64,/9j/4AAQ'},{id:'sn2',ts,d:'2026-12-14',st:'wait',data:'data:image/jpeg;base64,/9j/4AAQ'}]};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,force:true}});assert.ok((await mcp(B.mcp,'get_food_photos')).body.result.content.some(c=>/sn1.*снято в 08:05/.test(c.text||'')));
 await mcp(B.mcp,'log_food',{photo_id:'sn1',name:'Каша',kcal:300});await mcp(B.mcp,'log_food',{photo_id:'sn1',name:'Чай',kcal:5,time:'09:10'});await mcp(B.mcp,'log_food',{photo_id:'sn2',name:'Борщ',kcal:300});
 const D=(await call('/api/state',{token:B.token})).body.state.food.days,tm=(k,n)=>D[k].items.find(i=>i.n===n).t;assert.deepEqual([tm(d,'Каша'),tm(d,'Чай'),tm('2026-12-14','Борщ')],['08:05','09:10','']);
 const X='data:image/jpeg;base64,AAAA',old={rold:{d:X,ts:1},mday:{d:X,ts:2}};for(let i=0;i<247;i++)old['junk'+i]={d:X,ts:1000+i};const thSet=o=>T.run("INSERT OR REPLACE INTO state (id, json, updated) VALUES ('u:222:th', ?, 5)",JSON.stringify(o));thSet(old);
 await call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{n1:X,n2:X,n3:X}}});const g=Object.keys((await call('/api/thumbs?keys=rold,mday,junk0,junk1,junk2,n1,n2,n3',{token:B.token})).body.th).sort();assert.deepEqual(g,['junk2','mday','n1','n2','n3','rold']);
 /* то же, когда снимков мало, но строка не помещается в базу */const Y=X+'A'.repeat(180000);thSet({rold:{d:Y,ts:1},mday:{d:Y,ts:2},...Object.fromEntries([...Array(8)].map((x,i)=>['junk'+i,{d:Y,ts:1000+i}]))});
 await call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{n1:X}}});assert.ok(['rold','mday','n1'].every(k=>k in JSON.parse(T.one("SELECT json FROM state WHERE id = 'u:222:th'").json)),'фото справочника вытеснено');T.run("DELETE FROM state WHERE id = 'u:222:th'")});
await t('еда по фото: ИИ получает снимок и записывает блюда по photo_id',async()=>{const s=st('Аня',{share:{edit:false,w_food:true}});s.food={days:{},snaps:[{id:'ph1',ts:1,d:'2026-12-16',st:'wait',data:'data:image/jpeg;base64,/9j/4AAQ'}]};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const g=(await mcp(A.mcp,'get_food_photos')).body.result.content;assert.ok(g.some(c=>c.type==='image'&&c.mimeType==='image/jpeg')&&g.some(c=>/ph1/.test(c.text||'')));
 await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Плов',kcal:400,protein_g:15,fat_g:14,carbs_g:50,grams:250});await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Салат',kcal:120,note:'Оценка примерная'});
 const f=(await call('/api/state',{token:A.token})).body.state.food;assert.equal(f.snaps[0].st,'done');assert.equal(f.snaps[0].data,undefined);assert.equal(f.snaps[0].kcal,520);assert.equal(f.snaps[0].n,2);assert.equal(f.days['2026-12-16'].items.length,2);assert.equal(f.days['2026-12-16'].items[0].g,250);
 const e=await mcp(A.mcp,'log_food',{photo_id:'nope',name:'x',kcal:1});assert.ok(e.body.result.isError);{const q=(await call('/api/state',{token:A.token})).body.state;q.share.w_food=false;await call('/api/state',{method:'PUT',token:A.token,body:{state:q,force:true}})}
 for(const x of [{name:'x',kcal:1},{photo_id:'ph1',name:'x',kcal:1}])assert.ok((await mcp(A.mcp,'log_food',x)).body.result.isError,'запись без разрешения: '+JSON.stringify(x));
 const n=JSON.parse((await mcp(A.mcp,'get_food_photos')).body.result.content[0].text);assert.ok(/нет/.test(n.note))});
await t('здоровье для ИИ: сон не длиннее окна, REM и пульс покоя без данных = null',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[{d:'2026-12-10',avg:125,min:101,max:160,rest:102,calc:102}],sleep:[{d:'2026-12-10',min:1068,deep:200,light:868,rem:0,awake:0,start:'2026-12-10T00:10:00.000Z',end:'2026-12-10T09:10:00.000Z',staged:true}]};
 await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});const h=JSON.parse((await mcp(A.mcp,'get_health')).body.result.content[0].text);
 assert.ok(h.sleep_by_night[0].minutes<=540,'сон '+h.sleep_by_night[0].minutes);assert.equal(h.sleep_by_night[0].rem,null);assert.equal(h.heart_rate_by_day[0].resting,null)});
await t('6.28: дневной сон (nap) входит в минуты сна для ИИ, а не срезается по времени подъёма',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[],sleep:[{d:'2026-12-10',min:570,nap:90,deep:100,light:470,rem:0,awake:0,start:'2026-12-09T22:00:00.000Z',end:'2026-12-10T06:00:00.000Z',staged:true}]};
 await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});const h=JSON.parse((await mcp(A.mcp,'get_health')).body.result.content[0].text);assert.equal(h.sleep_by_night[0].minutes,570)});
await t('загрузка старой истории: import_health_history и get_health_history',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[],sleep:[],arc:{st:{'2026-12-16':9000}}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const r=JSON.parse((await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-01',steps:8123,sleep_min:431,hr_rest:61,hr_min:50,hr_max:140},{date:'2025-07-02',steps:4000},{date:'bad',steps:1}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]})).body.result.content[0].text);
 assert.equal(r.days_saved,2);assert.equal(r.workouts_saved,1);assert.equal(r.skipped,1);await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-02',steps:4500}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]});
 const stt=(await call('/api/state',{token:A.token})).body.state;assert.equal(stt.himp.days['2025-07-02'].st,4500);assert.equal(stt.himp.days['2025-07-01'].sl,431);assert.equal(stt.himp.wo.length,1);
 const g=JSON.parse((await mcp(A.mcp,'get_health_history',{from:'2025-01-01'})).body.result.content[0].text);assert.equal(g.days,3);assert.equal(g.by_day[0].steps,8123);assert.equal(g.by_day[2].steps,9000);assert.equal(g.imported_workouts[0].km,5.1);
 assert.ok((await mcp(A.mcp,'import_health_history',{days:[]})).body.result.isError);
 const w=JSON.parse((await mcp(A.mcp,'log_workout',{date:'2025-07-03',title:'Силовая',minutes:40,kcal:300,hr_avg:120,exercises:[{id:'bench',sets:[{reps:10,weight:20}]}]})).body.result.content[0].text);assert.equal(w.saved.exercises,1);assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-03',minutes:10,exercises:[{id:'nope'}]})).body.result.isError);
 await mcp(A.mcp,'log_habit',{date:'2025-07-03',habit:'alc'});assert.ok((await mcp(A.mcp,'log_habit',{habit:'zzz'})).body.result.isError);const s5=(await call('/api/state',{token:A.token})).body.state;assert.equal(s5.hist.filter(h=>h.date==='2025-07-03').length,1);assert.equal(s5.hist.find(h=>h.date==='2025-07-03').ex[0].sets[0].w,20);assert.equal(s5.habits.days['2025-07-03'].alc,1);
 const fi=JSON.parse((await mcp(A.mcp,'save_food_item',{name:'Манты домашние',kcal_100:210,protein_100:9,fat_100:10,carbs_100:20,portion_g:300,kind:'dish',favorite:true})).body.result.content[0].text);assert.ok(fi.created);await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220});
 /* 5.82: клетчатка, сахар, соль в справочнике; не присланное не стирается */
 await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220,fiber_100:1.2,sugar_100:1.5,salt_100:0.9});await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220,salt_100:1});
 const fr=JSON.parse((await mcp(A.mcp,'get_food_reference',{})).body.result.content[0].text);assert.equal(fr.my_items.length,1);assert.equal(fr.my_items[0].kcal_100,220);assert.equal(fr.favorites[0].portion_g,300);assert.equal(fr.my_items[0].fiber_100,1.2);assert.equal(fr.my_items[0].salt_100,1);
 const sh=JSON.parse((await mcp(A.mcp,'update_shopping_list',{add:[{name:'Молоко',amount:'2 л'},{name:'Яйца'}],done:['молоко']})).body.result.content[0].text);assert.equal(sh.added,2);assert.equal(sh.marked_bought,1);
 await mcp(A.mcp,'update_shopping_list',{remove:['яйца']});const fr2=JSON.parse((await mcp(A.mcp,'get_food_reference',{})).body.result.content[0].text);assert.equal(fr2.shopping_list.length,1);assert.equal(fr2.shopping_list[0].amount,'2 л');assert.ok(fr2.shopping_list[0].bought);
 s5.share={edit:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s5,force:true}});assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-04',minutes:10})).body.result.isError)});
await t('одновременная запись: один из двух получает 409, после слияния обе правки на месте',async()=>{
 const s0=st('Аня',{notes:{}});assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:s0,force:true}})).status,200);
 for(let k=0;k<10;k++){const g=(await call('/api/state',{token:A.token})).body;const p1=clone(g.state),p2=clone(g.state);p1.notes={...p1.notes,['a'+k]:'A'};p2.notes={...p2.notes,['b'+k]:'B'};
  T.delay=10;const [r1,r2]=await Promise.all([call('/api/state',{method:'PUT',token:A.token,body:{state:p1,base:g.updated}}),call('/api/state',{method:'PUT',token:A.token,body:{state:p2,base:g.updated}})]);T.delay=0;
  const st2=[r1.status,r2.status].sort().join(',');assert.equal(st2,'200,409','пара '+k+': '+st2);
  const lost=r1.status===409?{r:r1,p:p1}:{r:r2,p:p2};assert.ok(lost.r.body.state&&lost.r.body.updated,'409 без свежей копии');
  const m=lost.r.body.state;m.notes={...m.notes,...lost.p.notes};assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:m,base:lost.r.body.updated}})).status,200)}
 const fin=(await call('/api/state',{token:A.token})).body.state.notes;for(let k=0;k<10;k++)assert.ok(fin['a'+k]&&fin['b'+k],'потерялась правка '+k)});
await t('запись ИИ и телефона одновременно: телефон со старой версией получает 409, запись ИИ не теряется',async()=>{
 const s0=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s0,force:true}});const g=(await call('/api/state',{token:A.token})).body;
 T.delay=10;const [w,p]=await Promise.all([mcp(A.mcp,'add_measurement',{date:'2026-12-20',weight:69}),call('/api/state',{method:'PUT',token:A.token,body:{state:{...g.state,notes:{x:'1'}},base:g.updated}})]);T.delay=0;
 assert.ok(!w.body.result.isError,JSON.stringify(w.body));const fin=(await call('/api/state',{token:A.token})).body.state;
 if(p.status===200){assert.ok(fin.meas.some(m=>m.date==='2026-12-20'&&m.weight===69),'ИИ перезаписал телефон, но замера нет')}else{assert.equal(p.status,409);assert.ok(fin.meas.some(m=>m.date==='2026-12-20'&&m.weight===69))}
 const m=fin.meas.find(x=>x.date==='2026-12-20');assert.ok(m.mt>0,'у замера от ИИ нет отметки правки')});
await t('встроенный платный ИИ выключен и ничего не пишет в ai_log',async()=>{const e2={...env,ANTHROPIC_API_KEY:'sk-test'};const r=await worker.fetch(new Request('https://x/api/ai',{method:'POST',headers:{Authorization:'Bearer '+A.token,'Content-Type':'application/json'},body:JSON.stringify({mode:'ask',question:'личное'})}),e2);
 assert.equal(r.status,501);assert.equal((await r.json()).error,'disabled')});
await t('пустой аккаунт: две первые записи с base=0 — вторая получает 409 и копию первой',async()=>{const sid='u:222';T.run('DELETE FROM state WHERE id = ?',sid);
 T.delay=10;const [r1,r2]=await Promise.all([call('/api/state',{method:'PUT',token:B.token,body:{state:st('Б1'),base:0}}),call('/api/state',{method:'PUT',token:B.token,body:{state:st('Б2'),base:0}})]);T.delay=0;
 assert.equal([r1.status,r2.status].sort().join(','),'200,409');const lost=r1.status===409?r1:r2;assert.ok(lost.body.state&&lost.body.updated>0)});
await t('миниатюры: две одновременные записи с разных телефонов сохраняются обе, ответ перечисляет принятые',async()=>{
 T.delay=10;const [a,b]=await Promise.all([call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{x1:'data:image/jpeg;base64,AAAA'}}}),call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{y1:'data:image/jpeg;base64,BBBB',bad:'javascript:1'}}})]);T.delay=0;
 assert.equal(a.status,200);assert.equal(b.status,200);assert.deepEqual(b.body.keys,['y1']);
 const g=await call('/api/thumbs?keys=x1,y1',{token:B.token});assert.deepEqual(Object.keys(g.body.th).sort(),['x1','y1'])});
await t('копии в облаке: версии пишутся, с телефона не чаще одной на 10 минут, старую можно получить',async()=>{const s0=st('Б',{notes:{a:'1'}});
 const g0=(await call('/api/state',{token:B.token})).body;await call('/api/state',{method:'PUT',token:B.token,body:{state:s0,base:g0.updated}});
 const g1=(await call('/api/state',{token:B.token})).body;await call('/api/state',{method:'PUT',token:B.token,body:{state:{...s0,notes:{a:'2'}},base:g1.updated}});
 const v=(await call('/api/versions',{token:B.token})).body.versions;assert.ok(v.length>=1);const apps=v.filter(x=>x.src==='app');
 const b10=new Set(apps.map(x=>Math.floor(x.updated/6e5)));assert.equal(b10.size,apps.length,'две версии телефона в одном 10-минутном окне');
 const one=(await call('/api/versions/'+v[0].updated,{token:B.token})).body;assert.equal(one.state.notes.a,'2');
 assert.equal((await call('/api/versions/'+v[0].updated,{token:A.token})).status,404,'чужая версия видна')});
await t('правки ИИ: журнал «было → стало» и отмена, которая не трогает поменявшееся потом',async()=>{
 const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.share={edit:true,w_hist:true,w_meas:true,w_profile:true,w_food:true,food:true};s.profile.age=30;s.hist=[];s.meas=[{date:'2026-12-01',weight:70}];s.food={days:{}};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,base:g.updated}});
 const t0=Date.now();await mcp(B.mcp,'log_workout',{date:'2026-12-10',title:'Силовая',minutes:40});await mcp(B.mcp,'update_profile',{age:41});await mcp(B.mcp,'add_measurement',{date:'2026-12-01',weight:69});await mcp(B.mcp,'log_food',{date:'2026-12-10',name:'Плов',kcal:400,water_ml:300});
 const E=(await call('/api/ai-edits',{token:B.token})).body.edits.filter(e=>e.ts>=t0);assert.equal(E.length,4);const byT=Object.fromEntries(E.map(e=>[e.tool,e]));
 assert.ok(byT.update_profile.lines.some(l=>/возраст 30 → 41/.test(l)),JSON.stringify(byT.update_profile.lines));assert.ok(byT.log_workout.lines.some(l=>/^\+ тренировка 2026-12-10/.test(l)));
 /* телефон после ИИ поменял возраст сам: отмена профиля его не трогает */
 const g2=(await call('/api/state',{token:B.token})).body;g2.state.profile.age=50;await call('/api/state',{method:'PUT',token:B.token,body:{state:g2.state,base:g2.updated}});
 let u=(await call('/api/ai-edits/'+byT.update_profile.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.skipped,1);
 u=(await call('/api/ai-edits/'+byT.log_workout.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.done,1);
 u=(await call('/api/ai-edits/'+byT.add_measurement.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.done,1);
 u=(await call('/api/ai-edits/'+byT.log_food.id+'/undo',{method:'POST',token:B.token})).body;assert.ok(u.done>=2);
 const f=(await call('/api/state',{token:B.token})).body.state;assert.equal(f.profile.age,50);assert.equal(f.hist.length,0);assert.equal(f.meas[0].weight,70);assert.ok(f.meas[0].mt>0);
 assert.equal(f.food.days['2026-12-10'].items.length,0);assert.equal(f.food.days['2026-12-10'].water,0);assert.ok(Object.keys(f.tomb).some(k=>k.startsWith('h:'))&&Object.keys(f.tomb).some(k=>k.startsWith('f:')));
 assert.ok((f.food.days['2026-12-10'].wlx||[]).length===1,'убранная вода не отмечена');
 const E2=(await call('/api/ai-edits',{token:B.token})).body.edits;assert.ok(E2.find(e=>e.id===byT.log_workout.id).undone);
 assert.ok((await call('/api/versions',{token:B.token})).body.versions.some(v=>v.src==='ai:log_workout'))});
await t('разбор 5.37: дата «сегодня» для ИИ по часовому поясу пользователя (S.tz)',async()=>{const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.tz='Pacific/Kiritimati';s.food={days:{}};s.share={...(s.share||{}),edit:true,food:true,w_food:true,meas:true,w_meas:true};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,base:g.updated}});
 const want=new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Kiritimati',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 await mcp(B.mcp,'log_food',{name:'Чай',kcal:5});await mcp(B.mcp,'add_measurement',{weight:80});
 const f=(await call('/api/state',{token:B.token})).body.state;assert.ok(f.food.days[want]&&f.food.days[want].items.length===1,'еда не на сегодня пользователя: '+Object.keys(f.food.days));assert.ok(f.meas.some(m=>m.date===want&&m.weight===80),'замер не на сегодня пользователя')});
await t('разбор 5.37: слишком большое состояние даёт 413 с понятной ошибкой, а не 500',async()=>{const g=(await call('/api/state',{token:B.token})).body;const r=await call('/api/state',{method:'PUT',token:B.token,body:{state:{...g.state,notes:{big:'x'.repeat(4100000)}},base:g.updated}});
 assert.equal(r.status,413);assert.equal(r.body.error,'too_big');assert.ok(r.body.size>4000000)});
await t('разбор 5.37: пакет MCP идёт по очереди, комплекс без названия не создаётся',async()=>{const g=(await call('/api/state',{token:B.token})).body;g.state.share={...(g.state.share||{}),plan:true,w_plan:true};await call('/api/state',{method:'PUT',token:B.token,body:{state:g.state,base:g.updated}});
 const r=await call('/mcp/'+B.mcp,{method:'POST',body:[{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'save_complex',arguments:{name:'А',items:[{ex:'squat'}]}}},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'save_complex',arguments:{name:'Б',items:[{ex:'squat'}]}}},{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'save_complex',arguments:{items:[{ex:'squat'}]}}}]});
 assert.deepEqual(r.body.map(x=>x.id),[1,2,3]);assert.ok(!r.body[0].result.isError&&!r.body[1].result.isError);assert.ok(r.body[2].result.isError);
 const cx=(await call('/api/state',{token:B.token})).body.state.cx.map(c=>c.name);assert.ok(cx.includes('А')&&cx.includes('Б')&&!cx.some(n=>!n))});
await t('разбор 5.37: сессия старше 90 дней не пускает, свежая продлевается',async()=>{const was=T.rows('SELECT hash FROM sessions').map(x=>x.hash);const fresh=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good2')}})).body;
 assert.equal((await call('/api/state',{token:fresh.token})).status,200);T.rows('SELECT hash FROM sessions').filter(x=>!was.includes(x.hash)).forEach(x=>T.run('UPDATE sessions SET created = ? WHERE hash = ?',Date.now()-91*864e5,x.hash));
 assert.equal((await call('/api/state',{token:fresh.token})).status,401);assert.equal((await call('/api/state',{token:B.token})).status,200,'обычная сессия перестала работать')});
await t('свежая версия: записывает только владелец, читают все, чужой адрес и старый номер не проходят',async()=>{
 const R={code:230,ver:'5.93',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk',sha256:'a'.repeat(64),size:58000000,notes:['NookFit 5.93: обновление из приложения','']};
 assert.equal((await call('/api/app/latest')).body.rel,null);
 assert.equal((await call('/api/app/release',{method:'POST',body:R})).status,401);assert.equal((await call('/api/app/release',{method:'POST',token:B.token,body:R})).status,403);
 for(const bad of [{url:'https://evil.example/podhod.apk'},{url:R.url+'?x=1'},{url:'https://github.com/other/technique-check/releases/download/podhod-230/podhod.apk'},{sha256:'zz'},{code:0},{ver:'x'},{size:5}])assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,...bad}})).status,400,JSON.stringify(bad));
 assert.equal((await call('/api/app/latest')).body.rel,null);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:R})).status,200);
 const g=(await call('/api/app/latest')).body.rel;assert.equal(g.code,230);assert.equal(g.sha256,R.sha256);assert.deepEqual(g.notes,['NookFit 5.93: обновление из приложения']);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:229,url:R.url.replace('230','229')}})).status,409);assert.equal((await call('/api/app/latest')).body.rel.code,230);
 /* описания прошлых версий: новые сверху, повтор сборки заменяет запись */
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:231,ver:'5.94',url:R.url.replace('230','231'),notes:['NookFit 5.94: второе']}})).status,200);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:231,ver:'5.94',url:R.url.replace('230','231'),notes:['NookFit 5.94: второе, исправлено']}})).status,200);
 const h=(await call('/api/app/latest')).body.hist;assert.deepEqual(h.map(x=>x.code),[231,230]);assert.equal(h[0].ver,'5.94');assert.deepEqual(h[0].notes,['NookFit 5.94: второе, исправлено']);assert.ok(!h[0].url&&!h[0].sha256)});
await t('справочники: читают все без входа, отдаётся только изменившееся, записать нельзя',async()=>{
 const a=(await call('/api/cat')).body;assert.equal(a.fmt,1);assert.ok(/^[0-9a-f]{12}$/.test(a.v.food)&&a.v.ex&&a.v.cx);assert.ok(!a.items,'без get=1 записи не отдаются');assert.ok(a.n.food>300&&a.n.ex>150&&a.n.cx>=8);
 const b=(await call('/api/cat?get=1')).body;assert.equal(b.items.food.length,a.n.food);assert.equal(b.items.ex.length,a.n.ex);assert.equal(b.items.cx.length,a.n.cx);
 const ids=new Set(b.items.ex.map(e=>e.id));assert.equal(ids.size,b.items.ex.length,'повтор id');assert.ok(ids.has('squat')&&!b.items.ex.some(e=>/^u/.test(e.id)),'id на «u» заняты своими упражнениями');
 const g=b.items.food.find(x=>x.n==='Гречка варёная');assert.equal(g.id,'f_grechka_varenaya');assert.equal(g.k,110);assert.ok(g.fb>0,'клетчатка не подтянулась');
 assert.ok(b.items.cx.every(t=>t.id&&t.items.every(i=>ids.has(i.ex))));
 const c=(await call('/api/cat?get=1&have='+encodeURIComponent('food:'+a.v.food+',ex:старое,cx:'+a.v.cx))).body;assert.deepEqual(Object.keys(c.items),['ex'],'старая версия не называет инвентарь и не получает его');
 /* инвентарь (6.15): отдаётся тем, кто его назвал; у каждого тренажёра подкатегория и фото, упражнения ссылаются только на известное */
 const d=(await call('/api/cat?get=1&have='+encodeURIComponent('food:'+a.v.food+',ex:'+a.v.ex+',cx:'+a.v.cx+',eq:'))).body;assert.deepEqual(Object.keys(d.items),['eq']);
 const E=d.items.eq,grp=new Set(E.filter(x=>x.k==='grp').map(x=>x.id)),eqs=new Set(E.filter(x=>x.k!=='grp'&&x.k!=='mach').map(x=>x.id)),mcs=new Set(E.filter(x=>x.k==='mach').map(x=>x.id));
 assert.equal(a.n.eq,E.filter(x=>x.k!=='grp'&&x.k!=='base').length);assert.ok(a.n.eq>30&&eqs.has('db')&&eqs.has('none')&&eqs.has('cable')&&mcs.has('legpress'));
 assert.ok(E.filter(x=>x.k==='mach'||x.k==='eqm').every(x=>grp.has(x.g)&&x.ph),'тренажёр без подкатегории или фото');
 assert.ok(b.items.ex.every(e=>e.eq.every(q=>eqs.has(q))&&(!e.mc||mcs.has(e.mc))),'упражнение ссылается на неизвестный инвентарь');
 assert.equal((await call('/api/cat?get=1&have='+encodeURIComponent('eq:'+a.v.eq))).body.items.eq,undefined);
 assert.notEqual((await call('/api/cat',{method:'POST',token:env.PODHOD_TOKEN,body:{}})).status,200)});
await t('свои упражнения по MCP: save_exercise, list_exercises, комплекс, удаление, галочки',async()=>{const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.share={...(s.share||{}),edit:true,plan:true,w_plan:true,w_hist:true};delete s.share.ex;delete s.share.w_ex;s.custom=[{id:'uold',n:'Моя тяга',custom:true,t:'strength',eq:['db'],m:['lats'],m2:[],lv:1,p:'row',tips:[],bad:[]}];s.cx=[];s.hist=[];
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,force:true}});const J=r=>JSON.parse(r.body.result.content[0].text);
 const bad=async(args,re)=>{const r=await mcp(B.mcp,'save_exercise',args);assert.ok(r.body.result.isError,JSON.stringify(args));if(re)assert.match(r.body.result.content[0].text,re)};
 /* пока пользователь сам не включил «Менять», ИИ свои упражнения только читает, даже при старом общем разрешении */
 await bad({name:'Икс',muscles:['abs']},/не разрешил/);assert.ok((await mcp(B.mcp,'delete_exercise',{id:'uold'})).body.result.isError);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,1);
 {const q=(await call('/api/state',{token:B.token})).body.state;q.share.w_ex=true;await call('/api/state',{method:'PUT',token:B.token,body:{state:q,force:true}})}
 await bad({name:'Без мышц'},/muscles/);await bad({name:'Икс',muscles:['нос']},/не знаю/);await bad({id:'squat',name:'Икс'},/общей библиотеки/);await bad({name:'Икс',muscles:['abs'],weight_mode:'each_hand'},/гантел/);await bad({name:'Икс',muscles:['abs'],kind:'km'},/kind/);
 const lib=J(await mcp(B.mcp,'list_exercises',{}));assert.ok(lib.length>100);const mine0=lib.filter(e=>e.custom);assert.equal(mine0.length,1);assert.equal(mine0[0].added_by,'user');assert.equal(mine0[0].weight_mode,'each_hand');
 await bad({name:lib[0].name,muscles:['abs']},/уже есть в библиотеке/);
 const r=J(await mcp(B.mcp,'save_exercise',{name:'Тяга верхнего блока',muscles:['Широчайшие','biceps'],secondary:['biceps','forearms'],equipment:['none'],kind:'reps',level:2,animation:'pullup',tips:['Тяни к груди',' '],mistakes:['Рывки']}));
 assert.ok(r.created&&/^u/.test(r.exercise.id));const id=r.exercise.id;assert.deepEqual(r.exercise.muscles,['Широчайшие','Бицепс']);assert.deepEqual(r.exercise.secondary,['Предплечья']);assert.equal(r.exercise.added_by,'ai');assert.deepEqual(r.exercise.tips,['Тяни к груди']);
 let s1=(await call('/api/state',{token:B.token})).body.state;let X=s1.custom.find(x=>x.id===id);assert.ok(X.custom&&X.src==='ai'&&X.one&&!X.alt&&X.lv===2&&X.p==='pullup'&&X.mt>0);
 /* правка по названию и по id меняет только переданное */
 const r2=J(await mcp(B.mcp,'save_exercise',{name:'тяга верхнего блока',kind:'time'}));assert.ok(!r2.created);assert.equal(r2.exercise.id,id);assert.equal(r2.exercise.kind,'time');
 const r3=J(await mcp(B.mcp,'save_exercise',{id,name:'Тяга блока к груди',kind:'reps',equipment:['db','bench'],weight_mode:'per_side'}));assert.equal(r3.exercise.name,'Тяга блока к груди');assert.equal(r3.exercise.weight_mode,'per_side');assert.deepEqual(r3.exercise.tips,['Тяни к груди']);
 s1=(await call('/api/state',{token:B.token})).body.state;X=s1.custom.find(x=>x.id===id);assert.ok(X.alt&&X.one&&X.w==='db'&&X.k==='reps');assert.equal(s1.custom.length,2);
 await bad({name:'Моя тяга',id},/уже есть/);
 assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,2);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true,equipment:'bench'})).length,1);
 /* своё упражнение работает в комплексе и в истории */
 const c=J(await mcp(B.mcp,'save_complex',{name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}]}));assert.ok(c.ok);
 /* круговая: пометка и отдых после круга записываются, без поля circuit не меняются, false снимает */
 {const q=J(await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}],circuit:true,round_rest:120}));assert.ok(q.ok);
  const st=x=>JSON.stringify(x);const o1=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o1.circuit===true&&o1.round_rest===120,st(o1));
  await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}]});const o2=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o2.circuit===true&&o2.round_rest===120,st(o2));
  await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}],circuit:false});const o3=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o3.circuit===undefined,st(o3));}assert.ok(!(await mcp(B.mcp,'log_workout',{date:'2026-12-20',minutes:30,exercises:[{id,sets:[{reps:10,weight:20}]}]})).body.result.isError);
 assert.ok(JSON.stringify(J(await mcp(B.mcp,'get_history',{days:3650}))).includes('Тяга блока к груди'));
 /* правка попала в журнал правок ИИ */
 assert.ok(T.n('ai_edits',"tool = 'save_exercise'")>0);
 /* удаление: из комплекса уходит, в истории название остаётся */
 assert.ok((await mcp(B.mcp,'delete_exercise',{id:'squat'})).body.result.isError);const d=J(await mcp(B.mcp,'delete_exercise',{id}));assert.deepEqual(d.removed_from_complexes,['Спина']);
 s1=(await call('/api/state',{token:B.token})).body.state;assert.ok(!s1.custom.some(x=>x.id===id)&&s1.gone[id].gone&&s1.cx[0].items.length===1&&s1.hist.length===1);
 /* галочки: «Менять» выключено = запись запрещена, «Читать» выключено = своих в списке нет */
 s1.share.w_ex=false;await call('/api/state',{method:'PUT',token:B.token,body:{state:s1,force:true}});await bad({name:'Икс',muscles:['abs']},/не разрешил/);assert.ok((await mcp(B.mcp,'delete_exercise',{id:'uold'})).body.result.isError);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,1);
 s1=(await call('/api/state',{token:B.token})).body.state;s1.share.ex=false;await call('/api/state',{method:'PUT',token:B.token,body:{state:s1,force:true}});assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,0);assert.ok(J(await mcp(B.mcp,'list_exercises',{})).length>100)});
await t('даты: неверная дата не записывается, служебные имена не трогают данные других людей',async()=>{
 const before=(await call('/api/state',{token:A.token})).body,txt=JSON.stringify(before);const names=['__proto__','constructor','toString','2026-13-01','2026-02-30','вчера','',5,['2026-12-01'],{a:1}];
 for(const date of names.filter(x=>x!==''))for(const [tool,args] of [['log_food',{water_ml:777}],['log_food',{name:'Суп',kcal:100}],['add_measurement',{weight:80}],['log_habit',{habit:'alc'}],['log_workout',{minutes:30}]]){
  const r=(await mcp(B.mcp,tool,{...args,date})).body.result;assert.ok(r.isError,tool+' принял дату '+JSON.stringify(date))}
 /* то же через снимок еды и через присланное состояние */
 const s=(await call('/api/state',{token:B.token})).body.state,keep=JSON.stringify(s);s.food=s.food||{};s.food.snaps=[{id:'px',st:'wait',d:'__proto__',data:'data:image/png;base64,AA=='}];s.share={...s.share,food:true,edit:true};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,force:true}});assert.ok((await mcp(B.mcp,'log_food',{photo_id:'px',water_ml:500})).body.result.isError);
 const raw='{"force":true,"state":'+JSON.stringify(s).replace(/}$/,',"health":{"arc":{"st":{"__proto__":5,"\\u005f_proto__":6,"constructor":7,"2026-12-01":900}}},"himp":{"days":{"__proto__":{"st":3}}}}')+'}';
 const pr=await worker.fetch(new Request('https://x/api/state',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+B.token},body:raw}),env);assert.equal(pr.status,200);
 assert.ok(!unpack(T.one("SELECT json FROM state WHERE id = 'u:222'").json).includes('"__proto__":'),'служебный ключ попал в базу');
 const gh=JSON.parse((await mcp(B.mcp,'get_health_history',{})).body.result.content[0].text);assert.deepEqual(gh.by_day.map(x=>x.date),['2026-12-01']);
 const probe={};for(const k of ['items','water','wl','w0','steps','date'])assert.ok(probe[k]===undefined&&Object[k]===undefined,'общий объект испорчен: '+k);
 /* другой человек: его вода и состояние не изменились */
 await mcp(A.mcp,'log_food',{water_ml:100,date:'2026-12-02'});const a=(await call('/api/state',{token:A.token})).body.state;assert.equal(a.food.days['2026-12-02'].water,100);
 await call('/api/state',{method:'PUT',token:A.token,body:{state:JSON.parse(txt).state,force:true}});await call('/api/state',{method:'PUT',token:B.token,body:{state:JSON.parse(keep),force:true}})});
/* ---------- 6.27: проверка полей, отметки правок, отмена, доступ ---------- */
const dA=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);const Jt=r=>JSON.parse(r.body.result.content[0].text),errT=r=>r.body.result.isError?r.body.result.content[0].text:'';
const setS=async(x)=>{await call('/api/state',{method:'PUT',token:B.token,body:{state:x,force:true}});return x};const getS=async()=>(await call('/api/state',{token:B.token})).body.state;
const ALLW=()=>Object.fromEntries(['hist','plan','meas','profile','inv','food','habits','mood','cycle','intimW','ex','steps','sleep','hr'].flatMap(k=>[[k,true],['w_'+k,true]]));
await t('6.27: неверные значения ИИ не записываются, ошибка называет поле, данные прежние',async()=>{
 const base=st('Б',{share:{...ALLW(),set_rem:true,w_set_rem:true,set_prof:true,w_set_prof:true,set_look:true,w_set_look:true},settings:{remind:{on:false,time:'18:00'},goalWeight:null,mode:'auto',rem:{food:{on:false,late:30,t:['09:00']}}},cx:[{id:'c1',name:'А',items:[{ex:'squat',sets:3,reps:10}]}]});await setS(base);const was=JSON.stringify(await getS());
 const X=[['add_measurement',{weight:'много'},'weight'],['add_measurement',{weight:NaN},''],['add_measurement',{weight:5},'weight'],['add_measurement',{waist:-3},'waist'],['add_measurement',{},'weight'],['add_measurement',{date:dA(-3),weight:80},'date'],['add_measurement',{weight:80,wieght:1},'wieght'],
  ['update_profile',{freq:'<b>'},'freq'],['update_profile',{freq:9},'freq'],['update_profile',{age:-5},'age'],['update_profile',{height:20},'height'],['update_profile',{equip:'db'},'equip'],['update_profile',{equip:['ракета']},'equip'],['update_profile',{goal:'win'},'goal'],['update_profile',{},''],
  ['save_complex',{name:'Х',items:[]},'items'],['save_complex',{name:'Х',items:[{ex:'squat',sets:99}]},'items[0].sets'],['save_complex',{name:'Х',items:[{ex:'squat',reps:'8-12'}]},'items[0].reps'],['set_schedule',{day:9},'day'],['set_schedule',{day:1.5},'day'],
  ['log_food',{name:'Суп',kcal:99999},'kcal'],['log_food',{name:'Суп',kcal:1,time:'25:00'},'time'],['log_food',{water_ml:50000},'water_ml'],['log_food',{},''],['save_food_item',{name:'Суп'},'kcal_100'],['save_food_item',{name:'Суп',kcal_100:50,fat_100:300},'fat_100'],
  ['log_workout',{date:dA(1),minutes:5000},'minutes'],['log_workout',{date:dA(1),minutes:30,start:dA(9)+'T10:00'},'start'],['log_workout',{date:dA(1),minutes:30,hr_avg:900},'hr_avg'],['log_mood',{mood:7},'mood'],['log_mood',{mood:'хорошо'},'mood'],['log_habit',{habit:{a:1}},'habit'],['set_coach_note',{},'text'],['update_shopping_list',{add:['молоко']},'add[0]']];
 for(const[tool,args,field]of X){const e=errT(await mcp(B.mcp,tool,args));assert.ok(e&&e.includes(field),tool+' '+JSON.stringify(args)+': '+(e||'принято'))}
 const now=await getS();assert.equal(JSON.stringify(now),was,'что-то записалось');
 /* настройки: неверное попадает в rejected с именем поля, верное записывается, вложенное дополняется, а не заменяется */
 const r=Jt(await mcp(B.mcp,'set_app_settings',{settings:{remind:{time:'<b>'},goalWeight:'<i>',rem:{food:{on:true}},mode:'dark'},profile:{freq:'<b>',age:40},food_goals:{kcal:'много',p:120}}));
 assert.deepEqual(r.changed,['rem','mode','profile.age','food_goals.p']);for(const k of ['remind.time','goalWeight','profile.freq','food_goals.kcal'])assert.ok(r.rejected.some(x=>x.startsWith(k)),k+' '+r.rejected);
 const f=await getS();assert.deepEqual(f.settings.rem,{food:{on:true,late:30,t:['09:00']}});assert.equal(f.settings.remind.time,'18:00');assert.equal(f.profile.age,40);assert.equal(f.food.goals.p,120)});
await t('6.27: верные значения очищаются: запятая в числе, время, управляющие символы, угловые скобки в названиях',async()=>{
 await setS(st('Б',{share:ALLW(),meas:[{date:dA(0),weight:70,waist:80}]}));
 assert.ok(!errT(await mcp(B.mcp,'add_measurement',{date:dA(0),weight:'82,5'})));let s=await getS();assert.equal(s.meas[0].weight,82.5);assert.equal(s.meas[0].waist,80,'обхват пропал');
 const c=Jt(await mcp(B.mcp,'save_complex',{name:'  Ноги\u0007 <b>и</b>  спина ',items:[{ex:'squat',name:'Присед'}]}));assert.equal(c.name,'Ноги bи/b спина');
 await mcp(B.mcp,'log_food',{name:'Суп',kcal:'120.4',time:'8:05'});s=await getS();const i=Object.values(s.food.days)[0].items[0];assert.equal(i.kcal,120);assert.equal(i.t,'08:05');
 await mcp(B.mcp,'set_schedule',{day:'Среда',complex_id:c.id});assert.equal((await getS()).week[2],c.id)});
await t('6.27: справочник еды: меняется только переданное, белки и жиры не обнуляются',async()=>{
 await setS(st('Б',{share:ALLW()}));await mcp(B.mcp,'save_food_item',{name:'Плов',kcal_100:200,protein_100:8,fat_100:9,carbs_100:22,portion_g:250});
 assert.ok(!errT(await mcp(B.mcp,'save_food_item',{name:'плов',kcal_100:210})));assert.ok(!errT(await mcp(B.mcp,'save_food_item',{name:'Плов',fat_100:10})));
 const r=(await getS()).food.ref[0];assert.deepEqual([r.k,r.p,r.f,r.c,r.g],[210,8,10,22,250])});
await t('6.27: каждая правка ИИ оставляет отметку, чтобы телефон принял её при слиянии',async()=>{
 const t0=Date.now(),d=dA(2);await setS(st('Б',{share:{...ALLW(),set_wo:true,w_set_wo:true},settings:{rest:90},cx:[{id:'c1',name:'А',items:[{ex:'squat'},{ex:'u1'}]},{id:'c2',name:'Б',items:[]}],week:{0:'c1',1:'c2'},custom:[{id:'u1',n:'Моё',m:['abs']}],habits:{days:{[d]:{alc:1}},custom:[]},life:{cycle:{periods:[{s:dA(60),e:null},{s:dA(30),e:null}],days:{}}},food:{days:{},goals:{kcal:2000}}}));
 await mcp(B.mcp,'delete_exercise',{id:'u1'});let s=await getS();assert.ok(s.tomb['x:u1']>=t0);assert.ok(s.cx.find(c=>c.id==='c1').mt>=t0,'комплекс без отметки');
 await mcp(B.mcp,'delete_complex',{id:'c1'});s=await getS();assert.ok(s.tomb['c:c1']>=t0);assert.equal(s.week[0],null);assert.ok(s.fmt['w:0']>=t0);assert.ok(!s.fmt['w:1'],'отметка у нетронутого дня');
 await mcp(B.mcp,'save_complex',{id:'c2',name:'В',items:[{ex:'squat'}]});await mcp(B.mcp,'update_profile',{age:44,place:'gym'});await mcp(B.mcp,'set_app_settings',{settings:{rest:60},food_goals:{kcal:2500}});await mcp(B.mcp,'log_habit',{date:d,habit:'alc',on:false});await mcp(B.mcp,'log_cycle_periods',{periods:[{start:dA(30),end:dA(26)}],remove:[dA(60)]});
 s=await getS();assert.ok(s.cx[0].mt>=t0);for(const k of ['p:age','p:place','s:rest','fg:kcal','S:inv','hb:'+d+'|alc'])assert.ok(s.fmt[k]>=t0,k);assert.ok(!s.fmt['p:height']);assert.ok(s.tomb['hb:'+d+'|alc']>=t0);
 const c=s.life.cycle;assert.ok(c.periods[0].mt>=t0&&s.tomb['cp:'+dA(60)]>=t0&&c.gone.includes(dA(60)))});
await t('6.27: отмена срабатывает после синхронизации телефона, а если нечего отменять, правка остаётся неотменённой с причиной',async()=>{
 const undo=async tool=>{const e=(await call('/api/ai-edits',{token:B.token})).body.edits.find(x=>x.tool===tool&&!x.undone);assert.ok(e,'нет правки '+tool);const u=(await call('/api/ai-edits/'+e.id+'/undo',{method:'POST',token:B.token})).body;return{...u,left:!(await call('/api/ai-edits',{token:B.token})).body.edits.find(x=>x.id===e.id).undone}};
 const d=dA(1);await setS(st('Б',{share:{...ALLW(),set_rem:true,w_set_rem:true},settings:{rem:{food:{on:false}}},custom:[],food:{days:{[d]:{items:[],water:200,wl:[{id:'w1',ml:200}],w0:0}},shop:[]},habits:{days:{},custom:[]}}));
 await mcp(B.mcp,'log_workout',{date:d,title:'Лишняя',minutes:40});await mcp(B.mcp,'log_food',{date:d,water_ml:300});await mcp(B.mcp,'set_app_settings',{settings:{rem:{food:{on:true}}}});await mcp(B.mcp,'log_habit',{date:d,habit:'alc'});await mcp(B.mcp,'update_shopping_list',{add:[{name:'Молоко'}]});await mcp(B.mcp,'save_exercise',{name:'Ножницы сидя на краю',muscles:['abs']});await mcp(B.mcp,'log_mood',{mood:2,date:d});
 /* телефон: дописал тренировке расчётные калории и id, налил воды, дополнил настройку умолчаниями, поправил самочувствие */
 let s=await getS();assert.equal(s.hist.length,1);Object.assign(s.hist[0],{id:String(s.hist[0].ts),kcal:210,kcalSrc:'band',mt:Date.now()+5});const y=s.food.days[d];y.wl.push({id:'w2',ml:150});y.water=650;s.settings.rem={water:{on:false},food:{hint:true,on:true}};s.life.mood[0].m='sick';s.cx=[{id:'c9',name:'А',items:[{ex:s.custom[0].id},{ex:'squat'}]}];await setS(s);
 let u=await undo('log_workout');assert.equal(u.done,1);assert.ok(!u.left);u=await undo('log_food');assert.equal(u.done,1);u=await undo('set_app_settings');assert.equal(u.done,1);u=await undo('log_habit');assert.equal(u.done,1);u=await undo('update_shopping_list');assert.equal(u.done,1);u=await undo('save_exercise');assert.equal(u.done,1);
 u=await undo('log_mood');assert.equal(u.done,0);assert.ok(u.left&&/менял/.test(u.why),JSON.stringify(u));
 s=await getS();assert.equal(s.hist.length,0);assert.ok(Object.keys(s.tomb).some(k=>k.startsWith('h:')));assert.equal(s.food.days[d].water,350);assert.deepEqual(s.food.days[d].wl.map(x=>x.id),['w1','w2']);
 assert.deepEqual(s.settings.rem,{water:{on:false},food:{hint:true,on:false}});assert.ok(!s.habits.days[d].alc);assert.ok(s.food.shop[0].del);assert.equal(s.custom.length,0);assert.deepEqual(s.cx[0].items.map(i=>i.ex),['squat']);assert.equal(s.life.mood[0].m,'sick')});
await t('6.27: самочувствие пишется названием, а отдаётся оценкой 1–5, в том числе старые записи',async()=>{
 const d=dA(1);await setS(st('Б',{share:ALLW(),life:{mood:[{id:'a',d,t:'10:00',m:2},{id:'b',d,t:'11:00',m:'calm'}]}}));assert.equal(Jt(await mcp(B.mcp,'log_mood',{mood:4,date:d})).mood,4);
 assert.equal((await getS()).life.mood[2].m,'happy');assert.deepEqual(Jt(await mcp(B.mcp,'get_mood')).entries.map(e=>e.mood),[2,4,4])});
await t('6.27: галочки доступа действуют в каждом инструменте',async()=>{
 const d=dA(400),no=async(t,a)=>assert.ok(errT(await mcp(B.mcp,t,a)),t+' '+JSON.stringify(a)+' сработал без разрешения');
 const sum=[{d:dA(1),good:['Тренировка','Сон от 7 часов','Вода по норме','Моя зарядка'],bad:['Алкоголь','Перебор калорий','Мало сна'],pts:-1}],only=(...k)=>Object.fromEntries(['hist','plan','meas','profile','inv','food','steps','sleep','hr','ex'].flatMap(x=>[[x,k.includes(x)],['w_'+x,k.includes(x)]]));
 await setS(st('Б',{share:{...only('hist','inv'),habits:true},habSum:sum,himp:{days:{},wo:[]}}));
 const r=Jt(await mcp(B.mcp,'import_health_history',{days:[{date:d,steps:5000,sleep_min:400,active_min:30}],workouts:[{date:d,minutes:20,hr_avg:120}]}));assert.match(r.not_allowed,/steps/);let s=await getS();assert.deepEqual(s.himp.days[d],{mn:30});assert.equal(s.himp.wo[0].ha,undefined);
 await no('import_health_history',{days:[{date:d,steps:5000}]});await no('set_coach_note',{text:'Привет'});await no('log_food',{name:'Суп',kcal:1});await no('add_measurement',{weight:80});
 const p=Jt(await mcp(B.mcp,'update_profile',{place:'gym'}));assert.deepEqual(Object.keys(p.profile).sort(),['equip','place']);await no('update_profile',{});await no('update_profile',{age:33});
 const h=Jt(await mcp(B.mcp,'get_habits')).days[0];assert.deepEqual([h.good,h.bad],[['Тренировка','Моя зарядка'],[]]);assert.equal(h.pts,2);
 s=await getS();s.habits={days:{[dA(1)]:{alc:1}},custom:[]};await setS(s);assert.deepEqual(Jt(await mcp(B.mcp,'get_habits')).days[0].bad,['Алкоголь'],'отмеченное вручную — часть привычек');
 /* скрытое ИИ и не меняет, даже если осталась старая общая галочка */
 await setS(st('Б',{share:{edit:true,meas:false}}));await no('add_measurement',{weight:80})});
await t('6.27: выключенный личный раздел закрыт для ИИ, даже если галочка осталась; включение раздела доступ не открывает',async()=>{
 const sh={mood:true,w_mood:true,cycle:true,w_cycle:true,intimW:true,w_intimW:true,set_life:true,w_set_life:true};await setS(st('Б',{share:sh,settings:{mods:{mood:false,cycle:false}}}));
 const list=async()=>(await call('/mcp/'+B.mcp,{method:'POST',body:{jsonrpc:'2.0',id:1,method:'tools/list'}})).body.result.tools.map(x=>x.name);
 for(const[t,a]of[['get_mood'],['log_mood',{mood:3}],['get_cycle'],['log_cycle_periods',{periods:[{start:dA(3)}]}],['get_intimacy'],['log_intimacy',{entries:[{date:dA(1)}]}]])assert.ok(errT(await mcp(B.mcp,t,a)),t);assert.ok(!(await list()).some(n=>/mood|cycle|intim/.test(n)));
 await mcp(B.mcp,'set_app_settings',{settings:{mods:{cycle:true}}});const s=await getS();assert.equal(s.settings.mods.cycle,true);assert.equal(s.share.cycle,false);assert.ok(errT(await mcp(B.mcp,'get_cycle')));
 await setS(st('Б',{share:sh,settings:{mods:{cycle:true,intim:true}}}));assert.equal((await list()).filter(n=>/mood|cycle|intim/.test(n)).length,6)});
/* ---------- 6.28: место в базе, копии, входы, ограничения, ответы ИИ ---------- */
const WR='гречка варёная куриная грудка творог яблоко овсянка салат плов суп борщ'.split(' ');
/* дневник на mb миллионов байт, как у человека, который ведёт его годами */
const diary=mb=>{const days={};let n=0,size=0;while(size<mb*1e6){const d=new Date(Date.UTC(2019,0,1)+n*864e5).toISOString().slice(0,10),items=Array.from({length:9},(_,i)=>({id:'x'+n+'_'+i+(n*7919%997).toString(36),t:'1'+i+':30',n:WR[(n+i)%10]+' '+WR[(n*3+i)%10],kcal:(n*31+i*7)%600,p:(n+i)%40,f:(n*3+i)%30,c:(n*7+i)%80,g:(n*13+i*5)%400}));days[d]={items,water:1500};n++;size+=Buffer.byteLength(JSON.stringify(days[d]))+13}return days};
const rowB=()=>T.one("SELECT json, updated FROM state WHERE id = 'u:222'"),wipeB=()=>['state_hist','ai_edits','ai_info'].forEach(x=>T.run(`DELETE FROM ${x} WHERE sid = 'u:222'`)),put=(s,o)=>call('/api/state',{method:'PUT',token:B.token,body:{state:s,base:0,force:true,...o}});
const edits=async()=>(await call('/api/ai-edits',{token:B.token})).body.edits,undoE=async id=>(await call('/api/ai-edits/'+id+'/undo',{method:'POST',token:B.token})).body;
await t('6.28: дневник за много лет помещается: большое состояние сжимается, телефон и ИИ работают с ним как раньше',async()=>{
 const days=diary(3),s=st('Б',{share:ALLW(),food:{days}}),bytes=Buffer.byteLength(JSON.stringify(s));assert.ok(bytes>3e6);wipeB();const r=await put(s);assert.equal(r.status,200,JSON.stringify(r.body));assert.ok(r.body.fill>=70&&r.body.fill<100,'заполнено '+r.body.fill);
 const row=rowB();assert.ok(row.json.startsWith('gz1:')&&row.json.length<bytes/2,'в базе '+row.json.length);const g=(await call('/api/state',{token:B.token})).body;assert.equal(g.updated,r.body.updated);assert.deepEqual(g.state.food,s.food);
 const e=errT(await mcp(B.mcp,'add_measurement',{date:dA(1),weight:81}));assert.ok(!e,e);const f=await getS();assert.equal(f.meas.at(-1).weight,81);assert.equal(Object.keys(f.food.days).length,Object.keys(days).length);
 const v=(await call('/api/versions',{token:B.token})).body.versions;assert.equal(v[0].src,'ai:add_measurement');assert.ok(T.one("SELECT json FROM state_hist WHERE sid = 'u:222' AND updated = ?",v[0].updated).json.startsWith('gz1:'));assert.equal((await call('/api/versions/'+v[0].updated,{token:B.token})).body.state.meas.at(-1).weight,81);
 /* конфликт тоже отдаёт состояние целиком */
 const c=await put(s,{force:false,base:5});assert.equal(c.status,409);assert.equal(c.body.error,'conflict');assert.equal(c.body.state.meas.at(-1).weight,81);assert.ok((await put(st('Б'))).body.fill<5)});
await t('6.28: строка, записанная до сжатия, читается, служебные имена из неё не отдаются',async()=>{
 T.run("UPDATE state SET json = ? WHERE id = 'u:222'",'{"v":2,"profile":{"name":"Старый","__proto__":{"x":1}},"meas":[],"hist":[]}');const g=(await call('/api/state',{token:B.token})).body;assert.equal(g.state.profile.name,'Старый');assert.ok(!Object.hasOwn(g.state.profile,'__proto__'))});
await t('6.28: предел считается в байтах, отказ базы по размеру тоже даёт понятный ответ 413',async()=>{
 const a=await put(st('Б',{notes:{a:'ё'.repeat(2100000)}}));assert.equal(a.status,413);assert.ok(a.body.size>4e6&&a.body.max===4000000&&/слишком много/.test(a.body.message));
 T.fail='INSERT INTO state (';const f0=T.failText;T.failText='D1_ERROR: string or blob too big: SQLITE_TOOBIG';const b=await put(st('Б'));T.fail='';T.failText=f0;assert.equal(b.status,413);assert.equal(b.body.error,'too_big')});
await t('6.28: миниатюры, которые не помещаются в одну строку, вытесняют самые старые, а не роняют запись',async()=>{
 const th=(p,n)=>Object.fromEntries(Array.from({length:n},(_,i)=>[p+i,'data:image/jpeg;base64,'+'A'.repeat(39000)]));let last;for(const p of ['a','b']){last=await call('/api/thumbs',{method:'PUT',token:B.token,body:{set:th(p,30)}});assert.equal(last.status,200,JSON.stringify(last.body));await new Promise(r=>setTimeout(r,3))}
 assert.equal(last.body.saved,30);assert.ok(last.body.count<60&&last.body.count>=40);const g=(await call('/api/thumbs?keys=b0,b29',{token:B.token})).body.th;assert.ok(g.b0&&g.b29)});
await t('6.28: «заменить в аккаунте» оставляет прежние данные отдельной копией даже в тех же десяти минутах',async()=>{wipeB();
 await put(st('Телефон А',{notes:{a:'важное'}}),{force:false,base:rowB().updated});await put(st('Телефон Б'));await put(st('Телефон Б2'),{force:false,base:rowB().updated});
 const v=(await call('/api/versions',{token:B.token})).body.versions,k=v.filter(x=>x.src==='Перед заменой данных');assert.equal(k.length,1,JSON.stringify(v));assert.equal((await call('/api/versions/'+k[0].updated,{token:B.token})).body.state.notes.a,'важное');assert.equal(v[0].src,'app');
 /* копии почему-то не было: она снимается с самих данных */
 T.run("DELETE FROM state_hist WHERE sid = 'u:222'");await put(st('Телефон В'));const w=(await call('/api/versions',{token:B.token})).body.versions;assert.equal(w.length,2);assert.equal((await call('/api/versions/'+w[1].updated,{token:B.token})).body.state.profile.name,'Телефон Б2')});
await t('6.28: копий хранится немного, правки ИИ не вытесняют копии телефона, фото прогресса в копии не попадают',async()=>{wipeB();
 const ph=[{id:'p',date:dA(1),pose:'front',data:'data:image/jpeg;base64,/9j/SECRETPHOTO'}];await put(st('Б',{share:ALLW(),photos:ph,zz:1}),{force:false,base:rowB().updated});assert.equal((await getS()).photos.length,1);
 const now=Date.now();for(let i=1;i<=20;i++)T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:222', ?, 'app', ?, '{}', '{\"v\":2}')",now-i*60e4,i);for(let i=1;i<=25;i++)T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:222', ?, 'app', ?, '{}', '{\"v\":2}')",now-i*864e5-5000,-i);T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:222', ?, 'app', -99, '{}', '{\"v\":2}')",now-31*864e5);
 for(let i=0;i<22;i++)assert.ok(!errT(await mcp(B.mcp,'log_mood',{mood:3,date:dA(1)})));
 const n=w=>T.n('state_hist',"sid = 'u:222' AND "+w);assert.equal(n("src LIKE 'ai:%'"),15);assert.ok(n("src = 'app' AND updated > "+(now-864e5))>=14,'копии телефона вытеснены: '+n("src = 'app'"));assert.ok(n("src = 'app' AND updated < "+(now-20*864e5))>=4,'нет копий по дням');assert.equal(n('updated < '+(now-30*864e5)),0);
 assert.equal(T.rows("SELECT json FROM state_hist WHERE sid = 'u:222'").filter(x=>/SECRETPHOTO/.test(unpack(x.json))).length,0,'фото в копии');assert.equal((await getS()).photos.length,1,'фото пропало из данных')});
await t('6.28: ночная чистка: старые копии, журнал и входы уходят у всех, фото вырезаются из прежних копий',async()=>{const now=Date.now(),old=now-40*864e5;
 T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:gone', ?, 'app', 1, '{}', '{}')",old);T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:gone', ?, 'app', 2, '{\"hist\":3}', '{\"v\":2,\"photos\":[{\"data\":\"SECRETPHOTO\"}],\"notes\":{\"a\":\"цело\"}}')",now-5e6);T.run("INSERT INTO state_hist (sid, updated, src, bucket, info, json) VALUES ('u:gone', ?, 'app', 3, NULL, 'не json')",now-6e6);
 T.run("INSERT INTO ai_edits (sid, ts, tool, changes) VALUES ('u:gone', ?, 'x', '[]')",old);T.run("INSERT INTO ai_info (eid, sid, ts, n, size, lines, pics) VALUES (9001, 'u:gone', ?, 1, 2, '[]', '{}')",now-4*864e5);T.run("INSERT INTO sessions (hash, sub, created) VALUES ('старый', 'gone', ?)",now-91*864e5);T.run("INSERT INTO session_info (hash, sub) VALUES ('старый', 'gone')");
 T.queries=0;await worker.scheduled({},env);assert.ok(T.queries<50,'обращений к базе за раз: '+T.queries);await worker.scheduled({},env);
 const L=T.rows("SELECT json, info FROM state_hist WHERE sid = 'u:gone' ORDER BY updated DESC");assert.equal(L.length,2);assert.ok(!/SECRETPHOTO/.test(L[0].json)&&JSON.parse(L[0].json).notes.a==='цело'&&JSON.parse(L[0].info).hist===3);
 assert.equal(T.n('ai_edits',"sid = 'u:gone'"),0);assert.equal(T.one('SELECT pics FROM ai_info WHERE eid = 9001').pics,null);assert.equal(T.n('sessions',"sub = 'gone'")+T.n('session_info',"sub = 'gone'"),0);assert.ok((await call('/api/state',{token:B.token})).status===200,'живой вход закрыт')});
await t('6.28: копии можно стереть кнопкой, данные при этом остаются',async()=>{await put(st('Б',{share:ALLW()}));await mcp(B.mcp,'log_mood',{mood:3});assert.ok(T.n('state_hist',"sid = 'u:222'")&&T.n('ai_info',"sid = 'u:222'"));const other=T.n('state_hist',"sid <> 'u:222'");
 assert.equal((await call('/api/versions',{method:'DELETE',token:B.token})).status,200);for(const x of ['state_hist','ai_edits','ai_info'])assert.equal(T.n(x,"sid = 'u:222'"),0,x);assert.equal(T.n('state_hist',"sid <> 'u:222'"),other,'стёрты чужие копии');assert.equal((await getS()).life.mood.length,1)});
await t('6.28: снимок еды не попадает в журнал правок, список его не читает, отмена возвращает фото на расчёт',async()=>{wipeB();const data='data:image/jpeg;base64,'+'S'.repeat(300000);
 await put(st('Б',{share:ALLW(),food:{days:{},snaps:[{id:'ph1',ts:1,d:dA(1),st:'wait',data}]}}));assert.ok(!errT(await mcp(B.mcp,'log_food',{photo_id:'ph1',name:'Плов',kcal:400})));assert.ok(!errT(await mcp(B.mcp,'set_food_photo',{name:'Плов',image_base64:'/9j/'+'A'.repeat(20000)})));
 const E=await edits();assert.ok(E[1].lines.some(l=>/фото еды посчитано/.test(l))&&E[1].count===2,JSON.stringify(E));assert.ok(T.one("SELECT SUM(length(changes)) AS n FROM ai_edits WHERE sid = 'u:222'").n<3000,'картинка в журнале');
 let u=await undoE(E[0].id);assert.equal(u.done,1);assert.equal((await getS()).food.aiph.length,0);u=await undoE(E[1].id);assert.equal(u.done,2);let s=await getS();assert.equal(s.food.snaps[0].st,'wait');assert.equal(s.food.snaps[0].data,data);assert.ok(s.food.snaps[0].mt>0&&!('pic' in s.food.snaps[0]));assert.equal(s.food.days[dA(1)].items.length,0);
 /* снимок уже не хранится: запись отменяется, но «на расчёт» пустое фото не возвращается */
 await mcp(B.mcp,'log_food',{photo_id:'ph1',name:'Плов',kcal:400});T.run("UPDATE ai_info SET pics = NULL");u=await undoE((await edits())[0].id);assert.equal(u.done,1);s=await getS();assert.equal(s.food.snaps[0].st,'done');assert.equal(s.food.days[dA(1)].items.length,0);
 /* строки, записанные до обновления: небольшая описывается, тяжёлая не читается, отмена работает */
 T.run("INSERT INTO ai_edits (sid, ts, tool, changes, undone) VALUES ('u:222', ?, 'update_profile', ?, 0)",Date.now()+5,JSON.stringify([{t:'p',k:'age',b:29,a:30}]));T.run("INSERT INTO ai_edits (sid, ts, tool, changes, undone) VALUES ('u:222', ?, 'log_food', ?, 0)",Date.now()+9,JSON.stringify([{t:'sn',k:'ph1',b:{id:'ph1',data},a:{id:'ph1'}}]));
 const O=await edits();assert.deepEqual([O[0].count,O[0].lines.length,O[1].lines[0]],[1,1,'профиль: возраст 29 → 30']);assert.equal((await undoE(O[1].id)).done,1);assert.equal((await getS()).profile.age,29)});
await t('6.28: журнал правок одного человека ограничен по числу и по размеру',async()=>{wipeB();await put(st('Б',{share:ALLW()}));
 for(let i=1;i<=1005;i++){T.run("INSERT INTO ai_edits (id, sid, ts, tool, changes) VALUES (?, 'u:222', ?, 'x', '[]')",50000+i,Date.now());T.run("INSERT INTO ai_info (eid, sid, ts, n, size, lines) VALUES (?, 'u:222', ?, 1, ?, '[]')",50000+i,Date.now(),i<=905?20:5000)}
 await mcp(B.mcp,'log_mood',{mood:3});assert.equal(T.n('ai_edits',"sid = 'u:222'"),1000);T.run("UPDATE ai_info SET size = 1000000 WHERE eid > 51000");T.run("UPDATE ai_info SET size = 9000000 WHERE eid = 51003");await mcp(B.mcp,'log_mood',{mood:3});const n=T.n('ai_edits',"sid = 'u:222'");assert.ok(n<8&&n>=2,'осталось '+n);assert.equal(T.n('ai_info',"sid = 'u:222'"),n)});
await t('6.28: загруженная история записана в журнал по дням, отмена убирает только её и оставляет отметки телефонам',async()=>{wipeB();
 await put(st('Б',{share:ALLW(),himp:{days:{'2025-01-01':{st:100},'2025-01-02':{st:200}},wo:[{d:'2025-01-02',t:'бег',min:30}],ts:5}}));const days=Array.from({length:400},(_,i)=>({date:new Date(Date.UTC(2024,0,1)+i*864e5).toISOString().slice(0,10),sleep_min:400}));
 assert.ok(!errT(await mcp(B.mcp,'import_health_history',{days,workouts:[{date:'2025-01-03',type:'ходьба',minutes:40,start:'10:00'}]})));assert.equal((await getS()).himp.wo.length,2,'тренировка пропала из-за времени без даты');
 const E=(await edits())[0];assert.equal(E.lines.length,1);assert.match(E.lines[0],/^старая история: дней 400 \(2024-01-01 – 2025-02-03\), тренировок 1$/);const t0=Date.now(),u=await undoE(E.id);assert.ok(u.done===401&&!u.skipped&&Date.now()-t0<1500,JSON.stringify(u));
 const s=await getS();assert.deepEqual(s.himp.days,{'2025-01-01':{st:100},'2025-01-02':{st:200}});assert.deepEqual(s.himp.wo.map(w=>w.t),['бег']);assert.ok(s.himp.ts>=t0&&s.tomb['hd:2024-05-05']>=t0&&s.fmt['hd:2025-01-01']>=t0&&s.tomb['hw:2025-01-03||ходьба|40']>=t0);
 await mcp(B.mcp,'import_health_history',{days:[{date:'2024-05-05',steps:5}]});assert.ok(!(await getS()).tomb['hd:2024-05-05'],'отметка удаления осталась у загруженного заново дня');
 /* правка, записанная до обновления одним разделом, тоже отменяется */
 const was=await getS();T.run("INSERT INTO ai_edits (sid, ts, tool, changes, undone) VALUES ('u:222', ?, 'import_health_history', ?, 0)",Date.now()+5,JSON.stringify([{t:'S',k:'himp',a:was.himp}]));assert.equal((await undoE((await edits())[0].id)).done,1);assert.equal((await getS()).himp,undefined)});
await t('6.28: отмена новой настройки телефона оставляет отметку позже отметки удаления',async()=>{wipeB();await put(st('Б',{share:{...ALLW(),set_dev:true,w_set_dev:true},settings:{}}));await mcp(B.mcp,'set_app_settings',{settings:{hrBg:true}});assert.equal((await getS()).settings.hrBg,true);await undoE((await edits())[0].id);const s=await getS();assert.ok(!('hrBg' in s.settings)&&s.fmt['s:hrBg']>s.tomb['s:hrBg'])});
await t('6.28: где выполнен вход: список устройств, закрыть одно, выйти на всех остальных; чужие входы не видны',async()=>{
 const UA={cur:'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 Chrome/120 Mobile',lost:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/120 Mobile'},login=async(k,ua)=>(await (await worker.fetch(new Request('https://x/api/auth/google',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':ua},body:JSON.stringify({idToken:tk(k)})}),env)).json()).token;
 const c=await login('good2',UA.cur),l=await login('good2',UA.lost),x=await login('good2',UA.cur);await mcp(B.mcp,'get_overview');const S=(await call('/api/sessions',{token:c})).body;assert.ok(S.mcpSeen>Date.now()-6e4);
 assert.equal(S.sessions.length,T.n('sessions',"sub = '222'"));assert.deepEqual([S.sessions[0].cur,S.sessions[0].dev],[true,'SM-S918B, Android 14']);assert.equal(S.sessions.filter(q=>q.cur).length,1);assert.ok(S.sessions.some(q=>q.dev==='Android 10'));assert.ok(!JSON.stringify(S).includes(c)&&S.sessions.every(q=>q.id.length===16));
 const id=T.rows('SELECT s.hash AS h FROM sessions s JOIN session_info i ON i.hash = s.hash WHERE i.dev = ?','Android 10')[0].h.slice(0,16);
 assert.equal((await call('/api/sessions/'+id,{method:'DELETE',token:A.token})).body.closed,0,'закрыт чужой вход');assert.equal((await call('/api/sessions/'+id,{method:'DELETE',token:c})).body.closed,1);assert.equal((await call('/api/state',{token:l})).status,401);assert.equal((await call('/api/state',{token:x})).status,200);
 assert.ok((await call('/api/auth/logout-all',{method:'POST',token:c})).body.closed>=2);assert.equal((await call('/api/state',{token:x})).status,401);assert.equal((await call('/api/state',{token:c})).status,200);assert.equal((await call('/api/state',{token:A.token})).status,200,'вышел другой человек');assert.equal(T.n('session_info',"sub = '222' AND hash NOT LIKE 'mcp:%'"),1);B.token=c});
await t('6.28: слишком частые запросы получают 429, обычная работа и первая выгрузка нового телефона проходят',async()=>{
 const from=(path,ip,o={})=>worker.fetch(new Request('https://x'+path,{...o,headers:{'CF-Connecting-IP':ip,'Content-Type':'application/json',...(o.headers||{})}}),env);
 /* первая выгрузка: состояние с повторами и 300 миниатюр частями по 20, потом чтение */
 for(let i=0;i<8;i++)assert.equal((await put(st('Б',{share:ALLW()}))).status,200);for(let i=0;i<15;i++)assert.equal((await call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{['q'+i]:'data:image/jpeg;base64,AA'}}})).status,200);
 /* во время цикла может начаться новая минута: считаем до отказа */
 let r,m;const till=async(n,f,bad)=>{for(let i=0;i<=2*n&&!bad();i++)await f()},no=()=>r&&r.status===429;await till(LIMITS.write,async()=>{r=await call('/api/thumbs',{method:'PUT',token:B.token,body:{}})},no);assert.equal(r.status,429);assert.match(r.body.message,/через минуту/);assert.equal((await call('/api/state',{token:B.token})).status,200,'чтение тоже закрылось');assert.equal((await call('/api/thumbs',{method:'PUT',token:A.token,body:{}})).status,200,'предел задел другого человека');
 await till(LIMITS.ai,async()=>{m=await mcp(B.mcp,'get_debug_log')},()=>m&&/Слишком/.test(errT(m)));assert.match(errT(m),/Слишком много/);assert.ok(!errT(await mcp(A.mcp,'get_measurements')));
 r=0;await till(LIMITS.open,async()=>{r=await from('/api/app/latest','1.1.1.1')},no);assert.equal(r.status,429);assert.equal(r.headers.get('Access-Control-Allow-Origin'),'*');assert.equal((await from('/api/app/latest','2.2.2.2')).status,200);assert.equal((await from('/api/state','1.1.1.1',{headers:{Authorization:'Bearer '+B.token}})).status,200,'вошедший человек с того же адреса не должен страдать');
 r=0;await till(LIMITS.login,async()=>{r=await from('/api/auth/google','3.3.3.3',{method:'POST',body:'{}'})},no);assert.equal(r.status,429)});
await t('6.28: чужой, просроченный и непохожий токен отклоняется без похода в Google и в базу',async()=>{const go=async id=>(await call('/api/auth/google',{method:'POST',body:{idToken:id}})).body.reason;const g=T.google;
 assert.equal(await go(tk('foreign')),'wrong_audience');assert.equal(await go(tk('old')),'expired');assert.equal(await go('x'.repeat(200)),'bad_token');assert.equal(T.google,g);assert.equal(await go(tk('fake')),'google_rejected');const q=T.queries;assert.equal((await call('/api/state',{token:'x'})).status,401);assert.equal(T.queries,q)});
await t('6.28: сбой базы на любом маршруте — ответ JSON с CORS, а не страница с ошибкой',async()=>{const J1={jsonrpc:'2.0',id:1,method:'tools/list'};
 for(const[path,o,f]of[['/api/auth/google',{method:'POST',body:{idToken:tk('good1')}},'users'],['/api/app/latest',{},'FROM pub'],['/api/state',{token:B.token},'FROM sessions'],['/api/state',{token:B.token},'FROM state'],['/mcp/'+B.mcp,{method:'POST',body:J1},'FROM users'],['/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{code:300,ver:'6.0',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-300/podhod.apk',sha256:'a'.repeat(64),size:58000000}},'INTO pub']]){
  T.fail=f;const r=await worker.fetch(new Request('https://x'+path,{method:o.method||'GET',headers:o.token?{Authorization:'Bearer '+o.token}:{},body:o.body?JSON.stringify(o.body):undefined}),env).finally(()=>{T.fail=''});assert.equal(r.status,500,path);assert.equal(r.headers.get('Access-Control-Allow-Origin'),'*',path);assert.equal((await r.json()).error,'server',path)}
 const o=await worker.fetch(new Request('https://x/api/state',{method:'OPTIONS'}),env);assert.ok(+o.headers.get('Access-Control-Max-Age')>=600)});
await t('6.28: два телефона входят первый раз одновременно: оба вошли, адрес MCP один',async()=>{G.good5={...G.good1,sub:'555',email:'e@example.com'};T.delay=10;const r=await Promise.all([1,2].map(()=>call('/api/auth/google',{method:'POST',body:{idToken:tk('good5')}})));T.delay=0;
 assert.deepEqual(r.map(x=>x.status),[200,200]);assert.equal(r[0].body.mcp,r[1].body.mcp);
 /* удаление аккаунта: сбой посередине ничего не стирает, и его можно повторить */
 const tok=r[0].body.token;await call('/api/state',{method:'PUT',token:tok,body:{state:st('Е'),base:0}});T.fail='DELETE FROM users';assert.equal((await call('/api/account',{method:'DELETE',token:tok})).status,500);T.fail='';assert.equal((await call('/api/state',{token:tok})).body.state.profile.name,'Е');assert.equal(T.n('state_hist',"sid = 'u:555'"),1);
 assert.equal((await call('/api/account',{method:'DELETE',token:tok})).status,200);assert.equal(T.n('state_hist',"sid = 'u:555'")+T.n('sessions',"sub = '555'")+T.n('session_info',"sub = '555'"),0)});
await t('6.28: у владельца свой адрес MCP, прежний работает; номер выпуска сверяется с адресом и не скачет вперёд',async()=>{const O=env.PODHOD_TOKEN,me=(await call('/api/me',{token:O})).body;assert.ok(me.owner&&/^\w{40}$/.test(me.mcp)&&me.mcp!==O);assert.equal((await call('/api/me',{token:O})).body.mcp,me.mcp);
 for(const a of [me.mcp,O])assert.ok((await mcp(a,'get_overview')).body.result.content[0].text.includes('Руфат'),a===O?'прежний адрес':'новый адрес');assert.equal((await call('/api/state',{token:me.mcp})).status,401,'адрес MCP не должен открывать данные целиком');
 const n=(await call('/api/mcp/rotate',{method:'POST',token:O})).body.mcp;assert.notEqual(n,me.mcp);assert.equal((await mcp(me.mcp,'get_overview')).status,401);assert.equal((await mcp(n,'get_overview')).status,200);assert.equal((await mcp(O,'get_overview')).status,200);
 const u=(await call('/api/me',{token:B.token})).body;assert.equal(u.user.email,'b@example.com');assert.equal(u.mcp,B.mcp);assert.equal(u.owner,false);
 const R=c=>({code:c,ver:'6.0',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-'+c+'/podhod.apk',sha256:'a'.repeat(64),size:58000000}),go=async b=>(await call('/api/app/release',{method:'POST',token:O,body:b})).status;
 assert.equal(await go({...R(301),url:R(300).url}),400);assert.equal(await go(R(999999)),400);assert.equal(await go(R(301)),200);assert.equal((await call('/api/app/latest')).body.rel.code,301)});
await t('6.28: тренировка от ИИ: время без пояса — время человека, путь виден в приложении, мусорные числа не проходят',async()=>{await put(st('Б',{share:ALLW(),tz:'Asia/Tashkent'}));const d=dA(2);
 assert.ok(!errT(await mcp(B.mcp,'log_workout',{date:d,start:d+'T18:30:00',title:'Пробежка',minutes:30,km:5,exercises:[{id:'x_m_run',sets:[{reps:30}]}]})));await mcp(B.mcp,'log_workout',{date:d,start:d+'T18:30:00+03:00',title:'Прогулка',minutes:30,km:2.5});
 const h=(await getS()).hist;assert.equal(new Date(h[0].ts).toISOString(),d+'T13:30:00.000Z');assert.equal(h[0].ex[0].km,5);assert.equal(h[0].km,undefined);assert.equal(new Date(h[1].ts).toISOString(),d+'T15:30:00.000Z');assert.equal(h[1].km,2.5);
 const L=Jt(await mcp(B.mcp,'get_history'));assert.equal(L[0].exercises[0].km,5);assert.equal(L[1].km,2.5);
 for(const s of [{reps:-5,weight:1},{reps:5,weight:99999},{reps:5000,weight:1}])assert.ok(errT(await mcp(B.mcp,'log_workout',{date:d,minutes:5,exercises:[{id:'squat',sets:[s]}]})),JSON.stringify(s));assert.ok(errT(await mcp(B.mcp,'log_workout',{date:'9999-12-31',minutes:5})));assert.ok(!errT(await mcp(B.mcp,'log_workout',{date:d,minutes:60,exercises:[{id:'plank',sets:[{reps:1200}]}]})),'планка в секундах')});
await t('6.28: нули «нет данных», секунды во времени и мелочи не роняют запись',async()=>{await put(st('Б',{share:ALLW()}));const d=dA(1);
 const i=Jt(await mcp(B.mcp,'log_intimacy',{entries:[{date:d,type:'sex',time:'22:30:00'},{date:d,type:'solo',time:'поздно'}]}));assert.equal(i.added,2,JSON.stringify(i));assert.ok(/time/.test(i.skipped_why.join()));assert.ok(!errT(await mcp(B.mcp,'log_food',{date:d,name:'Суп',kcal:100,time:'13:30:00'})));
 assert.ok(!errT(await mcp(B.mcp,'log_workout',{date:d,minutes:30,hr_avg:0,hr_max:0})));assert.ok(!errT(await mcp(B.mcp,'add_measurement',{date:d,weight:80,fat:0,waist:0})));const s=await getS();assert.deepEqual(s.life.intim.map(x=>x.t).sort(),['','22:30']);assert.equal(s.food.days[d].items[0].t,'13:30');assert.equal(s.hist[0].hrAvg,undefined);const m=s.meas.find(x=>x.date===d);assert.ok(m.weight===80&&!('fat' in m)&&!('waist' in m));
 const no=Jt(await mcp(B.mcp,'log_intimacy',{entries:[{date:'вчера'}]}));assert.equal(no.ok,false);assert.ok(no.skipped_why.length)});
await t('6.28: ИИ возвращает прочитанное целиком: настройки, комплекс, своё упражнение принимаются',async()=>{
 const all={rest:90,bikeModes:{bike:'int'},bikeWarm:true,bikeWarmMin:10,coach:{hr:false,zone:'own',lo:110,hi:140,every:300,ok:true,pct:true,step:25},pip:true,pipA:30,pipKind:'float',skl:true,sklSt:{on:['pushup'],m:{pushup:2}},care:{dl:{wk:dA(3),last:'',no:dA(3)},pz:[{f:dA(9),t:null,why:'sick',rem:1,soft:0}],njNo:1},duck:'',m3dSex:'f',camDelay:20,camFace:'user',vc:false,voice:true,rem:{food:{on:true,hint:false,late:0,t:[]},water:{on:true,every:180,from:'09:00',to:'21:00'},weigh:{on:true,wd:0,time:'08:00'},mood:{on:false,time:'21:00'}},remind:{on:true,time:'18:00'},mode:'auto',theme:'light',hrLine:true,font:'',goalWeight:null,hgoals:{kcal:500,steps:8000,min:30},favN:99,nut:true,fast:{on:true,h:12,s:'12:00'},foodAdapt:'off',mods:{mood:true,cycle:true,intim:false,cycleAsked:true,partner:false},cyc:{wo:true,food:false,weight:true,fc:false,mode:'preg',due:dA(-90),birth:dA(300),bf:true},intimKcal:true,hrDevice:'AA:BB',hrName:'Polar "H10"',scaleName:'Весы',hrBg:true,hrDay:false};
 const sets=['set_wo','set_cam','set_voice','set_rem','set_look','set_prof','set_food','set_life','set_dev'],share={...ALLW(),...Object.fromEntries(sets.flatMap(k=>[[k,true],['w_'+k,true]]))};
 /* каждое значение, которое ставят экраны настроек, проходит проверку и само по себе */
 for(const k in all)if(!['hrName'].includes(k))assert.doesNotThrow(()=>setting(k,all[k],undefined),k);
 await put(st('Б',{share,settings:clone({...all,cyc:{...all.cyc,future:'новое поле'}}),custom:[{id:'u1',n:'Моя тяга',custom:true,t:'strength',k:'reps',eq:['db'],m:['lats'],m2:['biceps'],lv:2,p:'row',tips:['а'],bad:[],one:true}],cx:[{id:'c1',name:'А',items:[{ex:'squat',sets:3,reps:10,w:20,rest:60,ss:'a'},{ex:'bench',sets:3,reps:8,w:20,rest:60,ss:'a'}],circ:1,circR:90}],week:{0:'c1'}}));
 const G1=Jt(await mcp(B.mcp,'get_app_settings')).settings,r=Jt(await mcp(B.mcp,'set_app_settings',{settings:G1}));assert.ok(!r.rejected,JSON.stringify(r.rejected));
 const w=Jt(await mcp(B.mcp,'set_app_settings',{settings:{cyc:{...G1.cyc,wo:false},favN:99}}));assert.ok(!w.rejected,JSON.stringify(w.rejected));let s=await getS();assert.deepEqual(s.settings.cyc,{...all.cyc,wo:false,future:'новое поле'});assert.equal(s.settings.favN,99);assert.ok(Jt(await mcp(B.mcp,'set_app_settings',{settings:{cyc:{fc:'да'}}})).rejected);
 const c=Jt(await mcp(B.mcp,'get_overview')).complexes[0];c.items[0].reps=12;assert.ok(!errT(await mcp(B.mcp,'save_complex',c)));const e=Jt(await mcp(B.mcp,'list_exercises',{mine:true}))[0];const er=errT(await mcp(B.mcp,'save_exercise',{...e,level:3}));assert.ok(!er,er);s=await getS();assert.equal(s.cx[0].items[0].reps,12);assert.equal(s.custom[0].lv,3);assert.equal(s.custom[0].t,'strength')});
await t('6.28: позиция «на порцию» от ИИ: вес или калории на 100 г пересчитывают остальное, порция не меняется',async()=>{const pie=()=>({id:'r1',n:'Пирог тест',k:390,p:18,f:9,c:60,g:100,fb:3,auto:1}),set=x=>put(st('Б',{share:ALLW(),food:{days:{},ref:[pie()],star:[{id:'s',t:'p',n:'Пирог тест',k:390,p:18,f:9,c:60,g:100}],...x}})),ref=async()=>(await getS()).food.ref[0],per=r=>[r.k,r.p,r.f,r.c].map(x=>Math.round(x*r.g/100));
 await set();const R=Jt(await mcp(B.mcp,'get_food_reference'));assert.equal(R.my_items[0].kcal_per_serving,390);assert.ok(!('kcal_100' in R.my_items[0])&&R.favorites[0].kcal_per_serving===390);
 await mcp(B.mcp,'save_food_item',{name:'Пирог тест',portion_g:300});let r=await ref();assert.equal(r.auto,undefined);assert.equal(r.g,300);assert.equal(r.k,130);assert.deepEqual(per(r),[390,18,9,60]);assert.equal(r.fb,1);
 await set();await mcp(B.mcp,'save_food_item',{name:'пирог тест',kcal_100:260});r=await ref();assert.deepEqual([r.k,r.g,r.auto],[260,150,undefined]);assert.deepEqual(per(r),[390,18,9,60]);
 await set();assert.match(errT(await mcp(B.mcp,'save_food_item',{name:'Пирог тест',protein_100:5})),/portion_g/);const k=Jt(await mcp(B.mcp,'save_food_item',{name:'Пирог тест',kind:'dish'}));assert.equal(k.item.kcal_per_serving,390);r=await ref();assert.deepEqual([r.k,r.auto,r.kind],[390,1,'d'])});
await t('6.28: ответы ИИ небольшие: краткая библиотека, поиск, мышцы по-русски, история страницами',async()=>{
 const hist=Array.from({length:365},(_,i)=>({id:'h'+i,ts:Date.now()-(365-i)*864e5,date:dA(365-i),title:'Силовая '+i,dur:3000,ex:Array.from({length:7},()=>({id:'squat',kind:'reps',sets:Array.from({length:4},()=>({reps:12,w:40,done:true})),full:true}))}));const days=Object.fromEntries(hist.map(h=>[h.date,diary(.0001)['2019-01-01']]));
 await put(st('Б',{share:ALLW(),hist,food:{days},himp:{days:Object.fromEntries(Array.from({length:1000},(_,i)=>[dA(1000-i),{st:5000+i,sl:400,rh:60,ha:70,hn:50,hx:150,kc:2000,mn:30,km:4}])),wo:[]}}));const size=r=>Buffer.byteLength(r.body.result.content[0].text);
 let r=await mcp(B.mcp,'list_exercises');assert.ok(size(r)<60000,'библиотека '+size(r));const full=Jt(r);assert.ok(full.length>400&&full.every(e=>e.id&&e.name));
 for(const muscle of ['Грудь','грудь','chest']){r=await mcp(B.mcp,'list_exercises',{muscle});assert.ok(Jt(r).length>10&&Jt(r)[0].equipment,muscle)}assert.match(errT(await mcp(B.mcp,'list_exercises',{muscle:'нос'})),/chest/);assert.ok(Jt(await mcp(B.mcp,'list_exercises',{search:'присед'})).every(e=>/присед/i.test(e.name))&&Jt(await mcp(B.mcp,'list_exercises',{search:'присед'})).length);
 for(const[tool,list,args]of[['get_history','workouts',{days:3650}],['get_nutrition','days',{days:3650}],['get_health_history','by_day',{}]]){const seen=[];let to,n=0;do{r=await mcp(B.mcp,tool,to?{...args,to}:args);assert.ok(size(r)<80000,tool+' '+size(r));const o=Jt(r),L=Array.isArray(o)?o:o[list];seen.unshift(...L.map(x=>x.date));to=o.next_to;n++}while(to&&n<60);assert.ok(n>1,tool+' без страниц');assert.equal(new Set(seen).size,seen.length,tool+': повторы');assert.equal(seen.length,{get_history:365,get_nutrition:365,get_health_history:1000}[tool],tool);assert.deepEqual(seen,[...seen].sort())}
 assert.ok(Array.isArray(Jt(await mcp(B.mcp,'get_history',{days:14}))),'короткая история прежнего вида')});
await t('6.28: травмы и фото тела без галочки не отдаются, список инструментов совпадает с работающими',async()=>{const ph=[{date:dA(1),pose:'front',data:'data:image/jpeg;base64,/9j/AA'}],med={limits:['knee'],note:'колено'};
 await put(st('Б',{photos:ph,med,share:{}}));let o=await mcp(B.mcp,'get_overview');assert.ok(!/knee|колено/.test(o.body.result.content[0].text));assert.ok(Jt(o).hidden_by_user.includes('med'));assert.ok(errT(await mcp(B.mcp,'get_progress_photos')));
 await put(st('Б',{photos:ph,med,share:{med:true,photos:true,plan:true,w_plan:true},cx:[{id:'c1',name:'А',items:[]}],week:{1:'c1'}}));o=await mcp(B.mcp,'get_overview');assert.deepEqual(Jt(o).injuries_and_conditions.limits,['knee']);assert.ok((await mcp(B.mcp,'get_progress_photos')).body.result.content.some(c=>c.type==='image'));
 assert.ok(Jt(await mcp(B.mcp,'set_coach_note',{text:'Молодец'})).ok);assert.ok(Jt(await mcp(B.mcp,'delete_complex',{id:'c1'})).ok);const s=await getS();assert.equal(s.coachNote.text,'Молодец');assert.equal(s.cx.length,0);assert.equal(s.week[1],null);assert.ok(errT(await mcp(B.mcp,'delete_complex',{id:'c1'})));
 const L=(await call('/mcp/'+B.mcp,{method:'POST',body:{jsonrpc:'2.0',id:1,method:'tools/list'}})).body.result.tools;assert.equal(new Set(L.map(x=>x.name)).size,L.length);assert.ok(L.length>20);for(const x of L){const e=errT(await mcp(B.mcp,x.name,{}));assert.ok(!/Неизвестный инструмент|нет проверки полей|is not|undefined/.test(e),x.name+': '+e)}
 for(const k of Object.keys(ARGS))assert.ok(L.some(x=>x.name===k)||['log_mood','log_cycle_periods','log_intimacy','set_app_settings'].includes(k),k+' нет в списке')});
await t('смена MCP-адреса, выход, удаление аккаунта',async()=>{const r=(await call('/api/mcp/rotate',{method:'POST',token:A.token})).body;assert.equal((await mcp(A.mcp,'get_overview')).status,401);assert.equal((await mcp(r.mcp,'get_overview')).status,200);
 assert.equal((await call('/api/auth/logout',{method:'POST',token:B.token})).status,200);assert.equal((await call('/api/state',{token:B.token})).status,401);
 assert.equal((await call('/api/account',{method:'DELETE',token:A.token})).status,200);assert.equal((await call('/api/state',{token:A.token})).status,401);for(const x of ['state','state_hist','ai_edits','ai_info','users','sessions','session_info'])assert.equal(T.rows('SELECT * FROM '+x).filter(r=>/^(u:)?111(:th)?$/.test(r.sub||r.sid||r.id||'')).length,0,x);assert.ok(T.n('state',"id IN ('u:222','main')")===2)});
console.log(n+' из '+tot);
