import {MORE_RECIPES} from './recipe-collection.js?v=21.1';
import {EXTRA_RECIPES} from './recipe-expansion.js?v=21.1';
export const MEAL_SLOTS=['Breakfast','Lunch','Dinner','Snack','Other'];
const clean=s=>String(s??'').replace(/\\([~*])/g,'$1').replace(/\*\*/g,'').trim();
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(36)};
const titleClean=s=>clean(s).replace(/\s*\([^()]*?(?:kcal|\d\s*g protein|~\d\s*g)[^()]*\)\s*$/i,'').trim();
// Import recipe content, not the book's dietary schedule, targets, storage advice or weekly limits.
function cookingOnly(value){
 return clean(value).split(/(?<=[.!?])\s+/).filter(s=>!/(?:\b(?:keeps?|stays)\b.{0,65}\b(?:hours?|days?|weeks?|airtight)\b|\b(?:smells? sour|ice.pack bag|discard it if it is no longer hot|without an ice pack|drink it within \d+ hours)\b|\b(?:about|adds? about)\s+\d+(?:\.\d+)?\s*(?:kcal|g protein)\b|never replaces the standard|slot target|weekly limit)/i.test(s)).join(' ').trim();
}
export function parseRecipeBook(text){
 if(typeof text!=='string'||text.length>2_000_000)throw Error('Choose a Markdown recipe book under 2 MB.');
 let current=null,section=0;const out=[];
 const finish=()=>{if(current&&(current.ingredients||current.method||current.serve)){out.push(current)}current=null};
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const h=line.match(/^##\s+(\d+)\./);if(h){finish();section=Number(h[1]);continue}
  if(section<2||section>6)continue;
  const numbered=line.match(/^\s*(?:-\s*)?\*\*([BLDS]\d+)\.\s*(.*?)\*\*\s*(.*)$/);
  if(numbered){finish();const [,code,raw,rest]=numbered;const slot={B:'Breakfast',L:'Lunch',D:'Dinner',S:'Snack'}[code[0]],title=titleClean(raw.replace(/:$/,''));
   if(!title||title.length>200)continue;
   current={id:'book-'+code+'-'+hash(title.toLowerCase()),title,slot,ingredients:'',method:cookingOnly(rest),serve:'',source:'Imported book'};if(rest)finish();continue}
  if(section===6){const side=line.match(/^\s*-\s*\*\*(.+?):\*\*\s*(.+)$/);if(side){finish();const title=clean(side[1]);current={id:'book-side-'+hash(title.toLowerCase()),title,slot:'Other',ingredients:'',method:cookingOnly(side[2]),serve:'',source:'Imported book'};finish()}continue}
  if(/^\s*\*\*/.test(line)){finish();continue}
  if(current){const part=line.match(/^\s*-\s*\*\*([^:]+):\*\*\s*(.*)$/i);if(part){const label=part[1].toLowerCase();if(!['note','oil','label check','carry','protein','storage'].includes(label)){const key=/ingredients|dry amount/.test(label)?'ingredients':label==='serve with'?'serve':'method';const value=cookingOnly(part[2]);if(value)current[key]+=(current[key]?'\n':'')+(!['ingredients','method','serve with','dry amount'].includes(label)?part[1]+': ':'')+value}}}
 }
 finish();return [...new Map(out.map(x=>[x.id,x])).values()].slice(0,500);
}
const entries=[
['b-poha','Breakfast','Garden pea and peanut poha','Poha, peas, onion, carrot, peanuts, mustard seeds, curry leaves, lemon, coriander','Rinse poha briefly and drain. Toast peanuts. Sauté mustard seeds, curry leaves, onion, carrot and peas until tender; fold in poha, warm through and finish with lemon and coriander.'],
['b-upma','Breakfast','Vegetable millet upma','Millet rava, carrot, peas, onion, ginger, cumin, curry leaves, cashews','Toast millet rava. Sauté spices, onion and vegetables; add water, simmer, then stir in rava and cook until tender. Finish with cashews.'],
['b-adai','Breakfast','Mixed lentil adai with spinach','Chana dal, moong dal, toor dal, rice, spinach, ginger, cumin, salt','Soak lentils and rice, drain and grind to batter with ginger and cumin. Fold in spinach. Spread on a hot tawa and cook until golden on both sides.'],
['b-idli','Breakfast','Carrot and oats idli','Rolled oats, semolina, plain curd, carrot, ginger, fruit salt, mustard seeds','Grind oats; mix with semolina, curd, grated carrot and water. Rest, stir in fruit salt, spoon into idli moulds and steam until set.'],
['b-toast','Breakfast','Herbed paneer and tomato toast','Whole-grain bread, paneer, tomato, coriander, black pepper, lemon','Crumble paneer and toss with diced tomato, coriander, lemon and pepper. Spread on bread and toast until heated through.'],
['l-sambar','Lunch','Pumpkin and drumstick sambar bowl','Toor dal, pumpkin, drumstick, tamarind, sambar powder, mustard, curry leaves, rice or roti','Cook dal until soft. Simmer vegetables with tamarind and sambar powder, add cooked dal and finish with tempered mustard and curry leaves. Serve with rice or roti.'],
['l-kootu','Lunch','Cabbage and moong kootu','Cabbage, moong dal, coconut, cumin, green chilli, curry leaves, mustard','Cook dal and chopped cabbage until tender. Grind coconut, cumin and chilli with water. Stir into the dal, simmer and finish with mustard and curry leaves.'],
['l-bath','Lunch','Karnataka vegetable bisi bele bath','Rice, toor dal, carrots, beans, peas, tamarind, bisi bele bath masala, cashews','Cook rice and dal. Simmer vegetables with tamarind and masala until tender. Mix with rice and dal, adjust water and finish with toasted cashews.'],
['l-beans','Lunch','Black-eyed pea and sweet potato bowl','Fully cooked black-eyed peas, sweet potato, cucumber, tomato, coriander, lime, cumin','Roast or steam sweet potato until tender. Toss with cooked peas, chopped vegetables, coriander, lime and cumin.'],
['l-paratha','Lunch','Methi and curd paratha plate','Whole-wheat flour, methi leaves, curd, cumin, ajwain, cucumber','Knead flour with methi, spices and water; rest, roll and cook on tawa on both sides. Pair with curd and cucumber.'],
['d-mushroom','Dinner','Mushroom and green pea masala','Mushrooms, peas, onion, tomatoes, ginger, garlic, cumin, garam masala, roti','Sauté cumin, onion, ginger and garlic. Add tomatoes and spices; cook down, then add mushrooms and peas and simmer until tender. Serve with roti.'],
['d-beans','Dinner','Beans and carrot poriyal with dal','Green beans, carrot, coconut, mustard, urad dal, curry leaves, cooked dal, roti','Temper mustard and urad dal, add curry leaves and chopped vegetables and cook until tender. Toss with coconut; serve with dal and roti.'],
['d-palak','Dinner','Spinach and chickpea stew','Fully cooked chickpeas, spinach, onion, tomato, garlic, cumin, lemon','Sauté onion, garlic and cumin, add tomato and chickpeas, then simmer. Fold in spinach until cooked and finish with lemon.'],
['d-bharta','Dinner','Smoky brinjal and tomato bharta','Brinjal, tomato, onion, ginger, garlic, peas, cumin, coriander, roti','Roast brinjal until soft, peel and mash. Sauté spices, onion, tomato and peas, then stir in mashed brinjal. Finish with coriander and serve with roti.'],
['d-dal','Dinner','Lemon coriander mixed dal','Masoor dal, moong dal, tomato, ginger, cumin, turmeric, lemon, coriander','Rinse lentils and cook with tomato, ginger and turmeric until soft. Temper cumin, stir into dal and finish with lemon and coriander.'],
['s-apple','Snack','Apple and cinnamon yogurt bowl','Apple, plain yogurt, cinnamon, walnuts','Dice apple and spoon over yogurt. Add cinnamon and chopped walnuts.'],
['s-corn','Snack','Warm corn and capsicum cup','Corn kernels, capsicum, lemon, black pepper, coriander','Cook corn and capsicum until tender; toss with lemon, pepper and coriander.'],
['s-sandwich','Snack','Cucumber and hummus sandwich','Whole-grain bread, hummus, cucumber, tomato, black pepper','Spread hummus over bread, add sliced cucumber and tomato and season with pepper.'],
['o-tahini','Other','Lemon sesame dressing','Tahini, lemon, garlic, water, salt','Whisk tahini with lemon, finely grated garlic and water until pourable.'],
['o-salad','Other','Carrot and beetroot slaw','Carrot, beetroot, coriander, lemon, roasted cumin','Grate washed vegetables, toss with coriander, lemon and roasted cumin.']
];
const estimatedMinutes=[20,25,25,30,15,40,30,45,25,35,30,25,25,40,35,10,15,10,10,15];
export const BUILTIN_RECIPES=[...entries.map(([id,slot,title,ingredients,method],i)=>({id:'original-'+id.replaceAll(' ',''),slot,title,ingredients,method,serve:'',minutes:estimatedMinutes[i],source:'Life OS cookbook · approximate preparation and cooking time; excludes soaking and precooking'})),...EXTRA_RECIPES,...MORE_RECIPES];
export function parseVideo(link){
 try{const url=new URL(String(link).trim());if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
 const host=url.hostname.toLowerCase(),p=url.pathname.split('/').filter(Boolean);
 let id;if(host==='youtu.be'&&p.length===1)id=p[0];else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){if(url.pathname==='/watch')id=url.searchParams.get('v');else if(p.length===2&&['shorts','embed','live'].includes(p[0]))id=p[1]}else return null;
 if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return null;
 const time=url.searchParams.get('t')||url.searchParams.get('start')||'',m=time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
 let start=/^\d+$/.test(time)?Number(time):m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;
 if(!Number.isSafeInteger(start)||start<0||start>86400)start=0;
 return {id,start};
 }catch{return null}
}
export function videoURL(v,embed=false){if(!v||!/^[-\w]{11}$/.test(v.id||''))return '';const start=Number.isInteger(v.start)&&v.start>0&&v.start<=86400?v.start:0;return embed?'https://www.youtube-nocookie.com/embed/'+v.id+(start?'?start='+start:''):'https://www.youtube.com/watch?v='+v.id+(start?'&t='+start:'')}
export function recipeCatalog(local=[]){const m=new Map(BUILTIN_RECIPES.map(r=>[r.id,r]));for(const r of local){if(r&&typeof r.id==='string'&&typeof r.title==='string'&&MEAL_SLOTS.includes(r.slot)&&r.title.length<=200)m.set(r.id,r)}return [...m.values()]}
export function importRecipes(local, incoming){const known=new Set(recipeCatalog(local).map(r=>r.id));return [...local,...incoming.filter(r=>{if(known.has(r.id))return false;known.add(r.id);return true})]}
export function recipeSearch(catalog,slot,query='',filter='all'){const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return catalog.filter(r=>(slot==='All'||r.slot===slot)&&(filter!=='saved'||!!videoURL(r.video))&&(filter!=='favorites'||r.favorite===true)&&(filter!=='quick'||Number.isFinite(r.minutes)&&r.minutes<=20)&&words.every(w=>(r.title+' '+r.ingredients+' '+r.method).toLowerCase().includes(w)))}

