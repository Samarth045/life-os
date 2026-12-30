// Deploy in your own Cloudflare Workers account. Never put either secret in this file.
// Bind GROQ_API_KEY and LIFE_OS_TOKEN as encrypted Worker secrets.
const ORIGIN='https://samarth045.github.io';
const UPSTREAM='https://api.groq.com/openai/v1';
const ROUTES=Object.freeze({'/models':'GET','/chat/completions':'POST','/audio/transcriptions':'POST','/audio/speech':'POST'});
const MODELS=Object.freeze({'/chat/completions':'openai/gpt-oss-120b','/audio/transcriptions':'whisper-large-v3-turbo','/audio/speech':'canopylabs/orpheus-v1-english'});
const MAX_AUDIO=4*1024*1024;
function headers(origin,extra={}){
 const h=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin',...extra});
 if(origin===ORIGIN){h.set('Access-Control-Allow-Origin',ORIGIN);h.set('Access-Control-Expose-Headers','X-Life-OS-Error');}
 return h;
}
function failure(status,code,origin){return new Response(JSON.stringify({error:code}),{status,headers:headers(origin,{'Content-Type':'application/json','X-Life-OS-Error':code})})}
async function validToken(header,secret){
 if(typeof secret!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(secret)||typeof header!=='string'||!/^Bearer [A-Za-z0-9_-]{32,128}$/.test(header))return false;
 const enc=new TextEncoder(),a=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(header.slice(7)))),b=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(secret)));
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
async function limitedBody(req,max){
 if(Number(req.headers.get('content-length')||0)>max)throw Error('large');
 const reader=req.body?.getReader();if(!reader)throw Error('body');const chunks=[];let len=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;if(len>max){await reader.cancel();throw Error('large')}chunks.push(value)}}finally{reader.releaseLock()}
 const result=new Uint8Array(len);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength}return result;
}
export async function gateway(request,env,fetchImpl=fetch){
 const origin=request.headers.get('Origin'),url=new URL(request.url),path=url.pathname,method=Object.hasOwn(ROUTES,path)?ROUTES[path]:null;
 if(origin!==ORIGIN)return failure(403,'origin-denied',origin);
 if(!method||url.search)return failure(404,'route-denied',origin);
 if(request.method==='OPTIONS'){
  if(request.headers.get('Access-Control-Request-Method')!==method)return failure(405,'method-denied',origin);
  return new Response(null,{status:204,headers:headers(origin,{'Access-Control-Allow-Methods':method+', OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, Cache-Control, Pragma','Access-Control-Max-Age':'600'})});
 }
 if(request.method!==method)return failure(405,'method-denied',origin);
 if(!/^gsk_[A-Za-z0-9_-]{15,200}$/.test(env.GROQ_API_KEY||'')||!/^[A-Za-z0-9_-]{32,128}$/.test(env.LIFE_OS_TOKEN||''))return failure(503,'gateway-config',origin);
 if(!await validToken(request.headers.get('Authorization'),env.LIFE_OS_TOKEN))return failure(401,'gateway-auth',origin);
 const h=new Headers({'Authorization':'Bearer '+env.GROQ_API_KEY});let body;
 if(method==='POST'){
  const type=request.headers.get('Content-Type')||'';
  try{
   if(path==='/audio/transcriptions'){
    if(!/^multipart\/form-data;\s*boundary=/i.test(type))return failure(400,'input-invalid',origin);
    const raw=await limitedBody(request,MAX_AUDIO+16384);
    const form=await new Response(raw,{headers:{'Content-Type':type}}).formData(),file=form.get('file');
    if(form.getAll('file').length!==1||!(file instanceof Blob)||!file.size||file.size>MAX_AUDIO||form.get('model')!==MODELS[path])return failure(400,'input-invalid',origin);
    // Rebuild with only allowed fields, discarding unknown form fields.
    body=new FormData();body.append('model',MODELS[path]);body.append('file',file,file.name||'voice.m4a');body.append('response_format','json');
   }else{
    if(!/^application\/json(?:;|$)/i.test(type))return failure(400,'input-invalid',origin);
    const obj=JSON.parse(new TextDecoder().decode(await limitedBody(request,64000)));
    if(!obj||obj.model!==MODELS[path])return failure(400,'input-invalid',origin);
    if(path==='/chat/completions'){
     const messages=obj.messages;
     if(!Array.isArray(messages)||messages.length!==2||messages[0]?.role!=='system'||messages[1]?.role!=='user'||typeof messages[0].content!=='string'||messages[0].content.length>2000||typeof messages[1].content!=='string'||!messages[1].content.trim()||messages[1].content.length>6500)return failure(400,'input-invalid',origin);
     body=JSON.stringify({model:MODELS[path],messages:messages.map(({role,content})=>({role,content})),reasoning_effort:obj.reasoning_effort==='low'?'low':'medium',max_completion_tokens:obj.reasoning_effort==='low'?700:1800,temperature:.25,stream:false});
    }else{
     if(typeof obj.input!=='string'||!obj.input.trim()||obj.input.length>200||obj.voice!=='troy')return failure(400,'input-invalid',origin);
     body=JSON.stringify({model:MODELS[path],input:obj.input,voice:'troy',response_format:'wav'});
    }
    h.set('Content-Type','application/json');
   }
  }catch(err){return failure(err?.message==='large'?413:400,'input-invalid',origin)}
 }
 let result;
 try{result=await fetchImpl.call(globalThis,UPSTREAM+path,{method,headers:h,body,redirect:'error',signal:request.signal});}
 catch{return failure(502,'groq-unreachable',origin)}
 if(!result.ok){const status=result.status;return failure(status,'groq-http-'+status,origin)}
 const contentType=result.headers.get('Content-Type')||'';
 if(path==='/audio/speech'?!/^(audio\/|application\/octet-stream)/i.test(contentType):!/^application\/json/i.test(contentType))return failure(502,'groq-response-invalid',origin);
 return new Response(result.body,{status:200,headers:headers(origin,{'Content-Type':contentType})});
}
export default {fetch(request,env){return gateway(request,env)}};
