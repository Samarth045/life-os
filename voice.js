import {plainSpeech,splitSpeech} from './speech-audio.js?v=21.1';
export function localVoices(synth=globalThis.speechSynthesis){
 return (synth?.getVoices?.()||[]).filter(v=>v.localService===true);
}
export function chooseLocalVoice(voices,preferred=''){
 const vs=voices.filter(v=>v.localService===true);
 const explicit=vs.find(v=>v.voiceURI===preferred);if(explicit)return explicit;
 const score=v=>{const lang=String(v.lang||'').toLowerCase(),name=String(v.name||'');return (lang==='en-in'?30:lang.startsWith('en')?20:0)+(/premium|enhanced|natural|neural/i.test(name)&&lang.startsWith('en')?22:0)+(v.default?1:0)};
 return [...vs].sort((a,b)=>score(b)-score(a))[0]||null;
}
export function preferredRecordingType(Media=globalThis.MediaRecorder){
 return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>Media?.isTypeSupported?.(t))||'';
}
export const supportsAudioDecode=()=>!!((globalThis.AudioContext||globalThis.webkitAudioContext)&&(globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext));
export const supportsCapture=()=>!!(globalThis.navigator?.mediaDevices?.getUserMedia&&globalThis.MediaRecorder&&supportsAudioDecode());
export function supportsNativeLocal(){
 const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
 return !!(C&&typeof C.available==='function'&&typeof C.install==='function'&&'processLocally' in C.prototype);
}
export const INPUT_DEADLINES=Object.freeze({load:90000,loadTotal:300000,permission:30000,transcribing:60000});
export class PrivateVoice{
 constructor(change=()=>{},transcript=()=>{},deadlines=INPUT_DEADLINES){this.deadlines=deadlines;this.inputWatchdog=null;this.inputTotal=null;this.onChange=change;this.onTranscript=transcript;this.state='idle';this.message='Voice model not loaded';this.progress=0;this.kind='english';this.worker=null;this.recorder=null;this.stream=null;this.context=null;this.native=null;this.timer=null;this.speaking=false;this.recorded=0;this.localNative=false;this.chunks=[];this.captureRun=0;this.loadRun=0;this.speechRun=0;this.utterance=null;this.playbackTimer=null;this.playbackStatus='idle';this.playbackMessage='';}
 clearInputDeadlines(){clearTimeout(this.inputWatchdog);clearTimeout(this.inputTotal);this.inputWatchdog=this.inputTotal=null}
 inputTimeout(state){if(this.state!==state)return;this.unload();this.set('error',state==='loading'?'Voice model download or initialization timed out. Retry on Wi-Fi.':state==='permission'?'Microphone permission timed out. Try again or type.':'Voice transcription timed out. Retry with a shorter recording or type.')}
 set(state,message,progress){
  const previous=this.state;clearTimeout(this.inputWatchdog);this.inputWatchdog=null;
  if(previous!==state){clearTimeout(this.inputTotal);this.inputTotal=null}
  if(state==='loading'||state==='permission'||state==='transcribing'){
   this.inputWatchdog=setTimeout(()=>this.inputTimeout(state),this.deadlines[state]);this.inputWatchdog?.unref?.();
   if(state==='loading'&&!this.inputTotal){this.inputTotal=setTimeout(()=>this.inputTimeout(state),this.deadlines.loadTotal);this.inputTotal?.unref?.()}
  }
  this.state=state;this.message=message;if(Number.isFinite(progress))this.progress=progress;this.onChange(this)
 }
 async load(kind='english'){
  this.unload();const run=++this.loadRun;this.kind=kind;this.progress=0;this.localNative=false;
  if(!supportsAudioDecode()){this.set('error','Local audio decoding is not supported by this browser. Use typed input.');return}
  if(!globalThis.Worker){this.set('error','This browser cannot start a local speech worker.');return}
  try{
   this.worker=new Worker(new URL('./voice-worker.js?v=21.1',import.meta.url),{type:'module'});
   const worker=this.worker;this.worker.onmessage=({data:m})=>{if(this.worker!==worker||run!==this.loadRun)return;if(m.state==='transcript'){if(this.state!=='transcribing')return;this.set('ready',m.text?'Transcript ready for review':'No speech recognized. Try again.');if(m.text)this.onTranscript(m.text);return}if(m.state==='error'){this.unload();this.set('error',String(m.text||'Voice model unavailable.'));return}if((m.state==='loading'||m.state==='ready')&&this.state!=='loading')return;if(m.state==='transcribing'&&this.state!=='transcribing')return;this.set(m.state,m.text,m.progress);};
   this.worker.onerror=()=>{if(this.worker!==worker||run!==this.loadRun)return;this.unload();this.set('error','Could not start the local speech runtime. Typed input remains available.')};
   this.set('loading','Starting speech model…',0);this.worker.postMessage({type:'load',model:kind});
  }catch(e){this.set('error',String(e.message||'Unable to start local speech engine.'))}
 }
 async loadNative(lang='en-IN'){
  this.unload();const run=++this.loadRun;if(!supportsNativeLocal()){this.set('error','Verified on-device speech recognition is not available here. Use Whisper or text.');return}
  const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;this.set('loading','Checking installed on-device language…',0);
  try{
    let available=await C.available({langs:[lang],processLocally:true});if(run!==this.loadRun)return;
    if(['downloadable','downloading'].includes(available)){this.set('loading','Installing local language pack…');const ok=await C.install({langs:[lang]});if(run!==this.loadRun)return;if(!ok)throw Error('Language pack could not be installed.');available=await C.available({langs:[lang],processLocally:true});if(run!==this.loadRun)return}
    if(available!=='available')throw Error('This on-device language is not available.');
    this.localNative=true;this.lang=lang;this.set('ready','Device-local speech recognition ready',100)
  }catch(e){if(run===this.loadRun)this.set('error',String(e.message||'Device-local speech is unavailable.'))}
 }
 async start(){
  if(this.state!=='ready')return;
  if(this.localNative){this.startNative();return}
  if(!this.worker||!supportsCapture()){this.set('error','Load the speech model first.');return}
  const run=++this.captureRun;let ctx,stream;
  const active=()=>run===this.captureRun;
  try{
   this.stopPlayback();this.set('permission','Waiting for microphone permission…');
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;ctx=new AC();this.context=ctx;
   // Decoding does not require a running speaker; do not block microphone permission on autoplay.
   stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
   if(!active()||this.state!=='permission'){stream.getTracks().forEach(t=>t.stop());if(this.context!==ctx)Promise.resolve(ctx.close()).catch(()=>{});return}
   this.stream=stream;
   const type=preferredRecordingType(),rec=this.recorder=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream);
   let bytes=0;this.chunks=[];rec.ondataavailable=e=>{if(!active()||!e.data.size)return;bytes+=e.data.size;if(bytes>24*1024*1024){this.cleanupCapture();this.set('ready','Recording was too large. Try again.');return}this.chunks.push(e.data)};
   rec.onerror=()=>{if(active()){this.cleanupCapture();this.set('ready','Microphone recording failed. Try again.')}};
   rec.onstop=()=>{if(active())this.processRecorded(run)};
   this.recorded=0;rec.start(250);this.set('recording','Listening locally… 0 / 30s');
   const started=Date.now();this.timer=setInterval(()=>{if(!active())return;this.recorded=Math.floor((Date.now()-started)/1000);if(this.recorded>=30){this.stop();return}this.message='Listening locally… '+this.recorded+' / 30s';this.onChange(this)},1000);
  }catch(e){if(active()){this.cleanupCapture();this.set('ready','Microphone unavailable or blocked. Check permissions, or type your question.')}}
 }

 startNative(){
  const run=++this.captureRun,active=()=>run===this.captureRun;
  try{this.stopPlayback();const C=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;const r=new C();r.processLocally=true;if(r.processLocally!==true)throw Error('Local speech could not be enforced.');r.lang=this.lang||'en-IN';r.interimResults=false;r.continuous=false;this.native=r;
   r.onresult=ev=>{if(!active()||this.native!==r)return;const t=Array.from(ev.results).map(x=>x[0]?.transcript||'').join(' ').trim();this.nativeText=t;this.message=t?'Transcript ready for review':'No speech recognized.'};
   r.onerror=()=>{if(active()&&this.native===r){this.cleanupCapture();this.set('ready','Device-local recognition did not complete. Try Whisper or typing.')}};
   r.onend=()=>{if(!active()||this.native!==r)return;clearTimeout(this.timer);this.timer=null;this.native=null;const transcript=this.nativeText||'';this.nativeText='';if(['recording','permission','transcribing'].includes(this.state)){this.set('ready',transcript?'Transcript ready':/Listening|Finishing/.test(this.message)?'Speech recognition ended.':this.message);if(transcript)this.onTranscript(transcript)}};
   this.set('recording','Listening with device-local speech…');r.start();this.timer=setTimeout(()=>{if(active())this.stop()},30000);
  }catch(e){if(active()){this.cleanupCapture();this.set('ready','Device-local recognition unavailable. Use Whisper or typed input.')}}
 }
 stop(){clearInterval(this.timer);clearTimeout(this.timer);this.timer=null;if(this.native){try{this.set('transcribing','Finishing local recognition…');this.native.stop()}catch{this.cleanupCapture();this.set('ready','Could not finish recording. Try again.')}return}if(this.recorder?.state==='recording'){try{this.set('transcribing','Preparing audio locally…');this.recorder.stop();this.stream?.getTracks().forEach(t=>t.stop())}catch{this.cleanupCapture();this.set('ready','Could not finish recording. Try again.')}}}

 async transcribeFile(file){
  if(!file||!this.worker||this.localNative||this.state!=='ready')return;
  if(file.size>24*1024*1024){this.set('ready','Choose a short audio file under 24 MB.');return}
  const worker=this.worker,AC=globalThis.AudioContext||globalThis.webkitAudioContext;let ctx;
  try{this.set('transcribing','Decoding your audio file on this device…');ctx=new AC();const audio=await ctx.decodeAudioData(await file.arrayBuffer());if(!audio.duration||audio.duration>30.5)throw Error('Choose an audio clip no longer than 30 seconds.');const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext,off=new Offline(1,Math.ceil(audio.duration*16000),16000),src=off.createBufferSource();src.buffer=audio;src.connect(off.destination);src.start();const out=await off.startRendering(),pcm=new Float32Array(out.getChannelData(0));if(this.worker!==worker)return;this.set('transcribing','Whisper is transcribing your file locally…');worker.postMessage({type:'transcribe',audio:pcm},[pcm.buffer])}catch(e){if(this.worker===worker)this.set('ready',String(e.message||'Audio file could not be decoded.'))}finally{ctx?.close().catch(()=>{})}
 }
 async processRecorded(run=this.captureRun){
  const rec=this.recorder,ctx=this.context,chunks=this.chunks,worker=this.worker;this.recorder=null;this.chunks=[];this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
  try{
   if(!chunks.length||!ctx||!this.worker)throw Error('No audio was captured.');
   const blob=new Blob(chunks,{type:rec?.mimeType||chunks[0].type});const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
   if(!audio.duration||audio.duration>35)throw Error('Record a short clip of up to 30 seconds.');
   const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
   const off=new Offline(1,Math.ceil(audio.duration*16000),16000),src=off.createBufferSource();src.buffer=audio;src.connect(off.destination);src.start();const resampled=await off.startRendering();const pcm=new Float32Array(resampled.getChannelData(0));if(!this.worker||this.worker!==worker||run!==this.captureRun)return;
   this.set('transcribing','Whisper is transcribing on this device…');this.worker.postMessage({type:'transcribe',audio:pcm},[pcm.buffer]);
  }catch(e){if(this.worker===worker&&run===this.captureRun)this.set('ready','Could not decode recorded audio. Try a shorter recording or type your question.')}
  finally{if(ctx)ctx.close().catch(()=>{});if(this.context===ctx)this.context=null}
 }
 cleanupCapture(){this.nativeText='';this.captureRun++;clearInterval(this.timer);clearTimeout(this.timer);this.timer=null;if(this.native){const r=this.native;this.native=null;r.onresult=r.onerror=r.onend=null;try{r.abort()}catch(_){}}if(this.recorder){this.recorder.onstop=null;try{if(this.recorder.state==='recording')this.recorder.stop()}catch(_){}this.recorder=null}this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.chunks=[];this.context?.close().catch(()=>{});this.context=null;}
 cancelCapture(){this.cleanupCapture();if(this.state==='transcribing'){this.worker?.terminate();this.worker=null;this.set('idle','Transcription cancelled. No audio saved.',0);return}if(this.state==='recording'||this.state==='permission')this.set(this.worker||this.localNative?'ready':'idle','Recording cancelled. No audio saved.')}
 unload(){this.clearInputDeadlines();this.loadRun++;this.cleanupCapture();this.worker?.terminate();this.worker=null;this.localNative=false;this.set('idle','Voice model not loaded',0)}
 speak(text,voiceURI='',rate=1){
  const synth=globalThis.speechSynthesis,V=globalThis.SpeechSynthesisUtterance,v=chooseLocalVoice(localVoices(synth),voiceURI);
  if(!synth||!V||!v){this.playbackStatus='error';this.playbackMessage='No verified offline device voice available. Text remains visible.';this.onChange(this);return false}
  const parts=splitSpeech(plainSpeech(text).slice(0,2200),220);if(!parts.length)return false;
  this.stopPlayback();const run=++this.speechRun;this.speaking=true;this.playbackStatus='starting';this.playbackMessage='Starting device voice…';
  const fail=()=>{if(run!==this.speechRun)return;clearTimeout(this.playbackTimer);this.speechRun++;this.speaking=false;this.utterance=null;this.playbackStatus='error';this.playbackMessage='Device voice did not start or was interrupted. Tap Use device voice to retry.';try{synth.cancel()}catch{}this.onChange(this)};
  const playNext=i=>{
   if(run!==this.speechRun)return;
   if(i>=parts.length){clearTimeout(this.playbackTimer);this.speaking=false;this.utterance=null;this.playbackStatus='ready';this.playbackMessage='Device voice finished.';this.onChange(this);return}
   try{const u=new V(parts[i]);this.utterance=u;u.voice=v;u.lang=v.lang;u.rate=Math.max(.8,Math.min(1.2,(Number(rate)||1)*.97));u.pitch=1;
    u.onstart=()=>{if(run!==this.speechRun||this.utterance!==u)return;clearTimeout(this.playbackTimer);this.playbackStatus='playing';this.playbackMessage='Speaking · device voice';this.playbackTimer=setTimeout(fail,Math.max(25000,parts[i].length*180));this.playbackTimer?.unref?.();this.onChange(this)};
    u.onend=()=>{if(run===this.speechRun&&this.utterance===u){clearTimeout(this.playbackTimer);playNext(i+1)}};
    u.onerror=()=>{if(run===this.speechRun&&this.utterance===u)fail()};
    clearTimeout(this.playbackTimer);this.playbackTimer=setTimeout(fail,5000);this.playbackTimer?.unref?.();synth.speak(u);
   }catch{fail()}
  };playNext(0);this.onChange(this);return this.speaking;
 }
 stopPlayback(){this.speechRun++;clearTimeout(this.playbackTimer);this.utterance=null;this.playbackStatus='idle';this.playbackMessage='';try{globalThis.speechSynthesis?.cancel()}catch{}if(this.speaking){this.speaking=false;this.onChange(this)}}
}
