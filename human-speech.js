// Prepare a natural, bounded spoken rendering of existing text. This is not a
// new analysis and never invents tracker facts. Only the approved script leaves
// the device, never a tracker object, raw attachment, or conversation history.
import {speechPlan,SPEECH_MAX_CHARS} from './speech-audio.js?v=21.2';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthPattern='Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec';
const abbrev={AWS:'A W S',SRE:'S R E',API:'A P I',APIs:'A P I s',UPI:'U P I',EMI:'E M I',EMIs:'E M I s',SIP:'S I P',GPU:'G P U',CPU:'C P U',EC2:'E C two',S3:'S three',EBS:'E B S',VPC:'V P C',IAM:'I A M',SQL:'S Q L',MFA:'M F A',PIN:'pin',URL:'U R L',FinOps:'Fin Ops',FAQ:'F A Q',OCR:'O C R'};
const money=(match,sign,amount)=>{
 const [whole,frac='']=amount.replace(/,/g,'').split('.');
 if(frac.length>2)return match; // preserve exceptional precision without rounding
 const rupees=whole.replace(/^0+(?=\d)/,'')||'0',paise=(frac+'00').slice(0,2);
 return (sign?'minus ':'')+rupees+(rupees==='1'?' rupee':' rupees')+(Number(paise)?' and '+Number(paise)+(Number(paise)===1?' paisa':' paise'):'');
};
export function humanSpeechText(value){
 let t=String(value??'').replace(/\r\n?/g,'\n').replace(/\[([^\]\n]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/^\s{0,3}#{1,6}\s+/gm,'').replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/gm,'').replace(/\*\*|__|`{1,3}/g,'').trim();
 // Preserve precise paise, and read the unit rather than the currency glyph.
 t=t.replace(/(-?)₹\s*(\d[\d,]*(?:\.\d+)?)(?!\d|\.\d)/g,money);
 t=t.replace(new RegExp('\\b(\\d{1,2}) ('+monthPattern+') (\\d{4})\\b','g'),(_,d,m,y)=>d+' '+MONTHS.find(x=>x.startsWith(m))+' '+y);
 t=t.replace(/(\b\d{1,2} [A-Za-z]+ \d{4})\s+[–—]\s+(\d{1,2} [A-Za-z]+ \d{4}\b)/g,'$1 to $2');
 t=t.replace(/\b(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g,(_,y,m,d)=>Number(d)+' '+MONTHS[Number(m)-1]+' '+y);
 t=t.replace(/\b(\d+)\/(\d+) (days?|tasks?|sessions?|workouts?|entries|routines?)\b/gi,'$1 out of $2 $3');
 // Use spoken units only after a numeric value; preserve unknown identifiers.
 t=t.replace(/(\d)\s*%/g,'$1 percent').replace(/(\d)\s*kg\b/gi,'$1 kilograms').replace(/(\d)\s*ml\b/gi,'$1 millilitres').replace(/(\d)\s*km\b/gi,'$1 kilometres').replace(/(\d)h(?=\s|$|[.,;])/g,'$1 hours');
 t=t.replace(/\b(AWS|SRE|APIs?|UPI|EMIs?|SIP|GPU|CPU|EC2|S3|EBS|VPC|IAM|SQL|MFA|PIN|URL|FinOps|FAQ|OCR)\b/g,x=>abbrev[x]||x);
 // Natural breaks, not raw dashboard formatting. Do not alter minus signs or negative values.
 t=t.replace(/\s+(?:·|—|–)\s+/g,', ').replace(/\s*\n+\s*/g,'. ').replace(/([.!?])[.]+/g,'$1').replace(/([.!?])\s*[;,]\s*/g,'$1 ').replace(/\s+/g,' ').trim();
 t=t.replace(/\bRecorded expenses:\s*/gi,'Your recorded expenses are ').replace(/\bRecorded income:\s*/gi,'Your recorded income is ').replace(/\bStudy time:\s*/gi,'Study time is ').replace(/\bLogged hydration today:\s*/gi,'Today, you logged ').replace(/\bNext open task:\s*/gi,'Your next open task is ');
 return t;
}
export function humanSpeechPreview(value,limit=SPEECH_MAX_CHARS){
 const text=humanSpeechText(value);if(!text)return {text:'',truncated:false};
 const max=Math.min(SPEECH_MAX_CHARS,Math.max(80,limit));
 if(text.length<=max){try{speechPlan(text);return {text,truncated:false}}catch{}}
 // Favor complete sentences, never leave a spoken ellipsis or mid-word cut.
 let cut=text.slice(0,max-1),end=-1;
 for(const m of cut.matchAll(/[.!?](?=\s|$)/g))if(m.index>=Math.floor(max*.35))end=m.index+1;
 if(end>0)cut=cut.slice(0,end);else{const space=cut.lastIndexOf(' ');if(space>0)cut=cut.slice(0,space);cut=cut.replace(/[,;:–—\s]+$/,'')+'.'}
 while(cut){try{speechPlan(cut);break}catch{const i=cut.lastIndexOf(' ');cut=i>0?cut.slice(0,i).replace(/[,:;]+$/,'')+'.':''}}
 const ending=' The rest is in your chat.';if(cut.length+ending.length<=max){try{speechPlan(cut+ending);cut+=ending}catch{}}
 return {text:cut,truncated:true};
}
// Session approval cannot authorize secrets or long identifiers automatically.
// This is conservative pattern matching, not a comprehensive PII detector.
export function privateVoiceEligible(value){
 const s=String(value??'');
 return !!s.trim()&&!/gsk_[\w-]{10,}|sk-[\w-]{10,}|\b(?:password|passphrase|secret|api[ _-]?key|access[ _-]?token|bearer|private[ _-]?key|recovery[ _-]?code|aadhaar|aadhar|account number|card number|cvv|otp|pan number)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\d[ -]?){10,}\b/i.test(s);
}
export function autoHumanVoice(message,{approved=false,available=false}={}){
 return Boolean(approved&&available&&message?.text&&privateVoiceEligible(message.text));
}
// Gentle playback level and boundary trimming, with preserved breaths and pitch.
// Never synthesize or distort a voice; this only removes long empty WAV margins.
export function conditionSpeechBuffer(ctx,buffer){
 if(!ctx?.createBuffer||!buffer?.getChannelData||!Number.isFinite(buffer.sampleRate)||!Number.isInteger(buffer.length)||buffer.length<100||!buffer.numberOfChannels)return buffer;
 const n=buffer.length,rate=buffer.sampleRate,channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
 let peak=0;for(const a of channels)for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(a[i]));
 if(!Number.isFinite(peak)||peak<.005)return buffer;
 const threshold=Math.max(.0015,peak*.018);let first=n,last=0,ss=0,count=0;
 for(let i=0;i<n;i++){let v=0;for(const a of channels)v=Math.max(v,Math.abs(a[i]));if(v>=threshold){first=Math.min(first,i);last=i;ss+=v*v;count++}}
 if(!count)return buffer;
 const lead=Math.round(rate*.09),tail=Math.round(rate*.13),start=first>rate*.25?Math.max(0,first-lead):0,end=n-1-last>rate*.30?Math.min(n,last+tail+1):n;
 const rms=Math.sqrt(ss/count),gain=Math.min(.94/peak,Math.max(.7,Math.min(1.35,.16/rms)));
 if(start===0&&end===n&&Math.abs(gain-1)<.025)return buffer;
 // No speed / pitch manipulation. Gain is bounded, and no sample is clipped.
 const out=ctx.createBuffer(buffer.numberOfChannels,end-start,rate);for(let ch=0;ch<channels.length;ch++){const target=out.getChannelData(ch),source=channels[ch];for(let i=0;i<target.length;i++)target[i]=source[start+i]*gain}
 return out;
}
