/* ===== Свои упражнения: создание и правка (6.02) =====
   Лежат в S.custom (id с буквой u), синхронизируются с аккаунтом вместе с остальным.
   Поля: n, t, k (reps|time|cardio), m, m2, eq, lv, p (на что похожа схема), one (один снаряд), alt (по очереди на сторону),
   tips, bad, src ('me' сам, 'ai' добавил ИИ по MCP: save_exercise). Общий каталог сюда не попадает. */
const MYX_MAX=200;
const MYX_PATS={squat:'Присед',lunge:'Выпад',hinge:'Наклон, тяга',bridge:'Мост',calf:'Подъём на носки',pushup:'Отжимание',bench:'Жим лёжа',fly:'Разводка',row:'Тяга в наклоне',shrug:'Шраги',pullup:'Подтягивание',ohp:'Жим вверх',lateral:'Махи',curl:'Сгибание рук',tri:'Разгибание рук',crunch:'Скручивание',legraise:'Подъём ног',plank:'Планка',bike:'Велотренажёр',jack:'Прыжки'};
const MYX_K={reps:'Повторы',time:'Секунды',cardio:'Минуты'};
const MYX_W={one:'Один вес',two:'В каждой руке',alt:'По сторонам'};
const myxLines=t=>String(t||'').split('\n').map(x=>x.trim().slice(0,200)).filter(Boolean).slice(0,8);
function myxSel(X){return X?{n:X.n,t:X.t,k:kindOf(X),m:(X.m||[]).slice(),m2:(X.m2||[]).slice(),eq:(X.eq||[]).filter(x=>x!=='none'||X.eq.length===1),lv:X.lv||1,p:MYX_PATS[X.p]?X.p:'squat',wm:X.alt?'alt':X.eq&&X.eq.includes('db')&&!X.one?'two':'one',tips:(X.tips||[]).join('\n'),bad:(X.bad||[]).join('\n')}:{n:'',t:'strength',k:'reps',m:[],m2:[],eq:['db'],lv:1,p:'squat',wm:'two',tips:'',bad:''}}
/* без id создаёт новое, с id правит своё */
function newExercise(id){const X=id?S.custom.find(x=>x.id===id):null;if(id&&!X)return;if(!X&&S.custom.length>=MYX_MAX){toast(`Своих упражнений уже ${MYX_MAX}, это предел`);return}
 const sel=myxSel(X),ch=(a,on,txt,hid)=>`<button class="chip ${on?'on':''}" ${a}${hid?' style="display:none"':''}>${txt}</button>`,grp=(g,h)=>`<div class="row wrapf" data-g="${g}" style="gap:6px">${h}</div>`;
 sheet(`<h2>${X?'Изменить упражнение':'Своё упражнение'}</h2><label class="f">Название</label><input id="nxN" maxlength="60" value="${esc(sel.n)}">
 <label class="f">Тип</label>${grp('t',Object.entries(TYPES).map(([a,b])=>ch(`data-v="${a}"`,sel.t===a,b)).join(''))}
 <label class="f">Что считать</label>${grp('k',Object.entries(MYX_K).map(([a,b])=>ch(`data-v="${a}"`,sel.k===a,b)).join(''))}
 <label class="f">Основные мышцы</label>${grp('m',Object.entries(MUS).map(([a,b])=>ch(`data-v="${a}"`,sel.m.includes(a),b.n)).join(''))}
 <label class="f">Помогают</label>${grp('m2',Object.entries(MUS).map(([a,b])=>ch(`data-v="${a}"`,sel.m2.includes(a),b.n)).join(''))}
 <label class="f">Оборудование</label>${grp('eq',Object.entries(EQUIP).map(([a,b])=>ch(`data-v="${a}"`,sel.eq.includes(a),b)).join(''))}
 <div id="nxWB"><label class="f">Вес</label>${grp('wm',Object.entries(MYX_W).map(([a,b])=>ch(`data-v="${a}"`,sel.wm===a,b)).join(''))}<div class="mut xs" id="nxWH" style="margin-top:6px"></div></div>
 <label class="f">Уровень</label>${grp('lv',[1,2,3].map(l=>ch(`data-v="${l}"`,sel.lv===l,LEVELS[l])).join(''))}
 <label class="f">Схема похожа на</label><select id="nxP">${Object.entries(MYX_PATS).map(([a,b])=>`<option value="${a}" ${sel.p===a?'selected':''}>${b}</option>`).join('')}</select>
 <label class="f">Как делать</label><textarea id="nxT" placeholder="Каждый совет с новой строки. Можно не заполнять">${esc(sel.tips)}</textarea>
 <label class="f">Ошибки</label><textarea id="nxB" placeholder="Каждая ошибка с новой строки. Можно не заполнять">${esc(sel.bad)}</textarea>
 <button class="btn" id="nxOk" style="margin-top:16px">${X?'Сохранить':'Создать'}</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  const q=s=>el.querySelector(s);
  /* окно не перерисовывается: длинная форма не прыгает наверх при каждом нажатии */
  const sync=()=>{el.querySelectorAll('[data-g]').forEach(g=>{const k=g.dataset.g,v=sel[k];g.querySelectorAll('.chip').forEach(b=>b.classList.toggle('on',Array.isArray(v)?v.includes(b.dataset.v):String(v)===b.dataset.v))});
   const db=sel.eq.includes('db');if(!db&&sel.wm==='two')sel.wm='one';q('[data-g=wm] [data-v=two]').style.display=db?'':'none';q('[data-g=wm] [data-v=two]').classList.toggle('on',sel.wm==='two');q('[data-g=wm] [data-v=one]').classList.toggle('on',sel.wm==='one');q('#nxWB').style.display=sel.k==='reps'?'':'none';
   q('#nxWH').textContent=sel.wm==='two'?'Записываешь вес одной гантели, в объём идут обе.':sel.wm==='alt'?'Повторы на одну сторону, в объём идут обе.':'Вес и повторы считаются как записаны.'};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-g] .chip');if(!b)return;const k=b.closest('[data-g]').dataset.g,v=b.dataset.v;
   if(k==='m'||k==='m2'||k==='eq'){sel[k]=sel[k].includes(v)?sel[k].filter(x=>x!==v):sel[k].concat(v);if(k==='m')sel.m2=sel.m2.filter(x=>x!==v);if(k==='m2')sel.m=sel.m.filter(x=>x!==v);if(k==='eq'&&sel[k].includes(v)){/* «свой вес» и снаряды вместе не отмечаются */sel.eq=v==='none'?['none']:sel.eq.filter(x=>x!=='none');if(v==='db'&&sel.wm==='one')sel.wm='two'}}
   else sel[k]=k==='lv'?+v:v;sync()});
  sync();
  q('#nxOk').onclick=()=>{const n=q('#nxN').value.replace(/[<>]/g,'').trim().slice(0,60);if(!n){toast('Введи название');return}if(!sel.m.length){toast('Выбери хотя бы одну основную мышцу');return}
   const low=t=>String(t).toLowerCase().replace(/ё/g,'е'),dup=allEx().find(e=>e.id!==id&&low(e.n)===low(n));if(dup){toast(dup.custom?'Своё упражнение с таким названием уже есть':'Такое упражнение уже есть в списке');return}
   const eq=sel.eq.length?sel.eq:['none'],reps=sel.k==='reps'&&sel.t!=='act'&&sel.t!=='stretch';
   const e=Object.assign(X||{id:'u'+uid(),custom:true,src:'me'},{n,t:sel.t,k:sel.t==='act'?'cardio':sel.t==='stretch'?'time':sel.k,eq,m:sel.m,m2:sel.m2,lv:sel.lv,p:q('#nxP').value,w:eq.includes('db')?'db':eq.includes('bb')?'bb':undefined,tips:myxLines(q('#nxT').value),bad:myxLines(q('#nxB').value)});
   if(reps&&sel.wm!=='two')e.one=true;else delete e.one;if(reps&&sel.wm==='alt')e.alt=true;else delete e.alt;
   if(!X)S.custom.push(e);save();closeSheet();renderLib();openEx(e.id);toast(X?'Сохранено':'Упражнение создано')}})}
/* карточка своего упражнения: «Изменить» и подпись, кто добавил */
{const f=window.openEx;window.openEx=function(id){const r=f.apply(this,arguments),E=EX(id);if(!E.custom||E.gone)return r;const d=$('exDel');
 if(d&&!$('exEdit')){d.insertAdjacentHTML('beforebegin',`<div class="mut xs" id="exSrc" style="margin:4px 0 8px">${E.src==='ai'?'Это упражнение добавил твой ИИ.':'Это твоё упражнение.'} Его можно изменить.</div><button class="btn sec" id="exEdit" style="margin-bottom:10px">Изменить</button>`);$('exEdit').onclick=()=>newExercise(id)}return r}}
