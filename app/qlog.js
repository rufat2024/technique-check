/* NookFit 5.95 «Удобство записи» (Rufat выбрал карточкой 23.12: «Запись и Отдых»).
   1. «Запись»: плитка в окне «+». Упражнение, подходы, повторы, вес, и запись сразу уходит в историю без запуска тренировки
      (без таймеров и отдыха). В записи истории пометка log:1; в цель недели не идёт, в нагрузку мышц и рекорды идёт.
      Выключатель S.settings.qlog (нет ключа = включено).
   2. «Отдых»: сколько человек на самом деле отдыхал после подхода. В подходе истории поле rs (секунды), у упражнения rp (отдых по плану).
      Отсчёт идёт от отметки подхода до начала следующего: «Начать подход» (srGo), иначе кнопка окна отдыха, иначе отметка следующего
      подхода минус время самого подхода. Дольше 20 минут не пишем: это простой, а не отдых. Выключатель S.settings.restLog. */
function qlOn(){return S.settings.qlog!==false}
function rsOn(){return S.settings.restLog!==false}

/* ===== «Запись» ===== */
let QL=null;
/* упражнение есть в справочнике (удалённое своё живёт только в истории, в «Запись» его не предлагаем) */
const qlLive=id=>allEx().some(e=>e.id===id);
function qlRecent(){const R=[];for(let i=S.hist.length-1;i>=0&&R.length<4;i--)(S.hist[i].ex||[]).forEach(e=>{if(R.length<4&&!R.includes(e.id)&&qlLive(e.id)&&kindOf(EX(e.id))!=='cardio')R.push(e.id)});return R}
function qlPick(id){const E=EX(id),k=kindOf(E),l=lastFor(id),it=newItem(id);
 QL={id,k,sets:k==='cardio'?1:(l&&l.sets.length)||it.sets,reps:(l&&l.sets[0]&&l.sets[0].reps)||it.reps,w:/* гравитрон: в поле помощь без знака */Math.abs((l&&l.sets[0]&&l.sets[0].w)||(isAsst(EX(id))&&!l?asstStart():0)),last:l}}
function qlLast(){for(let i=S.hist.length-1;i>=0;i--)if(S.hist[i].log&&S.hist[i].ex[0])return qlLive(S.hist[i].ex[0].id)?S.hist[i].ex[0].id:null;return null}
function qlOpen(keep){if(!keep||!QL){const R=qlRecent();qlPick(qlLast()||R[0]||'pushup')}
 const E=EX(QL.id),k=QL.k,R=qlRecent(),chips=[QL.id].concat(R.filter(x=>x!==QL.id)).slice(0,4),l=QL.last;
 const was=l?(k==='cardio'?(l.sets[0].reps||0)+' мин':l.sets.length+' × '+l.sets[0].reps+(k==='time'?' с':'')+wx(l.sets[0].w)):'';
 const st=(f,n,c,v,step)=>`<div class="qlt" style="--c:${c}"><span>${n}</span><input id="ql_${f}" type="number" inputmode="${f==='w'?'decimal':'numeric'}" aria-label="${n}" value="${v}"><div><button data-ql="${f},${-step}" aria-label="меньше">−</button><button data-ql="${f},${step}" aria-label="больше">+</button></div></div>`;
 sheet(`<div class="row"><h2 class="sp" style="margin:0">Запись</h2><span class="mut sm">сегодня</span></div><div class="mut sm">Упражнение без запуска тренировки: сразу в историю.</div>
 <button class="qle" id="qlEx"><span class="qli">${thumb(E)}</span><span class="sp"><b>${esc(E.n)}</b><span class="mut xs">${was?'в прошлый раз '+was:'ещё не делал'}</span></span><span class="mut">›</span></button>
 <div class="chips" id="qlRec" style="margin-top:10px">${chips.map(id=>`<button class="chip ${id===QL.id?'on':''}" data-qlx="${id}">${esc(EX(id).n)}</button>`).join('')}</div>
 <div class="qlg">${k==='cardio'?st('reps','минуты','#3a9be8',QL.reps,5):st('sets','подходы','#5b6cf0',QL.sets,1)+st('reps',k==='time'?'секунды':'повторы','#f5a623',QL.reps,k==='time'?5:1)+(k==='time'?'':st('w',isAsst(E)?'помощь, кг':'вес, кг','#35c26b',num(QL.w).replace(',','.'),1))}</div>
 <button class="btn" id="qlOk" style="margin-top:14px">Записать</button>`,el=>{
  const rd=()=>{['sets','reps','w'].forEach(f=>{const i=el.querySelector('#ql_'+f);if(i){const v=parseFloat(String(i.value).replace(',','.'));QL[f]=isFinite(v)?v:0}})};
  el.onclick=e=>{let b;if((b=e.target.closest('[data-ql]'))){rd();const[f,d]=b.dataset.ql.split(',');const mx=f==='sets'?20:f==='w'?500:f==='reps'&&QL.k!=='reps'?3600:999,mn=f==='w'?0:1;QL[f]=Math.min(mx,Math.max(mn,Math.round((QL[f]+ +d)*100)/100));el.querySelector('#ql_'+f).value=QL[f]}
   else if((b=e.target.closest('[data-qlx]'))){qlPick(b.dataset.qlx);qlOpen(true)}};
  el.querySelector('#qlEx').onclick=()=>{closeSheet();openPicker(ids=>{qlPick(ids[0]);qlOpen(true)},{one:true,title:'Что записать',ok:'Выбрать'})};
  el.querySelector('#qlOk').onclick=()=>{rd();const r=qlSave();if(r)toast(r)}})}
