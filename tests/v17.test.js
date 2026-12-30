import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ConversationMemory,insightPrompt} from '../conversation.js';
import {NeuralVoice} from '../neural-voice.js';
import {emptyState,normalize} from '../core.js';

test('online context contains only explicitly added recent general exchanges',()=>{
 const mem=new ConversationMemory();
 assert.equal(mem.prompt('Explain AWS'),'Explain AWS');
 assert.equal(mem.add('Explain AWS','AWS is a cloud platform.'),true);
 assert.equal(mem.add('What about my salary?','Private record'),false);
 assert.equal(mem.add('Explain containers','Containers package apps.'),true);
 assert.match(mem.prompt('Why?'),/Containers package apps/);
 assert.doesNotMatch(mem.prompt('Why?'),/salary|Private record/);
 assert.equal(mem.prompt('What is my budget?'),'What is my budget?');
 mem.add('Explain DNS','DNS resolves names.');
 assert.equal(mem.count,2);assert.doesNotMatch(mem.prompt('Why?'),/AWS is a cloud/);
 mem.clear();assert.equal(mem.prompt('Why?'),'Why?');
});
test('explicit insight prompt only includes bounded read-only answer text, rejects sensitive fields and actions',()=>{
 const record={source:'Verified local records',text:'Recorded study time: 40 minutes.',recordRefs:[{id:'private-record-identifier'}]};
 const prompt=insightPrompt('How is my study?',record);
 assert.match(prompt,/40 minutes/);assert.doesNotMatch(prompt,/private-record-identifier/);
 assert.equal(insightPrompt('Review',{...record,text:'API key: gsk_fake_secret_not_live'}),'');
 assert.equal(insightPrompt('Review',{...record,draft:{}}),'');
 assert.equal(insightPrompt('Review',{...record,source:'Online AI · Groq · unverified'}),'');
});
test('natural voice preference persists but no key or raw audio in settings',()=>{
 const s=emptyState();assert.equal(s.settings.naturalVoice,false);s.settings.naturalVoice=true;s.settings.privateAudio='x';
 const settings=normalize(s).settings;assert.equal(settings.naturalVoice,true);assert.equal(settings.privateAudio,undefined);
});
test('Kokoro worker ignores stale audio and can retry after a loading failure',async()=>{
 let worker;const messages=[];
 const voice=new NeuralVoice(()=>{},()=>{},()=>worker={postMessage(m){messages.push(m)},terminate(){}},()=>({state:'running',resume:async()=>{},close:async()=>{},createBuffer(c,n,r){return {duration:n/r,numberOfChannels:c,sampleRate:r,length:n,copyToChannel(){},getChannelData(){return new Float32Array(n)}}}}));
 voice.load();worker.onmessage({data:{state:'error',text:'download failed',run:0}});assert.equal(voice.state,'error');
 voice.load();worker.onmessage({data:{state:'ready',text:'ready'}});assert.equal(voice.ready,true);
 await voice.speak('A test sentence.');const run=messages.at(-1).run;voice.stop();worker.onmessage({data:{state:'audio',run,audio:new Float32Array(24000),rate:24000}});assert.equal(voice.player.buffers.length,0);
 voice.unload();assert.equal(voice.ready,false);
});
test('real Kokoro runner is pinned and uses same-origin runtime, not hosted inference',async()=>{
 const runner=await readFile(new URL('../tts-worker.js',import.meta.url),'utf8');const kokoro=await readFile(new URL('../vendor/kokoro/kokoro.js',import.meta.url),'utf8');assert.match(runner,/dtype:'q8',device:'wasm'/);assert.match(kokoro,/1939ad2a8e416c0acfeecc08a694d14ef25f2231/);assert.match(kokoro,/\.\/af_heart\.bin/);assert.doesNotMatch(kokoro,/resolve\/main\/voices/);
});
