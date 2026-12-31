import test from 'node:test';
import assert from 'node:assert/strict';
import {NeuralVoice,VOICE_DEADLINES} from '../neural-voice.js';
import {readFile} from 'node:fs/promises';
import {VoiceUI} from '../voice-ui.js';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup(deadlines={load:12,first:12,chunk:12,total:100}){
 let worker,terminated=0;const failures=[],events=[],messages=[];
 const context={state:'suspended',resume:async()=>{},close:async()=>{},createBuffer(c,n,r){const data=new Float32Array(n);return {duration:n/r,numberOfChannels:c,sampleRate:r,length:n,copyToChannel(a){data.set(a)},getChannelData(){return data}}}};
 const voice=new NeuralVoice(()=>events.push(voice.state),(text,detail)=>failures.push({text,...detail}),()=>worker={postMessage(m){messages.push(m)},terminate(){terminated++}},()=>context,deadlines);
 const ready=()=>{voice.load();worker.onmessage({data:{state:'ready',text:'ready'}})};
 return {voice,failures,events,messages,ready,get worker(){return worker},get terminated(){return terminated}};
}
test('natural voice has bounded first-chunk and total deadlines',()=>{assert.equal(VOICE_DEADLINES.first,45000);assert.ok(VOICE_DEADLINES.chunk>VOICE_DEADLINES.first);assert.ok(VOICE_DEADLINES.total<=180000);assert.ok(VOICE_DEADLINES.cancel>VOICE_DEADLINES.chunk)});
test('stalled generation terminates worker and reports original narration once',async()=>{
 const x=setup();x.ready();await x.voice.speak('A short private answer.');const old=x.worker;const run=x.messages.at(-1).run;
 await wait(40);assert.equal(x.voice.state,'error');assert.equal(x.voice.ready,false);assert.equal(x.terminated,1);assert.equal(x.failures.length,1);assert.match(x.failures[0].message,/too long/);assert.equal(x.failures[0].partial,false);
 old.onmessage({data:{state:'done',run}});assert.equal(x.failures.length,1);assert.equal(x.voice.state,'error');
});
test('cancel retains a healthy worker, ignores stale events and terminates a stalled worker',async()=>{
 const x=setup({load:50,first:50,chunk:50,total:100,cancel:15});x.ready();await x.voice.speak('Please read this.');const old=x.worker,run=x.messages.at(-1).run;x.voice.stop();assert.equal(x.terminated,0);assert.equal(x.voice.state,'ready');const stop=x.messages.at(-1).run;old.onmessage({data:{state:'error',run,text:'stale'}});old.onmessage({data:{state:'stopped',run:stop,text:'Stopped'}});await wait(25);assert.equal(x.voice.ready,true);assert.equal(x.failures.length,0);
 await x.voice.speak('A new sentence.');x.voice.stop();await wait(30);assert.equal(x.terminated,1);assert.equal(x.voice.state,'error');x.voice.unload();
});
test('loading without progress terminates and offers retry',async()=>{const x=setup();x.voice.load();await wait(35);assert.equal(x.voice.state,'error');assert.equal(x.terminated,1);assert.equal(x.failures.length,0);x.ready();assert.equal(x.voice.ready,true);x.voice.unload()});
test('partial audio timeout does not masquerade as an unspoken reply',async()=>{
 const x=setup({load:50,first:50,chunk:15,total:100});x.ready();await x.voice.speak('Playback begins but fails later.');const run=x.messages.at(-1).run;x.worker.onmessage({data:{state:'audio',run,audio:new Float32Array(24000),rate:24000}});assert.equal(x.voice.player.buffers.length,1);await wait(40);assert.equal(x.failures[0].partial,true);assert.equal(x.voice.state,'error');
});
test('successful speech cancels deadlines and retains audio for replay',async()=>{
 const x=setup({load:50,first:50,chunk:15,total:100});x.ready();await x.voice.speak('Completed reply.');const run=x.messages.at(-1).run;
 x.worker.onmessage({data:{state:'audio',run,audio:new Float32Array(24000),rate:24000}});x.worker.onmessage({data:{state:'done',run}});await wait(40);assert.equal(x.failures.length,0);assert.equal(x.voice.player.buffers.length,1);assert.equal(x.voice.state,'playable');x.voice.unload();
});
test('mobile replies have single scroll surface and per-reply audio recovery',async()=>{
 const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');const [app,css,worker]=await Promise.all([read('app.js'),read('styles.css'),read('tts-worker.js')]);
 assert.match(css,/\.shell\[data-view="ai"\] \.chat-panel \.chat-area\{[^}]*max-height:none;overflow:visible/);
 assert.doesNotMatch(css,/#assistant-voice-live\[data-floating="true"\]\{position:fixed/);
 assert.match(app,/data-reply-audio/);assert.match(app,/data-action="unified-device-speech"/);assert.match(app,/chat\.slice\(start\)\.map/);assert.match(worker,/splitSpeech\(job\.text,64\)/);
});

test('rapid restart waits for old cancellation before starting new generation deadline',async()=>{
 const x=setup({load:50,first:15,chunk:30,total:100,cancel:85});x.ready();await x.voice.speak('Old speech.');const old=x.messages.at(-1).run;x.voice.stop();const stopped=x.messages.at(-1).run;await x.voice.speak('New speech.');assert.equal(x.messages.at(-1).type,'stop');assert.match(x.voice.message,/Waiting/);await wait(30);assert.equal(x.terminated,0);assert.equal(x.voice.ready,true);x.worker.onmessage({data:{state:'audio',run:old,audio:new Float32Array(240),rate:24000}});assert.equal(x.voice.received,0);x.worker.onmessage({data:{state:'stopped',run:stopped}});assert.equal(x.messages.at(-1).type,'speak');assert.equal(x.messages.at(-1).text,'New speech.');const run=x.messages.at(-1).run;x.worker.onmessage({data:{state:'audio',run,audio:new Float32Array(240),rate:24000}});x.worker.onmessage({data:{state:'done',run}});assert.equal(x.voice.ready,true);assert.equal(x.failures.length,0);x.voice.unload();
});
test('repeated stop while waiting discards queued speech without another stop or deadline',async()=>{
 const x=setup({load:50,first:15,chunk:30,total:100,cancel:80});x.ready();await x.voice.speak('Old speech.');x.voice.stop();const stop=x.messages.at(-1).run;await x.voice.speak('Queued speech.');x.voice.stop();x.voice.stop();assert.equal(x.messages.at(-1).run,stop);x.worker.onmessage({data:{state:'stopped',run:stop}});assert.equal(x.messages.at(-1).type,'stop');assert.equal(x.voice.ready,true);assert.equal(x.voice.currentText,'');await wait(25);assert.equal(x.terminated,0);x.voice.unload()
});
