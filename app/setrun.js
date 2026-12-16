/* ===== Подход на одном экране: гифка сменяется камерой, таймер подхода, пульс, затем результат ===== */
let SR=null;
function srCamId(E,e){return e.kind==='cardio'?null:(E.chk||(e.kind==='reps'?'auto':null))}
function camPrefs(){try{if(localStorage.getItem('podhod-chk-facing-ch')){S.settings.camFace=localStorage.getItem('podhod-chk-facing')||'environment';localStorage.removeItem('podhod-chk-facing-ch');save()}localStorage.setItem('podhod-chk-facing',S.settings.camFace||'environment');localStorage.setItem('podhod-chk-voice',S.settings.camVoice===false?'0':'1')}catch(e){}}
function setRun(i,j){const a=S.active;if(!a||!a.ex[i]||!a.ex[i].sets[j])return;const e=a.ex[i],E=EX(e.id);if(e.kind==='cardio')return;if($('rest').classList.contains('on'))stopRest();closeSheet();
 const cid=srCamId(E,e);SR={i,j,cid,cam:!!cid&&S.settings.camIn!==false,t0:0,reps:0,good:0,last:'',over:false};if(!SR.cam)srGo();srDraw()}
function srGo(){if(!SR||SR.t0)return;SR.t0=Date.now();beep(1,660,.1)}
function srDraw(){const a=S.active,e=a.ex[SR.i],E=EX(e.id),s=e.sets[SR.j],isT=e.kind==='time';camPrefs();
 const an=EX_ANI.has(E.id)?`<img class="exani" src="img/an/${E.id}.webp" alt="">`:EX_ART.has(E.id)?artAnim(E):`<div class="woth">${thumb(E)}</div>`;
 const fr=SR.cam?`<iframe id="srFr" allow="camera; microphone" src="${CHECK_URL}?embed=1&ex=${encodeURIComponent(SR.cid)}&name=${encodeURIComponent(E.n)}&delay=${S.settings.camDelay||0}"></iframe>`:an;
 const hr=typeof hrLive==='function'?hrLive():0,z=hr?hrZone(hr):null;
 const tg=isT?`<b>${s.reps}</b> с`:`<b>${s.reps}</b> повт.${s.w?` × <b>${num(s.w)}</b> кг`:''}`;
 $('wo').innerHTML=`<div class="topbar"><button class="ib" id="srBack" aria-label="отменить подход">⌄</button><h2>${esc(a.title)}</h2><span class="pill" id="woClock">${fmt((Date.now()-a.start)/1000)}</span></div><div class="wrap" style="padding-top:0">
 <div class="card wohero srun"><div class="row"><span class="pill acc">Идёт подход ${SR.j+1} из ${e.sets.length}</span><span class="sp"></span>${SR.cid?`<button class="pill" id="srCamT">📷 ${SR.cam?'Камера вкл':'Камера выкл'}</button>`:''}</div>
 <div class="woan srv ${SR.cam?'cam':''}">${fr}</div><h2 style="margin:10px 0 2px">${esc(E.n)}</h2><div class="wotg">${tg}</div>
 <div class="wotr srt"><div class="wot"><span class="mut xs">⏱ ${isT?'осталось':'время подхода'}</span><b id="srT">${isT?fmt(s.reps):'0:00'}</b></div>${SR.cam?`<div class="wot"><span class="mut xs">повторы</span><b id="srR">0 из ${s.reps}</b></div>`:''}<button class="wot hrp big" data-hr style="${z?'color:'+z[1]:''}"><span class="mut xs">❤ пульс</span><b>${hr||'—'}</b></button></div>
 <div class="mut xs" id="woHrL" style="min-height:14px;margin-top:6px">${typeof hrLine==='function'?hrLine():''}</div>
 <div class="tip" id="srTip" style="margin-top:8px">${SR.cam?'Поставь телефон, встань в кадр и нажми «Старт» на камере. Повторы посчитаются сами.':'Работай спокойно. Нажми кнопку, когда закончишь подход.'}</div>
 <button class="btn" id="srDone" style="margin-top:12px">✓ Закончить подход</button><button class="btn sec s" id="srCancel" style="margin-top:8px">Отмена</button></div></div>`;
 $('srBack').onclick=$('srCancel').onclick=srCancel;$('srDone').onclick=()=>srFinish(false);
 if($('srCamT'))$('srCamT').onclick=()=>{S.settings.camIn=!SR.cam;save();SR.cam=!SR.cam;SR.reps=0;if(!SR.cam)srGo();srDraw()};
 clearInterval(srDraw.t);srDraw.t=setInterval(srTick,250);srTick()}
