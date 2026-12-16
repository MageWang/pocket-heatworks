import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBlocks,createBlock,STEP_MS,stressInventory} from '../dist/stress.js';
import {GEARS,PHASES,createDriver,motionTable,renderBatch,snapshot} from '../dist/benchmark-runtime.js';

test('logic advances without rendering and cancels pending work on pause or resize',t=>{
 const queue=new Map(),messages=[];
 let seq=0;
 t.mock.method(globalThis,'setTimeout',fn=>{queue.set(++seq,fn);return seq;});
 t.mock.method(globalThis,'clearTimeout',id=>queue.delete(id));
 const dispatch=createDriver(msg=>messages.push(msg));
 function pulse(){
   assert.equal(queue.size,1);
   const [[id,fn]]=queue;
   queue.delete(id);fn();
 }
 dispatch({epoch:1,count:500,playing:true});
 pulse();pulse();
 assert.notDeepEqual(messages[0].ids,messages[2].ids);
 dispatch({epoch:2,playing:false});
 assert.equal(queue.size,0);
 dispatch({epoch:3,playing:true});
 dispatch({epoch:4,count:1000,playing:true});
 pulse();
 assert.equal(messages.at(-1).epoch,4);
 assert.equal(messages.at(-1).ids.length,GEARS*2);
 assert.equal(messages.filter(m=>m.step).length,3);
});

test('skipping draws preserves every gear and matches the game paths at turns and inlets',()=>{
 const frames=motionTable(),full=[createBlock(0),createBlock(1)],logic=[createBlock(0),createBlock(1)];
 for(const frame of frames)assert.equal(frame.filter(Boolean).length,500);
 for(let step=0;step<6;step++){
   advanceBlocks(full,STEP_MS);
   const ids=snapshot(logic,true);
   assert.equal(ids.length,2*GEARS);
   for(const [i,{state,view}] of full.entries()){
     assert.equal(stressInventory(logic[i].state),GEARS);
     assert.deepEqual(logic[i].state.buildings,state.buildings);
     if(step!==5)continue;
     for(const phase of [0,PHASES/2,PHASES]){
       view.phase=phase/PHASES;
       const packets=view.packets(state).sort((a,b)=>a.ownerId-b.ownerId);
       const actual=Array.from(ids.slice(i*GEARS,(i+1)*GEARS),id=>frames[phase][id]);
       assert.deepEqual(actual,packets);
     }
   }
 }
});

test('viewport culling keeps incoming cargo and leaves offscreen simulation intact',()=>{
 const block=createBlock(0),{view,state}=block;
 advanceBlocks([block],STEP_MS);
 const area={left:5,top:6,right:9,bottom:10};
 for(const moving of [true,false]){
   const all=view.packets(state,moving),local=view.packets(state,moving,area);
   const inside=p=>p.x>=area.left&&p.x<=area.right&&p.y>=area.top&&p.y<=area.bottom;
   assert.ok(local.length>0&&local.length<all.length);
   assert.deepEqual(local.filter(inside),all.filter(inside));
   assert.deepEqual(view.packets(state,moving),all);
 }
 assert.equal(stressInventory(state),GEARS);
});

test('round robin refreshes all visible districts even when the budget changes',()=>{
 const visible=[1,4,5,8,12,16,17];
 const first=renderBatch(visible,0,3);
 const second=renderBatch(visible,first.next,2);
 const third=renderBatch(visible,second.next,3);
 assert.deepEqual([...first.indices,...second.indices,...third.indices],[...visible,1]);
 assert.deepEqual(renderBatch([],third.next,1),{indices:[],next:0});
 assert.deepEqual(renderBatch(visible,0,100).indices,visible);
});
