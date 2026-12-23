/* NookFit 6.07 «Стороны» и «Дыхание» (Rufat выбрал карточкой 23.12: «Все четыре»; макеты zapis-makety.png).
   1. «Стороны»: в упражнениях одной рукой или ногой (perSide) в окне подхода два числа, левая и правая.
      В подходе остаётся reps (меньшая сторона: по ней идут рекорды и подбор веса) и добавляются l и r.
      Если reps потом поправили в другом месте, l и r считаются устаревшими (sdHas) и не показываются.
      Выключатель S.settings.sides (нет ключа = включено): выключено = одно число, как раньше.
   2. «Дыхание»: под анимацией в тренировке две плитки, на каком движении вдох и на каком выдох. Для всех упражнений,
      по названию (brOf), своих данных не хранит. В первом подходе голос напоминает (если голос включён).
      Выключатель S.settings.breath. */
function sdOn(){return S.settings.sides!==false}
function brOn(){return S.settings.breath!==false}

/* ===== «Стороны» ===== */
function sdFor(X,kind){return sdOn()&&kind==='reps'&&typeof perSide==='function'&&perSide(X)}
/* число подхода: меньшая сторона; если одной стороной не делал совсем, то другая */
function sdReps(l,r){return l>0&&r>0?Math.min(l,r):Math.max(l,r)}
function sdHas(s){return!!s&&s.l>=0&&s.r>=0&&sdReps(s.l,s.r)===s.reps}
function sdRep(s,short){if(!sdOn()||!sdHas(s)||s.l===s.r)return String(s.reps||0);return short?s.l+'/'+s.r:'Л'+s.l+' П'+s.r}
function sdPl(n){const a=n%10,b=n%100;return n+' '+(a===1&&b!==11?'повтор':a>=2&&a<=4&&(b<12||b>14)?'повтора':'повторов')}
/* какая сторона отстаёт: по последним тренировкам с этим упражнением (до трёх), n = сколько раз подряд */
function sdGap(id){const H=[];for(let i=S.hist.length-1;i>=0&&H.length<3;i--){const e=(S.hist[i].ex||[]).find(x=>x.id===id);if(!e)continue;
  const L=(e.sets||[]).filter(s=>s.done!==false&&sdHas(s));if(!L.length)break;H.push(L.reduce((a,s)=>a+s.l-s.r,0))}
 if(!H.length||!H[0])return null;const sg=Math.sign(H[0]);let n=0;while(n<H.length&&Math.sign(H[n])===sg)n++;return{side:sg>0?'r':'l',d:Math.abs(H[0]),n}}
function sdTip(id){const g=sdGap(id);if(!g)return'';const R=g.side==='r';
 return`<div class="tip" id="sdTip" style="margin:0 0 10px">⚖ <b>${R?'Правая':'Левая'} отстаёт на ${sdPl(g.d)}.</b> ${g.n>=3?'Третью тренировку подряд.':g.n===2?'Вторую тренировку подряд.':'Так было в прошлый раз.'} Начни с ${R?'правой':'левой'}, пока она свежая.</div>`}
function sdDraw(){const b=document.querySelector('#sheetIn #sdBox');if(!b||!ed)return;b.querySelector('#sdL').textContent=ed.l;b.querySelector('#sdR').textContent=ed.r}
{const o0=openSet;openSet=function(i,j){const out=o0.apply(this,arguments);const a=S.active,E=a&&a.ex[i],s=E&&E.sets[j],box=document.querySelector('#sheetIn'),o=box&&box.querySelector('#seReps');
  if(!s||!o||!ed||ed.i!==i||ed.j!==j||box.querySelector('#sdBox')||!sdFor(EX(E.id),E.kind))return out;
  const has=sdHas(s);ed.l=has?s.l:ed.reps;ed.r=has?s.r:ed.reps;ed.sd={reps:ed.reps,l:ed.l,r:ed.r};
  const row=o.closest('.row');row.style.display='none';
  const t=(k,n,c)=>`<div class="qlt" style="--c:${c}"><span>${n}</span><output id="sd${k.toUpperCase()}">${ed[k]}</output><div><button data-sd="${k},-1" aria-label="${n}: меньше">−</button><button data-sd="${k},1" aria-label="${n}: больше">+</button></div></div>`;
  row.insertAdjacentHTML('afterend',`<div class="sdg" id="sdBox">${t('l','левая','#5b6cf0')}${t('r','правая','#f5a623')}</div>${sdTip(E.id)}`);
  const al=box.querySelector('#seAlt');if(al)al.innerHTML=al.innerHTML.replace(/: [^.]*\. Записывай число на одну сторону\./,': отметь, сколько вышло левой и сколько правой.');
  box.querySelector('#sdBox').onclick=e=>{const b=e.target.closest('[data-sd]');if(!b)return;const[k,d]=b.dataset.sd.split(',');ed[k]=Math.min(200,Math.max(0,ed[k]+ +d));sdDraw()};
  return out};
 const d0=doneSet;doneSet=function(){const a=S.active,e=ed,E=a&&e&&a.ex[e.i],s=E&&E.sets[e.j];if(!s)return d0.apply(this,arguments);
  const old={l:s.l,r:s.r},sd=!!(e.sd&&sdFor(EX(E.id),E.kind));
  if(sd){/* число поменяли мимо плиток (камера, голос): обе стороны равны ему */if(e.reps!==e.sd.reps&&e.l===e.sd.l&&e.r===e.sd.r)e.l=e.r=e.reps;e.reps=sdReps(e.l,e.r);e.sd.reps=e.reps;s.l=e.l;s.r=e.r}else{delete s.l;delete s.r}
  const out=d0.apply(this,arguments);
  /* подход не записался (ноль повторов): стороны как были */
  if(!(s.done&&s.reps===e.reps)){if(old.l==null)delete s.l;else s.l=old.l;if(old.r==null)delete s.r;else s.r=old.r}
  return out};
 /* камера или таймер подставили своё число в открытое окно: показываем его на обеих плитках */
 const f0=srFinish;srFinish=function(){const out=f0.apply(this,arguments);if(ed&&ed.sd&&ed.reps!==ed.sd.reps&&document.querySelector('#sheetIn #sdBox')){ed.l=ed.r=ed.reps;ed.sd={reps:ed.reps,l:ed.l,r:ed.r};sdDraw()}return out}}

