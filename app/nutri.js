/* ===== NookFit 5.82, набор «Питание точнее» (Rufat 23.12): клетчатка, сахар и соль в дневнике еды и таймер голодания.
   Оба блока выключены, пока их не включат: Настройки → «Питание» (S.settings.nut, S.settings.fast).
   Клетчатка, сахар и соль — свойства позиции справочника на 100 г (fb, sg, sl); в записи они не вводятся и считаются
   из справочника по количеству. Общая база: nutdb.js. Итог дня кладётся в день (x.nx), чтобы его видел сервер и ИИ.
   Голодание считается само по времени записей еды: кнопок «старт» и «стоп» нет. ===== */
const NUT={fb:['🌾','Клетчатка','г','#7aa93c',0],sg:['🍬','Сахар','г','#e4589b',2],sl:['🧂','Соль','г','#5a9bd5',2]};
const NUT_K=['fb','sg','sl'];
const nutOn=()=>S.settings.nut===true;
const nutR=(k,v)=>k==='sl'?Math.round(v*100)/100:Math.round(v*10)/10;
/* число для показа: до 10 с одним знаком, дальше целое */
const nutFm=(k,v)=>NUT[k]?num(v<10?Math.round(v*10)/10:Math.round(v)):'';
const NUT_BASE=new Map();
NUT_DB.split('\n').forEach(l=>{const a=l.split('|');if(a.length>3)NUT_BASE.set(fnorm(a[0]),{fb:+a[1],sg:+a[2],sl:+a[3]})});
if(typeof FOOD_DB!=='undefined')FOOD_DB.forEach(x=>{const v=NUT_BASE.get(fnorm(x.n));if(v)Object.assign(x,v)});
/* значения позиции на 100 г: свои из справочника, иначе рецепт по продуктам, иначе общая база. null = неизвестно */
let NUT_C=null,NUT_R;/* NUT_R: по какому справочнику собрано. Приём данных с сервера и копии меняют список целиком, без save() и merge() */
function nutRef(name,dep){const key=fnorm(name||'');if(!key)return null;{const L=(S.food||{}).ref;if(!NUT_C||NUT_R!==L){NUT_C=new Map();NUT_R=L}}if(NUT_C.has(key))return NUT_C.get(key);
 const my=((S.food||{}).ref||[]).find(x=>fnorm(x.n)===key),base=NUT_BASE.get(key)||null;const o={fb:null,sg:null,sl:null};let any=false;
 let rc=null;if(my&&Array.isArray(my.rc)&&my.rc.length&&(dep||0)<3){const out=+my.out||my.rc.reduce((a,q)=>a+(+q.g||0),0);if(out>0){rc={};NUT_K.forEach(k=>{let s=0,n=0;my.rc.forEach(q=>{const v=nutRef(q.n,(dep||0)+1);if(v&&v[k]!=null){s+=v[k]*(+q.g||0)/100;n++}});if(n)rc[k]=nutR(k,s/out*100)})}}
 NUT_K.forEach(k=>{const v=my&&my[k]!=null&&my[k]!==''?+my[k]:rc&&rc[k]!=null?rc[k]:base?base[k]:null;if(v!=null&&v>=0){o[k]=v;any=true}});
 const r=any?o:null;if(!dep)NUT_C.set(key,r);return r}
/* клетчатка, сахар и соль одной записи дневника, в граммах; un = данных нет */
function nutOf(i){const o={fb:null,sg:null,sl:null,un:false};if(!i)return o;
 if(i.fb!=null||i.sg!=null||i.sl!=null){NUT_K.forEach(k=>{if(i[k]!=null)o[k]=+i[k]||0});return o}
 const R=nutRef(i.n),my=R?((S.food||{}).ref||[]).find(x=>fnorm(x.n)===fnorm(i.n)):null,m=i.g>0?i.g/100:my&&my.auto&&i.q>0?i.q:null;
 if(R&&m!=null){NUT_K.forEach(k=>{if(R[k]!=null)o[k]=R[k]*m})}
 else if((+i.kcal||0)<=5){o.fb=o.sg=o.sl=0}/* вода и чай без калорий */
 else o.un=true;
 if(o.sg!=null&&i.c!=null&&i.g>0&&o.sg>(+i.c||0)+1)o.sg=+i.c||0;/* сахара не бывает больше, чем углеводов в записи */
 return o}
