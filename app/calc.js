/* NookFit 5.39: общие расчёты, чтобы одна и та же величина на всех экранах считалась одинаково (ручной проход в Nox, 22.12).
   Раньше изменение веса считалось пятью способами (−2,1 / +1,3 / +0,8 / +0,7 / −1,7 кг на один и тот же день),
   а тренировки недели считались то по дням, то по записям вместе с обрывками в 1–2 минуты. */

/* медиана взвешиваний за дни [a..b]: одно случайное взвешивание (100,7 после застолья) не переворачивает вывод */
function wMed(a,b){const L=S.meas.filter(m=>m.weight&&m.date>=a&&m.date<=b).map(m=>+m.weight).sort((x,y)=>x-y);if(!L.length)return null;const k=L.length>>1;return L.length%2?L[k]:(L[k-1]+L[k])/2}
/* «вес сейчас» для сравнений: медиана за последние 7 дней, если взвешиваний нет — последнее */
function wNow(d){d=d||today();const m=wMed(dShift(d,-6),d);if(m!=null)return m;const p=S.meas.filter(x=>x.weight&&x.date<=d);return p.length?+p[p.length-1].weight:null}
/* изменение веса за days дней к дате to: медиана 7 дней до to против медианы 7 дней на days раньше.
   null, если в одном из окон нет взвешиваний: лучше «—», чем число из случайных точек */
function wChange(days,to){to=to||today();const now=wMed(dShift(to,-6),to);let then=wMed(dShift(to,-days-6),dShift(to,-days));
 /* тогда взвешиваний не было: берём самое раннее в первой половине периода (иначе месяц с весами на 25-й день давал «нет данных») */
 if(then==null){const L=S.meas.filter(m=>m.weight&&m.date>dShift(to,-days)&&m.date<=dShift(to,-Math.ceil(days/2)));L.sort((a,b)=>a.date<b.date?-1:1);if(L.length)then=+L[0].weight}
 return now==null||then==null?null:Math.round((now-then)*10)/10}
/* куда идёт вес относительно цели: 1 к цели, -1 против цели, 0 стоит или цель «держать» */
function wDir(dw,goal){goal=goal||S.profile.goal;if(dw==null)return 0;if(goal==='lose')return dw<=-.3?1:dw>=.3?-1:0;if(goal==='muscle'||(typeof goalUp==='function'&&goalUp()))return dw>=.2?1:dw<=-.3?-1:0;return Math.abs(dw)>1.5?-1:0}
const wSigned=dw=>(dw>0?'+':dw<0?'−':'')+num(Math.abs(dw).toFixed(1))+' кг';

/* обрывок тренировки: начата и закрыта за пару минут (повторный старт, случайное нажатие). В истории остаётся,
   но в счёт недели, серию, время и тоннаж не идёт. Записи без длительности (из ИИ, из архива) обрывками не считаются */
const WO_MIN_SEC=180;
/* 6.28: «Запись» без тренировки (h.log) обрывком не бывает, какой бы короткой ни была: её подходы идут в тоннаж. Тренировкой она тоже не считается, это проверяют woCounts и woOn */
function woFrag(h){return !!h&&!h.log&&(h.dur||0)>0&&h.dur<WO_MIN_SEC}
/* тренировки дня без «Записей»: по ним решаем, сделана ли сегодня тренировка */
const woOn=d=>doneOn(d).filter(h=>!h.log);
/* тренировки, запланированные на дату (qlog.js); здесь, потому что «Сводка» рисуется раньше, чем загружен тот файл */
function dpList(){return S.dated=Array.isArray(S.dated)?S.dated:[]}
const dpOn=d=>dpList().filter(p=>p&&p.date===d&&Array.isArray(p.ex)&&p.ex.length);
/* длительность в минутах для показа. Короче трёх минут округляем вниз: «3 мин» рядом с «короче 3 минут» спорили друг с другом */
const durMin=s=>Math.max(1,s>0&&s<WO_MIN_SEC?Math.floor(s/60):Math.round((s||0)/60));
/* день, где есть только обрывки или тренировки меньше чем на половину подходов: «сделана частично» */
function woPartDay(d){const L=woOn(d);return L.length>0&&L.every(h=>h.part||woFrag(h))}
/* дни с засчитанной тренировкой за [a..b]: «5 из 6» считается по дням, как в шапке и в серии */
function woDaysIn(a,b){return new Set(S.hist.filter(h=>h.date>=a&&h.date<=b&&woCounts(h)).map(h=>h.date)).size}

/* ===== 6.28: журнал целей и плана S.norms. Ключ: день, с которого действует запись; '0' — всё, что было до журнала.
   f тренировок в неделю, w дни недели с планом («1010100»), pf с какого дня этот план, k калории, p белок, a вода, s шаги, g набор массы.
   Прошлые недели и дни судятся по тому, что действовало тогда: новая цель или новый план не обнуляют серию и привычки задним числом.
   Новая запись появляется, только когда что-то поменялось. Пишется перед сохранением, при запуске и после приёма из облака */
