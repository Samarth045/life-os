export function parseReceipt(raw){
 const lines=String(raw||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,200),candidates=[];
 for(const line of lines){if(!/\b(?:grand\s+total|amount\s+due|net\s+(?:payable|total)|total\s+amount|total)\b/i.test(line)||/\b(?:sub\s*total|tax|gst|discount|saving|items|qty|change|cash|vat)\b/i.test(line))continue;const m=line.match(/(?:₹|INR|Rs\.?\s*)?\s*(\d[\d,]*\.\d{2}|\d[\d,]*)\s*$/i);if(m){const amount=Number(m[1].replace(/,/g,''));if(Number.isFinite(amount)&&amount>0&&amount<=1e7)candidates.push({amount,line})}}
 const unique=[...new Set(candidates.map(x=>x.amount))];return {amount:unique.length===1?unique[0]:null,candidates,merchant:lines[0]?.slice(0,100)||'',text:lines.join('\n').slice(0,12000)}
}
export function receiptDimensions(width,height,max=2000){if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width*height>100000000)throw Error('Image dimensions are too large. Crop the receipt first.');const scale=Math.min(1,max/Math.max(width,height));return [Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))]}
async function resize(file){
 const url=URL.createObjectURL(file);let img;
 try{img=new Image();img.src=url;await new Promise((ok,no)=>{if(img.complete&&img.naturalWidth)ok();else{img.onload=ok;img.onerror=()=>no(Error('Cannot decode this image. Choose a JPEG or PNG.'))}});const [w,h]=receiptDimensions(img.naturalWidth,img.naturalHeight);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas is unavailable.');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);return await new Promise((ok,no)=>canvas.toBlob(x=>x?ok(x):no(Error('Could not resize the image.')),'image/jpeg',.9))}
 finally{URL.revokeObjectURL(url);if(img)img.src=''}
}
export async function scanReceipt(file,onProgress=()=>{},onWorker=()=>{},signal){
 if(!file||!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('Choose an image under 15 MB.');
 if(signal?.aborted)throw Error('Scan cancelled.');
 let worker,stopped=false,timer,abort;const stop=async()=>{stopped=true;if(worker){try{await worker.terminate()}catch(_){}}};
 const cancelled=new Promise((_,reject)=>{abort=()=>{stop();reject(Error('Scan cancelled.'))};signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>{stop();reject(Error('Scan timed out. Try a smaller image or enter the total manually.'))},120000)});
 const work=async()=>{onProgress('Preparing image locally…');const image=await resize(file);if(stopped)throw Error('Scan cancelled.');const {default:Tesseract}=await import('./vendor/ocr/tesseract.esm.min.js');if(stopped)throw Error('Scan cancelled.');
 worker=await Tesseract.createWorker('eng',1,{workerPath:new URL('./vendor/ocr/worker.min.js',import.meta.url).href,corePath:new URL('./vendor/ocr/tesseract-core-lstm.js',import.meta.url).href,langPath:new URL('./vendor/ocr',import.meta.url).href,gzip:true,workerBlobURL:false,cacheMethod:'none',logger:p=>{if(!stopped)onProgress(p.status+' '+(Number.isFinite(p.progress)?Math.round(100*p.progress)+'%':''))}});
 if(stopped){await worker.terminate();throw Error('Scan cancelled.')}onWorker(worker);const out=await worker.recognize(image);return out.data.text};
 try{return await Promise.race([work(),cancelled])}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);await stop()}
}
export async function sampleReceipt(){const c=document.createElement('canvas');c.width=1050;c.height=540;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#111';x.font='bold 46px Arial';x.fillText('SAMPLE CAFE',45,80);x.font='34px Arial';['SYNTHETIC RECEIPT','VEGETARIAN LUNCH     125.00','SUBTOTAL             125.00','GRAND TOTAL          125.00','THANK YOU'].forEach((l,i)=>x.fillText(l,45,160+72*i));return new Promise((ok,no)=>c.toBlob(b=>b?ok(new File([b],'sample-receipt.png',{type:'image/png'})):no(Error('Sample image unavailable.')),'image/png'))}
