import {strictState} from './vault.js?v=19.4';
const ENC=new TextEncoder(),DEC=new TextDecoder(),FORMAT='life-os-device-aesgcm-v1',ITERATIONS=600000;
export function validatePassphrase(pass){if(typeof pass!=='string'||pass.length<12||pass.length>256||/^\s+$|^\d{1,20}$/.test(pass))throw Error('Choose a strong passphrase of at least 12 characters, not a numeric PIN.');return pass}
export async function deriveDeviceKey(pass,salt){
 validatePassphrase(pass);if(!(salt instanceof Uint8Array)||salt.byteLength!==16)throw Error('Invalid device key salt.');
 const base=await crypto.subtle.importKey('raw',ENC.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export function newSalt(){return crypto.getRandomValues(new Uint8Array(16))}
function verifiedPayload(state,history){const s=state?strictState(state):null;if(!Array.isArray(history)||history.length>5)throw Error('Invalid recovery history.');const h=history.map(x=>({...x,state:strictState(x.state)}));return {state:s,history:h}}
export async function sealDevice(state,history,key,salt,revision){
 if(!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid revision.');
 const payload=verifiedPayload(state,history),raw=ENC.encode(JSON.stringify(payload));if(raw.byteLength>100*1024*1024)throw Error('Workspace is too large to encrypt. Keep an independent backup and reduce photo sizes.');
 const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:ENC.encode(FORMAT+':'+revision)},key,raw);return {format:FORMAT,iterations:ITERATIONS,revision,salt:new Uint8Array(salt),iv,data}
}
export async function openDevice(box,key,expectedRevision){
 try{if(box?.format!==FORMAT||box.iterations!==ITERATIONS||!(box.salt instanceof Uint8Array)||box.salt.length!==16||!(box.iv instanceof Uint8Array)||box.iv.length!==12||!(box.data instanceof ArrayBuffer)||box.data.byteLength>105*1024*1024||box.revision!==expectedRevision)throw Error('Invalid envelope');
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:box.iv,additionalData:ENC.encode(FORMAT+':'+expectedRevision)},key,box.data);const p=JSON.parse(DEC.decode(data));return verifiedPayload(p.state,p.history);
 }catch(_){throw Error('Incorrect passphrase or damaged encrypted workspace. No records were changed.')}
}
