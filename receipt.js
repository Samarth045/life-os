export function parseReceipt(raw){
 const lines=String(raw||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,200);
 const candidates=[];
 for(const line of lines){if(!/\b(?:grand\s+total|amount\s+due|net\s+(?:payable|total)|total\s+amount|total)\b/i.test(line)||/\b(?:sub\s*total|tax|gst|discount|saving|items|qty|change|cash|vat)\b/i.test(line))continue;const m=line.match(/(?:₹|INR|Rs\.?\s*)?\s*(\d[\d,]*\.\d{2}|\d[\d,]*)\s*$/i);if(m){const amount=Number(m[1].replace(/,/g,''));if(Number.isFinite(amount)&&amount>0&&amount<=1e7)candidates.push({amount,line})}}
 const unique=[...new Set(candidates.map(x=>x.amount))];return {amount:unique.length===1?unique[0]:null,candidates,merchant:lines[0]?.slice(0,100)||'',text:lines.join('\n').slice(0,12000)}
}
export async function scanReceipt(file,onProgress=()=>{},onWorker=()=>{}){
 if(!file||!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('Choose an image under 15 MB.');
 const {default:Tesseract}=await import('./vendor/ocr/tesseract.esm.min.js');
 let worker;
 try{worker=await Tesseract.createWorker('eng',1,{workerPath:new URL('./vendor/ocr/worker.min.js',import.meta.url).href,corePath:new URL('./vendor/ocr/tesseract-core-lstm.js',import.meta.url).href,langPath:new URL('./vendor/ocr',import.meta.url).href,gzip:true,workerBlobURL:false,cacheMethod:'none',logger:p=>onProgress(p.status+' '+(Number.isFinite(p.progress)?Math.round(100*p.progress)+'%':''))});onWorker(worker);const out=await worker.recognize(file);return out.data.text}
 finally{if(worker)await worker.terminate()}
}
