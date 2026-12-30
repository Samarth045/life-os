// Auditable local analytics. No inference, external calls, medical advice or invented records.
import {dayKey,shiftDay,validDate,rupees,mins,fmtDay} from './core.js?v=13.0';
const n=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const countDays=rows=>new Set(rows.map(r=>r.date)).size;
const dayCount=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)+1;
const monthStart=d=>d.slice(0,7)+'-01';
const weekStart=d=>shiftDay(d,-((new Date(d+'T12:00:00').getDay()+6)%7));
const label=x=>String(x??'').trim().slice(0,160);
const specs=[
 ['study','Study time','learn','study','minutes','minutes','sum',/\b(study|studied|learning|revision)\b/i],
 ['training','Workout sessions','dumbbell','workouts',null,'sessions','count',/\b(workouts?|gym|training sessions?)\b/i],
 ['money','Recorded expenses','money','transactions','amount','money','sum',/\b(spend|spent|spending|expenses?|expenditure)\b/i],
 ['water','Water intake','health','hydration','ml','ml','sum',/\b(water|hydration|drank|drink)\b/i],
 ['sleep','Average recorded sleep','moon','wellbeing','sleepHours','hours','mean',/\b(sleep|slept)\b/i],
 ['steps','Recorded steps','health','deviceLogs','steps','steps','sum',/\b(steps|step count)\b/i],
 ['meals','Logged meals','care','meals',null,'meals','count',/\b(meals?|food entries)\b/i],
 ['tasks','Completed tasks','calendar','tasks',null,'tasks','count',/\b(tasks?|to.dos?)\b/i]
];
export const METRICS=specs.map(([key,title,icon,kind,field,unit,op,match])=>({key,title,icon,kind,field,unit,op,match}));
export const PERIODS=[['7','7 days'],['30','30 days'],['90','90 days'],['month','This month'],['last-month','Last month']];
export function periodRange(period='7',today=dayKey()){
 if(!validDate(today))throw Error('Invalid reference date.');
 let start,end=today,description;
 if(['7','30','90','1'].includes(period)){start=shiftDay(today,1-Number(period));description=period==='1'?'Today':'Last '+period+' days'}
 else if(period==='yesterday'){start=end=shiftDay(today,-1);description='Yesterday'}
 else if(period==='week'){start=weekStart(today);description='This week (Monday to today)'}
 else if(period==='last-week'){end=shiftDay(weekStart(today),-1);start=shiftDay(end,-6);description='Last week (Monday to Sunday)'}
 else if(period==='month'){start=monthStart(today);description='This month to date'}
 else if(period==='last-month'){end=shiftDay(monthStart(today),-1);start=monthStart(end);description='Last calendar month'}
 else throw Error('Unsupported period.');
 const days=dayCount(start,end),previousEnd=shiftDay(start,-1),previousStart=shiftDay(start,-days);
 return {start,end,days,description,previousStart,previousEnd};
}
export function customRange(start,end,today=dayKey()){
 if(!validDate(start)||!validDate(end)||!validDate(today)||start>end||end>today||dayCount(start,end)>366)throw Error('Choose a valid past or current date range of up to 366 days.');
 const days=dayCount(start,end);return {start,end,days,description:'Selected dates',previousStart:shiftDay(start,-days),previousEnd:shiftDay(start,-1)};
}
function inRange(rows,start,end){return (rows||[]).filter(r=>validDate(r.date)&&r.date>=start&&r.date<=end)}
function title(m,r){return label(r.topic||r.name||r.title||r.description||r.source||({water:'Water entry',sleep:'Wellbeing check-in',steps:'Activity summary',meals:'Meal entry',money:'Expense',tasks:'Task',training:'Workout',study:'Study session'}[m.key]))}
export function formatMetric(m,x){if(x===null)return 'Not logged';if(m.unit==='money')return rupees(x);if(m.unit==='minutes')return mins(Math.round(x*100)/100);if(m.unit==='hours')return x.toFixed(1)+' h';if(m.unit==='ml')return x.toLocaleString('en-IN',{maximumFractionDigits:1})+' ml';return x.toLocaleString('en-IN',{maximumFractionDigits:1})+' '+m.unit}
function ref(m,r){const value=m.field?r[m.field]:1;return {kind:m.kind,id:String(r.id),title:title(m,r),label:m.field?formatMetric(m,value):m.key==='tasks'?'Completed task':m.title,date:r.date,value}}
function sample(s,m,start,end,{withRefs=true,filter=''}={}){
 let rows=inRange(s[m.kind],start,end);
 if(m.key==='money')rows=rows.filter(r=>r.type==='expense');
 if(filter){const words=filter.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];rows=rows.filter(r=>{const hay=(m.key==='money'?String(r.category||'')+' '+String(r.description||''):String(r.topic||'')).toLowerCase();return words.every(w=>hay.includes(w))})}
 if(m.key==='meals')rows=rows.filter(r=>r.status!=='Planned');
 if(m.key==='tasks')rows=rows.filter(r=>r.status==='done');
 const invalid=m.field?rows.filter(r=>!n(r[m.field])||(m.key==='money'&&!Number.isSafeInteger(r.amount))||(m.key==='sleep'&&r.sleepHours>24)||(m.key==='steps'&&!Number.isSafeInteger(r.steps))):[];
 const bad=new Set(invalid);rows=rows.filter(r=>!bad.has(r));
 // Sleep and steps are daily summaries, not additive events. Exclude conflicting or duplicate days; never silently double count.
 let duplicateDays=0;
 if(['sleep','steps'].includes(m.key)){const counts=new Map();for(const r of rows)counts.set(r.date,(counts.get(r.date)||0)+1);duplicateDays=[...counts.values()].filter(x=>x>1).length;rows=rows.filter(r=>counts.get(r.date)===1)}
 const total=m.op==='count'?rows.length:rows.reduce((a,r)=>a+r[m.field],0),value=rows.length?(m.op==='mean'?total/rows.length:total):null;
 const daily=new Map();for(const r of rows)daily.set(r.date,(daily.get(r.date)||0)+(m.field?r[m.field]:1));
 const refs=withRefs?rows.map(r=>ref(m,r)).sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title)):[];
 const categories=new Map();if(['study','money','training'].includes(m.key))for(const r of rows){const name=label(m.key==='money'?r.category||'Uncategorized':m.key==='study'?r.topic||'Unspecified topic':r.name||r.exercise||'Workout');categories.set(name,(categories.get(name)||0)+(m.field?r[m.field]:1))}
 return {value,entryCount:rows.length,days:countDays(rows),invalid:invalid.length,duplicateDays,refs,daily:[...daily].sort((a,b)=>a[0].localeCompare(b[0])),categories:[...categories].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name))};
}
export function measure(s,key,r,{withRefs=true,filter=''}={}){
 const m=METRICS.find(x=>x.key===key);if(!m)throw Error('Unknown metric.');
 if(!validDate(r.start)||!validDate(r.end)||r.start>r.end||!validDate(r.previousStart)||!validDate(r.previousEnd)||r.previousStart>r.previousEnd||dayCount(r.start,r.end)>366||dayCount(r.start,r.end)!==dayCount(r.previousStart,r.previousEnd))throw Error('Invalid comparison range.');
 const current=sample(s,m,r.start,r.end,{withRefs,filter}),previous=sample(s,m,r.previousStart,r.previousEnd,{withRefs,filter});
 let delta=current.value!==null&&previous.value!==null?current.value-previous.value:null;
 // Sparse logging may differ between periods; never use percentage change from missing or zero baselines.
 const percent=delta!==null&&previous.value>0?delta/previous.value*100:null;
 return {metric:m,range:r,current,previous,delta,percent};
}
export function metricReport(s,range){return METRICS.map(m=>measure(s,m.key,range,{withRefs:false}))}
const inquiry=/^(?:how (?:much|many|long)|what (?:was|is|were|are)|show (?:me )?(?:my |the )?|compare |total |average |summari[sz]e |analyse |analyze |report |my )/i;
export function parsePeriod(q,d){
 if(/\b(?:vs\.?|versus|against)\b/i.test(q)&&/\b(?:today|yesterday|month|week|days?|\d{4}-\d{2}-\d{2})\b/i.test(q))throw Error('Choose one date range. The comparison uses the equally long preceding period.');
 const dates=q.match(/\b\d{4}-\d{2}-\d{2}\b/g);
 if(dates?.length===2)return customRange(dates[0],dates[1],d);
 if(dates?.length===1)return customRange(dates[0],dates[0],d);
 if(dates?.length>2)throw Error('Use one date or a start and end date.');
 if(/\b(?:last|past|previous)\s+(?:7|30|90)\s+days?\b/i.test(q))return periodRange(q.match(/\b(?:last|past|previous)\s+(7|30|90)\s+days?/i)[1],d);
 const trailing=q.match(/\b(?:last|past|previous)\s+(\d{1,3})\s+days?\b/i);
 if(trailing){const days=Number(trailing[1]);if(days<1||days>366)throw Error('Choose 1–366 days.');return customRange(shiftDay(d,1-days),d,d)}
 for(const [re,p] of [[/\blast month\b|\bprevious month\b/i,'last-month'],[/\bthis month\b|\bmonth to date\b/i,'month'],[/\blast week\b|\bprevious week\b/i,'last-week'],[/\bthis week\b/i,'week'],[/\byesterday\b/i,'yesterday'],[/\btoday\b/i,'1']])if(re.test(q))return periodRange(p,d);
 return null;
}
function comparisonLine(result){const {metric:m,delta,percent,previous,range:r}=result;if(delta===null)return 'Previous '+r.days+' days: '+formatMetric(m,previous.value)+' · comparable change unavailable.';return 'Previous '+r.days+' days: '+formatMetric(m,previous.value)+' ('+previous.days+'/'+r.days+' logged days). Recorded change: '+(delta>0?'+':delta<0?'−':'')+formatMetric(m,Math.abs(delta))+(percent===null?'':' ('+(percent>0?'+':'')+percent.toFixed(1)+'%)')+'.'}
export function metricAnswer(s,question,d=dayKey()){
 const q=String(question||'').trim();
 if(!inquiry.test(q)||/\b(?:forecast|predict|recommend|should|target|goal|plan|diagnos|calori|lose weight|invest|log|record an?|add|save|delete)\b/i.test(q))return null;
 const matches=METRICS.filter(m=>m.match.test(q));
 if(!matches.length)return null;
 let r;try{r=parsePeriod(q,d)}catch(err){return {title:'Check your date range',source:'Verified local records',text:err.message}}
 if(!r)return null; // Preserve existing general assistant workflows.
 if(matches.length>1)return {title:'Choose one measure',source:'Verified local records',text:'Ask about one measure at a time: '+matches.map(m=>m.title).join(', ')+'. Use Insights to review all eight together.'};
 const m=matches[0];
 if(m.key==='tasks'&&!/\b(?:completed?|done|finished)\b/i.test(q))return null;
 const unsupported=(m.op!=='mean'&&/\baverage\b/i.test(q))||(m.key==='training'&&/\b(?:duration|minutes|hours|how long)\b/i.test(q))||(m.key==='money'&&/^how many\b/i.test(q));
 if(unsupported)return {title:'Measure available',source:'Verified local records',text:'This query engine measures '+m.title.toLowerCase()+' for your selected period. Open Intelligence explorer to review its totals, dates and records; the requested aggregation is not supported here.'};
 // Explicit category/topic text or a common "spend on …" phrase. Never claim a filtered total when the filter is not used.
 const trimmed=q.replace(/\b(?:last|past|previous)\s+\d{1,3}\s+days?\b|\b(?:this|last|previous)\s+(?:week|month)\b|\b(?:today|yesterday)\b|\b\d{4}-\d{2}-\d{2}\b|\?/gi,' ').trim();
 const filterMatch=m.key==='money'?trimmed.match(/(?:\bcategory\s*:\s*|\b(?:spend|spent|spending|expenses?)\s+on\s+)(.+)$/i):m.key==='study'?trimmed.match(/\btopic\s*:\s*(.+)$/i):null;
 const filter=label(filterMatch?.[1]||'');
 if(filter&&!/[\p{L}\p{N}]/u.test(filter))return {title:'Check filter',source:'Verified local records',text:'Enter a category or topic with readable text.'};
 if((m.key==='money'&&s.settings?.scopeFinance===false)||(['training','water','sleep','steps','meals'].includes(m.key)&&s.settings?.scopeWellbeing===false))return {title:'Context disabled',source:'Verified local records',text:'This tracker is excluded from assistant evidence. Enable its context in Assistant settings or open the tracker directly.'};
 const result=measure(s,m.key,r,{filter}),a=result.current;
 const first=m.title+': '+formatMetric(m,a.value)+'.';
 const lines=[r.description+' · '+fmtDay(r.start)+' – '+fmtDay(r.end),first,...(filter?['Filter: '+filter+' (matched '+(m.key==='money'?'expense category or description':'study topic')+' text).']:[]),a.entryCount+' supporting '+(a.entryCount===1?'entry':'entries')+' across '+a.days+'/'+r.days+' days. Unlogged days are unknown, not zero.',comparisonLine(result)];
 if(a.invalid||a.duplicateDays)lines.push('Excluded '+a.invalid+' invalid entries and '+a.duplicateDays+' ambiguous duplicate days.');
 if(a.categories.length)lines.push('Largest recorded groups: '+a.categories.slice(0,3).map(x=>x.name+' — '+formatMetric(m,x.value)).join('; ')+'.');
 if(m.key==='sleep')lines.push('Sleep uses manually recorded check-ins only; device sleep is not combined.');
 if(m.key==='tasks')lines.push('Counts completed tasks by scheduled date; routines and appointments are separate.');
 lines.push('Comparison uses equal-length preceding dates, not necessarily complete activity. '+(a.refs.length>10?'Showing the latest 10 supporting entries. Open Insights for the full evidence.':'Open a supporting entry to verify it.'));
 return {title:m.title,source:'Verified local records',text:lines.join('\n'),recordRefs:a.refs.slice(0,10),...(!filter?{queryContext:{keys:[m.key],start:r.start,end:r.end}}:{})};
}
