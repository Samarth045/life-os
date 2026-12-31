import {humanSpeechPreview} from './human-speech.js?v=19.0';
import {NaturalVoicePlayer} from './natural-voice.js?v=19.0';

// Private speech generation is bounded, cancellable, and never uploads narration.
export const VOICE_DEADLINES=Object.freeze({load:60000,loadTotal:300000,first:18000,chunk:20000,total:90000,cancel:9000});
export class NeuralVoice{
 constructor(change=()=>{},failure=()=>{},workerFactory=()=>new Worker(new URL('./tts-worker.js?v=19.0',import.meta.url),{type:'module'}),contextFactory,deadlines=VOICE_DEADLINES){
  this.onChange=change;this.onFailure=failure;this.workerFactory=workerFactory;this.deadlines=deadlines;
  this.state='idle';this.message='Private natural voice not downloaded';this.worker=null;this.loaded=false;this.run=0;this.playRun=0;this.currentText='';this.timer=null;this.totalTimer=null;this.received=0;this.cancelTimer=null;this.cancelRun=0;
  this.player=new NaturalVoicePlayer(state=>{
   if(!this.loaded)return;
   if(state==='playing')this.set('playing','Speaking · on-device neural voice');
   else if(state==='blocked')this.set('playable','Voice is ready. Tap Play to hear it.');
   else if(state==='preparing')this.set('working',this.received?'Preparing the next speech segment…':'Preparing the first speech segment…');
   else if(state==='ready')this.set('playable','Natural reply ready to replay');
   else if(state==='idle')this.set('ready','Natural voice ready · on device');
  },contextFactory);
 }
 get buffer(){return this.player.buffers.length?this.player.buffers[0]:null}
 set buffer(value){if(value===null)this.player.reset()}
 get ready(){return this.loaded&&!!this.worker}
 set(state,message){if(this.state===state&&this.message===message)return;this.state=state;this.message=message;this.onChange()}
 clearTimers(){clearTimeout(this.timer);clearTimeout(this.totalTimer);this.timer=this.totalTimer=null}
 deadline(ms,callback){clearTimeout(this.timer);this.timer=setTimeout(callback,ms);this.timer?.unref?.()}
 prime(){return this.player.prime()}
 load(){
  if(this.ready||this.state==='loading')return;
  this.unload();
  try{
   const worker=this.worker=this.workerFactory();
   const loadDeadline=()=>this.deadline(this.deadlines.load,()=>{if(this.worker===worker&&!this.loaded)this.fail('Voice download or initialization stopped responding. Retry on Wi-Fi.')});
   worker.onmessage=({data:m})=>{
    if(this.worker!==worker)return;
    if(m.state==='stopped'){if(m.run===this.cancelRun){clearTimeout(this.cancelTimer);this.cancelTimer=null}return}
    if(m.state==='loading'){if(!this.loaded){this.set('loading',String(m.text));loadDeadline()}return}
    if(m.state==='ready'){this.clearTimers();this.loaded=true;this.set('ready',String(m.text));return}
    if(m.state==='error'&&!this.loaded){this.fail(String(m.text));return}
    if(m.run!==this.run||!this.currentText)return;
    if(m.state==='audio'){
     if(globalThis.document?.hidden)return;
     try{
      if(!(m.audio instanceof Float32Array)||!m.audio.length||m.audio.length>24000*80||m.rate!==24000||!m.audio.every(Number.isFinite))throw Error('Invalid voice audio');
      const ctx=this.player.context;if(!ctx)throw Error('No playback context');
      const buffer=ctx.createBuffer(1,m.audio.length,m.rate);buffer.copyToChannel(m.audio,0);
      if(!this.player.addBuffer(buffer,this.playRun))throw Error('Audio could not be queued');
      this.received++;
      const run=this.run;this.deadline(this.deadlines.chunk,()=>{if(this.run===run&&this.currentText)this.fail('Natural speech stopped responding. Use device voice or retry.')});
     }catch{this.fail('Could not play natural voice.')}
    }else if(m.state==='done'){
     this.clearTimers();if(!this.received){this.fail('No audio was generated.');return}
     this.player.finish(this.playRun);this.currentText='';
    }else if(m.state==='working'){if(this.player.state!=='playing')this.set('working',String(m.text))}
    else if(m.state==='error')this.fail(String(m.text));
   };
   worker.onerror=()=>{if(this.worker===worker)this.fail('Natural voice worker unavailable. Try device voice.')};
   worker.onmessageerror=()=>{if(this.worker===worker)this.fail('Natural voice returned invalid data.')};
   this.set('loading','Preparing Kokoro natural voice…');loadDeadline();this.totalTimer=setTimeout(()=>{if(this.worker===worker&&!this.loaded)this.fail('Voice initialization exceeded its time limit. Retry on Wi-Fi.')},this.deadlines.loadTotal??300000);this.totalTimer?.unref?.();worker.postMessage({type:'load'});
  }catch{this.fail('Could not start natural voice.')}
 }
 fail(message){
  const text=this.currentText,partial=this.received>0;this.unload();this.set('error',message);
  if(text)this.onFailure(text,{partial,message});
 }
 async speak(text){
  if(!this.ready||globalThis.document?.hidden)return false;
  const script=humanSpeechPreview(text,540).text;if(!script)return false;
  this.stop();if(!this.ready||!this.prime())return false;
  this.currentText=script;this.received=0;this.playRun=this.player.begin();const run=++this.run;
  this.deadline(this.deadlines.first,()=>{if(this.run===run&&this.currentText)this.fail('Natural voice took too long to start. Use device voice or retry.')});
  this.totalTimer=setTimeout(()=>{if(this.run===run&&this.currentText)this.fail('Natural speech exceeded its time limit. Use device voice or retry.')},this.deadlines.total);this.totalTimer?.unref?.();
  try{this.worker.postMessage({type:'speak',text:script,run});return true}catch{this.fail('Natural voice could not start.');return true}
 }
 play(){return this.player.play()}
 stop(){
  // Stopping playback must not cancel the watchdog of an in-progress model download.
  if(this.state==='loading'&&!this.loaded&&!this.currentText)return;
  const wasGenerating=!!this.currentText;this.clearTimers();this.currentText='';this.received=0;this.run++;
  // Stop playback immediately. A running chunk may finish, but its old audio is discarded.
  // Keep the loaded runtime where the worker acknowledges cancellation at a chunk boundary.
  if(wasGenerating&&this.worker){const worker=this.worker,run=this.run;this.cancelRun=run;clearTimeout(this.cancelTimer);this.cancelTimer=setTimeout(()=>{if(this.worker===worker&&this.cancelRun===run){this.cancelTimer=null;this.fail('Voice worker did not stop in time. Restart natural voice or use device speech.')}},this.deadlines.cancel??9000);this.cancelTimer?.unref?.()}
  try{this.worker?.postMessage({type:'stop',run:this.run})}catch{this.worker?.terminate();this.worker=null;this.loaded=false;clearTimeout(this.cancelTimer);this.cancelTimer=null;this.player.release();this.set('idle','Natural voice stopped. Restart to use it again.');return}
  this.player.reset();if(this.loaded)this.set('ready','Natural voice ready · on device');
 }
 unload(){this.stop();this.clearTimers();clearTimeout(this.cancelTimer);this.cancelTimer=null;this.worker?.terminate();this.worker=null;this.loaded=false;this.player.release();this.set('idle','Private natural voice not downloaded')}
}
