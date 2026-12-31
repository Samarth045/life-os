import {dayKey,validDate,uid} from './core.js?v=19.4';
const clean=s=>String(s??'').trim();
const LIMIT=200,MAX=1000000000; // integer paise, INR 10 million per import entry
const money=/(?:INR|Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)(?![\d.])/gi;
const outgoing=/\b(?:debited|you (?:paid|sent)|paid from|sent from)\b/i;
const reject=/\b(?:OTP|one.time password|UPI PIN|pending|failed|declined|unsuccessful|reversed|reversal|refund(?:ed)?|collect request|payment request|request to pay|scheduled|mandate)\b/i;
const upi=/\b(?:UPI|PhonePe)\b/i;
const reference=/\b(?:(?:UPI\s*)?(?:ref(?:erence)?(?:\s*(?:no\.?|number))?|RRN|UTR|txn\s*id))\s*[:#-]?\s*(\d{12})\b/i;
const toPaise=s=>{if(s.includes(',')&&!/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(s))return null;const raw=s.replaceAll(',','');if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return null;const [a,b='']=raw.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));return Number.isSafeInteger(n)&&n>0&&n<=MAX?n:null};
async function digest(s){const x=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(x)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function smsDate(body,fallback,today){
 const m=body.match(/\bon\s+(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})\b/i);
 if(m){const date=(m[3].length===2?'20'+m[3]:m[3])+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');if(!validDate(date)||date>today)throw Error('Invalid or future SMS date.');return {date,dateSource:'SMS date'}}
 const iso=body.match(/\bon\s+(\d{4}-\d{2}-\d{2})\b/i);if(iso){if(!validDate(iso[1])||iso[1]>today)throw Error('Invalid or future SMS date.');return {date:iso[1],dateSource:'SMS date'}}
 return {date:fallback,dateSource:'Receipt/review date · verify'};
}
// SMS text is never persisted. Only the approved, sanitized ledger record is saved.
export async function parsePaymentLine(line,fallback,today=dayKey()){
 if(!validDate(fallback)||fallback>today)throw Error('Choose a valid receipt date.');
 let body=clean(line);if(body.length>1500)throw Error('Message exceeds length limit.');
 const prefix=body.match(/^(\d{4}-\d{2}-\d{2})\s*\|\s*/);
 if(prefix){fallback=prefix[1];body=body.slice(prefix[0].length);if(!validDate(fallback)||fallback>today)throw Error('Invalid capture date.')}
 if(!upi.test(body)||!outgoing.test(body)||reject.test(body)||/\b(?:paid to you|sent to you|credited to your|you received)\b/i.test(body))throw Error('Not a supported completed outgoing UPI message.');
 // Do not treat a credit or a balance-only message as a payment. Only money adjacent to debit/paid/sent is accepted.
 const matches=[...body.matchAll(money)].filter(m=>{const pre=body.slice(Math.max(0,m.index-38),m.index),post=body.slice(m.index+m[0].length,m.index+m[0].length+38);return /\b(?:debited(?:\s+by)?|paid|sent|payment of)\s*[:=-]?\s*$/i.test(pre)||/^\s*(?:has been |was )?(?:debited|paid|sent)\b/i.test(post)});
 const amounts=[...new Set(matches.map(m=>toPaise(m[1])))];if(amounts.length!==1||amounts[0]===null)throw Error('Unable to identify one unambiguous debit amount.');
 const {date,dateSource}=smsDate(body,fallback,today),ref=body.match(reference)?.[1];
 const id='upi-'+await digest(ref?'rrn:'+ref:'sms:'+body.toLowerCase().replace(/\s+/g,' ').trim());
 return {id,amount:amounts[0],date,dateSource,reference:!!ref,description:'UPI payment'};
}
export async function paymentPreview(s,text,fallback,today=dayKey()){
 if(typeof text!=='string'||text.length>150000)throw Error('Use up to 150 KB of payment messages.');
 const lines=text.split(/\r?\n/).map(clean).filter(Boolean);if(!lines.length||lines.length>LIMIT)throw Error('Paste 1–200 messages, one per line.');
 const existing=new Set((s.transactions||[]).map(t=>t.id)),seen=new Set(),items=[];
 for(let i=0;i<lines.length;i++){
  try{const x=await parsePaymentLine(lines[i],fallback,today);const duplicate=existing.has(x.id)||seen.has(x.id);const possible=!duplicate&&(s.transactions||[]).some(t=>t.date===x.date&&t.amount===x.amount&&['expense','emi','transfer','investment','saving','payback'].includes(t.type));items.push({...x,index:i,duplicate,possible});seen.add(x.id)}
  catch(err){items.push({index:i,error:err.message})}
 }
 return items;
}
export function approvePayments(s,items,choices,today=dayKey()){
 const used=new Set((s.transactions||[]).map(t=>t.id)),selected=[],accounts=new Set((s.accounts||[]).map(a=>a.id)),seen=new Set();
 for(const c of choices){
  const x=items.find(r=>r.index===c.index);if(!x||x.error||x.duplicate||used.has(x.id)||seen.has(x.id))throw Error('Duplicate or invalid payment. Review the preview again.');
  const type=c.type,date=c.date,account=clean(c.account),to=clean(c.to),category=clean(c.category),description=clean(c.description);
  if(!['expense','emi','transfer','saving','investment','payback'].includes(type)||!validDate(date)||date>today||!category||category.length>80||description.length>160||account&&!accounts.has(account)||to&&!accounts.has(to))throw Error('Review each selected payment’s date, type, category, and account.');
  if(type==='transfer'&&(!account||!to||to===account))throw Error('Transfers require two different existing accounts.');
  const possible=(s.transactions||[]).some(t=>t.date===date&&t.amount===x.amount&&['expense','emi','transfer','investment','saving','payback'].includes(t.type));
  if((x.possible||possible)&&!c.allowDuplicate)throw Error('Confirm any possible duplicate before saving.');
  if(!Number.isSafeInteger(x.amount)||x.amount<=0||x.amount>MAX)throw Error('Invalid payment amount.');
  selected.push({id:x.id,date,type,amount:x.amount,description:description||'UPI payment',category,account,to:type==='transfer'?to:'',notes:x.source==='statement'?'Reviewed bank statement debit':'Reviewed bank UPI alert',source:x.source==='statement'?'bank-statement':'upi-alert',sourceReference:!!x.reference});
  seen.add(x.id);
 }
 if(!selected.length)throw Error('Select at least one valid payment.');
 return selected;
}
export const PAYMENT_SAMPLE='2026-12-29 | INR 235.40 debited from A/c XX1234 on 29/12/2026 via UPI. Ref 123456789012.\n2026-12-29 | You paid Rs. 89.50 via UPI Ref 123456789013.\n2026-12-29 | UPI payment of INR 50.00 failed.';
