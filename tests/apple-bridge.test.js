import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../core.js';
import {APPLE_SHORTCUT_URL,APPLE_SHORTCUT_NAME,makeApplePrompt,bridgeFacts,checkBridgePrompt,checkBridgeReply,BRIDGE_MAX_REPLY} from '../apple-bridge.js';
test('shortcut URL is fixed and includes only shortcut name, no private payload or callback',()=>{
 const url=new URL(APPLE_SHORTCUT_URL);
 assert.equal(url.protocol,'shortcuts:');assert.equal(url.hostname,'run-shortcut');
 assert.deepEqual([...url.searchParams.keys()],['name']);assert.equal(url.searchParams.get('name'),APPLE_SHORTCUT_NAME);
});
test('prompt only contains explicit reviewed question and safe instructions',()=>{assert.match(makeApplePrompt('What should I study?'),/Question: What should I study\?/);assert.throws(()=>makeApplePrompt('   '));assert.throws(()=>checkBridgePrompt(''));assert.throws(()=>checkBridgePrompt('X'.repeat(6501)))});
test('optional facts contain aggregates only, excluding personal details and financial and health data',()=>{const s=emptyState();s.profile.name='PRIVATE_NAME';s.profile.birthday='PRIVATE_BIRTHDAY';s.profile.city='PRIVATE_CITY';s.accounts.push({id:'PRIVATE_ACCOUNT',name:'PRIVATE_BANK'});s.transactions.push({id:'p',description:'PRIVATE_PAYMENT',amount:100000,date:'2026-12-29'});s.journal.push({notes:'PRIVATE_JOURNAL'});s.wellbeing.push({date:'2026-12-29',notes:'PRIVATE_HEALTH'});s.photos.push({data:'PRIVATE_PHOTO'});s.tasks.push({id:'g',date:'2026-12-29',title:'PRIVATE_TASK',status:'todo'});s.study.push({date:'2026-12-29',topic:'PRIVATE_TOPIC',minutes:20});s.memory.push({title:'PRIVATE_MEMORY',notes:'PRIVATE_NOTE'});const f=bridgeFacts(s,'2026-12-29');assert.match(f,/0 of 1 scheduled tasks/);assert.match(f,/20m/);assert.doesNotMatch(f,/PRIVATE_|100000/);});
test('reply is bounded plain text with no parsing or automatic execution',()=>{assert.equal(checkBridgeReply('  <script>alert(1)</script> '),'<script>alert(1)</script>');assert.throws(()=>checkBridgeReply(''));assert.throws(()=>checkBridgeReply('Z'.repeat(BRIDGE_MAX_REPLY+1)))});
