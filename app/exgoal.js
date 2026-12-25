/* ===== Цель по упражнению: карточка с прогнозом, окно, список в «Анализе», строка в тренировке, итог. Расчёт в exgoalc.js, там же вид записи S.exg ===== */
const egBw=()=>curWeight()||+S.profile.weight||75;
/* сейчас нагрузку не наращиваем: беременность и первые недели после родов ('who'), упражнение нагружает то, что человек бережёт ('lim') */
const egOff=E=>pgWho().off?'who':invLimit(E).length?'lim':'';
const egSoft=()=>{const a=+S.profile.age||0;return pgWho().soft||a>0&&a<18};
const egCtx=E=>({hist:S.hist,td:today(),bw:egBw(),lv:+S.profile.lv||2,soft:egSoft(),off:!!egOff(E)});
const egRows=ex=>egSplit((S.exg||[]).filter(g=>!ex||g.ex===ex),S.hist,egBw());
const egCur=ex=>(egRows(ex).find(x=>x.st==='cur')||{}).g||null;
/* делается ли без отягощения: «30 повторов» у жима гантелей ничего не значит, такую цель закрыл бы любой вес */
const egFree=E=>{const q=E.eq||[];return q.includes('none')||q.every(x=>['bar','dipbar','bench','trx','ball','roller','band'].includes(x))||S.hist.some(h=>(h.ex||[]).some(e=>e.id===E.id&&egSets(e).some(s=>!(+s.w)&&s.reps>0)))};
/* какие цели бывают у упражнения; своё удалённое и кардио без целей */
function egKinds(E){const k=kindOf(E);if(E.gone||!(E.m||[]).length||k==='cardio')return[];return k==='time'?['t']:isAsst(E)?['a']:egFree(E)?['w','r']:['w']}
/* доля своего веса, которая поднимается вместе с отягощением */
function egOwn(E){const n=E.n||'';return isAsst(E)||(E.eq||[]).some(q=>q!=='none'&&q!=='bar'&&q!=='dipbar'&&q!=='bench'&&q!=='trx'&&q!=='ball')||/ног|колен|лопаточ/i.test(n)?0:/австралийск|отжиман(?!.*брусь)/i.test(n)?.65:/подтягив|брусьях|выход силой/i.test(n)?1:0}
const egEach=E=>wMul(E.id)===2&&!perSide(E)?'вес одной гантели':perSide(E)?'повторы на каждую '+(sideLeg(E)?'ногу':'руку'):'';

