/* ===== Подход на одном экране: гифка сменяется камерой, таймер подхода, пульс, затем результат ===== */
let SR=null;
function srCamId(E,e){return e.kind==='cardio'?null:(E.chk||(e.kind==='reps'?'auto':null))}
function camPrefs(){try{if(localStorage.getItem('podhod-chk-facing-ch')){S.settings.camFace=localStorage.getItem('podhod-chk-facing')||'environment';localStorage.removeItem('podhod-chk-facing-ch');save()}localStorage.setItem('podhod-chk-facing',S.settings.camFace||'environment');localStorage.setItem('podhod-chk-voice',S.settings.camVoice===false?'0':'1')}catch(e){}}
function setRun(i,j){const a=S.active;if(!a||!a.ex[i]||!a.ex[i].sets[j])return;const e=a.ex[i],E=EX(e.id);if(e.kind==='cardio')return;if($('rest').classList.contains('on'))stopRest();closeSheet();
 const cid=srCamId(E,e);SR={i,j,cid,cam:!!cid&&S.settings.camIn!==false&&!a.nocam&&!(typeof pmNo==='function'&&pmNo('cam')),t0:0,reps:0,good:0,last:'',over:false};if(!SR.cam)srGo();srDraw();try{$('wo').scrollTop=0}catch(e){}}
function srGo(){if(!SR||SR.t0)return;SR.t0=Date.now();/* начал подход: тоже отметка, что занимаешься */if(S.active&&S.active.last)woMark();beep(1,660,.1)}
function srDraw(){camPrefs();renderWoBase();const sc=$('srCamT');if($('srCancel'))$('srCancel').onclick=srCancel;if($('srDone'))$('srDone').onclick=()=>srFinish(false);
 if(sc)sc.onclick=()=>{if(S.active)delete S.active.nocam;S.settings.camIn=!SR.cam;save();SR.cam=!SR.cam;SR.reps=0;if(!SR.cam)srGo();srDraw()};try{$('wo').scrollTop=0}catch(e){}
 clearInterval(srDraw.t);srDraw.t=setInterval(srTick,250);srTick()}
function srTick(){if(!SR||!S.active){clearInterval(srDraw.t);return}const e=S.active.ex[SR.i],s=e.sets[SR.j],el=SR.t0?(Date.now()-SR.t0)/1000:0,o=$('srT');
 if(o){if(e.kind==='time'){const left=s.reps-el;{const c=Math.ceil(left);if(SR.t0&&left>0&&c<=5&&c!==SR.cnt){SR.cnt=c;beep(1,c===1?784:660,.1)}}o.textContent=left>=0?fmt(Math.ceil(left)):'+'+fmt(Math.floor(-left));o.style.color=left<0?'#ef4444':'';if(left<=0&&SR.t0&&!SR.over){SR.over=true;beep(3,988);buzz([300,120,300]);say('Время вышло')}}else o.textContent=fmt(el)}
 const r=$('srR');if(r)r.textContent=SR.reps+' из '+s.reps;if(SR.last&&$('srTip'))$('srTip').textContent=SR.last}
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.src!=='podhod-chk'||!SR||!SR.cam)return;if(d.say){say(d.say);return}if(d.t==='start'||d.started)srGo();if(d.reps>(SR.reps||0)&&typeof beep==='function')beep(1,880,.08);if(d.reps!==SR.reps&&d.reps>0&&d.reps===e2(SR))say('План выполнен');SR.reps=d.reps||0;SR.good=d.good||0;if(d.last)SR.last=d.last;srTick()});
/* камера не запустилась: подход идёт как без камеры (картинка упражнения, таймер), настройка камеры не меняется */
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.podhod!=='nocam'||!SR||!SR.cam||window.T_KEEPCAM)return;SR.cam=false;SR.nocam=1;if(S.active){S.active.nocam=1;save()}srGo();srDraw();toast('Камера недоступна: до конца тренировки без неё, повторы впишешь сам')});
function e2(sr){try{return S.active.ex[sr.i].sets[sr.j].reps}catch(e){return-1}}
function srStop(){clearInterval(srDraw.t);const f=$('srFr');if(f){try{f.src='about:blank'}catch(e){}f.remove()}SR=null}
function srCancel(){srStop();renderWo()}
/* конец подхода: окно результата (повторы и вес можно поправить), дальше отдых и следующий подход */
let SR_NC=0;function srFinish(direct,nSay){if(!SR)return;SR_NC=SR.nocam||0;const{i,j}=SR,reps=SR.cam?SR.reps:0,good=SR.good,cam=SR.cam,dur=SR.t0?Math.round((Date.now()-SR.t0)/1000):0;const e=S.active.ex[i],s=e.sets[j];if(dur)s.dur=dur;srStop();renderWo();
 if(direct){ed={i,j,reps:nSay||(reps>0?reps:s.reps),w:s.w,rpe:s.rpe||0};doneSet();return}
 openSet(i,j,true);if(e.kind==='time'&&dur){ed.reps=dur}else if(reps>0)ed.reps=reps;const o=$('seReps');if(o)o.textContent=ed.reps;
 if(cam&&!SR_NC)toast(reps>0?`Камера насчитала ${reps} повт. Чистых: ${good}`:'Камера не насчитала повторы, проверь число');else if(dur)toast('Подход занял '+fmt(dur))}
{const rw=renderWo;window.renderWoBase=function(){return rw.apply(this,arguments)};renderWo=function(){if(SR&&S.active)return srTick();return rw.apply(this,arguments)};
 const cw=closeWorkout;closeWorkout=function(){if(SR)srStop();return cw.apply(this,arguments)};
 const fw=finishWorkout;finishWorkout=function(){if(SR)srStop();return fw.apply(this,arguments)};
 camSetStart=function(i,j){setRun(i,j)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const[i,j]=b.dataset.go.split(',').map(Number);setRun(i,j)});

/* пока идёт отдых, нижние кнопки «Начать подход» и «Уже сделан» спрятаны: на экране отдыха есть свой «Пропустить» */
new MutationObserver(()=>{const c=$('rest').classList;$('wo').classList.toggle('resting',c.contains('on')&&!c.contains('min'))}).observe($('rest'),{attributes:true,attributeFilter:['class']});
