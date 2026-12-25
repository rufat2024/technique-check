/* ===== Перенос записей из Strong, Hevy (тренировки) и FatSecret (питание) =====
   Файл читается на телефоне порциями, сначала показывается, что нашлось, в записи ничего не попадает до кнопки «Перенести».
   Метка переноса: h.imp у тренировки, i.imp у записи еды, x.im у созданного упражнения. Первая буква: откуда (s, h, f), дальше время. По ней перенос отменяется целиком.
   id записей считаются из содержимого: тот же файл на втором телефоне даёт те же id, и после синхронизации повторов нет.
   Разминочные подходы лежат отдельно (e.wu=[[вес, повторы]]): рекорды, тоннаж и усталость смотрят только на e.sets.
   Выбор «название в файле → упражнение» помнит S.settings.impMap. */
const IMX_SRC={
 strong:{n:'Strong',c:'s',col:'#3a9be8',i:'🏋️',how:['В Strong открой «Profile» и шестерёнку «Settings».','Нажми «Export Workouts» (в прежних версиях «Export Strong Data»). Если спросит про заметки, включи их.','Сохрани файл CSV на телефон, например в «Загрузки» или на «Диск».']},
 hevy:{n:'Hevy',c:'h',col:'#5b6cf0',i:'💪',how:['В Hevy открой «Profile», затем «Settings» и «Export & Import Data».','Нажми «Export Data», потом «Export Workouts».','Сохрани файл CSV на телефон, например в «Загрузки» или на «Диск».']},
 fat:{n:'FatSecret',c:'f',col:'#35c26b',i:'🥗',how:['В FatSecret открой дневник питания и пролистай вниз до значка экспорта.','Выбери период, подробный отчёт и формат CSV.','Нажми «Экспорт» и сохрани файл на телефон.']}};
const imxSrc=code=>Object.values(IMX_SRC).find(x=>x.c===String(code||'')[0])||{n:'другого приложения'};
/* пределы облака, как в server/src/pack.js */
const IMX_MAX=4e6,IMX_NEAR=.7;

/* ---------- текст файла ---------- */
/* Excel сохраняет таблицы и в UTF-16, и в кодировке Windows */
function imxDecode(b){const T=(e,x)=>new TextDecoder(e,x).decode(b);if(b[0]===0xFF&&b[1]===0xFE)return T('utf-16le');if(b[0]===0xFE&&b[1]===0xFF)return T('utf-16be');
 let z0=0,z1=0;for(let i=0;i<Math.min(b.length,600);i++)if(!b[i])i%2?z1++:z0++;if(z1>50&&z1>z0*4)return T('utf-16le');if(z0>50&&z0>z1*4)return T('utf-16be');
 try{return T('utf-8',{fatal:true})}catch(e){}const c=T('windows-1251');return/[а-яё]{3}/i.test(c)?c:T('windows-1252')}
async function imxText(f){let t;if(f.arrayBuffer)t=imxDecode(new Uint8Array(await f.arrayBuffer()));else t=await f.text();/* системное окно прежней сборки читало UTF-16 как UTF-8: буквы идут через нулевой знак */if(t.slice(0,400).split('\0').length>50)t=t.replace(/\0/g,'').replace(/^\ufffd+/,'');return t.replace(/^\ufeff/,'')}
/* разбор таблицы по строкам с места p. Кавычка без пары считается обычным знаком, иначе одна опечатка съела бы весь файл. Пробелы в начале ячейки остаются: в FatSecret это уровень строки */
function imxCsv(t,dl,p){p=p||0;const n=t.length,end=i=>{while(i<n){const c=t[i];if(c===dl||c==='\n'||c==='\r')break;i++}return i};
 return{at:()=>p,next(){if(p>=n)return null;const r=[];for(;;){let i=p,v=null;while(t[i]===' ')i++;
   if(t[i]==='"'){let q=i+1,s=t.slice(p,i);for(;;){const e=t.indexOf('"',q);if(e<0||e-i>20000)break;if(t[e+1]==='"'){s+=t.slice(q,e+1);q=e+2;continue}const z=end(e+1);v=s+t.slice(q,e)+t.slice(e+1,z).trimEnd();p=z;break}}
   if(v===null){const z=end(p);v=t.slice(p,z);p=z}r.push(v);
   if(p<n&&t[p]===dl){p++;if(p>=n){r.push('');return r}continue}
   if(t[p]==='\r')p++;if(t[p]==='\n')p++;return r}}}}
const imxBlank=r=>r.every(x=>!x.trim());

/* ---------- числа, даты, длительность ---------- */
/* dec: каким знаком в файле пишут дроби, если это видно по другим числам */
function imxNum(s,dec){s=String(s==null?'':s).replace(/[\s']/g,'').replace(/[a-zа-я%]+\.?$/i,'');if(!s)return null;const c=s.lastIndexOf(','),p=s.lastIndexOf('.');
 if(c>=0&&p>=0)s=c>p?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
 else if(c>=0)s=dec==='.'&&/^-?\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,''):s.replace(',','.');
 else if(p>=0&&dec===','&&/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 const v=/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)?+s:NaN;return Number.isFinite(v)?v:null}
function imxDur(s){s=String(s||'').trim().toLowerCase();if(!s)return 0;if(/^\d+([.,]\d+)?$/.test(s))return Math.round(+s.replace(',','.'));let m=/^(\d+):(\d\d)(?::(\d\d))?$/.exec(s);if(m)return m[3]!=null?m[1]*3600+m[2]*60+ +m[3]:m[1]*60+ +m[2];
 const g=re=>{const x=re.exec(s);return x?+x[1].replace(',','.'):0};return Math.round(g(/([\d.,]+)\s*(?:h|ч|std)/)*3600+g(/([\d.,]+)\s*(?:m|мин|м(?![а-я]))/)*60+g(/([\d.,]+)\s*(?:s(?!t)|сек|с(?![а-я]))/))}
const IMX_MON={};'jan january янв январь января;feb february фев февр февраль февраля;mar march мар март марта;apr april апр апрель апреля;may май мая;jun june июн июнь июня;jul july июл июль июля;aug august авг август августа;sep sept september сен сент сентябрь сентября;oct october окт октябрь октября;nov november ноя нояб ноябрь ноября;dec december дек декабрь декабря'.split(';').forEach((l,i)=>l.split(' ').forEach(w=>IMX_MON[w]=i+1));
/* месяцы других языков берём у самого телефона. Одно слово в двух языках бывает разным месяцем («listopad» у поляков ноябрь, у хорватов октябрь): решает день недели, а без него дата не принимается */
let IMX_LOC=null;
function imxLoc(){if(IMX_LOC)return IMX_LOC;IMX_LOC=new Map();'de fr es it pt nl pl cs sk hr sl sr uk be bg ro hu tr fi sv da nb et lv lt el id vi kk az'.split(' ').forEach(l=>{try{for(let m=0;m<12;m++){const d=new Date(2024,m,15,12),S1=new Set();
  ['long','short'].forEach(k=>{S1.add(new Intl.DateTimeFormat(l,{month:k}).format(d));new Intl.DateTimeFormat(l,{day:'numeric',month:k,year:'numeric'}).formatToParts(d).forEach(p=>{if(p.type==='month')S1.add(p.value)})});
  S1.forEach(w=>{w=(w.toLowerCase().match(/\p{L}+/u)||[''])[0];if(w.length<2)return;const L=IMX_LOC.get(w)||[];if(!L.some(x=>x[0]===l&&x[1]===m+1))L.push([l,m+1]);IMX_LOC.set(w,L)})}}catch(e){}});return IMX_LOC}
function imxMonth(words,y,d){for(const w of words)if(IMX_MON[w])return IMX_MON[w];for(const w of words){const L=imxLoc().get(w);if(!L)continue;if(L.every(x=>x[1]===L[0][1]))return L[0][1];
  const ok=new Set(L.filter(([l,m])=>['long','short'].some(k=>words.includes((new Intl.DateTimeFormat(l,{weekday:k}).format(new Date(y,m-1,d,12)).toLowerCase().match(/\p{L}+/u)||[''])[0]))).map(x=>x[1]));if(ok.size===1)return[...ok][0]}return 0}
function imxMk(y,m,d,h,mi,s){if(!(y>=1990&&y<=2100))return null;const t=new Date(y,m-1,d,h==null?12:+h,+mi||0,+s||0);if(t.getMonth()!==m-1||t.getDate()!==+d||h!=null&&!(+h<24&&(+mi||0)<60))return null;return{d:ds(t),ms:+t,tm:h!=null}}
/* дата из файла: {d, ms, tm есть ли время}, {amb:1} — «03/04/2025» без подсказки, что первым; null — не дата. ord: 'dmy' или 'mdy' */
function imxWhen(s,ord){s=String(s==null?'':s).trim();if(!s||s.length>80)return null;let m=/^(\d{4})-(\d\d?)-(\d\d?)(?:[T\s]+(\d\d?):(\d\d)(?::(\d\d))?(?:[.,]\d+)?\s*(Z|[+-]\d\d:?\d\d)?)?$/i.exec(s);
 if(m){if(!m[7])return imxMk(+m[1],+m[2],+m[3],m[4],m[5],m[6]);const t=new Date(Date.parse(s.replace(/\s+(?=\d)/,'T').replace(/\s/g,'').replace(/([+-]\d\d)(\d\d)$/,'$1:$2')));return isNaN(t)?null:imxMk(t.getFullYear(),t.getMonth()+1,t.getDate(),t.getHours(),t.getMinutes(),t.getSeconds())}
 let t=[];const r=s.replace(/(\d{1,2}):(\d\d)(?::(\d\d))?(?:\s*([ap])\.?\s?m(?!\p{L})\.?)?/iu,(q,h,mi,sc,ap)=>{t=[ap?+h%12+(/p/i.test(ap)?12:0):+h,mi,sc];return' '});
 const N=r.match(/\d+/g)||[],W=(r.toLowerCase().match(/\p{L}+/gu)||[]);
 if(W.length&&N.length>=2&&N.length<=3){const y0=N.find(x=>x.length===4),R=N.filter(x=>x!==y0),y=y0?+y0:2000+ +R[1],d=+R[0];if(d>=1&&d<=31&&(y0||R[1]&&R[1].length===2)){const mo=imxMonth(W,y,d);if(mo)return imxMk(y,mo,d,...t)}}
 if(N.length!==3)return null;if(N[0].length===4)return imxMk(+N[0],+N[1],+N[2],...t);const a=+N[0],b=+N[1],y=N[2].length===4?+N[2]:N[2].length===2?2000+ +N[2]:0;if(!y)return null;
 if(!/[/-]/.test(r)||a>12)return imxMk(y,b,a,...t);if(b>12)return imxMk(y,a,b,...t);if(a===b)return imxMk(y,a,b,...t);return ord?imxMk(y,ord==='mdy'?a:b,ord==='mdy'?b:a,...t):{amb:1}}
/* порядок «день/месяц» виден, если хоть в одной дате файла есть число больше 12 */
function imxOrd(L){let a=0,b=0;L.forEach(s=>{const m=/^\D*(\d{1,2})[/-](\d{1,2})[/-]\d{2,4}/.exec(s);if(m){if(+m[1]>12)a++;if(+m[2]>12)b++}});return a&&!b?'dmy':b&&!a?'mdy':''}
function imxHash(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)}

/* ---------- названия упражнений Strong и Hevy ----------
   Строка: наше id = названия. Порядок слов, скобки, дефисы и множественное число не важны (imxKey). «~» — похожее, но не то же самое: переносим с просьбой проверить */