/* ---------- слова ---------- */
const egN=v=>num(+(+v).toFixed(2));
/* пробелы неразрывные: «× 10» не должно уезжать на другую строку */function egT(g){return(g.k==='t'?g.r+' с':g.k==='r'?g.r+' повт.':g.k==='a'?(g.w<0?'помощь '+egN(-g.w)+' кг':'без помощи')+' × '+g.r:(g.w>0?egN(g.w)+' кг':'без веса')+' × '+g.r).replace(/ /g,'\u00a0')}
/* расчётный уровень v словами цели: до полукилограмма, повторы вниз */
function egLvl(g,v,bw){const u=egUnit(g,v,bw),lo=egLow(g,v,bw);return lo?egT({k:'w',w:0,r:lo}): g.k==='t'?egT({k:'t',r:Math.floor(u)}):g.k==='r'?egT({k:'r',r:Math.floor(u)}):g.k==='a'?egT({k:'a',w:Math.min(0,Math.round(u*2)/2),r:g.r}):egT({k:'w',w:Math.max(0,Math.round(u*2)/2),r:g.r})}
const egWks=n=>n+' '+plur(n,'неделю','недели','недель');
/* вес вниз до того, что можно собрать из инвентаря, в зале до шага */
function egRnd(E){const o=invOptions(E),st=Math.max(.5,wtStep(E));return v=>o?o.filter(x=>x>0&&x<=v+.01).pop()||0:Math.floor(v/st+.001)*st}
/* [главное, пояснение] */
function egSay(g,R,E){const n=R.W.length,cut=R.cut==='gap'?' После перерыва счёт идёт заново.':R.cut==='jump'?` С ${glDate(R.from)} числа резко другие, похоже, сменился снаряд. Считаю с этого дня.`:'';
 if(R.st==='done')return['Взята '+glDate(R.hit.d),''];
 if(R.st==='off')return egOff(E)==='who'?['Сейчас без прогноза','Нагрузку подбирай по самочувствию. Цель никуда не денется.']:['Сейчас без прогноза','Упражнение нагружает то, что ты бережёшь: '+invLimit(E).join(', ').toLowerCase()+'. Прибавлять здесь не тороплю.'];
 if(R.st==='none')return['Прогноза пока нет',`Он появится после тренировок с этим упражнением${g.k==='r'?' без веса':''} в ${EG_MIN} разные недели.`];
 if(R.st==='old')return['Прогноза пока нет',`Последний раз это упражнение было ${glDate(R.last)}. Начни с привычного веса, прогноз вернётся.`];
 if(R.st==='few')return['Мало данных',`Нужны тренировки в ${EG_MIN} разные недели, пока ${n}.`+cut];
 if(R.st==='near')return['По расчёту уже рядом','Цель закроет настоящий подход: '+egT(g)+'. Торопиться не нужно.'];
 if(R.st==='flat')return[R.dn?'Сейчас результат снижается':'Сейчас стоит на месте','Пока нет роста, срок назвать нельзя. Чаще всего мешают сон, еда и одинаковая нагрузка.'+cut];
 if(R.st==='far')return['При таком темпе не раньше чем через год','Ближняя цель поможет видеть, как идут дела.'+cut];
 return[R.hi?`При таком темпе ${R.lo}\u2060–\u2060${egWks(R.hi)}`:`При таком темпе не раньше чем через ${egWks(R.lo)}`,(R.fast?'Сейчас рост быстрее обычного, долго так не бывает, поэтому считаю осторожнее.':'Прирост со временем замедляется, это учтено.')+cut]}
function egDl(g,R,m){const d=glDate(g.by);return!R.dl?'':R.dl==='past'?`Срок был ${d}. Ничего страшного: сдвинь его или оставь цель без срока.`:R.dl==='ok'?`Срок ${d}: по темпу укладываешься.`:R.dl==='tight'?`Срок ${d}: впритык, может не хватить.`:`К ${d} при спокойном росте вряд ли успеть.${m&&m.sr?'':' Лучше сдвинуть срок.'}`}
/* цель уже взята недавно: ставить такую незачем */
const egWas=g=>egHit(S.hist,Object.assign({},g,{at:[g.at,dAgo(EG_DAYS)].sort()[0]}),egBw());
/* ступенька ближе, когда цель слишком резкая для срока или дальше года */
function egStep(g,R,E){if(R.st==='off'||!(R.dl==='late'||R.st==='far'))return null;const f=egRnd(E),a=R.dl==='late'?egMid(g,R,R.wk,f):null,m=a||(R.st==='far'?egMid(g,R,26,f):null);return m&&!egWas(Object.assign({},g,m))?Object.assign({},g,m,{sr:!!a}):null}

