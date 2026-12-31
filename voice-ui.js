// Voice updates are intentionally isolated to small, stable DOM regions.
// Never replace the conversation, composer, navigation, or active modal.
export class VoiceUI{
 constructor(){this.markup=new WeakMap()}
 html(node,value){
  if(!node||this.markup.get(node)===value)return false;
  // The first update after structural render may already match the markup.
  this.markup.set(node,value);
  if(node.innerHTML===value)return false;
  node.innerHTML=value;return true;
 }
 text(node,value){
  if(!node||node.textContent===value)return false;
  node.textContent=value;return true;
 }
 attr(node,key,value){
  if(!node)return false;
  if(node.getAttribute(key)===value)return false;
  if(value===null)node.removeAttribute(key);else node.setAttribute(key,value);
  return true;
 }
 hidden(node,value){
  if(node&&node.hidden!==Boolean(value))node.hidden=Boolean(value);
 }
 disabled(node,value){
  if(node&&node.disabled!==Boolean(value))node.disabled=Boolean(value);
 }
 // Keep the waveform and live-status element mounted even during chunk changes.
 update(root,state){
  if(!root)return false;
  const find=s=>root.querySelector(s),live=find('#assistant-voice-live');
  if(!live)return false; // A different route is visible; do not render it.
  this.html(find('#assistant-voice-status'),state.status);if(state.talkAction){this.attr(find('#simple-talk-button'),'data-action',state.talkAction);this.attr(find('#simple-talk-button'),'aria-label',state.talkLabel);this.text(find('#simple-talk-label'),state.talkLabel);}if(typeof state.connectionMode==='string')this.text(find('#assistant-connection-mode'),state.connectionMode);
  this.attr(live,'data-floating',state.floating?'true':'false');
  this.hidden(live,!state.visible);
  this.hidden(find('#assistant-voice-dock'),!state.dock);
  this.attr(find('#assistant-voice-wave'),'class','natural-wave'+(state.wave?' '+state.wave:''));
  this.text(find('#assistant-voice-heading'),state.heading);
  this.text(find('#assistant-voice-message'),state.message);
  this.html(find('#assistant-voice-end'),state.end);
  this.html(find('#assistant-voice-controls'),state.controls);
  this.html(find('#assistant-voice-record'),state.recording);
  this.disabled(find('#chat-form .send-btn'),state.busy);
  this.html(find('#assistant-voice-preferences'),state.preferences);
  for(const button of root.querySelectorAll?.('[data-action="voice-speak"]')||[]){const active=state.active>=0&&Number(button.getAttribute('data-arg'))===state.active;this.attr(button,'aria-pressed',String(active));this.attr(button,'aria-label',active?'Stop reading reply':'Read reply aloud');this.attr(button,'title',active?'Stop reading reply':'Read reply aloud')}
  for(const region of root.querySelectorAll?.('[data-reply-audio]')||[]){
   const active=state.inlineIndex>=0&&Number(region.getAttribute('data-reply-audio'))===state.inlineIndex;this.hidden(region,!active);if(!active)continue;
   this.text(region.querySelector('[data-reply-status]'),state.inlineStatus);this.hidden(region.querySelector('[data-reply-retry]'),!state.inlineRetry);this.hidden(region.querySelector('[data-reply-local]'),!state.inlineLocal);this.hidden(region.querySelector('[data-reply-device]'),!state.inlineDevice);this.hidden(region.querySelector('[data-reply-play]'),!state.inlinePlay);this.text(region.querySelector('[data-reply-close]'),state.inlineBusy?'Stop audio':'Close audio');
  }
  return true;
 }
}