function srTick(){if(!SR||!S.active){clearInterval(srDraw.t);return}const e=S.active.ex[SR.i],s=e.sets[SR.j],el=SR.t0?(Date.now()-SR.t0)/1000:0,o=$('srT');
 if(o){if(e.kind==='time'){const left=s.reps-el;{const c=Math.ceil(left);if(SR.t0&&left>0&&c<=5&&c!==SR.cnt){SR.cnt=c;beep(1,c===1?784:660,.1)}}o.textContent=left>=0?fmt(Math.ceil(left)):'+'+fmt(Math.floor(-left));o.style.color=left<0?'#ef4444':'';if(left<=0&&SR.t0&&!SR.over){SR.over=true;beep(3,988);buzz([300,120,300]);say('Время вышло')}}else o.textContent=fmt(el)}
 const r=$('srR');if(r)r.textContent=SR.reps+' из '+s.reps;if(SR.last&&$('srTip'))$('srTip').textContent=SR.last}
window.addEventListener('message',ev=>{const d=ev.data;if(!d||d.src!=='podhod-chk'||!SR||!SR.cam)return;if(d.t==='start'||d.started)srGo();if(d.reps!==SR.reps&&d.reps>0&&d.reps===e2(SR))say('План выполнен');SR.reps=d.reps||0;SR.good=d.good||0;if(d.last)SR.last=d.last;srTick()});
function e2(sr){try{return S.active.ex[sr.i].sets[sr.j].reps}catch(e){return-1}}
function srStop(){clearInterval(srDraw.t);const f=$('srFr');if(f){try{f.src='about:blank'}catch(e){}f.remove()}SR=null}
function srCancel(){srStop();renderWo()}
/* конец подхода: окно результата (повторы и вес можно поправить), дальше отдых и следующий подход */
function srFinish(direct,nSay){if(!SR)return;const{i,j}=SR,reps=SR.cam?SR.reps:0,good=SR.good,cam=SR.cam,dur=SR.t0?Math.round((Date.now()-SR.t0)/1000):0;const e=S.active.ex[i],s=e.sets[j];if(dur)s.dur=dur;srStop();renderWo();
 if(direct){ed={i,j,reps:nSay||(reps>0?reps:s.reps),w:s.w,rpe:s.rpe||0};doneSet();return}
 openSet(i,j,true);if(e.kind==='time'&&dur){ed.reps=dur}else if(reps>0)ed.reps=reps;const o=$('seReps');if(o)o.textContent=ed.reps;
 if(cam)toast(reps>0?`Камера насчитала ${reps} повт. Чистых: ${good}`:'Камера не насчитала повторы, проверь число');else if(dur)toast('Подход занял '+fmt(dur))}
{const rw=renderWo;renderWo=function(){if(SR&&S.active)return srTick();return rw.apply(this,arguments)};
 const cw=closeWorkout;closeWorkout=function(){if(SR)srStop();return cw.apply(this,arguments)};
 const fw=finishWorkout;finishWorkout=function(){if(SR)srStop();return fw.apply(this,arguments)};
 camSetStart=function(i,j){setRun(i,j)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const[i,j]=b.dataset.go.split(',').map(Number);setRun(i,j)});
