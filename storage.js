import {strictState,nextCheckpoint,readVaultMetadata} from './vault.js?v=4.1';
export function openWorkspace(){
 return new Promise((resolve,reject)=>{const r=indexedDB.open('life-os-private',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close other Life OS windows and reopen the app.'))});
}
export function readWorkspace(db){return new Promise((resolve,reject)=>{const t=db.transaction('state'),o=t.objectStore('state'),keys=['life','vault-meta','vault-history','vault-folder'],out={};for(const k of keys){const r=o.get(k);r.onsuccess=()=>out[k]=r.result}t.oncomplete=()=>{try{resolve({state:out.life?strictState(out.life):null,meta:readVaultMetadata(out['vault-meta']),history:Array.isArray(out['vault-history'])?out['vault-history']:[],folder:out['vault-folder']||null})}catch(err){reject(err)}};t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Read aborted'))})}
function txError(t,err){try{t.abort()}catch(_){}return err}
export function commitWorkspace(db,state,expectedRevision,reason=''){
 return new Promise((resolve,reject)=>{const next=strictState(state),t=db.transaction('state','readwrite'),o=t.objectStore('state'),keys=['life','vault-meta','vault-history'],out={};let pending=keys.length,failure,result;
  t.oncomplete=()=>resolve(result);t.onerror=()=>reject(failure||t.error);t.onabort=()=>reject(failure||t.error||Error('Write aborted'));
  for(const k of keys){const r=o.get(k);r.onsuccess=()=>{out[k]=r.result;if(--pending)return;try{
   const meta=readVaultMetadata(out['vault-meta']);if(meta.revision!==expectedRevision)throw Error('Workspace changed in another tab. Reload before saving so neither copy is overwritten.');
   const old=out.life?strictState(out.life):null,history=nextCheckpoint(out['vault-history'],old,reason,new Date().toISOString(),meta.backedRevision===meta.revision),updated={...meta,revision:meta.revision+1,savedAt:new Date().toISOString()};
   o.put(next,'life');o.put(updated,'vault-meta');if(history!==out['vault-history'])o.put(history,'vault-history');result={meta:updated,history};
  }catch(err){failure=txError(t,err)}}}
 });
}
export function updateVaultMetadata(db,patch,folderAction){
 return new Promise((resolve,reject)=>{const t=db.transaction('state','readwrite'),o=t.objectStore('state');let next,failure;const r=o.get('vault-meta');r.onsuccess=()=>{try{next={...readVaultMetadata(r.result),...patch};o.put(next,'vault-meta');if(folderAction===null)o.delete('vault-folder');else if(folderAction!==undefined)o.put(folderAction,'vault-folder')}catch(err){failure=txError(t,err)}};t.oncomplete=()=>resolve(next);t.onerror=()=>reject(failure||t.error);t.onabort=()=>reject(failure||t.error||Error('Metadata write aborted'))});
}
export function clearRecoveryHistory(db){return new Promise((res,rej)=>{const t=db.transaction('state','readwrite');t.objectStore('state').delete('vault-history');t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||Error('Could not remove checkpoints'))})}
