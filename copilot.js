// Local evidence-based personal assistant. Never calls a network or modifies records.
import {dayKey,shiftDay,validDate,mins,fmtDay,rupees} from './core.js?v=15.1';
import {METRICS,measure,formatMetric,parsePeriod,periodRange,customRange} from './analytics.js?v=15.1';
import {priorityRadar} from './autopilot.js?v=15.1';
import {dueReview,reviewStatus} from './reminders.js?v=15.1';
import {dailyAgenda} from './experience.js?v=15.1';

const moneyKeys=new Set(['money']),wellbeingKeys=new Set(['training','water','sleep','steps','meals']);
export const metricAllowed=(s,k)=>!(moneyKeys.has(k)&&s.settings?.scopeFinance===false||wellbeingKeys.has(k)&&s.settings?.scopeWellbeing===false);
const label=s=>String(s??'').trim();
const reply=(title,text,extra={})=>({title,text,source:'Verified local records',...extra});
const dateText=r=>fmtDay(r.start)+' – '+fmtDay(r.end);
const weeklyKeys=['tasks','study','training','water','sleep','steps','meals','money'];
// Exclude finance-specific collections from the assistant's priority assessment when disabled.
function priorityScope(s){
 return s.settings?.scopeFinance===false?{...s,obligations:[],goals:(s.goals||[]).filter(g=>String(g.category||'').toLowerCase()!=='finance')}:s;
}
export function focusBrief(s,now=new Date(),{assistant=false}={}){
 const date=dayKey(now),base=assistant?priorityScope(s):s,a=dailyAgenda(base,date),rows=priorityRadar(base,date).map(x=>({...x}));
 const due=dueReview(s,now);
 const permitted=row=>!assistant||!(row.key==='payments'&&s.settings?.scopeFinance===false||['water','wellbeing','training','meals','care'].includes(row.key)&&s.settings?.scopeWellbeing===false);
 const missing=due?.rows.filter(r=>r.needs&&permitted(r))||[];
 if(missing.length)rows.push({kind:'Evening review',title:missing.length+' tracker'+(missing.length===1?'':'s')+' to review',detail:fmtDay(due.date)+' · '+missing.map(r=>r.title).join(', '),score:89,action:'night-review',arg:due.date});
 // Budget signals are actual recorded expense totals matched to unique, explicit expense budgets.
 if(!assistant||s.settings?.scopeFinance!==false){
  const month=date.slice(0,7),budgets=(s.budgets||[]).filter(b=>b.month===month&&b.kind==='expense'&&Number.isSafeInteger(b.amount)&&b.amount>0&&label(b.name));
  const totals=new Map(),counts=new Map();
  for(const b of budgets){const k=label(b.name).toLowerCase();counts.set(k,(counts.get(k)||0)+1)}
  for(const t of s.transactions||[])if(t.type==='expense'&&validDate(t.date)&&t.date.slice(0,7)===month&&t.date<=date&&Number.isSafeInteger(t.amount)&&t.amount>=0){const k=label(t.category).toLowerCase();totals.set(k,(totals.get(k)||0)+t.amount)}
  const over=budgets.filter(b=>counts.get(label(b.name).toLowerCase())===1).map(b=>({b,spent:totals.get(label(b.name).toLowerCase())||0})).filter(x=>x.spent>x.b.amount).sort((a,b)=>(b.spent-b.b.amount)-(a.spent-a.b.amount));
  if(over.length){const {b,spent}=over[0];rows.push({kind:'Budget',title:label(b.name)+' allocation exceeded',detail:rupees(spent)+' recorded of '+rupees(b.amount)+' planned this month · review ledger completeness',score:85,action:'nav',arg:'money'})}
 }
 const activeMilestone=(s.milestones||[]).find(m=>m.status==='active');
 if(activeMilestone){
  const study=measure(s,'study',periodRange('7',date),{withRefs:false}).current;
  if(study.value===null)rows.push({kind:'Learning',title:'Review your active learning milestone',detail:label(activeMilestone.title)+' · no valid study minutes recorded in the last 7 days',score:60,action:'nav',arg:'learn'});
 }
 if(!rows.length)rows.push(a.total&&a.done===a.total?{kind:'Plan',title:'Your scheduled plan is complete',detail:'Review what you recorded or plan tomorrow.',score:20,action:'nav',arg:'plan'}:{kind:'Start here',title:'Choose one next action',detail:a.total?'Open your schedule and choose an unfinished item.':'Nothing is scheduled for today. Add a task or review your plan.',score:20,action:a.total?'nav':'today-task',arg:a.total?'plan':''});
 rows.sort((x,y)=>y.score-x.score);
 return {date,rows:rows.slice(0,6),total:a.total,done:a.done,missing:missing.length};
}
function evidenceReport(s,keys,range,compare=true){
 const allowed=keys.filter(k=>metricAllowed(s,k));
 const excluded=keys.length-allowed.length;
 if(!allowed.length)return reply('Context disabled','These trackers are excluded from assistant evidence. Enable their context in Assistant settings or open the trackers directly.');
 const results=allowed.map(k=>measure(s,k,range));
 const lines=[dateText(range),'Recorded activity only — unlogged days are unknown.'];
 for(const {metric:m,current:c,previous:p,delta} of results){
  let line=m.title+': '+formatMetric(m,c.value)+' · '+c.days+'/'+range.days+' logged days.';
  if(compare)line+=' Prior '+range.days+' days: '+formatMetric(m,p.value)+(delta!==null?' (recorded change '+(delta>0?'+':delta<0?'−':'')+formatMetric(m,Math.abs(delta))+')':'')+'.';
  if(c.invalid||c.duplicateDays)line+=' Excluded '+c.invalid+' invalid entries and '+c.duplicateDays+' ambiguous days.';
  lines.push(line);
 }
 if(excluded)lines.push(excluded+' requested tracker'+(excluded===1?' is':'s are')+' excluded by assistant context settings.');
 const refs=[]; // Round-robin source records so one busy tracker cannot dominate evidence.
 for(let i=0;i<3;i++)for(const r of results){if(r.current.refs[i]&&refs.length<12)refs.push(r.current.refs[i])}
 lines.push('Comparisons use equally long preceding dates; missing records may affect the result. Open supporting entries or Insights to verify.');
 const context={keys:allowed,start:range.start,end:range.end};
 return reply(allowed.length===1?results[0].metric.title:'Connected life review',lines.join('\n\n'),{recordRefs:refs,queryContext:context});
}
function lastContext(chat,today){
 // Only the immediately preceding assistant response may provide a follow-up context.
 const last=chat?.at(-1);
 if(last?.role!=='ai'||last.source!=='Verified local records'||!last.queryContext)return null;
 const c=last.queryContext;
 if(!Array.isArray(c.keys)||!c.keys.length||c.keys.length>METRICS.length||c.keys.some(k=>!METRICS.some(m=>m.key===k)))return null;
 try{return {keys:[...new Set(c.keys)],range:customRange(c.start,c.end,today)}}catch(_){return null}
}
const followup=/^(?:and|what about|how about|same for|compare with)\s+(.+?)\s*\??$/i;
const inquiry=/^(?:compare|show(?: me)?|summari[sz]e|review|analy[sz]e|how (?:much|many)|what (?:is|was|were)|my)\b/i;
const blocked=/\b(?:forecast|predict|recommend|should|target|goal|plan|diagnos\w*|calori\w*|lose weight|invest\w*|record an?|add|save|delete|category|topic|duration|minutes|hours|average)\b/iu;
export function copilotAnswer(s,q,chat=[],now=new Date()){
 const today=dayKey(now),text=label(q),low=text.toLowerCase().replace(/[?!.]+$/,'');
 if(/^(?:my priorities|what needs my attention|priority radar|what should i do next|what is my next move|daily focus)$/.test(low)){
  const f=focusBrief(s,now,{assistant:true});
  return reply('Your next moves',f.rows.map((x,i)=>(i+1)+'. '+x.title+' — '+x.detail).join('\n\n')+'\n\nBased on your current records. Nothing has been changed.');
 }
 if(/^(?:what did i miss|what am i missing|missing trackers|review missing entries|check tonight)$/.test(low)){
  const r=reviewStatus(s,today),rows=r.rows.filter(x=>x.needs&&!(x.key==='payments'&&s.settings?.scopeFinance===false||['water','wellbeing','training','meals','care'].includes(x.key)&&s.settings?.scopeWellbeing===false));
  return reply('Daily record review',rows.length?rows.map(x=>x.title+': '+x.detail).join('\n')+'\n\nThese are missing or unreviewed entries, not proof that an activity was missed.': 'No configured, visible tracker needs review today. Check the evening review settings for other categories.');
 }
 if(/^(?:review my week|compare my week|weekly life review|connected weekly review|weekly overview)$/.test(low))return evidenceReport(s,weeklyKeys,periodRange('7',today));
 if(/^(?:review my month|monthly life review|monthly overview)$/.test(low))return evidenceReport(s,weeklyKeys,periodRange('month',today));
 const f=text.match(followup);
 if(f){
  const prev=lastContext(chat,today);let r=null;
  try{r=parsePeriod(f[1],today)}catch(err){return reply('Check your date range',err.message)}
  const keys=METRICS.filter(m=>m.match.test(f[1])).map(m=>m.key);
  // Avoid interpreting unrestricted follow-up text as a measure. Only dates and metric names.
  const clean=f[1].replace(/\b(?:last|past|previous)\s+\d{1,3}\s+days?\b|\b(?:this|last|previous)\s+(?:week|month)\b|\bmonth to date\b|\b(?:today|yesterday)\b|\b\d{4}-\d{2}-\d{2}\b|\b(?:to|and|my)\b|[?,&]/gi,' ').trim();
  const exact=keys.length===0?!clean:METRICS.filter(m=>keys.includes(m.key)).every(m=>m.match.test(clean))&&clean.split(/\s+/).every(w=>/^(study|studied|learning|revision|workouts?|gym|training|sessions?|spend|spent|spending|expenses?|expenditure|water|hydration|drank|drink|sleep|slept|steps|step|count|meals?|food|entries|completed|tasks?|done|to-dos?)$/i.test(w));
  if(!exact||(!r&&!keys.length)||keys.includes('tasks')&&!/\b(completed|done)\b/i.test(f[1]))return null;
  if(!prev)return reply('Choose a tracker first','Ask a dated question such as “How much study time this week?” Then use “What about yesterday?” to change its period.');
  return evidenceReport(s,keys.length?keys:prev.keys,r||prev.range);
 }
 if(!inquiry.test(text)||blocked.test(text))return null;
 const matches=METRICS.filter(m=>m.match.test(text)).map(m=>m.key);
 if(matches.length<2||matches.includes('tasks')&&!/\b(?:completed?|done|finished)\b/i.test(text))return null;
 // Explicit multi-metric requests: accept only supported measure / date wording, not filters or arbitrary questions.
 const remainder=text.replace(/\b(?:last|past|previous)\s+\d{1,3}\s+days?\b|\b(?:this|last|previous)\s+(?:week|month)\b|\bmonth to date\b|\b(?:today|yesterday)\b|\b\d{4}-\d{2}-\d{2}\b|[?,&]/gi,' ').trim();
 if(!remainder.split(/\s+/).every(w=>/^(compare|show|me|summarize|summarise|review|analyze|analyse|how|much|many|what|was|is|were|my|the|and|to|in|for|during|vs\.?|versus|against|study|studied|learning|revision|time|workouts?|gym|training|sessions?|spend|spent|spending|expenses?|expenditure|recorded|water|hydration|drank|drink|intake|sleep|slept|steps|step|count|meals?|food|entries|completed?|done|finished|tasks?|to-dos?)$/i.test(w)))return null;
 let range;try{range=parsePeriod(text,today)}catch(err){return reply('Check your date range',err.message)}
 return range?evidenceReport(s,matches,range):null;
}
