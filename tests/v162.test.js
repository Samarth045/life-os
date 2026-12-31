import test from 'node:test';
import assert from 'node:assert/strict';
import {humanSpeechText,humanSpeechPreview,privateVoiceEligible,autoHumanVoice,conditionSpeechBuffer} from '../human-speech.js';
import {speechPlan} from '../speech-audio.js';
import {readFile} from 'node:fs/promises';
test('human narration preserves exact money including paise, expands abbreviations and formats dates',()=>{
 const t=humanSpeechText('**Recorded expenses:** ₹1,234.90\nNext open task: AWS study · 30 Dec 2026\nWeight: 82.35 kg');
 assert.match(t,/Your recorded expenses are 1234 rupees and 90 paise/);assert.match(t,/Your next open task is A W S study/);assert.match(t,/30 December 2026/);assert.match(t,/82.35 kilograms/);assert.doesNotMatch(t,/\*\*|·/);
 assert.match(humanSpeechText('Refund -₹1.01'),/minus 1 rupee and 1 paisa/);assert.match(humanSpeechText('₹649.90.'),/649 rupees and 90 paise\./);assert.match(humanSpeechText('1 Dec 2026 – 30 Dec 2026'),/1 December 2026 to 30 December 2026/);assert.match(humanSpeechText('1/30 days'),/1 out of 30 days/);
});
test('bounded natural narration has no clipped words or dangling ellipsis',()=>{const a=humanSpeechPreview('The first useful sentence is complete. '.repeat(100),180);assert.equal(a.truncated,true);assert.ok(a.text.length<=180);assert.match(a.text,/\.$/);assert.ok(speechPlan(a.text).every(x=>x.length<=200))});
test('human voice never auto sends private text without explicit session consent',()=>{
 const msg={text:'Your recorded spending is 123 rupees.'};assert.equal(autoHumanVoice(msg,{approved:false,available:true}),false);assert.equal(autoHumanVoice(msg,{approved:true,available:true}),true);assert.equal(autoHumanVoice(msg,{approved:true,available:false}),false);
 for(const text of ['API key: gsk_fake_fake_fake_fake','Password: example','Card number 1234567890123456','Email example@example.com','Account number 1234','Bearer abc','Aadhaar 1234 5678 9012']){assert.equal(privateVoiceEligible(text),false,text);assert.equal(autoHumanVoice({text},{approved:true,available:true}),false)}
});
test('speech conditioner removes long silent margins while preserving sample rate, channels and headroom',()=>{
 const rate=1000,data=new Float32Array(2000);for(let i=500;i<1400;i++)data[i]=Math.sin(i*.1)*.32;
 const createBuffer=(c,n,r)=>{const samples=Array.from({length:c},()=>new Float32Array(n));return {sampleRate:r,length:n,numberOfChannels:c,duration:n/r,getChannelData:i=>samples[i]}};
 const original={sampleRate:rate,length:data.length,numberOfChannels:1,getChannelData:()=>data};const out=conditionSpeechBuffer({createBuffer},original);assert.equal(out.sampleRate,rate);assert.equal(out.numberOfChannels,1);assert.ok(out.length<original.length);assert.ok(out.length>900);assert.ok(Math.max(...out.getChannelData(0))<=.94);
 const silent={sampleRate:rate,length:1000,numberOfChannels:1,getChannelData:()=>new Float32Array(1000)};assert.equal(conditionSpeechBuffer({createBuffer},silent),silent);
});
test('conversation consent is in-memory, revocable and routed through one assistant',async()=>{
 const a=await readFile(new URL('../app.js',import.meta.url),'utf8'),core=await readFile(new URL('../core.js',import.meta.url),'utf8');
 assert.match(a,/onlineChatConsent=false;onlineVoiceConsent=false/);assert.match(a,/route==='cloud'&&!onlineVoiceConsent/);assert.match(a,/act==='unified-end'\)\{revokeHumanVoice\(\)/);assert.doesNotMatch(core,/onlineChatConsent|onlineVoiceConsent/);assert.match(a,/reviewed&&onlineChatConsent&&!approved/);
});
