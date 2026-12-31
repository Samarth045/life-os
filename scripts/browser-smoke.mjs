// Runs against an isolated synthetic workspace on a local, ephemeral HTTP server.
// No credentials, camera, microphone, live financial data, or external AI service.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('.'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.wasm':'application/wasm','.gz':'application/gzip','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),path=resolve(root,'.'+pathname);
  if(path!==root&&!path.startsWith(root+sep)){res.writeHead(403);res.end();return}
  const file=(await stat(path)).isDirectory()?resolve(path,'index.html'):path;
  res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(await readFile(file));
 }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/',browser=await chromium.launch({headless:true});
let page;
try{
 const context=await browser.newContext({viewport:{width:402,height:874},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 // This smoke test intentionally cannot contact a cloud model or publish data.
 await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 // Deterministic partial download. No external model or microphone is used.
 await context.route('**/tts-worker.js?*',r=>r.fulfill({contentType:'text/javascript',body:"self.onmessage=e=>{if(e.data.type==='load')self.postMessage({state:'loading',text:'Downloading voice 42%'})}"}));
 await context.addInitScript(()=>{
  class MockInput {
   static async available(){return 'available'}
   static async install(){return true}
   get processLocally(){return true}
   set processLocally(value){}
   start(){setTimeout(()=>{this.onresult?.({results:[[{transcript:'I spent one hundred and fifty rupees on lunch'}]]});this.onend?.()},60)}
   stop(){this.onend?.()} abort(){}
  }
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:MockInput});
 });
 page=await context.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(String(e.message)));
 const header=()=>page.locator('.workspace-topbar h1');
 const click=async selector=>page.locator(selector).click();
 const route=async hash=>{await page.waitForURL(u=>u.hash===hash,{timeout:10000});await page.locator('.shell[data-view="'+hash.slice(1).split('/')[0]+'"]').waitFor({state:'visible'});await header().waitFor({state:'visible'});assert.equal(await page.getByText('Unable to render this view',{exact:true}).count(),0,'Render failed on '+hash);const bad=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+3);assert.equal(bad,false,'Horizontal page overflow on '+hash);console.log('Rendered',hash,await header().innerText())};
 const go=async hash=>{await page.goto(base+'?demo=1'+hash);await route(hash)};
 const back=async target=>{await click('.workspace-topbar [data-action=workspace-back]');await route(target)};
 const nav=async target=>{await click('.bottomnav [data-action=nav][data-arg="'+target+'"]');await route('#'+target)};
 const dialog=()=>page.getByRole('dialog');
 await go('#today');await click('.workspace-topbar [data-action=quick]');await dialog().waitFor();
 await dialog().getByRole('button',{name:'Expense',exact:true}).click();await dialog().locator('#record-form').waitFor();
 await dialog().getByRole('button',{name:'Back',exact:true}).click();assert.equal(await dialog().getAttribute('aria-label'),'Quick capture','Nested form should return to launcher');
 // Save one fictional expense then confirm the same ID-independent text survives reload.
 await dialog().getByRole('button',{name:'Expense',exact:true}).click();
 await dialog().locator('#field-amount').fill('1.25');await dialog().locator('#field-category').fill('Food');await dialog().locator('#field-description').fill('Browser smoke sample');await dialog().getByRole('button',{name:'Save record',exact:true}).click();await dialog().waitFor({state:'hidden'});
 await nav('life');
 for(const [act,arg,hash] of [
  ['nav','health','#health'],['module-open','gym','#studio/gym'],['open-meals','','#health/meals'],['nav','learn','#learn'],['module-open','career','#studio/career'],['nav','money','#money'],['nav','care','#care'],['module-open','bike','#studio/bike'],['module-open','personal','#studio/personal'],['module-open','health','#studio/health'],['module-open','study','#studio/study'],['module-open','finance','#studio/finance'],['module-open','timeline','#studio/timeline'],['nav','vault','#vault'],['nav','more','#more']
 ]){
  await click('.life-directory [data-action="'+act+'"][data-arg="'+arg+'"]');await route(hash);await back('#life');
 }
 for(const hash of ['#plan','#insights','#studio/nutrition','#health/workouts','#health/photos','#learn/logs','#learn/skills','#learn/library','#money/transactions','#money/accounts','#money/budgets','#care/usage'])await go(hash);
 await go('#money/transactions');assert.match(await page.locator('#ledger-results').innerText(),/Browser smoke sample/,'Fictional expense should persist after navigation');
 await page.reload();await route('#money/transactions');assert.match(await page.locator('#ledger-results').innerText(),/Browser smoke sample/,'Fictional expense should persist after reload');
 await go('#health/meals');await click('[data-action=recipe-tab][data-arg=library]');await route('#health/meals/library');
 const recipe=page.locator('.recipe-card[data-action=recipe-detail]').first();await recipe.click();const title=await dialog().getAttribute('aria-label');
 await dialog().getByRole('button',{name:'Edit recipe',exact:true}).click();assert.equal(await dialog().getAttribute('aria-label'),'Edit recipe');await dialog().getByRole('button',{name:'Back',exact:true}).click();assert.equal(await dialog().getAttribute('aria-label'),title);
 await dialog().getByRole('button',{name:'Close',exact:true}).click();await back('#health/meals');
 await nav('ai');assert.equal(await page.locator('#simple-talk-button').count(),1);
 await page.locator('#chat-form textarea').fill('Open cookbook');await click('#chat-form .send-btn');await route('#health/meals/library');await back('#ai');
 await page.locator('#chat-form textarea').fill('Review my week');await click('#chat-form .send-btn');await page.getByText('Connected life review',{exact:true}).waitFor();
 assert.equal(await page.locator('#studio-chat').evaluate(el=>getComputedStyle(el).overflowY),'auto');
 const thread=page.locator('#studio-chat');
 await thread.evaluate(el=>{el.scrollTop=30});
 const pos=await thread.evaluate(el=>el.scrollTop);assert.ok(pos>0);
 await thread.evaluate(el=>el.dataset.testIdentity='stable');
 await page.locator('#studio-chat [data-action=voice-speak]').last().click();
 await page.getByText('Downloading voice 42%',{exact:true}).waitFor({timeout:8000});
 await page.getByRole('button',{name:'Stop',exact:true}).click();
 await page.locator('#simple-talk-button[data-action=unified-mic]').waitFor();
 assert.equal(await thread.getAttribute('data-test-identity'),'stable','Voice must not rebuild chat');
 await thread.evaluate(el=>{el.scrollTop=30});
 await nav('life');await back('#ai');
 await page.waitForFunction(()=>Math.abs(document.querySelector('#studio-chat').scrollTop-30)<3,null,{timeout:5000});
 await page.locator('[data-action=chat-tools]').click();await dialog().getByRole('button',{name:'AI connection',exact:true}).waitFor();await dialog().getByRole('button',{name:'Back',exact:true}).click();
 await click('#simple-talk-button');
 await click('[data-action=unified-local-activate]');
 await page.locator('#simple-talk-button[data-action=unified-mic]').waitFor();
 await click('#simple-talk-button');
 await dialog().locator('#field-amount').waitFor({timeout:8000});
 assert.equal(await dialog().locator('#field-amount').inputValue(),'150');
 assert.equal(await dialog().locator('#field-category').inputValue(),'Food');
 await dialog().locator('#field-description').fill('Voice test lunch');
 await dialog().getByRole('button',{name:'Save record',exact:true}).click();
 await dialog().waitFor({state:'hidden'});
 await page.locator('#chat-form textarea').fill('I studied AWS for forty five minutes');await click('#chat-form .send-btn');
 await dialog().locator('#field-topic').waitFor();assert.equal(await dialog().locator('#field-topic').inputValue(),'AWS');
 assert.equal(await dialog().locator('#field-minutes').inputValue(),'45');
 await dialog().getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal(await page.locator('#chat-form textarea').inputValue(),'I studied AWS for forty five minutes');
 await go('#money/transactions');await page.reload();await route('#money/transactions');
 assert.match(await page.locator('#ledger-results').innerText(),/Voice test lunch/);
 console.log('Simulated microphone transcript, editable expense, persisted save and typed study cancel passed.');
 assert.equal(errors.length,0,'Browser page errors: '+errors.join('; '));
 console.log('Browser smoke passed: all 12 routes, all nine modules, tracker tabs, back paths, recipe edit, local AI navigation and persisted expense.');
 await context.close();
}catch(e){if(page){console.error('At',page.url());console.error(await page.locator('body').innerText().catch(()=>''));console.error('Overflow diagnostics',await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(x=>x.getBoundingClientRect().right>innerWidth+3).slice(0,12).map(x=>({tag:x.tagName,class:x.className}))).catch(()=>[]))}throw e
}finally{await browser.close();await new Promise(r=>server.close(r))}
