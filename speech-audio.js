// Speech preparation and bounded WAV assembly. No network or persistent data.
export const SPEECH_MAX_CHARS=540, SPEECH_PART_CHARS=200, SPEECH_MAX_PARTS=4;
export function plainSpeech(value){
 return String(value??'').replace(/\r\n?/g,'\n').replace(/\[([^\]\n]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/^\s{0,3}#{1,6}\s+/gm,'').replace(/^\s*[-*•]\s+/gm,'').replace(/\*\*|__|\x60{1,3}/g,'').replace(/₹\s*(\d[\d,.]*)/g,'$1 rupees').replace(/\s*\n+\s*/g,'; ').replace(/([.!?]);\s*/g,'$1 ').replace(/\s+/g,' ').trim();
}
export function splitSpeech(value,limit=SPEECH_PART_CHARS){
 const text=String(value??'').replace(/\s+/g,' ').trim(),parts=[];let rest=text;
 if(!Number.isInteger(limit)||limit<20)throw Error('Invalid speech segment size.');
 while(rest.length>limit){
  const window=rest.slice(0,limit+1);let cut=-1;
  // Favor sentence/clause endings within the latter half; otherwise split between words.
  for(const m of window.matchAll(/[.!?;:](?:["'”’])?(?=\s|$)/g))if(m.index+m[0].length<=limit&&m.index>=Math.floor(limit*.55))cut=m.index+m[0].length;
  if(cut<0)cut=window.lastIndexOf(' ',limit);
  if(cut<1){cut=limit;if(/[\uD800-\uDBFF]/.test(rest[cut-1])&&/[\uDC00-\uDFFF]/.test(rest[cut]))cut--;}
  parts.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim();
 }
 if(rest)parts.push(rest);return parts;
}
export function speechPlan(text){
 const cleaned=String(text??'').replace(/\s+/g,' ').trim();
 if(!cleaned||cleaned.length>SPEECH_MAX_CHARS)throw Error('Speech text must be 1–'+SPEECH_MAX_CHARS+' characters.');
 const parts=splitSpeech(cleaned);if(parts.length>SPEECH_MAX_PARTS)throw Error('Speech has too many segments. Shorten the text.');
 return parts;
}
export function speechPreview(value){
 const text=plainSpeech(value);if(text.length<=SPEECH_MAX_CHARS&&splitSpeech(text).length<=SPEECH_MAX_PARTS)return {text,truncated:false};
 let cut=text.slice(0,SPEECH_MAX_CHARS-1),end=cut.lastIndexOf(' ');if(end>Math.floor(SPEECH_MAX_CHARS*.6))cut=cut.slice(0,end);
 while(splitSpeech(cut+'…').length>SPEECH_MAX_PARTS){const i=cut.lastIndexOf(' ');cut=cut.slice(0,i>0?i:Math.max(0,cut.length-40));}
 return {text:cut.trim()+'…',truncated:true};
}
const ascii=(b,offset,size)=>String.fromCharCode(...b.subarray(offset,offset+size));
const writeAscii=(b,off,s)=>{for(let i=0;i<s.length;i++)b[off+i]=s.charCodeAt(i)};
const invalid=()=>Error('Groq returned an unsupported audio file.');
export async function parseWav(blob){
 if(!(blob instanceof Blob)||blob.size<44||blob.size>12*1024*1024)throw invalid();
 const b=new Uint8Array(await blob.arrayBuffer()),v=new DataView(b.buffer);
 if(ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WAVE'||v.getUint32(4,true)+8!==b.length)throw invalid();
 let fmt=null,data=null;
 for(let i=12;i+8<=b.length;){
  const type=ascii(b,i,4),n=v.getUint32(i+4,true),start=i+8,end=start+n;
  if(end>b.length||end+(n%2)>b.length)throw invalid();
  if(type==='fmt '){if(fmt||n<16||n>128)throw invalid();fmt=b.slice(start,end)}
  if(type==='data'){if(data||!n)throw invalid();data=b.slice(start,end)}
  i=end+(n%2);
 }
 if(!fmt||!data)throw invalid();
 const d=new DataView(fmt.buffer),tag=d.getUint16(0,true),format=tag===65534&&fmt.length>=40&&d.getUint16(16,true)>=22&&fmt.slice(26,40).every((n,i)=>n===[0,0,0,0,16,0,128,0,0,170,0,56,155,113][i])?d.getUint16(24,true):tag,channels=d.getUint16(2,true),rate=d.getUint32(4,true),bytesPerSec=d.getUint32(8,true),align=d.getUint16(12,true),bits=d.getUint16(14,true);
 // PCM integer or IEEE float. Reject compressed/invalid layouts rather than concatenate corrupt audio.
 if(![1,3].includes(format)||channels<1||channels>2||rate<8000||rate>96000||![8,16,24,32,64].includes(bits)||(format===3&&![32,64].includes(bits))||(format===1&&bits===64)||align!==channels*(bits/8)||bytesPerSec!==rate*align||data.length%align)throw invalid();
 return {fmt,data,format,channels,rate,align,bits};
}
export async function joinSpeechWav(blobs){
 if(!Array.isArray(blobs)||!blobs.length||blobs.length>SPEECH_MAX_PARTS)throw invalid();
 const clips=[];for(const b of blobs)clips.push(await parseWav(b));
 if(clips.length===1)return blobs[0];
 const first=clips[0];for(const c of clips)if(c.fmt.length!==first.fmt.length||c.fmt.some((n,i)=>n!==first.fmt[i]))throw Error('Speech audio formats differ. Try a shorter reply or use the local voice.');
 // A brief pause at a phrase boundary, not a new synthesized filler.
 const pause=Math.round(first.rate*.10)*first.align,dataSize=clips.reduce((n,c)=>n+c.data.length,0)+pause*(clips.length-1),fmtSize=first.fmt.length,offset=12+8+fmtSize+(fmtSize%2)+8,total=offset+dataSize+(dataSize%2);
 if(total>24*1024*1024)throw Error('Combined audio is too large. Use a shorter reply.');
 const out=new Uint8Array(total),v=new DataView(out.buffer);writeAscii(out,0,'RIFF');v.setUint32(4,total-8,true);writeAscii(out,8,'WAVE');writeAscii(out,12,'fmt ');v.setUint32(16,fmtSize,true);out.set(first.fmt,20);writeAscii(out,offset-8,'data');v.setUint32(offset-4,dataSize,true);
 let pos=offset;clips.forEach((c,i)=>{out.set(c.data,pos);pos+=c.data.length;if(i<clips.length-1){if(first.format===1&&first.bits===8)out.fill(128,pos,pos+pause);pos+=pause}});
 return new Blob([out],{type:'audio/wav'});
}