/* ---------- график: сила в числах цели, точки тренировок, веер прогноза ---------- */
function egChart(g,R){const D=R.all;if(!D.length)return'';const W=320,H=150,L=4,Rt=W-4,Tp=16,B=H-20,td=R.hit?R.hit.d:today(),x0=D[0].d<g.at?D[0].d:g.at,go=R.st==='go'||R.st==='far';
 const wk=R.hit?0:go?Math.min(EG_FAR,Math.max(4,R.hi||R.lo*1.5)):2,end=pgDay(td,Math.round(7*Math.min(EG_FAR,Math.max(wk,g.by&&R.wk>0?R.wk+1:0)))),span=Math.max(14,pgDiff(x0,end)),u=v=>egUnit(g,v,R.bw),tg=u(R.T);
 const ys=D.map(p=>u(p.v)).concat(tg,go?[u(R.cur)]:[]),mn=Math.min(...ys),mx=Math.max(...ys),sp=mx-mn||1,X=d=>L+(typeof d==='number'?d:pgDiff(x0,d))/span*(Rt-L),Y=v=>B-(v-mn+sp*.08)/(sp*1.16)*(B-Tp),f=n=>n.toFixed(1),xt=pgDiff(x0,td);
 let fan='';if(go){const N=24,T=Math.min(EG_FAR,(span-xt)/7),pt=b=>[...Array(N+1)].map((_,i)=>{const t=T*i/N;return[X(xt+t*7),Y(Math.min(tg,u(R.cur+(b>0?egGain(b,t):0))))]}),P=q=>q.map(p=>f(p[0])+' '+f(p[1])).join(' L');
  fan=`<path d="M${P(pt(R.hb))} L${P(pt(R.lb).reverse())}Z" fill="var(--acc)" opacity=".16"/><path d="M${P(pt(R.mb))}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="4 4"/>`}
 const w=new Set(R.W),ln=R.W.map(p=>f(X(p.d))+' '+f(Y(u(p.v)))).join(' L'),tl=g.k==='a'?(tg<-.01?'цель: помощь '+egN(-tg):'цель: без помощи'):'цель '+(g.k==='w'?egN(g.w)+' кг':egT(g)),yt=Y(tg),by=g.by&&R.wk>0&&pgDiff(x0,g.by)<=span,xe=X(xt),xby=by?X(g.by):0;
 const lab=(x,t,y)=>`<text x="${f(x)}" y="${y||H-5}" text-anchor="${x<40?'start':x>W-40?'end':'middle'}">${t}</text>`,near=(a,b)=>Math.abs(a-b)<52;
 return`<svg class="egc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('График: '+D.length+' '+plur(D.length,'тренировка','тренировки','тренировок')+', сейчас около '+egLvl(g,R.cur,R.bw)+', цель '+egT(g))}">
 <line x1="${L}" x2="${Rt}" y1="${f(yt)}" y2="${f(yt)}" stroke="var(--mut)" stroke-width="1" stroke-dasharray="2 3"/><text x="${L}" y="${f(yt-5)}">${tl}</text>
 ${R.hit?'':`<line x1="${f(xe)}" x2="${f(xe)}" y1="${Tp}" y2="${B}" stroke="var(--line)"/>`}${by?`<line x1="${f(xby)}" x2="${f(xby)}" y1="${Tp}" y2="${B}" stroke="var(--mut)" stroke-dasharray="2 3"/>`:''}${fan}
 ${R.W.length>1?`<path d="M${ln}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>`:''}${D.map(p=>`<circle cx="${f(X(p.d))}" cy="${f(Y(u(p.v)))}" r="${w.has(p)?4:2.5}" fill="var(--acc)" stroke="var(--card)" stroke-width="${w.has(p)?1.5:0}"${w.has(p)?'':' opacity=".45"'}/><circle cx="${f(X(p.d))}" cy="${f(Y(u(p.v)))}" r="13" fill="transparent" data-egp="${esc(dshort(p.d)+': '+egT({k:g.k,w:p.w,r:p.r}))}"/>`).join('')}
 ${near(X(0),xe)?'':lab(X(0),dshort(x0))}${R.hit?lab(xe,'взята '+dshort(td)):lab(xe,'сегодня')}${by&&!near(xby,xe)?lab(xby,'срок '+dshort(g.by)):!by&&!R.hit&&go&&!near(Rt,xe)?lab(Rt,dshort(end)):''}</svg>
 <div class="mut xs egpv" aria-live="polite">${{w:(g.o?'Вес сверх своего':'Вес')+', пересчитанный на '+g.r+' '+plur(g.r,'повтор','повтора','повторов'),a:'Помощь, пересчитанная на '+g.r+' '+plur(g.r,'повтор','повтора','повторов'),r:'Повторы в лучшем подходе',t:'Секунды в лучшем подходе'}[g.k]}.${go?' Пунктир и поле: прогноз.':''} Нажми на точку.</div>`}

/* ---------- карточка ---------- */
function egBar(g,R){if(R.pr==null)return'';const p=Math.round(R.pr*100);return`<div class="egb" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="путь к цели"><i style="width:${p}%"></i></div><div class="ege mut xs"><span>старт ${egLvl(g,R.v0,R.bw)}</span><span>сейчас ~${egLvl(g,R.cur,R.bw)}</span></div>`}
/* старые цели одной строкой */
const egOldL=L=>L.map(x=>`<div class="row sm" style="margin-top:6px;gap:8px"><span class="sp">${x.st==='done'?'✓ ':''}${egT(x.g)}</span><span class="mut xs">${x.st==='done'?'взята '+dshort(x.hit.d):'сменилась другой'}</span></div>`).join('');
function egCard(ex){const E=EX(ex),L=egRows(ex),c=L.find(x=>x.st==='cur'),old=L.filter(x=>x.st!=='cur'&&x.st!=='rep').reverse(),can=egKinds(E).length&&!egOff(E),btn=(a,t,s)=>`<button class="btn s ${s||'sec'}" data-eg="${a}" data-egx="${esc(ex)}">${t}</button>`;
 if(!c&&!old.length)return can?`<button class="card egr" id="exGoal" data-eg="new" data-egx="${esc(ex)}"><span class="row" style="gap:10px"><span style="font-size:20px" aria-hidden="true">🎯</span><span class="sp"><b>Поставить цель</b><span class="mut xs" style="display:block">и увидеть, сколько до неё идти</span></span><span class="mut" aria-hidden="true">›</span></span></button>`:'';
 if(!c)return`<div class="card" id="exGoal"><h3>🎯 Цели</h3>${egOldL(old.slice(0,3))}${can?`<div class="egbt">${btn('new','Поставить следующую')}</div>`:''}</div>`;
 const g=c.g,R=egCalc(g,egCtx(E)),[a,b]=egSay(g,R,E),m=egStep(g,R,E),dl=egDl(g,R,m),ea=egEach(E);
 return`<div class="card" id="exGoal"><div class="egh"><h3 class="sp">🎯 Цель: ${egT(g)}</h3></div>${ea?`<div class="mut xs">${ea}</div>`:''}${egBar(g,R)}
 <div style="margin-top:10px"><b id="egSay">${esc(a)}</b>${b?`<div class="mut sm" style="margin-top:2px">${esc(b)}</div>`:''}${dl?`<div class="sm" id="egDl" style="margin-top:6px">📅 ${esc(dl)}</div>`:''}</div>
 ${R.st==='off'?'':egChart(g,R)}${m?`<div class="tip" id="egMid">Реальная ступенька${m.sr?' к этому сроку':' на полгода'}: <b>${egT(m)}</b></div>`:''}
 <div class="egbt">${m?btn('mid','Поставить ступеньку'):''}${R.st==='flat'&&sectOn('ana')?btn('why','Почему стоит'):''}${btn('edit','Изменить')}${(S.exg||[]).length>1&&sectOn('ana')?btn('all','Все цели'):''}</div>
 ${old.length?`<div style="margin-top:12px"><b class="sm">Уже взято</b>${egOldL(old.slice(0,3))}</div>`:''}</div>`}
function egDraw(ex){const o=$('exGoal'),x=$('exd');if(x&&x.classList.contains('on')&&window.EXD_ID===ex){if(o)o.remove();egPut(ex)}if($('ana')&&$('ana').classList.contains('on')&&AN.tab==='goals')renderAna();if(S.active&&$('wo').classList.contains('on')&&!(typeof SR==='object'&&SR))renderWo()}
/* в карточке упражнения: сразу после рекордов */
function egPut(ex){const at=$('exRec');if(at)at.insertAdjacentHTML('afterend',egCard(ex))}
{const f=window.openEx;window.openEx=function(id){const r=f.apply(this,arguments);try{egPut(id)}catch(e){if(typeof dbgErr==='function')dbgErr('цель: '+e.message)}return r}}

/* ---------- окно ---------- */
const EG_KN={w:'Вес × повторы',r:'Повторы'};
/* с чего начать: спокойная ступенька на восемь недель от нынешнего уровня */
function egGuess(E,k){const n=egSoft()?5:1,g0={id:'x',ex:E.id,k,w:k==='w'?500:0,r:8,at:today(),by:'',o:k==='w'?egOwn(E):0},P=egClean(egPts(S.hist,g0,egBw(),dAgo(EG_DAYS),today()),k),b=P.slice(-4).reduce((a,p)=>!a||p.v>a.v?p:a,null);if(!b)return{k,w:null,r:k==='t'||k==='r'?null:8};
 const g=Object.assign(g0,{r:k==='r'?200:k==='t'?3600:Math.max(n,Math.min(12,b.r))}),m=egMid(g,egCalc(g,egCtx(E)),8,egRnd(E));if(m&&!egWas(Object.assign({},g,m)))return{k,w:m.w,r:m.r};
 if(k==='w'){const x=invNext(E,b.w,1);return{k,w:x&&!x.max?x.v:x?b.w:+(b.w+wtStep(E)).toFixed(2),r:x&&x.max?Math.min(30,b.r+2):g.r}}return k==='a'?{k,w:Math.min(0,b.w+5),r:g.r}:{k,w:0,r:b.r+(k==='t'?10:2)}}
function egSheet(ex,id){const E=EX(ex),K=egKinds(E);if(!K.length)return;if(!id&&egOff(E)){toast(egOff(E)==='who'?'Сейчас лучше без целей на рост':'Это упражнение нагружает то, что ты бережёшь');return}
 const G=id&&(S.exg||[]).find(g=>g.id===id),/* id один на окно: второе быстрое нажатие не заводит вторую цель */nid=uid(),soft=egSoft(),had=S.hist.some(h=>(h.ex||[]).some(e=>e.id===ex&&egSets(e).some(s=>s.w>0))),seen=!!lastFor(ex);
 let d=G?{k:K.includes(G.k)?G.k:K[0],w:G.w,r:G.r}:egGuess(E,K.length<2?K[0]:had||!seen&&newItem(ex).w>0?'w':'r'),by=G?G.by:'';
 const v=x=>x==null||x===''?'':String(+(+x).toFixed(2)),inp=(i,l,val,rg,mode)=>`<div><label class="f" for="${i}">${l}</label><input id="${i}" type="number" inputmode="${mode}" step="any" data-req data-ngr="${rg}" value="${val}"></div>`;
 const flds=()=>d.k==='t'?inp('egR','Секунд',v(d.r),'5,3600','numeric'):d.k==='r'?inp('egR','Повторов за подход',v(d.r),'1,200','numeric'):`<div class="grid2">${inp('egW',d.k==='a'?'Помощь, кг':egEach(E)==='вес одной гантели'?'Вес гантели, кг':'Вес, кг',d.w==null?'':v(Math.abs(d.w)),d.k==='a'?'0,300':'0.5,500','decimal')}${inp('egR','Повторов',v(d.r),(soft?5:1)+',50','numeric')}</div>`;
 sheet(`<h2>🎯 ${G?'Изменить цель':'Новая цель'}</h2><div class="mut sm">${esc(E.n)}${egEach(E)?', '+egEach(E):''}</div>
 ${K.length>1&&!egOff(E)?`<div class="row wrapf" id="egK" style="gap:8px;margin-top:12px">${K.map(k=>`<button class="chip ${k===d.k?'on':''}" data-egk="${k}" aria-pressed="${k===d.k}">${EG_KN[k]}</button>`).join('')}</div>`:''}
 <div id="egF" style="margin-top:4px">${flds()}</div>${soft&&d.k!=='t'&&d.k!=='r'?'<div class="mut xs" style="margin-top:6px">Для суставов спокойнее цель от 5 повторов.</div>':''}${d.k==='a'?'<div class="mut xs" style="margin-top:6px">0 кг значит без помощи тренажёра.</div>':''}
 <label class="f" for="egBy">Срок, необязательно</label><input id="egBy" type="date" value="${esc(by)}" min="${pgDay(today(),7)}">
 <div class="tip" id="egPv" aria-live="polite"></div>
 <button class="btn" id="egOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>${G?'<button class="lnk danger" id="egDel" style="display:block;min-height:44px;margin:8px auto 0">Удалить цель</button>':''}`,el=>{const q=s=>el.querySelector(s);
  const read=()=>{const f=s=>{const x=q(s),t=x?String(x.value).trim().replace(',','.'):'';return t===''?null:+t},w=f('#egW');d.r=f('#egR');d.w=d.k==='w'?w:d.k==='a'?w==null?null:-Math.abs(w)||0:0;by=q('#egBy').value||''};
  const cand=()=>{read();if(d.r==null||d.w==null)return null;const keep=G&&G.k===d.k;return egFix([Object.assign({},G||{},{id:G?G.id:nid,ex,k:d.k,o:d.k==='w'?egOwn(E):0,w:d.w,r:d.r,by,at:keep?G.at:today(),ts:G?G.ts:Date.now()})])[0]||null};
  const pv=()=>{const g=cand(),b=q('#egPv');if(!g){b.textContent='Впиши числа, и я прикину срок.';return}const h=egWas(g);if(h){b.innerHTML=`Это уже сделано ${glDate(h.d)}. Поставь чуть больше.`;return}
   const R=egCalc(g,egCtx(E)),[a]=egSay(g,R,E),m=egStep(g,R,E),dl=egDl(g,R,m);b.innerHTML=(R.cur!=null?`Сейчас примерно ${egLvl(g,R.cur,R.bw).replace(/\.$/,'')}. `:'')+`<b>${esc(a)}</b>.`+(dl?' '+esc(dl):'')+(m?`<br><button class="lnk" id="egTake" style="min-height:44px">Поставить ступеньку: ${egT(m)}</button>`:'');
   const t=q('#egTake');if(t)t.onclick=()=>{d.w=m.w;d.r=m.r;q('#egF').innerHTML=flds();pv()}};
  el.addEventListener('input',pv);el.addEventListener('change',pv);pv();
  const kb=q('#egK');if(kb)kb.onclick=e=>{const b=e.target.closest('[data-egk]');if(!b||b.dataset.egk===d.k)return;d=egGuess(E,b.dataset.egk);kb.querySelectorAll('.chip').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});q('#egF').innerHTML=flds();pv()};
  q('#egOk').onclick=()=>{const g=cand();if(!g){toast('Проверь числа');return}if(soft&&(g.k==='w'||g.k==='a')&&g.r<5){toast('Возьми от 5 повторов: так спокойнее для суставов');return}if(g.by&&g.by<=today()&&!(G&&G.by===g.by)){toast('Срок должен быть впереди');return}
   const h=egWas(g);if(h){toast('Это уже сделано '+glDate(h.d)+'. Поставь чуть больше');return}S.exg=(S.exg||[]).filter(x=>x.id!==g.id).concat(g);save();closeSheet();egDraw(ex);toast('Цель сохранена')};
  if(G)q('#egDel').onclick=()=>egDel(G.id)})}
