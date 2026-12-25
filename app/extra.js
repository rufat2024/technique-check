/* ===== 5.62 «Мелочи»: копия комплекса, пометки «легче / сложнее», выбор графика, звук, секундомер, фото своего упражнения ===== */

/* ---------- копия комплекса ---------- */
function cxCopy(id){const c=S.cx.find(x=>x.id===id);if(!c)return;const n=clone(c);n.id=uid();['gen','_s0','mt'].forEach(k=>delete n[k]);n.user=true;
 const base=(c.name||'Комплекс').replace(/ \(копия(?: \d+)?\)$/,'');let nm=base+' (копия)';for(let k=2;S.cx.some(x=>x.name===nm);k++)nm=base+` (копия ${k})`;n.name=nm;S.cx.splice(S.cx.indexOf(c)+1,0,n);save();return n}
{const f=window.renderCxe;window.renderCxe=function(){const r=f.apply(this,arguments),d=$('cxeDel');if(d&&!$('cxeCopy')){d.insertAdjacentHTML('beforebegin','<button class="ib" id="cxeCopy" title="Копия" aria-label="сделать копию">⧉</button>');
 $('cxeCopy').onclick=()=>{const c=cxEdit;c.name=$('cxeName').value.trim()||c.name;if(!c.items.length){toast('Сначала добавь упражнения');return}const n=cxCopy(c.id);renderCx();editCx(n.id);$('cxe').scrollTop=0;toast('Копия готова, меняй её')}}return r}}

/* ---------- «легче / сложнее» ---------- */
function exTag(E,x){const a=E.lv||2,b=x.lv||2;if(b<a)return['легче','#35c26b'];if(b>a)return['сложнее','#f0564f'];const s=e=>(e.eq||[]).filter(q=>q!=='bench').sort().join();return s(E)!==s(x)?['другой снаряд','#5b6cf0']:['похожее','#8b93a1']}
function exTagHtml(E,x){const t=exTag(E,x);return`<span class="xs extag" style="flex:none;padding:3px 8px;border-radius:9px;font-weight:700;color:${inkA(t[1])};background:${mixA(t[1],14)}">${t[0]}</span>`}
/* замены не сложнее исходного и одна посложнее, если она подходит под инвентарь */
function exAltsMix(E){if(E.t==='act')return[];const L=exAlts(E),up=allEx().filter(x=>x.id!==E.id&&x.m[0]===E.m[0]&&(x.t==='stretch'||x.t==='act'?x.t===E.t:E.t!=='stretch'&&E.t!=='act')&&kindOf(x)===kindOf(E)&&(x.lv||2)>(E.lv||2)&&!L.includes(x)&&!invLimit(x).length&&x.eq.every(q=>q==='none'||S.profile.equip.includes(q))&&machOk(x)).sort((a,b)=>a.lv-b.lv)[0];return up&&!L.some(x=>(x.lv||2)>(E.lv||2))?L.slice(0,3).concat(up):L}
{const f=window.renderPick;window.renderPick=function(){const r=f.apply(this,arguments);try{if(pickOpt.one&&pickOpt.base){const E=EX(pickOpt.base);$('pick').querySelectorAll('.libl [data-pk]').forEach(b=>{const x=EX(b.dataset.pk);if(x.m[0]!==E.m[0]||b.querySelector('.extag'))return;const h=b.querySelector('h3');if(h)h.insertAdjacentHTML('beforeend',' '+exTagHtml(E,x))})}}catch(e){}return r}}

/* ---------- график упражнения: что показывать ---------- */
let EXCH='';/* выбранный показатель, общий для всех карточек, пока приложение открыто */
function exSeries(id,st){const wm=wMul(id),sum=(s,f)=>s.sets.reduce((a,x)=>a+f(x),0),u=st.k==='time'?'с':st.k==='cardio'?'мин':'повт.';
 const top=st.as?{n:'Помощь',t:'наименьшая помощь тренажёра, кг',f:s=>s.top}:{n:st.byW?'Вес':'Подход',t:st.byW?'лучший вес, кг':'лучший подход, '+u,f:s=>s.top},all={n:st.k==='reps'?'Повторы':'Всего',t:'всего за тренировку, '+u,f:s=>sum(s,x=>x.reps||0)};
 return st.byW?{top,vol:{n:'Объём',t:'поднято за тренировку, кг',f:s=>sum(s,x=>(x.w||0)*(x.reps||0)*wm)},rm:{n:'1ПМ',t:'расчётный вес на один раз, кг',f:s=>Math.max(...s.sets.map(x=>x.w>0&&x.reps>0?(x.reps===1?x.w:x.w*(1+Math.min(x.reps,15)/30)):0))},all}:{top,all}}
