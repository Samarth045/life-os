import {normalizeKitchen} from './core.js?v=19.0';
export const kitchenPreferences=normalizeKitchen;
const words=x=>String(x??'').trim().toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const matches=(text,term)=>{const hay=' '+words(text).join(' ')+' ',needle=words(term).join(' ');return !!needle&&hay.includes(' '+needle+' ')};
export function kitchenRank(recipe,pref={}){
 const p=kitchenPreferences(pref),text=recipe.title+' '+recipe.ingredients;
 if(p.avoid.some(x=>matches(text,x)))return null;
 if(p.maxMinutes&&(!Number.isFinite(recipe.minutes)||recipe.minutes>p.maxMinutes))return null;
 return p.prefer.filter(x=>matches(text,x)).length*3;
}