function nutSum(d){const x=((S.food||{}).days||{})[d||today()];const r={fb:0,sg:0,sl:0,un:0,n:0};if(!x||!x.items)return r;
 x.items.forEach(i=>{const v=nutOf(i);r.n++;if(v.un)r.un++;NUT_K.forEach(k=>{if(v[k]!=null)r[k]+=v[k]})});NUT_K.forEach(k=>r[k]=nutR(k,r[k]));
 /* итог дня рядом с записями: так его видят сервер и ИИ */
 try{if(r.n){const o=x.nx;if(!o||o.fb!==r.fb||o.sg!==r.sg||o.sl!==r.sl||o.un!==r.un)x.nx={fb:r.fb,sg:r.sg,sl:r.sl,un:r.un}}}catch(e){}
 return r}
/* нормы: клетчатка 14 г на 1000 ккал (не меньше 20), сахар как на упаковках (90 г на 2000 ккал, все сахара), соль 5 г (ВОЗ) */
function nutGoals(kcal){const K=kcal||2000;return{fb:Math.min(40,Math.max(20,Math.round(K*14/1000))),sg:Math.round(K*.18/4/5)*5,sl:5}}
{const fs0=foodSum;foodSum=function(d){const r=fs0.apply(this,arguments);if(nutOn())try{const n=nutSum(d);r.fb=n.fb;r.sg=n.sg;r.sl=n.sl;r.un=n.un}catch(e){}return r}}
{const fg0=foodGoals;foodGoals=function(){const g=fg0.apply(this,arguments);if(nutOn())Object.assign(g,nutGoals(g.kcal));return g}}
{const sv=window.save;if(typeof sv==='function')window.save=function(){NUT_C=null;return sv.apply(this,arguments)}}
{const mg=merge;merge=function(){NUT_C=null;return mg.apply(this,arguments)}}
const nutSync=()=>{NUT_K.forEach(k=>{if(nutOn())FN[k]=NUT[k];else delete FN[k]});if(!FN[FNK])FNK='kcal'};

/* ---------- плитки на «Сегодня» и карточка в «Анализе» ---------- */
function nutState(k,v,g){if(NUT[k][4])return v>g*1.08?'over':'ok';return v>=g*.85?'ok':normFinal(FD)?'low':'open'}
function nutTile(k,v,g){const M=NUT[k],st=nutState(k,v,g),col=st==='over'?NORM_C.over:M[3],pc=Math.min(100,g?v/g*100:0);
 return`<button class="tl nutl" data-fnut="${k}" style="--c:${M[3]};grid-column:auto;text-align:left;padding:10px;cursor:pointer;font:inherit;color:var(--tx)"><span style="font-size:12px;color:var(--mut);display:block;white-space:nowrap">${M[0]} ${M[1]}</span><b style="font-size:19px;display:block;margin-top:4px">${nutFm(k,v)}<small> из ${g} г</small></b><div class="bar" style="height:6px;border-radius:3px;margin-top:6px;background:color-mix(in srgb,var(--c) 18%,var(--card2))"><i style="width:${pc}%;background:${col}"></i></div><span style="font-size:11px;margin-top:4px;color:${st==='over'?'var(--warn)':'var(--mut)'}">${M[4]?(st==='over'?'перебор':'не больше'):(v>=g?'норма ✓':'не меньше')}</span></button>`}
