import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const pkg=JSON.parse(await read('package.json'));
const tag=pkg.version.split('.').slice(0,2).join('.');
const sw=await read('sw.js'),html=await read('index.html');
assert.ok(sw.includes("SHELL_CACHE='life-os-v"+pkg.version+"-pages'"));
assert.ok(html.includes('app.js?v='+tag)&&html.includes('styles.css?v='+tag));
const shellText=sw.match(/const SHELL=\[([^\]]+)\]/)?.[1];
assert.ok(shellText,'Worker shell entry list required');
const shell=[...shellText.matchAll(/'([^']+)'/g)].map(x=>x[1]);
for(const url of shell){await stat(new URL(url,root));}
const modules=(await readdir(root)).filter(x=>x.endsWith('.js'));
for(const path of [...modules,'gateway/worker.js']){
 const source=await read(path), checked=spawnSync(process.execPath,['--check',resolve(new URL(path,root).pathname)],{encoding:'utf8'});assert.equal(checked.status,0,path+': '+checked.stderr);
 if(path.includes('/'))continue;
 for(const match of source.matchAll(/(?:from\s*|import\(\s*|new URL\(\s*)['"](\.\/[^'"\n]+\.js(?:\?v=[\d.]+)?)['"]/g)){
  const url=match[1];await stat(new URL(url,root));
  if(!url.startsWith('./vendor/')&&url!=='./wasm-loader.js'){assert.ok(shell.includes(url),path+': missing in offline shell '+url);assert.ok(url.endsWith('?v='+tag),path+': stale module '+url)}
 }
 // Release source must not contain a literal provider credential.
 assert.doesNotMatch(source,/\b(?:gsk_|ghp_|sk-proj-)[A-Za-z0-9_-]{32,}\b/,'Possible credential in '+path);
}
console.log('Preflight passed: '+modules.length+' root JS modules, '+shell.length+' offline assets, release URLs and credentials check.');
