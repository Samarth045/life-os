import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {BUILTIN_RECIPES,recipeCatalog,recipeSearch,importRecipes,recipeAnswer,MEAL_SLOTS} from '../recipes.js';
import {sealConnection,openConnection,validateConnection} from '../connection-vault.js';
import {newSalt,deriveDeviceKey} from '../device-lock.js';
import {enableDeviceEncryption,unlockWorkspace,lockWorkspace,readWorkspace,rememberConnection,readRememberedConnection,forgetConnection,commitWorkspace} from '../storage.js';
import {emptyState,normalize} from '../core.js';
import {createVault,openVault} from '../vault.js';
const fixture={mode:'direct',secret:'gsk_'+'synthetic_test_only_123456789'};
const pass='test vault passphrase only';
test('250 unique vegetarian recipes preserve all original IDs and cover every meal type',()=>{
 assert.equal(BUILTIN_RECIPES.length,250);assert.equal(new Set(BUILTIN_RECIPES.map(x=>x.id)).size,250);
 assert.deepEqual(Object.fromEntries(MEAL_SLOTS.map(x=>[x,BUILTIN_RECIPES.filter(r=>r.slot===x).length])),{Breakfast:65,Lunch:65,Dinner:65,Snack:35,Other:20});
 for(const r of BUILTIN_RECIPES){assert.ok(r.title&&r.ingredients&&r.method);assert.match(r.id,/^(?:original-|collection-)/);assert.doesNotMatch(r.ingredients,/\b(?:chicken|beef|pork|fish|egg|mutton|shrimp)\b/i)}
 for(const r of BUILTIN_RECIPES.slice(20))assert.ok(r.serve&&r.minutes>0);
});
test('recipe favorites, videos, custom records and numeric cooking time remain intact',()=>{
 const r={...BUILTIN_RECIPES[0],favorite:true,video:{id:'abcdefghijk',start:0}},custom={id:'custom',title:'My dal',slot:'Dinner',ingredients:'Moong',method:'Cook until tender',favorite:true};
 const catalog=recipeCatalog([r,custom]);assert.equal(catalog.length,251);assert.deepEqual(catalog.find(x=>x.id===r.id),r);assert.equal(recipeSearch(catalog,'All','','favorites').length,2);
 assert.ok(recipeSearch(catalog,'All','','quick').length>20);assert.ok(recipeSearch(catalog,'All','','quick').every(x=>x.minutes<=20));assert.ok(recipeSearch(catalog,'Breakfast','ragi').length);
 assert.equal(importRecipes([r,custom],[r]).length,2);
 const state=emptyState();state.recipes=[r,custom];assert.match(recipeAnswer(state,'Find recipes for breakfast').text,/65 matching/);
});
test('connection envelope is encrypted, randomized, authenticated and restricted to valid endpoints',async()=>{
 const salt=newSalt(),key=await deriveDeviceKey(pass,salt),wrong=await deriveDeviceKey('another test passphrase',salt);
 const a=await sealConnection(fixture,key),b=await sealConnection(fixture,key);
 assert.notDeepEqual(a.iv,b.iv);assert.notDeepEqual(a.data,b.data);assert.equal(JSON.stringify(a).includes(fixture.secret),false);assert.deepEqual(await openConnection(a,key),fixture);
 await assert.rejects(openConnection(a,wrong),/could not be decrypted/);
 const damaged=new Uint8Array(a.data.slice(0));damaged[0]^=1;await assert.rejects(openConnection({...a,data:damaged.buffer},key),/could not be decrypted/);
 assert.throws(()=>validateConnection({mode:'gateway',secret:'x'.repeat(32),address:'http://example.com'}));
 assert.throws(()=>validateConnection({mode:'direct',secret:'invalid'}));
 const gateway={mode:'gateway',secret:'synthetic_gateway_token_'.padEnd(40,'x'),address:'https://life-os.test.workers.dev'};
 assert.deepEqual(await openConnection(await sealConnection(gateway,key),key),gateway);
});
// Minimal deterministic IndexedDB transaction double. Production crypto is real;
// the transaction semantics used by storage.js are exercised without browser data.
function dbDouble(map=new Map()){
 return {transaction(){let pending=0,ended=false,scheduled=false;const tx={error:null,oncomplete:null,onabort:null,onerror:null,abort(){if(ended)return;ended=true;queueMicrotask(()=>tx.onabort?.())},objectStore(){return store}};
 const finish=()=>{if(scheduled||ended)return;scheduled=true;setImmediate(()=>{scheduled=false;if(ended||pending)return;ended=true;tx.oncomplete?.()})};
 const request=action=>{pending++;const r={result:undefined,onsuccess:null,onerror:null};queueMicrotask(()=>{if(ended)return;try{r.result=action();r.onsuccess?.()}catch(e){tx.error=e;tx.abort()}finally{pending--;finish()}});return r};
 const store={get:k=>request(()=>structuredClone(map.get(k))),put:(v,k)=>request(()=>map.set(k,structuredClone(v))),delete:k=>request(()=>map.delete(k))};finish();return tx}};
}
test('remembering requires an unlocked encrypted workspace, stays outside backups, survives reopen and can be forgotten',async()=>{
 const map=new Map(),db=dbDouble(map);const state=emptyState();state.profile.name='Fictional QA';state.meals=[{id:'meal',date:'2026-12-30',name:'Poha',meal:'Breakfast',status:'Logged'}];
 await commitWorkspace(db,state,0);await assert.rejects(rememberConnection(db,fixture,1),/Unlock/);
 const encrypted=await enableDeviceEncryption(db,pass,1);await rememberConnection(db,fixture,encrypted.meta.revision);
 assert.deepEqual(await readRememberedConnection(db),fixture);
 assert.ok(map.has('assistant-connection-encrypted'));assert.equal(JSON.stringify([...map]).includes(fixture.secret),false);
 const current=await readWorkspace(db);assert.equal(current.state.meals[0].name,'Poha');
 const backup=await createVault(current.state,'backup test passphrase');const restored=await openVault(backup,'backup test passphrase');assert.equal(JSON.stringify(restored).includes(fixture.secret),false);
 lockWorkspace(db);assert.equal(await readRememberedConnection(db),null);assert.equal((await readWorkspace(db)).locked,true);
 const reopened=dbDouble(map);assert.equal(await readRememberedConnection(reopened),null);await unlockWorkspace(reopened,pass);assert.deepEqual(await readRememberedConnection(reopened),fixture);
 await forgetConnection(reopened);assert.equal(await readRememberedConnection(reopened),null);assert.equal((await readWorkspace(reopened)).state.meals[0].name,'Poha');
});
test('preferences migrate safely and no stored API credential enters core state',()=>{
 const old=normalize({settings:{naturalVoice:true,voiceAuto:true,groqKey:fixture.secret}});assert.equal(old.settings.naturalVoice,true);assert.equal(old.settings.modelAuto,false);assert.equal(JSON.stringify(old).includes(fixture.secret),false);
 assert.equal(normalize({settings:{modelAuto:true}}).settings.modelAuto,true);
});
test('all new local assets are in service-worker shell and UI recovery stays in place',async()=>{
 const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');const [sw,app,storage]=await Promise.all([read('sw.js'),read('app.js'),read('storage.js')]);
 for(const name of ['recipe-expansion.js','connection-vault.js','neural-voice.js','voice-ui.js']){assert.ok(sw.includes(name+'?v=19.4'));await access(new URL('../'+name,import.meta.url))}
 assert.match(app,/queueMicrotask\(resumeAssistantModels\)/);assert.match(app,/await readRememberedConnection\(db\)/);assert.match(app,/if\(run!==cloudEpoch\|\|deviceLocked\|\|document.hidden\)return/);assert.match(app,/cloud-remember/);assert.match(app,/modelHardDeadline/);
 assert.match(storage,/sessions.get\(db\)!==key/);assert.doesNotMatch(storage.match(/const KEYS=.*?;/)[0],/assistant-connection/);
});
