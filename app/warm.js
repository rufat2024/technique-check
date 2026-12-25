/* ===== 5.73: разминка перед силовой и заминка после. Обе выключаются в настройках (S.settings.warm, S.settings.cool) ===== */

/* движения разминки: общее, потом по зоне (верх, низ). Каждое по 30 с */
const WM_GEN=[['Шаг на месте','колени повыше, руки работают']];
const WM_UP=[['Круги плечами','вперёд и назад, без рывков'],['Круги руками','большая амплитуда, сначала вперёд, потом назад'],['Повороты корпуса','ноги на месте, руки свободно']];
const WM_LOW=[['Круги тазом','в обе стороны'],['Махи ногой','вперёд и назад, на полпути смени ногу'],['Приседы без веса','не спеша, пятки на полу']];
/* растяжка после: мышца → [название, подсказка] */
const WM_STR={chest:['Растяжка груди','ладонь в стену или косяк, развернись от руки; на полпути смени руку'],
 shoulders:['Растяжка плеч','прямую руку прижми к груди другой рукой; на полпути смени руку'],
 triceps:['Растяжка трицепса','локоть за голову, второй рукой мягко дави; на полпути смени руку'],
 lats:['Растяжка спины','потянись руками вверх и наклонись в сторону; на полпути смени сторону'],
 lowback:['Поза ребёнка','сядь на пятки, руки вперёд, лоб к полу'],
 quads:['Растяжка бедра спереди','стоя подтяни пятку к ягодице; на полпути смени ногу'],
 hams:['Растяжка бедра сзади','наклон к прямой ноге, спина ровная; на полпути смени ногу'],
 glutes:['Растяжка ягодиц','лёжа подтяни колено к груди; на полпути смени ногу'],
 calves:['Растяжка икр','шаг вперёд, задняя пятка на полу; на полпути смени ногу']};
const WM_UPM=['chest','shoulders','triceps','biceps','forearms','lats','traps'],WM_LOWM=['glutes','quads','hams','calves','lowback'];

/* силовые упражнения тренировки (активной или записи в истории) */
function wmStr(ex){return(ex||[]).filter(e=>e.kind!=='cardio'&&EX(e.id)&&kindOf(EX(e.id))!=='cardio')}
function wmMus(ex){const m=[];wmStr(ex).forEach(e=>(EX(e.id).m||[]).forEach(x=>{if(!m.includes(x))m.push(x)}));return m}
/* разминка: 5–6 движений по 30 с под то, что сегодня работает */
function wmPlan(ex){const m=wmMus(ex),up=m.some(x=>WM_UPM.includes(x)),low=m.some(x=>WM_LOWM.includes(x));
 let L=WM_GEN.slice();if(up&&low)L=L.concat(WM_UP.slice(0,2),WM_LOW.slice(0,2),[WM_LOW[2]]);else if(low)L=L.concat(WM_LOW,[WM_UP[2]]);else L=L.concat(WM_UP,[WM_LOW[0]]);
 return L.map(([n,h])=>({n,h,s:30}))}
/* заминка: спокойное дыхание и до 4 растяжек на главные мышцы тренировки */
function wmCool(ex){const m=wmMus(ex).filter(x=>WM_STR[x]).slice(0,4);if(!m.includes('lowback')&&m.length<4&&m.some(x=>WM_LOWM.includes(x)))m.push('lowback');
 return[{n:'Спокойное дыхание',h:'походи на месте, вдох носом, длинный выдох',s:30}].concat(m.map(x=>({n:WM_STR[x][0],h:WM_STR[x][1],s:30})))}
/* один разминочный подход перед первым упражнением с весом: около 60% рабочего, 8 повторов; вес такой, какой можно собрать */
function wmSet(a){const e=wmStr(a&&a.ex)[0];if(!e||e.sets.some(s=>s.done))return null;const w=e.sets[0]&&e.sets[0].w;if(!(w>=6))return null;const E=EX(e.id);
 let v=w*.6;const o=typeof invOptions==='function'?(invOptions(E)||[]).filter(x=>x>0):[];if(o.length>1){const lo=o.filter(x=>x<=v+.01);v=lo.length?lo[lo.length-1]:0}else v=Math.round(v);
 return v>0&&v<w-.01?{id:e.id,w:v,r:8}:null}
/* 6.33: картинка движения, если такое есть в справочнике */
const WM_ID={'Круги руками':'s_arm_circles','Махи ногой':'s_leg_swing','Повороты корпуса':'s_torso_twist','Растяжка груди':'s_chest','Поза ребёнка':'s_child','Растяжка бедра спереди':'s_quads','Растяжка бедра сзади':'s_hams','Растяжка икр':'s_calves'};
const wmPic=n=>{const id=WM_ID[n]||'';return id&&EX_ANI.has(id)?id:''};
function wmMin(L){return Math.max(1,Math.round(L.reduce((a,x)=>a+x.s,0)/60))}

