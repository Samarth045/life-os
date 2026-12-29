import {prepareLocalWasm} from './wasm-loader.js';
// Text is synthesized locally; only model assets and a public speaker embedding download.
import {pipeline,env} from './vendor/whisper/transformers.min.js';
env.allowLocalModels=false;env.allowRemoteModels=true;env.remoteHost='https://huggingface.co/';env.useBrowserCache=true;
env.backends.onnx.wasm.wasmPaths=new URL('./vendor/whisper/',import.meta.url).href;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;
let synth=null,busy=false,last=0;
const send=(state,text)=>self.postMessage({state,text});
self.onmessage=async({data:m})=>{
 if(busy)return;busy=true;
 try{
  if(m.type==='load'){send('loading','Verifying local neural voice runtime…');await prepareLocalWasm(env);synth=await pipeline('text-to-speech','Xenova/speecht5_tts',{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&(Date.now()-last>300||p.progress===100)){last=Date.now();send('loading','Downloading '+String(p.file||'voice model').split('/').at(-1)+' · '+Math.round(p.progress||0)+'%')}}});send('ready','Neural speech ready');}
  else if(m.type==='speak'){
   if(!synth)throw Error('Load neural speech first');
   const text=String(m.text||'').slice(0,360);if(!text.trim())throw Error('No text to speak.');
   send('working','Synthesizing speech locally…');
   const result=await synth(text,{speaker_embeddings:'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/speaker_embeddings.bin'});
   const audio=new Float32Array(result.audio);if(!audio.length)throw Error('No speech generated');
   self.postMessage({state:'audio',audio,rate:result.sampling_rate},[audio.buffer]);
  }
 }catch(e){send('error',String(e?.message||'Neural voice unavailable').slice(0,200))}
 finally{busy=false}
};
