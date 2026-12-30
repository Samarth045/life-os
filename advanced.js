import {dayKey,shiftDay,monthKey,num,sum,weekDates,windowEntries,moneySummary,summary,scheduledRoutines,mins,rupees,fmtDay,parseQuick,askLocal,validDate} from './core.js?v=17.3';

export function monthShift(month,offset){const d=new Date(month+'-01T12:00:00');d.setMonth(d.getMonth()+offset);return monthKey(dayKey(d))}
export function rangeAnalytics(s,end=dayKey(),days=30){
  days=[7,30,90].includes(Number(days))?Number(days):30;
  const dates=weekDates(end,days),prev=weekDates(shiftDay(dates[0],-1),days);
  const period=ds=>{
    const study=windowEntries(s.study,ds),workouts=windowEntries(s.workouts,ds),care=windowEntries(s.care,ds),well=windowEntries(s.wellbeing||[],ds),tasks=windowEntries(s.tasks||[],ds);
    let scheduled=0,completed=0;
    for(const date of ds){const routines=scheduledRoutines(s,date);scheduled+=routines.length;completed+=routines.filter(r=>s.checkins[date]?.[r.id]).length}
    const sleep=well.filter(x=>x.sleepHours!==null&&x.sleepHours!==''&&Number.isFinite(Number(x.sleepHours))&&Number(x.sleepHours)>=0&&Number(x.sleepHours)<=24);
    const energy=well.filter(x=>num(x.energy)>=1&&num(x.energy)<=5);
    return {studyMinutes:sum(study,x=>x.minutes),studySessions:study.length,studyDays:new Set(study.map(x=>x.date)).size,
      workoutMinutes:sum(workouts,x=>x.minutes),workouts:workouts.length,careDays:new Set(care.map(x=>x.date)).size,
      scheduled,completed,wellbeingDays:new Set(well.map(x=>x.date)).size,avgSleep:sleep.length?sum(sleep,x=>x.sleepHours)/sleep.length:null,sleepSamples:sleep.length,
      avgEnergy:energy.length?sum(energy,x=>x.energy)/energy.length:null,energySamples:energy.length,doneTasks:tasks.filter(x=>x.status==='done').length,tasks:tasks.length};
  };
  const current=period(dates),previous=period(prev);
  const activity=dates.map(date=>{const scheduled=scheduledRoutines(s,date);return {date,study:sum(s.study.filter(x=>x.date===date),x=>x.minutes),workout:sum(s.workouts.filter(x=>x.date===date),x=>x.minutes),care:s.care.filter(x=>x.date===date).length,done:scheduled.filter(r=>s.checkins[date]?.[r.id]).length,total:scheduled.length,well:(s.wellbeing||[]).some(x=>x.date===date),tasks:(s.tasks||[]).filter(x=>x.date===date&&x.status==='done').length}});
  return {days,from:dates[0],to:end,current,previous,activity};
}
export function dayTasks(s,date=dayKey()){
 return (s.tasks||[]).filter(x=>x.date===date).sort((a,b)=>(a.status==='done')-(b.status==='done')||String(a.time||'99:99').localeCompare(String(b.time||'99:99'))||['High','Medium','Low'].indexOf(a.priority)-['High','Medium','Low'].indexOf(b.priority));
}
export function planSummary(s,date=dayKey()){
 const tasks=dayTasks(s,date),pending=tasks.filter(x=>x.status!=='done'),overdue=(s.tasks||[]).filter(x=>validDate(x.date)&&x.date<date&&x.status!=='done');
 return {tasks,pending,overdue,totalMinutes:sum(tasks,x=>x.minutes),done:tasks.length-pending.length};
}
export function financeTrends(s,end=dayKey(),count=6){
 const month=monthKey(end);const months=Array.from({length:count},(_,i)=>monthShift(month,i-count+1)).map(m=>({month:m,...moneySummary(s,m)}));
 const recent=months.at(-1),previous=months.at(-2),budget=(s.budgets||[]).filter(x=>x.month===month).map(b=>{
  const actual=sum(s.transactions.filter(t=>String(t.date).startsWith(month)&&String(t.type)===String(b.kind||'expense')&&String(t.category).toLowerCase()===String(b.name).toLowerCase()),t=>t.amount);
  return {...b,actual,remaining:num(b.amount)-actual};
 });
 const older=months.slice(0,-1).filter(x=>x.count>0);
 const categorized=new Map();
 for(const m of older)for(const [k,v] of m.byCategory)categorized.set(k,(categorized.get(k)||0)+v);
 const categoryChanges=recent.byCategory.map(([name,amount])=>({name,amount,previousAverage:older.length?(categorized.get(name)||0)/older.length:null})).filter(x=>x.previousAverage!==null&&x.previousAverage>0).map(x=>({...x,delta:x.amount-x.previousAverage})).sort((a,b)=>b.delta-a.delta);
 return {months,recent,previous,budget,categoryChanges,observedMonths:older.length};
}
export function elapsedFocus(f,now=Date.now()){
 if(!f)return 0;
 return Math.max(0,num(f.elapsedMs)+(f.running&&num(f.startedAt)>0?Math.max(0,now-num(f.startedAt)):0));
}
export function focusClock(f,now=Date.now()){
 const elapsed=elapsedFocus(f,now),target=Math.max(1,num(f?.minutes)||25)*60000;
 return {elapsed,remaining:Math.max(0,target-elapsed),complete:elapsed>=target,percent:Math.min(100,elapsed/target*100)};
}
export function goalTimeline(s,date=dayKey()){
 return (s.goals||[]).map(g=>{
  const due=validDate(g.targetDate)?Math.round((new Date(g.targetDate+'T12:00')-new Date(date+'T12:00'))/86400000):null;
  const target=num(g.target),saved=num(g.saved);return {id:g.id,name:g.name,category:g.category,due,date:g.targetDate,status:g.status,target,saved,gap:target>0?Math.max(0,target-saved):null};
 }).sort((a,b)=>(a.due??99999)-(b.due??99999));
}
export function signals(s,date=dayKey()){
 const a=summary(s,date),p=planSummary(s,date),r=rangeAnalytics(s,date,7),f=financeTrends(s,date),out=[];
 const push=(domain,title,detail,action,arg,level='info')=>out.push({domain,title,detail,action,arg,level});
 if(p.overdue.length)push('Plan',p.overdue.length+' unfinished past task'+(p.overdue.length===1?'':'s'),'Review, reschedule or close them – no need to compress everything into today.','nav','plan','attention');
 if(p.pending.length)push('Plan','Next task: '+p.pending[0].title,(p.pending[0].time?p.pending[0].time+' · ':'')+(p.pending[0].minutes?mins(p.pending[0].minutes):'No time estimate'),'nav','plan');
 const next=s.milestones.find(x=>x.status!=='complete');if(!r.current.studySessions)push('Learning','No study sessions recorded in the last 7 days',next?'Next milestone: '+next.title:'Import or add a learning milestone.','nav','learn');
 else if(next)push('Learning',mins(r.current.studyMinutes)+' studied this week','Next incomplete milestone: '+next.title,'nav','learn');
 if(!r.current.workouts)push('Fitness','No workout records in the last 7 days','Log your first session when you are ready.','nav','health');
 if(!(s.wellbeing||[]).some(x=>x.date===date))push('Wellbeing','Daily check-in not logged','Record sleep, energy or mood if you want to track patterns.','checkin','');
 if(!a.money.count)push('Money','No ledger records this month','Import your Money Control export or add a transaction.','nav','money');
 else {const over=f.budget.filter(x=>x.remaining<0);if(over.length)push('Money',over.length+' allocation'+(over.length===1?'':'s')+' exceeded','Review budget records and actual outflows.','nav','money','attention');if(f.recent.net<0)push('Money','Recorded outflows exceed income',rupees(-f.recent.net)+' difference for this month; verify ledger completeness.','nav','money','attention')}
 const expiring=s.products.filter(x=>validDate(x.expiry)&&x.expiry>=date&&x.expiry<=shiftDay(date,30)),expired=s.products.filter(x=>validDate(x.expiry)&&x.expiry<date);
 if(expired.length||expiring.length)push('Care',expired.length+' expired · '+expiring.length+' expiring within 30 days','Check item labels before using.','nav','care','attention');
 return out;
}
const stop=new Set('a an the my to of what how should can i is are in on for me about explain tell find please learn learning study handbook roadmap chapter'.split(' '));
export function retrieveHandbook(s,question,limit=3){
 const tokens=[...new Set(String(question).toLowerCase().match(/[a-z0-9][a-z0-9.+#-]{1,}/g)||[])].filter(x=>!stop.has(x));
 if(!tokens.length)return [];
 const hits=[];
 for(const c of s.chapters||[]){
  const title=String(c.title||''),text=String(c.text||'');const blocks=text.split(/\n+/).map(x=>x.trim()).filter(x=>x.length>20);
  for(let i=0;i<blocks.length;i++){const b=blocks[i],low=b.toLowerCase(),matched=tokens.filter(t=>low.includes(t)),titleHits=tokens.filter(t=>title.toLowerCase().includes(t)).length,score=matched.length*3+titleHits;if(!matched.length)continue;
   hits.push({id:c.id,title,text:b.slice(0,450),score,block:i});}
 }
 const sorted=hits.sort((a,b)=>b.score-a.score||a.block-b.block);const unique=[];
 for(const h of sorted){if(!unique.some(x=>x.id===h.id&&x.text===h.text))unique.push(h);if(unique.length>=limit)break}return unique;
}
export function advancedAsk(s,question,date=dayKey()){
 const q=String(question).toLowerCase().trim(),draft=parseQuick(question,date);if(draft)return askLocal(s,question,date);
 if(/(?:add|schedule|plan) (?:a )?task\b/.test(q)){const m=String(question).match(/(?:add|schedule|plan) (?:a )?task\s*:?[ ]*(.+)/i);if(m?.[1])return {title:'Create a task',text:'Review this proposed task before saving.',source:'Local intent parser',draft:{kind:'tasks',record:{date,title:m[1].trim(),minutes:25,priority:'Medium',status:'todo',category:'Personal'}}}}
 if(/\b(sleep|energy|mood|wellbeing|check.in)\b/.test(q)){const r=rangeAnalytics(s,date,30).current;return {title:'Wellbeing log',text:r.wellbeingDays?'In the last 30 days, '+r.wellbeingDays+' days have check-ins. '+(r.avgSleep===null?'No sleep duration recorded.':'Mean self-reported sleep: '+r.avgSleep.toFixed(1)+' hours ('+r.sleepSamples+' records).')+' '+(r.avgEnergy===null?'No energy ratings recorded.':'Mean self-rated energy: '+r.avgEnergy.toFixed(1)+'/5 ('+r.energySamples+' records).')+' These are your self-reported observations, not a diagnosis.':'No wellbeing check-ins recorded in the last 30 days. Start with a daily check-in if useful.',source:'Daily check-ins · last 30 days'}}
 if(/\b(plan|schedule|priorit|tasks|today)\b/.test(q)&&!/money|finance|skin|diet/.test(q)){const p=planSummary(s,date),a=summary(s,date);return {title:'Your plan',text:'Today: '+p.done+'/'+p.tasks.length+' tasks completed; '+a.done+'/'+a.routineTotal+' routine items checked off. '+(p.pending.length?'Pending: '+p.pending.slice(0,5).map(t=>t.title+(t.time?' at '+t.time:'')).join('; ')+'.':'No pending tasks scheduled.')+(p.overdue.length?' '+p.overdue.length+' past tasks remain open.':'')+' Proposed actions are not recorded automatically.',source:'Planner · routine check-ins'}}
 if(/\b(review|summary|compare|trend|progress)\b/.test(q)&&/week|month|everything|life|habit/.test(q)&&!/money|expense|spend|skin|weight/.test(q)){
  const days=/month/.test(q)?30:7,r=rangeAnalytics(s,date,days),a=r.current,b=r.previous;
  return {title:'Activity review',text:'Last '+days+' days: '+mins(a.studyMinutes)+' of study ('+a.studySessions+' sessions), '+a.workouts+' workouts, '+a.completed+'/'+a.scheduled+' routine items checked off and '+a.doneTasks+' completed tasks. Previous '+days+' days: '+mins(b.studyMinutes)+' study and '+b.workouts+' workouts. '+a.wellbeingDays+' wellbeing check-in days. Missing records do not prove inactivity.',source:'Local logs · adjacent '+days+'-day windows'};}
 if(/\b(financ|cash|money|spend|expense|budget|outflow)/.test(q)&&/trend|compare|budget|month|summary/.test(q)){
  const f=financeTrends(s,date),m=f.recent;return {title:'Money analytics',text:m.count?'Current month: '+rupees(m.income)+' recorded income, '+rupees(m.out)+' outflows, '+rupees(m.net)+' net cash flow. '+(f.previous.count?'Previous month (full recorded month): '+rupees(f.previous.net)+' net cash flow. ':'No previous-month records. ')+f.budget.filter(x=>x.remaining<0).length+' recorded allocations exceeded. Verify that the ledger is complete.':'No transactions recorded this month. Import records to analyze them.',source:'Ledger · calendar months and category allocations'};}
 if(/handbook|chapter|roadmap|explain|how to|what is|find in/i.test(q)){
  const hits=retrieveHandbook(s,question);if(hits.length)return {title:'From your learning handbook',text:'Matching excerpts from your imported roadmap:\n\n'+hits.map(h=>h.title+'\n'+h.text).join('\n\n'),source:'Local keyword retrieval · handbook excerpts',refs:hits.map(({id,title})=>({id,title})).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i)};
 }
 return askLocal(s,question,date);
}

// RFC 4180 CSV with spreadsheet-formula escaping for untrusted text.
export function csvExport(items,columns){const cell=x=>{let v=String(x??'');if(typeof x==='string'&&/^[\s]*[=+@-]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'};return [columns.map(c=>cell(c[0])).join(','),...items.map(x=>columns.map(c=>cell(typeof c[1]==='function'?c[1](x):x[c[1]])).join(','))].join('\r\n')}
