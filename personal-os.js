import {kitchenRank} from './kitchen-prefs.js?v=21.0';
// Deterministic, private intelligence. All proposed writes require explicit approval.
import {dayKey,shiftDay,validDate,uid,arrays,rupees,mins} from './core.js?v=21.0';
import {recipeCatalog} from './recipes.js?v=21.0';
import {backupHealth,bytesOf,strictState} from './vault.js?v=21.0';
import {dueItems} from './life-intelligence.js?v=21.0';
import {dailyAgenda} from './experience.js?v=21.0';
const str=x=>String(x??'').trim(),key=x=>str(x).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const main=['Breakfast','Lunch','Dinner'];
const dateRange=(d,n,today)=>{if(!validDate(d)||d<today||d>shiftDay(today,30)||![1,3,7].includes(n)||shiftDay(d,n-1)>shiftDay(today,30))throw Error('Select 1, 3 or 7 days within the next 30 days.');return Array.from({length:n},(_,i)=>shiftDay(d,i))};
export function pantryRecord(input,prior=null,today=dayKey()){
 const name=str(input.name);if(!name||name.length>100||!['Available','Low','Out'].includes(input.status))throw Error('Enter an ingredient name and stock status.');
 const quantity=str(input.quantity);if(quantity.length>100||/[\r\n]/.test(quantity))throw Error('Quantity must be a short note.');
 const expiry=str(input.expiry);if(expiry&&!validDate(expiry))throw Error('Invalid best-before date.');
 return {id:prior?.id||uid(),name,status:input.status,quantity,expiry,date:today};
}
export function ingredientsOf(recipe){return [...new Map(str(recipe?.ingredients).split(/[,;\n]+/).map(x=>x.replace(/^\s*[•-]\s*/,'').trim()).filter(x=>x.length>0&&x.length<=180).map(x=>[key(x),x])).values()]}
const ignoredWords=new Set(['cup','cups','tsp','tbsp','grams','gram','g','kg','ml','litre','litres','medium','small','large','chopped','grated','cooked','fully','soaked','diced','fresh','roasted','ground','plain','sliced','washed']);
const ingredientWords=x=>key(x).split(/\s+/).filter(w=>w&&!ignoredWords.has(w)&&!/^\d+$/.test(w));
export function ingredientMatch(a,b){const x=ingredientWords(a),y=ingredientWords(b);return x.length>0&&y.length>0&&x.join(' ')===y.join(' ')}
export function kitchenStock(s,recipe,today=dayKey()){
 const items=ingredientsOf(recipe).map(name=>{const stock=(s.pantry||[]).find(x=>ingredientMatch(name,x.name)),status=stock&&(!stock.expiry||stock.expiry>=today)?stock.status:'Unverified';return {name,status,stock:stock?.id||null}});
 return {items,available:items.filter(x=>x.status==='Available').length,missing:items.filter(x=>x.status!=='Available').length};
}
export function mealWeek(s,{start=dayKey(),days=7,preferPantry=true,quick=false,today=dayKey()}={}){
 const dates=dateRange(start,days,today),catalog=recipeCatalog(s.recipes||[]),used=new Set(),existing=new Set((s.meals||[]).filter(x=>x.status==='Planned'||x.status==='Logged').map(x=>x.date+'|'+x.meal));
 const recently=new Set((s.meals||[]).filter(x=>x.date>=shiftDay(start,-7)&&x.date<start).map(x=>x.recipeId)),rows=[];
 for(const date of dates)for(const slot of main){
  if(existing.has(date+'|'+slot))continue;
  const choices=catalog.filter(r=>r.slot===slot&&!used.has(r.id)&&kitchenRank(r,s.settings?.kitchenPrefs)!==null&&(!quick||(Number.isFinite(r.minutes)&&r.minutes<=25))).map(r=>{const k=kitchenStock(s,r,today);return {r,k,score:kitchenRank(r,s.settings?.kitchenPrefs)+(r.favorite?4:0)+(recently.has(r.id)?-3:0)+(preferPantry?8*k.available/Math.max(1,k.items.length):0)+(r.minutes?Math.max(0,40-r.minutes)/40:0)}});
  choices.sort((a,b)=>b.score-a.score||a.r.title.localeCompare(b.r.title));const x=choices[0];if(!x)continue;used.add(x.r.id);rows.push({date,slot,recipeId:x.r.id,title:x.r.title,minutes:x.r.minutes??null,available:x.k.available,ingredients:x.k.items.length});
 }
 const occupied=dates.reduce((n,d)=>n+main.filter(slot=>existing.has(d+'|'+slot)).length,0);
 return {start,days,rows,existing:occupied,unmatched:dates.length*3-rows.length-occupied};
}
export function approveMealWeek(s,plan,selection,today=dayKey()){
 const dates=new Set(dateRange(plan.start,plan.days,today)),catalog=new Map(recipeCatalog(s.recipes||[]).map(x=>[x.id,x])),already=new Set((s.meals||[]).filter(x=>['Planned','Logged'].includes(x.status)).map(x=>x.date+'|'+x.meal)),ids=new Set(selection);if(!ids.size||ids.size!==selection.length)throw Error('Select at least one meal.');
 const result=[];for(const i of ids){const x=plan.rows[i],r=catalog.get(x?.recipeId),k=x?.date+'|'+x?.slot;if(!x||!r||kitchenRank(r,s.settings?.kitchenPrefs)===null||r.slot!==x.slot||!dates.has(x.date)||!main.includes(x.slot)||already.has(k))throw Error('The meal plan changed. Generate a fresh preview.');already.add(k);result.push({id:uid(),date:x.date,meal:x.slot,name:r.title,recipeId:r.id,status:'Planned',notes:'Weekly cookbook plan'});}
 return result;
}
export function groceries(s,start=dayKey(),days=7){
 if(!validDate(start)||![1,3,7].includes(days))throw Error('Choose a valid shopping date range.');
 const end=shiftDay(start,days-1),catalog=new Map(recipeCatalog(s.recipes||[]).map(x=>[x.id,x])),out=new Map();let missingRecipes=0;
 for(const m of (s.meals||[]).filter(x=>x.status==='Planned'&&x.date>=start&&x.date<=end)){const r=catalog.get(m.recipeId);if(!r){missingRecipes++;continue}for(const item of kitchenStock(s,r).items){const k=ingredientWords(item.name).join(' ');if(!k)continue;const old=out.get(k);if(old)old.meals++;else out.set(k,{...item,meals:1})}}
 return {items:[...out.values()].sort((a,b)=>(a.status==='Available')-(b.status==='Available')||a.name.localeCompare(b.name)),missingRecipes};
}
export function relevantMemory(s,q){
 const terms=[...new Set(key(q).split(' ').filter(w=>w.length>=3&&!['what','about','have','show','remember','memory','memories','saved','please','tell','does','with'].includes(w)))];
 return (s.memory||[]).map(m=>({m,score:terms.reduce((n,w)=>n+(key(m.title).split(' ').includes(w)?4:0)+(key(m.notes).split(' ').includes(w)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(b.m.date).localeCompare(String(a.m.date))).slice(0,6).map(x=>x.m);
}
export function memoryAnswer(s,q){
 if(!/^(?:what (?:do you|did i) remember|recall|search (?:my )?memor(?:y|ies)|find (?:my )?memor(?:y|ies)|my saved preferences)\b/i.test(q))return null;
 const specific=str(q).replace(/^(?:what (?:do you|did i) remember|recall|search (?:my )?memor(?:y|ies)|find (?:my )?memor(?:y|ies)|my saved preferences)\s*(?:about|:)?\s*/i,'').replace(/[?!]+$/,'');
 const rows=specific?relevantMemory(s,specific):(s.memory||[]).slice(-6).reverse();
 return {title:'Your saved memory',text:rows.length?rows.map(x=>'• '+str(x.title)+': '+str(x.notes)).join('\n'):'No matching memories. Save an explicit preference in Life Hub; I do not infer facts from missing records.',source:'Verified local records',recordRefs:rows.map(x=>({kind:'memory',id:x.id,title:x.title,label:'Saved memory'}))};
}
export function lifePlan(s,{date=dayKey(),areas=['Office','Learning','Fitness','Care','Money','Personal'],today=dayKey()}={}){
 if(!validDate(date)||date<today||date>shiftDay(today,30))throw Error('Choose a date within the next 30 days.');
 const a=dailyAgenda(s,date),has=new Set(a.items.map(x=>key(x.title))),categories=new Set((s.tasks||[]).filter(t=>t.date===date&&t.status!=='done').map(t=>t.category)),proposals=[];
 const add=(area,title,minutes,why)=>{if(areas.includes(area)&&!has.has(key(title))&&!categories.has(area))proposals.push({title,category:area,minutes,reason:why,date,priority:'Medium',status:'todo',time:''})};
 const weekday=[1,2,3,4,5].includes(new Date(date+'T12:00:00').getDay());if(weekday)add('Office','Review work priorities',10,'Weekday planning suggestion. Confirm your work schedule.');
 const career=(s.career||[]).find(x=>x.status!=='Complete'&&x.title)|| (s.milestones||[]).find(x=>x.status!=='complete'&&x.title);
 const due=(s.flashcards||[]).filter(x=>!validDate(x.nextReview)||x.nextReview<=date).length;
 add('Learning',due?'Review due flashcards':career?'Practice: '+str(career.title).slice(0,150):'Choose one learning topic',25,due?due+' flashcards are due.':career?'Based on your recorded career or learning milestone.':'No active learning milestone recorded.');
 if(s.settings?.scopeWellbeing!==false){const count=(s.workouts||[]).filter(x=>x.date>=shiftDay(date,-7)&&x.date<date).length;add('Fitness',count?'Plan a comfortable movement session':'Try a comfortable beginner movement session',20,count?'Review recovery and choose a suitable effort.':'No workout recorded in the preceding 7 days. Start gently if appropriate.');add('Care','Review personal care routine',10,(s.products||[]).length?'Review your recorded products and usage.':'Choose a simple routine; no treatment is prescribed.')}
 if(s.settings?.scopeFinance!==false)add('Money','Review payment inbox',10,'Reconcile actual expenses, not estimated transactions.');
 if(s.settings?.scopeWellbeing!==false&&!(s.meals||[]).some(x=>x.date===date&&['Planned','Logged'].includes(x.status)))add('Personal','Choose breakfast, lunch and dinner',10,'No meals planned or logged for this date. Use the cookbook or kitchen planner.');
 add('Personal','Prepare tomorrow and review records',10,'Review outstanding items and choose tomorrow’s priorities.');
 return {date,proposals,existing:a.items.length,minutes:proposals.reduce((n,x)=>n+x.minutes,0)};
}
export function approveLifePlan(s,plan,indices,today=dayKey()){
 if(!validDate(plan.date)||plan.date<today||plan.date>shiftDay(today,30))throw Error('Plan date is stale.');
 const unique=new Set(indices),existing=new Set(dailyAgenda(s,plan.date).items.map(x=>key(x.title)));if(!unique.size||unique.size!==indices.length)throw Error('Select at least one task.');
 return [...unique].map(i=>{const p=plan.proposals[i];if(!p||p.date!==plan.date||existing.has(key(p.title)))throw Error('Plan changed; refresh preview.');existing.add(key(p.title));return {id:uid(),title:p.title,date:p.date,time:'',minutes:p.minutes,priority:'Medium',category:p.category,status:'todo',notes:p.reason}})
}
export function planIntelligence(s,q,today=dayKey()){
 if(!/^(?:plan (?:my |the )?(?:entire )?(?:day|tomorrow|today)|(?:create|build|suggest) (?:a |my )?(?:daily|life) plan)\b/i.test(q))return null;
 const date=/\btomorrow\b/i.test(q)?shiftDay(today,1):today,p=lifePlan(s,{date,today});
 return {title:'Your next-day priorities',text:(p.existing?p.existing+' existing agenda items will stay unchanged.\n':'')+(p.proposals.length?p.proposals.map(x=>'• '+x.title+' · '+mins(x.minutes)+' — '+x.reason).join('\n'):'No additional suggestions based on your selected areas.')+'\n\nOpen Life plan to review and approve tasks; then use Smart time planner to schedule them. Nothing has been written.',source:'Verified local records',queryContext:{kind:'life-plan',date}};
}
export function lifeSignals(s,today=dayKey()){
 const d=dueItems(s,today,7),w=shiftDay(today,-6);
 return {overdue:d.filter(x=>x.overdue).length,due:d.filter(x=>!x.overdue).length,study:(s.study||[]).filter(x=>x.date>=w&&x.date<=today).reduce((n,x)=>n+(Number.isFinite(x.minutes)?x.minutes:0),0),training:(s.workouts||[]).filter(x=>x.date>=w&&x.date<=today).length,products:(s.products||[]).filter(x=>validDate(x.expiry)&&x.expiry<=shiftDay(today,30)).length,pantry:(s.pantry||[]).filter(x=>x.status!=='Available'||validDate(x.expiry)&&x.expiry<today).length};
}
export function checkWorkspace(saved,expected,revision,meta){
 if(!saved||saved.locked||!saved.state)throw Error('Saved workspace is not unlocked.');
 if(saved.meta.revision!==revision||meta.revision!==revision)throw Error('Workspace revision changed; reopen before checking.');
 const live=strictState(expected),disk=strictState(saved.state);
 if(JSON.stringify(live)!==JSON.stringify(disk))throw Error('Stored records differ from the current workspace. Do not reset; export or recover your last verified copy.');
 const dup=[];for(const k of arrays){const seen=new Set();for(const x of disk[k]){if(seen.has(x.id)){dup.push(k);break}seen.add(x.id)}}
 return {revision,bytes:bytesOf(disk),records:arrays.reduce((n,k)=>n+disk[k].length,0),duplicates:dup,history:saved.history?.length||0,backup:backupHealth(meta)};
}
export function categoryHint(s,description){
 const clean=key(description),history=(s.transactions||[]).filter(x=>x.type==='expense'&&key(x.description)===clean&&str(x.category));if(clean&&history.length){const cats=[...new Set(history.map(x=>str(x.category)))];if(cats.length===1)return {category:cats[0],reason:'Same description in reviewed expenses'};}
 for(const [category,re] of [['Food',/\b(restaurant|cafe|coffee|swiggy|zomato|hotel|pizza|bakery)\b/],['Groceries',/\b(grocery|groceries|vegetables|supermarket|milk|provisions)\b/],['Transport',/\b(petrol|fuel|parking|metro|bus|toll)\b/],['Utilities',/\b(electricity|broadband|water bill|recharge)\b/],['Personal care',/\b(salon|barber|shampoo|cleanser)\b/]])if(re.test(clean))return {category,reason:'Merchant/description keyword'};
 return {category:'Other',reason:'No clear match'};
}
export function safeDescription(value){return str(value).replace(/\b(?:gsk_|sk-)[a-z0-9_-]+/gi,'[removed]').replace(/\b\d{6,}\b/g,'[number removed]').replace(/\b[\w.+-]+@[\w.-]+\b/g,'[identifier removed]').slice(0,160)}
export function csvRows(raw){if(typeof raw!=='string'||raw.length>150000)throw Error('Paste a CSV below 150 KB.');const rows=[];let row=[],cell='',quoted=false,closed=false;for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){cell+='"';i++}else if(c==='"'){quoted=false;closed=true}else cell+=c;continue}if(c==='"'){if(cell||closed)throw Error('Invalid CSV quotes.');quoted=true;continue}if(c===','||c==='\n'||c==='\r'){row.push(cell.trim());cell='';closed=false;if(c!==','){if(c==='\r'&&raw[i+1]==='\n')i++;if(row.some(Boolean))rows.push(row);row=[]}continue}if(closed&&!/\s/.test(c))throw Error('Invalid CSV after quote.');if(!closed)cell+=c;}if(quoted)throw Error('Unclosed CSV quote.');row.push(cell.trim());if(row.some(Boolean))rows.push(row);if(rows.length<2||rows.length>201)throw Error('Use one header and 1–200 rows.');return rows}
const sha=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function statementPreview(s,raw,today=dayKey()){
 const [header,...rows]=csvRows(raw.replace(/^\uFEFF/,'')),cols=header.map(x=>x.toLowerCase());if(cols.length!==new Set(cols).size||!['date','amount','direction','description'].every(x=>cols.includes(x))||cols.some(x=>!['date','amount','direction','description','reference'].includes(x)))throw Error('Required CSV header: date,amount,direction,description,reference (reference optional).');
 const used=new Set((s.transactions||[]).map(x=>x.id)),seen=new Set(),out=[];
 for(let i=0;i<rows.length;i++){try{const r=rows[i];if(r.length!==cols.length)throw Error('Column count does not match header.');const d=Object.fromEntries(cols.map((c,j)=>[c,r[j]]));if(!validDate(d.date)||d.date>today||d.direction.toLowerCase()!=='debit'||!/^\d+(?:\.\d{1,2})?$/.test(d.amount))throw Error('Only completed debit rows with ISO date and positive INR amount are supported.');const [a,b='']=d.amount.split('.'),amount=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(amount)||amount<=0||amount>1000000000)throw Error('Amount out of range.');if(/\b(?:pending|failed|reversed|refund|OTP|PIN|password)\b/i.test(d.description))throw Error('Not a confirmed completed debit.');const description=safeDescription(d.description)||'Bank debit',reference=/^\d{12}$/.test(d.reference||''),id=reference?'upi-'+await sha('rrn:'+d.reference):'statement-'+await sha([d.date,amount,key(d.description),d.reference||''].join('|')),duplicate=used.has(id)||seen.has(id),possible=!duplicate&&((s.transactions||[]).some(t=>t.date===d.date&&t.amount===amount&&['expense','emi','transfer','saving','investment','payback'].includes(t.type))||out.some(t=>!t.error&&!t.duplicate&&t.date===d.date&&t.amount===amount));seen.add(id);out.push({index:i,id,date:d.date,amount,description,reference,duplicate,possible,dateSource:'CSV debit · verify',source:'statement',hint:categoryHint(s,description)})}catch(err){out.push({index:i,error:err.message})}}
 return out;
}
// Standard calendar file with opt-in alarms. No background server or web push required.
// Titles only if explicitly requested; no notes, money values or other records exported.
export function taskAlertCalendar(s,{today=dayKey(),lead=10,includeTitles=false,now=new Date()}={}){
 if(![0,5,10,15,30].includes(lead)||!validDate(today))throw Error('Choose a supported reminder lead time.');
 const end=shiftDay(today,6),stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),escape=x=>str(x).replace(/\\/g,'\\\\').replace(/[\r\n]+/g,' ').replace(/[,;]/g,m=>'\\'+m);
 const events=[...(s.tasks||[]).filter(x=>x.status!=='done'),...(s.appointments||[]).filter(x=>x.status==='Planned')].filter(x=>validDate(x.date)&&x.date>=today&&x.date<=end&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time||'')&&x.title);
 const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Life OS//Private reminders//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const x of events){const title=includeTitles?escape(x.title).slice(0,240):'Life OS reminder';rows.push('BEGIN:VEVENT','UID:alert-'+String(x.id).replace(/[^a-z0-9_-]/gi,'').slice(0,100)+'@life-os.local','DTSTAMP:'+stamp,'DTSTART:'+x.date.replaceAll('-','')+'T'+x.time.replace(':','')+'00','DURATION:PT'+Math.max(1,Math.min(1440,Math.round(Number(x.minutes)||25)))+'M','SUMMARY:'+title,'BEGIN:VALARM','TRIGGER:-PT'+lead+'M','ACTION:DISPLAY','DESCRIPTION:Open Life OS','END:VALARM','END:VEVENT')}
 const enc=new TextEncoder();const fold=line=>{let out='',part='';for(const ch of line){if(enc.encode(part+ch).length>75){out+=part+'\r\n';part=' '+ch}else part+=ch}return out+part};return {count:events.length,text:[...rows,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n'};
}
