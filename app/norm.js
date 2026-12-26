/* ===== Чистка состояния при приёме (6.27) =====
   Состояние приходит из облака (его пишут другие телефоны, старые версии и ИИ через MCP) и из файла копии. На местах чисел, дат, времени и id
   могла лежать произвольная строка: разделы падали, а текст с угловыми скобками становился разметкой. Здесь такие места приводятся к своему виду
   один раз, поэтому экранам не нужно проверять каждое число. Верные данные не меняются. Свободный текст (имена, заметки, названия еды)
   остаётся как есть: его экранирует esc() при выводе. Зовётся из fixSettings: запуск, приём из облака, слияние, возврат копии. */
const NZ_DAY=d=>{if(typeof d!=='string'||!/^(19|20|21)\d\d-\d\d-\d\d$/.test(d))return false;const t=new Date(d+'T00:00:00Z');return!isNaN(t)&&t.toISOString().slice(0,10)===d};
const NZ_TM=t=>typeof t==='string'&&/^([01]?\d|2[0-3]):[0-5]\d$/.test(t);
const nzObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const nzStr=v=>typeof v==='string'?v.replace(/[<>"'`]/g,''):v;
/* в названии человека знак не пропадает, а заменяется похожим: «пульс <140» без знака означало бы обратное */
const nzName=v=>typeof v==='string'?v.replace(/</g,'‹').replace(/>/g,'›'):v;
/* число или undefined; «82,5» строкой тоже число */
const nzNum=v=>{if(typeof v==='number')return Number.isFinite(v)?v:undefined;if(typeof v!=='string'||!/^\s*-?\d+([.,]\d+)?\s*$/.test(v))return undefined;return Number(v.replace(',','.'))};
/* числовые поля объекта: не число — поле убирается (или получает запасное значение d) */
function nzN(o,ks,d){ks.forEach(k=>{if(o[k]==null||typeof o[k]==='number'&&Number.isFinite(o[k])||typeof o[k]==='boolean')return;const v=nzNum(o[k]);if(v!==undefined)o[k]=v;else if(d!==undefined)o[k]=d;else delete o[k]})}
const nzS=(o,ks)=>ks.forEach(k=>{if(o[k]!=null){if(typeof o[k]==='object')delete o[k];else if(typeof o[k]==='string'&&/[<>"'`]/.test(o[k]))o[k]=nzStr(o[k])}});
/* раздел без свободного текста (здоровье, загруженная история): строки без знаков разметки на любой глубине */
function nzDeep(x){if(Array.isArray(x)){for(let i=0;i<x.length;i++){if(typeof x[i]==='string')x[i]=nzStr(x[i]);else if(x[i]&&typeof x[i]==='object')nzDeep(x[i])}}else if(nzObj(x))for(const k in x){const v=x[k];if(typeof v==='string'){if(/[<>"'`]/.test(v))x[k]=nzStr(v)}else if(v&&typeof v==='object')nzDeep(v);if(/[<>"'`]/.test(k))delete x[k]}return x}
/* самочувствие: ИИ до 6.27 записывал оценку числом 1–5, приложение хранит название состояния */
const MOOD_NUM={1:'sad',2:'tired',3:'ok',4:'happy',5:'great'};
const NZ_SET={rest:90,bikeWarmMin:5,pipA:85,camDelay:5,favN:10,goalWeight:null};
function nzState(s){if(!nzObj(s))return s;const part=f=>{try{f()}catch(e){}},L=x=>Array.isArray(x)?x.filter(nzObj):null,days=o=>{if(nzObj(o))for(const d in o)if(!NZ_DAY(d))delete o[d]};
 part(()=>{const p=s.profile=nzObj(s.profile)?s.profile:{},lim=(k,a,b,d)=>{if(p[k]==null)return;const v=nzNum(p[k]);p[k]=v>=a&&v<=b?v:d};lim('age',5,120,null);lim('height',80,260,null);lim('freq',1,7,3);if(p.freq)p.freq=Math.round(p.freq);nzN(p,['weight','lv']);
  if(!['lose','muscle','keep','strength'].includes(p.goal))p.goal='keep';if(p.sex!=null&&p.sex!=='m'&&p.sex!=='f')delete p.sex;if(p.place!=null&&p.place!=='home'&&p.place!=='gym')delete p.place;if(p.name!=null&&typeof p.name!=='string')p.name='';
  p.equip=(Array.isArray(p.equip)?p.equip:['none']).filter(x=>typeof x==='string'&&/^[\w-]+$/.test(x))});
 part(()=>{if(!Array.isArray(s.meas))return;s.meas=L(s.meas).filter(m=>NZ_DAY(m.date));s.meas.forEach(m=>{for(const k in m)if(!['date','src','note','id'].includes(k)&&typeof m[k]==='string')nzN(m,[k]);nzS(m,['id']);/* src у замера — объект «показатель → откуда» */if(m.src!=null){if(typeof m.src==='string')m.src=nzStr(m.src);else nzDeep(m.src)}})});
 part(()=>{if(!Array.isArray(s.hist))return;s.hist=L(s.hist).filter(h=>{if(!NZ_DAY(h.date)){const t=nzNum(h.ts);if(!(t>0))return false;const d=new Date(t);h.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}return true});
  s.hist.forEach(h=>{nzN(h,['ts','dur','kcal','hrAvg','hrMax','km','rate','wc']);if(h.pg!=null)if(nzObj(h.pg)&&PG_ST[h.pg.k])nzN(h.pg,['w'],0);else delete h.pg;h.ex=L(h.ex)||[];h.ex.forEach(e=>{/* числа комплекса из недели программы: без любого из них запись обычная */if(e.pg!=null&&!(nzObj(e.pg)&&PG_ST[e.pg.k]&&e.pg.s>0&&e.pg.r>0&&Number.isFinite(e.pg.w)))delete e.pg;if(e.pg&&e.pg.n!=null&&!(Array.isArray(e.pg.n)&&e.pg.n.length===3&&e.pg.n.every(Number.isFinite)))delete e.pg.n;nzS(e,['id','kind']);nzN(e,['km','rate','rp','target']);e.sets=L(e.sets)||[];e.sets.forEach(x=>nzN(x,['reps','w','l','r','rpe','rs']))})})});
 part(()=>{if(nzObj(s.week))for(const d in s.week)if(s.week[d]!=null)s.week[d]=typeof s.week[d]==='string'?nzStr(s.week[d]):null;
  if(Array.isArray(s.cx)){s.cx=L(s.cx);s.cx.forEach(c=>{nzS(c,['id']);nzN(c,['circ','circR']);c.items=L(c.items)||[];c.items.forEach(i=>{nzS(i,['ex','ss']);nzN(i,['sets'],3);nzN(i,['reps'],10);nzN(i,['w','rest'],0);nzN(i,['step'],1)})})}
  const own=e=>{nzS(e,['id','t','k','p','w']);nzN(e,['lv']);e.n=nzName(typeof e.n==='string'?e.n:String(e.id||''));['m','m2','eq'].forEach(k=>e[k]=(Array.isArray(e[k])?e[k]:[]).filter(x=>typeof x==='string').map(nzStr));['tips','bad'].forEach(k=>{if(e[k]!=null)e[k]=(Array.isArray(e[k])?e[k]:[]).filter(x=>typeof x==='string').map(nzName)})};
  if(Array.isArray(s.custom)){s.custom=L(s.custom);s.custom.forEach(own)}if(nzObj(s.gone))for(const k in s.gone)if(nzObj(s.gone[k]))own(s.gone[k])});
 part(()=>{const f=s.food;if(!nzObj(f))return;const M=['kcal','k','p','f','c','cb','g','fb','sg','sl'];days(f.days);for(const d in f.days||{}){const y=f.days[d];if(!nzObj(y)){delete f.days[d];continue}y.items=L(y.items)||[];y.items.forEach(i=>{nzN(i,M);nzS(i,['id','ml','ph']);if(i.t&&!NZ_TM(i.t))i.t=''});
   nzN(y,['water','w0'],0);if(y.wl!=null){y.wl=L(y.wl)||[];y.wl.forEach(w=>{nzN(w,['ml'],0);nzS(w,['id']);if(w.t&&!NZ_TM(w.t))w.t=''})}}
  ['ref','star','fav'].forEach(k=>{if(Array.isArray(f[k])){f[k]=L(f[k]).filter(x=>x.n!=null);f[k].forEach(x=>{nzN(x,M.concat('out','por','pc'));nzS(x,['id','ph','bc','kind','t']);x.n=String(x.n)})}});
  if(f.goals!=null&&!nzObj(f.goals))f.goals={};if(f.goals)nzN(f.goals,['kcal','p','f','c','water']);
  if(Array.isArray(f.snaps)){f.snaps=L(f.snaps).filter(x=>NZ_DAY(x.d));f.snaps.forEach(x=>{nzN(x,['kcal','n']);nzS(x,['id','st'])})}if(Array.isArray(f.shop)){f.shop=L(f.shop);f.shop.forEach(x=>{nzN(x,['g']);nzS(x,['id'])})}});
 part(()=>{const l=s.life;if(!nzObj(l))return;if(Array.isArray(l.mood)){l.mood=L(l.mood).filter(x=>NZ_DAY(x.d));l.mood.forEach(x=>{if(/^[1-5]$/.test(x.m))x.m=MOOD_NUM[x.m];if(!NZ_TM(x.t))x.t='';nzS(x,['id'])})}
  if(Array.isArray(l.intim)){l.intim=L(l.intim).filter(x=>NZ_DAY(x.d));l.intim.forEach(x=>{nzN(x,['n','pn','feel','dur']);nzS(x,['id']);if(!NZ_TM(x.t))x.t='';if(x.type!=='solo')x.type='sex';if(x.feel!=null)x.feel=Math.max(0,Math.min(5,Math.round(x.feel)))})}
  const c=l.cycle;if(nzObj(c)){if(c.periods!=null)c.periods=(L(c.periods)||[]).filter(p=>NZ_DAY(p.s));(c.periods||[]).forEach(p=>{if(p.e!=null&&!NZ_DAY(p.e))p.e=null});nzN(c,['len','dur']);days(c.days);for(const d in c.days||{}){const x=c.days[d];if(!nzObj(x))delete c.days[d];else{nzN(x,['pain','flow'],0);x.sym=(Array.isArray(x.sym)?x.sym:[]).map(String).map(nzStr)}}}});
 part(()=>{if(s.norms==null)return;if(!nzObj(s.norms)){delete s.norms;return}for(const d in s.norms){const x=s.norms[d];if(!nzObj(x)||d!=='0'&&!NZ_DAY(d)){delete s.norms[d];continue}nzN(x,['f','k','p','a','s','g']);if(!/^[01]{7}$/.test(x.w))x.w='0000000';if(!NZ_DAY(x.pf))x.pf=''}});
 part(()=>{if(s.exg!=null)s.exg=egFix(s.exg)});
 part(()=>{if(s.habG!=null)s.habG=hgFix(s.habG)});
 part(()=>{const h=s.habits;if(!nzObj(h))return;days(h.days);if(h.since!=null&&!NZ_DAY(h.since))delete h.since;if(h.custom!=null)h.custom=(L(h.custom)||[]).filter(c=>c.id&&c.n);(h.custom||[]).forEach(c=>{nzS(c,['id']);c.n=nzName(String(c.n))})});
 part(()=>{if(s.himp!=null){if(!nzObj(s.himp))delete s.himp;else{days(s.himp.days);for(const d in s.himp.days||{}){const o=s.himp.days[d];if(nzObj(o))nzN(o,Object.keys(o));else delete s.himp.days[d]}if(Array.isArray(s.himp.wo)){s.himp.wo=L(s.himp.wo).filter(w=>NZ_DAY(w.d));s.himp.wo.forEach(w=>nzN(w,['min','kcal','km','ha','hx']));s.himp.wo.forEach(w=>{/* название тренировки входит в ключ слияния и нигде не выводится: не меняем его */const t=w.t;nzDeep(w);if(typeof t==='string')w.t=t})}}}if(nzObj(s.health))nzDeep(s.health);
  if(s.coachNote!=null&&(!nzObj(s.coachNote)||typeof s.coachNote.text!=='string'))s.coachNote=null});
 part(()=>{const t=s.settings;if(!nzObj(t))return;for(const k in NZ_SET)if(t[k]!=null)nzN(t,[k],NZ_SET[k]);if(nzObj(t.remind)&&!NZ_TM(t.remind.time))t.remind.time='18:00';if(t.mode!=null&&!['light','dark','auto'].includes(t.mode))t.mode='auto';nzS(t,['font','theme','skin','accent','duck','camFace','snd','pipKind','foodAdapt','m3dSex']);
  const r=t.rem;if(r!=null&&!nzObj(r))delete t.rem;else if(r){for(const k in r)if(!nzObj(r[k]))delete r[k];else{nzDeep(r[k]);['time','from','to'].forEach(q=>{if(r[k][q]!=null&&!NZ_TM(r[k][q]))delete r[k][q]});nzN(r[k],['late','every','wd'])}if(r.food&&r.food.t!=null)r.food.t=(Array.isArray(r.food.t)?r.food.t:[]).filter(NZ_TM)}
  if(t.hgoals!=null){if(nzObj(t.hgoals))nzN(t.hgoals,['kcal','steps','min']);else delete t.hgoals}/* программа на недели (progc.js) */if(t.prog!=null){const p=pgFix(t.prog);if(p)t.prog=p;else delete t.prog}if(t.progNo!=null)t.progNo=!!t.progNo;['cyc','fast','coach','bikeModes'].forEach(k=>{if(t[k]!=null){if(nzObj(t[k]))nzDeep(t[k]);else delete t[k]}});if(t.mods!=null&&!nzObj(t.mods))delete t.mods;
  /* личный раздел выключен — доступ ИИ к нему закрыт: строки с галочкой в «Доступе ИИ» у выключенного раздела нет, снять её было нечем */
  const m=t.mods,sh=s.share;if(m&&nzObj(sh))[['mood',m.mood!==false],['cycle',!!m.cycle],['intimW',!!m.intim],['intimN',!!m.intim&&!(s.profile&&+s.profile.age>0&&+s.profile.age<18)]].forEach(([k,on])=>{if(!on){if(sh[k])sh[k]=false;if(sh['w_'+k])sh['w_'+k]=false}})});
 part(()=>{/* id устройств стоят в разметке кнопок */if(Array.isArray(s.devices)){s.devices=L(s.devices);s.devices.forEach(x=>{nzS(x,['id','type','bid','dir','k']);nzN(x,['bat','seen'])})}
  /* корзина: удалённая близость (версии до 6.28 клали её сюда) и то, что лежало до очистки */nzN(s,['trashCl']);if(s.trash!=null)s.trash=(L(s.trash)||[]).filter(q=>typeof q.id==='string'&&!/^li:/.test(q.id)&&q.at>(s.trashCl||0))});
 return s}