function qlSave(){const q=QL,E=EX(q.id),k=q.k,sets=k==='cardio'?1:Math.round(q.sets),reps=Math.round(q.reps),w=k==='reps'?Math.round(q.w*100)/100:0;
 if(!(sets>=1&&sets<=20)){toast('Подходы: от 1 до 20');return''}if(!(reps>=1&&reps<=(k==='reps'?999:3600))){toast((k==='cardio'?'Минуты':k==='time'?'Секунды':'Повторы')+': число больше нуля');return''}if(!(w>=0&&w<=500)){toast('Вес: от 0 до 500 кг');return''}
 return qlSave2(q,E,k,sets,reps,isAsst(E)?-w||0:w)}
function qlSave2(q,E,k,sets,reps,w){
 const P=exPrev(q.id),dur=k==='cardio'?reps*60:k==='time'?sets*reps:sets*Math.max(20,reps*3);
 const rec={date:today(),ts:Date.now(),title:E.n,log:1,dur,kcal:undefined,ex:[{id:q.id,kind:k,target:reps,full:true,sets:[...Array(sets)].map(()=>({reps,w}))}]};
 rec.kcal=kcalEst(rec)||undefined;S.hist.push(rec);save();closeSheet();try{render()}catch(e){}if(typeof nfwPush==='function')nfwPush();
 const pr=P.any&&k!=='cardio'&&(w>P.w||(!w&&reps>P.r));
 return(pr?'🏆 Рекорд! ':'✓ Записано: ')+E.n+' '+(k==='cardio'?reps+' мин':sets+' × '+reps+(k==='time'?' с':'')+(w?' × '+num(w)+' кг':''))}
{const t0=qaTiles;qaTiles=function(){const T=t0();if(qlOn()){const i=T.findIndex(t=>t[0]==='wo');T.splice(i<0?T.length:i+1,0,['log','✍️','Запись','#e0862f'])}return T};
 const a0=qaAction;qaAction=function(k,fromSheet){if(k==='log'){closeSheet();return qlOpen()}return a0.apply(this,arguments)}}

/* ===== «Отдых» ===== */
function rsClose(a,end){const r=a.rs;if(!r)return;const s=a.ex[r.i]&&a.ex[r.i].sets[r.j],sec=Math.round((end-r.t)/1000);if(s&&s.done&&sec>=0&&sec<=1200)s.rs=sec;delete a.rs}
{const d0=doneSet;doneSet=function(){const a=S.active,i=ed&&ed.i,j=ed&&ed.j,E=a&&a.ex[i],s=E&&E.sets[j],was=s&&s.done;const out=d0.apply(this,arguments);
  if(!a||S.active!==a||!s||!s.done||was)return out;const now=Date.now();
  /* прошлый отдых не закрыт кнопкой «Начать подход»: берём кнопку окна отдыха, иначе вычитаем время самого подхода */
  if(a.rs)rsClose(a,a.rs.e||now-1000*(s.dur||(E.kind==='time'?s.reps:s.reps*3)));
  if(rsOn()&&E.kind!=='cardio'&&nextSet())a.rs={i,j,t:now};save();return out};
 const g0=srGo;srGo=function(){const had=SR&&SR.t0;const out=g0.apply(this,arguments);if(SR&&SR.t0&&!had&&S.active&&S.active.rs){rsClose(S.active,SR.t0);save()}return out};
 $('rSkip').addEventListener('click',()=>{const a=S.active;if(a&&a.rs&&!a.rs.e&&!rest.cb)a.rs.e=Date.now()},true)}
