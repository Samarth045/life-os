import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
test('all five picker inputs are hidden before JS and immune to global input display rules',async()=>{
 const html=await read('index.html'),css=await read('styles.css');
 const pickers=[...html.matchAll(/<input[^>]*type="file"[^>]*>/g)].map(m=>m[0]);
 assert.equal(pickers.length,5);
 for(const picker of pickers) assert.match(picker,/\bhidden\b/);
 assert.match(html,/input\[type="file"\]\[hidden\]\{display:none!important\}/);
 assert.match(css,/\[hidden\]:not\(\[hidden="until-found"\]\),input\[type="hidden"\]\{display:none!important\}/);
});
test('hotfix updates stylesheet URL and cache while keeping existing app module',async()=>{
 const html=await read('index.html'),sw=await read('sw.js');
 assert.match(html,/styles\.css\?v=8\.0\.1/);
 assert.match(sw,/styles\.css\?v=8\.0\.1/);
 assert.match(sw,/SHELL_CACHE='life-os-v8\.0\.1-pages'/);
 assert.match(sw,/PREVIOUS_SHELL='life-os-v8\.0\.0-pages'/);
 assert.match(html,/app\.js\?v=8\.0"/);
});
