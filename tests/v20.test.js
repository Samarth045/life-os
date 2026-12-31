import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SpeechEndGate} from '../cloud-assistant.js';
import {VoiceUI} from '../voice-ui.js';
test('speech end requires sustained sound and quiet pause; ignores initial silence',()=>{
 const gate=new SpeechEndGate();
 for(let i=0;i<40;i++)assert.equal(gate.step(.001),false);
 assert.equal(gate.step(.1),false);assert.equal(gate.step(.001),false);
 for(let i=0;i<5;i++)assert.equal(gate.step(.05),false);
 for(let i=0;i<15;i++)assert.equal(gate.step(.002),false);
 assert.equal(gate.step(.002),true);
});
test('new sound cancels a pending pause',()=>{
 const gate=new SpeechEndGate();
 for(let i=0;i<4;i++)gate.step(.1);
 for(let i=0;i<15;i++)gate.step(.001);
 assert.equal(gate.step(.1),false);assert.equal(gate.step(.001),false);
});
test('stable voice button transitions without replacing conversation',()=>{
 const attrs={};const button={getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v};const label={textContent:'Talk'};const live={getAttribute:()=>null,setAttribute(){},hidden:false};
 const root={querySelector:s=>({'#assistant-voice-live':live,'#simple-talk-button':button,'#simple-talk-label':label}[s]),querySelectorAll:()=>[]};
 const ui=new VoiceUI();ui.update(root,{talkAction:'unified-mic',talkLabel:'Done',visible:true});
 assert.equal(label.textContent,'Done');assert.equal(attrs['data-action'],'unified-mic');
 ui.update(root,{talkAction:'unified-cancel',talkLabel:'Cancel',visible:true});assert.equal(label.textContent,'Cancel');assert.equal(attrs['data-action'],'unified-cancel');
});
test('main screen has one voice control and no selection menu; upload is gated',async()=>{
 const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
 const screen=app.slice(app.indexOf('function unifiedStatus'),app.indexOf('function voiceSetup'));
 assert.match(screen,/id="simple-talk-button"/);assert.match(screen,/id="studio-chat"/);
 assert.doesNotMatch(screen,/Private natural voice|Use device voice|Retry natural voice|Hear natural voice/);
 assert.match(app,/if\(!onlineVoiceConsent\|\|!cloudCapture.blob/);
 assert.match(app,/question&&run===cloudEpoch&&view==='ai'&&!deviceLocked&&!document.hidden/);
 assert.match(app,/revokeHumanVoice\(\);if\(pendingCloudAsk\)close/);
 assert.match(app,/if\(run!==unifiedSpeechRun\|\|unifiedAudioId!==id/);
});
