export const CPU_MODELS=[{id:'cpu135',name:'SmolLM2 135M CPU',tier:'Maximum compatibility',memory:'137 MB model weights · extra runtime memory',desc:'Works without WebGPU. Compact assistant for short explanations; limited reasoning capacity.'},{id:'cpu360',name:'SmolLM2 360M CPU',tier:'CPU advanced',memory:'363 MB model weights · extra runtime memory',desc:'Larger CPU model. Slower on phones; use Wi-Fi to download.'}];
export function conciseCpuMessages(messages){
 const input=String(messages.find(x=>x.role==='user')?.content||'');
 if(!input.includes('Verified answer (may be truncated):')&&!input.includes('Aggregate record context (private local inference only):'))return [{role:'system',content:'Answer the current question concisely. If unclear, ask a question. Do not invent personal facts or offer medical, unsafe dieting or investment advice.'},{role:'user',content:input.slice(0,900)}];
 const question=(input.match(/Question: ([\s\S]*?)\nVerified answer/)?.[1]||input).slice(0,450);
 const facts=input.match(/Verified answer \(may be truncated\): ([\s\S]*?)\nAggregate record context/)?.[1]?.trim()||'';
 const context=(facts||input.match(/Aggregate record context \(private local inference only\):\n([\s\S]*?)(?:\nHandbook excerpt|\nIf the evidence)/)?.[1]||'No verified facts provided.').slice(0,800);
 return [{role:'system',content:'You are a helpful assistant. Use the supplied facts. Do not invent facts or give medical, dieting, or investment advice. Be brief.'},{role:'user',content:'Question: '+question+'\nFacts: '+context+'\nGive a short answer using only these facts.'}];
}
export function repetitiveAnswer(text){
 const words=String(text).toLowerCase().match(/[a-z0-9]+/g)||[];if(words.length<12)return false;
 const seen=new Map();for(let i=0;i+4<=words.length;i++){const k=words.slice(i,i+4).join(' ');const n=(seen.get(k)||0)+1;if(n>=4)return true;seen.set(k,n)}return false;
}
export class CpuEngine {
 constructor(worker){this.worker=worker;this.current=null;this.chat={completions:{create:opts=>this.generate(opts)}}}
 static load(worker,model,progress){return new Promise((resolve,reject)=>{
  const engine=new CpuEngine(worker);
  worker.onmessage=({data:m})=>{if(m.type==='progress')progress(m.text);else if(m.type==='ready'){worker.onmessage=({data:v})=>engine.onMessage(v);worker.onerror=()=>engine.onMessage({type:'error',text:'CPU worker failed'});resolve(engine)}else if(m.type==='error')reject(Error(m.text))};
  worker.onerror=()=>reject(Error('Could not run local CPU worker'));worker.postMessage({type:'load',model});
 })}
 onMessage(m){const r=this.current;if(!r)return;if(m.type==='token')r.items.push(m.text);else if(m.type==='done')r.done=true;else if(m.type==='error'){r.error=new Error(m.text);r.done=true}r.wake?.();r.wake=null}
 async *generate(opts){if(this.current)throw Error('Local model busy');const r={items:[],done:false,error:null,wake:null};this.current=r;
 try{const messages=conciseCpuMessages(opts.messages);this.worker.postMessage({type:'generate',messages,maxTokens:Math.min(80,opts.max_tokens||72)});while(!r.done||r.items.length){if(r.items.length){yield {choices:[{delta:{content:r.items.shift()}}]};continue}await new Promise(resolve=>r.wake=resolve)}if(r.error)throw r.error}finally{this.current=null}
 }
 interruptGenerate(){this.worker.postMessage({type:'interrupt'})}
 async unload(){if(this.current){this.current.done=true;this.current.wake?.()}this.worker.terminate()}
}
