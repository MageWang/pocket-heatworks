import {at,DIRECTIONS} from './engine.js?v=0.12.8';

const itemKey=(id,item)=>id+':'+item;
const centre=b=>({x:b.x+.5,y:b.y+.5});
// One half-cell between items, including across tile boundaries. At a corner,
// the rear item follows the incoming arm instead of sitting outside the belt.
export function queuePoint(b,slot=0,inputDir=(b.dir+2)%4){const distance=slot*.5,[dx,dy]=DIRECTIONS[distance<=.34?b.dir:inputDir],offset=distance<=.34?.34-distance:distance-.34;return{x:b.x+.5+dx*offset,y:b.y+.5+dy*offset};}
function sample(points,phase){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
 let distance=lengths.reduce((sum,n)=>sum+n,0)*phase;
 for(let i=0;i<lengths.length;i++){const length=lengths[i];if(distance<=length&&length>0){const t=distance/length;return{x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t};}distance-=length;}
 return points.at(-1);
}
function route(unit,dest,target){
 const points=[unit.from];
 if(unit.source?.type==='belt'){const c=centre(unit.source),[dx,dy]=DIRECTIONS[unit.dir],x=unit.from.x-c.x,y=unit.from.y-c.y;if(x*dx+y*dy<0||Math.abs(x*dy-y*dx)>1e-9)points.push(c);}
 if(!dest||dest.type!=='belt')return[...points,target];
 const[dx,dy]=DIRECTIONS[unit.dir];
 const c=centre(dest),x=target.x-c.x,y=target.y-c.y;points.push({x:c.x-dx*.5,y:c.y-dy*.5});
 if(x*dx+y*dy>0||Math.abs(x*dy-y*dx)>1e-9)points.push(c);
 return[...points,target];
}
function shiftWithinBelt(from,target,b){const c=centre(b),a={x:from.x-c.x,y:from.y-c.y},z={x:target.x-c.x,y:target.y-c.y};return Math.abs(a.x*z.y-a.y*z.x)>1e-9?[from,c,target]:[from,target];}

function beltGeometry(state){
 const belts=state.buildings.filter(b=>b.type==='belt'),map=new Map(belts.map(b=>[b.x+','+b.y,b])),next=new Map(),ends=new Map(),inputs=new Map();
 for(const b of belts){const[dx,dy]=DIRECTIONS[b.dir];next.set(b.id,map.get((b.x+dx)+','+(b.y+dy)));inputs.set(b.id,beltInputs(state,b).find(d=>d!==b.dir)??(b.dir+2)%4);}
 // Each belt has one output. Cache the terminal belt for the entire upstream
 // line; merged branches share that terminal, while closed loops have no front.
 for(const start of belts){if(ends.has(start.id))continue;const trail=[],seen=new Set();let b=start,end=null;
  while(b&&!ends.has(b.id)&&!seen.has(b.id)){trail.push(b);seen.add(b.id);b=next.get(b.id);}
  if(!b)end=trail.at(-1).id;else if(ends.has(b.id))end=ends.get(b.id);
  for(const n of trail)ends.set(n.id,end);
 }
 return{ends,inputs};
}

