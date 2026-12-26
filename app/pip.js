/* Маленькое окно тренировки поверх других приложений: пульс, таймер, что сейчас.
   Включается в настройках; окно появляется, когда во время тренировки уходишь в другое приложение. */
const PIP={on:false,sent:null,sup:null,t:null};
const pipPlug=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Pip||null;
function pipWant(){return!!(S.settings.pip&&S.active&&S.settings.pipKind!=='float')}
/* плавающее окно с прозрачностью: отдельный вид мини-окна, нужно разрешение «поверх других приложений» */
const flPlug=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Float||null;
function flState(){const a=S.active,on=!!(S.settings.pip&&S.settings.pipKind==='float'&&a);if(!on)return{on:false};const i=pipInfo(),hr=typeof HR!=='undefined'&&HR.bpm&&Date.now()-HR.at<20000?String(HR.bpm):'';
 /* 6.35: в фоне Android усыпляет страницу, и присланный текстом таймер замирал. Поэтому окну уходит расписание: ends — когда кончается каждый этап, names — их названия, over — что писать после конца, from — от чего считать «всего». Дальше оно считает само (NfLogic.plan). Само расписание не меняется, поэтому и слать его каждую секунду незачем */
 let mode='text',ts=0,pl=null;const sr=typeof SR!=='undefined'&&SR&&SR.t0&&a.ex[SR.i];if(i.k==='bike'&&bike.run){let t=bike.start;pl={ends:bike.phases.map(p=>Math.round(t+=p.s*1000)),names:bike.phases.map(p=>p.n),over:'Сверх плана',from:Math.round(bike.start+(bike.skip||0)*1000)}}else if(i.k==='rest')pl={ends:[rest.end],names:['Отдых'],over:'Пора дальше',from:0};else if(i.k==='set'&&sr&&sr.kind==='time'&&sr.sets[SR.j])pl={ends:[SR.t0+sr.sets[SR.j].reps*1000],names:['Подход'],over:'Время вышло',from:0};else if(i.k==='set'&&sr){mode='up';ts=SR.t0}else if(i.sub==='время тренировки'){mode='up';ts=a.start+(typeof woIdle==='function'?woIdle(a):0)}/* без перерыва >20 мин, как в шапке (разбор 5.37, Б2) */
 const th=document.documentElement.dataset.theme,light=th?th==='light':!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);
 const live=pl||mode!=='text';if(pl)mode='plan';return{on:true,ex:i.ex||'',t:pl?pl.names[0]:i.t||'',big:live?'':i.big||'',sub:pl&&pl.ends.length>1?'':i.sub||'',hr,/* пульс старше полуминуты окно прячет само */hrAt:hr?Math.floor(Date.now()/1e4)*1e4:0,mode,ts,...(pl||{}),alpha:(S.settings.pipA||85)/100,light}}
async function flSync(){const P=flPlug();if(!P)return;const s=flState(),k=JSON.stringify(s);if(k===PIP.fl)return;PIP.fl=k;try{await P.state(s)}catch(e){}}
setInterval(flSync,1000);
/* плавающее окно не появится без разрешения «поверх других приложений»: проверяем во время тренировки, пишем в журнал и подсказываем один раз */
async function flPermCheck(){const P=flPlug();if(!P||!(S.settings.pip&&S.settings.pipKind==='float'&&S.active))return;try{const r=await P.perm();const ok=!!(r&&r.ok);if(PIP.flPerm!==ok&&typeof dbgLog==='function')dbgLog('экран','мини-окно: разрешение поверх приложений '+(ok?'есть':'нет'));PIP.flPerm=ok;
 if(!ok&&PIP.flWarn!==S.active.start&&$('wo').classList.contains('on')){PIP.flWarn=S.active.start;toast('Мини-окно не покажется: нет разрешения «поверх других приложений». Настройки → Мини-окно → Разрешить')}}catch(e){}}
