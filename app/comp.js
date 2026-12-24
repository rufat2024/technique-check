/* ===== Состав тела: расчёт по весу и % жира (жир весы дают через сопротивление), шкалы и советы ===== */
function fatScale(p){const f=p.sex==='f',a=p.age||30;return f?(a<40?[21,28,35,40]:a<60?[22,29,36,41]:[23,30,37,42]):(a<40?[11,17,22,27]:a<60?[12,18,23,28]:[14,20,25,30])}
function muscleScale(p){const h=p.height||175;return p.sex==='f'?(h>=160?[36.5,42.5]:h>=150?[32.9,37.5]:[29.1,34.7]):(h>=170?[49.4,59.4]:h>=160?[44,52.4]:[38.5,46.5])}
function boneNorm(p,w){return p.sex==='f'?(w<45?1.8:w<=60?2.2:2.5):(w<60?2.5:w<=75?2.9:3.2)}
function bodyComp(w,fat,p){if(!(w>0)||fat==null||!p.height)return null;const f=p.sex==='f',h=p.height,age=p.age||30;
 let k=1;if(!f&&w<61)k=.98;else if(f&&w>60){k=.96;if(h>160)k*=1.03}else if(f&&w<50){k=1.02;if(h>160)k*=1.03}
 const lbm=w*(1-fat/100)/k+(f?(age<=49?9.25:7.25):.8);
 let water=(100-fat)*.7;water*=water<=50?1.02:.98;
 let bone=lbm*.05158-(f?.245691014:.18016894);bone+=bone>2.2?.1:-.1;
 const muscle=w-w*fat/100-bone;const protein=muscle/w*100-water;
 /* обмен по весу, росту, возрасту и полу. В 6.28 его считали по сухой массе (Кетч–МакАрдл), но из обмена выходят норма калорий и расход: после обновления норма молча падала
    до 300 ккал, и прошлые дни, прожитые по прежней норме, становились «перебором». Поэтому формула прежняя, а подсказка не обещает расчёта по жиру */
 const bmr=f?864.6+w*10.2036-h*.39336-age*6.204:877.8+w*14.916-h*.726-age*8.976;
 let visc;if(f){if(w>(13-h*.5)*-1){visc=w*500/((h*1.45+h*.1158*h)-120)-6+age*.07}else visc=-(h*.027-(.691-h*.0048)*w)+age*.07-age}
 else visc=w*305/(-(h*.4-h*h*.0826)+48)-2.9+age*.15;
 visc=Math.max(1,Math.min(50,visc));
 const bmi=w/(h/100)**2,fs=fatScale(p),ms=muscleScale(p);
 const bmrGoal=w*(f?(age<30?23.6:age<50?21.7:20.7):(age<30?24:age<50?21:20.5));
 const ideal=f?(h-70)*.6:(h-80)*.7;
 const bodyAge=Math.round(age+Math.max(-6,Math.min(15,fat-fs[2])));
 let d=0;d+=bmi>25?Math.min(20,(bmi-25)*3):bmi<18.5?Math.min(15,(18.5-bmi)*4):0;d+=fat>fs[2]?Math.min(28,(fat-fs[2])*1.9):fat<fs[0]?Math.min(10,(fs[0]-fat)*1.5):0;
 d+=visc>=9?Math.min(15,(Math.floor(visc)-9)*2.5):0;d+=water<55?Math.min(10,55-water):0;d+=bmr<bmrGoal?5:0;d+=muscle<ms[0]?Math.min(10,(ms[0]-muscle)*1):0;d+=protein<16?5:protein<17?2:0;d+=bone<boneNorm(p,w)-1?3:0;
 const fl=fat<fs[1]?0:fat<fs[2]?1:2,ml=muscle<ms[0]?0:muscle<ms[1]?1:2;
 const type=BD_NAMES[fl][ml];
 const r1=x=>Math.round(x*10)/10;
 return{score:Math.max(1,Math.round(100-d)),bmi:r1(bmi),fat:r1(fat),fatkg:r1(w*fat/100),water:r1(water),bmr:Math.round(bmr),bmrGoal:Math.round(bmrGoal),visc:Math.floor(visc),protein:r1(protein),muscle:r1(muscle),bone:Math.round(bone*100)/100,bodyAge,ideal:r1(ideal),type,tn:fl*3+ml+1}}