/* в корзину цель не идёт: вернуть можно сразу, кнопкой */
function egDel(id){const g=(S.exg||[]).find(x=>x.id===id);if(!g)return;const c=egCur(g.ex),L=[g],cut=q=>S.exg=S.exg.filter(x=>x.id!==q.id);cut(g);
 /* удалили живую: прежняя, которую она сменила, не должна занять её место */if(c&&c.id===id)for(let n;(n=egCur(g.ex));){L.push(n);cut(n)}save();saveFlush();closeSheet();egDraw(g.ex);
 toastAct('Цель удалена','Вернуть',()=>{S.exg=(S.exg||[]).filter(x=>!L.some(q=>q.id===x.id)).concat(L.map(q=>Object.assign({},q,{mt:Date.now()})));if(S.tomb)L.forEach(q=>delete S.tomb['eg:'+q.id]);save();egDraw(g.ex);toast('Возвращено')})}

/* ---------- «Анализ», «Цели» ---------- */
function egListHtml(){const L=egRows(),live=x=>x.st==='cur'&&!EX(x.g.ex).gone&&(EX(x.g.ex).m||[]).length,A=L.filter(live).sort((a,b)=>(b.g.ts||0)-(a.g.ts||0)),O=L.filter(x=>!live(x)).sort((a,b)=>((b.hit||{}).d||b.g.at)<((a.hit||{}).d||a.g.at)?-1:1);
 const off=pgWho().off,add=off?'<div class="mut sm" id="egNo" style="margin-top:12px">Сейчас лучше без новых целей на рост. Нагрузку подбирай по самочувствию.</div>':'<button class="btn sec" data-eg="pick" style="margin-top:12px">Поставить цель</button>';
 if(!L.length)return`<div class="emp"><span>🎯</span><b>Целей пока нет</b>${off?'':'<div class="mut sm">Выбери упражнение, поставь вес, повторы или время. Здесь будет видно, сколько пройдено и сколько примерно осталось.</div>'}${add}</div>`;
 return A.map(({g})=>{const E=EX(g.ex),R=egCalc(g,egCtx(E)),[a]=egSay(g,R,E),dl=egDl(g,R,egStep(g,R,E));return`<button class="card egr" data-eg="open" data-egx="${esc(g.ex)}" style="margin-top:12px"><span class="egh"><b class="sp">${esc(E.n)}</b><span class="mut" aria-hidden="true">›</span></span><span class="sm" style="display:block">Цель: <b>${egT(g)}</b></span>${egBar(g,R)}<span class="sm" style="display:block;margin-top:8px">${esc(a)}</span>${dl?`<span class="mut xs" style="display:block;margin-top:2px">📅 ${esc(dl)}</span>`:''}</button>`}).join('')+
 (A.length?'':'<div class="mut sm" style="margin:14px 2px 0">Сейчас целей в работе нет.</div>')+add+
 (O.length?`<div class="card" id="egOld" style="margin-top:12px"><h3>Архив</h3>${O.slice(0,40).map(x=>`<div class="row" style="margin-top:8px;gap:8px"><span class="sp" style="min-width:0"><span class="sm">${esc(EX(x.g.ex).n)}</span><span class="mut xs" style="display:block">${x.st==='done'?'✓ ':''}${egT(x.g)} · ${x.st==='done'?'взята '+dshort(x.hit.d):x.st==='rep'?'сменилась другой':'упражнение удалено'}</span></span><button class="ib" data-eg="del" data-egi="${esc(x.g.id)}" aria-label="убрать из архива: ${esc(EX(x.g.ex).n)}">✕</button></div>`).join('')}</div>`:'')+
 '<div class="mut xs" style="margin:10px 2px">Прогноз считается по лучшим подходам за 12 недель, без лёгких тренировок. Это ориентир, а не обещание.</div>'}