function nutTodayHtml(){const s=foodSum(FD),g=foodGoals();return`<div id="nutBox"><div class="tlg" style="grid-template-columns:repeat(3,1fr);margin-top:8px">${NUT_K.map(k=>nutTile(k,s[k]||0,g[k])).join('')}</div>${s.un?`<button class="lnk" id="nutMiss" style="display:block;margin:8px auto 0">Нет данных у ${s.un} ${plur(s.un,'записи','записей','записей')}: заполнить ›</button>`:''}</div>`}
function nutAnalHtml(){const g=foodGoals(),D=[];const e0=new Date((FA.end||today())+'T12:00').getTime();for(let i=FA.per-1;i>=0;i--){const d=ds(new Date(e0-i*864e5)),s=foodSum(d);if(s.n&&s.kcal>=800)D.push(s)}
 if(!D.length)return'';const avg=k=>D.reduce((a,q)=>a+(q[k]||0),0)/D.length,ok=k=>D.filter(q=>NUT[k][4]?(q[k]||0)<=g[k]*1.08:(q[k]||0)>=g[k]*.85).length;
 return`<div class="card" id="nutAnal" style="margin-top:10px"><h3 style="margin:0 0 2px">Клетчатка, сахар, соль</h3><div class="mut xs">в среднем за дни с полной записью: ${D.length}</div><div class="tlg" style="grid-template-columns:repeat(3,1fr)">${NUT_K.map(k=>{const M=NUT[k],v=avg(k),bad=NUT[k][4]?v>g[k]*1.08:v<g[k]*.85;return`<button class="tl" data-fnut="${k}" style="--c:${M[3]};grid-column:auto;text-align:left;padding:10px;cursor:pointer;font:inherit;color:var(--tx)"><span style="font-size:12px;color:var(--mut);display:block;white-space:nowrap">${M[0]} ${M[1]}</span><b style="font-size:19px;display:block;margin-top:4px;${bad?'color:var(--warn)':''}">${nutFm(k,v)}<small> г</small></b><span style="font-size:11px">${M[4]?'до':'от'} ${g[k]} г · в норме ${ok(k)} из ${D.length}</span></button>`}).join('')}</div></div>`}
/* записи дня без данных: список позиций, нажатие открывает правку в справочнике */
function nutMissSheet(){const x=foodDay(FD),N=[...new Set(x.items.filter(i=>nutOf(i).un).map(i=>i.n))];
 sheet(`<h2>Нет данных</h2><div class="mut sm">У этих позиций в справочнике не указаны клетчатка, сахар и соль, поэтому в сумму дня они не попали. Впиши значения с упаковки или попроси свой ИИ заполнить справочник.</div><div class="list" style="margin-top:8px">${N.map(n=>`<div class="row" data-nme="${esc(n)}" role="button" style="cursor:pointer"><span class="sp"><b>${esc(n)}</b></span><span class="lnk">Заполнить ›</span></div>`).join('')}</div><button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`,el=>{
  el.onclick=e=>{const b=e.target.closest('[data-nme]');if(!b)return;const n=b.dataset.nme;if(!refGet(n)){const it=x.items.find(i=>i.n===n),R=recRefOf(it);if(R){const L=refState();L.unshift({id:uid(),n:R.n,k:R.k,p:R.p,f:R.f||0,c:R.c||0,g:R.g||100,kind:R.kind,auto:R.auto?1:undefined,ts:Date.now()});save()}}refEdit(n,()=>{closeSheet();renderFood()})}})}
{const rf=renderFood;renderFood=function(){nutSync();const r=rf.apply(this,arguments);try{const E=$('food');
 if(nutOn()&&FT==='today'){const g=E.querySelector('[data-blk=goal]');if(g&&!E.querySelector('#nutBox'))g.insertAdjacentHTML('beforeend',nutTodayHtml())}
 if(nutOn()&&FT==='anal'&&!E.querySelector('#nutAnal')){const c=[...E.querySelectorAll('.card')].pop();const h=nutAnalHtml();if(c&&h&&E.querySelector('.fabar'))c.insertAdjacentHTML('afterend',h)}
 fastDraw()}catch(e){}return r}}
$('food').addEventListener('click',e=>{if(e.target.closest('#nutMiss'))nutMissSheet();else if(e.target.closest('#fastCard'))fastSheet()});