const IMX_EX=`bbsquat=Squat (Barbell);Back Squat (Barbell);Squat;~Pause Squat (Barbell)
x_barbell_full_squat=Full Squat;Full Squat (Barbell)
x_box_squat=Box Squat (Barbell);Box Squat
x_front_squat_clean_grip=Front Squat (Barbell);Front Squat
x_overhead_squat=Overhead Squat (Barbell);Overhead Squat
x_zercher_squats=Zercher Squat (Barbell);Zercher Squat
squat=Squat (Bodyweight);Air Squat;~Wall Squat
x_dumbbell_squat=Squat (Dumbbell)
x_m_smsquat=Squat (Smith Machine)
x_squats_with_bands=Squat (Band)
x_m_hack=Hack Squat;Hack Squat (Machine);~Squat (Machine);~Pendulum Squat (Machine);~V Squat (Machine)
x_barbell_hack_squat=Hack Squat (Barbell)
goblet=Goblet Squat;Goblet Squat (Dumbbell);~Goblet Squat (Kettlebell)
x_plie_dumbbell_squat=Sumo Squat (Dumbbell);Sumo Squat;Plie Squat (Dumbbell);~Sumo Squat (Kettlebell)
x_wide_stance_barbell_squat=Sumo Squat (Barbell);Wide Stance Squat (Barbell)
x_freehand_jump_squat=Jump Squat;Squat Jump
bulgarian=Bulgarian Split Squat;Bulgarian Split Squat (Dumbbell);~Split Squat (Dumbbell)
x_smith_single_leg_split_squat=Split Squat (Smith Machine);Bulgarian Split Squat (Smith Machine)
lunge=Lunge (Dumbbell);~Lunge (Bodyweight);~Lunge;~Walking Lunge (Dumbbell)
x_bodyweight_walking_lunge=Walking Lunge;Walking Lunge (Bodyweight)
x_barbell_lunge=Lunge (Barbell)
x_barbell_walking_lunge=Walking Lunge (Barbell)
x_dumbbell_rear_lunge=Reverse Lunge (Dumbbell);~Reverse Lunge
x_elevated_back_lunge=~Reverse Lunge (Barbell)
x_split_jump=Jumping Lunge
x_dumbbell_step_ups=Dumbbell Step Up;Step Up (Dumbbell);~Step Up
x_barbell_step_ups=Step Up (Barbell)
x_m_legpress=Leg Press;Leg Press (Machine);Seated Leg Press (Machine);Leg Press Horizontal (Machine)
x_m_legext=Leg Extension (Machine);Leg Extension
x_single_leg_leg_extension=Single Leg Extensions;Single Leg Extension (Machine);Single Leg Leg Extension
x_m_legcurl=Lying Leg Curl (Machine);Lying Leg Curl;~Leg Curl;~Leg Curl (Machine)
x_m_legcurlsit=Seated Leg Curl (Machine);Seated Leg Curl
x_standing_leg_curl=Standing Leg Curls;Standing Leg Curl (Machine)
x_natural_glute_ham_raise=Nordic Hamstrings Curls;Nordic Curl
x_glute_ham_raise=Glute Ham Raise;Glute Ham Raise (Bodyweight)
deadlift=Deadlift (Barbell);Deadlift;Conventional Deadlift;~Trap Bar Deadlift
rdl=Romanian Deadlift (Dumbbell);~Deadlift (Dumbbell);~Stiff Leg Deadlift (Dumbbell)
x_romanian_deadlift=Romanian Deadlift (Barbell);Romanian Deadlift
x_sumo_deadlift=Sumo Deadlift (Barbell);Sumo Deadlift
x_deficit_deadlift=Deficit Deadlift (Barbell);Deficit Deadlift
x_rack_pulls=Rack Pull (Barbell);Rack Pull
x_smith_machine_stiff_legged_deadlift=~Deadlift (Smith Machine);~Romanian Deadlift (Smith Machine)
x_stiff_legged_barbell_deadlift=Stiff Leg Deadlift (Barbell);Stiff Leg Deadlift;Straight Leg Deadlift;Straight Leg Deadlift (Barbell)
x_kettlebell_one_legged_deadlift=~Single Leg Deadlift (Kettlebell);~Single Leg Romanian Deadlift (Kettlebell)
x_stiff_leg_barbell_good_morning=Good Morning (Barbell);Good Morning
x_band_good_morning=Good Morning (Band)
hipthrust=Hip Thrust (Barbell);~Hip Thrust (Machine);~Hip Thrust (Smith Machine)
bridge=Glute Bridge;Glute Bridge (Bodyweight);~Hip Thrust (Bodyweight);~Hip Thrust
x_barbell_glute_bridge=Glute Bridge (Barbell);~Partial Glute Bridge (Barbell)
x_single_leg_glute_bridge=Single Leg Bridge;Single Leg Glute Bridge
x_glute_kickback=Glute Kickback on Floor
x_m_kickback=Cable Kickback;Standing Cable Glute Kickbacks;Glute Kickback (Cable)
x_hip_extension_with_bands=Glute Kickback (Band)
x_pull_through=Cable Pull Through;Pull Through (Cable)
x_m_abd=Hip Abductor (Machine);Hip Abduction (Machine)
x_m_add=Hip Adductor (Machine);Hip Adduction (Machine)
x_monster_walk=Lateral Band Walks
x_m_calf=Standing Calf Raise (Machine);Calf Extension (Machine)
calf=Standing Calf Raise (Dumbbell);Standing Calf Raise (Bodyweight);Standing Calf Raise;Calf Raise;Calf Raise (Dumbbell)
x_standing_barbell_calf_raise=Standing Calf Raise (Barbell)
x_smith_machine_calf_raise=Standing Calf Raise (Smith Machine);Calf Raise (Smith Machine)
x_seated_calf_raise=Seated Calf Raise (Machine);Seated Calf Raise (Plate Loaded);Seated Calf Raise
x_calf_press_on_the_leg_press_machine=Calf Press on Leg Press;Calf Press on Seated Leg Press;Calf Press (Machine)
x_m_hyper=Back Extension;Back Extension (Hyperextension);Hyperextension;~Back Extension (Weighted Hyperextension);~Back Extension (Machine)
x_reverse_hyperextension=Reverse Hyperextension
x_superman=Superman
bbbench=Bench Press (Barbell);Bench Press;Flat Bench Press (Barbell);~Feet Up Bench Press (Barbell)
bench=Bench Press (Dumbbell);Flat Bench Press (Dumbbell)
x_m_smbench=Bench Press (Smith Machine)
x_standing_cable_chest_press=Chest Press (Cable);~Bench Press (Cable)
x_close_grip_barbell_bench_press=Bench Press - Close Grip (Barbell);Close Grip Bench Press
x_wide_grip_barbell_bench_press=Bench Press - Wide Grip (Barbell);Wide Grip Bench Press
x_barbell_incline_bench_press___medium_grip=Incline Bench Press (Barbell);Incline Bench Press
incline=Incline Bench Press (Dumbbell);Incline Press (Dumbbell)
x_smith_machine_incline_bench_press=Incline Bench Press (Smith Machine)
x_decline_barbell_bench_press=Decline Bench Press (Barbell);Decline Bench Press
x_decline_dumbbell_bench_press=Decline Bench Press (Dumbbell)
x_leverage_decline_chest_press=Decline Bench Press (Machine);Decline Chest Press (Machine)
x_floor_press=Floor Press (Barbell)
x_dumbbell_floor_press=Floor Press (Dumbbell)
x_close_grip_dumbbell_press=Hex Press (Dumbbell);Dumbbell Squeeze Press
x_reverse_triceps_bench_press=Reverse Grip Bench Press (Barbell);Reverse Grip Bench Press
x_m_chest=Chest Press (Machine);Chest Press;~Iso-Lateral Chest Press (Machine)
x_bench_press_with_bands=~Chest Press (Band);Bench Press (Band)
x_leverage_incline_chest_press=Incline Chest Press (Machine)
fly=Chest Fly (Dumbbell);Chest Fly
x_incline_dumbbell_flyes=Incline Chest Fly (Dumbbell);Incline Fly (Dumbbell)
x_decline_dumbbell_flyes=Decline Chest Fly (Dumbbell)
x_m_fly=Pec Deck (Machine);Pec Deck;Butterfly (Pec Deck);Chest Fly (Machine)
x_m_cross=Cable Crossover;Cable Fly Crossovers;Cable Fly;Chest Fly (Cable)
x_low_cable_crossover=Low Cable Fly Crossovers
x_single_arm_cable_crossover=Single Arm Cable Crossover
x_cross_over_with_bands=Chest Fly (Band)
x_flat_bench_cable_flyes=~Seated Chest Flys (Cable)
pullover=Pullover (Dumbbell)
x_bent_arm_barbell_pullover=Pullover (Barbell)
x_around_the_worlds=Around the World;Around the World (Dumbbell)
pushup=Push Up;Push Up (Bodyweight);~Push Up (Weighted)
kneepush=Push Up (Knees);Kneeling Push Up;Knee Push Up
x_incline_push_up_medium=Incline Push Ups
x_decline_push_up=Decline Push Up
x_push_ups___close_triceps_position=Push Up - Close Grip;Diamond Push Up
x_plyo_push_up=Clap Push Ups
x_handstand_push_ups=Handstand Push Up
x_single_arm_push_up=One Arm Push Up
x_suspended_push_up=Push Up (Suspension);~Ring Push Up
x_m_dips=Chest Dip;Chest Dip (Weighted);Dip;Dip (Weighted);~Ring Dips
gdips=Chest Dip (Assisted);Dip (Assisted);Triceps Dip (Assisted)
x_dips_triceps_version=Triceps Dip;Triceps Dip (Weighted)
dips=Bench Dip;~Floor Triceps Dip
x_dip_machine=Seated Dip Machine;Dip (Machine)
pullup=Pull Up;Pull Up (Bodyweight);Wide Pull Up;~Kipping Pull Up;~Negative Pull Up;~Ring Pull Up
x_weighted_pull_ups=Pull Up (Weighted);Weighted Pull Up
gpull=Pull Up (Assisted);Assisted Pull Up (Machine)
x_band_assisted_pull_up=Pull Up (Band)
x_chin_up=Chin Up;Chin Up (Weighted);Chin Up (Bodyweight)
gchin=Chin Up (Assisted)
x_scapular_pull_up=Scapular Pull Ups
x_muscle_up=Muscle Up
x_inverted_row=Inverted Row;Inverted Row (Bodyweight)
x_m_latpull=Lat Pulldown (Cable);Lat Pulldown;Lat Pulldown (Machine);Lat Pulldown - Wide Grip (Cable)
x_m_latclose=Lat Pulldown - Close Grip (Cable);Lat Pulldown - Close Grip
x_underhand_cable_pulldowns=Lat Pulldown - Underhand (Cable);Reverse Grip Lat Pulldown (Cable)
x_one_arm_lat_pulldown=Lat Pulldown (Single Arm);Single Arm Lat Pulldown;Single Arm Lat Pulldown (Cable)
x_m_armpull=Straight Arm Lat Pulldown (Cable);Straight Arm Pulldown (Cable);Straight Arm Pulldown
x_rope_straight_arm_pulldown=Rope Straight Arm Pulldown
bbrow=Bent Over Row (Barbell);Barbell Row;~Pendlay Row (Barbell);~Pendlay Row
x_reverse_grip_bent_over_rows=Bent Over Row - Underhand (Barbell);Reverse Grip Bent Over Row (Barbell)
x_bent_over_two_dumbbell_row=Bent Over Row (Dumbbell)
row=Bent Over One Arm Row (Dumbbell);Dumbbell Row;One Arm Row (Dumbbell);Single Arm Row (Dumbbell)
x_dumbbell_incline_row=Incline Row (Dumbbell);Chest Supported Incline Row (Dumbbell);Chest Supported Row (Dumbbell)
x_smith_machine_bent_over_row=Bent Over Row (Smith Machine)
x_m_cablerow=Seated Row (Cable);Seated Cable Row - Bar Grip;Seated Cable Row - V Grip (Cable);Seated Cable Row - Bar Wide Grip;Seated Wide Grip Row (Cable)
x_seated_one_arm_cable_pulley_rows=Single Arm Cable Row;Single Arm Seated Row (Cable)
x_m_row=Seated Row (Machine);Row (Machine);~Iso-Lateral Row (Machine);~Iso-Lateral Low Row
x_leverage_high_row=~Iso-Lateral High Row (Machine);High Row (Machine)
x_bent_over_two_arm_long_bar_row=T Bar Row;Landmine Row
x_lying_t_bar_row=Chest Supported T Bar Row
x_bent_over_one_arm_long_bar_row=~Meadows Rows (Barbell)
x_alternating_renegade_row=~Renegade Row (Kettlebell)
x_suspended_row=Low Row (Suspension);Row (Suspension)
shrug=Shrug (Dumbbell)
x_barbell_shrug=Shrug (Barbell)
x_cable_shrugs=Shrug (Cable)
x_smith_machine_behind_the_back_shrug=~Shrug (Smith Machine)
x_m_facepull=Face Pull (Cable);Face Pull
standpress=Overhead Press (Barbell);Overhead Press;Strict Military Press (Barbell);Standing Military Press (Barbell);Military Press (Barbell);Shoulder Press (Barbell)
x_seated_barbell_military_press=Seated Overhead Press (Barbell);Seated Military Press (Barbell);Seated Shoulder Press (Barbell)
x_standing_dumbbell_press=Overhead Press (Dumbbell);Standing Overhead Press (Dumbbell)
press=Seated Overhead Press (Dumbbell);Seated Shoulder Press (Dumbbell)
x_dumbbell_shoulder_press=Shoulder Press (Dumbbell)
x_m_smpress=Overhead Press (Smith Machine);Shoulder Press (Smith Machine);Seated Overhead Press (Smith Machine)
x_m_shoulder=Shoulder Press (Machine);Seated Shoulder Press (Machine);Shoulder Press (Plate Loaded);Shoulder Press (Machine Plates)
x_cable_shoulder_press=Overhead Press (Cable);Shoulder Press (Cable)
x_shoulder_press_with_bands=Shoulder Press (Band);Overhead Press (Band)
x_arnold_dumbbell_press=Arnold Press (Dumbbell);Arnold Press
x_push_press=Push Press;Push Press (Barbell)
lateral=Lateral Raise (Dumbbell);Lateral Raise
x_seated_side_lateral_raise=Seated Lateral Raise (Dumbbell)
x_m_cablelat=Lateral Raise (Cable);Single Arm Lateral Raise (Cable)
x_lateral_raise_with_bands=Lateral Raise (Band)
x_front_two_dumbbell_raise=Front Raise (Dumbbell);Front Raise
x_front_cable_raise=Front Raise (Cable)
x_standing_front_barbell_raise_over_head=~Front Raise (Barbell)
x_reverse_flyes=Reverse Fly (Dumbbell);Rear Delt Reverse Fly (Dumbbell);Rear Delt Fly (Dumbbell);Reverse Fly
x_m_revfly=Reverse Fly (Machine);Rear Delt Reverse Fly (Machine);Rear Delt Fly (Machine)
x_cable_rear_delt_fly=Reverse Fly (Cable);Rear Delt Reverse Fly (Cable);Rear Delt Fly (Cable)
x_lying_rear_delt_raise=Chest Supported Reverse Fly (Dumbbell)
x_back_flyes_with_bands=Reverse Fly (Band)
x_band_pull_apart=Band Pullaparts;Band Pull Apart
x_upright_barbell_row=Upright Row (Barbell);Upright Row
x_upright_cable_row=Upright Row (Cable)
x_standing_dumbbell_upright_row=Upright Row (Dumbbell)
x_upright_row_with_bands=Upright Row (Band)
x_external_rotation=~Side Lying External Rotation
x_external_rotation_with_cable=External Rotation (Cable)
x_cable_internal_rotation=Internal Rotation (Cable)
bbcurl=Bicep Curl (Barbell);Curl (Barbell)
x_dumbbell_bicep_curl=Bicep Curl (Dumbbell);Curl (Dumbbell);Bicep Curl
x_m_cablecurl=Bicep Curl (Cable);Curl (Cable)
x_cable_hammer_curls_rope_attachment=Rope Cable Curl;Hammer Curl (Cable)
x_machine_bicep_curl=Bicep Curl (Machine);~Preacher Curl (Machine)
x_ez_bar_curl=EZ Bar Biceps Curl;EZ Bar Curl
hammer=Hammer Curl (Dumbbell);Hammer Curl
x_cross_body_hammer_curl=Cross Body Hammer Curl;~Pinwheel Curl (Dumbbell)
x_concentration_curls=Concentration Curl (Dumbbell);Concentration Curl
x_incline_dumbbell_curl=Incline Curl (Dumbbell);Seated Incline Curl (Dumbbell)
x_seated_dumbbell_curl=Seated Bicep Curl (Dumbbell)
x_preacher_curl=Preacher Curl (Barbell);Preacher Curl
x_two_arm_dumbbell_preacher_curl=Preacher Curl (Dumbbell)
x_cable_preacher_curl=Preacher Curl (Cable)
x_reverse_barbell_curl=Reverse Curl (Barbell);Reverse Curl
x_reverse_cable_curl=Reverse Curl (Cable)
x_standing_dumbbell_reverse_curl=Reverse Curl (Dumbbell)
x_drag_curl=Drag Curl;Drag Curl (Barbell)
x_zottman_curl=Zottman Curl;Zottman Curl (Dumbbell)
x_spider_curl=~Spider Curl (Barbell)
x_dumbbell_prone_incline_curl=~Spider Curl (Dumbbell)
x_standing_one_arm_cable_curl=Single Arm Curl (Cable);Single Arm Bicep Curl (Cable)
x_high_cable_curls=Overhead Curl (Cable)
x_palms_up_dumbbell_wrist_curl_over_a_bench=Seated Palms Up Wrist Curl (Dumbbell);Seated Palms Up Wrist Curl;Wrist Curl (Dumbbell)
x_palms_up_barbell_wrist_curl_over_a_bench=Wrist Curl (Barbell)
x_palms_down_wrist_curl_over_a_bench=Seated Wrist Extension (Barbell)
x_standing_palms_up_barbell_behind_the_back_wrist_curl=Behind the Back Bicep Wrist Curl (Barbell)
x_m_pushdown=Triceps Pushdown;Triceps Pressdown;Triceps Pushdown (Cable - Straight Bar);Triceps Pushdown (Cable)
x_m_pushrope=Triceps Rope Pushdown;Triceps Rope Pushdown (Cable)
x_cable_one_arm_tricep_extension=Single Arm Triceps Pushdown (Cable)
x_cable_rope_overhead_triceps_extension=Overhead Triceps Extension (Cable);Triceps Extension (Cable)
triceps=Triceps Extension (Dumbbell);Overhead Triceps Extension (Dumbbell);~Triceps Extension
x_seated_triceps_press=Seated Triceps Press
x_dumbbell_one_arm_triceps_extension=Single Arm Tricep Extension (Dumbbell)
x_standing_overhead_barbell_triceps_extension=Triceps Extension (Barbell);Overhead Triceps Extension (Barbell)
x_machine_triceps_extension=Triceps Extension (Machine)
x_tricep_dumbbell_kickback=Triceps Kickback (Dumbbell);Triceps Kickback
x_lying_triceps_press=Skullcrusher (Barbell);Skullcrusher;Skullcrusher (EZ Bar)
skull=Skullcrusher (Dumbbell)
x_jm_press=JM Press (Barbell);JM Press
crunch=Crunch;Ab Crunch;~Crunch (Weighted)
x_m_abmach=Crunch (Machine);Ab Crunch (Machine)
x_m_cablecrunch=Cable Crunch;Kneeling Cable Crunch
x_exercise_ball_crunch=Crunch (Stability Ball)
x_decline_crunch=Decline Crunch;~Decline Crunch (Weighted)
bicycle=Bicycle Crunch;~Bicycle Crunch Raised Legs
x_cross_body_crunch=Cross Body Crunch
x_oblique_crunches___on_the_floor=Oblique Crunch;Side Crunch
x_reverse_crunch=Reverse Crunch
legraise=Lying Leg Raise;Flat Leg Raise;Leg Raise
x_hanging_leg_raise=Hanging Leg Raise;~Hanging Knee Raise
x_m_kneeraise=Knee Raise (Captain's Chair);Knee Raise Parallel Bars;~Leg Raise Parallel Bars
x_leg_pull_in=Lying Knee Raise;Flat Knee Raise
x_hanging_pike=Toes to Bar;~Knees to Elbows
x_sit_up=Sit Up;~Sit Up (Weighted)
x_jackknife_sit_up=Jackknife Sit Up;V Up
x_russian_twist=Russian Twist;Russian Twist (Bodyweight);Russian Twist (Weighted)
plank=Plank
x_side_bridge=Side Plank
x_dead_bug=Dead Bug
x_flutter_kicks=Flutter Kicks
x_alternate_heel_touchers=Heel Taps
x_elbow_to_knee=Elbow to Knee
x_ab_roller=Ab Wheel;Ab Wheel Rollout
x_dumbbell_side_bend=Side Bend (Dumbbell);~Side Bend
x_barbell_side_bend=Side Bend (Barbell)
x_pallof_press=Cable Core Palloff Press;Pallof Press
x_standing_cable_wood_chop=Cable Twist (Up to down);~Cable Twist
x_standing_cable_lift=Cable Twist (Down to up)
x_landmine_180s=Landmine 180
x_suspended_reverse_crunch=~Jack Knife (Suspension)
x_mountain_climbers=Mountain Climber
x_burpees=Burpee
jacks=Jumping Jack
x_rope_jumping=Jump Rope
x_bench_jump=~Box Jump
x_frog_hops=Frog Jumps
x_shadow_boxing=~Boxing
x_power_clean=Power Clean;Clean (Barbell);Clean
x_hang_clean=Hang Clean (Barbell);Hang Clean
x_clean_and_jerk=Clean and Jerk (Barbell);Clean and Jerk
x_clean_and_press=Clean and Press;Clean and Press (Barbell)
x_snatch=Snatch (Barbell);Snatch;~Power Snatch (Barbell);~Power Snatch
x_one_arm_kettlebell_swings=~Kettlebell Swing
x_kettlebell_turkish_get_up_squat_style=Kettlebell Turkish Get Up
x_kettlebell_thruster=Thruster (Kettlebell)
x_one_arm_kettlebell_clean=Kettlebell Clean
x_one_arm_kettlebell_snatch=Kettlebell Snatch
x_kettlebell_halo=Kettlebell Halo
x_kettlebell_windmill=Kettlebell Windmill
x_kettlebell_sumo_high_pull=~Kettlebell High Pull
x_two_arm_kettlebell_row=~Gorilla Row (Kettlebell)
x_farmers_walk=Farmers Walk;Farmer's Walk
x_m_run=Running (Treadmill);Treadmill
x_trail_running_walking=Running;Run
x_m_treadwalk=Walking (Treadmill)
walk=Walking;~Hiking
bike=Cycling (Indoor);Spinning;Stationary Bike;~Air Bike
x_recumbent_bike=Recumbent Bike
x_bicycling=Cycling
x_m_ellip=Elliptical Machine;Elliptical Trainer;Elliptical
x_m_rower=Rowing (Machine);Rowing Machine
x_stairmaster=Stair Machine;Stair Machine (Steps);Stair Machine (Floors);Stair Climber`;
const IMX_STOP=new Set(['the','a','on','to','and','with','of','in','for','over']);
/* слова названия в одном виде: «Tricep Push-Downs», «Triceps Pushdown» и «Pushdown (Triceps)» — одно и то же */
function imxToks(n){let t=' '+String(n||'').toLowerCase().replace(/[’`]/g,"'").replace(/'s\b/g,'s').replace(/\bdb\b/g,'dumbbell').replace(/\bbb\b/g,'barbell').replace(/\bkb\b/g,'kettlebell').replace(/\bohp\b/g,'overhead press').replace(/\brdl\b/g,'romanian deadlift').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ')+' ';
 t=t.replace(/ (push|pull|chin|sit|step|muscle|v)ups? /g,' $1 up ').replace(/ (pull|push|press) down/g,' $1down').replace(/ skull crusher/g,' skullcrusher').replace(/ smith machine/g,' smith').replace(/ tbar /g,' t bar ').replace(' up to down ',' updown ').replace(' down to up ',' downup ').replace(' knees to elbows ',' kneestoelbows ').replace(/ flyes /g,' fly ').replace(/ flys /g,' fly ').replace(/ one arm/g,' single arm').replace(/ one leg/g,' single leg').replace(/ (legged|leg) (?=deadlift)/g,' leg ');
 return t.split(' ').filter(w=>w&&!IMX_STOP.has(w)).map(w=>w.length>3&&/s$/.test(w)&&!/ss$/.test(w)?w.slice(0,-1):w)}
const imxKey=n=>[...new Set(imxToks(n))].sort().join(' ');
let IMX_T=null,IMX_C=null;
function imxTable(){if(!IMX_T){IMX_T=new Map();IMX_C=[];IMX_EX.split('\n').forEach(l=>{const i=l.indexOf('='),id=l.slice(0,i);l.slice(i+1).split(';').forEach(n=>{const near=n[0]==='~';if(near)n=n.slice(1);const k=imxKey(n);if(!IMX_T.has(k)||!near)IMX_T.set(k,{id,near});IMX_C.push({n:imxToks(n).join(' '),id})})});
  /* у упражнений внешней базы английское название видно из id */ALLX.forEach(e=>{if(/^x_(?!m_)/.test(e.id))IMX_C.push({n:imxToks(e.id.slice(2).replace(/_/g,' ')).join(' '),id:e.id})})}return IMX_T}
const IMX_EQ=[['smith',['smith']],['dumbbell',['db']],['barbell',['bb','ez']],['ez',['ez','bb']],['kettlebell',['kb']],['cable',['cable']],['band',['band']],['suspension',['trx']],['ring',['trx']],['machine',['mach']],['assisted',['grav','band']]];
const imxEq=T=>{const q=IMX_EQ.find(x=>T.includes(x[0]));return q?q[1]:null};
/* похожие упражнения для незнакомого названия: русское ищем как в «Упражнениях», английское по английским именам через ffFind, постепенно убирая слова */
function imxLike(n,k){const out=[],put=e=>{if(e&&e.id&&!e.gone&&!out.includes(e))out.push(e)};if(/[а-яё]/i.test(n))libRank(allEx(),n).slice(0,6).forEach(put);
 else{imxTable();const T=imxToks(n),eq=imxEq(T),W=T.filter(w=>!IMX_EQ.some(x=>x[0]===w)),Q=[T,W];for(let i=0;i<W.length&&W.length>2;i++)Q.push(W.filter((w,j)=>j!==i));
  Q.forEach((q,j)=>{if(out.length>=8||!q.length||j>1&&q.length<2)return;ffFind(q.join(' '),IMX_C,{ex:1,typo:false,soft:false}).slice(0,12).forEach(x=>put(EX(x.id)))});
  if(eq)out.sort((a,b)=>(b.eq.some(q=>eq.includes(q))?1:0)-(a.eq.some(q=>eq.includes(q))?1:0))}
 return out.filter(e=>!k||imxFit(kindOf(e),k)).slice(0,5)}
/* подходит ли вид упражнения тому, что записано в файле */
const imxFit=(kind,k)=>kind==='reps'?k==='reps':k!=='reps';
/* главная мышца по названию: нужна своему упражнению для восстановления и статистики */
const IMX_M=[['calves',/calf|calves|икр|носк/],['forearms',/wrist|forearm|gripper|farmer|dead hang|запяст|предплеч/],['hams',/leg curl|hamstring|nordic|romanian|stiff|good morning|deadlift|становая|сгибани\S* ног/],['glutes',/glute|hip|abduct|adduct|clamshell|hydrant|frog pump|ягод/],['lowback',/back extension|hyperext|lower back|гиперэкс|поясниц/],['quads',/squat|lunge|leg press|leg extension|step up|quad|sissy|sled|wall sit|jump|thruster|snatch|clean|wall ball|burpee|присед|выпад|жим ног|разгибани\S* ног/],
 ['shoulders',/rear delt|reverse fly|face pull|lateral raise|front raise|shoulder|overhead press|military|arnold|upright|delt|y raise|press under|jerk|battle|slam|плеч|дельт|мах/],['traps',/shrug|trap|high pull|neck|шраг|трапец/],['triceps',/tricep|skull|pushdown|pressdown|jm press|dip|трицепс|француз/],['biceps',/bicep|curl|бицепс/],['lats',/row|pull up|chin up|pulldown|pullover|lat |front lever|тяга|подтяг|спин/],
 ['chest',/chest|bench|fly|push up|pec|press|груд|жим|отжим|развод/],['obliques',/oblique|side bend|twist|chop|кос/],['abs',/ab |abs|crunch|sit up|core|plank|leg raise|knee raise|hollow|^l sit|dragon|toe|пресс|скруч|планк/]],
 IMX_CAR=/run|cycl|bike|walk|hik|swim|row machine|rowing|ellipt|stair|skat|ski|aerobic|hiit|climb|snowboard|dance|бег|ходьб|плаван|велос|лыж/,IMX_P={chest:'bench',lats:'row',shoulders:'ohp',biceps:'curl',triceps:'tri',quads:'squat',hams:'hinge',glutes:'bridge',calves:'calf',abs:'crunch',obliques:'crunch',traps:'shrug',lowback:'hinge',forearms:'curl'};
function imxOwn(n,k){const T=imxToks(n),t=T.join(' ')+' ',eq=(imxEq(T)||['none']).slice(0,1),car=k==='cardio'||k!=='reps'&&IMX_CAR.test(t),m=(IMX_M.find(x=>x[1].test(t))||[car?'quads':''])[0],o={n:nzName(String(n)).replace(/["'`]/g,'').trim().slice(0,60),k:car?'cardio':k,m:m?[m]:[],eq:car?['none']:eq};
 if(o.eq[0]==='grav'&&k==='reps')o.asst=true;if(eq[0]==='db'&&/single|goblet|suitcase/.test(t))o.one=true;return o}