/* ===== «Дыхание» ===== */
/* [движение на вдохе, движение на выдохе] или строка для упражнений без повторов. Правило одно: выдох на усилии. */
function brOf(E,kind){if(!E||kind==='cardio')return null;const n=String(E.n||'').toLowerCase().replace(/ё/g,'е');
 if(kind==='time'||/удержан|велосипед|ножниц|мертвый жук|паук/.test(n))return/прыж|спринт|бой|скалолаз|бег|велосипед|ножниц|жук|паук/.test(n)?'Дыши ритмично, не задерживай дыхание':'Дыши ровно и спокойно, не задерживай дыхание';
 if(/прыж|выпрыг|запрыг|берпи/.test(n))return'Выдох на толчке, вдох на приземлении';
 if(/станов|румынск|на прямых ногах|подтягиван/.test(n))return['Вниз','Вверх'];
 if(/разгибани\S* (одной )?рук\S* (на блоке|с канатом)(?!.*из-за головы)/.test(n))return['Возвращаешь','Жмёшь вниз'];
 if(/пуловер на блоке|тяга верхнего блока|тяга сверху/.test(n))return['Возвращаешь','Тянешь вниз'];
 if(/тяга|гребл/.test(n))return['Возвращаешь','Тянешь'];
 if(/обратн\S* (бабочк|разводк)|разведени/.test(n))return['Сводишь','Разводишь'];
 if(/бабочк|кроссовер|сведени|разводк/.test(n))return['Разводишь','Сводишь'];
 if(/скручивани|складк|локоть к колену|касания пяток/.test(n))return['Опускаешься','Скручиваешься'];
 if(/присед|жим|отжим|выпад|зашагив|мост|гуд морнинг|гиперэкст|подъем|мах|пуловер|молотк|бицепс|трицепс|шраг|взятие|носк|супермен|наклон|сгибани|разгибани|отведени|трастер|рывок|толчок|швунг|пистолет|выход силой|протяжк/.test(n))return['Вниз','Вверх'];
 return['Возврат','Усилие']}
function brHtml(E,kind){if(!brOn())return'';const b=brOf(E,kind);if(!b)return'';
 if(typeof b==='string')return`<div class="brl one" id="woBr"><div class="in"><b>${b}</b></div></div>`;
 return`<div class="brl" id="woBr"><div class="in"><b>${b[0]}: вдох</b><span>носом, корпус напряжён</span></div><div class="out"><b>${b[1]}: выдох</b><span>ртом, на усилии</span></div></div>`}
function brSay(E,kind){const b=brOf(E,kind);return!b?'':typeof b==='string'?b:b[0]+' вдох, '+b[1].toLowerCase()+' выдох'}
{const h0=woHero;woHero=function(a,nx){const out=h0.apply(this,arguments);if(!brOn())return out;const sr=typeof SR==='object'&&SR?SR:null,di=sr?sr.i:a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1,e=a.ex[di];
  return e?out.replace('<div class="woinf">',brHtml(EX(e.id),e.kind)+'<div class="woinf">'):out};
 /* первый подход упражнения: голос напоминает, как дышать (только если голос включён) */
 const g0=srGo;srGo=function(){const had=SR&&SR.t0;const out=g0.apply(this,arguments);
  if(SR&&SR.t0&&!had&&SR.j===0&&brOn()&&S.active&&S.active.ex[SR.i]){const e=S.active.ex[SR.i],t=brSay(EX(e.id),e.kind);if(t)setTimeout(()=>{try{say(t)}catch(x){}},500)}return out}}