// Use strict, bounded edits for recipes created in the app; imported source texts are never interpreted as instructions.
export function personalRecipe(input,id,prior=null){
 const title=String(input?.title??'').trim(),slot=String(input?.slot??''),ingredients=String(input?.ingredients??'').trim(),method=String(input?.method??'').trim(),serve=String(input?.serve??'').trim();
 if(!title||title.length>200||!MEAL_SLOTS.includes(slot)||(!ingredients&&!method)||ingredients.length>8000||method.length>16000||serve.length>4000)throw Error('Enter a title, meal category and ingredients or instructions within the field limits.');
 return {...(prior||{}),id,title,slot,ingredients,method,serve,source:prior?.source||'My cookbook'};
}
const MAIN_MEALS=['Breakfast','Lunch','Dinner'];
export function mealCoverage(meals,date){
 const rows=(meals||[]).filter(x=>x.date===date),logged=rows.filter(x=>x.status==='Logged'),planned=rows.filter(x=>x.status==='Planned');
 const done=new Set(logged.map(x=>x.meal));return {logged:logged.length,planned:planned.length,missing:MAIN_MEALS.filter(x=>!done.has(x)),covered:MAIN_MEALS.filter(x=>done.has(x)).length};
}
const recipeRef=r=>({kind:'recipes',id:r.id,title:r.title,label:r.slot+(videoURL(r.video)?' · Saved video':'')});
const cookbookReply=(title,text,rows=[])=>({title,text,source:'Verified local records',recordRefs:rows.map(recipeRef)});
const recipeDetails=r=>cookbookReply(r.title,[r.slot+(Number.isFinite(r.minutes)?' · Approximately '+r.minutes+' min':''),r.ingredients?'Ingredients: '+r.ingredients:'',r.method?'Preparation: '+r.method:'',r.serve?'Serve with: '+r.serve:'',videoURL(r.video)?'Your saved video is available on the recipe card.':'Open the recipe card to save a cooking video.'].filter(Boolean).join('\n\n'),[r]);
const recipeWords=v=>String(v??'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const slotNames={breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner',snack:'Snack',snacks:'Snack',side:'Other',sides:'Other',drink:'Other',drinks:'Other'};
export function recipeAnswer(s,input,chat=[]){
 const q=String(input??'').trim().replace(/[?!.]+$/,'').replace(/^please\s+/i,''),low=q.toLowerCase();
 const last=[...chat].reverse().find(x=>x.role==='ai'&&!x.pending),refs=(last?.recordRefs||[]).filter(x=>x.kind==='recipes');
 const follow=/^(?:(?:check|show|open|find|give(?: me)?|tell me)\s+(?:the\s+)?(?:recipe\s+(?:for|of)\s+)?(?:the\s+)?(?:next|another|second|third|first|last|previous)\s*(?:one|recipe|dish|option)?|(?:next|another|second|third|first|last|previous)\s*(?:one|recipe|dish|option)?|(?:how (?:do i|to) (?:make|cook|prepare) (?:it|that|this)(?: dish)?|(?:show|tell me) (?:the )?(?:ingredients|method|recipe|preparation)(?: for (?:it|that|this))?|what are the ingredients|tell me more(?: about (?:it|that|this))?))$/i.test(q);
 const explicit=/\b(?:recipes?|cookbook|dish|ingredients|cooking|cook|prepare|make)\b/i.test(q)&&/\b(?:recipes?|cookbook|cook|ingredients|dish)\b/i.test(q);
 const slotPrompt=/^(?:what (?:can|should) i (?:eat|cook|make|have)(?: for)?|(?:suggest|recommend|show|give me) (?:a |some )?)\s*(?:breakfast|lunch|dinner|snacks?)\b/i.test(q);
 const catalog=recipeCatalog(s.recipes||[]);
 // Resolve exact titles only when the request is cooking-related (or exactly a dish name).
 const exact=catalog.find(r=>r.title.toLowerCase()===low);
 const cookNamed=/\b(?:make|cook|prepare)\b/i.test(q)&&catalog.some(r=>recipeWords(r.title).some(w=>w.length>=4&&recipeWords(q).includes(w)&&!['with','rice','meal','bowl','easy','quick','fresh','make','cook'].includes(w)));
 if(!explicit&&!slotPrompt&&!cookNamed&&!(follow&&refs.length)&&!exact)return null;
 if(s.settings?.scopeWellbeing===false)return {title:'Cookbook context disabled',text:'Open Health → Meals to browse directly, or enable wellbeing context in the assistant settings.',source:'Verified local records'};
 if(exact)return recipeDetails(exact);
 const details=/\b(?:check|open|make|cook|prepare|ingredients|method|preparation|recipe for|recipe of|recipe$)\b/i.test(q);
 const next=/\b(?:next|another|second|third|first|last|previous)\b/i.exec(q)?.[0]?.toLowerCase();
 if(follow||/\b(?:recipe for (?:the )?next one|next recipe|another recipe)\b/i.test(q)){
  const items=refs.map(x=>catalog.find(r=>r.id===x.id)).filter(Boolean);
  if(!items.length)return cookbookReply('Which recipe?','Which dish or meal do you mean? Say a dish name, such as “Show the recipe for poha”, or choose breakfast, lunch or dinner. I don’t have a recipe selection from the previous reply.');
  if(next){const order={first:0,second:1,third:2,last:items.length-1,previous:0};let selected=items[order[next]??(items.length>1?1:0)];
   if(items.length===1&&['next','another','previous','first','second','third','last'].includes(next)){
    // Follow the displayed shortlist until the topic changes.
    for(let i=chat.lastIndexOf(last)-1;i>=0;i--){
     if(chat[i].role!=='ai')continue;
     const list=(chat[i].recordRefs||[]).filter(r=>r.kind==='recipes');
     if(!list.length)break;
     if(list.length===1)continue;
     const pos=list.findIndex(r=>r.id===items[0].id);
     if(pos<0)break;
     const idx=({first:0,second:1,third:2,last:list.length-1,previous:pos-1})[next]??pos+1;
     const match=catalog.find(r=>r.id===list[idx]?.id);
     if(match)return recipeDetails(match);
     return cookbookReply('Choose a recipe','That is outside this list. Choose another dish.',list.map(x=>catalog.find(r=>r.id===x.id)).filter(Boolean));
    }
    if(!['next','another'].includes(next))return cookbookReply('Which recipe?','Please name the dish or ask for a list of recipes.');
    const seen=new Set();for(let i=chat.length-1;i>=0;i--){const msg=chat[i];if(msg.role==='ai'){const prior=(msg.recordRefs||[]).filter(r=>r.kind==='recipes');if(!prior.length)break;for(const r of prior)seen.add(r.id)}}
    selected=catalog.find(r=>r.slot===items[0].slot&&!seen.has(r.id));
   }
   return selected?recipeDetails(selected):cookbookReply('Which recipe next?','I don’t have another matching selection. Ask for another meal type or ingredient.');
  }
  if(items.length===1)return recipeDetails(items[0]);
  return cookbookReply('Choose a recipe','Which one would you like? '+items.map((r,i)=>(i+1)+'. '+r.title).join(' · ')+'.',[...items]);
 }
 // Named dishes: match meaningful title words before ingredient matches.
 let terms=low.replace(/\b(?:can you|could you|would you|what can i|what should i|how do i|how to|find|show|search|suggest|recommend|open|look up|check|tell me|give me|do you have|recipe|recipes|cookbook|ingredients|method|preparation|cook|make|prepare|eat|have|dish|dishes|for|with|using|about|me|some|the|a|an|please|of|are|what|is|in|my)\b/g,' ').replace(/\s+/g,' ').trim();
 const slotMatch=terms.match(/\b(breakfast|lunch|dinner|snacks?|sides?|drinks?)\b/i),slot=slotMatch?slotNames[slotMatch[1]]:'All';
 if(slotMatch)terms=terms.replace(slotMatch[0],'').trim();
 const words=recipeWords(terms),pool=catalog.filter(r=>slot==='All'||r.slot===slot);
 if(words.some(w=>['it','that','this','one','next','another'].includes(w)))return cookbookReply('Which recipe?','Tell me the dish name or choose breakfast, lunch or dinner, so I don’t guess the wrong recipe.');
 const titles=pool.filter(r=>words.length&&words.every(w=>recipeWords(r.title).some(t=>t===w||t.length>3&&t===w+'s'||w.length>3&&w===t+'s')));
 const matches=titles.length&&!/\b(?:with|using)\b/i.test(q)?titles:pool.filter(r=>words.every(w=>(r.title+' '+r.ingredients+' '+r.method).toLowerCase().includes(w)));
 if(!matches.length)return cookbookReply('No matching recipes','I couldn’t find that dish in your local cookbook. Try a dish or ingredient name, or add your own recipe in Health → Meals.');
 if(matches.length===1||details&&titles.length===1)return recipeDetails(matches[0]);
 const personal=new Set((s.recipes||[]).map(r=>r.id)),top=[...matches].sort((a,b)=>Number(personal.has(b.id))-Number(personal.has(a.id))||Number(!!b.favorite)-Number(!!a.favorite)).slice(0,6);
 return cookbookReply('Cookbook matches',matches.length+' matching recipe'+(matches.length===1?'':'s')+'. Try '+top.map(r=>r.title).join(', ')+'. Ask for the first, second or next recipe, or open a card. No meals have been logged.',top);
}
// Copy only reviewed plans, never actual intake or recorded nutrition.
export function copyMealPlans(meals,from,to,idFactory){
 if(from===to)return [];
 const key=r=>[r.meal,String(r.name||'').trim().toLowerCase()].join('|'),existing=new Set(meals.filter(r=>r.date===to).map(key)),added=[];
 for(const r of meals.filter(r=>r.date===from&&r.status==='Planned')){
  const k=key(r);if(existing.has(k))continue;existing.add(k);added.push({id:idFactory(),date:to,meal:r.meal,name:r.name,status:'Planned',notes:r.notes||'',...(r.recipeId?{recipeId:r.recipeId}:{})});
 }
 return added;
}