const CK={fatkg:['Жир, кг','кг'],muscle:['Мышцы','кг'],water:['Вода','%'],visc:['Висцеральный жир',''],score:['Оценка тела','']};
function mval(m,k){if(MKEYS[k])return m[k];if(m.weight==null||m.fat==null)return null;const c=bodyComp(m.weight,m.fat,S.profile);return c?c[k]:null}
const ZC={b:'#4aa8ff',g:'#7ed957',y:'#f5b82e',r:'#ef5350'};
/* шкала: bounds — границы зон, zones — [название, цвет] на одну больше */
function zoneBar(v,bounds,zones,unit){const n=zones.length;let i=bounds.findIndex(b=>v<b);if(i<0)i=n-1;
 const lo=i===0?bounds[0]-(bounds[1]!=null?bounds[1]-bounds[0]:bounds[0]*.3):bounds[i-1],hi=i===n-1?bounds[n-2]+(n>2?bounds[n-2]-bounds[n-3]:bounds[0]*.3):bounds[i];
 const pos=Math.max(1.5,Math.min(98.5,(i+Math.max(0,Math.min(1,(v-lo)/(hi-lo))))/n*100));
 return`<div class="zb" style="margin:14px 0 6px"><div style="position:relative;height:16px"><div style="display:flex;gap:2px;position:absolute;left:0;right:0;top:5px">${zones.map(z=>`<i style="flex:1;height:6px;border-radius:3px;background:${ZC[z[1]]}"></i>`).join('')}</div><span class="zm" style="position:absolute;top:0;left:${pos}%;width:16px;height:16px;margin-left:-8px;border-radius:8px;background:var(--card,#1a1d22);border:3px solid ${ZC[zones[i][1]]};box-sizing:border-box"></span></div>
 <div style="display:flex;margin-top:2px">${zones.map((z,j)=>`<div style="flex:1;text-align:center;position:relative" class="xs ${j===i?'':'mut'}">${j<n-1?`<span class="mut" style="position:absolute;right:0;top:-34px;transform:translateX(50%);font-size:10px">${num(bounds[j])}${unit||''}</span>`:''}<span style="${j===i?'font-weight:700;color:'+inkA(ZC[z[1]]):''}">${z[0]}</span></div>`).join('')}</div></div>`}
