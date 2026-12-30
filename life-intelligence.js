import {dayKey,shiftDay,monthKey,validDate,uid,rupees,mins,arrays,normalize,summary,scheduledRoutines} from './core.js?v=11.0';
import {lifeSnapshot} from './assistant.js?v=11.0';
const n=x=>typeof x==='number'&&Number.isFinite(x);
const text=x=>String(x??'');
const clean=x=>text(x).trim();
const recorded=(items,a,b)=> (items||[]).filter(x=>validDate(x.date)&&x.date>=a&&x.date<=b);
const tally=(xs,k)=>xs.filter(x=>n(x[k])).reduce((a,x)=>a+x[k],0);
export const MODULES=[
 ['health','health','Wellness','Sleep, activity, hydration and check-ins'],
 ['gym','dumbbell','Training','Exercise library, workout history and personal records'],
 ['nutrition','care','Nutrition','Vegetarian meals and meal plans'],
 ['career','learn','Career','Work planning, FinOps skills and milestones'],
 ['study','learn','Study Lab','Flashcards, quizzes and readiness'],
 ['finance','money','Money Lab','Bills, forecasts and what-if scenarios'],
 ['bike','car','Bike','Fuel efficiency, service and insurance'],
 ['personal','calendar','Personal life','Appointments, decisions and important dates'],
 ['timeline','clock','Life timeline','Search and connect recorded events']
];
const collectionLabels={tasks:'Task',routines:'Habit',study:'Study',workouts:'Workout',weights:'Weight',care:'Care',journal:'Journal',milestones:'Milestone',goals:'Goal',transactions:'Money',products:'Product',wellbeing:'Check-in',deviceLogs:'Activity',bikeLogs:'Bike',inbox:'Inbox',memory:'Memory',hydration:'Hydration',meals:'Meal',exercises:'Exercise',career:'Career',flashcards:'Flashcard',reviewLogs:'Review',obligations:'Bill / EMI',appointments:'Appointment',decisions:'Decision',certifications:'Certificate',chapters:'Handbook'};
const fields={tasks:['title','notes'],routines:['title','category'],study:['topic','evidence'],workouts:['name','exercise','notes'],weights:['kg'],care:['product','reaction'],journal:['title','notes'],milestones:['title','focus','evidence'],goals:['name','notes'],transactions:['description','category'],products:['name','category'],wellbeing:['mood','notes'],deviceLogs:['source'],bikeLogs:['type','notes'],inbox:['title','notes'],memory:['title','notes'],hydration:['ml','notes'],meals:['name','meal','notes'],exercises:['name','group','notes'],career:['title','area','status','notes'],flashcards:['question','answer','topic'],reviewLogs:['topic','rating'],obligations:['name','type','notes'],appointments:['title','notes'],decisions:['title','notes'],certifications:['name','status'],chapters:['title','text']};
const titleFor=(x,k)=>clean(x.title||x.name||x.topic||x.product||x.description||x.category||x.type||x.question||x.mood|| (k==='hydration'?x.ml+' ml':k==='weights'?x.kg+' kg':k==='deviceLogs'?'Device activity':collectionLabels[k]));
const words=q=>clean(q).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[];
export function timeline(s,{query='',kind='',limit=60}={}){
 const tokens=[...new Set(words(query))],out=[];
 for(const [k,label] of Object.entries(collectionLabels)){if(kind&&k!==kind)continue;
   for(const x of s[k]||[]){const date=x.date||x.targetDate||x.dueDate||x.startDate||x.expiry||'';if(!validDate(date)&&!tokens.length)continue;
    const title=titleFor(x,k),hay=fields[k].map(f=>text(x[f]).slice(0,1200)).join(' ').toLowerCase(),score=tokens.filter(t=>hay.includes(t)||label.toLowerCase().includes(t)).length;if(tokens.length&&!score)continue;
    out.push({kind:k,label,id:x.id,date:validDate(date)?date:null,title,score,detail:fields[k].slice(1).map(f=>clean(x[f]).slice(0,100)).filter(Boolean).join(' · ').slice(0,160)})
   }
 }
 return out.sort((a,b)=>b.score-a.score||text(b.date).localeCompare(text(a.date))).slice(0,limit)
}
export function dueItems(s,d=dayKey(),days=7){
 const end=shiftDay(d,days),arr=[];
 for(const [k,dateKey,nameKey] of [['obligations','dueDate','name'],['appointments','date','title'],['career','targetDate','title'],['certifications','expiry','name'],['goals','targetDate','name'],['milestones','targetDate','title']]){
   for(const x of s[k]||[]){const date=x[dateKey];if(!validDate(date)||date>end||/^(done|paid|complete|completed|cancelled|expired)$/i.test(text(x.status)))continue;if(k==='appointments'&&date<d)continue;
    arr.push({kind:k,id:x.id,title:clean(x[nameKey]),date,overdue:date<d,amount:k==='obligations'&&n(x.amount)?x.amount:null})
   }
 }return arr.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,30)
}
export function wellness(s,d=dayKey()){
 const h=recorded(s.hydration,shiftDay(d,-6),d),today=h.filter(x=>x.date===d&&n(x.ml)),meals=recorded(s.meals,shiftDay(d,-6),d),w=recorded(s.wellbeing,shiftDay(d,-6),d).filter(x=>n(x.sleepHours));
 const asleep=w.length?tally(w,'sleepHours')/w.length:null;
 return {hydration:today.length?tally(today,'ml'):null,hydrationDays:new Set(h.filter(x=>n(x.ml)).map(x=>x.date)).size,mealsToday:meals.filter(x=>x.date===d&&x.status!=='Planned').length,plannedMeals:meals.filter(x=>x.date===d&&x.status==='Planned').length,mealsWeek:meals.filter(x=>x.status!=='Planned').length,sleepMean:asleep,sleepDays:w.length}
}
export function personalRecords(s){
 const m=new Map();for(const x of s.workouts||[]){const key=clean(x.exercise||x.name).toLowerCase();if(!key||!n(x.loadKg)||!n(x.reps)||!n(x.sets)||x.loadKg<0||x.reps<1||x.sets<1)continue;const old=m.get(key);if(!old||x.loadKg>old.loadKg||x.loadKg===old.loadKg&&x.reps>old.reps)m.set(key,x)}return [...m.values()].sort((a,b)=>b.loadKg-a.loadKg)
}
export function bikeEconomy(s){const f=(s.bikeLogs||[]).filter(x=>x.type==='Fuel'&&x.fullTank=== 'Yes'&&n(x.odometer)&&n(x.fuelLiters)&&x.fuelLiters>0&&validDate(x.date)).sort((a,b)=>a.date.localeCompare(b.date)||a.odometer-b.odometer);
 // Include all partial fills between full tanks, but never assume an absent reading means zero.
 if(f.length<2)return null;const a=f.at(-2),b=f.at(-1);if(b.odometer<=a.odometer)return null;
 const mid=(s.bikeLogs||[]).filter(x=>x.type==='Fuel'&&x.id!==a.id&&x.id!==b.id&&validDate(x.date)&&x.date>=a.date&&x.date<=b.date);
 if(mid.some(x=>!n(x.odometer)||!n(x.fuelLiters)||x.fuelLiters<=0||x.date===a.date&&x.odometer===a.odometer||x.date===b.date&&x.odometer===b.odometer))return null;
 const fills=mid.filter(x=>x.odometer>a.odometer&&x.odometer<b.odometer);const liters=b.fuelLiters+tally(fills,'fuelLiters');return liters>0?{km:b.odometer-a.odometer,liters,kmPerL:(b.odometer-a.odometer)/liters,from:a.date,to:b.date}:null
}
export function periodTrend(s,d=dayKey()){
 const prevEnd=shiftDay(d,-7),prevStart=shiftDay(d,-13),start=shiftDay(d,-6),mk=(items,k)=>{const a=recorded(items,start,d).filter(x=>n(x[k])),b=recorded(items,prevStart,prevEnd).filter(x=>n(x[k]));return {days:new Set(a.map(x=>x.date)).size,current:a.length?tally(a,k):null,prior:b.length?tally(b,k):null,delta:a.length&&b.length?tally(a,k)-tally(b,k):null}};
 const money=recorded((s.transactions||[]).filter(t=>t.type==='expense'&&n(t.amount)),d.slice(0,7)+'-01',d),days=Number(d.slice(-2)),end=new Date(Number(d.slice(0,4)),Number(d.slice(5,7)),0).getDate(),spent=tally(money,'amount'),coverage=new Set(money.map(x=>x.date)).size;
 const forecast=days>=7&&coverage>=3?Math.round(spent/days*end):null;
 return {study:mk(s.study,'minutes'),activity:mk(s.deviceLogs,'steps'),workout:mk(s.workouts,'minutes'),expense:{spent:money.length?spent:null,forecast,days,coverage,end},due:dueItems(s,d)}
}
export function correlations(s,d=dayKey()){
 const pairs=[];for(let i=29;i>=0;i--){const date=shiftDay(d,-i),log=(s.wellbeing||[]).find(x=>x.date===date&&n(x.sleepHours));if(!log)continue;
 const study=(s.study||[]).filter(x=>x.date===date&&n(x.minutes));if(study.length)pairs.push([log.sleepHours,tally(study,'minutes')])}
 if(pairs.length<7)return {n:pairs.length,r:null};
 const mean=i=>pairs.reduce((a,p)=>a+p[i],0)/pairs.length,x=mean(0),y=mean(1),sx=pairs.reduce((a,p)=>a+(p[0]-x)**2,0),sy=pairs.reduce((a,p)=>a+(p[1]-y)**2,0);
 return {n:pairs.length,r:sx&&sy?pairs.reduce((a,p)=>a+(p[0]-x)*(p[1]-y),0)/Math.sqrt(sx*sy):null};
}
export function reviewReport(s,d=dayKey(),night=false){
 const v=lifeSnapshot(s,d),a=summary(s,d),w=wellness(s,d),p=periodTrend(s,d),due=p.due;
 const next=(s.tasks||[]).filter(t=>t.date===shiftDay(d,1)&&t.status!=='done');
 return [night?'Evening review':'Daily briefing',v.done+' of '+v.tasks+' tasks and '+a.done+' of '+a.routineTotal+' routines completed.',v.next?'Next open task: '+v.next.title+(v.next.time?' at '+v.next.time:'')+'.':'No open scheduled tasks today.',a.studyCount?'Study this week: '+mins(a.studyMinutes)+'.':'No study sessions recorded this week.',a.workouts?'Workouts this week: '+a.workouts+'.':'No workouts recorded this week.',w.hydration===null?'Hydration not logged today.':'Logged hydration today: '+w.hydration+' ml.',due.length?'Coming due: '+due.slice(0,4).map(x=>x.title+' ('+x.date+')').join('; ')+'.':'No deadlines recorded for the next 7 days.',v.inbox.length+' open inbox items.',night?(next.length?'Tomorrow: '+next.length+' planned tasks.':'Tomorrow has no tasks; review the planner.'):'Choose one doable next action from your existing plan.'].join('\n')
}
export function weeklyReport(s,d=dayKey()){
 const p=periodTrend(s,d),w=wellness(s,d),c=correlations(s,d);
 return ['Weekly intelligence report ('+shiftDay(d,-6)+' to '+d+')', 'Study: '+(p.study.current===null?'No logs':mins(p.study.current))+(p.study.delta!==null?' · change vs prior week '+p.study.delta+' min':' · prior comparison unavailable'), 'Workout: '+(p.workout.current===null?'No logs':mins(p.workout.current)), 'Steps: '+(p.activity.current===null?'No logs':p.activity.current.toLocaleString('en-IN')), 'Meal entries: '+w.mealsWeek+' recorded.', 'Monthly recorded expenses: '+(p.expense.spent===null?'Not recorded':rupees(p.expense.spent)), 'Current-pace expense scenario: '+(p.expense.forecast===null?'Insufficient observations':rupees(p.expense.forecast))+' (not a prediction or complete ledger).', 'Sleep-study association: '+(c.r===null?'Insufficient paired observations ('+c.n+')':('r = '+c.r.toFixed(2)+' from '+c.n+' paired days; not evidence of causation.') ),'Upcoming dates: '+p.due.length+'.'].join('\n')
}
export function scenario({current=0,monthly=0,months=12,studyHours=0,studyWeeks=12}){for(const v of [current,monthly,months,studyHours,studyWeeks])if(!n(v)||v<0)throw Error('Use non-negative numeric values.');if(months>60||studyWeeks>104||studyHours>168||current>1e12||monthly>1e12)throw Error('Scenario outside supported range.');return {cash:Math.round(current+monthly*months),hours:studyHours*studyWeeks}}
export function reviewCard(card,rating,d=dayKey()){const intervals=[1,3,7,14,30,60],i=Math.min(intervals.length-1,Math.max(0,Number(card.stage)||0)),stage=rating==='Again'?0:Math.min(intervals.length-1,i+1);return {...card,stage,nextReview:shiftDay(d,intervals[stage]),lastReview:d}}
export function quizFromHandbook(chapter){const raw=clean(chapter?.text);if(!raw)return [];const lines=raw.split(/\n+/).map(x=>x.trim()).filter(x=>x.length>=35&&x.length<=500&&!/^#/.test(x)).slice(0,5);return lines.map((answer,i)=>({id:uid(),date:dayKey(),topic:chapter.title,question:'Explain point '+(i+1)+' from '+chapter.title+': '+answer.split(/\s+/).slice(0,9).join(' ')+'…',answer,stage:0,nextReview:dayKey(),sourceId:chapter.id}))}
// Small locally trained multinomial naive Bayes routing model (synthetic examples only).
const ROUTING_EXAMPLES={daily:['morning briefing','what should do today','daily recap today','my day agenda','today priorities','today briefing'],night:['evening review','night review','wrap up today','review my day tonight','tomorrow preparation'],weekly:['weekly report','weekly intelligence','review this week','seven day summary','my weekly progress'],history:['search history','find previous record','look up my past','search my records','ask my life','find my notes'],forecast:['expense forecast','monthly spending projection','forecast expenses','estimate month spending','study activity trends']};
function train(examples){const vocab=new Set(),models={};for(const [c,docs] of Object.entries(examples)){const counts={},total=docs.flatMap(words);for(const w of total){vocab.add(w);counts[w]=(counts[w]||0)+1}models[c]={counts,total:total.length}}return {models,vocab}}
const trained=train(ROUTING_EXAMPLES);
export function intentClassify(q){const ws=words(q).filter(x=>trained.vocab.has(x)),rank=Object.entries(trained.models).map(([intent,m])=>({intent,score:ws.reduce((acc,w)=>acc+Math.log(((m.counts[w]||0)+1)/(m.total+trained.vocab.size)),0)})).sort((a,b)=>b.score-a.score);return {intent:ws.length>=2&&rank[0].score-rank[1].score>=1.1?rank[0].intent:null,matched:ws.length,margin:rank[0].score-rank[1].score}}
const response=(title,text,extra={})=>({title,text,source:'Local record intelligence · reviewable facts',...extra});
export function enhancedAnswer(s,q,d=dayKey()){
 const t=clean(q),low=t.toLowerCase();let m;
 if((m=t.match(/^(?:log (?:water |hydration )?|drank |water |hydration )\s*(\d+(?:\.\d+)?)\s*(ml|l|litres?|liters?)\b/i))){const ml=Math.round(Number(m[1])*(m[2].toLowerCase()==='ml'?1:1000));if(ml>0&&ml<=5000)return response('Review hydration','Confirm the recorded amount before saving.',{draft:{kind:'hydration',record:{id:uid(),date:d,ml,notes:''}}})}
 if((m=t.match(/^(?:meal|food|ate)\s*:\s*(.+)/i)))return response('Review meal entry','Save only if correct.',{draft:{kind:'meals',record:{id:uid(),date:d,name:m[1].slice(0,200),meal:'Other',status:'Logged',notes:''}}});
 if((m=t.match(/^decision\s*:\s*(.+)/i)))return response('Review decision','Save this decision in your timeline?',{draft:{kind:'decisions',record:{id:uid(),date:d,title:m[1].slice(0,200),notes:''}}});
 if((m=t.match(/^(?:search|find records about|ask my life)\s*:\s*(.+)/i))){const hits=timeline(s,{query:m[1],limit:8});return response('Personal knowledge search',hits.length?hits.map(x=>x.label+': '+x.title+(x.date?' · '+x.date:'')).join('\n'):'No matching records.')}
 const c=intentClassify(t).intent;
 if(/^(morning briefing|today briefing|daily briefing)$/i.test(t)||c==='daily')return response('Morning briefing',reviewReport(s,d));
 if(/^(night review|evening review)$/i.test(t)||c==='night')return response('Evening review',reviewReport(s,d,true));
 if(/^(weekly report|weekly intelligence report)$/i.test(t)||c==='weekly')return response('Weekly intelligence report',weeklyReport(s,d));
 if(/^expense forecast$/i.test(t)||c==='forecast'){const f=periodTrend(s,d).expense;return response('Expense pace scenario',f.forecast===null?'Insufficient recorded expenses to estimate a monthly pace.':rupees(f.spent)+' recorded across '+f.coverage+' dates; a constant daily pace would imply '+rupees(f.forecast)+' for the month. Missing entries and future changes can change this estimate.')}
 if(/^(what do you remember|my memories)$/i.test(t))return null;
 return null;
}
const canon=x=>Array.isArray(x)?'['+x.map(canon).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':JSON.stringify(x);
export function previewMerge(local,incoming){
 const next=normalize(structuredClone(local)),source=normalize(incoming),added=[],conflicts=[];let same=0;
 const collisionAccounts=new Set(next.accounts.filter(a=>source.accounts.some(b=>a.id===b.id&&canon(a)!==canon(b))).map(a=>a.id)); 
 for(const k of arrays){if(k==='chatHistory')continue;const ids=new Map(next[k].map(x=>[x.id,x]));
  for(const x of source[k]){const old=ids.get(x.id),dayCollision=['deviceLogs','wellbeing'].includes(k)&&next[k].find(y=>y.date===x.date),accountCollision=k==='transactions'&&[x.account,x.to].some(i=>collisionAccounts.has(i));
   if(old||dayCollision||accountCollision){if(old&&canon(old)===canon(x)){same++;continue}conflicts.push({kind:k,id:x.id,title:titleFor(x,k)||k,reason:accountCollision?'Linked account differs':dayCollision&&!old?'Date already exists':'Same ID, different record'});continue}
   const copy=structuredClone(x);next[k].push(copy);ids.set(copy.id,copy);added.push({kind:k,id:x.id});
  }
 }
 for(const [date,obj] of Object.entries(source.checkins||{})){if(!validDate(date)||!obj||typeof obj!=='object')continue;next.checkins[date]??={};for(const [id,value] of Object.entries(obj)){if(typeof value!=='boolean'||!next.routines.some(r=>r.id===id))continue;if(Object.hasOwn(next.checkins[date],id)){if(next.checkins[date][id]!==value)conflicts.push({kind:'checkins',id,title:date,reason:'Routine check differs'});continue}next.checkins[date][id]=value;added.push({kind:'checkins',id})}}
 return {state:next,added,conflicts,same};
}
