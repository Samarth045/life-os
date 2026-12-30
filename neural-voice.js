export class NeuralVoice{
 constructor(change){this.onChange=change;this.state='idle';this.message='Optional neural voice not loaded';this.worker=null;this.ctx=null;this.source=null;this.buffer=null;this.acceptAudio=false}
 set(state,message){this.state=state;this.message=message;this.onChange()}
 load(){this.unload();try{this.worker=new Worker(new URL('./tts-worker.js?v=15.1',import.meta.url),{type:'module'});this.worker.onmessage=({data:m})=>{if(m.state==='audio'){if(!this.acceptAudio||document.hidden){this.set('ready','Speech generation stopped.');return}if(!this.ctx||!m.audio?.length){this.set('error','Audio playback unavailable');return}this.buffer=this.ctx.createBuffer(1,m.audio.length,m.rate);this.buffer.copyToChannel(m.audio,0);this.set('playable','Speech generated. Tap Play if it does not start automatically.');this.play().catch(()=>{})}else this.set(m.state,m.text)};this.worker.onerror=()=>this.set('error','Neural voice worker unavailable. Use an installed system voice.');this.set('loading','Preparing neural speech model…');this.worker.postMessage({type:'load'})}catch(err){this.set('error',String(err.message||err))}}
 async speak(text){
  if(!['ready','playable','playing'].includes(this.state)||!this.worker)return false;
  this.stop();this.acceptAudio=true;const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC){this.set('error','Browser audio playback unavailable');return false}
  try{this.ctx??=new AC();await this.ctx.resume().catch(()=>{});if(!this.acceptAudio||document.hidden)return false;this.buffer=null;this.set('working','Synthesizing speech locally…');this.worker.postMessage({type:'speak',text:String(text).replace(/\n/g,' ').slice(0,360)});return true}catch(err){this.set('error','Could not start audio.');return false}
 }
 async play(){if(!this.buffer||!this.ctx)return;this.stop();await this.ctx.resume();if(this.ctx.state!=='running')return;const s=this.ctx.createBufferSource();this.source=s;s.buffer=this.buffer;s.connect(this.ctx.destination);s.onended=()=>{if(this.source===s){this.source=null;this.set('playable','Speech ready to replay')}};s.start();this.set('playing','Playing local neural speech')}
 stop(){this.acceptAudio=false;if(this.source){try{this.source.stop()}catch(_){}this.source=null;if(this.buffer)this.set('playable','Speech paused. Tap Play to replay.');}}
 unload(){this.stop();this.worker?.terminate();this.worker=null;this.ctx?.close().catch(()=>{});this.ctx=null;this.buffer=null;this.set('idle','Optional neural voice not loaded')}
}
