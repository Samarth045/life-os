import {recipeCatalog} from './recipes.js?v=21.1';
// Pure, local experience and retrieval helpers. No network, no side effects on records.
import {dayKey,shiftDay,validDate,uid,paise,scheduledRoutines,emptyState} from './core.js?v=21.1';
const str=x=>String(x??'').trim();
const token=x=>str(x).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[];
const priority={High:0,Medium:1,Low:2};
const eventOrder=(a,b)=>Number(a.done)-Number(b.done)||(a.time||'99:99').localeCompare(b.time||'99:99')||(priority[a.priority]??1)-(priority[b.priority]??1)||a.title.localeCompare(b.title);
export function dailyAgenda(s,date=dayKey()){
 const tasks=(s.tasks||[]).filter(x=>x.date===date).map(x=>({kind:'tasks',id:x.id,title:str(x.title),time:x.time||'',category:x.category||'Task',minutes:x.minutes,priority:x.priority,done:x.status==='done'}));
 const routines=scheduledRoutines(s,date).map(x=>({kind:'routines',id:x.id,title:str(x.title),time:x.time||'',category:x.category||'Routine',done:!!s.checkins[date]?.[x.id]}));
 const appointments=(s.appointments||[]).filter(x=>x.date===date&&x.status!=='Cancelled').map(x=>({kind:'appointments',id:x.id,title:str(x.title),time:x.time||'',category:x.category||'Appointment',done:x.status==='Complete'}));
 const items=[...tasks,...routines,...appointments].sort(eventOrder),done=items.filter(x=>x.done).length;
 const overdue=(s.tasks||[]).filter(x=>validDate(x.date)&&x.date<date&&x.status!=='done').sort((a,b)=>a.date.localeCompare(b.date));
 return {items,done,total:items.length,percent:items.length?Math.round(100*done/items.length):null,next:items.find(x=>!x.done)||null,overdue};
}
export function weekExecution(s,date=dayKey()){return Array.from({length:7},(_,i)=>{const d=shiftDay(date,i-6),a=dailyAgenda(s,d);return {date:d,done:a.done,total:a.total,percent:a.percent}})}
export const COMMANDS=[
 ['nav','today','Today','home','dashboard home daily briefing'],['nav','plan','Daily planner','calendar','schedule calendar task focus time block'],['nav','ai','AI assistant','ai','chat question voice model whisper'],['nav','insights','Insights','chart','analytics trends report weekly'],['nav','life','Life Hub','more','all trackers modules device activity memory'],['nav','learn','Learning roadmap','learn','learning study skills handbook certifications'],['nav','health','Fitness and progress photos','health','gym fitness body weight photo compare'],['nav','care','Face and hair care','care','skin hair product grooming'],['nav','money','Money ledger','money','finance spending accounts budget transaction'],['nav','vault','Data Vault','shield','backup recovery storage encryption lock privacy'],['nav','more','Profile & settings','user','preferences theme settings install'],
 ['module-open','health','Wellness','health','water hydration sleep check-in'],['module-open','gym','Training','dumbbell','exercise workouts personal records recovery'],['module-open','nutrition','Meals & cookbook','care','nutrition meal food vegetarian protein diary recipe cooking saved video youtube'],['module-open','career','Career','learn','finops project career milestone'],['module-open','study','Study Lab','book','quiz flashcard review spaced repetition'],['module-open','finance','Money Lab','money','forecast emi bill insurance savings scenario'],['module-open','bike','Bike','car','fuel petrol service odometer mileage'],['module-open','personal','Personal life','calendar','appointments decision journal goals'],['module-open','timeline','Life timeline','clock','history search recorded event'],
 ['quick','','Quick capture','plus','add log expense water note study workout meal'],['receipt','','Scan receipt','photo','camera receipt ocr expense'],['focus-new','','Start focus timer','clock','start study timer pomodoro'],['weekly','','Weekly intelligence report','chart','weekly report review'],['briefing','','Morning briefing','sun','morning today daily review'],['night-review','','Evening review','moon','night evening tomorrow'],
 ['new','tasks','New task','plus','add task schedule plan'],['new','transactions','New expense','money','expense transaction spent paid'],['new','hydration','Log water','health','water hydration ml drink'],['new','meals','Log meal','care','meal food diary'],['new','memory','Save memory','ai','remember preference'],['new','inbox','Capture note','plus','inbox capture note'],['new','appointments','New appointment','calendar','appointment important date'],['new','workouts','Log workout','dumbbell','gym exercise training'],['new','study','Log study session','learn','study learning'],
 ['guided-setup','','Guided setup','user','setup onboarding profile routines starter'],['today-checkin','','Daily check-in','health','wellbeing sleep mood energy'],['day-story','','Today’s records','calendar','day story daily record journal life pulse'],['autoplan','','Smart time planner','calendar','schedule available time plan time blocks priorities'],['batch','','Batch capture','plus','multiple entries log several records'],['life-plan','','Personal life plan','calendar','daily planning proactive career gym care tasks'],['kitchen','','Kitchen planner','care','pantry groceries meal plan inventory'],['memory-library','','Memory library','ai','search saved memories personal preferences'],['statement-import','','Bank statement import','money','csv payments bank statement expense import'],['integrity-check','','Verify saved records','shield','database integrity backup recovery'],['task-alerts','','Calendar task alerts','clock','iphone alarms reminders calendar shortcut'],['diagnostics','','System check','shield','diagnostics performance device storage offline']
];
export function findCommands(q){const ws=token(q);if(!ws.length)return COMMANDS.filter(x=>['quick','receipt','focus-new','weekly','diagnostics'].includes(x[0])).slice(0,5);return COMMANDS.map(x=>({x,score:ws.reduce((a,w)=>a+(x[2].toLowerCase().includes(w)?4:x[4].includes(w)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,7).map(x=>x.x)}
const INDEX_FIELDS={pantry:['name','quantity','status','expiry'],recipes:['title','slot','ingredients','method','serve'],tasks:['title','notes','category'],routines:['title','category'],study:['topic','evidence'],workouts:['exercise','name','notes'],weights:['kg','notes'],care:['product','reaction'],journal:['title','notes'],products:['name','category','notes'],milestones:['title','focus','evidence'],skills:['name','reviewed'],goals:['name','category','notes'],transactions:['description','category','type','notes'],accounts:['name'],budgets:['name','kind','month'],photos:['label','notes'],certifications:['name','status'],chapters:['title','text'],wellbeing:['mood','notes'],deviceLogs:['source','notes'],bikeLogs:['type','notes'],inbox:['title','notes'],memory:['title','notes'],hydration:['ml','notes'],meals:['name','meal','notes'],exercises:['name','group','notes'],career:['title','area','notes'],flashcards:['question','topic','answer'],reviewLogs:['topic','rating'],obligations:['name','type','notes'],appointments:['title','category','notes'],decisions:['title','notes']};
const LABELS={pantry:'Pantry ingredient',recipes:'Recipe',deviceLogs:'Device activity',bikeLogs:'Bike',flashcards:'Flashcard',reviewLogs:'Flashcard review',obligations:'Bill / EMI',wellbeing:'Check-in',care:'Care log',chapters:'Handbook',hydration:'Hydration',meals:'Meal',milestones:'Milestone',transactions:'Transaction',study:'Study session',workouts:'Workout',weights:'Weight entry'};
const RECORD_ALIASES={pantry:'kitchen pantry groceries ingredients food',recipes:'recipe cookbook meal cooking dish ingredient food',hydration:'water drink hydration',study:'learning study practice',workouts:'fitness gym training workout',weights:'fitness weight measurement',transactions:'money finance expense payment ledger',care:'skin hair care grooming',photos:'face body hair progress photo',wellbeing:'sleep mood energy wellbeing check in',deviceLogs:'steps activity sleep device',bikeLogs:'bike petrol fuel service',appointments:'event calendar appointment',flashcards:'quiz study review',reviewLogs:'flashcard review study'};
export function buildRecordIndex(s){
 const out=[];for(const [kind,fields] of Object.entries(INDEX_FIELDS)){for(const x of (kind==='recipes'?recipeCatalog(s.recipes||[]):s[kind]||[])){const label=LABELS[kind]||kind.replace(/s$/,'');const title=str(x.title||x.name||x.topic||x.product||x.description||x.label||x.question||x.category||x.type||x.source||(kind==='hydration'?x.ml+' ml':kind==='weights'?x.kg+' kg':label));const date=x.date||x.targetDate||x.dueDate||x.expiry||x.month||'';const detail=str(fields.slice(1).map(k=>x[k]).filter(v=>v!==undefined&&v!==null&&v!=='').join(' · ')).slice(0,160);const corpus=fields.map(k=>str(x[k]).slice(0,kind==='chapters'?16000:4000)).join(' ').toLowerCase()+' '+(RECORD_ALIASES[kind]||'');out.push({kind,id:x.id,label,title,date,detail,corpus,titleText:title.toLowerCase()})}}return out
}
export function searchIndex(index,q,limit=35){const tokens=[...new Set(token(q))],needle=str(q).toLowerCase();if(!tokens.length)return [];const scored=[];for(const x of index){let score=0,matched=0;for(const t of tokens){if(x.titleText.includes(t)){score+=6;matched++}else if(x.corpus.includes(t)||String(x.date).includes(t)||x.label.toLowerCase().includes(t)){score+=2;matched++}}if(matched){score+=3*matched+(x.titleText.includes(needle)?8:0)+(matched===tokens.length?6:0);const {corpus,titleText,...rest}=x;scored.push({...rest,score,matched})}}return scored.sort((a,b)=>b.score-a.score||String(b.date).localeCompare(String(a.date))).slice(0,limit)}
// Explicit, reviewable capture. Never mutates state. Unrecognized input is an inbox draft.
export function captureDraft(q,date=dayKey()){
 const t=str(q).slice(0,1200);if(!t)return null;const base={id:uid(),date};let m;
 if((m=t.match(/^(?:log\s+)?(?:water|hydration|drank)\s+(\d+(?:\.\d+)?)\s*(ml|l|litres?|liters?)\b(?:\s+(.*))?$/i))){const ml=Math.round(Number(m[1])*(m[2].toLowerCase()==='ml'?1:1000));if(!Number.isFinite(ml)||ml<1||ml>5000)throw Error('Enter a recorded water amount between 1 and 5000 ml.');return {kind:'hydration',record:{...base,ml,notes:str(m[3])}}}
 if((m=t.match(/^(?:spent|paid|expense)\s+(?:₹|rs\.?\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)\s*(?:on\s+|for\s+)?(.*)$/i))){const amount=paise(m[1].replace(/,/g,''));if(!Number.isSafeInteger(amount)||amount<=0||amount>1e10)throw Error('Enter a valid positive expense.');return {kind:'transactions',record:{...base,type:'expense',amount,category:'Other',description:str(m[2])||'Expense'}}}
 if((m=t.match(/^(?:studied|study|learned|workout|gym|trained)\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b\s*(.*)$/i))){const minutes=Math.round(Number(m[1])*(/^h/i.test(m[2])?60:1));if(minutes<1||minutes>1440)throw Error('Enter a duration from 1 to 1440 minutes.');const study=/^(?:studied|study|learned)/i.test(t);return {kind:study?'study':'workouts',record:{...base,minutes,...(study?{topic:str(m[3])||'Study session',evidence:''}:{name:str(m[3])||'Workout',notes:''})}}}
 if((m=t.match(/^(meal|food|ate|remember|decision|task|appointment|note|capture|inbox)\s*:\s*(.+)$/is))){const type=m[1].toLowerCase(),value=str(m[2]);if(['meal','food','ate'].includes(type))return {kind:'meals',record:{...base,name:value.slice(0,200),meal:'Other',status:'Logged',notes:''}};if(type==='remember')return {kind:'memory',record:{...base,title:value.slice(0,90),notes:value.slice(0,2000)}};if(type==='decision')return {kind:'decisions',record:{...base,title:value.slice(0,200),notes:''}};if(type==='task')return {kind:'tasks',record:{...base,title:value.slice(0,200),minutes:25,priority:'Medium',category:'Personal',status:'todo'}};if(type==='appointment')return {kind:'appointments',record:{...base,title:value.slice(0,200),status:'Planned',category:'Personal'}};return {kind:'inbox',record:{...base,title:value.slice(0,200),status:'Open',notes:''}}}
 return {kind:'inbox',record:{...base,title:t.slice(0,200),status:'Open',notes:t.length>200?t:''}};
}
export function recordRetrieval(s,q,index=buildRecordIndex(s)){const allowed=new Set(['tasks','routines','study','milestones','skills','career','exercises','flashcards','certifications','chapters']);return searchIndex(index.filter(x=>allowed.has(x.kind)),q,4).map(x=>x.label+': '+x.title+(x.date?' ('+x.date+')':'')+(x.detail?' — '+x.detail.slice(0,120):'')).join('\n').slice(0,900)}
export const WORKSPACE_TABS=Object.freeze({health:['overview','meals','workouts','photos'],learn:['roadmap','logs','skills','library'],money:['overview','transactions','accounts','budgets'],care:['products','usage']});
export const WORKSPACE_MODULES=Object.freeze(['health','gym','nutrition','career','study','finance','bike','personal','timeline']);
export function parseRoute(hash){
 const raw=String(hash||'').replace(/^#/,'').split('/'),routes=['today','plan','ai','insights','life','studio','health','money','learn','care','vault','more'];
 const view=routes.includes(raw[0])?raw[0]:'today',module=view==='studio'&&WORKSPACE_MODULES.includes(raw[1])?raw[1]:null,out={view,module};
 if(Object.hasOwn(WORKSPACE_TABS,view)&&WORKSPACE_TABS[view].includes(raw[1]))out.tab=raw[1];
 if((view==='health'&&out.tab==='meals'||view==='studio'&&module==='nutrition')&&['plan','library'].includes(raw[2]))out.mealTab=raw[2];
 return out;
}
export function workspaceHash({view,tab,module,mealTab}={}){
 const route=parseRoute('#'+String(view||'today')+'/'+String(view==='studio'?module||'health':tab||'')+'/'+String(mealTab||''));let hash='#'+route.view;
 if(route.view==='studio')hash+='/'+(route.module||'health');
 else if(route.tab&&route.tab!==WORKSPACE_TABS[route.view][0])hash+='/'+route.tab;
 if(route.mealTab==='library')hash+='/library';
 return hash;
}
export function workspaceParent(hash){
 const r=parseRoute(hash);
 if(r.mealTab==='library')return workspaceHash({...r,mealTab:'plan'});
 if(r.tab&&r.tab!==WORKSPACE_TABS[r.view][0])return '#'+r.view;
 if(['studio','health','learn','money','care','vault','more'].includes(r.view))return '#life';
 return '#today';
}
export function workspaceDepth(state){return state?.lifeOS===true&&Number.isSafeInteger(state.depth)&&state.depth>=0?state.depth:0}

// Strict navigation intent: a short explicit command, never an inferred record change.
export function assistantNavigation(question){
 const q=String(question||'').trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ').replace(/,? please$/,'').replace(/^(?:can|could|would) you (?:please )?/,'');
 if(/^(?:please )?(?:go back|back|return to previous page)$/.test(q))return {back:true};
 const m=q.match(/^(?:please )?(?:open|go to|take me to|show me) (?:my |the )?(.+)$/);if(!m)return null;
 const destinations={
  'today':'#today','home':'#today','dashboard':'#today','planner':'#plan','plan':'#plan','schedule':'#plan',
  'life':'#life','trackers':'#life','all trackers':'#life','health':'#health','fitness':'#studio/gym','gym':'#studio/gym','workouts':'#studio/gym',
  'meals':'#health/meals','meal planner':'#health/meals','nutrition':'#health/meals','recipe book':'#health/meals/library','cookbook':'#health/meals/library','recipes':'#health/meals/library',
  'study':'#learn','learning':'#learn','study log':'#learn/logs','career':'#studio/career','flashcards':'#studio/study','money':'#money','transactions':'#money/transactions','expenses':'#money/transactions','budget':'#money/budgets','budgets':'#money/budgets','accounts':'#money/accounts','money insights':'#studio/finance',
  'care':'#care','personal care':'#care','photos':'#health/photos','bike':'#studio/bike','journal':'#studio/personal','goals':'#studio/personal','timeline':'#studio/timeline','insights':'#insights','settings':'#more','data vault':'#vault','backup':'#vault'
 };
 return Object.hasOwn(destinations,m[1])?{hash:destinations[m[1]]}:null;
}

export function demoState(d=dayKey()){
 const s=emptyState();s.profile={...s.profile,name:'Demo',role:'Cloud learning example',diet:'Vegetarian',startDate:d};
 s.tasks=[{id:'demo-task-1',date:d,time:'09:00',title:'Review study notes',category:'Learning',priority:'High',minutes:25,status:'todo'},{id:'demo-task-2',date:d,time:'18:00',title:'Plan tomorrow',category:'Personal',priority:'Medium',minutes:15,status:'done'}];
 s.routines=[{id:'demo-routine',title:'Daily check-in',days:'daily',category:'Personal',time:'20:00',startDate:d}];s.hydration=[{id:'demo-water',date:d,ml:300,notes:'Sample entry'}];
 s.study=[{id:'demo-study',date:shiftDay(d,-1),topic:'Linux practice',minutes:30,evidence:'Sample lab'}];
 s.transactions=[{id:'demo-expense',date:d,type:'expense',amount:12500,category:'Food',description:'Sample lunch',account:''}];s.flashcards=[{id:'demo-card',date:d,topic:'Linux',question:'What command prints the working directory?',answer:'pwd',stage:0,nextReview:d}];
 s.chapters=[{id:'demo-chapter',title:'Cloud basics',text:'Availability zones are separate locations within a cloud region.\nA load balancer distributes requests across multiple backend targets.'}];
 s.appointments=[{id:'demo-event',date:shiftDay(d,1),time:'17:00',title:'Sample appointment',status:'Planned',category:'Personal'}];s.goals=[{id:'demo-goal',name:'Finish a learning project',category:'Career',status:'Planned',targetDate:shiftDay(d,30)}];
 return s;
}
