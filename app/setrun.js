/* ===== Подход на одном экране: гифка сменяется камерой, таймер подхода, пульс, затем результат ===== */
let SR=null;
function srCamId(E,e){return e.kind==='cardio'?null:(E.chk||(e.kind==='reps'?'auto':null))}
function camPrefs(){try{if(localStorage.getItem('podhod-chk-facing-ch')){S.settings.camFace=localStorage.getItem('podhod-chk-facing')||'environment';localStorage.removeItem('podhod-chk-facing-ch');save()}localStorage.setItem('podhod-chk-facing',S.settings.camFace||'environment');localStorage.setItem('podhod-chk-voice',S.settings.camVoice===false?'0':'1')}catch(e){}}
/* подход, который сейчас идёт. null: его уже нет в тренировке (упражнение убрали или заменили) */
function srAt(){const a=S.active,e=SR&&a&&a.ex[SR.i],s=e&&e.id===SR.ex&&e.sets[SR.j];return s?{e,s}:null}
/* первая встреча с камерой: сначала зачем она, запрос телефона потом. Ответ хранится в самой настройке camIn */
function srCamAsk(i,j){sheet(`<h2>📷 Считать повторы камерой?</h2><div class="mut sm">Поставь телефон сбоку так, чтобы тебя было видно целиком. Камера посчитает повторы и подскажет, если техника сбилась. Видео разбирается на телефоне, никуда не уходит и не сохраняется.</div>
 <button class="btn" id="scY" style="margin-top:14px">Включить камеру</button><button class="btn sec" id="scN" style="margin-top:10px">Без камеры</button><div class="mut xs" style="margin-top:10px">Поменять можно кнопкой «Камера» слева от анимации.</div>`,el=>{const go=v=>{S.settings.camIn=v;save();closeSheet();setRun(i,j)};el.querySelector('#scY').onclick=()=>go(true);el.querySelector('#scN').onclick=()=>go(false)})}
/* on: человек сам нажал «Сделать подход с камерой». Этот подход идёт с ней, даже если обычно камера выключена (camIn); сама настройка не меняется */
function setRun(i,j,on){const a=S.active;if(!a||!a.ex[i]||!a.ex[i].sets[j])return;const e=a.ex[i],E=EX(e.id);if(e.kind==='cardio')return;
 if(srCamId(E,e)&&S.settings.camIn==null&&!a.nocam&&!window.T_NOASK&&!(typeof PM==='object'&&PM.st.cam)){srCamAsk(i,j);return}if($('rest').classList.contains('on'))stopRest();closeSheet();
 if(on)delete a.nocam;const cid=srCamId(E,e);SR={i,j,ex:e.id,at:Date.now(),cid,cam:!!cid&&(on||S.settings.camIn!==false)&&!a.nocam&&!(typeof pmNo==='function'&&pmNo('cam')),t0:0,reps:0,good:0,last:'',over:false};if(!SR.cam)srGo();srDraw();try{$('wo').scrollTop=0}catch(e){}}
function srGo(){if(!SR||SR.t0)return;SR.t0=Date.now();/* начал подход: тоже отметка, что занимаешься */if(S.active&&S.active.last)woMark();beep(1,660,.1)}
/* второе касание подряд: «Начать подход» только что сменилась на «Отмена» и «Записать подход», под пальцем другая кнопка */
const srFast=ms=>SR&&Date.now()-SR.at<ms;
function srDraw(){camPrefs();renderWoBase();const sc=$('srCamT');if($('srCancel'))$('srCancel').onclick=()=>{if(!srFast(280))srCancel()};if($('srDone'))$('srDone').onclick=()=>{if(!srFast(450))srFinish(false)};
 /* во время подхода «Готово» вверху путали с «Записать подход» */if($('woFinTop'))$('woFinTop').style.visibility='hidden';
 if(sc)sc.onclick=()=>{if(S.active)delete S.active.nocam;S.settings.camIn=!SR.cam;save();SR.cam=!SR.cam;SR.reps=0;if(!SR.cam)srGo();srDraw()};try{$('wo').scrollTop=0}catch(e){}
 clearInterval(srDraw.t);srDraw.t=setInterval(srTick,250);srTick()}
