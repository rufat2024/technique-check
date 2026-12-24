/* NookFit 5.35, этап «Удобство»: кнопка «+» быстрого добавления, быстрые окна воды/веса/самочувствия,
   сравнение двух периодов, данные для виджета Android (виджет: app/build/native/NfWidget*.java) */

/* ===== кнопка «+» ===== */
const QA_WATER=250;
function qaFab(){if($('qaFab'))return;const b=document.createElement('button');b.id='qaFab';b.className='qafab';b.setAttribute('aria-label','Быстро добавить');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';b.onclick=()=>qaOpen();document.body.appendChild(b)}
function qaWaterNow(){return Math.round(foodSum(today()).water||0)}
/* 6.18: плитки по группам (пятое поле: tr тренировки, eat питание, hl здоровье); «Недавнее» и нижняя полоска воды убраны по просьбе Rufat 24.12 */
const QA_GRP=[['tr','Тренировки'],['eat','Питание'],['hl','Здоровье']];
function qaTiles(){const m=typeof lifeMods==='function'?lifeMods():{};const T=[
 ['wo','🏋','Тренировка','#5b6cf0','tr'],['cardio','🚴','Кардио','#ef6b5e','tr'],
 ['food','🍽','Еда','#f5683c','eat'],['water','💧','Вода +'+QA_WATER,'#3a9be8','eat'],['scan',BC_I,'Штрихкод','#8b6cf0','eat'],/* 6.24: еда по фото, то же окно, что по кнопке «По фото» на вкладке питания */['snap','📷','По фото','#12a5b8','eat'],
 ['weight','⚖','Вес','#3bb273','hl'],['meas','📏','Замеры','#19b5a5','hl'],m.mood!==false?['mood','😊','Самочувствие','#f5a623','hl']:null,
 ['habit','🌿','Привычки','#35c26b','hl'],m.cycle?['cycle','🌸','Цикл','#ec6ead','hl']:null].filter(Boolean);return T}
function qaHtml(){const T=qaTiles();
 return`<h2 style="margin-bottom:0">Добавить</h2><div id="qaG">${QA_GRP.map(([g,n])=>{const L=T.filter(t=>(t[4]||'hl')===g);return L.length?`<div class="qagr" data-qg="${g}"><div class="mut xs qagh">${n}</div><div class="qag">${L.map(([k,ic,n,c])=>`<button class="qs" data-qa="${k}"><span style="background:${c}">${ic}</span><b>${n}</b></button>`).join('')}</div></div>`:''}).join('')}</div>`}
function qaOpen(){if($('sheet').classList.contains('on')&&$('qaG'))return;sheet(qaHtml(),el=>{
 el.onclick=e=>{const b=e.target.closest('[data-qa]');if(b)qaAction(b.dataset.qa,true)}})}
function qaFood(){FD=today();closeSheet();foodEdit(-1)}
/* вода: одно нажатие, окно не закрывается; сколько уже выпито и «Отменить» показывает всплывающее сообщение */
function qaWater(ml){const keep=FD;FD=today();try{foodWater(ml);wlSum(foodDay(today()))}finally{FD=keep}save();
 if(ml>0){toast('💧 +'+ml+' мл · всего '+litr(qaWaterNow())+' л');const e=$('toast'),u=document.createElement('button');u.id='qaWu';u.textContent='Отменить';u.style.cssText='margin-left:12px;padding:4px 10px;border-radius:10px;border:0;background:rgba(255,255,255,.22);color:inherit;font:inherit;font-weight:700;pointer-events:auto;cursor:pointer';
  u.onclick=ev=>{ev.stopPropagation();qaWater(-ml)};/* нажатия ловит только сама кнопка: полоса сообщения прозрачна для них всегда */e.appendChild(u);clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),5000)}
 else toast('Убрал '+(-ml)+' мл · всего '+litr(qaWaterNow())+' л');try{if(view==='eat')renderFood();else if(view==='sum')renderSum()}catch(e){}nfwPush()}
