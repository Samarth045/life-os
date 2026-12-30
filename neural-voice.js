import {humanSpeechPreview} from './human-speech.js?v=17.1';
import {NaturalVoicePlayer} from './natural-voice.js?v=17.1';
// A single local Kokoro voice for every assistant reply. Generation is serialized,
// interruption is run-scoped, and nothing is uploaded or persisted as speech.
export class NeuralVoice{
 constructor(change=()=>{},failure=()=>{},workerFactory=()=>new Worker(new URL('./tts-worker.js?v=17.1',import.meta.url),{type:'module'}),contextFactory){
  this.onChange=change;this.onFailure=failure;this.workerFactory=workerFactory;
  this.state='idle';this.message='Private natural voice not downloaded';
  this.worker=null;this.loaded=false;this.run=0;this.playRun=0;this.currentText='';
  this.player=new NaturalVoicePlayer(state=>{
   if(!this.loaded)return;
   if(state==='playing')this.set('playing','Speaking · on-device neural voice');
   else if(state==='blocked')this.set('playable','Voice is ready. Tap Play to hear it.');
   else if(state==='preparing')this.set('working','Generating natural speech…');
   else if(state==='ready')this.set('playable','Natural reply ready to replay');
   else if(state==='idle')this.set('ready','Natural voice ready · on device');
  },contextFactory);
 }
 get buffer(){return this.player.buffers.length?this.player.buffers[0]:null}
 set buffer(value){if(value===null)this.player.reset()}
 get ready(){return this.loaded&&!!this.worker}
 set(state,message){if(this.state===state&&this.message===message)return;this.state=state;this.message=message;this.onChange()}
 prime(){return this.player.prime()}
 load(){
  if(this.ready||this.state==='loading')return;
  this.unload();
  try{
   const worker=this.worker=this.workerFactory();
   worker.onmessage=({data:m})=>{
    if(this.worker!==worker)return;
    if(m.state==='loading'){if(!this.loaded)this.set('loading',String(m.text));return}
    if(m.state==='ready'){this.loaded=true;this.set('ready',String(m.text));return}
    if(m.state==='error'&&!this.loaded){this.fail(String(m.text));return}
    if(m.run!==this.run)return;
    if(m.state==='audio'){
     if(globalThis.document?.hidden||!this.currentText)return;
     try{
      if(!(m.audio instanceof Float32Array)||!m.audio.length||m.audio.length>24000*80||m.rate!==24000||!m.audio.every(Number.isFinite))throw Error('Invalid voice audio');
      const ctx=this.player.context;if(!ctx)throw Error('No playback context');
      const buffer=ctx.createBuffer(1,m.audio.length,m.rate);buffer.copyToChannel(m.audio,0);
      this.player.addBuffer(buffer,this.playRun);
     }catch{this.fail('Could not play natural voice.')}
    }else if(m.state==='done'){this.player.finish(this.playRun);this.currentText=''}
    else if(m.state==='working'){if(this.player.state!=='playing')this.set('working',String(m.text))}
    else if(m.state==='error')this.fail(String(m.text));
   };
   worker.onerror=()=>{if(this.worker===worker)this.fail('Natural voice worker unavailable. Try a device voice.')};
   this.set('loading','Preparing Kokoro natural voice…');worker.postMessage({type:'load'});
  }catch{this.fail('Could not start natural voice.')}
 }
 fail(message){
  const text=this.currentText;this.unload();this.set('error',message);
  if(text)this.onFailure(text);
 }
 async speak(text){
  if(!this.ready||globalThis.document?.hidden)return false;
  const script=humanSpeechPreview(text,540).text;if(!script)return false;
  this.stop();if(!this.prime())return false;
  this.currentText=script;this.playRun=this.player.begin();const run=++this.run;
  this.worker.postMessage({type:'speak',text:script,run});return true;
 }
 play(){return this.player.play()}
 stop(){this.currentText='';this.run++;this.worker?.postMessage({type:'stop',run:this.run});this.player.reset();if(this.loaded)this.set('ready','Natural voice ready · on device')}
 unload(){this.stop();this.worker?.terminate();this.worker=null;this.loaded=false;this.player.release();this.set('idle','Private natural voice not downloaded')}
}
