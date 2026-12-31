// Reviewable local setup, evidence search and daily coverage. No device/cloud APIs.
import {dayKey,shiftDay,validDate,uid,scheduledRoutines,rupees,mins} from './core.js?v=20.0';
import {searchIndex} from './experience.js?v=20.0';
const text=x=>String(x??'').trim();
const lower=x=>text(x).toLowerCase();
const nonnegative=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const positive=x=>nonnegative(x)&&x>0;
export const STARTER_ROUTINES=[
 {key:'plan',title:'Review today’s plan',category:'Personal',days:'daily',note:'Choose one realistic next action.'},
 {key:'learn',title:'Study or hands-on practice',category:'Learning',days:'weekday',note:'A flexible weekday study reminder; log actual minutes separately.'},
 {key:'fitness',title:'Plan movement or training',category:'Fitness',days:'daily',note:'A reminder to choose appropriate activity or rest; not a prescribed workout.'},
 {key:'care',title:'Review personal care routine',category:'Care',days:'daily',note:'Use only products you have chosen and tolerate.'},
 {key:'money',title:'Review spending records',category:'Personal',days:'weekend',note:'Review entries and correct missing records.'},
 {key:'work',title:'Review work priorities',category:'Office',days:'weekday',note:'Plan work tasks without storing employer-confidential material.'},
 {key:'reflection',title:'Evening reflection',category:'Personal',days:'daily',note:'Capture a short note or prepare tomorrow.'},
 {key:'recovery',title:'Review rest and energy',category:'Recovery',days:'daily',note:'A check-in reminder, not a health score.'}
];
export function setupStatus(s,verifiedBackup=false){
 const steps=[
 {key:'profile',title:'Personal profile',complete:!!text(s.profile?.name),description:'Your name and optional preferences.'},
 {key:'plan',title:'Daily planning',complete:!!((s.routines||[]).length||(s.tasks||[]).length),description:'Tasks or recurring routines.'},
 {key:'records',title:'First life record',complete:['study','workouts','hydration','transactions','wellbeing','meals','care','journal','bikeLogs'].some(k=>s[k]?.length),description:'Log actual activity, not sample data.'},
 {key:'backup',title:'Verified recovery copy',complete:!!verifiedBackup,description:'Independent encrypted backup.'}
 ];return {steps,complete:steps.filter(x=>x.complete).length,total:steps.length};
}
export function setupDraft(s,{name,role,city,diet,weeklyStudyHours,keys=[]},date=dayKey()){
 const profile={...s.profile};
 for(const [k,v,max] of [['name',name,120],['role',role,200],['city',city,160],['diet',diet,120]])if(v!==undefined){const x=text(v);if(x.length>max)throw Error(k+' is too long.');profile[k]=x;}
 if(!text(profile.name))throw Error('Enter your name.');
 if(weeklyStudyHours!==undefined&&text(weeklyStudyHours)!==''){const x=Number(weeklyStudyHours);if(!nonnegative(x)||x>80||x*2!==Math.round(x*2))throw Error('Enter weekly study hours from 0 to 80, in half-hour increments.');profile.weeklyStudyHours=x;}
 const wanted=new Set(keys);if([...wanted].some(k=>!STARTER_ROUTINES.some(x=>x.key===k)))throw Error('Unknown routine selection.');
 const existing=new Set((s.routines||[]).map(r=>lower(r.title)));
 const routines=STARTER_ROUTINES.filter(x=>wanted.has(x.key)&&!existing.has(lower(x.title))).map(x=>({id:uid(),title:x.title,category:x.category,days:x.days,time:'',startDate:date}));
 return {profile,routines,skipped:wanted.size-routines.length};
}
// Groups apply to both direct record search and daily journal. No inference about missing data.
export const RECORD_GROUPS=[
 ['all','All records',null],['plan','Plan & commitments',['tasks','routines','appointments','inbox']],['learning','Learning & career',['study','milestones','skills','career','flashcards','certifications','chapters','reviewLogs']],['fitness','Fitness',['workouts','weights','exercises']],['wellbeing','Wellbeing',['wellbeing','deviceLogs']],['nutrition','Food & water',['hydration','meals','recipes','pantry']],['care','Personal care',['care','products','photos']],['finance','Money',['transactions','accounts','budgets','obligations']],['life','Personal life',['journal','memory','goals','decisions','bikeLogs']]
];
const groups=new Map(RECORD_GROUPS.map(([id,label,kinds])=>[id,{label,kinds}]));
export function evidenceSearch(index,q,{group='all',period='all',date=dayKey(),limit=35,scopeFinance=true,scopeWellbeing=true}={}){
 const g=groups.get(group)||groups.get('all'),lowerDate=period==='7'?shiftDay(date,-6):period==='30'?shiftDay(date,-29):period==='today'?date:null;
 const sensitive=new Set(['wellbeing','deviceLogs','weights','workouts','hydration','meals','recipes','pantry','photos','care','products','exercises']);
 const money=new Set(['transactions','accounts','budgets','obligations','goals','bikeLogs']);
 const allowed=index.filter(x=>(!g.kinds||g.kinds.includes(x.kind))&&(scopeFinance||!money.has(x.kind))&&(scopeWellbeing||!sensitive.has(x.kind))&&(!lowerDate||(validDate(x.date)&&x.date>=lowerDate&&x.date<=date)));
 const query=text(q),words=[...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[])];
 if(query&&!words.length)return {hits:[],count:0,filtered:allowed.length};
 if(!query){const sorted=allowed.filter(x=>!(x.kind==='recipes'&&(/^(?:original-|collection-)/.test(x.id)))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));return {hits:sorted.slice(0,limit).map(({corpus,titleText,...x})=>x),count:sorted.length,filtered:allowed.length}}
 // Exact all-term matches, ranked by existing title/corpus scoring. Count accurate before slicing.
 const matching=allowed.filter(x=>words.every(w=>x.titleText.includes(w)||x.corpus.includes(w)||String(x.date).includes(w)||x.label.toLowerCase().includes(w)));
 return {hits:searchIndex(matching,query,limit),count:matching.length,filtered:allowed.length};
}
export const PULSE_GROUPS=[
 ['plan','Plan','calendar'],['learning','Study','learn'],['fitness','Fitness','dumbbell'],['wellbeing','Wellbeing','health'],['nutrition','Food / water','care'],['care','Care','care'],['finance','Money','money'],['life','Personal','book']
];
const dayCollections={learning:['study','reviewLogs'],fitness:['workouts','weights'],wellbeing:['wellbeing','deviceLogs'],nutrition:['hydration','meals'],care:['care','photos'],finance:['transactions'],life:['journal','decisions','bikeLogs']};
const actual=(key,x)=>key!=='meals'||x.status==='Logged';
export function pulseWeek(s,end=dayKey(),days=7){
 if(!validDate(end)||![7,14,30].includes(days))throw Error('Choose a supported date range.');
 const dates=Array.from({length:days},(_,i)=>shiftDay(end,i-days+1));
 const byDate=new Map(dates.map(d=>[d,Object.create(null)]));
 // Scan each recorded collection once regardless of date range.
 for(const [group,keys] of Object.entries(dayCollections))for(const key of keys)for(const rec of s[key]||[]){const cell=byDate.get(rec.date);if(cell&&actual(key,rec))cell[group]=(cell[group]||0)+1}
 const taskCounts=new Map(),appointmentCounts=new Map();
 for(const t of s.tasks||[])if(byDate.has(t.date)){const x=taskCounts.get(t.date)||{count:0,done:0};x.count++;if(t.status==='done')x.done++;taskCounts.set(t.date,x)}
 for(const a of s.appointments||[])if(byDate.has(a.date)&&a.status!=='Cancelled'){const x=appointmentCounts.get(a.date)||{count:0,done:0};x.count++;if(a.status==='Complete')x.done++;appointmentCounts.set(a.date,x)}
 const columns=dates.map(date=>{const t=taskCounts.get(date)||{count:0,done:0},a=appointmentCounts.get(date)||{count:0,done:0},r=scheduledRoutines(s,date);const plan={count:t.count+a.count+r.length,done:t.done+a.done+r.filter(x=>s.checkins[date]?.[x.id]).length};return {date,plan,counts:{...byDate.get(date)}}});
 return {dates,columns,rows:PULSE_GROUPS.map(([key,label,icon])=>({key,label,icon,days:columns.filter(c=>key==='plan'?c.plan.count>0:(c.counts[key]||0)>0).length}))};
}
const descriptor=(key,r)=>{
 const title=text(r.title||r.name||r.topic||r.product||r.description||r.label||r.question||r.category||r.type||r.source||({hydration:'Water',weights:'Weight',wellbeing:'Check-in',deviceLogs:'Device activity',reviewLogs:'Flashcard review'}[key]||key));
 let detail='';
 if(key==='hydration')detail=nonnegative(r.ml)?r.ml+' ml':'Amount not recorded';
 else if(key==='study'||key==='workouts')detail=positive(r.minutes)?mins(r.minutes):'Duration not recorded';
 else if(key==='transactions')detail=(r.type||'Entry')+' · '+(Number.isSafeInteger(r.amount)?rupees(r.amount):'Amount not recorded');
 else if(key==='weights')detail=positive(r.kg)?r.kg+' kg':'Measurement not recorded';
 else if(key==='wellbeing')detail=[nonnegative(r.sleepHours)?r.sleepHours+'h sleep':'',r.mood,r.energy?'Energy '+r.energy+'/5':''].filter(Boolean).join(' · ')||'Check-in recorded';
 else if(key==='deviceLogs')detail=[nonnegative(r.steps)?r.steps+' steps':'',nonnegative(r.activeMinutes)?r.activeMinutes+' active min':''].filter(Boolean).join(' · ');
 else if(key==='meals')detail=r.meal||'Meal logged';
 else if(key==='tasks'||key==='appointments')detail=[r.time||'Flexible time',r.status==='done'||r.status==='Complete'?'Complete':'Open'].join(' · ');
 else if(key==='reviewLogs')detail=r.rating||'Reviewed';
 else detail=text(r.status||r.type||'Recorded');
 return {kind:key,id:r.id,title,detail};
};
export function dayStory(s,date=dayKey(),group='all'){
 if(!validDate(date))throw Error('Invalid date.');
 const rows=[];
 if(group==='all'||group==='plan'){
  for(const t of s.tasks||[])if(t.date===date)rows.push({...descriptor('tasks',t),group:'plan'});
  for(const a of s.appointments||[])if(a.date===date&&a.status!=='Cancelled')rows.push({...descriptor('appointments',a),group:'plan'});
  for(const r of scheduledRoutines(s,date))rows.push({kind:'routines',id:r.id,title:text(r.title),detail:(r.time||'Flexible time')+' · '+(s.checkins[date]?.[r.id]?'Complete':'Open'),group:'plan'});
 }
 for(const [g,keys] of Object.entries(dayCollections))if(group==='all'||group===g)for(const k of keys)for(const r of s[k]||[])if(r.date===date&&actual(k,r))rows.push({...descriptor(k,r),group:g});
 return rows;
}
export function assistantEvidence(s,index,q){
 const m=text(q).match(/^(?:search|find records about|ask my life|find in my records)\s*:\s*(.+)$/is);if(!m)return null;
 const r=evidenceSearch(index,m[1],{limit:10,scopeFinance:s.settings?.scopeFinance!==false,scopeWellbeing:s.settings?.scopeWellbeing!==false});
 return {title:'Record evidence',text:r.count?r.count+' matching local '+(r.count===1?'record':'records')+'. Showing '+r.hits.length+'; open a record to verify its details.': 'No matching records in the enabled scope. Try a shorter search or use Find anything.',source:'Verified local records',recordRefs:r.hits.map(x=>({kind:x.kind,id:x.id,title:x.title,label:x.label,date:x.date}))};
}
