// Local, lossless ONNX runtime package. No personal data leaves this device.
let binaryPromise;
export const WASM_BYTES=21596019;
export const WASM_SHA256='c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39';
export async function prepareLocalWasm(env) {
 if (!binaryPromise) binaryPromise=(async()=>{
  if (typeof DecompressionStream !== 'function') throw Error('This browser cannot unpack the local voice/CPU runtime. Use a current Safari, Chrome or Edge.');
  const url=new URL('./vendor/whisper/ort-wasm-simd-threaded.jsep.wasm.gz',import.meta.url);
  const response=await fetch(url);
  if (!response.ok || !response.body) throw Error('Local inference runtime download failed: '+response.status);
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (buffer.byteLength!==WASM_BYTES) throw Error('Local runtime is incomplete.');
  const digest=await crypto.subtle.digest('SHA-256',buffer);
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==WASM_SHA256) throw Error('Local runtime integrity check failed.');
  return new Uint8Array(buffer);
 })().catch(e=>{binaryPromise=null;throw e});
 env.backends.onnx.wasm.wasmPaths=new URL('./vendor/whisper/',import.meta.url).href;
 env.backends.onnx.wasm.wasmBinary=await binaryPromise;
}