/* итог по записи истории: [{id,plan,L:[сек]}] */
function rsOf(rec){return(rec.ex||[]).map(e=>({id:e.id,plan:e.rp||0,L:(e.sets||[]).map(s=>s.rs).filter(v=>v>=0)})).filter(x=>x.L.length)}
/* отдых на этом упражнении три раза подряд дольше плана на 20 с и больше: предложить поправить план */
function rsHint(rec){const c=rec.cx&&S.cx.find(x=>x.id===rec.cx);if(!c)return null;
 for(const e of rec.ex||[]){const it=(c.items||[]).find(i=>i.ex===e.id);if(!it||it.rsNo||!(it.rest>0))continue;
  const H=S.hist.filter(h=>h.cx===rec.cx).map(h=>(h.ex||[]).find(x=>x.id===e.id)).filter(x=>x&&x.sets.some(s=>s.rs>=0)).slice(-3);if(H.length<3)continue;
  const av=H.map(x=>{const L=x.sets.map(s=>s.rs).filter(v=>v>=0);return L.reduce((a,b)=>a+b,0)/L.length});if(!av.every(v=>v>=it.rest+20))continue;
  const to=Math.min(600,Math.round(av.reduce((a,b)=>a+b,0)/3/15)*15);if(to>it.rest)return{cx:c.id,ex:e.id,to,now:it.rest}}
 return null}
function rsHtml(rec){if(!rsOn())return'';const R=rsOf(rec);if(!R.length)return'';const all=R.flatMap(x=>x.L),av=Math.round(all.reduce((a,b)=>a+b,0)/all.length),mx=Math.max(...all);
 const pl=R.filter(x=>x.plan>0),pv=pl.length?Math.round(pl.reduce((a,x)=>a+x.plan*x.L.length,0)/pl.reduce((a,x)=>a+x.L.length,0)):0,h=rsHint(rec);
 const t=(c,v,n)=>`<div class="wot" style="--c:${c}"><span class="mut xs">${n}</span><b>${fmt(v)}</b></div>`;
 return`<div class="card" style="text-align:left" id="hvRs"><h3>Отдых между подходами</h3><div class="wotr">${pv?t('#5b6cf0',pv,'по плану'):''}${t('#f5a623',av,'в среднем')}${t('#ef6b5e',mx,'самый долгий')}</div>
 ${R.map(x=>`<div class="row" style="margin-top:8px;align-items:flex-start"><span class="sp">${esc(EX(x.id).n)}</span><span class="rsl">${x.L.map(v=>`<b${x.plan&&v>=x.plan+30?' class="lg"':''}>${fmt(v)}</b>`).join(' · ')}</span></div>`).join('')}
 ${h?`<div class="tip" id="rsTip" style="margin-top:12px">⏱ ${esc(EX(h.ex).n)}: третий раз подряд отдыхаешь дольше плана (${fmt(h.now)}).<div class="chips" style="margin-top:8px"><button class="chip on" data-rsset="${h.cx}|${h.ex}|${h.to}">Поставить ${fmt(h.to)}</button><button class="chip" data-rsno="${h.cx}|${h.ex}">Оставить</button></div></div>`:''}</div>`}
{const h0=histSets;histSets=function(rec){return h0.apply(this,arguments)+rsHtml(rec)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rsset],[data-rsno]');if(!b)return;const[cx,ex,to]=(b.dataset.rsset||b.dataset.rsno).split('|'),c=S.cx.find(x=>x.id===cx);if(!c)return;
 (c.items||[]).forEach(i=>{if(i.ex!==ex)return;if(b.dataset.rsset)i.rest=+to;else i.rsNo=1});save();const t=$('rsTip');if(t)t.remove();toast(b.dataset.rsset?'Отдых в плане: '+fmt(+to):'Хорошо, больше не предлагаю')});