function exProgHtml(id,st){const Z=exSeries(id,st),k=Z[EXCH]?EXCH:'top',z=Z[k],L=st.ses.slice(-12),v=L.map(s=>+z.f(s).toFixed(1)),lo=Math.min(...v),hi=Math.max(...v),W=300,H=80,sp=hi-lo||1;
 const pt=v.map((x,i)=>[(i/(v.length-1)*W).toFixed(1),(H-6-(x-lo)/sp*(H-14)).toFixed(1)]),d=+(v[v.length-1]-v[0]).toFixed(1),N=x=>num(x>=100?Math.round(x):x),un=/кг$/.test(z.t)?' кг':' '+z.t.split(', ').pop();
 const hint=st.as&&k==='top'?(d<0?`Помощь меньше на ${N(-d)} кг за ${L.length} ${plur(L.length,'тренировку','тренировки','тренировок')}. Ты становишься сильнее.`:d>0?`Помощь выросла на ${N(d)} кг. Это нормально после перерыва, возвращайся постепенно.`:'Помощь не меняется. Когда все подходы идут чисто, убавь её на шаг.'):d>0?`Рост на ${N(d)}${un} за ${L.length} ${plur(L.length,'тренировку','тренировки','тренировок')}. Продолжай в том же темпе.`:d<0?`Стало меньше на ${N(-d)}${un}. Проверь сон, питание и не пропускай разминку.`:'Результат стоит на месте. Попробуй добавить один повтор в последнем подходе.';
 return`<div class="card" id="exProg" data-id="${esc(id)}"><div class="row"><h3 class="sp">📈 Прогресс</h3><span class="mut xs">${z.t}</span></div>
 <div class="row wrapf" style="gap:6px;margin-top:8px">${Object.entries(Z).map(([a,b])=>`<button class="chip ${a===k?'on':''}" data-exch="${a}">${b.n}</button>`).join('')}</div>
 <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:90px;margin-top:6px" preserveAspectRatio="none"><path d="M0 ${H} L${pt.map(p=>p.join(' ')).join(' L')} L${W} ${H}Z" fill="${mixA('var(--acc)',14)}"/><path d="M${pt.map(p=>p.join(' ')).join(' L')}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
 <div class="row mut xs"><span class="sp">${dshort(L[0].d)}: ${N(v[0])}</span><span>${dshort(L[L.length-1].d)}: ${N(v[v.length-1])}</span></div><div class="tip" style="margin-top:8px">💡 ${hint}</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-exch]');if(!b)return;const c=b.closest('#exProg');EXCH=b.dataset.exch;c.outerHTML=exProgHtml(c.dataset.id,exStats(c.dataset.id))});

/* ---------- звук сигнала ---------- */
function sndSheet(){const s=S.settings,draw=()=>sheet(`<h2>Звук сигнала</h2><div class="row wrapf" style="gap:8px;margin-top:10px">${Object.entries(SND).map(([k,z])=>`<button class="chip ${(s.snd||'')===k?'on':''}" data-sn="${k}">${z[0]}</button>`).join('')}</div>
 <label class="f">Громкость</label><div class="row wrapf" style="gap:8px">${[[1,'Тише'],[2,'Обычно'],[3,'Громче']].map(([v,n])=>`<button class="chip ${(s.sndV||2)===v?'on':''}" data-sv="${v}">${n}</button>`).join('')}</div>
 <div class="mut xs" style="margin-top:10px">Когда приложение свёрнуто, звучит сигнал уведомлений телефона.</div><button class="btn" data-close style="margin-top:14px">Готово</button>`,el=>el.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;if(b.dataset.sn!=null)s.snd=b.dataset.sn;else s.sndV=+b.dataset.sv;save();draw();beep(3,988);if($('stg').classList.contains('on'))renderSet()}));draw()}
document.addEventListener('click',e=>{if(e.target.closest('[data-sndset]'))sndSheet()});

/* ---------- секундомер: идёт и при закрытом окне ---------- */
const SW={t0:0,acc:0,laps:[]};
const swMs=()=>SW.acc+(SW.t0?Date.now()-SW.t0:0);
const swFmt=(ms,d)=>{const s=ms/1000;return fmt(Math.floor(s))+(d?','+Math.floor(s*10%10):'')};
function swTxt(){return SW.t0||SW.acc?swFmt(swMs()):'Секундомер'}
function swSheet(){sheet(`<h2>Секундомер</h2><div id="swT" style="font-size:56px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;margin:14px 0">0:00,0</div><div class="grid2"><button class="btn sec" id="swR"></button><button class="btn" id="swG"></button></div><div class="list" id="swL" style="margin-top:12px"></div><button class="btn sec" data-close style="margin-top:12px">Свернуть</button>`,el=>{
 const q=s=>el.querySelector(s),dr=()=>{q('#swG').textContent=SW.t0?'Пауза':SW.acc?'Дальше':'Старт';q('#swR').textContent=SW.t0?'Круг':'Сброс';q('#swL').innerHTML=SW.laps.map((x,i)=>`<div class="row sm"><span class="sp mut">Круг ${i+1}</span><b>${swFmt(x-(SW.laps[i-1]||0),1)}</b></div>`).reverse().join('');swTick()};
 q('#swG').onclick=()=>{if(SW.t0){SW.acc=swMs();SW.t0=0}else SW.t0=Date.now();beep(1,660,.08);dr()};
 q('#swR').onclick=()=>{if(SW.t0)SW.laps.push(swMs());else{SW.acc=0;SW.laps=[]}dr()};dr()})}
function swTick(){const t=$('swT');if(t)t.textContent=swFmt(swMs(),1);document.querySelectorAll('.swL').forEach(o=>o.textContent=swTxt())}
setInterval(()=>{if(SW.t0)swTick()},100);
document.addEventListener('click',e=>{if(e.target.closest('[data-swo]'))swSheet()});

/* ---------- фото своего упражнения: маленькая копия хранится вместе с упражнением и видна на всех телефонах ---------- */
const EXPH_MAX=20;/* 20 фото по ~10 КБ: заметно меньше предела облака */
function exPhShrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();i.onerror=()=>{URL.revokeObjectURL(u);no()};i.onload=()=>{const k=Math.min(1,256/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.6))};i.src=u})}
function exPhPick(cb){if(S.custom.filter(exPh).length>=EXPH_MAX){toast(`Фото уже у ${EXPH_MAX} упражнений, это предел`);return}const i=document.createElement('input');i.type='file';i.accept='image/*';i.id='exPhF';i.className='hidden';document.querySelectorAll('#exPhF').forEach(x=>x.remove());document.body.appendChild(i);
 i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;try{cb(await exPhShrink(f))}catch(e){toast('Не получилось прочитать фото')}};i.click()}
{const f=window.openEx;window.openEx=function(id){const r=f.apply(this,arguments),E=EX(id);if(!E.custom||E.gone)return r;const p=exPh(E),box=$('exAnim');if(p){cancelAnimationFrame(animRaf);box.innerHTML=`<img src="${p}" alt="" style="width:100%;height:100%;object-fit:contain">`}
 box.insertAdjacentHTML('afterend',`<div class="row" style="gap:8px;margin:-4px 0 12px"><button class="btn sec s" id="exPhB">📷 ${p?'Другое фото':'Добавить фото'}</button>${p?'<button class="btn sec s" id="exPhX">Убрать фото</button>':''}</div>`);
 $('exPhB').onclick=()=>exPhPick(d=>{const x=S.custom.find(q=>q.id===id);if(!x)return;x.ph=d;save();openEx(id);renderLib()});if($('exPhX'))$('exPhX').onclick=()=>{const x=S.custom.find(q=>q.id===id);if(x){delete x.ph;save();openEx(id);renderLib()}};return r}}