const NORM_KEEP=400;/* привычки смотрят на 400 дней назад; старше нужна только цель недели */
function normNow(){const g=foodGoals();return{f:+S.profile.freq||3,w:[0,1,2,3,4,5,6].map(d=>S.cx.some(c=>c.id===S.week[d])?1:0).join(''),pf:S.planFrom||'',k:g.kcal,p:g.p,a:g.water,s:(S.settings.hgoals||{}).steps||STEP_GOAL,g:kcalGain()?1:0}}
let NORM_K=[],NORM_O=null;
function normKeys(){if(NORM_O!==S.norms){NORM_O=S.norms;NORM_K=Object.keys(S.norms||{}).sort()}return NORM_K}
/* запись, которая действовала в день d; null, если журнала ещё нет */
function normAt(d){const K=normKeys();let a=0,b=K.length;while(a<b){const m=(a+b)>>1;if(K[m]<=d)a=m+1;else b=m}return a?S.norms[K[a-1]]:null}
/* цель недели, которая начинается в день w */
function freqAt(w){const live=+S.profile.freq||3;if(w>=weekStart(today()))return live;const n=normAt(dShift(w,6));return(n&&n.f)||live}
function normMark(){try{S.hist.forEach(h=>{if(h.wc==null&&woCardio(h))h.wc=woPlanned(h)?1:0});
 const has=normKeys().length;if(!has&&!S.hist.length&&!Object.keys((S.food&&S.food.days)||{}).length)return;/* записей нет: и беречь нечего */
 const v=normNow(),td=today(),o=has?normAt(td):null;if(o&&!Object.keys(v).some(k=>o[k]!==v[k]))return;
 const N=S.norms=Object.assign({},S.norms,{[has?td:'0']:v});if(!has)return;
 const lim=dAgo(NORM_KEEP),K=normKeys();let p=null;for(let i=0;i<K.length-1&&K[i+1]<lim;i++)if(p&&p.f===N[K[i]].f){delete N[K[i]];NORM_O=null}else p=N[K[i]]}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Журнал целей: '+e.message)}catch(x){}}}

/* полупрозрачный цвет без color-mix(): он не работает в WebView Android до 111 (Nox, старые телефоны), и столбики графиков пропадали */
function mixA(c,p){c=String(c||'').trim();if(c.startsWith('var(')){const v=getComputedStyle(document.documentElement).getPropertyValue(c.slice(4,-1).split(',')[0].trim()).trim();if(v)c=v}
 let m=c.match(/^#([0-9a-f]{3})$/i);if(m)c='#'+m[1].split('').map(x=>x+x).join('');m=c.match(/^#([0-9a-f]{6})/i);
 if(m){const n=parseInt(m[1],16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${(p/100).toFixed(2)})`}
 m=c.match(/^rgba?\(([^)]+)\)/);if(m){const q=m[1].split(',').map(s=>s.trim());return`rgba(${q[0]},${q[1]},${q[2]},${(p/100).toFixed(2)})`}return c}

/* цвет раздела для мелкого текста: читается и на белом, и на тёмном */
const inkA=c=>`color-mix(in srgb,${c} 45%,var(--tx))`;
/* число со знаком: минус одинаковый во всём приложении. f — как писать само число */
const sgnN=(v,f)=>(v>0?'+':v<0?'−':'')+(f||String)(Math.abs(v));

/* одна шкала для дневных норм (калории, БЖУ, вода), одинаковая в Дневнике, на экранах показателей, в Анализе и в календаре.
   ok: от 85% до 108% нормы (при наборе массы 92–115%); over: выше (только для того, что ограничиваем: калории, жиры, углеводы);
   low: ниже, но только когда день закончен или уже вечер; open: сегодня ещё мало, вывода нет. */
function normFinal(d){return !d||d<today()||new Date().getHours()>=20}
function normState(v,goal,o){o=o||{};if(!(goal>0)||!(v>0))return'none';const gain=!!o.gain,hi=gain?1.15:1.08,lo=gain?.92:.85;
 if(o.cap)return v>goal*hi?'over':'ok';/* предел (сахар, соль): мало не бывает */
 if(o.lim!==false&&v>goal*hi)return'over';if(v<goal*lo)return normFinal(o.d)?'low':'open';return'ok'}
const NORM_C={ok:'#35c26b',over:'var(--warnF)',low:'#f5c542',open:'var(--acc)',none:'rgba(128,128,128,.25)'};
const NORM_W={ok:'в норме',over:'перебор',low:'мало',open:'день идёт',none:'нет записей'};
const kcalGain=()=>S.profile.goal==='muscle';
/* «Перебор калорий» одинаков на «Сводке», в «Питании» и в привычках (решение Rufat 22.12): выше 108% нормы, при наборе 115% */
const kcalOver=(v,g)=>normState(v,g,{gain:kcalGain()})==='over';
/* сколько дней в норме: считаем только законченные дни с записями */
function normDays(L,goal,o){const F=L.filter(q=>q.v>0&&normState(q.v,goal,Object.assign({},o,{d:q.d}))!=='open');return{ok:F.filter(q=>normState(q.v,goal,Object.assign({},o,{d:q.d}))==='ok').length,n:F.length}}
/* 5.47: шаги и сон за день из одного места. Свежие записи с телефона, а если их нет — архив по дням.
   Раньше «Сводка» и кольца брали только свежие (0), а экран «Шаги» — архив (138) */
function stepsDay(d){const h=hcState(),x=h.steps.find(q=>q.d===d),a=h.arc||{},v=x&&x.v>0?x.v:+(a.st||{})[d]||0;return{d,v,km:(x&&x.km)||+(a.km||{})[d]||0}}
/* последние n дней по порядку, пропуски = 0 */
function stepsLast(n,off){const out=[];for(let i=n-1;i>=0;i--)out.push(stepsDay(dAgo(i+(off||0))));return out}
/* меньше этого сна (минут) советуем лечь раньше. Ровно с 7 часов совет спорил с оценкой: 6 ч 59 мин — «100 из 100» и «чуть меньше нормы» */
const SLEEP_LOW=405;
/* среднее шагов, расхода и активности везде одинаково: по законченным дням с данными. Сегодняшний неполный день каждое утро тянул
   его вниз («до цели не хватает», «на 12% меньше»), а к вечеру всё проходило само. Он в счёте, только если других дней нет */
function daysFull(L){const a=L.filter(x=>x.v>0),p=a.filter(x=>x.d!==today());return p.length?p:a}
function stepsAvg(L){const a=daysFull(L);return a.length?Math.round(a.reduce((s,x)=>s+x.v,0)/a.length):0}
/* ночь: с фазами, если они есть, иначе только длительность из архива */
function nightDay(d){const h=hcState(),n=h.sleep.find(q=>q.d===d);if(n)return n;const m=+((h.arc||{}).sl||{})[d]||0;return m?{d,min:m,arc:true}:null}
function nightsLast(n){const out=[];for(let i=n-1;i>=0;i--){const x=nightDay(dAgo(i));if(x)out.push(x)}return out}
/* пульс покоя «сейчас»: только за сегодня или вчера, как и сон. Если браслет не носили, старое число за сегодняшнее не выдаём */
function restNow(){const L=hcState().hr,x=L[L.length-1];return x&&x.d>=dAgo(1)?restHr(x):null}
/* обычный пульс покоя: среднее за 7 дней без последнего дня; одно число для готовности и подсказок */
function restBase(){const L=hcState().hr.filter(x=>x.d>=dAgo(6));if(L.length<3)return null;return avgOf(L.slice(0,-1).map(restHr).filter(Boolean))}
/* нет доступа к данным здоровья ни по одному пункту: числа на экранах старые, об этом надо сказать */
const hcNoAcc=()=>{const h=hcState();return!!(h.on&&h.noAcc)};
const woTotal=()=>S.hist.filter(h=>!woFrag(h)&&!h.log).length;
/* состав тела везде из одной записи: последней, где есть и вес, и жир (как в «Оценке тела») */
function compLast(){const ms=S.meas.filter(m=>m.weight&&m.fat!=null);if(!ms.length||typeof bodyComp!=='function')return null;const m=ms[ms.length-1];return{m,c:bodyComp(m.weight,m.fat,S.profile)}}
/* строка состояния Android под тему (в тёмной теме была белой) */
function sbSync(){try{const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.StatusBar;if(!P)return;const dk=document.documentElement.dataset.theme==='dark';
 P.setStyle({style:dk?'DARK':'LIGHT'}).catch(()=>{});const bg=getComputedStyle(document.body).backgroundColor||'';const m=bg.match(/\d+/g);
 if(m&&P.setBackgroundColor)P.setBackgroundColor({color:'#'+m.slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join('')}).catch(()=>{})}catch(e){}}
if(typeof applyTheme==='function'){const _aT=applyTheme;applyTheme=function(){const r=_aT.apply(this,arguments);setTimeout(sbSync,0);return r}}
setTimeout(sbSync,300);
/* значок штрихкода: символ ▦ на Android выглядел как сетка, рисуем полоски */
const BC_I='<svg viewBox="0 0 24 24" width="1em" height="1em" style="vertical-align:-.12em" fill="currentColor" aria-hidden="true"><rect x="3" y="5" width="2" height="14"/><rect x="6.5" y="5" width="1" height="14"/><rect x="9" y="5" width="2.5" height="14"/><rect x="13" y="5" width="1" height="14"/><rect x="15.5" y="5" width="2" height="14"/><rect x="19" y="5" width="1" height="14"/><rect x="21" y="5" width="1" height="14"/></svg>';
