import test from 'node:test';
import assert from 'node:assert/strict';
import {NaturalVoicePlayer} from '../natural-voice.js';
import {CloudSession,cloudPrompt} from '../cloud-assistant.js';
import {chooseLocalVoice} from '../voice.js';
import {readFile} from 'node:fs/promises';
function context(state='running'){
 const nodes=[];return {state,currentTime:0,destination:{},nodes,resume(){this.state='running';return Promise.resolve()},close(){return Promise.resolve()},async decodeAudioData(){return {duration:1}},createBufferSource(){const node={connect(){},disconnect(){},start(t){this.when=t},stop(){this.stopped=true}};nodes.push(node);return node}}
}
const wav=()=>{const b=new Uint8Array(48),v=new DataView(b.buffer);for(const [i,t] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])b.set(new TextEncoder().encode(t),i);v.setUint32(4,40,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(40,4,true);return new Blob([b],{type:'audio/wav'})};
test('voice playback schedules the first phrase without waiting for later phrases and replays without network',async()=>{
 const ctx=context(),p=new NaturalVoicePlayer(()=>{},()=>ctx);assert.equal(p.prime(),true);const run=p.begin();assert.equal(await p.add(wav(),run),true);assert.equal(p.state,'playing');assert.equal(ctx.nodes.length,1);assert.equal(await p.add(wav(),run),true);assert.equal(ctx.nodes.length,2);assert.ok(ctx.nodes[1].when>=ctx.nodes[0].when+1);p.finish(run);ctx.nodes.forEach(n=>n.onended());assert.equal(p.state,'ready');await p.play();assert.equal(ctx.nodes.length,4);p.reset();assert.ok(ctx.nodes.slice(2).every(n=>n.stopped));assert.equal(p.buffers.length,0);
});
test('autoplay-blocked playback can start on a user tap, without re-synthesizing',async()=>{
 const ctx=context('suspended'),p=new NaturalVoicePlayer(()=>{},()=>ctx);p.context=ctx;const run=p.begin();await p.add(wav(),run);p.finish(run);assert.equal(p.state,'blocked');assert.equal(ctx.nodes.length,0);assert.equal(await p.play(),true);assert.equal(ctx.nodes.length,1);assert.equal(p.state,'playing');
});
test('interrupting a pending decode prevents stale speech from starting',async()=>{
 const ctx=context();let resolve;ctx.decodeAudioData=()=>new Promise(r=>resolve=r);const p=new NaturalVoicePlayer(()=>{},()=>ctx);p.prime();const run=p.begin(),old=p.add(wav(),run);await new Promise(r=>setImmediate(r));p.reset();resolve({duration:1});assert.equal(await old,false);assert.equal(ctx.nodes.length,0);assert.equal(p.state,'idle');
});
test('progressive provider audio delivers each phrase before the subsequent request',async()=>{
 let requests=0;const order=[];const s=new CloudSession(async()=>{order.push('request '+(++requests));return new Response(wav(),{headers:{'Content-Type':'audio/wav'}})});s.connect('gsk_fake_test_only_123456789012');
 const value='Here is one natural short sentence with a clear point. '.repeat(6).trim();
 await s.speakLong(value,()=>{},async (_clip,i)=>order.push('clip '+i));assert.ok(requests>1);assert.deepEqual(order.slice(0,4),['request 1','clip 1','request 2','clip 2']);
});
test('voice prompt favors natural single-request answers and enhanced on-device English voices',()=>{
 const body=cloudPrompt('How does it work?',{voice:true});assert.match(body.messages[0].content,/under 190 characters/);assert.match(body.messages[0].content,/stage directions/);
 assert.equal(chooseLocalVoice([{name:'Basic',lang:'en-IN',voiceURI:'basic',localService:true},{name:'Enhanced',lang:'en-US',voiceURI:'enhanced',localService:true},{name:'Neural',lang:'en-IN',voiceURI:'remote',localService:false}]).voiceURI,'enhanced');
});
test('voice replies stay local and cloud recording requires session consent',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const speech=app.slice(app.indexOf('async function unifiedSpeak'),app.indexOf('function leaveUnified'));
 assert.match(speech,/speakReply\(narration,message.id\)/);assert.doesNotMatch(speech,/cloudSession\.speak/);
 assert.match(app,/!onlineVoiceConsent\|\|!cloudCapture.blob/);assert.match(app,/transcribeOnStop=true;await cloudCapture.start\(\)/);assert.match(app,/speechEpoch===unifiedSpeechRun/);
});