function qaAction(k,fromSheet){
 if(k==='water'){if(!fromSheet)toast('💧 +'+QA_WATER+' мл');return qaWater(QA_WATER)}
 if(k==='food')return qaFood();
 closeSheet();
 if(k==='weight')return qaWeight();
 if(k==='mood')return qaMood();
 if(k==='meas')return addMeas();
 if(k==='habit')return openHabits();
 if(k==='scan'){FD=today();return fxScan('rec')}
 if(k==='snap'){FD=today();return foodSnapStart()}
 if(k==='cycle')return typeof cyDaySheet==='function'&&cyDaySheet(today());
 if(k==='cardio'){show('home');setTimeout(()=>{const b=$('qsBike');if(b)b.click()},30);return}
 if(k==='wo'){if(S.active){openWorkout();return}/* в ленте мог остаться выбран другой день, а начать просят сегодняшнюю */selDay=dow();show('home');setTimeout(()=>{const q=s=>document.querySelector('#nextBox '+s),D=dpOn(today())[0],b=D&&q('[data-dps="'+D.id+'"]')||q('[data-act=start][data-cx]:not([data-again])');
  if(b)b.click();else toast(woOn(today()).length?'Сегодня ты уже потренировался. Хочешь ещё: выбери комплекс или «На свежие»':!Object.values(S.week).some(Boolean)?'Плана на неделю пока нет: собери его или выбери комплекс':'На сегодня по плану отдых: выбери комплекс или «На свежие»')},30);return}
 if(k==='plus')return qaOpen()}
/* вес: прошлый уже подставлен, поправить кнопками ±0,1 и сохранить */
function qaWeight(){const last=curWeight()||+(S.profile.weight||0)||80;let v=Math.round(last*10)/10;const t=S.meas.find(m=>m.date===today()&&m.weight);
 sheet(`<h2>Вес сегодня</h2><div class="mut sm">${t?'Сегодня уже записано '+num(t.weight)+' кг, сохранение заменит.':'Прошлый: '+num(last)+' кг. Поправь и сохрани.'}</div>
 <div class="qaw"><button class="qwb" data-qw="-1">−1</button><button class="qwb" data-qw="-0.1">−0,1</button><input id="qwV" type="number" inputmode="decimal" step="0.1" aria-label="Вес, кг" value="${v}"><button class="qwb" data-qw="0.1">+0,1</button><button class="qwb" data-qw="1">+1</button></div>
 <button class="btn" id="qwOk" style="margin-top:14px">Сохранить</button><button class="lnk" id="qwAll" style="display:block;margin:12px auto 0">Все замеры ›</button>`,el=>{
 const I=el.querySelector('#qwV');el.onclick=e=>{const b=e.target.closest('[data-qw]');if(b){const c=parseFloat(String(I.value).replace(',','.'))||v;I.value=Math.round((c+ +b.dataset.qw)*10)/10}};
 el.querySelector('#qwAll').onclick=()=>{closeSheet();addMeas()};
 el.querySelector('#qwOk').onclick=async()=>{const x=parseFloat(String(I.value).replace(',','.'));if(!(x>=25&&x<=350)){toast('Введи вес в кг');return}/* резкий скачок от прошлого взвешивания: скорее опечатка, переспрашиваем */{const pm=S.meas.filter(m=>m.weight&&m.date<today()&&m.date>=dAgo(30)).pop(),pw=pm&&pm.weight;if(pw&&Math.abs(x-pw)>=pw*.08&&!window.T_NOASK&&!(await ask('Вес '+num(x)+' кг?<br><span class="mut sm" style="font-weight:400">В прошлый раз было '+num(pw)+' кг, разница '+num(Math.abs(x-pw).toFixed(1))+' кг. Проверь, нет ли опечатки.</span>','Да, записать','Исправить',true)))return}const d=today();let rec=S.meas.find(m=>m.date===d);if(!rec){rec={date:d};S.meas.push(rec);S.meas.sort((a,b)=>a.date<b.date?-1:1)}
  const prev=curWeightBefore(d);rec.weight=Math.round(x*10)/10;/* вписано руками: данные здоровья больше не перезаписывают */if(rec.src)delete rec.src.weight;save();closeSheet();try{render()}catch(e){}const ch=prev?rec.weight-prev:0;toast('⚖ '+num(rec.weight)+' кг'+(prev&&Math.abs(ch)>=.05?' ('+(ch>0?'+':'−')+num(Math.abs(ch).toFixed(1))+')':''));nfwPush()}})}
