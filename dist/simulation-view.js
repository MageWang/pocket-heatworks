import {at,DIRECTIONS} from './engine.js?v=0.9.2';

const itemKey=(id,item)=>id+':'+item;
const centre=b=>({x:b.x+.5,y:b.y+.5});
// Two visible slots fit within a belt. The front is just before its output edge.
export function queuePoint(b,slot=0){const[dx,dy]=DIRECTIONS[b.dir],offset=.34-slot*.22;return{x:b.x+.5+dx*offset,y:b.y+.5+dy*offset};}
function sample(points,phase){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
 let distance=lengths.reduce((sum,n)=>sum+n,0)*phase;
 for(let i=0;i<lengths.length;i++){const length=lengths[i];if(distance<=length&&length>0){const t=distance/length;return{x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t};}distance-=length;}
 return points.at(-1);
}
function route(unit,dest,target){
 if(!dest||dest.type!=='belt')return[unit.from,target];
 const[dx,dy]=DIRECTIONS[unit.dir];
 return[unit.from,{x:dest.x+.5-dx*.5,y:dest.y+.5-dy*.5},centre(dest),target];
}

// Presentation only: one visible token per real item. A step returns its state;
// only successful transfers from that step can become cross-cell animations.
export class SimulationView {
 constructor(stepSeconds=1){this.stepSeconds=stepSeconds;this.reset();}
 reset(){this.time=0;this.accumulator=0;this.clear();}
 clear(){this.transfers=[];this.queues=new Map();this.paths=[];this.state=null;this.layout=null;this.phase=1;}
 advance(seconds,{running=true,speed=1}={},step){
  if(!running)return 0;
  const delta=Math.max(0,seconds)*speed/this.stepSeconds;
  this.time+=delta;this.accumulator+=delta;let count=0;
  while(this.accumulator>=1){
   const transfers=[],state=step(transfers);this.record(state,transfers);
   this.accumulator-=1;this.phase=0;count++;
  }
  if(this.phase<1)this.phase=this.accumulator;
  return count;
 }
 record(state,transfers){
  this.transfers=transfers;this.paths=[];
  if(!state?.buildings){this.state=null;return;}
  const map=new Map(state.buildings.map(b=>[b.id,b])),incoming=new Map(),outgoing=new Map(),before=new Map(),arrivals=new Map(),nextQueues=new Map();
  for(const t of transfers){const from=itemKey(t.fromId,t.item),to=itemKey(t.toId,t.item);outgoing.set(from,(outgoing.get(from)||0)+t.count);incoming.set(to,(incoming.get(to)||0)+t.count);}
  for(const b of state.buildings){if(b.type!=='belt')continue;
   const needed=new Map(Object.entries(b.inv).map(([item,n])=>[item,n-(incoming.get(itemKey(b.id,item))||0)+(outgoing.get(itemKey(b.id,item))||0)])),order=[];
   // Keep the previous queue order, including mixed cargo, across step boundaries.
   for(const item of this.queues.get(b.id)||[])if(needed.get(item)>0){order.push(item);needed.set(item,needed.get(item)-1);}
   for(const[item,n]of needed)for(let i=0;i<n;i++)order.push(item);
   before.set(b.id,order.map((item,slot)=>({item,from:queuePoint(b,slot),dir:b.dir,leaving:false})));
  }
  for(const t of transfers){
   const source=map.get(t.fromId),dest=map.get(t.toId);
   for(let i=0;i<t.count;i++){
    const unit=source?.type==='belt'?before.get(source.id).find(u=>u.item===t.item&&!u.leaving):{item:t.item,from:source?queuePoint(source,i):{x:t.fromX+.5,y:t.fromY+.5},dir:source?.dir||0};
    if(!unit)continue;unit.leaving=true;
    if(dest?.type==='belt'){if(!arrivals.has(dest.id))arrivals.set(dest.id,[]);arrivals.get(dest.id).push(unit);}
    else this.paths.push({item:unit.item,points:route(unit,dest,dest?centre(dest):{x:t.toX+.5,y:t.toY+.5})});
   }
  }
  for(const b of state.buildings){if(b.type!=='belt')continue;
   const held=before.get(b.id).filter(u=>!u.leaving),queue=[...held,...(arrivals.get(b.id)||[])];nextQueues.set(b.id,queue.map(u=>u.item));
   queue.forEach((unit,slot)=>{const target=queuePoint(b,slot),waiting=slot===0&&held.includes(unit);this.paths.push({item:unit.item,points:unit.leaving?route(unit,b,target):[unit.from,target],waiting,stop:waiting?{...centre(b),dir:b.dir}:null});});
  }
  this.queues=nextQueues;this.state=state;this.layout=state.buildings;
 }
 packets(state,interpolate=true){
  if(interpolate&&this.state===state&&this.layout===state.buildings)return this.paths.map(path=>({item:path.item,count:1,...sample(path.points,this.phase),waiting:path.waiting,stop:path.stop}));
  const packets=[];
  for(const b of state.buildings){if(b.type!=='belt')continue;
   const order=this.state===state&&this.layout===state.buildings?this.queues.get(b.id):null;
   const items=order||Object.entries(b.inv).flatMap(([item,n])=>Array.from({length:n},()=>item));
   items.forEach((item,slot)=>{const waiting=slot===0&&b.status==='出口堵塞';packets.push({item,count:1,...queuePoint(b,slot),waiting,stop:waiting?{...centre(b),dir:b.dir}:null});});
  }
  return packets;
 }
}

export function beltInputs(state,b){return DIRECTIONS.flatMap(([dx,dy],dir)=>{const n=at(state,b.x+dx,b.y+dy);return n&&['belt','warehouse','miner','furnace','assembler'].includes(n.type)&&n.dir===(dir+2)%4?[dir]:[];});}
