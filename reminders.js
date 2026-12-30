import {mealCoverage} from './recipes.js?v=16.1';
import {dayKey,shiftDay,validDate,scheduledRoutines,normalizeReminder,REVIEW_KEYS} from './core.js?v=16.1';
const num=x=>typeof x==='number'&&Number.isFinite(x);
export const REVIEW_ITEMS=[
 ['plan','Today’s plan','calendar','Open task or routine'],
 ['water','Water intake','health','No hydration entry'],
 ['wellbeing','Daily check-in','moon','No wellbeing entry'],
 ['payments','Payments','money','Review PhonePe, bank alerts and cash'],
 ['study','Study record','learn','No study entry'],
 ['training','Workout record','dumbbell','No workout entry'],
 ['meals','Meal diary','care','No logged meal'],
 ['care','Personal care','care','No care entry'],
 ['journal','Journal','book','No journal note']
];
export function reviewStatus(s,date=dayKey()){
 if(!validDate(date))throw Error('Invalid review date.');
 const prefs=normalizeReminder(s.settings?.reminder);
 const check=(k,p=()=>true)=>(s[k]||[]).filter(r=>r.date===date&&p(r)).length;
 const open=(s.tasks||[]).filter(t=>t.date===date&&t.status!=='done').length+scheduledRoutines(s,date).filter(r=>!s.checkins[date]?.[r.id]).length+(s.appointments||[]).filter(a=>a.date===date&&!['Complete','Cancelled'].includes(a.status)).length;
 const coverage=mealCoverage(s.meals,date);const counts={water:check('hydration',r=>num(r.ml)&&r.ml>0),wellbeing:check('wellbeing',r=>num(r.sleepHours)||num(r.energy)||!!r.mood||!!String(r.notes||'').trim()),payments:check('transactions'),study:check('study',r=>num(r.minutes)&&r.minutes>0),training:check('workouts'),meals:coverage.logged,care:check('care'),journal:check('journal')};
 const rows=REVIEW_ITEMS.filter(x=>prefs.keys.includes(x[0])).map(([key,title,icon,empty])=>{
  const reviewed=(s.dailyReviews||[]).some(r=>r.date===date&&r.key===key&&r.status==='reviewed');
  const count=key==='plan'?open:counts[key]||0,complete=key==='payments'?false:key==='plan'?open===0:key==='meals'?coverage.missing.length===0:count>0;
  return {key,title,icon,count,reviewed,complete,needs:!complete&&!reviewed,detail:reviewed?'Reviewed · no additional entry required':key==='plan'?(open?open+' open planned item'+(open===1?'':'s'):'No open planned items'):key==='meals'?(coverage.missing.length?'Review '+coverage.missing.join(', ')+' · '+count+' logged':'Breakfast, lunch and dinner recorded'):key==='payments'?count+' ledger '+(count===1?'entry':'entries')+' · confirm nothing was missed':count?count+' recorded '+(count===1?'entry':'entries'):empty};
 });
 return {date,rows,missing:rows.filter(x=>x.needs).length,total:rows.length};
}
export function reviewMark(s,date,key,now=dayKey()){
 if(!validDate(date)||date>now||!REVIEW_KEYS.includes(key))throw Error('Invalid review item.');
 return {id:'night:'+date+':'+key,date,key,status:'reviewed'};
}
export function dueReview(s,now=new Date()){
 const p=normalizeReminder(s.settings?.reminder);if(!p.enabled||!p.keys.length||!p.startDate)return null;
 const d=dayKey(now),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const date=clock>=p.time?d:shiftDay(d,-1);
 if(date<p.startDate)return null;
 const r=reviewStatus(s,date);return r.missing?r:null;
}
export function reviewCalendar(time,{now=new Date()}={}){
 if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Choose a valid alert time.');
 let date=dayKey(now);const clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');if(clock>=time)date=shiftDay(date,1);
 const start=date.replaceAll('-','')+'T'+time.replace(':','')+'00';
 const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 // Floating local time makes the reminder follow the device's calendar time zone. Includes no private tracker data.
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Life OS//Evening Review//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:lifeos-evening-review@lifeos.local','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Life OS evening review','DESCRIPTION:Open Life OS and review your daily records.','URL:https://samarth045.github.io/life-os/#today','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Life OS evening review','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