const imxOwnEx=o=>Object.assign({t:o.k==='cardio'?'cardio':/^(abs|obliques)$/.test(o.m[0])?'core':'strength',m2:[],lv:2,p:o.k==='cardio'?'bike':IMX_P[o.m[0]]||'squat',tips:[],bad:[]},o,o.k==='reps'&&o.eq[0]!=='db'?{one:true}:{},{w:o.eq[0]==='db'?'db':o.eq[0]==='bb'?'bb':undefined});

/* ---------- чтение файла ---------- */
/* большая работа идёт порциями по 12 мс, экран не замирает; окно закрыли — работа останавливается */
async function imxRest(job){if(performance.now()-job.t<12)return;await new Promise(r=>setTimeout(r,0));job.t=performance.now();if(job.stop)throw IMX_STOPPED}
const IMX_STOPPED=new Error('stop');
const imxH=h=>String(h).replace(/^\ufeff/,'').trim().toLowerCase().replace(/_/g,' ').replace(/\s+/g,' ');
const imxU=u=>/^(kgs?|кг)$/i.test(u)?'kg':/^(lbs?|pounds?|фунт\S*)$/i.test(u)?'lb':'',imxDU=u=>/^(km|kilomet\S*|км)$/i.test(u)?'km':/^(mi|miles?|ми\S*)$/i.test(u)?'mi':/^(m|met(er|re)s?|м)$/i.test(u)?'m':'';
/* шапка тренировок: null — не она. Порядок столбцов любой, единицы бывают в скобках, в самом названии и отдельным столбцом */
function imxHead(r){const H=r.map(imxH),B=H.map(h=>h.replace(/\s*\([^)]*\)\s*$/,'')),ix=(...n)=>{for(const x of n){let i=H.indexOf(x);if(i<0)i=B.indexOf(x);if(i>=0)return i}return-1},pre=p=>{for(let i=0;i<H.length;i++){const m=new RegExp('^'+p+'(?: \\(?([a-zа-я]+)\\)?)?$').exec(H[i]);if(m&&!/^unit$/.test(m[1]||''))return[i,m[1]||'']}return[-1,'']};
 const[w,wu]=pre('weight'),[d,du]=pre('distance'),o={w,d,wu:imxU(wu),du:imxDU(du),reps:ix('reps'),rpe:ix('rpe')};
 if(ix('exercise title')>=0&&ix('start time')>=0)return Object.assign(o,{src:'hevy',date:ix('start time'),end:ix('end time'),title:ix('title'),ex:ix('exercise title'),so:ix('set type'),sec:ix('duration seconds'),note:ix('exercise notes'),wnote:ix('description'),dur:-1,uw:-1,ud:-1,no:-1});
 if(ix('exercise name')>=0&&ix('date')>=0&&(o.reps>=0||ix('seconds')>=0))return Object.assign(o,{src:'strong',date:ix('date'),end:-1,title:ix('workout name'),ex:ix('exercise name'),so:ix('set order','set'),sec:ix('seconds'),note:ix('notes'),wnote:ix('workout notes'),dur:ix('duration','workout duration'),uw:ix('weight unit'),ud:ix('distance unit'),no:ix('workout #')});
 return null}