function compRows(c,w,p){const fs=fatScale(p),ms=muscleScale(p),bn=boneNorm(p,w),h2=(p.height/100)**2,r1=x=>num((Math.round(x*10)/10));
 const zone=(v,b,z)=>{let i=b.findIndex(x=>v<x);if(i<0)i=z.length-1;return z[i]};const R=[];
 const add=(k,ic,name,val,b,z,unit,tip,vv)=>{const zz=zone(vv!=null?vv:c[k],b,z);R.push({k,ic,name,val,st:zz[0],col:zz[1],bar:zoneBar(vv!=null?vv:c[k],b,z,unit),tip})};
 const fatGoal=c.fat>fs[2]?(w*(c.fat-fs[2])/(100-fs[2])):0;
 add('bmi','⚖️','ИМТ',num(c.bmi),[18.5,25,30],[['Низкий','b'],['Норма','g'],['Высокий','y'],['Очень высокий','r']],'',c.bmi>=25?`Норма до 25. До неё ${r1(w-25*h2)} кг. Темп 0,5–1 кг в неделю: дефицит 300–500 ккал и силовые, чтобы уходил жир, а не мышцы.`:c.bmi<18.5?'Вес ниже нормы: добавь калорий и силовые тренировки.':'ИМТ в норме, держи.');
 add('fat','🔥','Жир',num(c.fat)+'%',fs,[['Очень низкий','b'],['Низкий','b'],['Норма','g'],['Выше среднего','y'],['Высокий','r']],'%',fatGoal>0?`Норма для тебя ${fs[1]}–${fs[2]}%. До неё нужно сбросить около ${r1(fatGoal)} кг жира. Сейчас жира ${num(c.fatkg)} кг.`:'Процент жира в норме.');
 add('water','💧','Вода',num(c.water)+'%',p.sex==='f'?[45,60.1]:[50,65.1]/* у женщин жира больше, воды меньше: общий порог 55% красил и здоровых */,[['Мало','r'],['Норма','g'],['Отлично','b']],'%','Расчёт из процента жира: в мышцах воды много, в жире мало. Доля воды растёт, когда уходит жир, а сколько ты пьёшь, на это число не влияет.');
 add('bmr','🍃','Основной обмен',num(c.bmr)+' ккал',[c.bmrGoal],[['Ниже ориентира','r'],['В норме','g']],'',`Столько тело тратит в полном покое. Ориентир для твоего веса ${num(c.bmrGoal)} ккал. Число считается по весу, росту, возрасту и полу, процент жира его не меняет. Беречь обмен помогают мышцы: силовые 3 раза в неделю и белок 1,6–2 г на кг.`);
 add('visc','❤','Висцеральный жир',String(c.visc),[10,15],[['Норма','g'],['Высокий','y'],['Очень высокий','r']],'','Это жир вокруг внутренних органов. Число прикинуто по весу, росту и возрасту, весы его не измеряют, поэтому с возрастом оно растёт само. Точнее смотри на талию. '+(c.visc>=10?'Снижается вместе с весом: дефицит калорий и кардио 30–40 минут 3 раза в неделю.':'По расчёту его немного.'));
 add('protein','🥚','Белок',num(c.protein)+'%',[16,20],[['Мало','r'],['Норма','g'],['Отлично','b']],'%','Расчёт из веса и процента жира: доля растёт, когда уходит жир и остаются мышцы. Белок в еде это число сразу не меняет, но мышцы бережёт: 1,6–2 г на кг веса в день.');
 add('muscle','💪','Мышцы',num(c.muscle)+' кг',ms,[['Мало','r'],['Хорошо','g'],['Отлично','b']],' кг',c.muscle<ms[0]?'Мышц маловато: силовые тренировки и белок.':'Мышц достаточно. Главное сохранить их, пока худеешь: не бросай силовые.');
 add('bone','🦴','Костная масса',num(c.bone)+' кг',[Math.round((bn-1)*10)/10,bn+1],[['Мало','r'],['Норма','g'],['Отлично','b']],' кг','Кости укрепляют силовые нагрузки, кальций и витамин D.');
 return R}
