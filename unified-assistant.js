// One assistant, privacy-first routing. No tracker context or history is ever
// assembled for a cloud request by this module.
export const CLOUD_SOURCE='Online AI · Groq · unverified';
export function assistantRoute(question,answer,availability={}){
 const q=String(question||'').trim();
 // Commands, personal data, follow-up periods and grounded record answers always stay local.
 if(answer?.draft||answer?.plan||answer?.report||answer?.queryContext||answer?.refs?.length||answer?.recordRefs?.length)return 'local';
 if(/\b(?:my|mine|me|i|our|ours|we|samarth|aptean|phonepe|upi|aadhaar|password|secret|token|api key|account number|bank account|transaction|receipt|journal|memory|myself)\b/i.test(q)||/^(?:log|add|save|remember|capture|record|delete|edit|update|mark|schedule|remind|set|review|compare|search|find|check|track|plan)\b/i.test(q)||/\b(?:today|yesterday|this (?:week|month|year)|last (?:week|month|year)|missed|tracker|recorded|how much did|how many did)\b/i.test(q)||/gsk_[a-z0-9_-]{10,}|\b\d{10,}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(q))return 'local';
 // A positive general-knowledge / creative intent is required; ambiguity stays local.
 if(!/^(?:what (?:is|are|does|causes|makes)|how (?:does|do|can|to|is|are)|why|explain|define|describe|tell (?:a|about)|give (?:an? |examples)|write|draft|translate|summarize|suggest|recommend|hello|hi|hey|thank(?:s| you)|good (?:morning|evening)|continue|go on|more details|elaborate|and why)\b/i.test(q))return 'local';
 return availability.checked&&availability.chat&&availability.online!==false&&availability.remaining>0?'cloud':'local';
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