function curWeightBefore(d){const ws=S.meas.filter(m=>m.weight&&m.date<d);return ws.length?ws[ws.length-1].weight:null}
function qaMood(){sheet(`<h2>Как ты сейчас?</h2><div class="mut sm">Одно нажатие, и готово.</div>${moodChips()}`,el=>{el.addEventListener('click',e=>{if(e.target.closest('[data-mood]'))setTimeout(closeSheet,0)})})}

/* ===== сравнение двух периодов ===== */
let CMP={p:'w',a:null,b:null};
const CMP_P={w:['7 дней',7],m:['30 дней',30],q:['90 дней',90],c:['Свои',0]};
function cmpRanges(){const P=CMP.p;if(P!=='c'){const n=CMP_P[P][1],e=today();return[[dShift(e,-(n-1)),e],[dShift(e,-(2*n-1)),dShift(e,-n)]]}
 if(!CMP.a){const e=today(),s=e.slice(0,8)+'01';const pe=dShift(s,-1),ps=pe.slice(0,8)+'01',/* прошлый месяц за столько же дней: неполный с полным сравнивать нечестно */p2=dShift(ps,cmpDays([s,e]).length-1);CMP.a=[s,e];CMP.b=[ps,p2<pe?p2:pe]}return[CMP.a,CMP.b]}
function cmpDays(r){const out=[];for(let d=r[0];d<=r[1]&&out.length<400;d=dShift(d,1))out.push(d);return out}
/* то, что копится за день: сегодняшнее ещё не всё, в среднее не берём, если есть другие дни */
const CMP_DAY=['steps','min','burn','eat','prot','water'];
/* показатели: среднее за день по дням с данными; тренировки — сумма за период, а если периоды разной длины, то в пересчёте на неделю */
const CMP_M=[
 ['steps','👟','Шаги','#4caf50',1,d=>metVal('steps',d).v,nfm,'в день'],
 ['sleep','🌙','Сон','#7c6cf0',1,d=>metVal('sleep',d).v,v=>fmH(v),'за ночь'],
 ['rest','❤','Пульс покоя','#f0564f',-1,d=>metVal('hr',d).rest||0,v=>Math.round(v)+'','уд/мин'],
 ['min','⏱','Активность','#3a9be8',1,d=>metVal('min',d).v,v=>Math.round(v)+' мин','в день'],
 ['burn','🔥','Расход','#f5683c',1,d=>metVal('kcal',d).v,v=>nfm(v),'ккал в день'],
 ['eat','🍽','Съедено','#f59e0b',0,d=>foodSum(d).kcal,v=>nfm(v),'ккал в день'],
 ['prot','🥩','Белок','#e2557b',1,d=>foodSum(d).p,v=>Math.round(v)+' г','в день'],
 ['water','💧','Вода','#3a9be8',1,d=>foodSum(d).water,v=>litr(v)+' л','в день'],
 ['weight','⚖','Вес','#3bb273',0,d=>{const m=S.meas.find(q=>q.date===d&&q.weight);return m?m.weight:0},v=>num(v.toFixed(1))+' кг','в среднем'],
 ['mood','😊','Самочувствие','#f5a623',1,d=>{const L=(typeof lifeState==='function'?lifeState().mood:[]).filter(x=>x.d===d&&MOODS[x.m]);return L.length?L.reduce((s,x)=>s+MOODS[x.m][2],0)/L.length:0},v=>num(v.toFixed(1))+' из 5','в среднем']];
