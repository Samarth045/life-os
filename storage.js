import {strictState,nextCheckpoint,readVaultMetadata} from './vault.js?v=21.2';
import {emptyState} from './core.js?v=21.2';
import {validatePassphrase,deriveDeviceKey,newSalt,sealDevice,openDevice} from './device-lock.js?v=21.2';
// Version 2 prevents older application versions opening and overwriting protected workspaces.
// The object store and existing record keys are retained; encryption is an explicit migration.
const KEYS=['life','vault-meta','vault-history','vault-folder','life-encrypted'],sessions=new WeakMap();
export function openWorkspace(demo=false){
 return new Promise((resolve,reject)=>{let blocked=false;const r=indexedDB.open(demo?'life-os-demo-sandbox':'life-os-private',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};r.onsuccess=()=>{if(blocked){r.result.close();return}r.result.onversionchange=()=>r.result.close();resolve(r.result)};r.onerror=()=>reject(r.error);r.onblocked=()=>{blocked=true;reject(Error('Close older Life OS windows and reopen the app.'))}});
}
function readRaw(db){return new Promise((resolve,reject)=>{const t=db.transaction('state'),o=t.objectStore('state'),out={};for(const k of KEYS){const r=o.get(k);r.onsuccess=()=>out[k]=r.result}t.oncomplete=()=>resolve(out);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Read aborted'))})}
function readPlain(raw){return {state:raw.life?strictState(raw.life):null,history:Array.isArray(raw['vault-history'])?raw['vault-history']:[]}}
async function unpack(db,raw){const meta=readVaultMetadata(raw['vault-meta']),folder=raw['vault-folder']||null,box=raw['life-encrypted'];if(!box)return {...readPlain(raw),meta,folder,protected:false,locked:false};const key=sessions.get(db);if(!key)return {meta,protected:true,locked:true,state:null,history:[],folder:null};return {...await openDevice(box,key,meta.revision),meta,folder,protected:true,locked:false}}
export async function readWorkspace(db){return unpack(db,await readRaw(db))}
export async function unlockWorkspace(db,pass){const raw=await readRaw(db),box=raw['life-encrypted'];if(!box)throw Error('No encrypted workspace found.');const key=await deriveDeviceKey(pass,box.salt);const meta=readVaultMetadata(raw['vault-meta']),p=await openDevice(box,key,meta.revision);sessions.set(db,key);return {...p,meta,folder:raw['vault-folder']||null,protected:true,locked:false}}
export function lockWorkspace(db){sessions.delete(db)}
function txError(t,e){try{t.abort()}catch(_){}return e}
function writeCAS(db,expectedRevision,expectEncrypted,fn){
 return new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite'),o=t.objectStore('state'),keys=['vault-meta','life-encrypted'],out={};let pending=keys.length,error,result;
 t.oncomplete=()=>resolve(result);t.onerror=()=>reject(error||t.error);t.onabort=()=>reject(error||t.error||Error('Write aborted'));
 for(const k of keys){const r=o.get(k);r.onsuccess=()=>{out[k]=r.result;if(--pending)return;try{const meta=readVaultMetadata(out['vault-meta']);if(meta.revision!==expectedRevision||!!out['life-encrypted']!==expectEncrypted)throw Error('Workspace changed in another tab. Reload before saving so neither copy is overwritten.');result=fn(o,meta)}catch(e){error=txError(t,e)}}}
 })
}
export async function enableDeviceEncryption(db,pass,expectedRevision){
 validatePassphrase(pass);const raw=await readRaw(db),meta=readVaultMetadata(raw['vault-meta']);if(raw['life-encrypted'])throw Error('Workspace is already protected.');if(meta.revision!==expectedRevision)throw Error('Workspace changed in another tab. Reload before enabling encryption.');
 const p=readPlain(raw),salt=newSalt(),key=await deriveDeviceKey(pass,salt),revision=expectedRevision+1,box=await sealDevice(p.state||emptyState(),p.history,key,salt,revision);await openDevice(box,key,revision);
 const result=await writeCAS(db,expectedRevision,false,(o,current)=>{const updated={...current,revision,savedAt:new Date().toISOString()};o.put(box,'life-encrypted');o.delete('life');o.delete('vault-history');o.put(updated,'vault-meta');return {meta:updated,history:p.history,protected:true,locked:false}});
 sessions.set(db,key);return result;
}
export async function commitWorkspace(db,state,expectedRevision,reason=''){
 const next=strictState(state),raw=await readRaw(db),prior=await unpack(db,raw);if(prior.locked)throw Error('Unlock the workspace before saving.');if(prior.meta.revision!==expectedRevision)throw Error('Workspace changed in another tab. Reload before saving so neither copy is overwritten.');
 const history=nextCheckpoint(prior.history,prior.state,reason,new Date().toISOString(),prior.meta.backedRevision===prior.meta.revision),revision=expectedRevision+1,box=prior.protected?await sealDevice(next,history,sessions.get(db),raw['life-encrypted'].salt,revision):null;
 return writeCAS(db,expectedRevision,prior.protected,(o,meta)=>{const updated={...meta,revision,savedAt:new Date().toISOString()};if(box){o.put(box,'life-encrypted');o.delete('life');o.delete('vault-history')}else{o.put(next,'life');o.put(history,'vault-history')}o.put(updated,'vault-meta');return {meta:updated,history}});
}
export function updateVaultMetadata(db,patch,folderAction,expectedRevision){
 return new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite'),o=t.objectStore('state');let next,failure;const r=o.get('vault-meta');r.onsuccess=()=>{try{const current=readVaultMetadata(r.result);if(expectedRevision!==undefined&&current.revision!==expectedRevision)throw Error('Workspace changed in another tab. Reload before saving so neither copy is overwritten.');next={...current,...patch,revision:current.revision};o.put(next,'vault-meta');if(folderAction===null)o.delete('vault-folder');else if(folderAction!==undefined)o.put(folderAction,'vault-folder')}catch(err){failure=txError(t,err)}};t.oncomplete=()=>resolve(next);t.onerror=()=>reject(failure||t.error);t.onabort=()=>reject(failure||t.error||Error('Metadata write aborted'))});
}
export async function clearRecoveryHistory(db,expectedRevision){
 const raw=await readRaw(db),prior=await unpack(db,raw);if(prior.locked)throw Error('Unlock before clearing recovery points.');if(expectedRevision!==undefined&&expectedRevision!==prior.meta.revision)throw Error('Workspace changed in another tab. Reload before clearing recovery points.');const revision=prior.meta.revision+1,box=prior.protected?await sealDevice(prior.state,[],sessions.get(db),raw['life-encrypted'].salt,revision):null;
 return writeCAS(db,prior.meta.revision,prior.protected,(o,meta)=>{const updated={...meta,revision,savedAt:new Date().toISOString()};if(box)o.put(box,'life-encrypted');o.delete('vault-history');o.put(updated,'vault-meta');return updated});
}

// Connection credentials never enter state, history, metadata, or exported backups.
// Only an explicitly enabled encrypted workspace can remember a credential.
const CONNECTION_RECORD='assistant-connection-encrypted';
export async function readRememberedConnection(db){
 const key=sessions.get(db);if(!key)return null;
 const box=await new Promise((resolve,reject)=>{const t=db.transaction('state'),r=t.objectStore('state').get(CONNECTION_RECORD);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 if(!box||sessions.get(db)!==key)return null;
 const {openConnection}=await import('./connection-vault.js?v=21.2');
 const connection=await openConnection(box,key);
 return sessions.get(db)===key?connection:null;
}
export async function rememberConnection(db,value,expectedRevision){
 const key=sessions.get(db);if(!key)throw Error('Unlock an encrypted Device Vault before remembering the connection.');
 const {sealConnection}=await import('./connection-vault.js?v=21.2');
 const box=await sealConnection(value,key);
 if(sessions.get(db)!==key)throw Error('Workspace was locked. Connection was not saved.');
 await writeCAS(db,expectedRevision,true,(o)=>{if(sessions.get(db)!==key)throw Error('Workspace was locked. Connection was not saved.');o.put(box,CONNECTION_RECORD)});
}
export function forgetConnection(db){
 return new Promise((resolve,reject)=>{if(!db){resolve();return}const t=db.transaction('state','readwrite');t.objectStore('state').delete(CONNECTION_RECORD);t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Connection removal aborted'))});
}