/* столбцы дневника питания. Имена меняются вместе с языком, а порядок и единицы одни: ккал, жиры, насыщ., углеводы, клетчатка, сахар, белки, соль, холестерин, калий */
const IMX_F=[['kcal',/^(k?cal|kal|calor|energ|ккал|кал|енерг|энерг|кдж|kj)/],['sat',/^(sat|ges|gesä|насы|sät|nas)/],['f',/^(fat|fett|gras|gordur|gord|líp|жир|tł|vet|zsír|yağ)/],['c',/^(carb|kohl|gluc|hidr|угл|węgl|koolh|karb)/],['fb',/^(fib|ball|клет|пищ|błon|vez)/],['sg',/^(sug|zuck|zucc|azú|açú|sucr|сах|cuk|suik)/],['p',/^(prot|eiw|бел|біл|biał|eiwit)/],['na',/^(sod|salt|natr|нат|соль)/]];
function imxFatHead(r){const H=r.map(imxH),U=H.map(h=>(/\(\s*([a-zа-я]+)\s*\)/.exec(h)||['',''])[1]),kj=x=>/^(kj|кдж)$/.test(x),e=U.findIndex(u=>/^(kcal|ккал|cal|кал|kj|кдж)$/.test(u));const o={};
 H.forEach((h,i)=>{if(!i)return;const q=IMX_F.find(x=>o[x[0]]==null&&x[1].test(h));if(q)o[q[0]]=i});
 if(e>0){const g=U.map((u,i)=>/^(g|г|гр)$/.test(u)?i:0).filter(Boolean);if(U.slice(e,e+10).join()===[U[e],'g','g','g','g','g','g','mg','mg','mg'].join()||U.slice(e,e+10).join()===[U[e],'г','г','г','г','г','г','мг','мг','мг'].join())Object.assign(o,{kcal:e,f:e+1,sat:e+2,c:e+3,fb:e+4,sg:e+5,p:e+6,na:e+7});else if(g.length===3&&H.length-e===4)Object.assign(o,{kcal:e,f:g[0],c:g[1],p:g[2]});else o.kcal=e;o.kj=kj(U[e])}
 /* таблица «дата, приём или название, ккал» — не итоги дней: взяли бы одну строку из каждого дня */else if(H.some(h=>/^(meal|food|time|name|brand|product|exercise|время|назван|блюдо|при[её]м|продукт|трениров)/.test(h)))return null;
 else if(!(o.kcal>0&&/^(date|data|datum|fecha|дата|день|day)/.test(H[0])))return null;
 return o.kcal>0&&(e>0||o.p||o.f||o.c)?o:null}
