import {DEFS,at,place,remove,canPlace,kitItem,MAX_SIZE,MAX_DEVICES} from './engine.js?v=0.9.1';
import {edit,previewPlace,layPath} from './editor.js?v=0.9.1';

const validCell=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<MAX_SIZE&&p.y<MAX_SIZE;
const validCells=cells=>Array.isArray(cells)&&cells.length>0&&cells.length<=MAX_DEVICES&&cells.every(validCell)&&new Set(cells.map(p=>`${p.x},${p.y}`)).size===cells.length;
export function lineCells(a,b){
  if(!validCell(a)||!validCell(b))return [];
  const horizontal=Math.abs(b.x-a.x)>=Math.abs(b.y-a.y),end=horizontal?b.x:b.y,start=horizontal?a.x:a.y;
  return Array.from({length:Math.abs(end-start)+1},(_,i)=>horizontal?{x:start+i*Math.sign(end-start),y:a.y}:{x:a.x,y:start+i*Math.sign(end-start)});
}
export function rectangleCells(a,b){
  if(!validCell(a)||!validCell(b))return [];
  const cells=[];for(let y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++)cells.push({x,y});return cells;
}
export function previewBuildBatch(s,type,cells,dir=0){
  if(!DEFS[type]||!validCells(cells)||!Number.isInteger(dir)||dir<0||dir>3)return {error:'建造選區無效',cells:[],count:0,cost:0};
  let cost=0;const funded=structuredClone(s);funded.cash=1e9;const materials=s.economy==='materials',needed=cells.filter(p=>type!=='belt'||at(s,p.x,p.y)?.type!=='belt').length,stock=s.crafting?.inventory[kitItem(type)]||0;if(materials)funded.crafting.inventory[kitItem(type)]=1e9;
  const previews=cells.map((p,i)=>{
    let error,heading=dir;
    if(type==='belt'){
      const old=at(s,p.x,p.y);error=old?(old.type==='belt'?null:'這格已有設備，請選設備後按「連線」'):canPlace(funded,type,p.x,p.y);
      cost+=old?0:DEFS.belt.cost;
      const next=cells[i+1],previous=cells[i-1],a=next?p:previous,b=next||p;
      if(a&&b){const dx=b.x-a.x,dy=b.y-a.y;heading=dx===1?0:dy===1?1:dx===-1?2:dy===-1?3:dir;}
    }else{const preview=previewPlace(funded,type,p.x,p.y,dir);error=preview.error;cost+=preview.cost??DEFS[type].cost;}
    return {...p,dir:heading,error};
  });
  let error=previews.find(p=>p.error)?.error;
  if(materials)cost=0;
  if(!error&&materials&&needed>stock)error=`設備成品不足：需要 ${needed} 個${DEFS[type].name}，目前 ${stock} 個`;
  if(!error&&!materials&&cost>s.cash)error=`資金不足：需要 ${cost} C，目前 ${Math.floor(s.cash)} C`;
  if(!error&&type==='belt'){const result=layPath(structuredClone(s),cells,{fallback:dir});error=result.error;}
  return {type,cells:previews,count:cells.length,cost,needed,stock,materials,error};
}
export function buildDevices(s,type,cells,dir=0){
  const preview=previewBuildBatch(s,type,cells,dir);if(preview.error)return {error:preview.error};
  const label=`建造 ${cells.length} 個${DEFS[type].name}`;
  if(type==='belt')return layPath(s,cells,{fallback:dir,label});
  return edit(s,label,trial=>{for(const p of cells){const old=at(trial,p.x,p.y);if(old){const r=remove(trial,old.id);if(r.error)return r;}const r=place(trial,type,p.x,p.y,dir);if(r.error)return r;}return {count:cells.length,cost:preview.cost};});
}
export function previewRemoveBatch(s,ids){
  if(!Array.isArray(ids)||ids.length>MAX_DEVICES)return {error:'拆除選區無效',count:0,refund:0,items:0,cells:[]};
  const unique=[...new Set(ids)],buildings=unique.map(id=>s.buildings.find(b=>b.id===id)),cells=buildings.filter(Boolean);
  const error=!unique.length?'選區內沒有設備':buildings.some(b=>!b)?'選區內的設備已變更':null;
  return {ids:unique,cells:cells.map(b=>({x:b.x,y:b.y,id:b.id,error:error&&b.type==='solar'?error:null})),count:cells.length,refund:cells.reduce((n,b)=>n+b.spent,0),kits:cells.filter(b=>b.buildSource==='kit').length,items:cells.reduce((n,b)=>n+Object.values(b.inv).reduce((a,v)=>a+v,0)+Object.values(b.out).reduce((a,v)=>a+v,0),0),error};
}
export function removeDevices(s,ids){
  const preview=previewRemoveBatch(s,ids);if(preview.error)return {error:preview.error};
  return edit(s,`拆除 ${preview.count} 個設備`,trial=>{for(const id of preview.ids){const r=remove(trial,id);if(r.error)return r;}return {count:preview.count,refund:preview.refund};});
}
