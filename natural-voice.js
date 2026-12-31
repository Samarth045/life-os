import {conditionSpeechBuffer} from './human-speech.js?v=21.2';
// PCM media fallback: local audio only; never upload or persist generated narration.
export function buffersToWav(buffers){
 if(!buffers.length)throw Error('No speech audio');
 const rate=buffers[0].sampleRate,channels=buffers[0].numberOfChannels;
 if(!Number.isInteger(rate)||rate<8000||rate>96000||!Number.isInteger(channels)||channels<1||channels>2)throw Error('Unsupported audio format');
 let frames=0;for(const b of buffers){if(b.sampleRate!==rate||b.numberOfChannels!==channels||!Number.isInteger(b.length)||b.length<1)throw Error('Incompatible audio');frames+=b.length}
 if(frames>rate*180)throw Error('Speech too long');
 const data=new ArrayBuffer(44+frames*channels*2),v=new DataView(data),tag=(offset,t)=>{for(let i=0;i<t.length;i++)v.setUint8(offset+i,t.charCodeAt(i))};
 tag(0,'RIFF');v.setUint32(4,data.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rate,true);v.setUint32(28,rate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,data.byteLength-44,true);
 let offset=44;for(const b of buffers){const samples=Array.from({length:channels},(_,c)=>b.getChannelData(c));for(let i=0;i<b.length;i++)for(let c=0;c<channels;c++){const x=Math.max(-1,Math.min(1,Number.isFinite(samples[c][i])?samples[c][i]:0));v.setInt16(offset,Math.round(x<0?x*32768:x*32767),true);offset+=2}}
 return new Blob([data],{type:'audio/wav'});
}
// Progressive, gesture-unlocked, in-memory voice playback.
// Wave data never leaves the device and decoded audio is never persisted.
export class NaturalVoicePlayer{
 constructor(change=()=>{},contextFactory=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C?new C():null},mediaFactory=url=>typeof Audio==='function'?new Audio(url):null){
  this.change=change;this.contextFactory=contextFactory;this.mediaFactory=mediaFactory;this.media=null;this.mediaURL='';this.context=null;this.run=0;this.buffers=[];this.sources=new Set();this.nextAt=0;this.cursor=0;this.state='idle';this.complete=false;
 }
 set(state){if(this.state!==state){this.state=state;this.change(state)}}
 // Invoke synchronously in a genuine tap or submit gesture, before awaiting AI.
 prime(){
  try{if(this.context?.state==='closed')this.context=null;if(!this.context){const ctx=this.context=this.contextFactory();ctx?.addEventListener?.('statechange',()=>{if(ctx===this.context&&ctx.state!=='running'&&this.sources.size){this.stopSources();this.cursor=0;this.nextAt=0;this.set('blocked')}})}if(!this.context)return false;if(this.context.state!=='running')Promise.resolve(this.context.resume()).catch(()=>{});return true}catch{return false}
 }
 begin(){this.reset();this.complete=false;this.set('preparing');return this.run}
 async add(blob,run){
  if(run!==this.run)return false;
  if(!this.context)return false;
  const ctx=this.context;
  const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());
  if(run!==this.run||ctx!==this.context)return false;
  return this.addBuffer(buffer,run);
 }
 addBuffer(buffer,run){
  if(run!==this.run||!this.context)return false;
  const ctx=this.context;
  if(!buffer||!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>80)throw Error('Speech audio could not be decoded.');
  this.buffers.push(conditionSpeechBuffer(ctx,buffer));
  if(ctx.state==='running'&&this.state!=='blocked')this.schedule();else this.set('blocked');
  return true;
 }
 schedule(){
  const ctx=this.context;if(!ctx||ctx.state!=='running')return false;
  const run=this.run;
  while(this.cursor<this.buffers.length){
   const buffer=this.buffers[this.cursor++],source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
   // No synthetic spacer between clips beyond a brief natural boundary.
   const when=Math.max(ctx.currentTime+.035,this.nextAt);this.nextAt=when+buffer.duration+.035;
   this.sources.add(source);
   source.onended=()=>{if(run!==this.run||!this.sources.delete(source))return;try{source.disconnect()}catch{}if(!this.sources.size)this.set(this.complete?'ready':'preparing')};
   try{source.start(when)}catch{this.stopSources();this.cursor=0;this.nextAt=0;this.set('blocked');return false}
  }
  if(this.sources.size)this.set('playing');return true;
 }
 finish(run){if(run!==this.run)return;this.complete=true;if(!this.sources.size)this.set(this.cursor<this.buffers.length?'blocked':this.buffers.length?'ready':'idle')}
 stopSources(){for(const source of this.sources){source.onended=null;try{source.stop();source.disconnect()}catch{}}this.sources.clear()}
 clearMedia(){if(this.media){this.media.onended=this.media.onerror=this.media.onpause=null;try{this.media.pause();this.media.removeAttribute?.('src');this.media.load?.()}catch{}this.media=null}if(this.mediaURL){URL.revokeObjectURL(this.mediaURL);this.mediaURL=''}}
 async playMedia(run){
  if(!this.complete||run!==this.run||!this.buffers.length)return false;
  try{
   if(!this.media){this.stopSources();this.cursor=0;this.nextAt=0;this.mediaURL=URL.createObjectURL(buffersToWav(this.buffers));const media=this.media=this.mediaFactory(this.mediaURL);if(!media){this.clearMedia();return false}
    media.onended=()=>{if(run===this.run&&this.media===media)this.set('ready')};
    media.onerror=()=>{if(run===this.run&&this.media===media)this.set('blocked')};
    media.onpause=()=>{if(run===this.run&&this.media===media&&!media.ended)this.set('blocked')};
   }
   const media=this.media;const result=media.play();let timeout;try{await Promise.race([Promise.resolve(result),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Audio did not start')),2500)})])}finally{clearTimeout(timeout)}
   if(run!==this.run||this.media!==media)return false;this.set('playing');return true;
  }catch{if(run===this.run){this.clearMedia();this.set('blocked')}return false}
 }
 async play(){
  const ctx=this.context,run=this.run;if(!ctx||!this.buffers.length)return false;
  if(this.media)return this.playMedia(run);
  if(this.sources.size&&ctx.state==='running')return true;
  try{
   const resume=Promise.resolve(ctx.resume()).catch(()=>{}); // called synchronously from the user's tap
   if(ctx.state!=='running'&&this.complete)return await this.playMedia(run);
   let timeout;try{await Promise.race([Promise.resolve(resume),new Promise(resolve=>{timeout=setTimeout(resolve,1800)})])}finally{clearTimeout(timeout)}
   if(run!==this.run||ctx!==this.context)return false;
   if(ctx.state!=='running'){this.set('blocked');return false}
   if(this.complete&&this.cursor===this.buffers.length){this.cursor=0;this.nextAt=0}
   return this.schedule()
  }catch{if(run===this.run)this.set('blocked');return false}
 }
 reset(){this.run++;this.clearMedia();this.stopSources();this.buffers=[];this.cursor=0;this.nextAt=0;this.complete=false;this.set('idle')}
 release(){this.reset();const ctx=this.context;this.context=null;try{Promise.resolve(ctx?.close()).catch(()=>{})}catch{}}
}