/* шесть вкладок на узком экране с крупным шрифтом прокручиваются: выбранная всегда видна */
{const f=window.renderAna;window.renderAna=function(){const r=f.apply(this,arguments),s=$('ana').querySelector('.seg'),b=s&&s.querySelector('.on');if(b&&s.scrollWidth>s.clientWidth)s.scrollLeft=b.offsetLeft-s.offsetLeft-(s.clientWidth-b.offsetWidth)/2;return r}}
document.addEventListener('click',e=>{const p=e.target.closest&&e.target.closest('[data-egp]');if(p){const b=p.closest('#exGoal'),o=b&&b.querySelector('.egpv');if(o)o.textContent=p.dataset.egp;return}
 const b=e.target.closest&&e.target.closest('[data-eg]');if(!b)return;const k=b.dataset.eg,ex=b.dataset.egx;e.stopPropagation();
 if(k==='new'||k==='edit'){const g=k==='edit'&&egCur(ex);return egSheet(ex,g?g.id:'')}
 if(k==='mid'){const g=egCur(ex),E=EX(ex);if(!g)return;const m=egStep(g,egCalc(g,egCtx(E)),E);if(!m)return;const o=S.exg.find(x=>x.id===g.id);o.w=m.w;o.r=m.r;save();egDraw(ex);toast('Цель теперь '+egT(o));return}
 if(k==='open'){openEx(ex);const c=$('exGoal');if(c&&c.scrollIntoView)c.scrollIntoView({block:'center'});return}
 if(k==='del')return egDel(b.dataset.egi);if(k==='all'){closeFull('exd');return openAna('goals')}if(k==='why'){closeFull('exd');return openAna('stall')}
 if(k==='pick')openPicker(ids=>{const E=EX(ids[0]);if(!egKinds(E).length){toast('Для кардио целей пока нет');return}const g=egCur(E.id);egSheet(E.id,g?g.id:'')},{one:1,title:'Упражнение для цели',ok:'Дальше',skip:allEx().filter(E=>!egKinds(E).length||egOff(E)).map(E=>E.id)})});