/* ---------- подробный экран показателя ---------- */
{const st0=fnStat;fnStat=function(k,v,g){if(!NUT[k])return st0.apply(this,arguments);if(!(v>0))return['нет записей','var(--mut)'];const s=nutState(k,v,g);return s==='over'?['перебор','var(--warn)']:s==='low'?['недостаточно',NORM_C.low]:s==='open'?['день идёт',NORM_C.open]:[NUT[k][4]?'в норме':'норма выполнена',NORM_C.ok]}}
{const t0=fnTips;fnTips=function(k,v,g,s){if(!NUT[k])return t0.apply(this,arguments);const left=Math.round(g-v),T=[];
 if(k==='fb'){T.push(left>3?`Не хватает ${left} г клетчатки. Она держит сытость и помогает кишечнику: добавь овощи, бобовые, цельнозерновой хлеб или ягоды.`:'Клетчатки достаточно.');T.push('Норма: 14 г на каждую 1000 ккал. Прибавляй постепенно и пей больше воды.')}
 else if(k==='sg'){T.push(v>g*1.08?`Сахара больше нормы на ${-left} г. Чаще всего это сладкие напитки, соки и выпечка.`:'Сахар в пределах нормы.');T.push('Здесь считаются все сахара, как на упаковке: и добавленный, и из фруктов и молока. Норма: 90 г на 2000 ккал.')}
 else{T.push(v>g*1.08?`Соли больше нормы на ${num(Math.round((v-g)*10)/10)} г. Много её в колбасах, сыре, соусах, хлебе и готовой еде.`:'Соль в пределах нормы.');T.push('Норма ВОЗ: не больше 5 г в день, это чайная ложка. У готовых блюд соль в базе оценена как обычная домашняя посолка.')}
 if(s&&s.un)T.push(`У ${s.un} ${plur(s.un,'записи','записей','записей')} за день данных нет: настоящая цифра выше. Заполни эти позиции в справочнике.`);return T}}
{const r0=fnRich;fnRich=function(k){if(k==='fb'&&typeof FOOD_DB!=='undefined')return FOOD_DB.filter(x=>x.fb>=2.5&&x.k<400&&x.g>=50).sort((a,b)=>b.fb*b.g-a.fb*a.g).slice(0,8);if(NUT[k])return[];return r0.apply(this,arguments)}}
{const rn=renderFnut;renderFnut=function(){nutSync();const r=rn.apply(this,arguments);try{if(NUT[FNK]&&$('fnut').classList.contains('on')){const b=$('fnut').querySelector('#fnGoal');if(b)b.parentNode.innerHTML=`<span class="sp mut sm">${FNK==='fb'?'Норма считается от твоей нормы калорий.':FNK==='sg'?'Предел считается от твоей нормы калорий.':'Предел одинаков для взрослых.'} Значения берутся из справочника.</span>`;
 const h=[...$('fnut').querySelectorAll('.mut.sm')].find(q=>/Источники углеводов/.test(q.textContent));if(h&&FNK==='fb')h.textContent='Чем добрать клетчатку (в 100 г)'}}catch(e){}return r}}

