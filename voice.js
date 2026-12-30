export function localVoices(synth=globalThis.speechSynthesis){
 return (synth?.getVoices?.()||[]).filter(v=>v.localService===true);
}
export function chooseLocalVoice(voices,preferred=''){
 const vs=voices.filter(v=>v.localService===true);
 return vs.find(v=>v.voiceURI===preferred)||vs.find(v=>v.lang?.toLowerCase()==='en-in')||vs.find(v=>v.lang?.toLowerCase().startsWith('en'))||vs[0]||null;
}
export function preferredRecordingType(Media=globalThis.MediaRecorder){
 return ['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(t=>Media?.isTypeSupported?.(t))||'';
}
export const supportsAudioDecode=()=>!!((globalThis.AudioContext||globalThis.webkitAudioContext)&&(globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext));
export const supportsCapture=()=>!!(globalThis.navigator?.mediaDevices?.getUserMedia&&globalThis.MediaRecorder&&supportsAudioDecode());
export function supportsNativeLocal(){
 const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
 return !!(C&&typeof C.available==='function'&&typeof C.install==='function'&&'processLocally' in C.prototype);
}
export class PrivateVoice{
 constructor(change=()=>{},transcript=()=>{}){this.onChange=change;this.onTranscript=transcript;this.state='idle';this.message='Voice model not loaded';this.progress=0;this.kind='english';this.worker=null;this.recorder=null;this.stream=null;this.context=null;this.native=null;this.timer=null;this.speaking=false;this.recorded=0;this.localNative=false;this.chunks=[];}
 set(state,message,progress){this.state=state;this.message=message;if(Number.isFinite(progress))this.progress=progress;this.onChange(this)}
 async load(kind='english'){
  this.unload();this.kind=kind;this.progress=0;this.localNative=false;
  if(!supportsAudioDecode()){this.set('error','Local audio decoding is not supported by this browser. Use typed input.');return}
  if(!globalThis.Worker){this.set('error','This browser cannot start a local speech worker.');return}
  try{
   this.worker=new Worker(new URL('./voice-worker.js?v=10.0',import.meta.url),{type:'module'});
   const worker=this.worker;this.worker.onmessage=({data:m})=>{if(this.worker!==worker)return;if(m.state==='transcript'){this.set('ready',m.text?'Transcript ready for review':'No speech recognized. Try again.');if(m.text)this.onTranscript(m.text);return}this.set(m.state,m.text,m.progress);};
   this.worker.onerror=()=>{this.worker?.terminate();this.worker=null;this.set('error','Could not start the local speech runtime. Typed input remains available.')};
   this.set('loading','Starting speech model…',0);this.worker.postMessage({type:'load',model:kind});
  }catch(e){this.set('error',String(e.message||'Unable to start local speech engine.'))}
 }
 async loadNative(lang='en-IN'){
  this.unload();if(!supportsNativeLocal()){this.set('error','Verified on-device speech recognition is not available here. Use Whisper or text.');return}
  const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;this.set('loading','Checking installed on-device language…',0);
  try{
    let available=await C.available({langs:[lang],processLocally:true});
    if(['downloadable','downloading'].includes(available)){this.set('loading','Installing local language pack…');const ok=await C.install({langs:[lang]});if(!ok)throw Error('Language pack could not be installed.');available=await C.available({langs:[lang],processLocally:true})}
    if(available!=='available')throw Error('This on-device language is not available.');
    this.localNative=true;this.lang=lang;this.set('ready','Device-local speech recognition ready',100)
  }catch(e){this.set('error',String(e.message||'Device-local speech is unavailable.'))}
 }
 async start(){
  if(this.state!=='ready')return;
  if(this.localNative){this.startNative();return}
  if(!this.worker||!supportsCapture()){this.set('error','Load the speech model first.');return}
  try{
   this.stopPlayback();
   this.set('permission','Waiting for microphone permission…');
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;this.context=new AC();await this.context.resume();
   this.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
   if(this.state!=='permission'){this.cleanupCapture();return}
   const type=preferredRecordingType();
   this.recorder=type?new MediaRecorder(this.stream,{mimeType:type}):new MediaRecorder(this.stream);
   this.chunks=[];this.recorder.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data)};
   this.recorder.onerror=()=>{this.cleanupCapture();this.set('ready','Microphone recording failed. Try again.')};
   this.recorder.onstop=()=>this.processRecorded();
   this.recorded=0;this.set('recording','Listening locally… 0 / 30s');
   this.recorder.start();const started=Date.now();this.timer=setInterval(()=>{this.recorded=Math.floor((Date.now()-started)/1000);if(this.recorded>=30){this.stop();return}this.message='Listening locally… '+this.recorded+' / 30s';this.onChange(this)},1000)
  }catch(e){this.cleanupCapture();this.set('ready','Microphone unavailable or blocked. Check permissions, or type your question.')}
 }
 startNative(){
  try{this.stopPlayback();const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;const r=new C();r.processLocally=true;if(r.processLocally!==true)throw Error('Local speech could not be enforced.');r.lang=this.lang||'en-IN';r.interimResults=false;r.continuous=false;this.native=r;
   r.onresult=ev=>{const t=Array.from(ev.results).map(x=>x[0]?.transcript||'').join(' ').trim();if(t)this.onTranscript(t);this.message=t?'Transcript ready for review':'No speech recognized.'};
   r.onerror=()=>{this.set('ready','Device-local recognition did not complete. Try Whisper or typing.')};
   r.onend=()=>{clearInterval(this.timer);this.native=null;if(this.state==='recording'||this.state==='permission')this.set('ready',this.message.includes('Listening')?'Speech recognition ended.':this.message)};
   this.set('recording','Listening with device-local speech…');r.start();this.timer=setTimeout(()=>this.stop(),30000);
  }catch(e){this.set('ready','Device-local recognition unavailable. Use Whisper or typed input.')}
 }
 stop(){clearInterval(this.timer);clearTimeout(this.timer);this.timer=null;if(this.native){try{this.native.stop()}catch(_){}return}if(this.recorder?.state==='recording'){this.recorder.stop();this.stream?.getTracks().forEach(t=>t.stop());this.set('transcribing','Preparing audio locally…')}}
 async transcribeFile(file){
  if(!file||!this.worker||this.localNative||this.state!=='ready')return;
  if(file.size>24*1024*1024){this.set('ready','Choose a short audio file under 24 MB.');return}
  const worker=this.worker,AC=globalThis.AudioContext||globalThis.webkitAudioContext;let ctx;
  try{this.set('transcribing','Decoding your audio file on this device…');ctx=new AC();const audio=await ctx.decodeAudioData(await file.arrayBuffer());if(!audio.duration||audio.duration>30.5)throw Error('Choose an audio clip no longer than 30 seconds.');const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext,off=new Offline(1,Math.ceil(audio.duration*16000),16000),src=off.createBufferSource();src.buffer=audio;src.connect(off.destination);src.start();const out=await off.startRendering(),pcm=new Float32Array(out.getChannelData(0));if(this.worker!==worker)return;this.set('transcribing','Whisper is transcribing your file locally…');worker.postMessage({type:'transcribe',audio:pcm},[pcm.buffer])}catch(e){if(this.worker===worker)this.set('ready',String(e.message||'Audio file could not be decoded.'))}finally{ctx?.close().catch(()=>{})}
 }
 async processRecorded(){
  const rec=this.recorder,ctx=this.context,chunks=this.chunks,worker=this.worker;this.recorder=null;this.chunks=[];this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
  try{
   if(!chunks.length||!ctx||!this.worker)throw Error('No audio was captured.');
   const blob=new Blob(chunks,{type:rec?.mimeType||chunks[0].type});const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
   if(!audio.duration||audio.duration>35)throw Error('Record a short clip of up to 30 seconds.');
   const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
   const off=new Offline(1,Math.ceil(audio.duration*16000),16000),src=off.createBufferSource();src.buffer=audio;src.connect(off.destination);src.start();const resampled=await off.startRendering();const pcm=new Float32Array(resampled.getChannelData(0));if(!this.worker||this.worker!==worker)return;
   this.set('transcribing','Whisper is transcribing on this device…');this.worker.postMessage({type:'transcribe',audio:pcm},[pcm.buffer]);
  }catch(e){if(this.worker===worker)this.set('ready','Could not decode recorded audio. Try a shorter recording or type your question.')}
  finally{if(ctx)ctx.close().catch(()=>{});this.context=null}
 }
 cleanupCapture(){clearInterval(this.timer);clearTimeout(this.timer);this.timer=null;if(this.native){try{this.native.abort()}catch(_){}this.native=null}if(this.recorder){this.recorder.onstop=null;try{if(this.recorder.state==='recording')this.recorder.stop()}catch(_){}this.recorder=null}this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.chunks=[];this.context?.close().catch(()=>{});this.context=null;}
 cancelCapture(){this.cleanupCapture();if(this.state==='transcribing'){this.worker?.terminate();this.worker=null;this.set('idle','Transcription cancelled. No audio saved.',0);return}if(this.state==='recording'||this.state==='permission')this.set(this.worker||this.localNative?'ready':'idle','Recording cancelled. No audio saved.')}
 unload(){this.cleanupCapture();this.worker?.terminate();this.worker=null;this.localNative=false;this.set('idle','Voice model not loaded',0)}
 speak(text,voiceURI='',rate=1){
  const synth=globalThis.speechSynthesis,V=globalThis.SpeechSynthesisUtterance,v=chooseLocalVoice(localVoices(synth),voiceURI);
  if(!synth||!V||!v){this.message='No verified offline system voice available. Text remains available.';this.onChange(this);return false}
  synth.cancel();const u=new V(String(text).replace(/\n+/g,'. ').slice(0,2200));u.voice=v;u.lang=v.lang;u.rate=Math.max(.8,Math.min(1.2,Number(rate)||1));this.speaking=true;u.onend=()=>{this.speaking=false;this.onChange(this)};u.onerror=()=>{this.speaking=false;this.onChange(this)};synth.speak(u);this.onChange(this);return true;
 }
 stopPlayback(){globalThis.speechSynthesis?.cancel();if(this.speaking){this.speaking=false;this.onChange(this)}}
}
