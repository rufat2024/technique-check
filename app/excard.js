/* ===== Карточка упражнения: старт, рекорды, прогресс, мышцы в процентах, комплексы, аналоги ===== */
function exStats(id){const k=kindOf(EX(id));const ses=[];S.hist.forEach(h=>{const e=(h.ex||[]).find(x=>x.id===id);if(e&&e.sets.length)ses.push({d:h.date,sets:e.sets})});
 const as=isAsst(EX(id));let w=as?-1e9:0,r=0,vol=0,tot=0,n=0;const wm=typeof wMul==='function'?wMul(id):1;ses.forEach(s=>{let v=0;s.sets.forEach(x=>{w=Math.max(w,x.w||0);r=Math.max(r,x.reps||0);v+=(x.w||0)*(x.reps||0)*wm;n++});vol=Math.max(vol,v);tot+=v;s.top=as?/* гравитрон: наименьшая помощь за тренировку, числом без знака */-Math.max(...s.sets.map(x=>x.w||0))||0:k==='reps'&&s.sets.some(x=>x.w)?Math.max(...s.sets.map(x=>x.w||0)):Math.max(...s.sets.map(x=>x.reps||0));s.vol=v});
 return{k,ses,w,r,vol,tot,n,as,byW:k==='reps'&&w>0}}
function exAlts(E){const inv=typeof invFit==='function'?invFit:null;/* замена не сложнее исходного: прыжковые выпады вместо приседа без веса это усложнение, а не замена */const lv=x=>x.lv||2,el=lv(E);let L=allEx().filter(x=>x.id!==E.id&&x.m[0]===E.m[0]&&kindOf(x)===kindOf(E)&&!(typeof invLimit==='function'&&invLimit(x).length));const easy=L.filter(x=>lv(x)<=el&&!/прыж|прыг/i.test(x.n||'')||/прыж|прыг/i.test(E.n||''));if(easy.length>=2)L=easy;return L.sort((a,b)=>(inv?(inv(b)?1:0)-(inv(a)?1:0):0)||Math.abs(a.lv-E.lv)-Math.abs(b.lv-E.lv)).slice(0,4)}
function exExtra(id){const E=EX(id),st=exStats(id),u=st.k==='time'?' с':st.k==='cardio'?' мин':' повт.';const el=h=>{const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild};
 const wrap=$('exd').querySelector('.wrap');const cards=[...wrap.querySelectorAll('.card')];const byH=t=>cards.find(c=>{const h=c.querySelector('h3');return h&&h.textContent.trim()===t});
 /* старт */
 const mode=$('exMode')||$('exAnim');mode.insertAdjacentElement('afterend',el(`<button class="btn" id="exStart" style="margin:0 0 10px">▶ Начать тренировку с этим упражнением</button>`));
 $('exStart').onclick=async()=>{const it=newItem(id);const l=lastFor(id);if(l&&l.sets[0]&&l.sets[0].w)it.w=l.sets[0].w;closeFull('exd');await startItems(E.n,[it],null)};
 /* мышцы в процентах */
 const mc=byH('Мышцы');if(mc){const p=E.m.length,all=[...E.m.map(m=>[m,Math.round(70/p)]),...(E.m2||[]).map(m=>[m,Math.round(30/Math.max(1,(E.m2||[]).length))])];
  mc.innerHTML=`<h3>Задействованные мышцы</h3>${all.map(([m,v],i)=>`<button class="exm" data-msh="${m}"><span>${MUS[m].n}</span><div class="bar"><i style="width:${Math.min(100,v*100/Math.max(...all.map(x=>x[1])))}%;background:${i<p?'var(--acc)':'#9aa3b2'}"></i></div><b>${v}%</b></button>`).join('')}<div class="mut xs" style="margin-top:6px">Примерная доля нагрузки: основные и вспомогательные мышцы.</div>`}
 const anchor=mc||wrap.lastElementChild;let html='';
 /* рекорды */
 html+=`<div class="card" id="exRec"><h3>🏆 Рекорды</h3>${st.n?`<div class="wotr">${st.byW?`<div class="wot" style="--c:#f5a623"><span class="mut xs">макс. вес</span><b>${num(st.w)} кг</b></div>`:st.as?`<div class="wot" style="--c:#f5a623"><span class="mut xs">мин. помощь</span><b>${st.w<0?num(-st.w)+' кг':'без помощи'}</b></div>`:''}<div class="wot" style="--c:#5b6cf0"><span class="mut xs">макс. за подход</span><b>${st.r}${u}</b></div>${st.byW?`<div class="wot" style="--c:#8b6cf0"><span class="mut xs">объём за тренировку</span><b>${Math.round(st.vol)} кг</b></div>`:''}<div class="wot" style="--c:#35c26b"><span class="mut xs">тренировок</span><b>${st.ses.length}</b></div></div>`:'<div class="mut sm" style="margin-top:6px">Рекордов пока нет. Сделай первую тренировку, и здесь появятся лучший вес, повторы и объём.</div>'}</div>`;
 /* прогресс */
 if(st.ses.length>=2)html+=exProgHtml(id,st);
 /* комплексы */
 const cx=S.cx.filter(c=>c.items.some(i=>i.ex===id));if(cx.length)html+=`<div class="card" id="exCx"><h3>В комплексах</h3><div class="list" style="margin-top:6px">${cx.map(c=>`<button class="row exrow" data-excx="${c.id}"><span class="sp">${esc(c.name)}</span><span class="mut xs">${c.items.length} упр. ›</span></button>`).join('')}</div></div>`;
 /* аналоги */
 const al=exAltsMix(E);if(al.length)html+=`<div class="card" id="exAlt"><h3>Чем заменить</h3><div class="list" style="margin-top:6px">${al.map(x=>`<button class="row exrow" data-ex="${x.id}"><div class="th" style="width:44px;height:44px;flex:none">${thumb(x)}</div><span class="sp" style="text-align:left">${esc(x.n)}<div class="mut xs">${esc(x.eq.map(q=>EQUIP[q]).join(', '))}</div></span>${exTagHtml(E,x)}<span class="mut">›</span></button>`).join('')}</div></div>`;
 anchor.insertAdjacentHTML('afterend',html);
 wrap.querySelectorAll('#exAlt [data-ex]').forEach(b=>b.onclick=e=>{e.stopPropagation();openEx(b.dataset.ex);$('exd').scrollTop=0});
 wrap.querySelectorAll('[data-excx]').forEach(b=>b.onclick=()=>{closeFull('exd');show('cx');const c=document.querySelector(`[data-cx="${b.dataset.excx}"]`);if(c)c.scrollIntoView({block:'center'})})}
{const oe=openEx;openEx=function(id){const r=oe.apply(this,arguments);try{exExtra(id)}catch(e){if(typeof dbgErr==='function')dbgErr('excard: '+e.message)}return r}}