const nutLine=v=>v?NUT_K.map(k=>NUT[k][1].toLowerCase()+' '+(v[k]!=null?num(v[k])+' г':'нет данных')).join(' · '):'Клетчатка, сахар и соль не указаны: нажми «Изменить».';
/* ---------- справочник: три поля на 100 г; запись еды: строка только для чтения ---------- */
{const re0=refEdit;refEdit=function(name,next){re0.apply(this,arguments);if(!nutOn())return;try{const el=$('sheetIn'),C=el.querySelector('#reC');if(!C||el.querySelector('#reNut'))return;const x=name?refGet(name):null,v=x?nutRef(x.n):null,val=k=>v&&v[k]!=null?v[k]:'';
 C.closest('.grid3,.grid2').insertAdjacentHTML('afterend',`<div class="grid3" id="reNut">${[['fb','reFb','Клетчатка, г'],['sg','reSg','Сахар, г'],['sl','reSl','Соль, г']].map(q=>`<div><label class="f">${q[2]}</label><input id="${q[1]}" type="number" inputmode="decimal" value="${val(q[0])}" placeholder="нет"></div>`).join('')}</div><div class="mut xs" style="margin-top:4px">Тоже на 100 г (мл), с упаковки. Пустое поле: данных нет.</div>`);
 const ok=el.querySelector('#reOk');if(!ok)return;const h=ok.onclick;ok.onclick=function(){const V={};[['fb','#reFb'],['sg','#reSg'],['sl','#reSl']].forEach(q=>{const s=String(el.querySelector(q[1]).value||'').replace(',','.').trim();V[q[0]]=s===''||!(parseFloat(s)>=0)?null:nutR(q[0],Math.min(100,parseFloat(s)))});
  const r=h.apply(this,arguments);if(r){let ch=false;NUT_K.forEach(k=>{if(V[k]==null){if(k in r){delete r[k];ch=true}}else if(r[k]!==V[k]){r[k]=V[k];ch=true}});if(ch){r.ts=Date.now();save();/* окна, открытые сохранением, уже нарисованы со старыми значениями */try{const o=$('sheetIn').querySelector('#rcNut');if(o)o.textContent=nutLine(nutRef(r.n));else if($('recNut'))$('sheetIn').dispatchEvent(new Event('input'));if($('food').offsetParent)renderFood()}catch(e){}}}return r}}catch(e){}}}
{const rc0=refCard;refCard=function(name){rc0.apply(this,arguments);if(!nutOn())return;try{const el=$('sheetIn'),x=refGet(name);if(!x||!el.querySelector('#rcAdd')||el.querySelector('#rcNut'))return;const v=nutRef(x.n),c=[...el.querySelectorAll('.card')].find(q=>/^На 100/.test((q.querySelector('h3')||{}).textContent||''));if(!c)return;
 c.insertAdjacentHTML('beforeend',`<div class="mut xs" id="rcNut" style="margin-top:6px">${nutLine(v)}</div>`)}catch(e){}}}
{const fe0=foodEdit;foodEdit=function(k,pre){const r=fe0.apply(this,arguments);if(!nutOn())return r;try{const el=$('sheetIn'),S0=el.querySelector('#recSum');if(!S0||el.querySelector('#recNut'))return r;/* считаем той же записью, что сохранится (el._rec): у записей ИИ клетчатка, сахар и соль свои */
 S0.insertAdjacentHTML('afterend','<div class="mut xs" id="recNut" style="text-align:center;margin-top:6px"></div>');
 const draw=()=>{const o=el.querySelector('#recNut');if(!o)return;const v=nutOf(el._rec&&el._rec());if(v.un||NUT_K.every(q=>v[q]==null)){o.textContent='клетчатка, сахар, соль: в справочнике не указаны';return}
  o.textContent=NUT_K.map(q=>NUT[q][1].toLowerCase()+' '+(v[q]!=null?nutFm(q,v[q])+' г':'—')).join(' · ')};draw();
 el.addEventListener('input',draw);el.addEventListener('click',()=>setTimeout(draw,0))}catch(e){}return r}}

/* ---------- голодание: окно еды и часы без еды по времени записей ---------- */
const FAST_H=[[12,'12:12','мягко'],[14,'14:10','легко'],[16,'16:8','обычно'],[18,'18:6','строго']];
function fastSet(){const f=S.settings.fast||{};return{on:f.on===true,h:[12,14,16,18].includes(f.h)?f.h:16,s:/^\d\d:\d\d$/.test(f.s||'')?f.s:'12:00'}}
/* при беременности, кормлении и до 18 лет голодание не показываем */
function fastBan(){try{if(typeof cycMode==='function'&&cycMode())return'в режиме беременности и после родов недоступно';if(S.profile.age>0&&S.profile.age<18)return'до 18 лет недоступно'}catch(e){}return''}
const fastOn=()=>fastSet().on&&!fastBan();
const fastMin=t=>{const a=String(t).split(':');return(+a[0]||0)*60+(+a[1]||0)};
const fastHm=m=>{m=Math.max(0,Math.round(m));const h=Math.floor(m/60),r=m%60;return h?(h+' ч'+(r?' '+r+' мин':'')):r+' мин'};
const fastClock=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
/* приёмы с калориями и временем за день, минуты от полуночи */
function fastEats(d){const x=((S.food||{}).days||{})[d];return x&&x.items?x.items.filter(i=>(+i.kcal||0)>5).map(i=>foodItT(i)).filter(Boolean).map(fastMin).sort((a,b)=>a-b):[]}
/* сколько минут без еды к этому моменту; null, если за три дня записей со временем нет */
function fastSince(now){now=now||new Date();const nm=now.getHours()*60+now.getMinutes();for(let i=0;i<3;i++){const d=ds(new Date(now.getTime()-i*864e5));let L=fastEats(d);if(!i)L=L.filter(m=>m<=nm);if(L.length)return i*1440+nm-L[L.length-1]}return null}
/* голодание, закончившееся в этот день, в минутах. Граница между «вчера» и «сегодня» не полночь, а середина голодания перед началом окна:
   в окне 18:00–02:00 еда в 01:00 относится ко вчерашнему окну, как и перекус в 00:20 после ужина */
