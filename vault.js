// Recovery and data integrity. No network calls. The primary database retains its v1 name.
import {VERSION,arrays,normalize,emptyState,uid} from './core.js?v=19.2';
export const MAX_BACKUP_BYTES=100*1024*1024,MAX_CHECKPOINT_BYTES=30*1024*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder();
export const countRecords=s=>arrays.reduce((n,k)=>n+(Array.isArray(s?.[k])?s[k].length:0),0);
export const bytesOf=s=>encoder.encode(JSON.stringify(s)).byteLength;
export function strictState(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Number.isInteger(raw.version)||raw.version<1||raw.version>VERSION||!raw.profile||typeof raw.profile!=='object'||Array.isArray(raw.profile))throw Error('Invalid or newer Life OS workspace. No data was changed.');
 for(const k of arrays)if(raw[k]!==undefined&&(!Array.isArray(raw[k])||raw[k].some(x=>!x||typeof x!=='object'||Array.isArray(x))))throw Error('Invalid records in '+k+'. No data was changed.');
 if(raw.checkins!==undefined&&(!raw.checkins||typeof raw.checkins!=='object'||Array.isArray(raw.checkins)))throw Error('Invalid routine records.');
 for(const p of raw.photos||[])if(typeof p.data!=='string'||!/^data:image\/(jpeg|png|webp|gif);base64,/i.test(p.data))throw Error('Unsupported image in backup.');
 return normalize(raw);
}
export function summarizeVault(s){return {records:countRecords(s),photos:s.photos.length,transactions:s.transactions.length,study:s.study.length,tasks:s.tasks.length,recipes:s.recipes.length,bytes:bytesOf(s)}}
export function nextCheckpoint(history,prior,reason,now=new Date().toISOString(),verifiedCurrent=false){
 const h=Array.isArray(history)&&history.every(x=>x&&x.state&&typeof x.created==='string')?history:[],day=now.slice(0,10);
 if(!prior||(!countRecords(prior)&&!prior.profile?.name)||(!reason&&h.some(x=>x.created.slice(0,10)===day)))return h;
 const snapshot={id:uid(),created:now,reason:reason||'Daily recovery point',records:countRecords(prior),photos:prior.photos?.length||0,state:prior,bytes:bytesOf(prior)};
 if(snapshot.bytes>MAX_CHECKPOINT_BYTES){if(reason&&!verifiedCurrent)throw Error('Workspace is too large for a local recovery point. Export and verify an independent backup before replacing records.');return h;}
 let total=0;return [snapshot,...h].filter((x,i)=>{const bytes=x.bytes||bytesOf(x.state);if(i>=5||total+bytes>MAX_CHECKPOINT_BYTES)return false;total+=bytes;return true});
}
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const iterations=600000,format='life-os-encrypted-v2';
async function keyFor(password,salt){const source=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export async function createVault(s,password){if(typeof password!=='string'||password.length<12)throw Error('Use a unique backup passphrase with at least 12 characters.');const state=strictState(s),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await keyFor(password,salt);
 const payload=encoder.encode(JSON.stringify({format:'life-os-vault',created:new Date().toISOString(),state}));
 if(payload.byteLength>MAX_BACKUP_BYTES*.70)throw Error('Workspace exceeds the backup size limit. Export tracker files and reduce image storage.');
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(format)},key,payload);
 return {format,kdf:'PBKDF2-SHA256',iterations,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(encrypted))};
}
export async function openVault(raw,password){
 if(!raw||!['life-os-encrypted-v1',format].includes(raw.format))throw Error('Choose a Life OS encrypted backup file.');
 if(typeof raw.data!=='string'||raw.data.length>MAX_BACKUP_BYTES||typeof raw.iv!=='string'||typeof raw.salt!=='string')throw Error('Invalid or oversized backup.');
 try{
  const salt=from64(raw.salt),iv=from64(raw.iv);if(salt.length!==16||iv.length!==12)throw Error('Invalid key material');
  const v2=raw.format===format;
  if(v2&&(raw.kdf!=='PBKDF2-SHA256'||raw.iterations!==iterations))throw Error('Unsupported encryption settings');
  let key;if(v2)key=await keyFor(password,salt);else{const source=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},source,{name:'AES-GCM',length:256},false,['decrypt'])}
  const ab=await crypto.subtle.decrypt({name:'AES-GCM',iv,...(v2?{additionalData:encoder.encode(format)}:{})},key,from64(raw.data));
  const p=JSON.parse(decoder.decode(ab));if(p.format!==(v2?'life-os-vault':'life-os-backup'))throw Error('Invalid format');
  const state=strictState(p.state);return {state,created:v2&&typeof p.created==='string'?p.created:null,summary:summarizeVault(state),legacy:!v2};
 }catch(_){throw Error('Incorrect passphrase, damaged backup, or unsupported data. Current records were not changed.')}
}
export function backupName(now=new Date()){return 'LifeOS-vault-'+now.toISOString().replace(/[:.]/g,'-')+'-'+uid().slice(0,8)+'.json'}
export async function writeVerifiedFolder(handle,backup,name=backupName()){
 if(!handle||await handle.queryPermission({mode:'readwrite'})!=='granted')throw Error('Backup folder permission is not granted. Reconnect the folder.');
 const text=JSON.stringify(backup),fh=await handle.getFileHandle(name,{create:true});let writable;
 try{writable=await fh.createWritable();await writable.write(text);await writable.close();writable=null;}
 catch(err){try{await writable?.abort()}catch(_){}throw err}
 const file=await fh.getFile();if(await file.text()!==text)throw Error('Backup file verification failed. Retain your earlier backup.');
 return {name,bytes:file.size,at:new Date().toISOString()};
}
export function readVaultMetadata(x){return {revision:Number.isSafeInteger(x?.revision)?x.revision:0,savedAt:typeof x?.savedAt==='string'?x.savedAt:null,lastExport:typeof x?.lastExport==='string'?x.lastExport:null,lastVerified:typeof x?.lastVerified==='string'?x.lastVerified:null,lastFolder:typeof x?.lastFolder==='string'?x.lastFolder:null,lastFolderName:typeof x?.lastFolderName==='string'?x.lastFolderName:null,backedRevision:Number.isSafeInteger(x?.backedRevision)?x.backedRevision:null}}
export function backupHealth(meta,now=Date.now()){
 const age=t=>t&&Number.isFinite(Date.parse(t))?Math.max(0,(now-Date.parse(t))/86400000):null;
 const external=[meta.lastVerified,meta.lastFolder].filter(Boolean).sort().at(-1),days=age(external);
 return {external,days,status:days===null?'No verified backup':days>=7?'Backup due':meta.backedRevision!==meta.revision?'Changes since backup':'Verified backup current',level:days===null||days>=7?'warn':meta.backedRevision!==meta.revision?'blue':'green'};
}
