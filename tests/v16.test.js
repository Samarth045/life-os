import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantRoute,voiceRoute,speechRoute,CLOUD_SOURCE} from '../unified-assistant.js';
import {CloudSession,CLOUD_MODELS} from '../cloud-assistant.js';
import {readFile} from 'node:fs/promises';
const ready={checked:true,chat:true,stt:true,tts:true,online:true,remaining:10};
test('single assistant automatically selects connected reasoning for general knowledge',()=>{
 for(const q of ['Explain AWS Savings Plans','What is Kubernetes?','How does TCP work?','Hi','Write a JavaScript exercise'])assert.equal(assistantRoute(q,{},ready),'cloud',q);
 for(const state of [{...ready,online:false},{...ready,remaining:0},{...ready,chat:false},{...ready,checked:false}])assert.equal(assistantRoute('Explain AWS',{},state),'local');
});
test('private queries, commands, dates, contact details and ambiguous questions stay local',()=>{
 for(const q of ['How much did I spend?','What is my weight?','Remember: personal fact','Log ₹500 for fuel','What about yesterday?','What is Aptean?','Explain my budget','Explain account number 123456789012','What is the email test@example.com?','Explain token gsk_fakefakefakefakefake','What did I miss?','Review my week','Some uncertain question'])assert.equal(assistantRoute(q,{},ready),'local',q);
 for(const a of [{draft:{}},{plan:[]},{report:true},{queryContext:{}},{refs:[{}]},{recordRefs:[{}]}])assert.equal(assistantRoute('Explain a topic',a,ready),'local');
});
test('voice selection is automatic and private replies never go to Groq TTS',()=>{
 assert.equal(voiceRoute(ready),'cloud');assert.equal(voiceRoute({...ready,localReady:true}),'local');assert.equal(voiceRoute({...ready,stt:false}),'local-setup');
 assert.equal(speechRoute({source:CLOUD_SOURCE},ready),'cloud');assert.equal(speechRoute({source:'Verified local records'},ready),'local');assert.equal(speechRoute({source:CLOUD_SOURCE},{...ready,tts:false}),'local');
});
test('connected path passes exact authored question only, never tracker records or prior chat',async()=>{
 const question='Explain AWS Savings Plans';let body;
 const session=new CloudSession(async(url,init)=>{if(url.endsWith('/models'))return Response.json({data:Object.values(CLOUD_MODELS).map(id=>({id}))});body=JSON.parse(init.body);return Response.json({choices:[{message:{content:'Savings Plans provide discounted compute pricing.'}}]})});
 session.connect('gsk_fake_key_for_test_only_1234567890');const models=await session.check();
 assert.equal(assistantRoute(question,{}, {...ready,...models}),'cloud');assert.equal(await session.ask(question),'Savings Plans provide discounted compute pricing.');assert.equal(body.messages.length,2);assert.equal(body.messages[1].content,question);
});
test('unified shell has one chat composer, no separate cloud chat, and new module cached',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8'),sw=await readFile(new URL('../sw.js',import.meta.url),'utf8');
 assert.equal((app.match(/id="chat-form"/g)||[]).length,1);assert.doesNotMatch(app,/id="cloud-question"|id="cloud-speech"|Open cloud assistant|Ask & speak/);assert.match(app,/cloudSession\.ask\(conversationMemory\.prompt\(text\),\{voice:talk\}\)/);assert.match(sw,/unified-assistant\.js\?v=17\.3/);
});
