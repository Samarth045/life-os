import {dayKey,shiftDay,validDate,uid,rupees} from './core.js?v=21.0';
export const LIFE_MODEL='Qwen2.5-1.5B-Instruct-q4f32_1-MLC';
export const ROUTES=['today','plan','insights','learn','health','money','care','ai','life','studio','vault','more'];
export function routeIntent(q){return /\b(analy[sz]e|analysis|review|trends?|compare|progress|audit|briefing)\b/i.test(q)?'analysis':/\b(explain|handbook|what is|how does|define)\b/i.test(q)?'knowledge':'assistant'}
const latest=(a)=>[...(a||[])].sort((x,y)=>String(y.date).localeCompare(String(x.date)));
const present=x=>Number.isFinite(x);
export function lifeSnapshot(s,d=dayKey()){
 const tasks=(s.tasks||[]).filter(t=>t.date===d),open=tasks.filter(t=>t.status!=='done').sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
 const bike=latest(s.bikeLogs).filter(x=>validDate(x.date)&&x.date<=d),device=latest(s.deviceLogs).filter(x=>validDate(x.date)&&x.date<=d),month=bike.filter(x=>x.date?.slice(0,7)===d.slice(0,7));
 return {tasks:tasks.length,done:tasks.length-open.length,next:open[0]||null,inbox:(s.inbox||[]).filter(x=>x.status!=='Done'),device:device.find(x=>x.date===d)||null,latestDevice:device[0]||null,bikeCost:month.reduce((n,x)=>n+(present(x.cost)?x.cost:0),0),bikeCount:month.length,bikeOdo:bike.find(x=>present(x.odometer))?.odometer??null,serviceDate:bike.find(x=>validDate(x.nextServiceDate))?.nextServiceDate||null};
}
export function parseDeviceImport(raw,today=dayKey()){
 if(raw?.format!=='life-os-device-v1'||!Array.isArray(raw.days)||!raw.days.length||raw.days.length>3660)throw Error('Expected a life-os-device-v1 JSON file with 1–3660 daily records.');
 const limits={steps:200000,distanceKm:200,activeMinutes:1440,sleepHours:24},seen=new Set();
 return raw.days.map(x=>{if(!x||!validDate(x.date)||x.date>today||seen.has(x.date))throw Error('Each record must have a unique valid date on or before today.');seen.add(x.date);
 const row={id:uid(),date:x.date,source:'Imported device summary',notes:''};
 for(const [k,max] of Object.entries(limits)){const v=x[k];if(v===undefined||v===null){row[k]=null;continue}if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max||(k==='steps'&&!Number.isInteger(v)))throw Error('Invalid '+k+' on '+x.date);row[k]=v}
 if(!Object.keys(limits).some(k=>present(row[k])))throw Error('No measurements on '+x.date);return row});
}
export function mergeDeviceDays(existing,incoming){const dates=new Set(existing.map(x=>x.date));return [...existing,...incoming.filter(x=>{if(dates.has(x.date))return false;dates.add(x.date);return true})]}
export function memoryContext(s,q){const tokens=x=>String(x||'').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[],words=[...new Set(tokens(q))].filter(w=>!['what','about','with','have','remember','memory','please','show','tell'].includes(w));return (s.memory||[]).map(x=>({x,score:words.reduce((n,w)=>n+(tokens(x.title).includes(w)?4:0)+(tokens(x.notes).includes(w)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(b.x.date).localeCompare(String(a.x.date))).slice(0,4).map(({x})=>String(x.title).slice(0,160)+': '+String(x.notes||'').slice(0,240)).join('\n')}
export function lifeAnswer(s,q,d=dayKey()){
 const v=lifeSnapshot(s,d),str=String(q).trim(),source='Verified local records',reply=(title,text)=>({title,text,source});
 const remember=str.match(/^remember\s*:\s*(.+)/is);if(remember)return {...reply('Review memory','Save this as an explicit assistant memory? You can edit or remove it in Life Hub.'),draft:{kind:'memory',record:{id:uid(),date:d,title:remember[1].slice(0,90),notes:remember[1].slice(0,2000)}}};
 const capture=str.match(/^(?:capture|inbox)\s*:\s*(.+)/is);if(capture)return {...reply('Capture to inbox','Review this item before adding it to your inbox.'),draft:{kind:'inbox',record:{id:uid(),date:d,title:capture[1].slice(0,200),status:'Open',notes:''}}};
 if(/^(what('?s| is) next|next task|my day briefing|today briefing)$/i.test(str))return reply('Today briefing', v.tasks? v.done+' of '+v.tasks+' tasks completed. '+(v.next?'Next: '+v.next.title+(v.next.time?' at '+v.next.time:'')+'.':'No open scheduled tasks.')+' '+v.inbox.length+' inbox items open.':'No tasks scheduled today. '+v.inbox.length+' inbox items open. Add a task or ask me to plan your day.');
 if(/\b(bike|odometer|petrol|fuel|vehicle|service due)\b/i.test(str)&&!/^add |^log /i.test(str))return reply('Bike overview',v.bikeCount?'This month: '+rupees(v.bikeCost)+' from '+v.bikeCount+' recorded entries. '+(v.bikeOdo!==null?'Last known odometer: '+v.bikeOdo+' km. ':'')+(v.serviceDate?'Next recorded service date: '+v.serviceDate+'.':'No next service date recorded.'):'No bike expenses or service records this month. Add them in Life Hub.');
 if(/\b(steps|device activity|iphone activity|distance walked)\b/i.test(str))return reply('Device activity',v.device?['steps','distanceKm','activeMinutes','sleepHours'].filter(k=>present(v.device[k])).map(k=>({steps:'Steps',distanceKm:'Distance (km)',activeMinutes:'Active minutes',sleepHours:'Sleep hours'}[k])+': '+v.device[k]).join('\n')+'\nSource: '+(v.device.source||'Manual'):'No device summary recorded today. Import an aggregate summary or add it manually. No automatic sensor monitoring.');
 if(/^(what do you remember|show memories|my memories)$/i.test(str))return reply('Saved memories',(s.memory||[]).length?(s.memory||[]).slice(0,10).map(x=>'• '+x.title+': '+x.notes).join('\n'):'No explicit memories saved. Say “Remember: …” to create a reviewable memory.');
 if(/^(my inbox|show inbox|review inbox)$/i.test(str))return reply('Inbox',v.inbox.length?v.inbox.slice(0,10).map(x=>'• '+x.title).join('\n'):'Your inbox is empty.');
 return null;
}
const icsText=x=>String(x||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
export function calendarICS(tasks,today=dayKey(),now=new Date()){
 const end=shiftDay(today,6),stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Life OS//Private Planner//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const t of tasks.filter(t=>validDate(t.date)&&t.date>=today&&t.date<=end&&t.status!=='done'&&t.title)){
 const d=t.date.replace(/-/g,''),id=String(t.id||uid()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,100);rows.push('BEGIN:VEVENT','UID:'+id+'@life-os.local','DTSTAMP:'+stamp);
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time||'')){rows.push('DTSTART:'+d+'T'+t.time.replace(':','')+'00','DURATION:PT'+Math.min(1440,Math.max(1,Math.round(Number(t.minutes)||25)))+'M')}
 else rows.push('DTSTART;VALUE=DATE:'+d);
 rows.push('SUMMARY:'+icsText(t.title).slice(0,500),'END:VEVENT');
 }const enc=new TextEncoder();const fold=line=>{let out='',part='';for(const ch of line){if(enc.encode(part+ch).length>75){out+=part+'\r\n';part=' '+ch}else part+=ch}return out+part};return rows.map(fold).join('\r\n')+'\r\nEND:VCALENDAR\r\n';
}
