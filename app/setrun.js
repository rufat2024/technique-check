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
function srDraw(){camPrefs();renderWoBase();if(SR.cam){if(!SR.n)srOpen()}else if(SRF.on)srOff(SR.nocam||S.settings.camIn===false);srPos();const sc=$('srCamT');if($('srCancel'))$('srCancel').onclick=()=>{if(!srFast(280))srCancel()};if($('srDone'))$('srDone').onclick=()=>{if(!srFast(450))srFinish(false)};
 /* во время подхода «Готово» вверху путали с «Записать подход» */if($('woFinTop'))$('woFinTop').style.visibility='hidden';
 if(sc)sc.onclick=()=>{if(S.active)delete S.active.nocam;S.settings.camIn=!SR.cam;save();SR.cam=!SR.cam;SR.reps=SR.r0=SR.g0=0;if(!SR.cam)srGo();srDraw()};try{$('wo').scrollTop=0}catch(e){}
 clearInterval(srDraw.t);srDraw.t=setInterval(()=>{/* страница не отвечает: считаем не секунды, а свои ходы, чтобы долгая загрузка модели не сошла за молчание */if(SR&&SR.cam&&SR.n&&!SR.hi&&!document.hidden&&++SR.wt>(SR.keep?12:80))srBroken('нет ответа');srTick()},250);srTick()}
function srTick(){if(!SR||!S.active){clearInterval(srDraw.t);return}const q=srAt();if(!q){srStop();renderWo();toast('Этого подхода в тренировке уже нет');return}srPos();const{e,s}=q,el=SR.t0?(Date.now()-SR.t0)/1000:0,o=$('srT');
 if(o){if(e.kind==='time'){const left=s.reps-el;{const c=Math.ceil(left);if(SR.t0&&left>0&&c<=5&&c!==SR.cnt){SR.cnt=c;beep(1,c===1?784:660,.1)}}o.textContent=left>=0?fmt(Math.ceil(left)):'+'+fmt(Math.floor(-left));o.style.color=left<0?'#ef4444':'';if(left<=0&&SR.t0&&!SR.over){SR.over=true;beep(3,988);buzz([300,120,300]);say('Время вышло')}}else o.textContent=fmt(el)}
 const r=$('srR');if(r)r.textContent=SR.reps+' из '+s.reps;/* 6.29: камера не видит человека: счёт стоит, и это важнее замечания по прошлому повтору. Пишем всегда: голос по умолчанию выключен */const w=SR.cam&&SR.warn||SR.last||'',p=$('srTip');if(p&&p.textContent!==w)p.textContent=w}
/* ---------- 6.30: страница камеры одна на всю тренировку: распознавание (около 20 МБ) грузится один раз, а не в каждом подходе ----------
   f = сама страница, n = номер последнего подхода, on = номер идущего (0: камера погашена), up = страница уже отвечала, ack = ждём ответа «камера погашена», t = таймер простоя.
   Команды: open (новый подход), start, stop. В каждом сообщении номер подхода: опоздавшее из прошлого не засчитывается */
const SRF={f:null,n:0,on:0,up:false,ack:0,t:0},SR_KEEP=5*6e4,SR_HID=6e4;
function srSend(o){SRF.f.contentWindow.postMessage(Object.assign({src:'podhod'},o),location.origin==='null'?'*':location.origin)}
function srFree(){clearTimeout(SRF.ack);clearTimeout(SRF.t);const f=SRF.f;SRF.f=null;SRF.on=0;SRF.up=false;if(f){f.onload=null;try{f.src='about:blank'}catch(e){}f.remove()}}
/* re: новая страница вместо сломавшейся посреди подхода. Человек уже на месте, второй отсчёт не нужен, сломалась во время отсчёта: досчитываем остаток (cd); во всех других случаях, даже если подход уже идёт, телефон ещё в руках */
function srOpen(re){const q=srAt();if(!q)return;const p={ex:SR.cid,name:EX(q.e.id).n,delay:re&&SR.t0?SR.cd||0:S.settings.camDelay||0},n=SR.n=SRF.on=++SRF.n;clearTimeout(SRF.ack);clearTimeout(SRF.t);SR.hi=false;SR.wt=0;SR.keep=SRF.up;
 if(SRF.f&&SRF.up)try{SRF.f.id='srFr';srSend(Object.assign({cmd:'open',n,facing:S.settings.camFace||'environment',voice:S.settings.camVoice!==false},p));return}catch(e){}
 srFree();SRF.on=n;const f=SRF.f=document.createElement('iframe');f.id='srFr';f.allow='camera; microphone';f.src=`${CHECK_URL}?embed=1&ex=${encodeURIComponent(p.ex)}&name=${encodeURIComponent(p.name)}&delay=${p.delay}&auto=1&n=${n}`;
 /* вторая загрузка: страница ушла куда-то сама, такую не держим */let k=0;f.onload=()=>{if(k++)srBroken('страница сменилась')};$('wo').insertBefore(f,$('wo').firstChild)}