/* окно с таймером: движение, сколько осталось, «Дальше»; в конце вызывает done(true), при закрытии раньше done(false) */
let WM_T=null;
function wmRun(title,L,done){let i=0,left=L[0].s,fin=false;const end=ok=>{if(fin)return;fin=true;clearInterval(WM_T);WM_T=null;done&&done(ok)};
 const draw=()=>{const x=L[i];$('wmN').textContent=x.n;{const id=wmPic(x.n),p=$('wmP');if(p.dataset.id!==id){p.dataset.id=id;p.innerHTML=id?`<img src="img/an/${id}.webp" style="background-image:url(img/at/${id}.webp)" alt="">`:''}}$('wmH').textContent=x.h;$('wmL').textContent=left;$('wmK').textContent=`${i+1} из ${L.length}`;$('wmNx').textContent=i<L.length-1?'Дальше':'Готово';$('wmBar').style.width=Math.round((i+(1-left/x.s))/L.length*100)+'%'};
 const step=()=>{if(i>=L.length-1){closeSheet();beep(2,880,.12);end(true);return}i++;left=L[i].s;beep(1,660,.08);say(L[i].n);draw()};
 sheet(`<div style="text-align:center"><div class="mut sm" id="wmK"></div><h2 id="wmN" style="margin:6px 0 4px"></h2><div class="mut sm" id="wmH" style="min-height:36px"></div><div id="wmP"></div>
  <div id="wmL" style="font-size:64px;font-weight:800;line-height:1.1;margin:8px 0">30</div>
  <div style="height:6px;border-radius:3px;background:var(--line,#ddd);overflow:hidden"><div id="wmBar" style="height:100%;width:0;background:var(--acc);transition:width .3s"></div></div>
  <button class="btn" id="wmNx" style="margin-top:14px">Дальше</button><button class="btn sec" id="wmEnd" style="margin-top:10px">Закончить</button></div>`,el=>{
   el.querySelector('#wmNx').onclick=step;el.querySelector('#wmEnd').onclick=()=>{closeSheet();end(false)}});
 draw();say(title+'. '+L[0].n);clearInterval(WM_T);
 WM_T=setInterval(()=>{if(!$('wmL')||!$('sheet').classList.contains('on')){end(false);return}left--;if(left<=0)step();else{if(left<=3)beep(1,520,.05);draw()}},1000)}

/* в тренировке: карточка до первого сделанного подхода */
function wmCard(a){if(S.settings.warm===false||!a||a.warm===0||a.ex.some(e=>e.sets.some(s=>s.done)))return'';if(!wmStr(a.ex).length)return'';
 const ws=wmSet(a),wl=ws?`Разминочный подход: ${esc(EX(ws.id).n)}, ${num(ws.w)} кг × ${ws.r}`:'';
 if(a.warm===1)return wl?`<div class="tip" id="wmCard" style="margin-top:6px;display:flex;gap:8px;align-items:center"><span class="sp">🔥 ${wl}</span><button class="ib" data-wm="x" aria-label="убрать">✕</button></div>`:'';
 return`<div class="tip" id="wmCard" style="margin-top:6px;display:flex;gap:8px;align-items:center"><span class="sp">🔥 <b>Разминка, ${wmMin(wmPlan(a.ex))} мин</b>${wl?`<div class="mut xs">Потом ${wl[0].toLowerCase()+wl.slice(1)}</div>`:''}</span><button class="pill acc" data-wm="go">Начать</button><button class="ib" data-wm="x" aria-label="пропустить разминку">✕</button></div>`}
{const f=window.woHero;if(typeof f==='function')window.woHero=function(a,nx){let h=f.apply(this,arguments);
 try{if(typeof SR==='object'&&SR)return h;const c=wmCard(a);if(c)h=h.replace('<div class="mut xs" id="woHrL"',c+'<div class="mut xs" id="woHrL"')}catch(x){}return h}}

/* в итогах: кнопка заминки, после неё итоги открываются снова */
{const f=window.woFinal;if(typeof f==='function')window.woFinal=function(rec,prs,view){const r=f.apply(this,arguments);
 try{const box=document.querySelector('#sheetIn .wfin');if(box&&!view&&S.settings.cool!==false&&!rec.cool&&wmStr(rec.ex).length&&!box.querySelector('#wfCool')){const L=wmCool(rec.ex);
   const tr=box.querySelector('.wotr');(tr||box.firstElementChild).insertAdjacentHTML('afterend',`<button class="btn sec" id="wfCool" style="margin-top:12px">🧘 Заминка, ${wmMin(L)} мин</button>`);
   box.querySelector('#wfCool').onclick=()=>wmRun('Заминка',L,ok=>{if(ok){rec.cool=1;save();toast('Заминка сделана')}woFinal(rec,prs,view)})}}catch(e){}return r}}

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-wm]');if(!b||!S.active)return;e.stopPropagation();const a=S.active;
 if(b.dataset.wm==='x'){a.warm=0;save();renderWo();return}
 wmRun('Разминка',wmPlan(a.ex),ok=>{if(!S.active)return;S.active.warm=ok?1:S.active.warm;save();if(ok)toast('Разминка сделана');renderWo()})});