function cmpWo(r){const L=S.hist.filter(h=>h.date>=r[0]&&h.date<=r[1]&&!woFrag(h));let ton=0,min=0;L.forEach(h=>{try{ton+=recVol(h).v}catch(e){}min+=(h.dur||0)/60});return{n:L.filter(h=>!h.log).length,ton:Math.round(ton),min:Math.round(min)}}
function cmpCalc(){const[A,B]=cmpRanges(),dA=cmpDays(A),dB=cmpDays(B);try{hcArc()}catch(e){}const out=[];
 const goal=S.profile.goal;
 for(const[k,ic,n,c,good,f,fm,u]of CMP_M){const va=[],vb=[];const take=(D,out)=>{let td=0;D.forEach(d=>{let v=0;try{v=+f(d)||0}catch(e){}if(!(v>0))return;if(d===today()&&CMP_DAY.includes(k))td=v;else out.push(v)});if(td&&!out.length)out.push(td)};take(dA,va);take(dB,vb);if(!va.length&&!vb.length)continue;
  const av=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;let g=good;if(k==='weight'||k==='eat')g=goal==='lose'?-1:goal==='muscle'?1:0;out.push({k,ic,n,c,good:g,a:av(va),b:av(vb),na:va.length,nb:vb.length,fm,u})}
 const wa=cmpWo(A),wb=cmpWo(B),pw=dA.length!==dB.length,U=pw?'в среднем за неделю':'за период';if(pw)[[wa,dA],[wb,dB]].forEach(([w,D])=>{for(const q in w)w[q]=w[q]*7/D.length});
 if(wa.n||wb.n||wa.ton||wb.ton){out.unshift({k:'wo',ic:'🏋',n:'Тренировки',c:'#5b6cf0',good:1,a:wa.n,b:wb.n,na:1,nb:1,fm:v=>pw?num(v.toFixed(1)):v+'',u:U},{k:'wmin',ic:'⏳',n:'Время тренировок',c:'#8b6cf0',good:1,a:wa.min,b:wb.min,na:1,nb:1,fm:v=>Math.round(v)+' мин',u:U});if(wa.ton||wb.ton)out.splice(2,0,{k:'ton',ic:'🏆',n:'Поднято',c:'#19b5a5',good:1,a:wa.ton,b:wb.ton,na:1,nb:1,fm:v=>v>=1000?num((v/1000).toFixed(1))+' т':Math.round(v)+' кг',u:U})}
 return{A,B,L:out}}
function cmpTile(x){const has=x.na&&x.nb&&x.b>0;const df=has?(x.a-x.b)/x.b*100:0;const kg=x.k==='weight',dk=x.a-x.b;const st=!has||(kg?Math.abs(dk)<.2:Math.abs(df)<3);const ok=x.good===0?null:(x.good>0)===(df>0);
 const col=st||ok===null?'var(--mut)':ok?'var(--ok)':'var(--warn)';
 return`<div class="pqt" style="--c:${x.c}"><div class="pqh"><i>${x.ic}</i><span>${x.n}</span></div>
 <div class="pqv"><b>${x.na?x.fm(x.a):'—'}</b>${has?`<em class="pqd" style="color:${col}">${st?'≈ так же':(df>0?'▲ +':'▼ −')+(kg?num(+Math.abs(dk).toFixed(1))+' кг':Math.round(Math.abs(df))+'%')}</em>`:''}</div><div class="mut xs">было ${x.nb?x.fm(x.b):'—'} · ${x.u}</div></div>`}
