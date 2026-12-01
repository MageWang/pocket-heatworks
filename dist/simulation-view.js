import {at,DIRECTIONS} from './engine.js?v=0.9.1';

// Presentation only: transfers are emitted by a real tick, never predicted or saved.
export class SimulationView {
 constructor(stepSeconds=1){this.stepSeconds=stepSeconds;this.reset();}
 reset(){this.time=0;this.accumulator=0;this.clear();}
 clear(){this.transfers=[];this.incoming=new Map();this.phase=1;}
 advance(seconds,{running=true,speed=1}={},step){
  if(!running)return 0;
  const delta=Math.max(0,seconds)*speed/this.stepSeconds;
  this.time+=delta;this.accumulator+=delta;let count=0;
  while(this.accumulator>=1){
   const transfers=[];step(transfers);this.transfers=transfers;this.incoming=new Map();
   for(const t of transfers){if(t.toId===null)continue;const key=t.toId+':'+t.item;this.incoming.set(key,(this.incoming.get(key)||0)+t.count);}
   this.accumulator-=1;this.phase=0;count++;
  }
  if(this.phase<1)this.phase=this.accumulator;
  return count;
 }
 packets(state,interpolate=true){
  const packets=[];
  for(const b of state.buildings){if(b.type!=='belt')continue;
   for(const[item,n]of Object.entries(b.inv)){const count=n-(interpolate?(this.incoming.get(b.id+':'+item)||0):0);if(count>0)packets.push({item,count,x:b.x+.5,y:b.y+.5});}
  }
  if(interpolate)for(const t of this.transfers){const p=this.phase;packets.push({item:t.item,count:t.count,x:t.fromX+.5+(t.toX-t.fromX)*p,y:t.fromY+.5+(t.toY-t.fromY)*p});}
  return packets;
 }
}

export function beltInputs(state,b){return DIRECTIONS.flatMap(([dx,dy],dir)=>{const n=at(state,b.x+dx,b.y+dy);return n&&['belt','warehouse','miner','furnace','assembler'].includes(n.type)&&n.dir===(dir+2)%4?[dir]:[];});}
