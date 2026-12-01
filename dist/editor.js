import {DEFS,DIRECTIONS,ITEMS,at,place,remove,oreAt,coalAt,copperAt,total,validateState,machineRecipe,kitItem,MAX_DEVICES} from './engine.js?v=0.9.2';

export const inputItem = type => ({furnace:'ore',assembler:'plate',lab:'part',reactor:'coal'})[type] || null;
export const hasOutput = b => ['miner','belt','warehouse','furnace','assembler'].includes(b.type);
export const hasInput = b => ['belt','warehouse','furnace','assembler','lab','reactor'].includes(b.type);
const dirTo = (a,b) => DIRECTIONS.findIndex(([dx,dy])=>b.x-a.x===dx&&b.y-a.y===dy);
const samePosition = (a,b) => a.x===b.x&&a.y===b.y;
function contents(b){const out={};for(const inv of [b.inv,b.out])for(const[k,n]of Object.entries(inv))out[k]=(out[k]||0)+n;return out;}
function reclaim(s,b){for(const[k,n]of Object.entries(contents(b)))s.recovery[k]=(s.recovery[k]||0)+n;}

// Transactions keep production, research and earned money running independently.
// Only touched layout and the transaction's actual cash/recovery deltas are undone.
export function edit(s,label,operation){
  const trial=structuredClone(s),before=new Map(s.buildings.map(b=>[b.id,b]));
  const result=operation(trial)||{};if(result.error)return result;
  const after=new Map(trial.buildings.map(b=>[b.id,b])),changes=[];
  for(const id of new Set([...before.keys(),...after.keys()])){
    const a=before.get(id),b=after.get(id);
    if(!a||!b||a.x!==b.x||a.y!==b.y||a.dir!==b.dir||a.type!==b.type)changes.push({before:a?structuredClone(a):null,after:b?structuredClone(b):null});
  }
  if(!changes.length)return {error:'布局沒有改變'};
  const recoveryDelta={};for(const k of Object.keys(ITEMS))recoveryDelta[k]=(trial.recovery[k]||0)-(s.recovery[k]||0);
  const inventoryDelta={};for(const k of Object.keys(ITEMS))inventoryDelta[k]=(trial.crafting?.inventory[k]||0)-(s.crafting?.inventory[k]||0);
  const entry={label,changes,cashDelta:trial.cash-s.cash,recoveryDelta,inventoryDelta};
  try{validateState(trial);}catch{return {error:'這次操作無法完成，原本布局已保留'};}
  Object.assign(s,trial);return {...result,entry};
}
export function undoEdit(s,entry){
  if(!entry)return {error:'目前沒有可撤銷的操作'};
  const trial=structuredClone(s);trial.cash-=entry.cashDelta;
  if(trial.cash<0)return {error:`需要 ${Math.ceil(-entry.cashDelta)} C 才能恢復已拆除的設備`};
  for(const[k,n]of Object.entries(entry.inventoryDelta||{})){const value=(trial.crafting?.inventory[k]||0)-n;if(value<0)return {error:`${ITEMS[k]}已使用，無法撤銷這次操作`};trial.crafting.inventory[k]=value;}
  for(const c of [...entry.changes].reverse()){
    if(!c.before){const b=trial.buildings.find(b=>b.id===c.after.id);if(!b)return {error:'布局已變更，無法復原這次操作'};reclaim(trial,b);trial.buildings=trial.buildings.filter(v=>v.id!==b.id);}
    else if(!c.after){trial.buildings.push(structuredClone(c.before));}
    else{const b=trial.buildings.find(b=>b.id===c.after.id);if(!b)return {error:'布局已變更，無法復原這次操作'};b.x=c.before.x;b.y=c.before.y;b.dir=c.before.dir;}
  }
  for(const[k,n]of Object.entries(entry.recoveryDelta)){
    if((trial.recovery[k]||0)<n)return {error:'回收物料已領取，這次操作無法復原'};
    trial.recovery[k]=(trial.recovery[k]||0)-n;
  }
  try{validateState(trial);}catch{return {error:'原本位置已被占用，無法復原'};}
  Object.assign(s,trial);return {label:entry.label};
}
export function previewPlace(s,type,x,y,dir=0){
  const trial=structuredClone(s),old=at(trial,x,y);
  if(old){if(old.type!=='belt'||type==='belt')return {error:'這格已有設備；點選設備可直接拖移'};remove(trial,old.id);}
  const r=place(trial,type,x,y,dir);return r.error?r:{cost:s.economy==='materials'?0:DEFS[type].cost-(old?.spent||0),replaces:!!old,dir};
}
export function placeDevice(s,type,x,y,dir=0){
  return edit(s,`${at(s,x,y)?.type==='belt'?'替換輸送帶為':'建造'}${DEFS[type]?.name||'設備'}`,trial=>{
    const old=at(trial,x,y);if(old){if(old.type!=='belt'||type==='belt')return {error:'這格已經有設備'};remove(trial,old.id);}
    return place(trial,type,x,y,dir);
  });
}
export function moveDevice(s,id,x,y){
  const original=s.buildings.find(b=>b.id===id);if(!original)return {error:'找不到設備'};
  return edit(s,`移動${DEFS[original.type].name}`,trial=>{
    const b=trial.buildings.find(b=>b.id===id);if(samePosition(b,{x,y}))return {error:'設備已在這個位置'};
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=trial.size||y>=trial.size||(x===8&&y===2))return {error:'請移到已開放的平台內'};
    if(b.type==='miner'&&!oreAt(x,y)&&!coalAt(x,y)&&!copperAt(x,y))return {error:'採掘機需要放在礦點上'};
    const old=at(trial,x,y);if(old){if(old.type!=='belt'||b.type==='belt')return {error:'這格已經有設備'};remove(trial,old.id);}
    b.x=x;b.y=y;return {building:b};
  });
}
export function previewMove(s,id,x,y){
  const b=s.buildings.find(b=>b.id===id);if(!b)return {error:'找不到設備'};
  if(samePosition(b,{x,y}))return {unchanged:true};
  const trial=structuredClone(s),r=moveDevice(trial,id,x,y);return r.error?{error:r.error}:{replaces:at(s,x,y)?.type==='belt'};
}
export function rotateDevice(s,id){const b=s.buildings.find(b=>b.id===id);if(!b)return {error:'找不到設備'};return edit(s,`旋轉${DEFS[b.type].name}`,t=>{const v=t.buildings.find(b=>b.id===id);v.dir=(v.dir+1)%4;return {building:v};});}
export function removeDevice(s,id){const b=s.buildings.find(b=>b.id===id);if(!b)return {error:'找不到設備'};return edit(s,`拆除${DEFS[b.type].name}`,t=>remove(t,id));}

