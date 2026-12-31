import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalSpeechRoute,CLOUD_SOURCE} from '../unified-assistant.js';
import {NeuralVoice} from '../neural-voice.js';
import {readFile} from 'node:fs/promises';
const availability={checked:true,tts:true,online:true,remaining:3,localReady:true};
const message={id:'p',text:'Your recorded study time is 30 minutes.',source:'Verified local records'};
test('connected human-like speech wins even if the local recognizer and engine are ready',()=>{
 assert.equal(naturalSpeechRoute(message,availability,{approvedScript:'Your recorded study time is 30 minutes.',eligible:true}),'cloud');
 assert.equal(naturalSpeechRoute(message,availability,{sessionApproved:true,eligible:true}),'cloud');
 assert.equal(naturalSpeechRoute({...message,source:CLOUD_SOURCE},availability,{eligible:true}),'cloud');
});
test('private speech requires explicit review or session consent; unavailable cloud stays local',()=>{
 assert.equal(naturalSpeechRoute(message,availability,{interactive:true,eligible:true}),'review');
 assert.equal(naturalSpeechRoute(message,availability,{eligible:true}),'local');
 for(const opt of [{eligible:false,sessionApproved:true},{eligible:true,forceLocal:true,sessionApproved:true}])assert.equal(naturalSpeechRoute(message,availability,opt),'local');
 for(const state of [{...availability,remaining:0},{...availability,tts:false},{...availability,online:false}])assert.equal(naturalSpeechRoute(message,state,{eligible:true,sessionApproved:true}),'local');
});
function setup(){
 const workers=[],events=[],failures=[];
 const ctx={state:'suspended',resume:()=>Promise.resolve(),close:()=>Promise.resolve()};
 const voice=new NeuralVoice(()=>events.push(voice.message),(...args)=>failures.push(args),()=>{const w={messages:[],terminated:false,postMessage(m){this.messages.push(m)},terminate(){this.terminated=true}};workers.push(w);return w},()=>ctx,{load:100,loadTotal:200,first:100,chunk:100,total:200,cancel:15});
 const ready=w=>w.onmessage({data:{state:'ready',text:'Ready'}});
 return {voice,workers,events,failures,ready};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('hung cancellation restarts from cached model and dispatches newest narration exactly once',async()=>{
 const {voice,workers,ready,failures}=setup();
 voice.load();ready(workers[0]);await voice.speak('Old reply.');await voice.speak('New reply.');
 await wait(35);assert.equal(workers[0].terminated,true);assert.equal(workers.length,2);assert.equal(voice.currentText,'New reply.');assert.equal(voice.state,'loading');
 ready(workers[1]);assert.equal(workers[1].messages.filter(m=>m.type==='speak').length,1);assert.equal(workers[1].messages.at(-1).text,'New reply.');assert.equal(failures.length,0);voice.unload();
});
test('stop during model reload clears queued narration without speaking it later',async()=>{
 const {voice,workers,ready}=setup();voice.load();ready(workers[0]);await voice.speak('Old reply.');await voice.speak('Queued reply.');await wait(35);voice.stop();ready(workers[1]);assert.equal(workers[1].messages.filter(m=>m.type==='speak').length,0);assert.equal(voice.currentText,'');voice.unload();
});
test('speech can queue during initialization; generation deadline starts only once loaded',async()=>{
 const {voice,workers,ready}=setup();assert.equal(await voice.speak('A private reply.'),true);assert.equal(voice.state,'loading');assert.equal(workers[0].messages.length,1);ready(workers[0]);assert.equal(workers[0].messages.at(-1).type,'speak');voice.unload();
});
test('local neural speech automatically recovers to verified device voice',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const region=app.slice(app.indexOf('function requestSpeech'),app.indexOf('function leaveUnified'));
 assert.doesNotMatch(region,/startDeviceSpeech\(/);
 assert.match(region,/speakReply\(narration,message.id\)/);assert.doesNotMatch(region,/cloudSession\.speak/);assert.match(app,/function recoverSpeech[^\n]*startDeviceSpeech/);
 assert.match(app,/unified-local-natural/);assert.match(app,/data-reply-retry/);
 assert.match(app,/id="studio-chat" tabindex="0" role="region"/);
 assert.match(app,/act==='chat-latest'/);assert.match(app,/visualViewport\?\.addEventListener/);
});