/* что за файл: {src, dl, p с какого места читать, h шапка} или {err} */
function imxWhat(t){const s=t.slice(0,300).trimStart();if(!s)return{err:'Файл пустой'};if(/^PK/.test(t))return{err:'Это архив или таблица Excel. Нужен файл CSV: распакуй архив или выгрузи ещё раз'};if(/^%PDF/.test(s))return{err:'Это PDF. При выгрузке выбери формат CSV'};if(/^[{[]/.test(s))return{err:'Похоже на копию NookFit. Её открывает кнопка «Загрузить копию»'};if(/^<(!doctype|html)/i.test(s))return{err:'Это веб-страница, а не файл CSV. Выгрузи ещё раз'};
 const D=[',',';','\t','|'],lines=n=>{const L=[];let p=0;while(L.length<n&&p<t.length){let e=t.indexOf('\n',p);if(e<0)e=t.length;if(e-p>4000)e=p+4000;L.push(p);p=e+1}return L},/* шапка короче 8000 знаков: чужой файл в одну строку на мегабайты целиком здесь не разбираем */row=(p,dl)=>{const c=imxCsv(t.slice(p,p+8000),dl),r=c.next();return r&&[r,p+c.at()]};let meas=false;
 for(const p of lines(40))for(const dl of D){const x=row(p,dl),r=x&&x[0];if(!r||r.length<3)continue;const h=imxHead(r);if(h)return{src:h.src,dl,p:x[1],h};if(r.some(x=>/^(weight kg|weight lbs|fat percent|measurement)$/.test(imxH(x))))meas=true}
 if(/^#+\s*(food diary report|period summary|report details)/im.test(t.slice(0,3000))||lines(400).some(p=>D.some(dl=>{const r=(row(p,dl)||[])[0];return r&&r.length>2&&imxFatHead(r)}))){let dl=',';const m=lines(400).find(p=>D.some(x=>{const r=(row(p,x)||[])[0];if(r&&r.length>2&&imxFatHead(r)){dl=x;return true}return false}));if(m!=null)return{src:'fat',dl,p:0}}
 return{err:meas?'Это замеры тела, а нужны тренировки. В Hevy выбери «Export Workouts»':'Не узнал этот файл. Нужна выгрузка CSV из Strong, Hevy или FatSecret. Если Strong был не на английском, переключи язык на английский и выгрузи ещё раз'}}

/* тренировки: P.W=[{raw,end,title,durS,note,ex:[{n,note,S:[[вес,повторы,секунды,дистанция,вид n|w|d|f,rpe,ед. веса,ед. дистанции]]}]}] */
async function imxReadWo(t,w,job,P){const h=w.h,c=imxCsv(t,w.dl,w.p),M=new Map(),bad=P.bad;P.unit=h.wu;P.dunit=h.du;let r;
 while(r=c.next()){await imxRest(job);if(job.prog)job.prog(c.at()/t.length);if(imxBlank(r))continue;const g=i=>i<0||r[i]==null?'':r[i].trim(),n=g(h.ex).slice(0,120),raw=g(h.date);if(imxH(n)==='exercise name'||imxH(n)==='exercise title')continue;P.rows++;if(!raw||!n){bad.row=(bad.row||0)+1;continue}
  const so=g(h.so).toLowerCase(),key=raw+'\u0001'+g(h.title)+'\u0001'+g(h.no);let W=M.get(key);if(!W){W={raw,end:g(h.end),title:g(h.title),durS:g(h.dur),note:g(h.wnote),ex:[]};M.set(key,W);P.W.push(W)}
  if(/^rest/.test(so))continue;let x=W.ex.find(e=>e.n===n);if(!x){x={n,note:'',S:[]};W.ex.push(x)}const nt=g(h.note);if(nt&&!x.note.includes(nt))x.note+=(x.note?'. ':'')+nt;if(/^note/.test(so))continue;
  const kg=imxNum(g(h.w)),k=/^w/.test(so)||/^cool/.test(so)?'w':/^d/.test(so)?'d':/^f/.test(so)?'f':'n',u=imxU(g(h.uw)),du=imxDU(g(h.ud)),s=[kg||0,imxNum(g(h.reps))||0,imxNum(g(h.sec))||0,imxNum(g(h.d))||0,k,imxNum(g(h.rpe))||0,u,du];
  if(kg&&!u&&!P.unit)P.needU=true;if(s[3]&&!du&&!P.dunit)P.needD=true;x.S.push(s)}
 return P}
/* питание: P.D=[{raw, T итог дня, M приёмы {n,ml,v,F:[{n,v,am}]}}] */
const IMX_ML=[['s',/pre.?break|второй завтрак|elevens|brunch|supper|snack|перекус|закуск/i],['b',/breakfast|завтрак|colazione|frühst|desayuno|petit|śniad|café|сніданок/i],['af',/\btea\b|полдник|merenda|merienda/i],['l',/lunch|обед|обід|pranzo|mittag|almuerzo|comida|déjeuner|obiad|almoço/i],['d',/dinner|ужин|вечер|cena|abend|dîner|diner|jantar|kolacja/i]];
async function imxReadFat(t,w,job,P){const c=imxCsv(t,w.dl,0);let r,sec='',H=null,day=null,meal=null,last=null,sum=[],ind=/\n"? +\S/.test(t),a=0,b=0;
 const slot=n=>{const i=sum.indexOf(n);if(sum.length===4&&i>=0)return['b','l','d','s'][i];return(IMX_ML.find(x=>x[1].test(n))||['s'])[0]};
 while(r=c.next()){await imxRest(job);if(job.prog)job.prog(c.at()/t.length);if(imxBlank(r))continue;const n=r[0].trim(),lv=ind?/^\s*/.exec(r[0])[0].length:0;
  if(n[0]==='#'){if(/period summary/i.test(n)){sec='sum';sum=[]}else if(/report details/i.test(n))sec='';day=meal=last=null;continue}
  const h=lv?null:imxFatHead(r);if(h){if(sec!=='sum')H=h;continue}if(sec==='sum'){sum.push(n);if(sum.length===1&&!sum.t){sum=[];sum.t=1}continue}
  if(!H)continue;P.rows++;if(r.slice(1).every(x=>!x.trim())){if(last&&n)last.am=n.slice(0,60);continue}
  r.slice(1).forEach(x=>{x=x.trim();if(/^\d+\.\d\d?$/.test(x))a++;else if(/^\d+,\d\d?$/.test(x))b++});const v=Object.keys(H).reduce((o,k)=>{if(typeof H[k]==='number')o[k]=r[H[k]]||'';return o},{});v.kj=H.kj;
  if(!lv){const d=imxWhen(n);if(d){day={raw:n,T:v,M:[]};P.D.push(day);meal=last=null;continue}if(ind||/^(total|итог|всего|gesamt|totale|suma|razem)/i.test(n)){day=meal=last=null;continue}}
  if(!day){P.bad.row=(P.bad.row||0)+1;continue}
  if(ind?lv===1:IMX_ML.some(x=>x[1].test(n))&&n.length<30){meal={n,ml:slot(n),v,F:[]};day.M.push(meal);last=null;continue}
  if(!meal){meal={n:'',ml:'',v:null,F:[]};day.M.push(meal)}last={n,v,am:''};meal.F.push(last)}
 P.dec=a>b?'.':b?',':'';return P}

/* ---------- сопоставление ---------- */
/* P.N: название в файле → {n,sets,wo,k вид, id | own, st: ok узнали, chk проверь, own создадим, no не переносим, user выбор человека} */
function imxNames(P){const N=new Map(),mem=S.settings.impMap||{},by=new Map(allEx().filter(e=>!e.gone).map(e=>[rvLow(e.n),e])),T=imxTable();
 P.W.forEach(W=>W.ex.forEach(x=>{let q=N.get(x.n);if(!q)N.set(x.n,q={n:x.n,sets:0,wo:0,r:0,t:0,d:0,w:0});let any=0;x.S.forEach(s=>{if(s[1]>0)q.r++;else if(s[2]>0){q.t++;if(s[3]>0)q.d++}else if(s[3]>0)q.d++;else return;any=1;q.sets++;if(s[0])q.w=1});q.wo+=any}));
 N.forEach(q=>{if(!q.sets){N.delete(q.n);return}q.k=q.r>=q.t&&q.r?'reps':q.d||IMX_CAR.test(imxToks(q.n).join(' '))?'cardio':'time';const live=id=>allEx().some(e=>e.id===id),set=(id,st)=>{q.id=id;q.st=st},m=mem[imxKey(q.n)],own=by.get(rvLow(q.n).slice(0,60)),t=T.get(imxKey(q.n));
  if(m==='-'){q.st='no';q.user=1}else if(m&&live(m)){set(m,'ok');q.user=1}else if(own&&imxFit(kindOf(own),q.k))set(own.id,'ok');else if(t&&live(t.id)&&imxFit(kindOf(EX(t.id)),q.k))set(t.id,t.near?'chk':'ok');
  else{const eq=imxEq(imxToks(q.n)),L=imxLike(q.n,q.k).filter(e=>!eq||e.eq.some(x=>eq.includes(x))),o=imxOwn(q.n,q.k);if(L[0])set(L[0].id,'chk');else{q.own=o;q.st=o.m.length?'own':'no'}}});
 P.N=[...N.values()].sort((a,b)=>b.sets-a.sets);P.by=N;P.db=P.N.some(q=>q.w&&q.id&&imxTwo(EX(q.id)))}
/* две гантели: у нас пишется вес одной, в объём идут обе (wMul) */
const imxTwo=E=>!!E&&E.eq.includes('db')&&!E.one&&!/одной|гоблет|пуловер/i.test(E.n||'');

/* ---------- записи ---------- */
/* что известно о весе человека около дня d: без него калории старой тренировки были бы выдумкой */
const imxWeighed=d=>S.meas.some(m=>m.weight&&Math.abs(Date.parse(m.date)-Date.parse(d))<=183*864e5);
const imxR=(v,n)=>Math.round(v*n)/n;
/* тренировка из файла → запись истории. T: что не перенеслось и почему */
function imxRec(W,P,o,T){const at=imxWhen(W.raw,P.ord||o.ord),add=(k,n)=>T[k]=(T[k]||0)+(n==null?1:n);if(!at||at.amb){add('date');return null}if(at.d>today()){add('fut');return null}
 const ex=[],M=new Map(),nt=[W.note];W.ex.forEach(x=>{const q=P.by.get(x.n);if(!q){if(x.S.length)add('zero',x.S.length);return}if(q.st==='no'||!q.id&&!q.own){add('ex',x.S.length);(T.names=T.names||new Set()).add(x.n);return}if(x.note)nt.push(x.n+': '+x.note);
  const E=q.id?EX(q.id):imxOwnEx(q.own),id=q.id||'?'+q.n,k=kindOf(E),as=isAsst(E),help=/assist|гравитр/i.test(x.n),two=o.db==='both'&&imxTwo(E);let e=M.get(id);if(!e)M.set(id,e={id,kind:k,sets:[],wu:[],min:0,km:0});
  x.S.forEach(s=>{const u=s[6]||P.unit||o.unit;let w=Math.abs(s[0])*(u==='lb'?.45359237:1)/(two?2:1);w=imxR(w,u==='lb'?10:100);/* помощь тренажёра у нас с минусом. Помощь у обычного упражнения записать нечем: вес не ставим, иначе она стала бы отягощением */if(as)w=-w;else if(help||s[0]<0)w=0;
   const n=Math.round(k==='reps'?s[1]:s[2]);if(k==='cardio'){if(s[2]>0){e.min+=s[2]/60;const d=s[3]*({mi:1.609344,m:.001}[s[7]||P.dunit||o.dunit]||1);if(d>0&&d<1000)e.km+=d}else add(s[3]>0?'nt':s[1]>0?'kind':'zero');return}
   if(!(n>0)){add(s[1]>0||s[2]>0||s[3]>0?'kind':'zero');return}if(n>(k==='reps'?1000:36000)||Math.abs(w)>1000){add('odd');return}
   if(s[4]==='w'){e.wu.push([w,n]);return}
   const z={reps:n};if(w)z.w=w;if(s[5]>=1&&s[5]<=10)z.rpe=Math.round(s[5]);e.sets.push(z)})});
 let cnt=0;M.forEach(e=>{const y={id:e.id,kind:e.kind,sets:e.sets};if(e.kind==='cardio'){if(!(e.min>0))return;y.sets=[{reps:Math.max(1,Math.round(e.min))}];if(e.km>0)y.km=imxR(e.km,100)}else if(!e.sets.length){if(e.wu.length)add('wo',e.wu.length);return}if(e.wu.length){y.wu=e.wu;add('warm',e.wu.length)}cnt+=y.sets.length;ex.push(y)});
 if(!ex.length){add('void');return null}
 /* длительность: забытый таймер на полдня и «1 минута» при целой тренировке временем не считаем */let dur=P.src==='hevy'?((e=>e&&!e.amb&&e.tm&&at.tm?Math.round((e.ms-at.ms)/1000):0)(imxWhen(W.end,P.ord||o.ord))):imxDur(W.durS);if(!(dur>0)||dur>6*3600||dur<180&&cnt>3){dur=0;add('dur')}
 const h={id:'im'+imxHash(at.ms+'|'+W.title+'|'+W.ex.map(x=>x.n+x.S.length).join()),date:at.d,ts:at.tm?Math.min(at.ms+dur*1000,Date.now()):at.ms,title:(W.title||'Тренировка').slice(0,60),ex};if(dur)h.dur=dur;
 const note=nt.filter(Boolean).join('\n').trim().slice(0,300);if(note)h.note=note;if(!imxWeighed(at.d)&&!bandKcal(h)){h.kcal=0;h.kcalMan=1;add('kcal')}return h}
/* та же тренировка уже есть: тот же id, или рядом по времени с похожими подходами, или без времени, но с теми же */
function imxSame(a,h){if(a.id===h.id)return true;const bag=(x,w)=>{const L=[];(x.ex||[]).forEach(e=>(e.sets||[]).forEach(s=>L.push(s.reps+(w?'x'+Math.round(s.w||0):''))));return L},like=(w)=>{const A=bag(a,w),B=bag(h,w),n=Math.max(A.length,B.length);let k=0;A.forEach(x=>{const i=B.indexOf(x);if(i>=0){B.splice(i,1);k++}});return n?k/n:0};
 const no=x=>!x.ts||woNoTime(x);if(no(a)||no(h))return like(1)>=.8;const s=x=>[x.ts-(x.dur||0)*1000,x.ts],p=s(a),q=s(h);return(Math.abs(p[1]-q[1])<=27e5||Math.min(p[1],q[1])>Math.max(p[0],q[0]))&&like()>=.6}
/* байты записи в облаке вместе с метками imp и mt, которых в ней ещё нет */
const imxLen=o=>{const j=JSON.stringify(o);let n=j.length+38;for(let i=0;i<j.length;i++)if(j.charCodeAt(i)>127)n++;return n};
async function imxBuildWo(P,o,job){const R=[],H=new Map(),ids=new Set();S.hist.forEach(h=>{const L=H.get(h.date);L?L.push(h):H.set(h.date,[h])});
 for(const W of P.W){await imxRest(job);const T={},h=imxRec(W,P,o,T),x={T,d:h?h.date:''};if(h){if(ids.has(h.id)||(H.get(h.date)||[]).some(a=>imxSame(a,h)))x.dup=1;else{ids.add(h.id);x.h=h;x.b=imxLen(h)}}R.push(x)}return R}
/* день питания из файла → записи дневника. Подробностей нет (краткий отчёт): приём или весь день одной записью */
function imxItems(D,P,d,T){const L=[],V=(v,k)=>{const s=v&&v[k];return s==null?null:k==='kcal'&&/^\d{1,3}[.,\s]\d{3}$/.test(s.trim())?+s.replace(/\D/g,''):imxNum(s,P.dec)},cnt={};
 const put=(n,v,ml,am)=>{let k=V(v,'kcal');if(k==null||k<0||k>20000){T.fk=(T.fk||0)+1;return}if(v.kj)k/=4.184;k=Math.round(k);let g=0;const m=am&&/(\d+(?:[.,]\d+)?)\s*(?:g|г|гр|ml|мл)\.?$/i.exec(am);if(m)g=Math.round(imxNum(m[1],P.dec));n=String(n).replace(/\s+/g,' ').trim();if(am&&!g)n=n.slice(0,Math.max(20,58-am.length))+', '+am;
  const z={n:n.slice(0,60)||'Еда',kcal:k},key=[d,ml,z.n,k].join('|');cnt[key]=(cnt[key]||0)+1;z.id='i'+imxHash(key+'|'+cnt[key]);['p','f','c'].forEach(q=>{const x=V(v,q);if(x>0&&x<5000)z[q]=Math.round(x)});['fb','sg'].forEach(q=>{const x=V(v,q);if(x>0&&x<5000)z[q]=imxR(x,10)});{const x=V(v,'na');if(x>0&&x<1e5)z.sl=imxR(x*.0025,100)}if(g>0&&g<10000)z.g=g;if(ml)z.ml=ml;L.push(z)};
 D.M.forEach(m=>{if(m.F.length)m.F.forEach(f=>put(f.n,f.v,m.ml,f.am));else if(m.v&&V(m.v,'kcal')>0)put(m.n,m.v,m.ml)});if(!L.length&&!D.M.length&&V(D.T,'kcal')>0)put('Всего за день',D.T,'');return L}
async function imxBuildFat(P,o,job){const R=[],seen=new Set(),F=(S.food&&S.food.days)||{};
 for(const D of P.D){await imxRest(job);const T={},at=imxWhen(D.raw,P.ord||o.ord),x={T,d:''};R.push(x);if(!at||at.amb){T.date=1;continue}if(at.d>today()){T.fut=1;continue}if(seen.has(at.d)){x.dup=1;continue}seen.add(at.d);x.d=at.d;let L=imxItems(D,P,at.d,T);const have=((F[at.d]||{}).items||[]);
  if(!L.length){T.void=1;continue}if(have.length){x.busy=1;if(o.food!=='add'){x.dup=1;continue}const B=have.map(i=>rvLow(i.n)+'|'+Math.round(i.kcal||0));L=L.filter(i=>{const k=B.indexOf(rvLow(i.n)+'|'+i.kcal);if(k<0)return true;B.splice(k,1);return false});if(!L.length){x.dup=1;continue}}
  x.L=L;x.b=L.reduce((a,i)=>a+imxLen(i),0)}return R}

/* ---------- окна ---------- */
let IMX=null;
const IMX_PER=[[0,'Всё'],[24,'2 года'],[12,'Год'],[3,'3 месяца']];
const imxFrom=m=>{if(!m)return'';const d=new Date();d.setMonth(d.getMonth()-m);return ds(d)};
const imxDay=d=>dshort(d)+'.'+d.slice(0,4);
const imxHow=x=>`<details class="imxd"><summary><span class="sgi" style="--c:${x.col}">${x.i}</span><b class="sp">${x.n}</b><span class="mut xs">как выгрузить</span><span class="mut ch">›</span></summary><ol class="sm">${x.how.map(h=>`<li>${h}</li>`).join('')}</ol></details>`;
/* прошлые переносы: по меткам в самих записях, поэтому список одинаков на всех телефонах */
function imxBatches(){const M=new Map(),put=(c,d,k)=>{if(typeof c!=='string'||!/^[shf][0-9a-z]{5,9}$/.test(c))return;let b=M.get(c);if(!b)M.set(c,b={c,h:0,f:0,D:new Set(),a:d,b:d,at:parseInt(c.slice(1),36)*1000});b[k]++;if(k==='f')b.D.add(d);if(d<b.a)b.a=d;if(d>b.b)b.b=d};
 S.hist.forEach(h=>{if(h.imp)put(h.imp,h.date,'h')});const F=(S.food&&S.food.days)||{};for(const d in F)(F[d].items||[]).forEach(i=>{if(i.imp)put(i.imp,d,'f')});return[...M.values()].sort((a,b)=>b.at-a.at)}
const imxCnt=b=>b.h?b.h+' '+plur(b.h,'тренировка','тренировки','тренировок'):b.D.size+' '+plur(b.D.size,'день','дня','дней')+' питания';
function imxOpen(){IMX=null;const B=imxBatches();
 sheet(`<div id="imx"><h2>Перенос из другого приложения</h2><div class="mut sm">Выгрузи файл CSV из приложения, где записи лежат сейчас, и выбери его здесь. Сначала покажу, что нашлось. Файл читается на телефоне.</div>
 <div style="margin-top:10px">${Object.values(IMX_SRC).map(imxHow).join('')}</div>
 <button class="btn" id="imxPick" style="margin-top:14px">Выбрать файл</button><input type="file" id="imxFile" multiple class="hidden">
 ${B.length?`<h3 style="margin-top:18px">Уже перенесено</h3><div class="list">${B.map(b=>`<div class="row"><div class="sp"><b>${esc(imxSrc(b.c).n)}</b><div class="mut xs">${imxCnt(b)} · ${b.a===b.b?imxDay(b.a):imxDay(b.a)+' – '+imxDay(b.b)} · перенос ${esc(bkWhen(b.at))}</div></div><button class="pill" data-imu="${b.c}">Отменить</button></div>`).join('')}</div>`:''}
 <button class="btn sec" data-close style="margin-top:12px">Закрыть</button></div>`,el=>{const f=el.querySelector('#imxFile');el.querySelector('#imxPick').onclick=()=>pickFiles('table',f,imxRun);f.onchange=()=>{if(f.files.length)imxRun([...f.files])};el.addEventListener('click',e=>{const b=e.target.closest('[data-imu]');if(b)imxUndo(b.dataset.imu)})})}
/* окно работы: job.prog(0…1) двигает полосу, закрытое окно останавливает */
function imxBusy(text){const job={t:performance.now(),stop:false,p:-1};sheet(`<div id="imx" data-busy><h2>${text}</h2><div class="bar" id="imxBar" role="progressbar" aria-label="${text}" aria-valuemin="0" aria-valuemax="100" style="height:12px;border-radius:6px;margin:14px 0"><i style="width:0"></i></div><button class="btn sec" data-close>Остановить</button></div>`);
 const b=$('imxBar');job.prog=v=>{const p=Math.round(v*100);if(p!==job.p){job.p=p;b.firstChild.style.width=p+'%';b.setAttribute('aria-valuenow',p)}};sheetOff(()=>{job.stop=true});return job}
async function imxRun(L){const E=L.filter(f=>f.err);if(E.length){toast(pickWhy(E));return}const job=imxBusy('Читаю файл');
 try{await new Promise(r=>setTimeout(r,30));let P=null;for(const f of L){let t;try{t=await imxText(f)}catch(e){toast(pickWhy([Object.assign({name:f.name,err:'read'},f.err?{err:f.err}:{})]));closeSheet();return}if(job.stop)return;const w=imxWhat(t);if(w.err){imxFail(w.err);return}
   if(P&&P.src!==w.src){imxFail('Файлы из разных приложений. Выбери их по очереди');return}const q={src:w.src,rows:0,bad:{},W:[],D:[],unit:'',dunit:'',dec:''};await(w.src==='fat'?imxReadFat:imxReadWo)(t,w,job,q);
   if(!P)P=q;else{/* единицы у каждого файла свои */const own=(x,u,k,i)=>x.W.forEach(W=>W.ex.forEach(e=>e.S.forEach(s=>{if(!s[i])s[i]=x[u]})));if(P.unit!==q.unit||P.dunit!==q.dunit){[P,q].forEach(x=>{own(x,'unit',0,6);own(x,'dunit',0,7)});P.unit=P.dunit=''}P.W=P.W.concat(q.W);P.D=P.D.concat(q.D);P.rows+=q.rows;P.needU=P.needU||q.needU;P.needD=P.needD||q.needD;P.dec=P.dec||q.dec;if(q.bad.row)P.bad.row=(P.bad.row||0)+q.bad.row}}
  const raw=(P.src==='fat'?P.D:P.W).map(x=>x.raw);if(!raw.length){imxFail(P.src==='fat'?'В файле нет дней питания. Выбери другой период и выгрузи ещё раз':'В файле нет тренировок');return}
  P.ord=imxOrd(raw);P.needO=!P.ord&&raw.some(s=>(imxWhen(s)||{}).amb);if(P.src!=='fat')imxNames(P);saveFlush();P.cur=imxLen(forServer());IMX={P,o:{unit:'',dunit:'',ord:'',db:'one',per:-1,food:'skip'},top:0};await imxCalc(job);
 }catch(e){if(e===IMX_STOPPED)return;if(typeof dbgLog==='function')dbgLog('err','Перенос: '+String(e&&e.message||e).slice(0,200));imxFail('Не получилось разобрать файл. Выгрузи его ещё раз и не открывай перед этим в Excel')}}
function imxFail(t){sheet(`<div id="imx"><h2>Файл не подошёл</h2><div class="mut" role="alert">${esc(t)}.</div><button class="btn" id="imxRe" style="margin-top:14px">Назад</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button></div>`,el=>el.querySelector('#imxRe').onclick=imxOpen)}
/* пересчитать, что попадёт в записи, и показать */
async function imxCalc(job){const I=IMX,{P,o}=I,x=$('imx');/* обычно это доли секунды: окно остаётся на месте и лишь бледнеет */if(!job&&x&&$('sheet').classList.contains('on')){job={t:performance.now(),stop:false};x.classList.add('wait');sheetOff(()=>{job.stop=true})}job=job||imxBusy('Считаю');try{I.R=await(P.src==='fat'?imxBuildFat:imxBuildWo)(P,o,job)}catch(e){if(e===IMX_STOPPED)return;throw e}
 const D=I.R.filter(x=>x.d).map(x=>x.d).sort();I.a=D[0]||'';I.b=D[D.length-1]||'';I.pers=IMX_PER.filter(([m])=>!m||I.a<imxFrom(m)&&I.R.some(x=>(x.h||x.L)&&x.d>=imxFrom(m)));
 /* всё не помещается в облако: предлагаем самый длинный период, который помещается */if(o.per<0){o.per=0;if(imxFill(0)>IMX_NEAR){const q=I.pers.find(x=>imxFill(x[0])<=IMX_NEAR);if(q){o.per=q[0];I.cut=1}}}imxView()}
const imxPart=m=>{const f=imxFrom(m);return IMX.R.filter(x=>!f||!x.d||x.d>=f)};
const imxFill=m=>(IMX.P.cur+imxPart(m).reduce((a,x)=>a+(x.b||0),0))/IMX_MAX;
/* свод по выбранному периоду */
function imxSum(){const r={wo:0,sets:0,it:0,dup:0,b:0,a:'',z:'',busy:0,T:{},N:new Set()};imxPart(IMX.o.per).forEach(x=>{if(x.dup)r.dup++;if(x.busy)r.busy++;if(x.h||x.L){r.wo++;r.b+=x.b;if(x.h)x.h.ex.forEach(e=>r.sets+=e.sets.length);else r.it+=x.L.length;if(!r.a||x.d<r.a)r.a=x.d;if(x.d>r.z)r.z=x.d}if(!x.dup)for(const k in x.T)if(k==='names')x.T.names.forEach(n=>r.N.add(n));else r.T[k]=(r.T[k]||0)+x.T[k]});return r}
/* что не перенесено и почему, строками */
function imxWhy(r){const T=r.T,food=IMX.P.src==='fat',L=[],a=(n,t)=>{if(n)L.push(t)},st=n=>n+' '+plur(n,'подход','подхода','подходов'),tr=n=>n+' '+plur(n,'тренировка','тренировки','тренировок'),dn=n=>n+' '+plur(n,'день','дня','дней');
 if(food){a(r.dup,'Уже записаны, не трогаю: '+dn(r.dup));a(T.fk,'Без калорий, пропущено: '+(T.fk||0)+' '+plur(T.fk||0,'запись','записи','записей'));a(T.void,'Пустых дней: '+T.void)}
 else{a(r.dup,'Уже есть в истории, второй раз не добавлю: '+tr(r.dup));a(T.warm,'Разминка, '+st(T.warm||0)+': сохраню отдельно, в рекорды и объём не пойдёт');a(T.wo,'Разминка без рабочих подходов, пропущу '+st(T.wo||0));a(T.ex,'Не выбрано упражнение, '+st(T.ex||0)+': '+[...r.N].slice(0,4).join(', ')+(r.N.size>4?' и ещё '+(r.N.size-4):''));a(T.kind,'Повторы вместо времени или наоборот, пропущу '+st(T.kind||0));a(T.nt,'Кардио без времени, пропущу '+st(T.nt||0));a(T.zero,'Пустых строк без повторов и времени: '+T.zero);a(T.odd,'Невозможные числа, пропущу '+st(T.odd||0));a(T.void,'Пустых тренировок: '+T.void);
  a(T.dur,'Без длительности: '+tr(T.dur||0)+'. Время у них не покажу');a(T.kcal,'Без калорий: '+tr(T.kcal||0)+'. Твой вес в то время неизвестен')}
 a(T.date,'Дата не читается: '+(T.date||0)+' '+(food?plur(T.date||0,'день','дня','дней'):plur(T.date||0,'тренировка','тренировки','тренировок')));a(T.fut,'Дата в будущем: '+T.fut);a(IMX.P.bad.row,'Непонятных строк: '+IMX.P.bad.row);return L}
const imxSeg=(k,cur,L)=>`<div class="seg" role="group">${L.map(([v,n])=>`<button data-imo="${k}:${v}" class="${String(cur)===String(v)?'on':''}" aria-pressed="${String(cur)===String(v)}">${n}</button>`).join('')}</div>`;
const imxAsk=(P,o)=>P.needU&&!o.unit?'Выбери единицы веса':P.needD&&!o.dunit?'Выбери единицы расстояния':P.needO&&!o.ord?'Выбери порядок дат':'';
function imxRow(q){const E=q.id?EX(q.id):null,bad=E&&!imxFit(kindOf(E),q.k),P={ok:['',''],chk:['проверь','var(--warn)'],own:['создам своё','var(--acc)'],no:['не перенесу','var(--bad)']}[bad?'chk':q.st];
 return`<button class="imxr" data-imn="${IMX.P.N.indexOf(q)}"><span class="sp"><span class="mut xs">${esc(q.n)} · ${q.sets} ${plur(q.sets,'подход','подхода','подходов')}</span><b>${esc(q.st==='no'?'Выбери упражнение':E?E.n:q.own.n)}</b>${bad?`<span class="mut xs">${q.k==='reps'?'в файле повторы, а у нас время':'в файле время, а у нас повторы'}</span>`:''}</span>${P[0]?`<span class="pill" style="border:1px solid ${P[1]};color:var(--tx)">${P[0]}</span>`:''}<span class="mut">›</span></button>`}
function imxView(){const I=IMX,{P,o}=I,X=IMX_SRC[P.src],food=P.src==='fat',r=imxSum(),wait=P.needO&&!o.ord,fill=imxFill(o.per),was=P.cur/IMX_MAX,pc=v=>Math.round(v*100)+'%',W=imxWhy(r),need=imxAsk(P,o),raw=(food?P.D:P.W).map(x=>x.raw);let q='';
 /* пока порядок дат не выбран, дни не разложить: показываем, сколько всего в файле */if(wait){r.wo=raw.length;r.sets=P.N?P.N.reduce((a,x)=>a+x.sets,0):0;r.it=P.D.reduce((a,d)=>a+d.M.reduce((b,m)=>b+m.F.length,0),0);W.length=0}
 if(P.needO)q+=`<label class="f">Как в файле записаны даты?</label>${imxSeg('ord',o.ord,[['dmy','день/месяц'],['mdy','месяц/день']])}<div class="mut xs">Например, ${esc(raw.find(s=>(imxWhen(s)||{}).amb)||'')}</div>`;
 if(P.needU)q+=`<label class="f">В чём записан вес?</label>${imxSeg('unit',o.unit,[['kg','килограммы'],['lb','фунты']])}<div class="mut xs">В файле это не указано. Посмотри в настройках ${X.n}.</div>`;
 if(P.needD)q+=`<label class="f">В чём записано расстояние?</label>${imxSeg('dunit',o.dunit,[['km','км'],['mi','мили'],['m','метры']])}`;
 if(P.db)q+=`<label class="f">Вес гантелей в файле</label>${imxSeg('db',o.db,[['one','одной гантели'],['both','двух вместе']])}<div class="mut xs">Strong и Hevy обычно просят вес одной. Здесь тоже пишется вес одной, в объём идут обе.</div>`;
 if(food&&r.busy)q+=`<label class="f">Дни, где еда уже записана (${r.busy})</label>${imxSeg('food',o.food,[['skip','не трогать'],['add','добавить новое']])}<div class="mut xs">${o.food==='add'?'Добавлю только то, чего в этот день нет. Записанное останется.':'В этих днях останется только то, что записано здесь.'}</div>`;
 if(I.pers.length>1)q+=`<label class="f">За какое время</label>${imxSeg('per',o.per,I.pers)}`;
 const A=food?[]:P.N.filter(x=>x.st!=='ok'||x.id&&!imxFit(kindOf(EX(x.id)),x.k)),K=food?[]:P.N.filter(x=>!A.includes(x)),n=r.wo;
 sheet(`<div id="imx"><h2>${X.n}: ${n?'что нашлось':'переносить нечего'}</h2><div class="imxn"><div><b>${n}</b><span class="mut xs">${food?plur(n,'день','дня','дней')+' питания':plur(n,'тренировка','тренировки','тренировок')}</span></div><div><b>${food?r.it:r.sets}</b><span class="mut xs">${food?plur(r.it,'запись','записи','записей'):plur(r.sets,'подход','подхода','подходов')}</span></div></div>
 ${n&&!wait?`<div class="mut sm">${r.a===r.z?imxDay(r.a):imxDay(r.a)+' – '+imxDay(r.z)}</div>`:''}${q}
 ${A.length?`<h3 style="margin-top:18px">Проверь упражнения (${A.length})</h3><div class="mut xs">Нажми на строку, чтобы выбрать другое. Выбор запомню.</div>${A.map(imxRow).join('')}`:''}
 ${K.length?`<details class="imxd" ${I.open?'open':''} id="imxK"><summary><b class="sp">Узнал упражнений: ${K.length}</b><span class="mut ch">›</span></summary>${K.map(imxRow).join('')}</details>`:''}
 ${W.length?`<h3 style="margin-top:18px">Что учесть</h3><ul class="imxw sm">${W.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
 ${fill>IMX_NEAR&&n?`<div class="tip" id="imxBig" role="status" style="margin-top:12px">⚠️ Место в облаке: сейчас занято ${pc(was)}, станет ${pc(fill)}.${fill>1?' Столько в облако не поместится, новые записи останутся только на телефоне.':' Это близко к пределу.'}${I.pers.length>1?' Можно взять записи за меньшее время.':''}</div>`:n&&r.b>1e5?`<div class="mut xs" id="imxSz" style="margin-top:12px">Займёт ${num(Math.max(.01,r.b/1e6).toFixed(2))} МБ, в облаке станет занято ${pc(fill)}.${I.cut&&o.per?' Всё сразу не поместилось бы, поэтому выбрано меньше.':''}</div>`:''}
 <div class="imxb"><button class="btn" id="imxGo" ${n?'':'disabled style="opacity:.5"'}>${n?'Перенести '+n+' '+(food?plur(n,'день','дня','дней'):plur(n,'тренировку','тренировки','тренировок')):'Переносить нечего'}</button>${need&&n?`<div class="mut xs" id="imxNeed" style="text-align:center;margin-top:6px">${need}</div>`:''}</div><button class="btn sec" data-close style="margin-top:10px">Отмена</button></div>`,el=>{
  const d=el.querySelector('#imxK');if(d)d.addEventListener('toggle',()=>{I.open=d.open});el.scrollTop=I.top||0;
  el.addEventListener('click',e=>{const b=e.target.closest('[data-imo]'),x=e.target.closest('[data-imn]');I.top=el.scrollTop;if(b){const i=b.dataset.imo.indexOf(':'),k=b.dataset.imo.slice(0,i),v=b.dataset.imo.slice(i+1);if(k==='per'){o.per=+v;I.cut=0;imxView()}else if(o[k]!==v){o[k]=v;imxCalc()}}else if(x)imxPair(P.N[+x.dataset.imn]);else if(e.target.closest('#imxGo')){if(need){toast(need);el.scrollTop=0;return}imxGo()}})})}
/* выбор пары для одного названия */
function imxSet(q,x){delete q.id;delete q.own;Object.assign(q,x,{user:1});const P=IMX.P;P.db=P.N.some(y=>y.w&&y.id&&imxTwo(EX(y.id)));imxCalc()}
function imxPair(q){const L=imxLike(q.n,q.k);if(q.id&&!L.some(e=>e.id===q.id))L.unshift(EX(q.id));const row=(a,ic,t,s,on)=>`<button class="imxr" ${a}>${ic}<span class="sp"><b>${t}</b>${s?`<span class="mut xs">${s}</span>`:''}</span>${on?'<span class="pill acc">✓ выбрано</span>':''}</button>`;
 sheet(`<div id="imx"><h2 style="overflow-wrap:anywhere">${esc(q.n)}</h2><div class="mut sm">В файле: ${q.sets} ${plur(q.sets,'подход','подхода','подходов')}, ${q.k==='reps'?'повторы'+(q.w?' и вес':''):q.k==='cardio'?'время и расстояние':'время'}. Какое это упражнение здесь?</div>
 ${L.map(e=>row(`data-imp="${esc(e.id)}"`,`<span class="th">${thumb(e)}</span>`,esc(e.n),esc(mnames(e)),q.id===e.id)).join('')}
 <button class="btn sec" id="imxAll" style="margin-top:12px">Найти в списке</button><button class="btn sec" id="imxNew" style="margin-top:10px">${q.own&&q.st==='own'?'✓ Создать своё «'+esc(q.own.n)+'»':'Создать своё упражнение'}</button><button class="btn sec" id="imxNo" style="margin-top:10px">${q.st==='no'&&q.user?'✓ ':''}Не переносить</button><button class="btn" id="imxBack" data-sback style="margin-top:16px">← Назад</button></div>`,el=>{
  el.querySelector('#imxBack').onclick=imxView;el.querySelector('#imxNo').onclick=()=>imxSet(q,{st:'no'});el.querySelector('#imxNew').onclick=()=>imxNew(q);
  el.querySelector('#imxAll').onclick=()=>{closeSheet();/* в прошлом зале могло быть то, чего сейчас в инвентаре нет */const m=PF.mine;PF.mine=false;openPicker(ids=>{PF.mine=m;imxSet(q,{id:ids[0],st:'ok'})},{one:true,title:'Какое это упражнение',ok:'Выбрать',back:()=>{PF.mine=m;imxView()}})};
  el.addEventListener('click',e=>{const b=e.target.closest('[data-imp]');if(b)imxSet(q,{id:b.dataset.imp,st:'ok'})})})}
function imxNew(q){const o=Object.assign({},q.own&&q.st==='own'?q.own:imxOwn(q.n,q.k));let m=o.m[0]||'';
 sheet(`<div id="imx"><h2>Своё упражнение</h2><label class="f" for="imxN">Название</label><input id="imxN" maxlength="60" value="${esc(o.n)}"><label class="f">Основная мышца</label><div class="row wrapf" style="gap:6px" id="imxM">${Object.entries(MUS).map(([a,b])=>`<button class="chip ${m===a?'on':''}" data-v="${a}" aria-pressed="${m===a}">${b.n}</button>`).join('')}</div><div class="mut xs" style="margin-top:8px">Остальное можно дополнить потом в карточке упражнения.</div><button class="btn" id="imxOk" style="margin-top:14px">Готово</button><button class="btn sec" id="imxBack" data-sback style="margin-top:10px">← Назад</button></div>`,el=>{
  el.querySelector('#imxBack').onclick=()=>imxPair(q);el.querySelector('#imxM').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;m=b.dataset.v;el.querySelectorAll('#imxM .chip').forEach(c=>{const on=c.dataset.v===m;c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)})};
  el.querySelector('#imxOk').onclick=()=>{const n=nzName(el.querySelector('#imxN').value).trim();if(!n){toast('Введи название');return}if(!m){toast('Выбери основную мышцу');return}const same=allEx().find(e=>!e.gone&&rvLow(e.n)===rvLow(n));if(same){imxSet(q,{id:same.id,st:'ok'});toast('Такое упражнение уже есть, выбрано оно');return}o.n=n;o.m=[m];imxSet(q,{own:o,st:'own'})}})}

/* ---------- запись и отмена ---------- */
/* достижения считаются по всей истории: полученные вместе с переносом отмечаем молча, поздравлять с ними сегодня не с чем */
function imxGot(){try{const x=Object.assign({bestStreak:streaks().best},totals()),s=achS();return ACH.filter(a=>a.f(s,x)).map(a=>a.id)}catch(e){return[]}}
const imxAch=()=>{S.flags.ach=[...new Set(S.flags.ach.concat(imxGot()))]};
/* копия перед переносом: та же, что перед загрузкой файла, лежит в «Авто-копиях» */
async function imxCopy(){saveFlush();if(await DBS.before(JSON.stringify(S)))return true;return ask('Авто-копия не сохранилась. Продолжить без неё?','Продолжить')}
const imxOrder=()=>S.hist.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)));
async function imxGo(){const I=IMX;/* второе нажатие, пока сохраняется копия */if(!I||I.go)return;I.go=1;try{await imxWrite(I)}finally{I.go=0}}
async function imxWrite(I){const {P,o}=I,X=IMX_SRC[P.src],fill=imxFill(o.per);if(fill>1&&!(await ask('В облако столько не поместится. Записи останутся только на этом телефоне. Перенести?','Перенести','Назад'))){imxView();return}
 /* список упражнений на узком экране ниже кнопки, а добрать пропущенное потом можно только через отмену */{const no=[...imxSum().N].filter(n=>!P.by.get(n).user);if(no.length&&!(await ask('Не выбрано упражнений: '+no.length+'<br><span class="mut sm" style="font-weight:400">'+esc(no.slice(0,4).join(', '))+(no.length>4?' и ещё '+(no.length-4):'')+'. Их подходы не перенесутся.</span>','Перенести без них','Выбрать упражнения'))){imxView();return}}
 const own=P.N?P.N.filter(q=>q.st==='own'):[];if(S.custom.length+own.length>MYX_MAX){toast('Своих упражнений будет больше '+MYX_MAX+'. Выбери пары из списка или не переноси часть');imxView();return}
 if(!(await imxCopy())){imxView();return}const job=imxBusy('Переношу');let R;try{R=await(P.src==='fat'?imxBuildFat:imxBuildWo)(P,o,job);await new Promise(r=>setTimeout(r,20));if(job.stop)throw IMX_STOPPED}catch(e){if(e!==IMX_STOPPED)throw e;toast('Перенос остановлен, ничего не записано');return}
 I.R=R;const r=imxSum(),/* облако могло тем временем принести эти же записи со второго телефона */there=new Set(P.src==='fat'?[]:S.hist.map(h=>h.id)),L=imxPart(o.per).filter(x=>x.L||x.h&&!there.has(x.h.id));if(!L.length){imxView();return}const have=imxBatches().map(b=>b.c);let at=Math.floor(Date.now()/1000);while(have.includes(X.c+at.toString(36)))at++;const code=X.c+at.toString(36),mnt={};
 if(P.src==='fat'){const F=foodState();L.forEach(x=>{const y=F.days[x.d]||(F.days[x.d]={items:[],water:0});x.L.forEach(i=>y.items.push(Object.assign(i,{imp:code})))})}
 else{const used=new Set();L.forEach(x=>x.h.ex.forEach(e=>used.add(e.id)));const ids={};/* id своего упражнения тоже из содержимого: второй телефон создаст такое же, а не ещё одно */own.forEach(q=>{const k='?'+q.n;if(!used.has(k))return;const id='u'+imxHash(rvLow(q.own.n));if(!S.custom.some(e=>e.id===id))S.custom.push(Object.assign({id,custom:true,src:'me',im:code},imxOwnEx(q.own)));ids[k]=q.id=id});
  L.forEach(x=>{x.h.imp=code;x.h.ex.forEach(e=>{if(ids[e.id])e.id=ids[e.id]});mnt[x.d]=1});S.hist=S.hist.concat(L.map(x=>x.h));imxOrder();
  /* запоминаем выбор человека и созданное: в следующем файле эти названия уже узнаются */const M=Object.assign({},S.settings.impMap);P.N.forEach(q=>{if(q.user||q.st==='own'&&q.id)M[imxKey(q.n)]=q.st==='no'?'-':q.id});const K=Object.keys(M).filter(k=>k&&M[k]);if(K.length)S.settings.impMap=Object.fromEntries(K.slice(-300).map(k=>[k,M[k]]));
  /* минуты тренировок в длинной истории «Здоровья» (hcArc сам за старые дни переноса не берётся) */const H=hcState(),a=H.arc=H.arc||{},mn=a.mn=a.mn||{},lo=dAgo(1100),hi=dAgo(14);S.hist.forEach(h=>{if(mnt[h.date]&&h.dur>0&&h.date>=lo&&h.date<hi)mnt[h.date]+=h.dur/60});for(const d in mnt)if(mnt[d]>1)mn[d]=Math.max(mn[d]||0,Math.round(mnt[d]-1))}
 /* тяжёлые шаги врозь: экран успевает ответить между ними */const tick=()=>new Promise(r=>setTimeout(r,16));try{imxAch()}catch(e){}save();await tick();saveFlush();await tick();render();await tick();imxDone(code,r,fill)}
function imxDone(code,r,fill){const food=code[0]==='f',W=imxWhy(r).filter(x=>!/^Разминка/.test(x)),n=r.wo;sheet(`<div id="imx"><h2>Готово</h2><div class="imxn"><div><b>${n}</b><span class="mut xs">${food?plur(n,'день','дня','дней')+' питания':plur(n,'тренировка','тренировки','тренировок')}</span></div><div><b>${food?r.it:r.sets}</b><span class="mut xs">${food?plur(r.it,'запись','записи','записей'):plur(r.sets,'подход','подхода','подходов')}</span></div></div>
 <div class="mut sm">${esc(imxSrc(code).n)}, ${r.a===r.z?imxDay(r.a):imxDay(r.a)+' – '+imxDay(r.z)}.${food?'':' Рекорды и статистика уже считаются вместе с ними.'}</div>${W.length?`<h3 style="margin-top:16px">Не перенесено и почему</h3><ul class="imxw sm">${W.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
 ${fill>IMX_NEAR?`<div class="tip" style="margin-top:12px">⚠️ Место в облаке занято на ${Math.round(fill*100)}%. <button class="lnk" id="imxFillB">Что занимает место</button></div>`:''}
 <button class="btn" id="imxSee" style="margin-top:16px">${food?'Открыть дневник':'Открыть историю'}</button><button class="btn sec" id="imxUn" style="margin-top:10px">Отменить перенос</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button><div class="mut xs" style="margin-top:8px">Отменить можно и потом: «Аккаунт», «Данные». Прежние данные лежат в авто-копии.</div></div>`,el=>{
  el.querySelector('#imxSee').onclick=()=>{closeSheet();if($('onb').classList.contains('on'))onbEnd();if(food){/* раздел скрыт в «Разделах»: дневник попросили открыть */if(!sectOn('eat'))sectSet('eat',true);openFood(r.z)}else tipGo('me:hist')};el.querySelector('#imxUn').onclick=()=>imxUndo(code);const b=el.querySelector('#imxFillB');if(b)b.onclick=()=>syncBigSheet(true)})}
/* отмена целиком: уходят записи с этой меткой и созданные при переносе упражнения, которыми больше никто не пользуется */
async function imxUndo(code){const b=imxBatches().find(x=>x.c===code);if(!b){toast('Этот перенос уже отменён');return}
 if(!(await ask('Отменить перенос из '+esc(imxSrc(code).n)+'?<br><span class="mut sm" style="font-weight:400">Уйдёт '+imxCnt(b)+' вместе с твоими правками в них. Записанное в NookFit не изменится.</span>','Отменить перенос','Назад')))return;
 if(!(await imxCopy()))return;const {mn,kc}=(S.health||{}).arc||{},A0=imxGot(),fresh=ds(new Date(b.at-15*864e5)),X=window.ARC_X=window.ARC_X||[],off=new Set();S.hist=S.hist.filter(h=>{if(h.imp!==code)return true;off.add(h.date);return false});
 /* длинная история «Здоровья»: минуты без отменённого; расход пересчитываем только там, где перенос мог на него повлиять, в свежих тогда днях */off.forEach(d=>{if(mn)delete mn[d];if(kc&&kc[d]!=null&&d>=fresh)X.push(d)});if(mn)S.hist.forEach(h=>{if(h.imp&&off.has(h.date)&&!mn[h.date]){const m=woMinDay(h.date);if(m)mn[h.date]=m}});
 const F=(S.food&&S.food.days)||{},gone=[];for(const d in F){const y=F[d];if(!(y.items||[]).some(i=>i.imp===code))continue;y.items=y.items.filter(i=>i.imp!==code);if(!y.items.length&&!(y.water>0)&&Object.keys(y).every(k=>k==='items'||k==='water'))delete F[d]}
 const J=JSON.stringify([S.hist.map(h=>(h.ex||[]).map(e=>e.id)),S.cx,S.dated,S.settings.plans,S.active]);S.custom=S.custom.filter(e=>e.im!==code||J.includes('"'+e.id+'"')||(gone.push(e.id),false));if(gone.length&&S.settings.impMap){const M=Object.assign({},S.settings.impMap);for(const k in M)if(gone.includes(M[k]))delete M[k];S.settings.impMap=M}
 if(gone.length){S.recent=(S.recent||[]).filter(id=>!gone.includes(id));S.fav=(S.fav||[]).filter(id=>!gone.includes(id))}if(S.active)woFix(S.active);const tr=(S.trash||[]).slice();/* достижения, которые держались только на перенесённом */{const A1=imxGot();S.flags.ach=S.flags.ach.filter(x=>!A0.includes(x)||A1.includes(x))}save();saveFlush();
 /* сотни отменённых записей вытеснили бы из корзины то, что человек удалил сам: они есть в авто-копии. Без аккаунта не нужны и отметки удаления */S.trash=tr;if(!syncOn()&&!S.sync.base)for(const k in S.tomb)if(/^h:im|^f:i[0-9a-z]{8,}$/.test(k))delete S.tomb[k];save();saveFlush();render();toast('Перенос отменён');if($('v-me')&&view==='me')imxOpen()}

/* ---------- где это видно ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>#imx .imxr{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 0;text-align:left;color:inherit;font:inherit;background:none;border:0;border-top:1px solid var(--line);cursor:pointer}#imx .imxr .sp{min-width:0;overflow-wrap:anywhere}#imx .imxr b,#imx .imxr .xs{display:block}#imx .imxr .th{flex:none}
#imx .imxd{border-top:1px solid var(--line);margin-top:4px}#imx .imxd>summary{display:flex;align-items:center;gap:10px;min-height:52px;cursor:pointer;list-style:none}#imx .imxd>summary::-webkit-details-marker{display:none}#imx .imxd[open]>summary .ch{transform:rotate(90deg)}#imx ol,#imx ul{margin:0 0 10px;padding-left:20px}#imx li{margin:4px 0;overflow-wrap:anywhere}
#imx .imxn{display:flex;gap:10px;margin:10px 0 6px}#imx .imxn>div{flex:1;background:var(--card2);border-radius:14px;padding:10px 12px;min-width:0}#imx .imxn b{display:block;font-size:24px}#imx .seg button,#imx .chip,#imx button.pill{min-height:44px}#imx.wait{opacity:.55;pointer-events:none}#imx .imxb{position:sticky;bottom:calc(-18px - var(--sab));background:var(--card);padding:12px 0 calc(14px + var(--sab));margin-top:6px}</style>`);
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-imx]'))imxOpen()});
/* в правке перенесённой тренировки: откуда она и какой была разминка */
{const f=window.editHist;window.editHist=function(){const r=f.apply(this,arguments);try{const d=arguments[2]?arguments[2].d:S.hist[arguments[0]],n=$('heN');if(d&&d.imp&&n){const w=(d.ex||[]).filter(e=>Array.isArray(e.wu)&&e.wu.length);n.insertAdjacentHTML('afterend',`<div class="mut xs" id="heImp" style="margin-top:6px">Перенесено из ${esc(imxSrc(d.imp).n)}.${w.length?' Разминка: '+w.map(e=>esc(EX(e.id).n)+' '+e.wu.map(x=>(+x[0]?wn(+x[0])+'×':'')+(+x[1]||0)+(e.kind==='time'?' с':'')).join(', ')).join('; ')+'.':''}</div>`);/* калорий нет не потому, что их так вписали */const k=$('heKc');if(k&&d.kcalMan&&!d.kcal&&k.nextElementSibling)k.nextElementSibling.textContent='нет: вес в то время неизвестен'}}catch(e){}return r}}
/* последний шаг мастера: вес и цель уже известны, самое время добавить прошлое */
{const f=window.onbDraw;window.onbDraw=function(){const r=f.apply(this,arguments);if(ONB_STEPS[OB.i]==='done'){const u=$('onb').querySelector('.card ul');if(u&&!$('onb').querySelector('[data-imx]'))u.insertAdjacentHTML('afterend','<button class="lnk" data-imx style="text-align:left;margin-top:14px">Есть записи в Strong, Hevy или FatSecret? Перенести ›</button>')}return r}}
