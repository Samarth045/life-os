import {conditionSpeechBuffer} from './human-speech.js?v=17.1';
// Progressive, gesture-unlocked, in-memory voice playback.
// Wave data never leaves the device and decoded audio is never persisted.
export class NaturalVoicePlayer{
 constructor(change=()=>{},contextFactory=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C?new C():null}){
  this.change=change;this.contextFactory=contextFactory;this.context=null;this.run=0;this.buffers=[];this.sources=new Set();this.nextAt=0;this.cursor=0;this.state='idle';this.complete=false;
 }
 set(state){if(this.state!==state){this.state=state;this.change(state)}}
 // Invoke synchronously in a genuine tap or submit gesture, before awaiting AI.
 prime(){
  try{this.context??=this.contextFactory();if(!this.context)return false;if(this.context.state!=='running')Promise.resolve(this.context.resume()).catch(()=>{});return true}catch{return false}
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
  if(ctx.state==='running')this.schedule();else this.set('blocked');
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
   source.start(when);
  }
  if(this.sources.size)this.set('playing');return true;
 }
 finish(run){if(run!==this.run)return;this.complete=true;if(!this.sources.size)this.set(this.cursor<this.buffers.length?'blocked':this.buffers.length?'ready':'idle')}
 async play(){
  const ctx=this.context,run=this.run;if(!ctx||!this.buffers.length)return false;
  // If audio is already playing, do not restart it while additional chunks arrive.
  if(this.sources.size&&ctx.state==='running')return true;
  try{await ctx.resume();if(run!==this.run||ctx!==this.context||ctx.state!=='running')return false;
   if(this.complete&&this.cursor===this.buffers.length){this.cursor=0;this.nextAt=0}
   return this.schedule()
  }catch{return false}
 }
 reset(){this.run++;for(const source of this.sources){source.onended=null;try{source.stop();source.disconnect()}catch{}}this.sources.clear();this.buffers=[];this.cursor=0;this.nextAt=0;this.complete=false;this.set('idle')}
 release(){this.reset();const ctx=this.context;this.context=null;try{Promise.resolve(ctx?.close()).catch(()=>{})}catch{}}
}