function openCmp(p){if(p)CMP.p=p;if(!$('cmp')){const d=document.createElement('div');d.className='full';d.id='cmp';document.body.appendChild(d);d.addEventListener('click',cmpClick);d.addEventListener('change',cmpChange)}openFull('cmp');renderCmp()}
function renderCmp(){const R=cmpCalc(),[A,B]=[R.A,R.B];const lab=r=>dshort(r[0])+' – '+dshort(r[1]);
 const mv=x=>x.na&&x.nb&&x.b>0&&x.good!==0&&(x.k==='weight'?Math.abs(x.a-x.b)>=.2:Math.abs((x.a-x.b)/x.b)>=.03);const better=R.L.filter(x=>mv(x)&&(x.good>0)===(x.a>x.b)).length,worse=R.L.filter(x=>mv(x)&&(x.good>0)!==(x.a>x.b)).length;
 $('cmp').innerHTML=`<div class="topbar"><button class="ib" id="cmpBack" aria-label="назад">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">Сравнение</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">
 <div class="seg" id="cmpSeg">${Object.entries(CMP_P).map(([k,[n]])=>`<button data-cp="${k}" class="${CMP.p===k?'on':''}">${n}</button>`).join('')}</div>
 ${CMP.p==='c'?`<div class="card pqr"><div><span class="pqdot" style="background:var(--acc)"></span><b>Период 1</b><div class="row" style="gap:6px"><input type="date" data-cr="a0" value="${A[0]}" max="${today()}"><input type="date" data-cr="a1" value="${A[1]}" max="${today()}"></div></div><div style="margin-top:8px"><span class="pqdot" style="background:var(--mut)"></span><b>Период 2</b><div class="row" style="gap:6px"><input type="date" data-cr="b0" value="${B[0]}" max="${today()}"><input type="date" data-cr="b1" value="${B[1]}" max="${today()}"></div></div></div>`
 :`<div class="row sm" style="margin:10px 2px 0;gap:14px"><span><span class="pqdot" style="background:var(--acc)"></span><b>${lab(A)}</b></span><span class="mut">против</span><span><span class="pqdot" style="background:var(--mut)"></span>${lab(B)}</span></div>`}
 ${R.L.length?`<div class="row wrapf" style="gap:6px;margin:10px 2px">${better?`<span class="pill" style="background:rgba(34,197,94,.14);color:#15803d">${better} лучше</span>`:''}${worse?`<span class="pill" style="background:rgba(245,158,11,.16);color:#b45309">${worse} хуже</span>`:''}</div><div class="pqg">${R.L.map(cmpTile).join('')}</div>
 <div class="mut xs" style="margin:10px 2px">Большое число: период 1, «было»: период 2. Среднее считается по дням, где есть данные, без сегодняшнего: он ещё не закончился.</div>`
 :`<div class="emp"><span>📊</span><b>Пока нечего сравнить</b><div class="mut sm">Записывай еду, вес и тренировки или подключи устройство, и здесь появятся оба периода рядом.</div></div>`}</div>`}
function cmpClick(e){let b;if(e.target.closest('#cmpBack'))return closeFull('cmp');if((b=e.target.closest('[data-cp]'))){CMP.p=b.dataset.cp;renderCmp()}}
function cmpChange(e){const i=e.target.closest('[data-cr]');if(!i||!i.value)return;const[A,B]=cmpRanges();const a=[A[0],A[1]],b=[B[0],B[1]];const k=i.dataset.cr;(k[0]==='a'?a:b)[+k[1]]=i.value;
 for(const r of [a,b])if(r[0]>r[1])r.reverse();CMP.a=a;CMP.b=b;renderCmp()}
/* вход: «Сводка о здоровье» и экран любого показателя */
if(typeof openTrends==='function'){const _ot=openTrends;openTrends=function(){_ot.apply(this,arguments);const c=$('met').querySelector('.wrap>.card');if(c&&!$('cmpGo'))c.insertAdjacentHTML('afterend',`<button class="card pqgo" id="cmpGo"><span class="hci" style="background:#5b6cf0">⇄</span><b class="sp">Сравнить два периода</b><span class="mut">›</span></button>`);const g=$('cmpGo');if(g)g.onclick=()=>openCmp('w')}}
if(typeof renderMet==='function'){const _rm=renderMet;renderMet=function(){_rm.apply(this,arguments);if(MT.k==='trends'||MT.k==='bodypg'||!MET[MT.k]||$('cmpGo'))return;const w=$('met').querySelector('.wrap');if(!w)return;w.insertAdjacentHTML('beforeend',`<button class="card pqgo" id="cmpGo" style="margin-top:12px"><span class="hci" style="background:#5b6cf0">⇄</span><b class="sp">Сравнить два периода</b><span class="mut">›</span></button>`);$('cmpGo').onclick=()=>openCmp(MT.mode==='m'?'m':MT.mode==='q'?'q':'w')}}

