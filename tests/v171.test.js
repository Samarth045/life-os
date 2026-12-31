import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {VoiceUI} from '../voice-ui.js';
import {NeuralVoice} from '../neural-voice.js';

class Node {
 constructor(){this.attrs=new Map();this.hidden=false;this.disabled=false;this.writes=0;this.content='';this.textContent=''}
 get innerHTML(){return this.content}
 set innerHTML(value){this.writes++;this.content=value}
 getAttribute(k){return this.attrs.get(k)??null}
 setAttribute(k,v){this.attrs.set(k,v)}
 removeAttribute(k){this.attrs.delete(k)}
}
const ids=['#assistant-voice-live','#assistant-voice-dock','#assistant-voice-wave','#assistant-voice-heading','#assistant-voice-message','#assistant-voice-end','#assistant-voice-controls','#assistant-voice-record','#assistant-voice-status','#assistant-voice-preferences','#chat-form .send-btn','#studio-chat','.bottomnav'];
const setup=()=>{const nodes=new Map(ids.map(id=>[id,new Node()])),root=new Node();root.querySelector=s=>nodes.get(s);return {nodes,root,ui:new VoiceUI()}};
const state={visible:true,dock:true,floating:true,wave:'speaking',heading:'Speaking',message:'Speaking…',end:'',controls:'<button>Stop audio</button>',recording:'',status:'Ready',preferences:'Voice settings',busy:false};
test('speech events never replace the app, conversation, navigation or waveform',()=>{const {root,nodes,ui}=setup();ui.update(root,state);const wave=nodes.get('#assistant-voice-wave');for(let i=0;i<100;i++)ui.update(root,{...state,message:'Voice progress '+i});assert.equal(root.writes,0);assert.equal(nodes.get('#studio-chat').writes,0);assert.equal(nodes.get('.bottomnav').writes,0);assert.equal(wave.writes,0);assert.equal(nodes.get('#assistant-voice-controls').writes,1);assert.equal(nodes.get('#assistant-voice-preferences').writes,1);assert.equal(nodes.get('#assistant-voice-message').textContent,'Voice progress 99')});
test('voice controls and record preview update only when their content changes',()=>{const {root,nodes,ui}=setup();const recording={...state,recording:'<audio controls></audio>',floating:false,busy:true};ui.update(root,recording);ui.update(root,recording);assert.equal(nodes.get('#assistant-voice-record').writes,1);assert.equal(nodes.get('#chat-form .send-btn').disabled,true);ui.update(root,{...state,dock:false,visible:false,floating:false});assert.equal(nodes.get('#assistant-voice-live').hidden,true);assert.equal(nodes.get('#assistant-voice-dock').hidden,true);assert.equal(nodes.get('#chat-form .send-btn').disabled,false)});
test('duplicate neural progress does not notify the UI',()=>{let calls=0;const voice=new NeuralVoice(()=>calls++);voice.set('working','Generating');voice.set('working','Generating');voice.set('working','Chunk 2');assert.equal(calls,2)});
test('playback handlers use regional updates and mobile dock is independent',async()=>{const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');const [app,css,sw]=await Promise.all([read('app.js'),read('styles.css'),read('sw.js')]);assert.match(app,/function scheduleAIUpdate\(\)\{[^\n]*updateVoiceUI\(\)/);assert.doesNotMatch(app.match(/function scheduleAIUpdate[^\n]*/)[0],/\brender\(/);assert.match(app,/if\(sameReplyAudio\(message\)\)\{if\(\(naturalPlayer.state===/);assert.match(css,/\.shell\[data-view="ai"\] #assistant-voice-live\{position:static/);assert.match(sw,/voice-ui\.js\?v=21\.0/)});