function fastDay(d){const F=fastSet(),mid=fastMin(F.s)-F.h*30,L=[-2,-1,0,1].flatMap(n=>fastEats(fxD(d,n)).map(m=>m+n*1440)),a=L.filter(m=>m>=mid&&m<mid+1440)[0],p=L.filter(m=>m<mid&&m>=mid-1440).pop();return a!=null&&p!=null?a-p:null}
function fastNow(now){now=now||new Date();const F=fastSet(),nm=now.getHours()*60+now.getMinutes(),s=fastMin(F.s),len=(24-F.h)*60,pos=((nm-s)%1440+1440)%1440,inW=pos<len,since=fastSince(now);
 const out=fastEats(ds(now)).filter(m=>((m-s)%1440+1440)%1440>=len);
 return{F,inW,since,left:inW?len-pos:1440-pos,end:fastClock(s+len),start:F.s,done:since!=null&&since>=F.h*60,out}}
function fastCardHtml(){const N=fastNow(),F=N.F,C=175.9,col=N.inW?'#35c26b':'#8b6cf0',pc=N.inW?1-N.left/((24-F.h)*60):Math.min(1,(N.since||0)/(F.h*60));
 const t1=N.inW?`Окно еды до ${N.end}`:N.done?`Голодание: ${F.h} ч выдержано ✓`:'Голодание',t2=N.inW?`осталось ${fastHm(N.left)}`+(N.since!=null?` · без еды ${fastHm(N.since)}`:''):(N.since!=null?`без еды ${fastHm(N.since)} из ${F.h} ч`:'запиши еду со временем, и пойдёт отсчёт')+` · окно в ${N.start}`;
 return`<button class="card" id="fastCard" data-blk="fast" data-bn="Голодание" style="--c:${col};display:flex;align-items:center;width:100%;text-align:left;color:var(--tx);font:inherit;cursor:pointer;background:color-mix(in srgb,var(--c) 9%,var(--card))"><svg width="64" height="64" viewBox="0 0 64 64" style="flex:none"><circle cx="32" cy="32" r="28" stroke="rgba(128,128,128,.18)" stroke-width="7" fill="none"/><circle cx="32" cy="32" r="28" stroke="${col}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${(C*(1-pc)).toFixed(1)}" transform="rotate(-90 32 32)"/><text x="32" y="38" text-anchor="middle" font-size="17">${N.inW?'🍽':'⏳'}</text></svg>
 <div class="sp" style="margin-left:12px"><b style="font-size:17px;display:block">${t1}</b><div class="mut sm" style="margin-top:2px">${t2}</div>${N.out.length?`<div class="xs" style="margin-top:2px;color:var(--warn)">сегодня еда вне окна: ${N.out.map(fastClock).join(', ')}</div>`:''}</div><span class="mut">›</span></button>`}
function fastDraw(){const E=$('food'),old=E.querySelector('#fastCard');if(!fastOn()||FT!=='today'||FD!==today()){if(old)old.remove();return}
 if(old){old.outerHTML=fastCardHtml();return}const g=E.querySelector('[data-blk=goal]');if(g){g.insertAdjacentHTML('beforebegin',fastCardHtml());if(typeof layApply==='function')layApply('eat')}}
