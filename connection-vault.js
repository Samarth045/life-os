// Optional remembered online connection. The key is the unlocked Device Vault key.
// The envelope is separate from all workspace records, recovery points and exported backups.
import {cloudKey,gatewayToken,gatewayAddress} from './cloud-assistant.js?v=20.0';
const enc=new TextEncoder(),dec=new TextDecoder(),FORMAT='life-os-connection-aesgcm-v1',AAD=enc.encode(FORMAT);
export function validateConnection(value){
 if(value?.mode==='direct')return {mode:'direct',secret:cloudKey(value.secret)};
 if(value?.mode==='gateway')return {mode:'gateway',secret:gatewayToken(value.secret),address:gatewayAddress(value.address)};
 throw Error('Invalid saved connection.');
}
export async function sealConnection(value,key){
 const normalized=validateConnection(value),iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AAD},key,enc.encode(JSON.stringify(normalized)));
 return {format:FORMAT,iv,data};
}
export async function openConnection(box,key){
 try{
  if(box?.format!==FORMAT||!(box.iv instanceof Uint8Array)||box.iv.length!==12||!(box.data instanceof ArrayBuffer)||box.data.byteLength>2048||box.data.byteLength<16)throw Error('Invalid envelope.');
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:box.iv,additionalData:AAD},key,box.data);
  return validateConnection(JSON.parse(dec.decode(raw)));
 }catch{throw Error('Saved connection could not be decrypted. Forget it and connect again.')}
}
