import {plainSpeech} from './speech-audio.js?v=15.2';
export class NeuralVoice{
 constructor(change){this.onChange=change;this.state='idle';this.message='Optional neural voice not loaded';this.worker=null;this.ctx=null;this.source=null;this.buffer=null;this.acceptAudio=false;this.run=0}
 set(state,message){this.state=state;this.message=message;this.onChange()}
 load(){
  this.unload();try{
   const worker=this.worker=new Worker(new URL('./tts-worker.js?v=15.2',import.meta.url),{type:'module'});
   worker.onmessage=({data:m})=>{
    if(this.worker!==worker)return;
    if(m.state==='audio'){
     if(!this.acceptAudio||globalThis.document?.hidden){this.set('ready','Speech generation stopped.');return}
     if(!this.ctx||!(m.audio instanceof Float32Array)||!m.audio.length||m.audio.length>96000*80||!Number.isFinite(m.rate)||m.rate<8000||m.rate>96000){this.set('ready','Audio playback unavailable. Try an installed system voice.');return}
     try{this.buffer=this.ctx.createBuffer(1,m.audio.length,m.rate);this.buffer.copyToChannel(m.audio,0);this.set('playable','Speech generated. Tap Play if it does not start automatically.');this.play().catch(()=>{})}catch{this.set('ready','Could not prepare speech audio.')}
    }else if(m.state==='working'&&!this.acceptAudio)return;else this.set(m.state,m.text);
   };
   worker.onerror=()=>{if(this.worker!==worker)return;worker.terminate();this.worker=null;this.set('error','Neural voice worker unavailable. Use an installed system voice.')};
   this.set('loading','Preparing neural speech model…');worker.postMessage({type:'load'})
  }catch(err){this.set('error','Could not start neural voice. Use an installed system voice.')}
 }
 async speak(text){
  if(!['ready','playable','playing'].includes(this.state)||!this.worker)return false;
  this.stop();const run=++this.run,worker=this.worker;this.acceptAudio=true;const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC){this.set('error','Browser audio playback unavailable');return false}
  const script=plainSpeech(text).slice(0,360);if(!script.trim())return false;
  try{
   const ctx=this.ctx??=new AC();this.buffer=null;
   // Start generation even if autoplay is blocked; manual Play can resume AudioContext.
   Promise.resolve(ctx.resume()).catch(()=>{});
   if(run!==this.run||this.worker!==worker||globalThis.document?.hidden)return false;
   this.set('working','Synthesizing speech locally…');worker.postMessage({type:'speak',text:script});return true
  }catch{this.set('ready','Could not start audio.');return false}
 }
 async play(){
  if(!this.buffer||!this.ctx)return false;this.stop();const run=++this.run,ctx=this.ctx,buffer=this.buffer;
  try{await ctx.resume();if(run!==this.run||ctx!==this.ctx||buffer!==this.buffer||globalThis.document?.hidden||ctx.state!=='running')return false;
   const s=ctx.createBufferSource();this.source=s;s.buffer=buffer;s.connect(ctx.destination);s.onended=()=>{if(this.source===s&&run===this.run){this.source=null;this.set('playable','Speech ready to replay')}};s.start();this.set('playing','Playing local neural speech');return true
  }catch{if(run===this.run)this.set('playable','Tap Play to retry, or use an installed system voice.');return false}
 }
 stop(){this.run++;this.acceptAudio=false;if(this.source){const s=this.source;this.source=null;try{s.stop()}catch{}if(this.buffer)this.set('playable','Speech stopped. Tap Play to replay.')}}
 unload(){this.stop();const w=this.worker;this.worker=null;w?.terminate();const c=this.ctx;this.ctx=null;try{c?.close().catch(()=>{})}catch{}this.buffer=null;this.set('idle','Optional neural voice not loaded')}
}
