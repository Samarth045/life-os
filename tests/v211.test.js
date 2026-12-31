import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantNavigation} from '../experience.js';
import {recipeAnswer} from '../recipes.js';
import {NaturalVoicePlayer} from '../natural-voice.js';
test('polite voice commands keep strict routing boundaries',()=>{
 assert.equal(assistantNavigation('Could you open my recipe book, please?').hash,'#health/meals/library');
 assert.equal(assistantNavigation('Go back please.').back,true);
 assert.equal(assistantNavigation('Can you open my transactions and delete the last one?'),null)
});
test('consecutive recipe requests follow the displayed order in both directions',()=>{
 const history=[],ask=text=>{const reply=recipeAnswer({},text,history);history.push({role:'user',text},{role:'ai',...reply});return reply};
 const list=ask('Show breakfast recipes').recordRefs;
 assert.ok(list.length>=3);
 for(const [q,i] of [['Check the recipe for the next one.',1],['Next recipe',2],['Previous recipe',1],['First recipe',0]])assert.equal(ask(q).recordRefs[0].id,list[i].id)
});
test('a closed audio context can restart on the next tap',()=>{
 let count=0;const p=new NaturalVoicePlayer(()=>{},()=>({state:'running',id:++count}));
 assert.ok(p.prime());p.context.state='closed';assert.ok(p.prime());assert.equal(count,2);p.release()
});