function srTick(){if(!SR||!S.active){clearInterval(srDraw.t);return}const q=srAt();if(!q){srStop();renderWo();toast('Этого подхода в тренировке уже нет');return}const{e,s}=q,el=SR.t0?(Date.now()-SR.t0)/1000:0,o=$('srT');
 if(o){if(e.kind==='time'){const left=s.reps-el;{const c=Math.ceil(left);if(SR.t0&&left>0&&c<=5&&c!==SR.cnt){SR.cnt=c;beep(1,c===1?784:660,.1)}}o.textContent=left>=0?fmt(Math.ceil(left)):'+'+fmt(Math.floor(-left));o.style.color=left<0?'#ef4444':'';if(left<=0&&SR.t0&&!SR.over){SR.over=true;beep(3,988);buzz([300,120,300]);say('Время вышло')}}else o.textContent=fmt(el)}
 const r=$('srR');if(r)r.textContent=SR.reps+' из '+s.reps;/* 6.29: камера не видит человека: счёт стоит, и это важнее замечания по прошлому повтору. Пишем всегда: голос по умолчанию выключен */const w=SR.cam&&SR.warn||SR.last||'',p=$('srTip');if(p&&p.textContent!==w)p.textContent=w}
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.src!=='podhod-chk'||!SR||!SR.cam)return;if(d.say){say(d.say);return}if(d.t==='start'||d.started)srGo();if(d.reps>(SR.reps||0)&&typeof beep==='function')beep(1,880,.08);if(d.reps!==SR.reps&&d.reps>0&&d.reps===e2(SR))say('План выполнен');SR.reps=d.reps||0;SR.good=d.good||0;/* повтор исправлен: старое замечание убираем */if(d.last!=null)SR.last=d.last;
 /* основная камера: экран отвёрнут, текста не видно. Без голоса зовём двумя низкими сигналами, не чаще раза в 20 с */
 if(d.warn&&!SR.warn&&!S.settings.voice&&Date.now()-(SR.warnAt||0)>20000){SR.warnAt=Date.now();beep(2,392,.2)}SR.warn=d.warn||'';srTick()});
/* камера не запустилась: подход идёт как без камеры (картинка упражнения, таймер), настройка камеры не меняется */
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.podhod!=='nocam'||!SR||!SR.cam||window.T_KEEPCAM)return;SR.cam=false;SR.nocam=1;if(S.active){S.active.nocam=1;save()}srGo();srDraw();toast('Камера недоступна: до конца тренировки без неё, повторы впишешь сам')});
function e2(sr){try{return S.active.ex[sr.i].sets[sr.j].reps}catch(e){return-1}}
function srStop(){clearInterval(srDraw.t);const f=$('srFr');if(f){try{f.src='about:blank'}catch(e){}f.remove()}SR=null}
function srCancel(){srStop();renderWo()}
/* конец подхода: окно результата (повторы и вес можно поправить), дальше отдых и следующий подход */
let SR_NC=0,SR_END=0;function srFinish(direct,nSay){if(!SR)return;if(!srAt()){srTick();return}SR_NC=SR.nocam||0;const{i,j}=SR,reps=SR.reps||0,good=SR.good,cam=SR.cam,dur=SR.t0?Math.round((Date.now()-SR.t0)/1000):0;const e=S.active.ex[i],s=e.sets[j];if(dur)s.dur=dur;srStop();renderWo();
 if(direct){ed={i,j,reps:nSay||(reps>0?reps:s.reps),w:s.w,rpe:s.rpe||0};doneSet();return}
 openSet(i,j,true);SR_END=Date.now();if(e.kind==='time'&&dur){ed.reps=dur}else if(reps>0)ed.reps=reps;const o=$('seReps');if(o)o.textContent=ed.reps;
 if(reps>0||cam&&!SR_NC)toast(reps>0?`Камера насчитала ${reps} повт. Чистых: ${good}`:'Камера не насчитала повторы, проверь число');else if(dur)toast('Подход занял '+fmt(dur))}
{const rw=renderWo;window.renderWoBase=function(){return rw.apply(this,arguments)};renderWo=function(){if(SR&&S.active)return srTick();return rw.apply(this,arguments)};
 /* «Свернуть» и «Назад» подход не отменяют, как отдых и таймер кардио: он идёт дальше. Камера без экрана гаснет, её счёт остаётся.
    Конец тренировки (S.active уже нет) останавливает подход; отказ в вопросе «Закончить?» его не трогает */
 const cw=closeWorkout;closeWorkout=function(){if(SR){if(!S.active||!SR.t0)srStop();else if(SR.cam){SR.cam=false;srDraw()}}return cw.apply(this,arguments)};
 /* доступа к камере нет: сначала спрашиваем его, иначе подход с камерой молча пошёл бы без неё */
 camSetStart=async function(i,j,on){if(on&&typeof pmNo==='function'&&pmNo('cam')&&!(await pmAsk('cam')))return;setRun(i,j,on)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const[i,j]=b.dataset.go.split(',').map(Number);setRun(i,j)});
/* окно результата открылось под пальцем: второе касание «Записать подход» не должно попасть в «Отмена» или «Удалить подход» */
document.addEventListener('click',e=>{if(Date.now()-SR_END<450&&e.target.closest&&(e.target.id==='sheet'||e.target.closest('#sheetIn [data-close],#seDel,#seCam'))){e.preventDefault();e.stopImmediatePropagation()}},true);

/* пока идёт отдых, нижние кнопки «Начать подход» и «Уже сделан» спрятаны: на экране отдыха есть свой «Пропустить» */
new MutationObserver(()=>{const c=$('rest').classList;$('wo').classList.toggle('resting',c.contains('on')&&!c.contains('min'))}).observe($('rest'),{attributes:true,attributeFilter:['class']});