// Presentation only: one visible token per real item. A step returns its state;
// only successful transfers from that step can become cross-cell animations.
export class SimulationView {
 constructor(stepSeconds=1){this.stepSeconds=stepSeconds;this.reset();}
 reset(){this.time=0;this.accumulator=0;this.clear();}
 clear(){this.transfers=[];this.queues=new Map();this.paths=[];this.state=null;this.layout=null;this.geometryLayout=null;this.phase=1;}
 geometry(state){if(this.geometryLayout!==state.buildings){this.belts=beltGeometry(state);this.geometryLayout=state.buildings;}return this.belts;}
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
  const map=new Map(state.buildings.map(b=>[b.id,b])),incoming=new Map(),outgoing=new Map(),before=new Map(),arrivals=new Map(),nextQueues=new Map(),geometry=this.geometry(state);
  const departures=new Map();
  for(const t of transfers){
    const from=itemKey(t.fromId,t.item),to=itemKey(t.toId,t.item);
    outgoing.set(from,(outgoing.get(from)||0)+t.count);
    incoming.set(to,(incoming.get(to)||0)+t.count);
    departures.set(t.fromId,(departures.get(t.fromId)||0)+t.count);
  }
  for(const b of state.buildings){if(b.type!=='belt')continue;
   const needed=new Map(Object.entries(b.inv).map(([item,n])=>[item,n-(incoming.get(itemKey(b.id,item))||0)+(outgoing.get(itemKey(b.id,item))||0)])),order=[];
   // Keep the previous queue order, including mixed cargo, across step boundaries.
   for(const item of this.queues.get(b.id)||[])if(needed.get(item)>0){order.push(item);needed.set(item,needed.get(item)-1);}
   for(const[item,n]of needed)for(let i=0;i<n;i++)order.push(item);
   before.set(b.id,order.map((item,slot)=>({item,slot,from:queuePoint(b,slot,geometry.inputs.get(b.id)),dir:b.dir,source:b,leaving:false})));
  }
  for(const t of transfers){
   const source=map.get(t.fromId),dest=map.get(t.toId);
   for(let i=0;i<t.count;i++){
    const unit=source?.type==='belt'?before.get(source.id).find(u=>u.item===t.item&&!u.leaving):{item:t.item,from:source?queuePoint(source,i):{x:t.fromX+.5,y:t.fromY+.5},dir:source?.dir||0};
    if(!unit)continue;unit.leaving=true;
    if(dest?.type==='belt'){if(!arrivals.has(dest.id))arrivals.set(dest.id,[]);arrivals.get(dest.id).push(unit);}
    else{
      // Continue a pair along the incoming lane, even when the receiver faces
      // another way. The machine hides each unit as it passes the inlet.
      const belt=source?.type==='belt'?source:null;
      const pair=belt&&departures.get(belt.id)===2;
      const target=pair?queuePoint({x:t.toX,y:t.toY,dir:belt.dir},unit.slot):{x:t.toX+.5,y:t.toY+.5};
      this.paths.push({item:unit.item,ownerId:dest?.id??null,store:dest?'inv':'delivery',points:route(unit,dest,target),
        beltCell:belt&&{x:belt.x,y:belt.y},enteringWarehouse:dest?.type==='warehouse'});
    }
   }
  }
  for(const b of state.buildings){if(b.type!=='belt')continue;
   const held=before.get(b.id).filter(u=>!u.leaving),queue=[...held,...(arrivals.get(b.id)||[])];nextQueues.set(b.id,queue.map(u=>u.item));
   queue.forEach((unit,slot)=>{
     const target=queuePoint(b,slot,geometry.inputs.get(b.id)),waiting=slot===0&&held.includes(unit)&&geometry.ends.get(b.id)===b.id;
     const beltCell=waiting||(unit.leaving&&!unit.source)?{x:b.x,y:b.y}:null;
     this.paths.push({item:unit.item,ownerId:b.id,store:'inv',points:unit.leaving?route(unit,b,target):shiftWithinBelt(unit.from,target,b),beltCell,waiting,stop:waiting?{...centre(b),dir:b.dir}:null});
   });
  }
  this.queues=nextQueues;this.state=state;this.layout=state.buildings;
 }
 packets(state,interpolate=true,bounds=null){
  const packets=[];
  if(interpolate&&this.state===state&&this.layout===state.buildings){
   // Before interpolation, reject whole paths beyond the viewport. A move
   // crosses at most one tile, including turns and the delivery station.
   for(const path of this.paths){
    const end=path.points.at(-1);
    if(bounds&&(end.x<bounds.left-1||end.x>bounds.right+1||end.y<bounds.top-1||end.y>bounds.bottom+1))continue;
    packets.push({item:path.item,count:1,ownerId:path.ownerId,store:path.store,...sample(path.points,this.phase),
      beltCell:path.beltCell,enteringWarehouse:path.enteringWarehouse,waiting:path.waiting,stop:path.stop});
   }
   return packets;
  }
  const geometry=this.geometry(state);
  for(const b of state.buildings){if(b.type!=='belt')continue;
   if(bounds&&(b.x+1<bounds.left||b.x>bounds.right||b.y+1<bounds.top||b.y>bounds.bottom))continue;
   const order=this.state===state&&this.layout===state.buildings?this.queues.get(b.id):null;
   const items=order||Object.entries(b.inv).flatMap(([item,n])=>Array.from({length:n},()=>item));
   items.forEach((item,slot)=>{const waiting=slot===0&&b.status==='出口堵塞'&&geometry.ends.get(b.id)===b.id;packets.push({item,count:1,ownerId:b.id,store:'inv',...queuePoint(b,slot,geometry.inputs.get(b.id)),beltCell:waiting?{x:b.x,y:b.y}:null,waiting,stop:waiting?{...centre(b),dir:b.dir}:null});});
  }
  return packets;
 }
}

export function beltInputs(state,b){return DIRECTIONS.flatMap(([dx,dy],dir)=>{const n=at(state,b.x+dx,b.y+dy);return n&&['belt','warehouse','miner','furnace','assembler','lab'].includes(n.type)&&n.dir===(dir+2)%4?[dir]:[];});}
