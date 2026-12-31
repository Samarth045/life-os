import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,normalize} from '../core.js';
import {recipeAnswer} from '../recipes.js';
import {generalQuestion,conversationalFallback,assistantRoute,GENERAL_SOURCE} from '../unified-assistant.js';
import {NaturalVoicePlayer,buffersToWav} from '../natural-voice.js';
import {parseWav} from '../speech-audio.js';
import {readFile} from 'node:fs/promises';
const ready={checked:true,chat:true,tts:true,online:true,remaining:5};
test('reported recipe question asks for a dish rather than displaying unrelated tracker stats',()=>{
 const s=emptyState(),a=recipeAnswer(s,'Check the recipe for the next one.');
 assert.equal(a.title,'Which recipe?');assert.match(a.text,/dish or meal/i);assert.doesNotMatch(a.text,/scheduled items|financial records/);
 assert.equal(assistantRoute('Show recipe for lunch',a,ready),'local');
});
test('recipe lookup returns actual ingredients/preparation and contextual next item survives reload',()=>{
 const s=emptyState(),list=recipeAnswer(s,'Show breakfast recipes');assert.equal(list.recordRefs.length,6);assert.match(list.text,new RegExp(list.recordRefs[0].title));
 s.chatHistory=[{id:'a',role:'ai',...list}];
 const restored=normalize(s),next=recipeAnswer(restored,'Check the recipe for the next one.',restored.chatHistory);
 assert.equal(next.title,list.recordRefs[1].title);assert.equal(next.recordRefs.length,1);assert.match(next.text,/Ingredients:/);assert.match(next.text,/Preparation:/);
 const after=recipeAnswer(restored,'How do I make it?',[{role:'ai',...next}]);assert.equal(after.title,next.title);
 const other=recipeAnswer(restored,'Another one',[{role:'ai',...next}]);assert.notEqual(other.title,next.title);
});
test('named recipe details, ingredient search and privacy scopes stay local',()=>{
 const s=emptyState();const a=recipeAnswer(s,'Show the recipe for Karnataka vegetable bisi bele bath');assert.match(a.text,/Ingredients:/);assert.match(a.title,/bisi bele bath/i);
 assert.ok(recipeAnswer(s,'Find recipes with chickpeas for lunch').recordRefs.every(x=>x.label.startsWith('Lunch')));
 assert.equal(recipeAnswer(s,'How much did I spend this week?'),null);
 s.settings.scopeWellbeing=false;assert.equal(recipeAnswer(s,'Show breakfast recipes').title,'Cookbook context disabled');
});
test('offline general questions do not imply LLM is connected or fabricate record summaries',()=>{
 for(const q of ['Explain AWS Savings Plans','Can you explain Kubernetes?','What is a neural network?']){assert.equal(generalQuestion(q),true);const r=conversationalFallback(q,{title:'Your next steps'},{onlineReady:false});assert.equal(r.source,GENERAL_SOURCE);assert.match(r.text,/not connected/);assert.equal(assistantRoute(q,r,ready),'cloud')}
 assert.equal(generalQuestion('Explain my budget'),false);assert.equal(conversationalFallback('Unclear request',{title:'Your next steps'}).title,'Let’s clarify');
 assert.match(conversationalFallback('Hello',null).text,/Hello/);
});
function buffer(){const n=2400,data=new Float32Array(n).fill(.1);return {sampleRate:24000,numberOfChannels:1,length:n,duration:n/24000,getChannelData:()=>data}}
test('generated audio converts to genuine in-memory WAV for alternative native media playback',async()=>{
 const wav=buffersToWav([buffer(),buffer()]);assert.equal(wav.type,'audio/wav');const bytes=new Uint8Array(await wav.arrayBuffer());assert.equal(bytes.length,44+2*4800);assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'RIFF');await parseWav(wav);
});
test('suspended iOS-like context can play completed natural audio through media, without resynthesis',async()=>{
 const state=[],ctx={state:'interrupted',resume:()=>new Promise(()=>{}),close:async()=>{}};
 let media;
 const player=new NaturalVoicePlayer(x=>state.push(x),()=>ctx,url=>media={src:url,play:async()=>{},pause(){this.paused=true}});
 player.prime();const run=player.begin();player.addBuffer(buffer(),run);player.finish(run);assert.equal(player.state,'blocked');
 assert.equal(await player.play(),true);assert.equal(player.state,'playing');assert.ok(media.src.startsWith('blob:'));media.onended();assert.equal(player.state,'ready');player.reset();assert.equal(media.paused,true);assert.equal(player.mediaURL,'');
});
test('interrupted playing context preserves audio and exposes replay instead of stuck playing',()=>{
 let notify;const ctx={state:'running',resume:async()=>{},addEventListener(_,cb){notify=cb},currentTime:0,destination:{},createBufferSource(){return {connect(){},disconnect(){},start(){},stop(){}}}};
 const p=new NaturalVoicePlayer(()=>{},()=>ctx);p.prime();const run=p.begin();p.addBuffer(buffer(),run);assert.equal(p.state,'playing');ctx.state='interrupted';notify();assert.equal(p.state,'blocked');assert.equal(p.buffers.length,1);assert.equal(p.sources.size,0);p.reset();
});
test('app integrates contextual recipes, actual AI readiness, and early speech priming',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');assert.match(app,/recipeAnswer\(S,text,chat\)/);assert.match(app,/modelState==='ready'\?'On-device AI ready'/);assert.match(app,/if\(!naturalAvailable\(\)\|\|neuralVoice.ready\)neuralVoice.prime\(\)/);assert.match(app,/Natural audio ready · tap Play reply/);assert.match(app,/a.source===GENERAL_SOURCE/);
});
import {boundedModelStream} from '../unified-assistant.js';
test('local AI response timeout covers a stuck startup and a stalled token stream',async()=>{
 let timed=0;for(const start of [()=>new Promise(()=>{}),async()=>({[Symbol.asyncIterator](){return {next:()=>new Promise(()=>{}),return:()=>Promise.resolve({done:true})}}})]){
  await assert.rejects(async()=>{for await(const _ of boundedModelStream(start,{timeout:15,onTimeout:()=>timed++})){}},/timed out/);
 }
 assert.equal(timed,2);
});
test('local AI stream finishes normally and clears the total watchdog',async()=>{
 let timed=false,result=[];for await(const token of boundedModelStream(async()=> (async function*(){yield 'first';yield 'second'})(),{timeout:40,onTimeout:()=>timed=true}))result.push(token);
 assert.deepEqual(result,['first','second']);await new Promise(r=>setTimeout(r,50));assert.equal(timed,false);
});
