import {ITEMS,RECIPES,recipeById,machineRecipe,total,at,oreAt,copperAt,coalAt} from './engine.js?v=0.12.0';
import {STARTER_INVENTORY} from './catalog.js?v=0.12.0';
export function ensureCrafting(s){s.crafting??={inventory:{},starterGranted:false};return s.crafting.inventory;}
export function enableMaterials(s){const bag=ensureCrafting(s);if(!s.crafting.starterGranted){for(const[k,n]of Object.entries(STARTER_INVENTORY))bag[k]=(bag[k]||0)+n;s.crafting.starterGranted=true;}s.economy='materials';}
export function craftPreview(s,id,count=1){const r=recipeById(id);if(!r||!Number.isInteger(count)||count<1||count>100)return {error:'製造數量或配方無效'};if(r.tech&&!s.tech.includes(r.tech))return {error:'請先研究熱能發電'};const bag=s.crafting?.inventory||{};if((bag[r.output]||0)+r.count*count>1e9)return {error:'成品庫存已達上限'};const missing=Object.entries(r.inputs).filter(([item,n])=>(bag[item]||0)<n*count).map(([item,n])=>`${ITEMS[item]} ${n*count-(bag[item]||0)}`);return {recipe:r,error:missing.length?'缺少 '+missing.join('、'):null};}
export function handCraft(s,id,count=1){const p=craftPreview(s,id,count);if(p.error)return p;const bag=ensureCrafting(s),r=p.recipe;for(const[item,n]of Object.entries(r.inputs))bag[item]-=n*count;bag[r.output]=(bag[r.output]||0)+r.count*count;if(r.output==='kit_miner')s.stats.minerCrafted=(s.stats.minerCrafted||0)+r.count*count;return {recipe:r,count:r.count*count};}
export function setMachineRecipe(s,id,recipeId){const b=s.buildings.find(b=>b.id===id),r=recipeById(recipeId);if(!b||!r||r.machine!==b.type)return {error:'這台設備不能使用此配方'};if(r.tech&&!s.tech.includes(r.tech))return {error:'請先研究熱能發電'};if(b.recipe!==recipeId){b.recipe=recipeId;b.progress=0;b.rate=0;b.status='等待物料';}return {recipe:r};}
export function supplyMachine(s,id){const b=s.buildings.find(b=>b.id===id),r=b&&machineRecipe(b);if(!r||!Object.keys(r.inputs).length)return {error:'這台設備沒有可補充的配方材料'};const bag=ensureCrafting(s),batches=Math.max(1,Math.floor(10/total(r.inputs)));let room=10-total(b.inv),count=0;for(const[item,n]of Object.entries(r.inputs)){const amount=Math.max(0,Math.min(room,(bag[item]||0),n*batches-(b.inv[item]||0)));if(amount){bag[item]-=amount;b.inv[item]=(b.inv[item]||0)+amount;count+=amount;room-=amount;}}return count?{count}:{error:'沒有可補充的材料，或設備庫存已滿；可先收回庫存'};}
export function collectMachine(s,id,all=false){const b=s.buildings.find(b=>b.id===id);if(!b)return {error:'找不到設備'};const bag=ensureCrafting(s),stores=all?[b.inv,b.out]:['warehouse','belt'].includes(b.type)?[b.inv]:[b.out],totals={};for(const store of stores)for(const[item,n]of Object.entries(store))totals[item]=(totals[item]||0)+n;if(Object.entries(totals).some(([item,n])=>(bag[item]||0)+n>1e9))return {error:'背包庫存已滿'};let count=0;for(const store of stores)for(const[item,n]of Object.entries(store)){if(n>0){bag[item]=(bag[item]||0)+n;count+=n;store[item]=0;}}return count?{count}:{error:'目前沒有可收取的物料'};}