setInterval(flPermCheck,5000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.active&&S.settings.pip&&typeof dbgLog==='function')dbgLog('экран','свернул в тренировке: мини-окно '+(S.settings.pipKind==='float'?'плавающее, разрешение '+(PIP.flPerm===false?'нет':PIP.flPerm?'есть':'не проверено'):'обычное, система '+(PIP.sup?'умеет':'не умеет')))});
const pipSet=on=>{S.settings.pip=on;save();PIP.sent=null;PIP.fl=null;pipSync();flSync();const t=$('pipTg');if(t)t.classList.toggle('on',on)};
function pipSheet(){const P=flPlug(),k=S.settings.pipKind==='float'?'float':'pip';
 sheet(`<h2>Мини-окно</h2><div class="mut sm">Во время тренировки ушёл в другое приложение, а таймер, упражнение и пульс остаются в маленьком окне. Нажатие на окно возвращает сюда.</div>
 <div class="srow" style="margin-top:10px"><div class="sp">Показывать мини-окно</div><span class="tg ${S.settings.pip?'on':''}" id="ppOn"></span></div>
 <label class="f">Вид окна</label><div class="chips" id="ppKind"><button class="chip ${k==='pip'?'on':''}" data-v="pip">Обычное</button><button class="chip ${k==='float'?'on':''}" data-v="float">Плавающее</button></div>
 <div class="mut xs" style="margin-top:6px">Обычное: системное окно, прозрачным не бывает. Плавающее: можно настроить прозрачность и перетаскивать, но телефон попросит разрешение «поверх других приложений».</div>
 <div id="ppFl" style="display:${k==='float'?'block':'none'}"><label class="f">Прозрачность: <b id="ppAv">${100-(S.settings.pipA||85)}%</b></label><input type="range" id="ppA" min="0" max="70" step="5" value="${100-(S.settings.pipA||85)}" style="width:100%">
 <div id="ppDemo" style="margin:10px auto 0;width:190px;padding:10px 14px;border-radius:18px;border:1px solid var(--line,#d6dcee);background:var(--bg);text-align:center;opacity:${(S.settings.pipA||85)/100}"><b style="font-size:14px">Жим гантелей</b><div class="mut xs">Отдых</div><b style="font-size:30px">0:45 ❤ 112</b><div class="mut xs">так будет выглядеть</div></div>
 <div class="tip" id="ppPerm" style="margin-top:10px;display:none">Нужно разрешение «поверх других приложений». <button class="lnk" id="ppAsk">Разрешить ›</button></div></div>
 <button class="btn" style="margin-top:14px" data-close>Готово</button>`,el=>{const q=s=>el.querySelector(s);
  const perm=async()=>{if(!P||S.settings.pipKind!=='float'){q('#ppPerm').style.display='none';return}try{const r=await P.perm();q('#ppPerm').style.display=r.ok?'none':'block'}catch(e){}};
  q('#ppOn').onclick=()=>{pipSet(!S.settings.pip);q('#ppOn').classList.toggle('on',!!S.settings.pip)};
  q('#ppKind').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;S.settings.pipKind=b.dataset.v;save();q('#ppKind').querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c===b));q('#ppFl').style.display=b.dataset.v==='float'?'block':'none';PIP.sent=null;PIP.fl=null;pipSync();flSync();perm()};
  q('#ppA').oninput=()=>{const v=+q('#ppA').value;S.settings.pipA=100-v;q('#ppAv').textContent=v+'%';q('#ppDemo').style.opacity=(100-v)/100;save();PIP.fl=null;flSync()};
  q('#ppAsk').onclick=()=>{if(P)P.ask();const t=setInterval(()=>{if(!document.getElementById('ppPerm'))return clearInterval(t);perm()},1500)};perm()})}
