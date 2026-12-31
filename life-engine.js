// Life OS 19 review-first intelligence, no network or record mutations.
import {dayKey,shiftDay,validDate,uid,mins,rupees,normalizeKitchen} from './core.js?v=19.1';
import {privateVoiceEligible} from './human-speech.js?v=19.1';
import {recipeCatalog,MEAL_SLOTS} from './recipes.js?v=19.1';
import {kitchenStock} from './personal-os.js?v=19.1';
import {backupHealth,strictState,bytesOf} from './vault.js?v=19.1';
const str=x=>String(x??'').trim();
// Reject apparent credentials before saving or transmitting chat. This is a guardrail, not a DLP classifier.
export function hasSecret(text){return /\b(?:gsk_|sk-(?:proj-)?|ghp_|github_pat_|xox[baprs]-|AKIA|ASIA)[a-z0-9_-]{12,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\b(?:password|passphrase|otp|pin|api[_ -]?key|access[_ -]?token|secret)\s*[:=]\s*\S{4,}/i.test(str(text))}
export function cloudReview(question,context=question){
 const q=str(question),p=str(context);
 if(!q||!p||q.length>1200||p.length>6500||hasSecret(q)||hasSecret(p)||!privateVoiceEligible(p))return null;
 return Object.freeze({question:q,prompt:p});
}
export function proposedMemory(s,q,today=dayKey()){
 const m=str(q).match(/^(?:remember(?: that)?\s+|(?:i|I) (?:prefer|like|usually|want to learn)\s+)(.{3,500})$/i);
 if(!m||hasSecret(q)||!privateVoiceEligible(q)||!validDate(today))return null;
 // Avoid turning a question or a request to remember a credential into a durable preference.
 if(/[?]$/.test(q)||/\b(?:password|passphrase|otp|pin|api key|credit card|account number|secret)\b/i.test(q))return null;
 const notes=/^remember/i.test(q)?m[1].trim():str(q);
 if((s.memory||[]).some(x=>str(x.notes).toLowerCase()===notes.toLowerCase()))return {title:'Already in memory',text:'That preference is already saved. Open Memory to review it.',source:'Verified local records'};
 return {title:'Suggested personal memory',text:'Save this as a preference only if it is accurate. It remains private unless you explicitly choose to share it.',source:'Verified local records',draft:{kind:'memory',record:{id:uid(),date:today,title:notes.slice(0,90),notes}}};
}
export function memoryFollowup(s,q,chat=[]){
 if(!/^(?:tell me more(?: about (?:that|it))?|what else do you remember|show (?:that|the) preference|can you recall that)[?!.]*$/i.test(str(q)))return null;
 const last=[...chat].reverse().find(x=>x.role==='ai'&&!x.pending);
 if(!last?.recordRefs?.some(x=>x.kind==='memory'))return null;
 const refs=last.recordRefs.filter(x=>x.kind==='memory'),rows=(s.memory||[]).filter(x=>refs.some(r=>r.id===x.id));
 return {title:'Continuing from saved memory',text:rows.length?rows.map(x=>x.title+' — '+x.notes).join('\n'):'Those memories are no longer in your workspace.',source:'Verified local records',recordRefs:rows.map(x=>({kind:'memory',id:x.id,title:x.title,label:'Saved memory'}))};
}
export {kitchenPreferences,kitchenRank} from './kitchen-prefs.js?v=19.1';
import {kitchenRank} from './kitchen-prefs.js?v=19.1';
export function kitchenPicks(s,slot='All',today=dayKey()){
 if(slot!=='All'&&!MEAL_SLOTS.includes(slot))throw Error('Unknown meal category');
 return recipeCatalog(s.recipes||[]).filter(r=>slot==='All'||r.slot===slot).map(r=>({r,rank:kitchenRank(r,s.settings?.kitchenPrefs),stock:kitchenStock(s,r,today)})).filter(x=>x.rank!==null).sort((a,b)=>b.rank+(b.r.favorite?4:0)+b.stock.available/Math.max(1,b.stock.items.length)-a.rank-(a.r.favorite?4:0)-a.stock.available/Math.max(1,a.stock.items.length)||a.r.title.localeCompare(b.r.title)).slice(0,8);
}
export function loggedNutrition(s,start,end=start){
 if(!validDate(start)||!validDate(end)||end<start)throw Error('Invalid dates');
 const rows=(s.meals||[]).filter(x=>validDate(x.date)&&x.date>=start&&x.date<=end&&x.status==='Logged');
 const calc=k=>{const vals=rows.filter(x=>typeof x[k]==='number'&&Number.isFinite(x[k])&&x[k]>=0);return {total:vals.length?Math.round(vals.reduce((a,x)=>a+x[k],0)*10)/10:null,count:vals.length}};
 return {meals:rows.length,days:new Set(rows.map(x=>x.date)).size,protein:calc('proteinGrams'),fiber:calc('fiberGrams')};
}
function window(s,key,start,end,eligible,value){
 const rows=(s[key]||[]).filter(x=>validDate(x.date)&&x.date>=start&&x.date<=end&&eligible(x));
 return {value:rows.length?rows.reduce((a,x)=>a+value(x),0):null,records:rows.length,days:new Set(rows.map(x=>x.date)).size};
}
export function lifeReview(s,days=7,today=dayKey()){
 if(![7,30].includes(days)||!validDate(today))throw Error('Choose seven or thirty days.');
 const start=shiftDay(today,1-days),prevEnd=shiftDay(start,-1),prevStart=shiftDay(prevEnd,1-days);
 const models=[['Study time','study',x=>Number.isFinite(x.minutes)&&x.minutes>0,x=>x.minutes,'minutes','learn'],['Training time','workouts',x=>Number.isFinite(x.minutes)&&x.minutes>0,x=>x.minutes,'minutes','gym'],['Workout records','workouts',()=>true,()=>1,'records','gym'],['Recorded expenses','transactions',x=>x.type==='expense'&&Number.isSafeInteger(x.amount)&&x.amount>0,x=>x.amount,'money','money'],['Meals logged','meals',x=>x.status==='Logged',()=>1,'records','nutrition'],['Care records','care',()=>true,()=>1,'records','care']];
 const metrics=models.filter(x=>!(s.settings?.scopeFinance===false&&x[1]==='transactions')&&!(s.settings?.scopeWellbeing===false&&['workouts','meals','care'].includes(x[1]))).map(([label,key,test,value,unit,route])=>{const current=window(s,key,start,today,test,value),previous=window(s,key,prevStart,prevEnd,test,value);return {label,key,unit,route,current,previous,change:current.value!==null&&previous.value!==null?current.value-previous.value:null}});
 const careerRows=[...(s.milestones||[]),...(s.career||[])],active=careerRows.filter(x=>str(x.status).toLowerCase()!=='complete'),certs=(s.certifications||[]).filter(x=>validDate(x.expiry));
 return {days,start,end:today,prevStart,prevEnd,metrics,career:{open:active.length,completed:careerRows.filter(x=>str(x.status).toLowerCase()==='complete').length,expiring:certs.filter(x=>x.expiry>=today&&x.expiry<=shiftDay(today,30)).length,expired:certs.filter(x=>x.expiry<today).length},nutrition:s.settings?.scopeWellbeing===false?null:loggedNutrition(s,start,today)};
}
export const formatReview=(v,unit)=>v===null?'Not logged':unit==='money'?rupees(v):unit==='minutes'?mins(v):String(v);
export function nextPriorities(s,meta,today=dayKey()){
 const rows=[],add=(key,title,detail,score,action,arg='')=>rows.push({key,title,detail,score,action,arg});
 const overdue=(s.tasks||[]).filter(x=>validDate(x.date)&&x.date<today&&x.status!=='done').length;
 const open=(s.tasks||[]).filter(x=>x.date===today&&x.status!=='done').length;
 if(overdue)add('overdue','Review unfinished tasks',overdue+' past tasks still open',95,'nav','plan');
 if(open)add('today','Review today’s commitments',open+' open tasks',80,'nav','plan');
 const due=(s.flashcards||[]).filter(x=>validDate(x.nextReview)&&x.nextReview<=today).length;if(due)add('cards','Review due flashcards',due+' cards due',75,'module-open','study');
 const h=backupHealth(meta);if(h.level!=='green')add('backup','Protect your workspace',h.status,h.external?70:100,'recovery-guide');
 const p=(s.pantry||[]).filter(x=>validDate(x.expiry)&&x.expiry<=today).length;if(p&&s.settings?.scopeWellbeing!==false)add('pantry','Check pantry dates',p+' recorded items at or past best-before dates',90,'kitchen');
 if(!open)add('plan','Plan a useful day','No open tasks recorded for today',65,'life-plan',today);
 return rows.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key)).slice(0,6);
}
// Compare verified restored payload rather than relying on successful decryption alone.
export function compareRecovery(current,restored){
 const a=strictState(current),b=strictState(restored),stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v),exact=stable(a)===stable(b);
 return {exact,currentBytes:bytesOf(a),backupBytes:bytesOf(b),missing:Object.keys(a).filter(k=>Array.isArray(a[k])&&Array.isArray(b[k])&&stable(a[k])!==stable(b[k])).map(k=>({key:k,current:a[k].length,backup:b[k].length}))};
}
export const SHORTCUTS=[['Assistant','#ai'],['Daily plan','#plan'],['Life Hub','#life'],['Meal diary','#studio/nutrition'],['Training','#studio/gym'],['Study Lab','#studio/study'],['Money','#money'],['Data Vault','#vault'],['Insights','#insights']];
