import test from 'node:test';
import assert from 'node:assert/strict';
import {PrivateVoice} from '../voice.js';
import {CloudCapture} from '../cloud-assistant.js';
import {assistantRoute,conversationalFallback,generalQuestion,localLanguageQuestion,GENERAL_SOURCE} from '../unified-assistant.js';
import {readFile} from 'node:fs/promises';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const limits={load:12,loadTotal:35,permission:12,transcribing:12};
test('Whisper load timeout unlocks chat and terminates a hung worker',async()=>{
 const v=new PrivateVoice(()=>{},()=>{},limits);let stopped=0;
 v.worker={terminate(){stopped++}};v.set('loading','Initializing');
 await delay(30);assert.equal(v.state,'error');assert.match(v.message,/timed out/);assert.equal(stopped,1);assert.equal(v.worker,null);
});
test('repeated model progress cannot keep a hung download alive forever',async()=>{
 const v=new PrivateVoice(()=>{},()=>{},{...limits,load:50,loadTotal:25});v.set('loading','Downloading');
 for(let i=0;i<3;i++){await delay(5);v.set('loading','Still downloading')}
 await delay(30);assert.equal(v.state,'error');assert.match(v.message,/timed out/);
});
test('local transcription timeout drops microphone work and remains retryable',async()=>{
 const v=new PrivateVoice(()=>{},()=>{},limits);let stopped=0;v.stream={getTracks:()=>[{stop(){stopped++}}]};v.worker={terminate(){stopped++}};v.set('transcribing','Working');
 await delay(30);assert.equal(v.state,'error');assert.equal(stopped,2);assert.equal(v.worker,null);assert.equal(v.stream,null);
 v.set('ready','Retry ready');await delay(20);assert.equal(v.state,'ready');
});
test('explicit unload clears local input deadlines and does not resurrect errors',async()=>{
 const v=new PrivateVoice(()=>{},()=>{},limits);v.set('loading','Working');v.unload();await delay(35);assert.equal(v.state,'idle');
});
test('cloud recorder stop without an onstop event times out and releases tracks',async()=>{
 const c=new CloudCapture(()=>{},{permission:12,stopping:12});let stopped=0;c.state='recording';c.recorder={state:'recording',stop(){this.state='inactive'}};c.stream={getTracks:()=>[{stop(){stopped++}}]};
 c.stop();await delay(30);assert.equal(c.state,'error');assert.equal(c.recorder,null);assert.equal(stopped,1);assert.equal(c.blob,null);
});
test('cloud microphone permission timeout rejects a later-arriving stream',async()=>{
 const oldNav=Object.getOwnPropertyDescriptor(globalThis,'navigator'),oldRec=Object.getOwnPropertyDescriptor(globalThis,'MediaRecorder');
 let grant,stopped=0;const events=[];
 try{
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:()=>new Promise(r=>grant=r)}}});
  Object.defineProperty(globalThis,'MediaRecorder',{configurable:true,value:class{}});
  const c=new CloudCapture(m=>events.push(m),{permission:12,stopping:12});
  const start=c.start();await delay(30);assert.equal(c.state,'error');assert.match(events.at(-1),/permission timed out/);
  grant({getTracks:()=>[{stop(){stopped++}}]});await start;assert.equal(stopped,1);assert.equal(c.state,'error');assert.equal(c.stream,null);
 }finally{if(oldNav)Object.defineProperty(globalThis,'navigator',oldNav);else delete globalThis.navigator;if(oldRec)Object.defineProperty(globalThis,'MediaRecorder',oldRec);else delete globalThis.MediaRecorder}
});
test('ordinary conversational phrases route to actual general reasoning without exporting personal questions',()=>{
 const ready={checked:true,chat:true,online:true,remaining:5};
 for(const q of ["What's Kubernetes?","Tell me about container orchestration","Who is Ada Lovelace?"]){assert.equal(generalQuestion(q),true);assert.equal(assistantRoute(q,{},ready),'cloud')}
 const q='How can I improve public speaking?';assert.equal(generalQuestion(q),false);assert.equal(localLanguageQuestion(q),true);assert.equal(conversationalFallback(q,{title:'Your next steps'},{localReady:true}).source,GENERAL_SOURCE);assert.equal(assistantRoute(q,{},ready),'local');
 for(const p of ["What's my balance?","Tell me about my finances","How can I review my journal?"]){assert.equal(generalQuestion(p),false);assert.equal(localLanguageQuestion(p),false)}
 const greeting=conversationalFallback('Hi',null);assert.equal(assistantRoute('Hi',greeting,ready),'local');
});
test('visible recovery for partial speech, failed connection and microphone load, without uploading private data',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/naturalPlayer\.reset\(\);speechNotice=reason\+' Choose Private natural voice/);
 assert.match(app,/function assistantInputBusy[^\n]*\['permission','recording','transcribing'\]\.includes\(voice.state\)/);
 assert.match(app,/rememberedCloud&&!cloudSession.checked\)cloudRestoreAttempted=false/);
 assert.match(app,/Online speech model.*Not verified/);
 assert.match(app,/voiceConversation&&v==='error'\?voice.message/);
});