// Resolve missing intermediate parts on a private inventory, then commit once.
export function planCraft(s,id,count=1){
 const recipe=recipeById(id);if(!recipe||!Number.isInteger(count)||count<1||count>100)return {error:'製造數量或配方無效',missing:{}};
 const original=s.crafting?.inventory||{},bag={...original},missing={},deficits={},steps=[];let error=null,operations=0;
 function make(r,batches,chain){
  if(++operations>10000||chain.has(r.id)){error='配方循環或數量無效';return;}
  if(r.tech&&!s.tech.includes(r.tech)){error='請先研究熱能發電';return;}
  const next=new Set(chain);next.add(r.id);
  for(const[item,n]of Object.entries(r.inputs))take(item,n*batches,next);
  bag[r.output]=(bag[r.output]||0)+r.count*batches;if(bag[r.output]>1e9)error='成品庫存已達上限';steps.push({recipe:r.id,output:r.output,count:r.count*batches,batches});
 }
 function take(item,n,chain){const used=Math.min(n,bag[item]||0);bag[item]=(bag[item]||0)-used;const shortage=n-used;if(!shortage)return;deficits[item]=(deficits[item]||0)+shortage;const r=RECIPES.find(r=>r.output===item);if(!r){missing[item]=(missing[item]||0)+shortage;return;}make(r,Math.ceil(shortage/r.count),chain);bag[item]=(bag[item]||0)-shortage;}
 make(recipe,count,new Set());
 const consumed=Object.fromEntries(Object.entries(original).map(([item,n])=>[item,Math.max(0,n-(bag[item]||0))]).filter(([,n])=>n>0));
 if(Object.keys(missing).length&&!error)error='缺少 '+Object.entries(missing).map(([item,n])=>`${ITEMS[item]} ${n}`).join('、');
 return {recipe,count:recipe.count*count,inventory:bag,missing,deficits,consumed,steps,error};
}
export function craftCombined(s,id,count=1){const p=planCraft(s,id,count);if(p.error)return p;s.crafting.inventory=p.inventory;for(const step of p.steps)if(step.output==='kit_miner')s.stats.minerCrafted+=step.count;return p;}
export function baseRequirements(id){const result={};function expand(r,batches){for(const[item,n]of Object.entries(r.inputs)){const child=RECIPES.find(r=>r.output===item);if(child&&!['plate','copperPlate','researchData'].includes(item))expand(child,Math.ceil(n*batches/child.count));else result[item]=(result[item]||0)+n*batches;}}const r=recipeById(id);if(r)expand(r,1);return result;}
export function gatherAt(s,x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=s.size||y>=s.size)return {error:'請在已開放的礦點採集'};
 const b=at(s,x,y),item=oreAt(x,y)?'ore':copperAt(x,y)?'copperOre':coalAt(x,y)?'coal':null;
 if(!item||b&&b.type!=='miner')return {error:'這裡無法手動採集'};
 const bag=ensureCrafting(s);if((bag[item]||0)>=1e9)return {error:'背包庫存已滿'};bag[item]=(bag[item]||0)+1;return {item,count:1};
}
export function collectFieldItem(s,packet){
 if(!packet||!ITEMS[packet.item]||!Number.isInteger(packet.count)||packet.count<1)return {error:'沒有可收取的物料'};
 const b=s.buildings.find(b=>b.id===packet.ownerId),store=packet.store==='delivery'?s.delivery:packet.store==='out'?b?.out:packet.store==='inv'?b?.inv:null;
 const count=Math.min(packet.count,store?.[packet.item]||0);if(!count)return {error:'物料已送走或進入加工'};
 const bag=ensureCrafting(s);if((bag[packet.item]||0)+count>1e9)return {error:'背包庫存已滿'};
 store[packet.item]-=count;bag[packet.item]=(bag[packet.item]||0)+count;return {item:packet.item,count};
}
export function collectDelivery(s){const entries=Object.entries(s.delivery).filter(([,n])=>n>0),bag=ensureCrafting(s);if(entries.some(([item,n])=>(bag[item]||0)+n>1e9))return {error:'背包庫存已滿'};const count=total(s.delivery);if(!count)return {error:'交付站目前沒有物料'};for(const[item,n]of entries){bag[item]=(bag[item]||0)+n;s.delivery[item]=0;}return {count};}
