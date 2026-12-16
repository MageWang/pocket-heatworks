import {freshState,makeBuilding,MAX_SIZE,validateState,total,tick} from './engine.js?v=0.12.7';
import {SimulationView} from './simulation-view.js?v=0.12.7';
export function createStressState(count=1000){
 if(![500,1000].includes(count))throw new Error('測試規模需為 500 或 1,000');
 const s=freshState({scenario:'legacy'});s.size=MAX_SIZE;s.tech=['thermal','land10','land12','land32'];s.order=10;s.tutorial={mode:'legacy',step:6,practiceId:null};s.buildings=[];s.nextId=1;
 let remaining=count,row=0;
 while(remaining){const width=Math.min(32,remaining/2),cells=[];for(let x=0;x<width;x++)cells.push({x,y:row,dir:x===width-1?1:0});for(let x=width-1;x>=0;x--)cells.push({x,y:row+1,dir:x===0?3:2});for(let i=0;i<cells.length;i++){const p=cells[i];if(row===2&&p.x===8)continue;if(row===2&&p.x===7&&p.y===2)p.dir=1;if(row===2&&p.x===9&&p.y===3)p.dir=3;const b=makeBuilding(i===0?'warehouse':'belt',p.x,p.y,p.dir,s.nextId++);if(i%3===0)b.inv.gear=1;s.buildings.push(b);}remaining-=cells.length;row+=2;}
 // Split a loop around the fixed shipping station and keep two reserve buffers outside it.
 while(s.buildings.length<count){const b=makeBuilding('warehouse',31-(count-s.buildings.length-1),31,0,s.nextId++);b.inv.gear=1;s.buildings.push(b);}
 s.metrics={power:0,demand:0,used:0,surplus:0,supply:1,thermal:0,cooling:0};validateState(s);return s;
}
export const stressInventory=s=>s.buildings.reduce((n,b)=>n+total(b.inv)+total(b.out),0);

// Each block has its own simulation, queues and inventory. It uses a regular
// 25 × 20 footprint below the shipping station in an ordinary 32 × 32 world.
export const BLOCK={width:25,height:20,top:4,count:500};
export const LEVELS=Array.from({length:8},(_,i)=>BLOCK.count*2**i);
export const STEP_MS=100,WARMUP_MS=1000,SAMPLE_MS=5000;

export function createBlock(index){
 const state=freshState({scenario:'legacy'});
 state.size=MAX_SIZE;state.tech=['thermal','land10','land12','land32'];state.order=10;
 state.buildings=[];state.nextId=1;
 for(let row=0;row<BLOCK.height;row+=2){
   for(let i=0;i<BLOCK.width*2;i++){
     const forward=i<BLOCK.width;
     const x=forward?i:BLOCK.width*2-1-i,y=BLOCK.top+row+(forward?0:1);
     const dir=forward?(x===BLOCK.width-1?1:0):(x===0?3:2);
     const b=makeBuilding(i===0?'warehouse':'belt',x,y,dir,state.nextId++);
     const slot=(i+row+index)%5;
     if(slot===0||slot===2)b.inv.gear=1;
     state.buildings.push(b);
   }
 }
 validateState(state);
 return {state,view:new SimulationView(STEP_MS/1000)};
}

export function resizeBlocks(blocks,count){
 if(!LEVELS.includes(count))throw new RangeError('不支援的測試規模');
 const length=count/BLOCK.count;
 if(length<blocks.length)blocks.length=length;
 while(blocks.length<length){
   const block=createBlock(blocks.length);
   block.view.accumulator=blocks[0]?.view.accumulator??0;
   blocks.push(block);
 }
}

export function advanceBlocks(blocks,elapsedMs){
 // Limit catch-up to one step per frame. Actual steps/s exposes any slowdown.
 let steps=0;
 const dt=Math.min(elapsedMs,STEP_MS)/1000;
 for(const {state,view} of blocks){
   steps=view.advance(dt,{},events=>tick(state,events));
 }
 return steps;
}

export function newSample(){
 return {elapsed:0,frames:0,cost:0,steps:0};
}
export function recordFrame(sample,elapsed,steps,cost){
 sample.elapsed+=elapsed;sample.frames++;
 sample.steps+=steps;
 if(steps)sample.cost+=cost;
}
export function summarize(sample){
 const rate=n=>Math.round(n*10000/Math.max(1,sample.elapsed))/10;
 const fps=rate(sample.frames),ups=rate(sample.steps),ms=sample.steps?sample.cost/sample.steps:0;
 return {fps,ups,ms,passed:fps>=30&&ups>=9.5&&ms<STEP_MS};
}