function compHtml(date){const p=S.profile;let ms=S.meas.filter(m=>m.weight&&m.fat!=null);if(date)ms=ms.filter(m=>m.date<=date);if(!ms.length)return'';const m=ms[ms.length-1];const c=bodyComp(m.weight,m.fat,p);if(!c)return'';
 const R=compRows(c,m.weight,p);const bad=R.filter(r=>r.col==='r'||r.col==='y').length;const sc=c.score,scol=sc>=80?ZC.g:sc>=60?ZC.y:ZC.r;const h2=(p.height/100)**2;
 const diff=(a,b,u)=>{const d=Math.round((a-b)*100)/100;return`<b style="color:${d<=0?'var(--ok)':'var(--warn)'}">${d>0?'▲ +':'▼ '}${num(Math.abs(d).toFixed(2))} ${u}</b>`};
 const prev=ms.length>1?ms[ms.length-2]:null;const t60=ds(new Date(new Date(m.date+'T12:00').getTime()-60*864e5));const old=ms.filter(x=>x.date<=t60).pop()||(ms.length>2?ms[0]:null);
 const cmp=(o,label)=>o&&o!==m?`<div class="tl" style="--c:#3a9be8"><span>${label}, ${dshort(o.date)}</span><div style="margin-top:4px">вес ${diff(m.weight,o.weight,'кг')}</div><div>жир ${diff(m.weight*m.fat/100,o.weight*o.fat/100,'кг')}</div></div>`:'';
 return`<div id="compBox" style="margin-top:14px"><div class="row"><h3 class="sp">Состав тела</h3><span class="mut xs">${dshort(m.date)}</span></div>
 <div class="row cmph" style="--c:${scol};gap:14px;margin:10px 0"><div style="width:92px;height:92px;border-radius:50%;background:conic-gradient(${scol} ${sc*3.6}deg,rgba(128,128,128,.2) 0);display:grid;place-items:center;flex:none"><div style="width:74px;height:74px;border-radius:50%;background:var(--card,#1a1d22);display:grid;place-items:center;text-align:center"><div><b id="compScore" style="font-size:28px;line-height:1">${sc}</b><div class="mut" style="font-size:10px">из 100</div></div></div></div>
 <div class="sp"><b>Оценка тела</b><div class="mut xs" id="cmpNote">Расчёт по формулам из веса, процента жира, роста и возраста. Это оценка, а не измерение.</div><div class="mut sm">${bad?`Внимания требуют: ${bad} из ${R.length}`:'Все показатели в норме'}</div><div class="fpbd"><span>тип: <b>${c.type}</b></span><span>возраст тела <b style="color:${inkA(c.bodyAge>p.age?ZC.y:ZC.g)}">${c.bodyAge}</b></span></div></div></div>
 ${[['r','не достигли цели'],['y','требуют внимания'],['gb','в норме']].map(([cc,nm])=>{const G=R.filter(r=>cc.includes(r.col));return G.length?`<div class="mut xs" style="margin:12px 0 6px;font-weight:700;text-transform:uppercase;letter-spacing:.04em">${G.length} ${nm}</div><div class="cmpg">`+G.map(r=>`<details class="cmpd" data-ck="${r.k}" style="--c:${ZC[r.col]}"><summary><span class="cmpi">${r.ic}</span><span class="cmpn">${r.name}</span><b class="cmpv">${r.val}</b><span class="cmps">${r.st}</span></summary>${r.bar}<div class="mut sm" style="margin-top:8px">${r.tip}</div></details>`).join('')+'</div>':''}).join('')}
 <details class="cmpd" data-ck="ideal" style="--c:#5b6cf0;margin-top:8px"><summary><span class="cmpi">🎯</span><span class="cmpn">Вес по формуле ИМТ 22</span><b class="cmpv">${num((22*h2).toFixed(1))} кг</b><span class="cmps">здоровый диапазон ${num((18.5*h2).toFixed(1))}–${num((25*h2).toFixed(1))} кг</span></summary>${zoneBar(m.weight,[18.5*h2,25*h2,30*h2].map(x=>Math.round(x*10)/10),[['Недостаток','b'],['Норма','g'],['Избыток','y'],['Ожирение','r']],'')}<div class="mut sm" style="margin-top:8px">Идеальный вес считается только по росту и не учитывает мышцы. Реальная цель: верхняя граница нормы, ${num((25*h2).toFixed(1))} кг.</div></details>
 ${prev||old?`<div class="tlg" style="margin-top:8px">${cmp(prev,'С прошлого раза')}${cmp(old&&old!==prev?old:null,'За 60 дней')}</div>`:'<div class="mut xs" style="margin-top:6px">После второго взвешивания здесь появится сравнение с прошлым разом и с 60 днями назад.</div>'}
 <div class="mut xs" style="margin-top:8px">Расчёт по сопротивлению тела, это оценка, а не медицинский анализ. Взвешивайся утром натощак, босиком.</div></div>`}
