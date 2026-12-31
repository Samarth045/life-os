// Kokoro 82M q8 inference: only pinned public model files and same-origin
// runtime assets are downloaded. Text and generated audio remain in this worker.
import {prepareLocalWasm} from './wasm-loader.js';
import {env} from './vendor/whisper/transformers.min.js';
import {KokoroTTS} from './vendor/kokoro/kokoro.js';
import {splitSpeech} from './speech-audio.js?v=19.4';

env.allowLocalModels=false;
env.allowRemoteModels=true;
env.remoteHost='https://huggingface.co/';
env.useBrowserCache=true;
env.backends.onnx.wasm.wasmPaths=new URL('./vendor/whisper/',import.meta.url).href;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.proxy=false;
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const VOICE='af_heart';
let synth=null,loading=false,running=false,pending=null,activeRun=0,lastProgress=0,stopRuns=[];
const send=(state,text,run=0)=>self.postMessage({state,text,run});
async function load(){
 if(loading||synth)return;
 loading=true;
 try {
  send('loading','Preparing private natural voice…');
  await prepareLocalWasm(env);
  synth=await KokoroTTS.from_pretrained(MODEL,{dtype:'q8',device:'wasm',progress_callback:p=>{
   if(p.status==='progress'&&(Date.now()-lastProgress>400||p.progress===100)){
    lastProgress=Date.now();send('loading','Downloading '+String(p.file||'voice model').split('/').at(-1)+' · '+Math.round(p.progress||0)+'%');
   }
  }});
  send('ready','Kokoro natural voice ready · on device');
 }catch{send('error','Natural voice could not load. Check your connection, device storage and browser memory.')}
 finally{loading=false}
}
async function process(){
 if(running||!synth||!pending)return;
 running=true;
 while(pending){
  const job=pending;pending=null;for(const run of stopRuns.splice(0))send('stopped','Stopped',run);
  try{
   const first=splitSpeech(job.text,44)[0];
   const parts=[first,...splitSpeech(job.text.slice(first.length).trim(),72)];
   for(let i=0;i<parts.length;i++){
    if(job.run!==activeRun)break;
    send('working','Preparing natural speech '+(i+1)+'/'+parts.length+'…',job.run);
    const result=await synth.generate(parts[i],{voice:VOICE,speed:1});
    // ONNX WASM can occupy a worker task for seconds. Yield to queued stop messages
    // before emitting audio or starting another chunk.
    await new Promise(resolve=>setTimeout(resolve,0));
    if(job.run!==activeRun)break;
    const audio=new Float32Array(result.audio);
    if(!audio.length||audio.length>24000*80||result.sampling_rate!==24000||!audio.every(Number.isFinite))throw Error('Invalid speech audio');
    self.postMessage({state:'audio',run:job.run,audio,rate:result.sampling_rate},[audio.buffer]);
   }
   if(job.run===activeRun)send('done','Natural speech ready',job.run);
  }catch{if(job.run===activeRun)send('error','Natural speech generation failed. Try again or use a device voice.',job.run)}
 }
 running=false;for(const run of stopRuns.splice(0))send('stopped','Stopped',run);
}
self.onmessage=({data:m})=>{
 if(m.type==='load'){load();return}
 if(m.type==='stop'){activeRun=m.run;pending=null;if(running)stopRuns.push(m.run);else send('stopped','Stopped',m.run);return}
 if(m.type==='speak'){
  const text=String(m.text||'').trim().slice(0,540);
  if(!synth||!text){send('error','Natural voice is not ready',m.run);return}
  activeRun=m.run;pending={text,run:m.run};process();
 }
};
