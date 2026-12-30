// Deterministic local planning. Inputs are records, never model-generated instructions.
import {dayKey,validDate,scheduledRoutines} from './core.js?v=12.0';
import {dueItems} from './life-intelligence.js?v=12.0';
import {captureDraft,dailyAgenda} from './experience.js?v=12.0';
const str=x=>String(x??'').trim();
const pri=x=>({High:0,Medium:1,Low:2}[x]??1);
export const timeMinute=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(str(s))?Number(s.slice(0,2))*60+Number(s.slice(3)):null;
export const timeLabel=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const duration=(x,otherwise)=>Number.isFinite(x)&&Number.isInteger(x)&&x>=1&&x<=1440?x:otherwise;
export function priorityRadar(s,date=dayKey()){
 const a=dailyAgenda(s,date),due=dueItems(s,date,7),rows=[];
 const add=(kind,title,detail,score,action,arg)=>rows.push({kind,title,detail,score,action,arg});
 const urgent=due.filter(x=>x.date<=date);
 if(urgent.length)add('Deadline',urgent.length===1?urgent[0].title:urgent.length+' deadlines to review',urgent.some(x=>x.overdue)?'Includes overdue records':'Due today',100,'deadline-open',urgent[0].kind+'|'+urgent[0].id);
 if(a.overdue.length)add('Plan',a.overdue.length+' unfinished past '+(a.overdue.length===1?'task':'tasks'),'Reschedule only what still matters',92,'autoplan','');
 const tasks=a.items.filter(x=>x.kind==='tasks'&&!x.done).sort((x,y)=>pri(x.priority)-pri(y.priority)||(x.time||'99:99').localeCompare(y.time||'99:99'));
 if(tasks.length){const t=tasks[0];add('Task',t.title,(t.priority||'Medium')+' priority · '+(t.time||'Flexible time'),t.priority==='High'?96:78,'edit','tasks|'+t.id)}
 const future=due.filter(x=>x.date>date);
 if(future.length)add('Upcoming',future[0].title,'Due '+future[0].date,68,'deadline-open',future[0].kind+'|'+future[0].id);
 const dueCards=(s.flashcards||[]).filter(x=>!validDate(x.nextReview)||x.nextReview<=date).length;
 if(dueCards)add('Learning',dueCards+' '+(dueCards===1?'flashcard':'flashcards')+' due','Review what you have already learned',75,'module-open','study');
 const inbox=(s.inbox||[]).filter(x=>str(x.status).toLowerCase()!=='done');
 if(inbox.length)add('Inbox',inbox.length+' unsorted '+(inbox.length===1?'capture':'captures'),'Turn notes into a next action',54,'nav','life');
 const routines=a.items.filter(x=>x.kind==='routines'&&!x.done);
 if(routines.length)add('Routine',routines.length+' planned '+(routines.length===1?'routine':'routines')+' remaining','Open your daily agenda',50,'nav','today');
 return rows.sort((a,b)=>b.score-a.score).slice(0,5);
}
export function makeSchedule(s,{date=dayKey(),start='09:00',end='18:00',buffer=10,includeOverdue=false}={}){
 const lo=timeMinute(start),hi=timeMinute(end);if(!validDate(date)||lo===null||hi===null||hi<=lo||!Number.isInteger(buffer)||buffer<0||buffer>60)throw Error('Choose a valid date, time window and 0–60 minute buffer.');
 const occupied=[],unknown=[],proposals=[],deferred=[];
 const reserve=(x,kind,mins,estimated)=>{const at=timeMinute(x.time);if(at===null){unknown.push({kind,title:str(x.title),id:x.id});return}const stop=Math.min(1440,at+mins);if(at<hi&&stop>lo)occupied.push({start:at,end:stop,title:str(x.title),kind,estimated})};
 const dated=(s.tasks||[]).filter(x=>x.date===date);
 for(const t of dated.filter(x=>timeMinute(x.time)!==null&&x.status!=='done'))reserve(t,'Task',duration(t.minutes,25),duration(t.minutes,null)===null);
 for(const t of (s.appointments||[]).filter(x=>x.date===date&&x.status!=='Cancelled'&&x.status!=='Complete'))reserve(t,'Appointment',60,true);
 for(const r of scheduledRoutines(s,date).filter(x=>!s.checkins[date]?.[x.id]))reserve(r,'Routine',15,true);
 const candidates=(s.tasks||[]).filter(x=>x.status!=='done'&&validDate(x.date)&&((x.date===date&&timeMinute(x.time)===null)||(includeOverdue&&x.date<date))).sort((a,b)=>pri(a.priority)-pri(b.priority)||a.date.localeCompare(b.date)||str(a.title).localeCompare(str(b.title)));
 // Reserve buffers around fixed events and between proposals. Never reuse booked minutes.
 let slots=[];let cursor=lo;
 for(const r of [...occupied].sort((a,b)=>a.start-b.start)){const a=Math.max(lo,r.start-buffer),b=Math.min(hi,r.end+buffer);if(a>cursor)slots.push({start:cursor,end:a});cursor=Math.max(cursor,b)}
 if(cursor<hi)slots.push({start:cursor,end:hi});
 const freeMinutes=slots.reduce((n,x)=>n+x.end-x.start,0);
 for(const t of candidates){const mins=duration(t.minutes,25),slot=slots.find(x=>x.end-x.start>=mins);if(!slot){deferred.push({id:t.id,title:str(t.title),minutes:mins});continue}const at=slot.start;slot.start=Math.min(slot.end,at+mins+buffer);proposals.push({id:t.id,title:str(t.title),previousDate:t.date,previousTime:t.time||'',date,time:timeLabel(at),minutes:mins,estimated:duration(t.minutes,null)===null,priority:t.priority||'Medium'})}
 return {date,start,end,buffer,includeOverdue,occupied,unknown,proposals:proposals.sort((a,b)=>a.time.localeCompare(b.time)),deferred,freeMinutes,plannedMinutes:proposals.reduce((n,x)=>n+x.minutes,0)};
}
export function verifySchedule(s,plan,ids){
 const fresh=makeSchedule(s,plan),selected=new Set(ids),old=plan.proposals.filter(x=>selected.has(x.id)),now=fresh.proposals.filter(x=>selected.has(x.id));
 if(!old.length||old.length!==selected.size||JSON.stringify(old)!==JSON.stringify(now)||JSON.stringify(plan.occupied)!==JSON.stringify(fresh.occupied)||JSON.stringify(plan.unknown)!==JSON.stringify(fresh.unknown))throw Error('Your plan changed. Generate a fresh proposal before applying it.');
 return old;
}
const signature=(kind,x)=>JSON.stringify([kind,x.date,...({hydration:[x.ml,x.notes],transactions:[x.type,x.amount,x.description,x.category,x.account],study:[x.minutes,x.topic],workouts:[x.minutes,x.name],meals:[x.name,x.meal],memory:[x.title,x.notes],tasks:[x.title],appointments:[x.title],decisions:[x.title],inbox:[x.title]}[kind]||[])].map(v=>typeof v==='string'?v.trim().toLowerCase():v??''));
export function batchDrafts(s,text,date=dayKey()){
 const lines=str(text).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!lines.length||lines.length>20)throw Error('Enter 1–20 records, one on each line.');
 const seen=new Map();for(const k of ['hydration','transactions','study','workouts','meals','memory','tasks','appointments','decisions','inbox'])seen.set(k,new Set((s[k]||[]).filter(x=>x.date===date).map(x=>signature(k,x))));
 return lines.map((line,i)=>{try{
 if(line.length>1200)throw Error('This line exceeds 1200 characters.');
 const d=captureDraft(line,date);if(!d)throw Error('Empty record.');
 if(d.kind==='inbox'&&/^(?:water|hydration|drank|expense|spent|paid|study|studied|learned|workout|gym|trained)\s+[-+₹\d]/i.test(line))throw Error('Check the amount, unit or duration.');
 // Unknown input is explicitly reviewable as an inbox note, never guessed as an expense.
 const x=d.record;
 if(d.kind==='transactions'){x.account=s.accounts?.[0]?.id||'';x.to='';x.notes=''}
 if(d.kind==='tasks')x.time='';
 if(d.kind==='appointments')x.time='';
 const key=signature(d.kind,x),duplicate=seen.get(d.kind)?.has(key)||false;seen.get(d.kind)?.add(key);
 return {line,index:i,...d,duplicate}
 }catch(e){return {line,index:i,error:e.message}}});
}
export function batchLabel(d,s){if(d.error)return d.error;const x=d.record,a=s.accounts?.find(a=>a.id===x.account);switch(d.kind){case'hydration':return x.ml+' ml water';case'transactions':return '₹'+(x.amount/100).toFixed(2)+' · '+x.description+' · '+(a?a.name:'No account')+' · '+x.category;case'study':return x.minutes+' min study · '+x.topic;case'workouts':return x.minutes+' min workout · '+x.name;case'meals':return 'Meal · '+x.name;case'inbox':return 'Inbox note · '+x.title;default:return d.kind+' · '+x.title}}
export function chooseBatch(drafts,indices){const wanted=new Set(indices),selected=drafts.filter(x=>wanted.has(x.index));if(!selected.length||selected.length!==wanted.size||selected.some(x=>x.error||!x.record))throw Error('Select at least one valid record.');return selected}
