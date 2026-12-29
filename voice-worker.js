import {prepareLocalWasm} from './wasm-loader.js';
// Browser-only speech-to-text. The worker downloads public model weights; no recorded
// audio is transmitted. Runtime and public model files can be cached by the browser.
import {pipeline,env} from './vendor/whisper/transformers.min.js';
env.allowLocalModels=false;
env.allowRemoteModels=true;
env.remoteHost='https://huggingface.co/';
env.useBrowserCache=true;
env.backends.onnx.wasm.wasmPaths=new URL('./vendor/whisper/',import.meta.url).href;
env.backends.onnx.wasm.numThreads=1;
env.backends.onnx.wasm.proxy=false;
let transcriber=null,kind=null,busy=false,lastProgress=0;
const status=(state,text,progress)=>self.postMessage({state,text,progress});
self.onmessage=async ({data:m})=>{
 if(busy)return;busy=true;
 try{
  if(m.type==='load'){
   status('loading','Verifying local speech runtime…',0);await prepareLocalWasm(env);
   if(transcriber)await transcriber.dispose?.();transcriber=null;
   kind=m.model==='multi'?'multi':'english';
   const model=kind==='multi'?'Xenova/whisper-tiny':'Xenova/whisper-tiny.en';
   status('loading','Loading local speech runtime…',0);
   transcriber=await pipeline('automatic-speech-recognition',model,{device:'wasm',dtype:'q8',progress_callback:p=>{
    if(p.status==='progress'&&(Date.now()-lastProgress>200||p.progress===100)){lastProgress=Date.now();status('loading','Downloading '+String(p.file||'speech model').split('/').at(-1),Number(p.progress)||0);}
    else if(p.status==='initiate')status('loading','Preparing speech model files…');
   }});
   status('ready','Whisper is ready on this device',100);
  }else if(m.type==='transcribe'){
   if(!transcriber)throw Error('Load the local speech model first.');
   if(!(m.audio instanceof Float32Array)||!m.audio.length||m.audio.length>16000*35)throw Error('Invalid or too-long audio.');
   status('transcribing','Transcribing locally…');
   const out=await transcriber(m.audio,kind==='multi'?{task:'transcribe',return_timestamps:false}:{return_timestamps:false});
   const text=String(Array.isArray(out)?out[0]?.text:out?.text||'').trim();
   self.postMessage({state:'transcript',text});
  }
 }catch(err){status('error',String(err?.message||'Speech model unavailable.').slice(0,220))}
 finally{busy=false}
};
