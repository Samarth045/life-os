import {prepareLocalWasm} from './wasm-loader.js';
import {pipeline,env,TextStreamer,InterruptableStoppingCriteria} from './vendor/whisper/transformers.min.js';
env.allowLocalModels=false;env.allowRemoteModels=true;env.remoteHost='https://huggingface.co/';env.useBrowserCache=true;
env.backends.onnx.wasm.wasmPaths=new URL('./vendor/whisper/',import.meta.url).href;env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;
const models={cpu135:'onnx-community/SmolLM2-135M-Instruct-ONNX-MHA',cpu360:'onnx-community/SmolLM2-360M-Instruct-ONNX'};
let generator=null,busy=false,stopping=null,last=0;
const send=(type,text)=>self.postMessage({type,text});
self.onmessage=async({data:m})=>{
 if(m.type==='interrupt'){stopping?.interrupt();return}if(busy)return;busy=true;
 try{
  if(m.type==='load'){
   if(!models[m.model])throw Error('Unsupported CPU model');
   send('progress','Verifying local CPU runtime…');await prepareLocalWasm(env);
   generator=await pipeline('text-generation',models[m.model],{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&(Date.now()-last>250||p.progress===100)){last=Date.now();send('progress','Downloading '+String(p.file||'model').split('/').at(-1)+' · '+Math.round(p.progress||0)+'%')}else if(p.status==='initiate')send('progress','Preparing local model files…')}});
   send('ready','CPU language model ready');
  }else if(m.type==='generate'){
   if(!generator)throw Error('Model not initialized');
   stopping=new InterruptableStoppingCriteria();
   const streamer=new TextStreamer(generator.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:text=>send('token',text)});
   await generator(m.messages,{max_new_tokens:Math.min(160,Math.max(16,m.maxTokens||100)),do_sample:false,repetition_penalty:1.18,no_repeat_ngram_size:4,return_full_text:false,streamer,stopping_criteria:stopping});
   send('done','');
  }
 }catch(e){send('error',String(e?.message||'Local CPU inference failed').slice(0,220))}
 finally{busy=false;stopping=null}
};
