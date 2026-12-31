import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRoute,workspaceHash,workspaceParent,workspaceDepth,WORKSPACE_TABS,WORKSPACE_MODULES,assistantNavigation} from '../experience.js';
import {readFile} from 'node:fs/promises';
test('all public tracker tabs and all nine life modules round trip without private data in URLs',()=>{
 for(const [view,tabs] of Object.entries(WORKSPACE_TABS))for(const tab of tabs){
  const hash=workspaceHash({view,tab});const r=parseRoute(hash);assert.equal(r.view,view);assert.equal(r.tab||tabs[0],tab)
 }
 for(const module of WORKSPACE_MODULES){assert.deepEqual(parseRoute(workspaceHash({view:'studio',module})),{view:'studio',module})}
 for(const view of ['today','plan','insights','ai','life','vault','more'])assert.equal(parseRoute(workspaceHash({view})).view,view);
 assert.equal(workspaceHash({view:'health',tab:'meals',mealTab:'library'}),'#health/meals/library');
 assert.equal(workspaceHash({view:'studio',module:'nutrition',mealTab:'library'}),'#studio/nutrition/library');
 assert.deepEqual(parseRoute('#health/meals/library'),{view:'health',module:null,tab:'meals',mealTab:'library'});
 assert.equal(workspaceHash({view:'health',tab:'Samarth@example.com'}),'#health');
 assert.equal(workspaceHash({view:'__proto__',tab:'constructor'}),'#today');
});
test('deep-link back goes to logical parent without leaving the workbook',()=>{
 assert.equal(workspaceParent('#health/meals/library'),'#health/meals');
 assert.equal(workspaceParent('#studio/nutrition/library'),'#studio/nutrition');
 assert.equal(workspaceParent('#money/budgets'),'#money');assert.equal(workspaceParent('#health'),'#life');
 assert.equal(workspaceParent('#ai'),'#today');assert.equal(workspaceParent('#life'),'#today');
 assert.equal(workspaceDepth(null),0);assert.equal(workspaceDepth({depth:4}),0);assert.equal(workspaceDepth({lifeOS:true,depth:3}),3);assert.equal(workspaceDepth({lifeOS:true,depth:-2}),0)
});
test('all navigation controls are wired and nested sheets regenerate clean parent views',async()=>{
 const a=await readFile(new URL('../app.js',import.meta.url),'utf8');
 assert.match(a,/act==='workspace-back'\)\{navigateBack\(\)/);assert.match(a,/act==='sheet-back'\)\{sheetBack\(\)/);
 assert.match(a,/modalParents.push\(\{title:modalTitle,open:modalReopen\}\)/);
 assert.match(a,/close\(\);if\(last\)\{last.open\(\)/);assert.match(a,/window.addEventListener\('popstate',syncRouteFromHistory\)/);
 assert.match(a,/if\(navigationReady\)\{[^\n]*routeURL\(view\)/);
 assert.match(a,/workspaceFold\('today-intelligence'/);
 assert.match(a,/workspaceFold\('life-activity'/);assert.match(a,/workspaceFold\('settings-all'/);
 assert.match(a,/act==='open-meals'/);assert.match(a,/healthTab='meals';recipeTab='plan'/)
});

test('exact typed and spoken navigation opens pages locally, not accidental finance commands',()=>{
 for(const [q,hash] of [['Open meals','#health/meals'],['Take me to my money','#money'],['Show me the cookbook','#health/meals/library'],['Open my photoS','#health/photos'],['go to flashcards','#studio/study']])assert.deepEqual(assistantNavigation(q),{hash});
 assert.deepEqual(assistantNavigation('Go back.'),{back:true});
 for(const q of ['show me expenses this month','How much did I spend?','Open my bank account 1234','Add 100 to my savings','Open constructor','Open the meals and delete them'])assert.equal(assistantNavigation(q),null)
});