/* погасить камеру. Страница прячется и ждёт следующего подхода; не ответила за секунду, что камера погашена, или ещё не загрузилась: убираем её совсем, камера гаснет вместе с ней */
function srOff(free){const n=SRF.on;SRF.on=0;if(SR)SR.n=0;if(!SRF.f)return;if(free||!SRF.up){srFree();return}if(!n)return;
 SRF.f.id='srFrI';clearTimeout(SRF.ack);SRF.ack=setTimeout(srFree,1000);try{srSend({cmd:'stop',n})}catch(e){srFree();return}srIdle()}
/* ждёт без дела пять минут, а в свёрнутом приложении минуту: память нужнее */
function srIdle(){clearTimeout(SRF.t);if(SRF.f&&!SRF.on)SRF.t=setTimeout(srFree,document.hidden?SR_HID:SR_KEEP)}
document.addEventListener('visibilitychange',srIdle);
/* картинка камеры стоит ровно там, где кадр тренировки, и прокручивается вместе с ним */
function srPos(){const f=SRF.f,w=$('wo'),s=w.querySelector('.srbox');if(!f||!SRF.on||!s)return;const a=s.getBoundingClientRect(),b=w.getBoundingClientRect(),v=[a.left-b.left+w.scrollLeft,a.top-b.top+w.scrollTop,a.width,a.height].map(x=>Math.round(x*10)/10);
 if(!(a.width>0)||v.join()===f._p)return;f._p=v.join();['left','top','width','height'].forEach((k,i)=>f.style[k]=v[i]+'px')}
window.addEventListener('resize',srPos);
/* страница сломалась или молчит: один раз открываем новую, счёт подхода сохраняется; не помогло, дальше без камеры */
function srBroken(why){if(typeof dbgLog==='function')dbgLog('камера',why);const on=SRF.on;srFree();if(!SR||!SR.cam||!on)return;if(SR.re){srNoCam(1);return}SR.re=1;SR.r0=SR.reps;SR.g0=SR.good;
 /* приложение свёрнуто: новую откроем, когда вернутся, иначе камера включилась бы в фоне */if(document.hidden){SR.n=0;SR.back=1;return}srOpen(1);srPos()}
document.addEventListener('visibilitychange',()=>{if(document.hidden||!SR||!SR.back)return;SR.back=0;if(SR.cam&&!SR.n){srOpen(1);srPos()}});
/* камера не запустилась: подход идёт как без камеры (картинка упражнения, таймер), настройка камеры не меняется */
function srNoCam(pg){if(window.T_KEEPCAM)return;SR.cam=false;SR.nocam=1;/* pg: сама камера цела, дважды сломалась её страница или не загрузилось распознавание. Без камеры только этот подход; второй такой подряд, и до конца тренировки */const one=pg&&!SRF.bad;SRF.bad=pg?1:0;if(S.active&&!one){S.active.nocam=1;save()}srGo();srDraw();toast(one?'Камера сбилась: этот подход без неё, повторы впишешь сам':'Камера недоступна: до конца тренировки без неё, повторы впишешь сам')}
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.src!=='podhod-chk'||!SRF.f||ev.source!==SRF.f.contentWindow||ev.origin!==location.origin)return;SRF.up=true;
 if(d.t==='idle'){if(!SRF.on&&d.n===SRF.n)clearTimeout(SRF.ack);return}if(d.t==='broken'&&!SRF.on){srFree();return}
 if(!SR||!SR.cam||!SR.n||d.n!==SR.n)return;SR.hi=true;if(d.t==='broken'){srBroken(d.why);return}SR.cd=d.cd||0;if(d.podhod==='nocam'){srNoCam();return}
 if(d.say){say(d.say);return}if(d.t==='start'||d.started)srGo();const reps=(SR.r0||0)+(d.reps||0);if(reps>(SR.reps||0)&&typeof beep==='function')beep(1,880,.08);if(reps!==SR.reps&&reps>0&&reps===e2(SR))say('План выполнен');SR.reps=reps;SR.good=(SR.g0||0)+(d.good||0);/* повтор исправлен: старое замечание убираем */if(d.last!=null)SR.last=d.last;
 /* основная камера: экран отвёрнут, текста не видно. Без голоса зовём двумя низкими сигналами, не чаще раза в 20 с */
 if(d.warn&&!SR.warn&&!S.settings.voice&&Date.now()-(SR.warnAt||0)>20000){SR.warnAt=Date.now();beep(2,392,.2)}SR.warn=d.warn||'';srTick()});