/* ===== виджет Android: отдаём цифры дня, забираем воду и действия, нажатые на виджете ===== */
function nfwData(){const d=today(),g=foodGoals(),s=foodSum(d);let st=0,sg=0;try{st=Math.round(metVal('steps',d).v||0);sg=hlGoals().steps||0}catch(e){}
 let wo='Отдых';const done=woOn(d),dp=dpOn(d)[0];if(done.length)wo='Сделана';else if(S.active)wo='Идёт';else if(dp)wo=dp.title;else{try{const id=S.week[dow(d)],c=S.cx.find(x=>x.id===id);if(c)wo=c.name||c.title||'По плану'}catch(e){}}
 return{date:d,steps:st,stepsGoal:sg,kcal:s.kcal,kcalGoal:g.kcal||0,water:Math.round(s.water||0),waterGoal:g.water||0,wo:String(wo).slice(0,24),woDone:!!done.length,step:QA_WATER}}
function nfwPlug(){const C=window.Capacitor;return C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.NfWidget}
function nfwPush(){clearTimeout(nfwPush.t);nfwPush.t=setTimeout(()=>{const P=nfwPlug();if(!P)return;try{P.set(nfwData()).catch(()=>{})}catch(e){}},800)}
async function nfwTake(){const P=nfwPlug();if(!P)return;let r;try{r=await P.take()}catch(e){return}if(!r)return;
 let tot=0;const keep=FD;try{for(const q of (r.pend||[])){const ml=Math.round(+q.ml||0),d=/^\d{4}-\d\d-\d\d$/.test(q.d)?q.d:today();if(!(ml>0&&ml<=20000))continue;FD=d;foodWater(ml);wlSum(foodDay(d));tot+=ml}}finally{FD=keep}
 if(tot){save();toast('💧 С виджета: +'+tot+' мл');try{render()}catch(e){}}
 const A=['food','water','weight','mood','wo','cardio','habit','scan','snap','meas','plus'];if(r.action&&A.includes(r.action))setTimeout(()=>qaAction(r.action),300);nfwPush()}
{const _sv=save;save=function(){const r=_sv.apply(this,arguments);nfwPush();return r}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)nfwPush();else nfwTake()});
window.addEventListener('nfquick',()=>nfwTake());
window.addEventListener('load',()=>{qaFab();setTimeout(()=>{nfwTake();nfwPush()},1200)});
if(document.readyState==='complete')qaFab();

/* 5.39: «+» прячется, пока листаешь вниз, и возвращается при прокрутке вверх или остановке (не закрывает кнопки и подписи справа) */
(function(){let y0=0,tm=0;addEventListener('scroll',()=>{const b=$('qaFab');if(!b)return;const y=scrollY;if(y>y0+6&&y>80)b.classList.add('qahide');else if(y<y0-6)b.classList.remove('qahide');y0=y;clearTimeout(tm);tm=setTimeout(()=>b.classList.remove('qahide'),1200)},{passive:true})})();

/* в «Упражнениях» и справочнике еды справа стоит столбец звёзд: «+» там слева, иначе нажатие на звезду открывало «Добавить» (отчёт 5.44, R8) */
function qaSide(){const b=$('qaFab');if(b)if(b){b.classList.toggle('qaleft',view==='lib'||(view==='eat'&&FT==='ref'));b.style.display=view==='me'&&typeof meGrp!=='undefined'&&meGrp==='upd'?'none':''}}/* в «Обновлениях» кнопка закрывала переключатели и подписи: там её нет */
{const s0=show;show=function(){const r=s0.apply(this,arguments);qaSide();return r};const f0=renderFood;renderFood=function(){const r=f0.apply(this,arguments);qaSide();return r}}
window.addEventListener('load',()=>setTimeout(qaSide,0));