setInterval(()=>{try{if($('food').querySelector('#fastCard')&&!document.hidden)fastDraw()}catch(e){}},60000);
function fastSheet(){const F=fastSet(),N=fastNow(),W=[];for(let i=6;i>=0;i--){const d=fxD(today(),-i);W.push({d,m:fastDay(d)})}const have=W.filter(q=>q.m!=null),okN=have.filter(q=>q.m>=F.h*60).length,mx=Math.max(F.h*60*1.15,...have.map(q=>q.m))||1;
 sheet(`<h2>⏳ Голодание</h2><div class="mut sm">Ешь только в окне еды, остальное время без калорий. Вода, чай и кофе без сахара не в счёт. Отсчёт идёт сам, по времени твоих записей еды.</div>
 <label class="f">Режим</label><div class="tlg" id="fsH" style="grid-template-columns:repeat(4,1fr);gap:6px">${FAST_H.map(q=>`<button class="tl ${F.h===q[0]?'on':''}" data-fsh="${q[0]}" style="--c:#8b6cf0;padding:10px 2px;text-align:center;cursor:pointer;font:inherit;color:var(--tx)"><b style="font-size:17px">${q[1]}</b><span class="xs">${q[2]}</span></button>`).join('')}</div>
 <label class="f">Окно еды начинается</label><div class="row" style="gap:10px"><input id="fsS" type="time" value="${F.s}" style="flex:1;margin:0"><b id="fsE" style="white-space:nowrap">до ${N.end}</b></div>
 <div class="card" style="margin-top:12px"><div class="row"><h3 class="sp" style="margin:0">Неделя</h3><span class="mut sm">${have.length?`выдержано ${okN} из ${have.length}`:'записей пока мало'}</span></div>
  <div class="stp" id="fsW" style="margin-top:10px">${W.map(q=>`<div><i style="height:${q.m!=null?Math.max(6,q.m/mx*100):3}%;${q.m!=null?'background:'+(q.m>=F.h*60?'#35c26b':'#f5c542'):'opacity:.25'}"></i><span>${q.m!=null?Math.floor(q.m/60)+' ч':'—'}</span><span>${DAYN[dow(q.d)]}</span></div>`).join('')}</div>
  <div class="mut xs" style="margin-top:6px">Часы без еды от последнего приёма прошлого окна до первого приёма нового. Зелёный: цель ${F.h} ч выдержана.</div></div>
 <div class="tip" style="margin-top:12px">Не подходит при беременности и кормлении, диабете, расстройствах пищевого поведения и до 18 лет. При болезнях сначала спроси врача. Норма калорий за день остаётся прежней.</div>
 <button class="btn" data-close style="margin-top:14px">Готово</button><button class="lnk danger" id="fsOff" style="display:block;margin:12px auto 0">Выключить голодание</button>`,el=>{
  const put=o=>{S.settings.fast=Object.assign({},fastSet(),o);save();fastDraw()};
  el.querySelector('#fsH').onclick=e=>{const b=e.target.closest('[data-fsh]');if(!b)return;put({h:+b.dataset.fsh});fastSheet()};
  el.querySelector('#fsS').onchange=e=>{if(/^\d\d:\d\d$/.test(e.target.value)){put({s:e.target.value});el.querySelector('#fsE').textContent='до '+fastNow().end}};
  el.querySelector('#fsOff').onclick=()=>{put({on:false});closeSheet();renderFood();toast('Голодание выключено. Вернуть: Настройки → Питание')}})}

/* ---------- настройки: два выключателя в карточке «Питание» ---------- */
{const fc0=foodSetCard;foodSetCard=function(){const h=fc0.apply(this,arguments),ban=fastBan(),row=(k,on,n,d,dis)=>`<div class="srow" style="margin-top:10px"><div class="sp">${n}<div class="mut xs">${d}</div></div><button class="tg ${on?'on':''}" data-ntg="${k}" ${dis?'disabled style="opacity:.4"':''} aria-label="переключить"></button></div>`;
 const add=row('nut',nutOn(),'Клетчатка, сахар, соль','три плитки в «Питании» и поля в справочнике')+row('fast',fastOn(),'Голодание',ban||'окно еды и часы без еды, считается само по записям',!!ban);
 const i=h.lastIndexOf('</div>');return i>=0?h.slice(0,i)+add+h.slice(i):h}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ntg]');if(!b||b.disabled)return;const k=b.dataset.ntg;
 if(k==='nut'){S.settings.nut=!nutOn();toast(nutOn()?'Клетчатка, сахар и соль появились в «Питании»':'Клетчатка, сахар и соль скрыты')}
 else{const F=fastSet();S.settings.fast={on:!F.on,h:F.h,s:F.s};toast(!F.on?'Голодание включено: карточка в «Питании» → «Сегодня»':'Голодание выключено')}
 NUT_C=null;save();try{renderSet()}catch(z){}try{renderFood()}catch(z){}});