function e2(sr){try{return S.active.ex[sr.i].sets[sr.j].reps}catch(e){return-1}}
function srStop(){clearInterval(srDraw.t);/* подход с камерой прошёл до конца: прошлые сбои не в счёт */if(SR&&SR.cam&&SR.t0)SRF.bad=0;srOff();SR=null}
function srCancel(){srStop();renderWo()}
/* конец подхода: окно результата (повторы и вес можно поправить), дальше отдых и следующий подход */
let SR_NC=0,SR_END=0;function srFinish(direct,nSay){if(!SR)return;if(!srAt()){srTick();return}SR_NC=SR.nocam||0;const{i,j}=SR,reps=SR.reps||0,good=SR.good,cam=SR.cam,dur=SR.t0?Math.round((Date.now()-SR.t0)/1000):0;const e=S.active.ex[i],s=e.sets[j];if(dur)s.dur=dur;srStop();renderWo();
 if(direct){ed={i,j,reps:nSay||(reps>0?reps:s.reps),w:s.w,rpe:s.rpe||0};doneSet();return}
 openSet(i,j,true);SR_END=Date.now();if(e.kind==='time'&&dur){ed.reps=dur}else if(reps>0)ed.reps=reps;const o=$('seReps');if(o)o.textContent=ed.reps;
 if(reps>0||cam&&!SR_NC)toast(reps>0?`Камера насчитала ${reps} повт. Чистых: ${good}`:'Камера не насчитала повторы, проверь число');else if(dur)toast('Подход занял '+fmt(dur))}
{const rw=renderWo;window.renderWoBase=function(){return rw.apply(this,arguments)};renderWo=function(){if(SR&&S.active)return srTick();/* камеру выключили: держать её страницу незачем */if(SRF.f&&!SRF.on&&S.active&&(S.settings.camIn===false||S.active.nocam))srFree();return rw.apply(this,arguments)};
 /* «Свернуть» и «Назад» подход не отменяют, как отдых и таймер кардио: он идёт дальше. Камера без экрана гаснет, её счёт остаётся.
    Конец тренировки (S.active уже нет) останавливает подход; отказ в вопросе «Закончить?» его не трогает */
 const cw=closeWorkout;closeWorkout=function(){if(SR){if(!S.active||!SR.t0)srStop();else if(SR.cam){SR.cam=false;srDraw()}}const r=cw.apply(this,arguments);if(!S.active)srFree();return r};
 /* доступа к камере нет: сначала спрашиваем его, иначе подход с камерой молча пошёл бы без неё */
 camSetStart=async function(i,j,on){if(on&&typeof pmNo==='function'&&pmNo('cam')&&!(await pmAsk('cam')))return;setRun(i,j,on)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const[i,j]=b.dataset.go.split(',').map(Number);setRun(i,j)});
/* окно результата открылось под пальцем: второе касание «Записать подход» не должно попасть в «Отмена» или «Удалить подход» */
document.addEventListener('click',e=>{if(Date.now()-SR_END<450&&e.target.closest&&(e.target.id==='sheet'||e.target.closest('#sheetIn [data-close],#seDel,#seCam'))){e.preventDefault();e.stopImmediatePropagation()}},true);

/* пока идёт отдых, нижние кнопки «Начать подход» и «Уже сделан» спрятаны: на экране отдыха есть свой «Пропустить» */
new MutationObserver(()=>{const c=$('rest').classList;$('wo').classList.toggle('resting',c.contains('on')&&!c.contains('min'))}).observe($('rest'),{attributes:true,attributeFilter:['class']});