async function pipSync(){const P=pipPlug();if(!P)return;const w=pipWant();if(w===PIP.sent)return;PIP.sent=w;try{const r=await P.set({on:w});PIP.sup=!!r.supported}catch(e){}}
/* что показывать: идёт велотренажёр, отдых, подход или пауза между ними */
function pipInfo(){const a=S.active;if(!a)return{t:'Тренировка закончена',big:'',sub:'нажми, чтобы открыть'};const tx=id=>{const o=$(id);return o?o.textContent.trim():''};
 if(bike.run||bike.paused&&$('bk').classList.contains('on'))return{k:'bike',ex:EX(a.ex[bike.item]?a.ex[bike.item].id:'bike').n,t:tx('bkPhase'),big:tx('bkLeft'),sub:tx('bkTotal'),c:$('bkPhase').style.color||'#c8f04a'};
 if($('rest').classList.contains('on')&&rest.end){const nx=curSet(),l=(rest.end-Date.now())/1000;return{k:'rest',ex:nx?EX(a.ex[nx[0]].id).n:'',t:l>0?'Отдых':'Пора дальше',big:l>0?fmt(Math.ceil(l)):'+'+fmt(Math.floor(-l)),sub:nx?'дальше: '+EX(a.ex[nx[0]].id).n:'',c:'#7cc4ff'}}
 if(typeof SR!=='undefined'&&SR&&a.ex[SR.i]){const e=a.ex[SR.i];return{k:'set',ex:EX(e.id).n,t:'Подход',big:tx('srT')||'идёт',sub:'подход '+(SR.j+1)+' из '+e.sets.length,c:'#c8f04a'}}
 const nx=curSet();return{ex:nx?EX(a.ex[nx[0]].id).n:'',t:nx?'Дальше':'Все подходы сделаны',big:fmt((Date.now()-a.start-(typeof woIdle==='function'?woIdle(a):0))/1000),sub:'время тренировки',c:'#fff'}}
function pipDraw(){let o=$('pipv');if(!o){o=document.createElement('div');o.id='pipv';document.body.appendChild(o)}const i=pipInfo(),hr=typeof HR!=='undefined'&&HR.bpm&&Date.now()-HR.at<20000?HR.bpm:0;
 o.innerHTML=`${i.ex?`<div class="pve">${esc(i.ex)}</div>`:''}<div class="pvt"><i style="background:${i.c&&i.c!=='#fff'?i.c:'var(--acc)'}"></i>${esc(i.t||'')}</div><div class="pvr"><b class="pvb">${esc(i.big||'')}</b>${hr?`<span class="pvh">❤ ${hr}</span>`:''}</div><div class="pvs">${esc(i.sub||'')}</div>`}
function pipMode(on){PIP.on=on;clearInterval(PIP.t);let o=$('pipv');if(on){pipDraw();$('pipv').classList.add('on');PIP.t=setInterval(pipDraw,400)}else if(o)o.classList.remove('on');try{if(typeof dbgLog==='function')dbgLog('экран',on?'мини-окно открыто':'мини-окно закрыто')}catch(e){}}
window.addEventListener('pipmode',e=>pipMode(!!(e.detail&&e.detail.on)));
setInterval(pipSync,2000);
/* строка в настройках тренировки */
{const rs=renderSet;renderSet=function(){rs();try{const c=$('coRow');if(!c||$('pipRow'))return;const d=document.createElement('button');d.className='srow';d.id='pipRow';d.style.cssText='width:100%;text-align:left';
  d.innerHTML=`<div class="sp">Мини-окно<div class="mut xs">${pipPlug()?'во время тренировки открыл видео или другое приложение, а таймер и пульс остаются в маленьком окне; нажатие на окно возвращает сюда':'работает в приложении на телефоне'}</div></div><span class="tg ${S.settings.pip?'on':''}" id="pipTg"></span>`;
  /* сам тумблер включает сразу, строка открывает подробности; плавающему окну без разрешения они тоже нужны */d.onclick=async e=>{if(!e.target.closest('#pipTg')){pipSheet();return}pipSet(!S.settings.pip);const P=flPlug();if(S.settings.pip&&S.settings.pipKind==='float'&&P)try{if(!(await P.perm()).ok)pipSheet()}catch(q){}};c.after(d)}catch(e){}}}
