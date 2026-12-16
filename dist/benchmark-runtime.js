import {tick} from './engine.js?v=0.12.8';
import {BLOCK,STEP_MS,createBlock,resizeBlocks} from './stress.js?v=0.12.8';

export const GEARS=200,PHASES=12;

// Each cell on these closed, unbranched loops has one possible predecessor.
// Precompute the exact game path for each destination once, including bends
// and warehouse clipping. No per-frame path generation for hidden districts.
export function motionTable(){
 const {state,view}=createBlock(0);
 for(const b of state.buildings)b.inv.gear=1;
 view.advance(STEP_MS/1000,{},moves=>tick(state,moves));
 return Array.from({length:PHASES+1},(_,i)=>{
   view.phase=i/PHASES;
   const frame=[];
   for(const p of view.packets(state))frame[p.ownerId]=p;
   return frame;
 });
}

// This benchmark has one gear type and at most one gear per occupied cell.
// Send the actual destination IDs, without copying entire factories.
export function snapshot(blocks,advance){
 const ids=new Uint16Array(blocks.length*GEARS);
 let slot=0;
 for(const {state} of blocks){
   if(advance)tick(state);
   for(const b of state.buildings)if(b.inv.gear)ids[slot++]=b.id;
 }
 if(slot!==ids.length)throw new Error('測試區的齒輪數量異常');
 return ids;
}

// One timer owns all logic. A slow step never builds an unbounded queue of
// timer events. Pause, hide and reconfiguration cancel outstanding timers.
export function createDriver(send){
 const blocks=[];
 let timer,epoch,playing=false;
 function publish(step){
   const start=performance.now(),ids=snapshot(blocks,step),cost=performance.now()-start;
   send({epoch,ids,step,cost});
   if(playing)timer=setTimeout(()=>publish(true),step?Math.max(0,STEP_MS-cost):STEP_MS);
 }
 return message=>{
   clearTimeout(timer);
   epoch=message.epoch;
   playing=message.playing;
   if(message.count){
     if(message.count===BLOCK.count)blocks.length=0;
     resizeBlocks(blocks,message.count);
     publish(false);
   }else if(playing)timer=setTimeout(()=>publish(true),STEP_MS);
 };
}

// Round robin across visible blocks. At least one block is refreshed each
// frame. Newly exposed areas get a full first paint on camera changes.
export function renderBatch(visible,cursor,limit){
 const n=Math.min(limit,visible.length),indices=[];
 for(let i=0;i<n;i++)indices.push(visible[(cursor+i)%visible.length]);
 return {indices,next:visible.length?(cursor+n)%visible.length:0};
}

export function blockCount(count){return count/BLOCK.count;}