/* ---------- тренировка: одна тихая строка ---------- */
{const f=window.woHero;window.woHero=function(a,nx){const h=f.apply(this,arguments);try{if(typeof SR==='object'&&SR||a.light||!(S.exg||[]).length)return h;const di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1,e=a.ex[di],g=e&&egCur(e.id);if(!g||egOff(EX(e.id)))return h;
 const at='<div class="mut xs" id="woHrL"',R=egCalc(g,egCtx(EX(e.id)));return h.replace(at,()=>`<div class="mut xs" id="woEg" style="margin-top:2px">🎯 Цель ${egT(g)}${R.cur!=null?', сейчас ~'+egLvl(g,R.cur,R.bw):''}</div>`+at)}catch(x){return h}}}

/* ---------- итог: цель взята в этой тренировке. Вторая запись с тем же подходом уже не первая, поэтому поздравление одно ---------- */
{const f=window.woFinal;window.woFinal=function(rec){const r=f.apply(this,arguments);try{const el=$('sheetIn'),at=el&&el.querySelector('.wfin .wotr');if(!at||pgWho().off)return r;const id=new Set((rec.ex||[]).map(e=>e.id)),L=egRows().filter(x=>id.has(x.g.ex)&&x.st==='done'&&(x.hit.h===rec||rec.id&&x.hit.h.id===rec.id));if(!L.length)return r;
 at.insertAdjacentHTML('afterend',`<div class="card" id="wfGoal" style="text-align:left;background:${mixA('#35c26b',14)}"><h3>🎯 ${L.length>1?'Цели взяты':'Цель взята'}</h3>${L.map(x=>{const E=EX(x.g.ex),s=x.hit.s;return`<div class="row wrapf" style="margin-top:6px;gap:2px 8px"><span class="sp" style="flex-basis:auto">${esc(E.n)}</span><b>${egT(x.g)}</b></div>${x.hit.odd?`<div class="mut xs">Записано ${egT({k:x.g.k,w:+s.w||0,r:egReps(s)})}, это сильно больше обычного. Опечатка? Поправь в «Изменить итоги».</div>`:''}${!egCur(x.g.ex)&&egKinds(E).length&&!egOff(E)?`<button class="lnk" data-eg="new" data-egx="${esc(x.g.ex)}" style="min-height:44px">Следующая цель ›</button>`:''}`}).join('')}</div>`)}catch(e){if(typeof dbgErr==='function')dbgErr('цель: '+e.message)}return r}}

/* справка: внутри «Тренировок», отдельный раздел ради одной карточки не нужен */
try{const H=HELP.find(x=>x.k==='home');H.p.push(['Цели в упражнениях',`вес, повторы или время. Прогноз «от и до» появляется после тренировок в ${EG_MIN} разные недели и уточняется с каждой новой. Это ориентир, а не обещание`]);
 H.h.push('Чтобы поставить цель, открой упражнение и нажми «Поставить цель». Срок необязателен. Когда подход закроет её, это будет в итогах тренировки.');H.a.push(['Цели в упражнениях',()=>openAna('goals')])}catch(e){}