export function outputItem(s,b,visited=new Set()){
  if(!b||visited.has(b.id))return null;visited.add(b.id);
  if(['miner','furnace','assembler'].includes(b.type))return machineRecipe(b)?.output||null;
  if(b.type==='warehouse'||b.type==='belt'){
    const item=Object.entries(b.inv).find(([,n])=>n>0)?.[0];if(item)return item;
    for(const other of s.buildings){const[dx,dy]=DIRECTIONS[other.dir];if(other.x+dx===b.x&&other.y+dy===b.y){const result=outputItem(s,other,visited);if(result)return result;}}
  }
  return null;
}
export function suggestDirection(s,type,x,y,fallback=0){
  const old=at(s,x,y);let best=fallback,score=-Infinity;
  for(let dir=0;dir<4;dir++){
    const[dx,dy]=DIRECTIONS[dir],up=at(s,x-dx,y-dy),down=at(s,x+dx,y+dy);
    let value=dir===fallback?.2:0;if(old?.type==='belt'&&old.dir===dir)value+=1;
    if(up&&hasOutput(up)){const[ux,uy]=DIRECTIONS[up.dir];if(up.x+ux===x&&up.y+uy===y&&(!inputItem(type)||outputItem(s,up)===inputItem(type)))value+=6;}
    if(down&&hasInput(down)){const[tx,ty]=DIRECTIONS[down.dir];if(['belt','warehouse'].includes(down.type)||(down.x-tx===x&&down.y-ty===y))value+=3;}
    if(x+dx===8&&y+dy===2)value+=4;
    if(value>score){best=dir;score=value;}
  }
  return best;
}
export function planConnection(s,sourceId,target){
  const source=s.buildings.find(b=>b.id===sourceId);
  if(!source||!hasOutput(source))return {error:'請從有出料口的設備開始連線'};
  if(!Number.isInteger(target.x)||!Number.isInteger(target.y))return {error:'請選擇目的地'};
  if(samePosition(source,target))return {error:'拖到另一台設備或空白格'};
  const dest=at(s,target.x,target.y),station=target.x===8&&target.y===2,item=outputItem(s,source);
  if(dest&&!hasInput(dest))return {error:'目的地沒有物料進料口'};
  const expected=dest&&(dest.type==='reactor'?['coal']:Object.keys(machineRecipe(dest)?.inputs||{}));
  if(item&&expected?.length&&!expected.includes(item))return {error:`目的地需要${expected.map(k=>ITEMS[k]).join('／')}，這個出口提供${ITEMS[item]}`};
  if(station&&item&&!['part','plate'].includes(item))return {error:'出貨站只接收金屬板與工業零件'};
  const queue=[[{x:source.x,y:source.y}]],seen=new Set([`${source.x},${source.y}`]);let path;
  while(queue.length){
    const route=queue.shift(),last=route.at(-1);
    if(samePosition(last,target)){path=route;break;}
    const directions=DIRECTIONS.map(([dx,dy],dir)=>({x:last.x+dx,y:last.y+dy,dir})).sort((a,b)=>(Math.abs(a.x-target.x)+Math.abs(a.y-target.y))-(Math.abs(b.x-target.x)+Math.abs(b.y-target.y)));
    for(const next of directions){
      if(route.length===1&&!['belt','warehouse'].includes(source.type)&&next.dir!==source.dir)continue;
      const k=`${next.x},${next.y}`;if(seen.has(k))continue;
      const isTarget=samePosition(next,target),isStation=next.x===8&&next.y===2;
      if(next.x<0||next.y<0||next.x>=s.size||next.y>=s.size){if(!(isTarget&&isStation))continue;}
      if(isStation&&!isTarget)continue;
      if(isTarget&&dest&&!['belt','warehouse'].includes(dest.type)&&next.dir!==dest.dir)continue;
      const occupied=at(s,next.x,next.y);if(occupied&&!isTarget&&occupied.type!=='belt')continue;
      if(occupied?.type==='belt'&&item&&Object.entries(occupied.inv).some(([k,n])=>n>0&&k!==item))continue;
      seen.add(k);queue.push([...route,{x:next.x,y:next.y}]);
    }
  }
  if(!path)return {error:'找不到可連接的路徑；請移動設備或旋轉出入口'};
  const count=path.slice(1).filter(p=>!at(s,p.x,p.y)&&!(p.x===8&&p.y===2)).length,cost=s.economy==='materials'?0:count*DEFS.belt.cost;
  if(s.economy==='materials'&&(s.crafting.inventory.kit_belt||0)<count)return {error:`需要 ${count} 個輸送帶成品，請先製造或收取`,path,cost,count};
  if(s.cash<cost)return {error:`需要 ${cost} C，資金不足`,path,cost,count};
  return {path,cost,count,sourceId,target:{x:target.x,y:target.y},item};
}
export function connectDevices(s,sourceId,target){
  const plan=planConnection(s,sourceId,target);if(plan.error)return plan;
  return layPath(s,plan.path,{sourceId,target,label:`連接產線 ${plan.count} 格`});
}
export function layPath(s,path,{sourceId=null,target=null,label=null,fallback=0}={}){
  if(!Array.isArray(path)||!path.length||path.length>MAX_DEVICES)return {error:'輸送帶路徑無效'};
  const unique=new Set();for(let i=0;i<path.length;i++){const p=path[i],k=`${p.x},${p.y}`;if(!Number.isInteger(p.x)||!Number.isInteger(p.y)||unique.has(k)||(i>0&&dirTo(path[i-1],p)<0))return {error:'輸送帶路徑無效'};unique.add(k);}
  return edit(s,label||`鋪設 ${path.length} 格輸送帶`,trial=>{
    let count=0;
    for(let i=0;i<path.length;i++){
      const p=path[i],old=at(trial,p.x,p.y),isSource=i===0&&old?.id===sourceId,isTarget=target&&samePosition(p,target)&&!!(old||(p.x===8&&p.y===2));
      if(isTarget)continue;
      const dir=i<path.length-1?dirTo(p,path[i+1]):i>0?dirTo(path[i-1],p):fallback;
      if(isSource){if(['belt','warehouse'].includes(old.type))old.dir=dir;else if(old.dir!==dir)return {error:'來源出料方向已變更'};continue;}
      if(old){if(old.type!=='belt')return {error:'路徑有設備擋住'};old.dir=dir;continue;}
      const r=place(trial,'belt',p.x,p.y,dir);if(r.error)return r;count++;
    }
    return {count,cost:trial.economy==='materials'?0:count*DEFS.belt.cost};
  });
}
