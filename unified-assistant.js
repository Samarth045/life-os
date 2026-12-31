// One assistant, privacy-first routing. No tracker context or history is ever
// assembled for a cloud request by this module.
export const CLOUD_SOURCE='Online AI · Groq · unverified';
export function generalQuestion(question){
 const q=String(question||'').trim().replace(/^(?:(?:please|can you|could you|would you)\s+)*tell me about\b/i,'Tell about').replace(/^(what|who|where|when|how|why)[’']s\b/i,'$1 is').replace(/^how (can|do|should) i (?=(?:learn|improve|practice|understand|prepare for|start learning|write)\b)/i,'how $1 someone ');
 if(/\b(?:my|mine|me|i|our|ours|we|samarth|aptean|phonepe|upi|aadhaar|password|secret|token|api key|account number|bank account|transaction|receipt|journal|memory|myself)\b/i.test(q)||/^(?:log|add|save|remember|capture|record|delete|edit|update|mark|schedule|remind|set|review|compare|search|find|check|track|plan)\b/i.test(q)||/\b(?:today|yesterday|this (?:week|month|year)|last (?:week|month|year)|missed|tracker|recorded|how much did|how many did)\b/i.test(q)||/gsk_[a-z0-9_-]{10,}|\b\d{10,}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(q))return false;
 return /^(?:(?:please|can you|could you|would you)\s+)*(?:what (?:is|are|does|causes|makes)|how (?:does|do|can|to|is|are)|(?:who|where|when) (?:is|are|was|were|does|did)|why|explain|define|describe|tell (?:a|about)|give (?:an? |examples)|write|draft|translate|summarize|suggest|recommend|hello|hi|hey|thank(?:s| you)|good (?:morning|evening)|continue|go on|more details|elaborate|and why)\b/i.test(q);
}
export function assistantRoute(question,answer,availability={}){
 if(answer?.source==='Local assistant'||answer?.draft||answer?.plan||answer?.report||answer?.queryContext||answer?.refs?.length||answer?.recordRefs?.length||answer?.source==='Verified local records')return 'local';
 return generalQuestion(question)&&availability.checked&&availability.chat&&availability.online!==false&&availability.remaining>0?'cloud':'local';
}
export const GENERAL_SOURCE='General question · language model needed';
export function localLanguageQuestion(q){
 return /^(?:(?:please|can you|could you|would you)\s+)*(?:how (?:can i|should i|do i|to)|what (?:can i|should i|would be)|tell me about|explain|what[’']s|why|can i|could i|help me (?:understand|learn|write|draft)|i (?:need help|have a question))\b/i.test(String(q||'').trim())
 && !/\b(?:my|mine|our|ours|account number|bank account|receipt|tracker|recorded|sorry|password|passphrase|secret|otp|api key|token|transaction|journal|memory|samarth|aptean|phonepe|upi|aadhaar)\b/i.test(q)
}

export function conversationalFallback(question,answer,availability={}){
 const q=String(question??'').trim();
 if(/^(?:hi|hello|hey|good morning|good evening)[!?. ]*$/i.test(q))return {title:'Life Assistant',text:'Hello! What would you like to do? I can suggest recipes, review your records, plan your day or help you log an activity.',source:'Local assistant'};
 if(/^(?:thanks|thank you|thankyou)[!?. ]*$/i.test(q))return {title:'Life Assistant',text:'You’re welcome. What would you like to do next?',source:'Local assistant'};
 if(generalQuestion(q)||localLanguageQuestion(q))return {title:availability.localReady?'Thinking with local AI':'General question',text:availability.localReady?'The local model can try this question.':availability.onlineReady&&generalQuestion(q)?'I can answer this using the connected AI.':'General reasoning is not connected. The local record and cookbook tools still work. Connect free AI or activate on-device intelligence for this kind of question.',source:GENERAL_SOURCE};
 if(!answer||answer.title==='Your next steps'||(answer.report&&!/\b(?:my|life|records|tracker|weekly|monthly|week|month|everything|overall|personal)\b/i.test(q)))return {title:'Let’s clarify',text:'I’m not sure what you mean yet. Tell me the dish, tracker, or action you want — for example “Recipe for paneer”, “Review my week” or “Log 30 minutes of study”. I won’t guess or change any records.',source:'Local assistant'};
 return answer;
}
export function voiceRoute({checked=false,stt=false,online=true,remaining=0,localReady=false}={}){
 // Prefer private available recognition; otherwise the connected transcription
 // path requires explicit clip upload approval.
 return localReady?'local':checked&&stt&&online&&remaining>0?'cloud':'local-setup';
}
export function speechRoute(message,availability={}){
 return message?.source===CLOUD_SOURCE&&availability.checked&&availability.tts&&availability.online!==false&&availability.remaining>0?'cloud':'local';
}

// Online neural speech takes priority only when the message is eligible and consented.
export function naturalSpeechRoute(message, availability={}, {approvedScript='',sessionApproved=false,interactive=false,forceLocal=false,eligible=false}={}){
 if(forceLocal||!eligible||!availability.checked||!availability.tts||availability.online===false||availability.remaining<=0)return 'local';
 if(approvedScript||sessionApproved||message?.source===CLOUD_SOURCE)return 'cloud';
 return interactive?'review':'local';
}

// A stalled model must not keep the composer disabled forever. The same total
// deadline covers both creating the stream and waiting for its next token.
export async function* boundedModelStream(start,{timeout=60000,onTimeout=()=>{}}={}){
 let timer,iterator,done=false;
 const limit=new Promise((_,reject)=>{timer=setTimeout(()=>{try{onTimeout()}catch{}reject(Error('Local AI response timed out.'))},timeout)});
 try{
  const stream=await Promise.race([Promise.resolve().then(start),limit]);iterator=stream[Symbol.asyncIterator]();
  while(true){const next=await Promise.race([iterator.next(),limit]);if(next.done){done=true;break}yield next.value}
 }finally{clearTimeout(timer);if(!done&&iterator)try{Promise.resolve(iterator.return?.()).catch(()=>{})}catch{}}
}
