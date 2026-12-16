import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,makeBuilding,tick} from '../dist/engine.js';
import {SimulationView,beltInputs} from '../dist/simulation-view.js';
import {cargoBounds} from '../dist/art.js';
import {createStressState,stressInventory} from '../dist/stress.js';
const empty=()=>{const s=freshState({scenario:'legacy'});s.buildings=[];return s;};
const add=(s,type,x,y,dir=0)=>{const b=makeBuilding(type,x,y,dir,s.nextId++);s.buildings.push(b);return b;};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('paired cargo stays spaced and disappears one unit at a time at each machine edge',()=>{
 for(const [type,item] of [['furnace','ore'],['assembler','plate'],['lab','part'],['warehouse','gear']]){
  for(const [dir,[dx,dy]] of [[1,0],[0,1],[-1,0],[0,-1]].entries()){
   const s=empty(),belt=add(s,'belt',3,3,dir),machine=add(s,type,3+dx,3+dy,dir);
   belt.inv[item]=2;
   const view=new SimulationView();
   view.advance(1,{},moves=>tick(s,moves));
   for(const [delta,visible] of [[0,2],[.45,1],[.48,0]]){
    view.advance(delta,{},moves=>tick(s,moves));
    const packets=view.packets(s);
    assert.equal(packets.length,2);
    close((packets[0].x-packets[1].x)*dx+(packets[0].y-packets[1].y)*dy,.5);
    assert.ok(packets.every(p=>p.item===item&&p.ownerId===machine.id));
    for(const z of [.35,.7,1,2]){
     const boxes=packets.map(p=>cargoBounds(p,56,z)).filter(Boolean);
     assert.equal(boxes.length,visible);
     assert.ok(boxes.every(b=>b.left>=168&&b.top>=168&&b.right<=224&&b.bottom<=224));
    }
   }
   assert.equal(machine.inv[item],2);
   assert.deepEqual(view.packets(s,false),[]);
  }
 }
});

test('a side feed uses the incoming lane and leaves no icon on the assembler',()=>{
 const s=empty(),belt=add(s,'belt',3,2,1),a=add(s,'assembler',3,3);
 a.recipe='circuit';belt.inv.wire=2;
 const view=new SimulationView();view.advance(1.5,{},moves=>tick(s,moves));
 const packets=view.packets(s);
 assert.equal(a.inv.wire,2);
 assert.ok(packets.every(p=>p.x===3.5&&p.item==='wire'));
 assert.equal(cargoBounds(packets[0],56),null);
 assert.ok(cargoBounds(packets[1],56).bottom<=168);
});

test('machine output emerges at the belt edge without drawing through the machine',()=>{
 const s=empty(),machine=add(s,'furnace',1,3),belt=add(s,'belt',2,3);
 machine.out.plate=2;
 const view=new SimulationView();view.advance(1.05,{},moves=>tick(s,moves));
 const early=view.packets(s).map(p=>cargoBounds(p,56));
 assert.equal(early[1],null);assert.equal(early[0].left,112);
 view.advance(.9,{},moves=>tick(s,moves));
 assert.ok(view.packets(s).every(p=>p.ownerId===belt.id&&cargoBounds(p,56).left>=112));
});

test('pause freezes simulation, animation time and the exact in-flight position, then resumes without jumping',()=>{
 const s=empty(),source=add(s,'belt',0,0);add(s,'belt',1,0);source.inv.ore=1;
 const view=new SimulationView();view.advance(1.4,{},moves=>tick(s,moves));
 const snapshot=structuredClone(s),packets=view.packets(s),time=view.time;
 assert.equal(packets.length,1);close(packets[0].x,1.24);
 for(let i=0;i<100;i++)assert.equal(view.advance(.25,{running:false},()=>assert.fail('paused tick')),0);
 assert.deepEqual(s,snapshot);assert.deepEqual(view.packets(s),packets);assert.equal(view.time,time);
 view.advance(.1,{},moves=>tick(s,moves));close(view.packets(s)[0].x,1.34);assert.equal(s.seconds,1);
});
test('a packet reaches the next cell and continues through a corner without wrapping or duplicating',()=>{
 const s=empty(),source=add(s,'belt',0,0);add(s,'belt',1,0,1);add(s,'belt',1,1);source.inv.gear=2;
 const view=new SimulationView();view.advance(1.999,{},moves=>tick(s,moves));
 const end=view.packets(s);assert.equal(end.length,2);assert.ok(end.every(p=>p.count===1));close(end[0].x,1.5);close(end[0].y,.839);close(end[1].x,1.339);close(end[1].y,.5);
 view.advance(.001,{},moves=>tick(s,moves));let packets=view.packets(s);assert.equal(packets.length,2);close(packets[0].x,1.5);close(packets[0].y,.84);
 view.advance(.5,{},moves=>tick(s,moves));packets=view.packets(s);close(packets[0].x,1.5);close(packets[0].y,1.34);
});
test('blocked and disconnected belts show stationary cargo rather than fake motion',()=>{
 const s=empty(),a=add(s,'belt',0,0),b=add(s,'belt',1,0);a.inv.ore=2;b.inv.ore=2;
 const view=new SimulationView();view.advance(1.1,{},moves=>tick(s,moves));const packets=view.packets(s);
 assert.equal(view.transfers.length,0);view.advance(.8,{},moves=>tick(s,moves));assert.deepEqual(view.packets(s),packets);
});
test('transfer events describe only successful actual moves, including machine input and shipping',()=>{
 const s=empty(),a=add(s,'belt',2,2),f=add(s,'furnace',3,2),b=add(s,'belt',7,2),wrong=add(s,'belt',0,0);a.inv.ore=2;b.inv.part=1;wrong.inv.circuit=1;
 const plain=structuredClone(s),moves=[];tick(s,moves);tick(plain);assert.deepEqual(s,plain);
 assert.deepEqual(moves.map(t=>[t.fromId,t.toId,t.item,t.count]),[[b.id,null,'part',1],[a.id,f.id,'ore',2]]);
 assert.equal(JSON.stringify(s).includes('fromId'),false);
});
test('animation speed and benchmark frequency follow the same fixed simulation steps',()=>{
 const normal=new SimulationView(),fast=new SimulationView(),benchmark=new SimulationView(.1);let n=0,f=0,b=0;
 normal.advance(.5,{},()=>n++);fast.advance(.5,{speed:3},()=>f++);benchmark.advance(.25,{},()=>b++);
 assert.deepEqual([n,f,b],[0,1,2]);close(normal.time,.5);close(fast.time,1.5);close(benchmark.phase,.5);
});
test('reduced motion and resetting after edits show current inventory without stale transfers',()=>{
 const s=empty(),a=add(s,'belt',0,0),b=add(s,'belt',1,0);a.inv.wire=1;
 const view=new SimulationView();view.advance(1.2,{},moves=>tick(s,moves));assert.equal(view.packets(s,false)[0].x,1.84);
 b.inv.wire=0;view.clear();assert.deepEqual(view.packets(s),[]);const time=view.time;view.advance(.1,{},moves=>tick(s,moves));assert.ok(view.time>time);
 view.reset();assert.equal(view.time,0);assert.equal(view.accumulator,0);assert.deepEqual(view.transfers,[]);
});
test('belt geometry joins real incoming directions through turns and branches',()=>{
 const s=empty(),turn=add(s,'belt',1,1,1);add(s,'belt',0,1);add(s,'warehouse',1,0,1);add(s,'belt',2,1,0);
 assert.deepEqual(beltInputs(s,turn),[2,3]);
});

test('a full assembler or lab leaves cargo queued at the outlet in all four directions',()=>{
 for(const type of['assembler','lab'])for(let dir=0;dir<4;dir++){
  const s=empty(),belt=add(s,'belt',3,3,dir),[dx,dy]=[[1,0],[0,1],[-1,0],[0,-1]][dir],machine=add(s,type,3+dx,3+dy,dir),item=type==='lab'?'part':'plate';belt.inv[item]=2;machine.inv[item]=10;
  const view=new SimulationView();view.advance(1.3,{},moves=>tick(s,moves));const packets=view.packets(s);
  assert.equal(packets.length,2);assert.ok(packets.every(p=>p.count===1));
  close(packets[0].x,3.5+dx*.34);close(packets[0].y,3.5+dy*.34);
  close(packets[1].x,3.5-dx*.16);close(packets[1].y,3.5-dy*.16);
  assert.equal(packets[0].waiting,true);assert.equal(packets[0].stop.dir,dir);assert.equal(packets[1].waiting,false);
  const frozen=structuredClone(packets);view.advance(.4,{},moves=>tick(s,moves));assert.deepEqual(view.packets(s),frozen);
 }
});
test('when a lab takes one item the remaining rear item moves forward and waits at the inlet',()=>{
 const s=empty();add(s,'solar',0,0);const belt=add(s,'belt',2,3),lab=add(s,'lab',3,3);belt.inv.part=2;lab.inv.part=10;lab.progress=3000;
 const view=new SimulationView();view.advance(1.5,{},moves=>tick(s,moves));const packets=view.packets(s),waiting=packets.find(p=>p.waiting),moving=packets.find(p=>!p.waiting);
 assert.equal(belt.inv.part,1);assert.equal(lab.inv.part,10);assert.equal(lab.out.researchData,1);assert.equal(packets.length,2);
 close(waiting.x,2.59);close(moving.x,3.17);assert.ok(moving.x>waiting.x);
 view.advance(.499,{},moves=>tick(s,moves));close(view.packets(s).find(p=>p.waiting).x,2.8395);
 view.advance(.001,{},moves=>tick(s,moves));assert.equal(view.packets(s).length,1);close(view.packets(s)[0].x,2.84);assert.equal(view.packets(s)[0].waiting,true);
});
test('moving and queued tokens preserve real counts throughout a mixed-material belt chain',()=>{
 const s=empty(),a=add(s,'belt',0,0);add(s,'belt',1,0);add(s,'belt',2,0,1);add(s,'belt',2,1);a.inv.ore=1;a.inv.wire=1;
 const view=new SimulationView();for(let i=0;i<160;i++){view.advance(.05,{},moves=>tick(s,moves));const packets=view.packets(s);assert.equal(packets.length,2);assert.equal(packets.filter(p=>p.item==='ore').length,1);assert.equal(packets.filter(p=>p.item==='wire').length,1);assert.equal(s.buildings.reduce((n,b)=>n+(b.inv.ore||0)+(b.inv.wire||0),0),2);}
 const packets=view.packets(s);assert.ok(packets.every(p=>p.x>2&&p.x<3),'both items wait within the final belt');
});

test('a full stalled multi-cell line has uniform item spacing and one leading stop in every direction',()=>{
 for(let dir=0;dir<4;dir++){
  const s=empty(),[dx,dy]=[[1,0],[0,1],[-1,0],[0,-1]][dir];let root;
  for(let i=0;i<3;i++){root=add(s,'belt',3+dx*i,3+dy*i,dir);root.inv.part=2;}
  add(s,'lab',root.x+dx,root.y+dy,dir).inv.part=10;
  const view=new SimulationView();view.advance(1.4,{},moves=>tick(s,moves));const packets=view.packets(s),positions=packets.map(p=>p.x*dx+p.y*dy).sort((a,b)=>a-b);
  assert.equal(packets.length,6);for(let i=1;i<positions.length;i++)close(positions[i]-positions[i-1],.5);
  const stops=packets.filter(p=>p.stop);assert.equal(stops.length,1);close(stops[0].stop.x,root.x+.5);close(stops[0].stop.y,root.y+.5);
  const frozen=structuredClone(packets);view.advance(.5,{},moves=>tick(s,moves));assert.deepEqual(view.packets(s),frozen);
  assert.equal(view.packets(s,false).filter(p=>p.stop).length,1,'reduced motion also marks only the front');
 }
});
test('a stalled queue keeps equal path spacing around a corner instead of repeating tile pairs',()=>{
 const s=empty(),a=add(s,'belt',0,1),b=add(s,'belt',1,1,1),c=add(s,'belt',1,2,1);for(const belt of[a,b,c])belt.inv.part=2;add(s,'lab',1,3,1).inv.part=10;
 const view=new SimulationView();view.advance(1.5,{},moves=>tick(s,moves));const packets=view.packets(s),distances=packets.map(p=>{
  if(Math.abs(p.x-1.5)<1e-9&&p.y>=1.5)return 2.84-p.y;
  close(p.y,1.5);assert.ok(p.x<=1.5);return 1.34+1.5-p.x;
 }).sort((a,b)=>a-b);
 assert.equal(packets.length,6);for(let i=0;i<distances.length;i++)close(distances[i],i*.5);assert.equal(packets.filter(p=>p.stop).length,1);
});
test('both merge branches point to the actual final blockage rather than separate tile stops',()=>{
 const s=empty();for(const[x,y,dir]of[[0,1,0],[1,0,1],[1,1,0],[2,1,0]])add(s,'belt',x,y,dir).inv.part=2;add(s,'lab',3,1).inv.part=10;
 const view=new SimulationView();view.advance(1.2,{},moves=>tick(s,moves));const packets=view.packets(s),stops=packets.filter(p=>p.stop);assert.equal(packets.length,8);assert.equal(stops.length,1);close(stops[0].x,2.84);close(stops[0].y,1.5);
});
test('a fully stalled closed loop has no invented leading blockage',()=>{
 const s=empty();for(const[x,y,dir]of[[0,0,0],[1,0,1],[1,1,2],[0,1,3]])add(s,'belt',x,y,dir).inv.gear=2;
 const view=new SimulationView();view.advance(1.2,{},moves=>tick(s,moves));const packets=view.packets(s);assert.equal(packets.length,8);assert.equal(packets.filter(p=>p.stop).length,0);view.advance(.5,{},moves=>tick(s,moves));assert.deepEqual(view.packets(s),packets);
});
test('releasing one item advances the complete queue uniformly without jumps at tile boundaries',()=>{
 const s=empty();add(s,'solar',0,0);for(let x=0;x<3;x++)add(s,'belt',x,3).inv.part=2;const lab=add(s,'lab',3,3);lab.inv.part=10;lab.progress=3000;
 const view=new SimulationView();view.advance(1.5,{},moves=>tick(s,moves));const positions=view.packets(s).map(p=>p.x).sort((a,b)=>a-b);assert.equal(positions.length,6);
 for(let i=1;i<5;i++)close(positions[i]-positions[i-1],.5);
 close(positions[0],.59);close(positions[4],2.59);close(positions[5],3.17);assert.equal(view.packets(s).filter(p=>p.stop).length,1);
 view.advance(.499,{},moves=>tick(s,moves));const near=view.packets(s).filter(p=>p.x<3).map(p=>p.x).sort((a,b)=>a-b);view.advance(.001,{},moves=>tick(s,moves));const next=view.packets(s).map(p=>p.x).sort((a,b)=>a-b);assert.equal(next.length,5);for(let i=0;i<next.length;i++)assert.ok(Math.abs(near[i]-next[i])<.001);
});

test('a moving pair stays half a tile apart along successive turns without reversing',()=>{
 const s=empty(),source=add(s,'belt',0,1);add(s,'belt',1,1,1);add(s,'belt',1,2,1);add(s,'belt',1,3);source.inv.gear=2;
 const view=new SimulationView();let previous=[0,0];
 for(let i=0;i<100;i++){
  view.advance(.05,{},moves=>tick(s,moves));const packets=view.packets(s);assert.equal(packets.length,2);
  const positions=packets.map(p=>{
   if(Math.abs(p.y-1.5)<1e-9&&p.x<=1.5)return p.x;
   if(Math.abs(p.x-1.5)<1e-9&&p.y>=1.5&&p.y<=3.5)return p.y;
   close(p.y,3.5);assert.ok(p.x>=1.5);return p.x+2;
  }).sort((a,b)=>a-b);
  close(positions[1]-positions[0],.5);assert.ok(positions.every((p,index)=>p>=previous[index]-1e-9));previous=positions;
 }
});

for(const count of[500,1000])test(`${count} object animation preserves every moving and buffered item`,()=>{
 const s=createStressState(count),initial=stressInventory(s),view=new SimulationView(.1),warehouses=new Set(s.buildings.filter(b=>b.type==='warehouse').map(b=>b.id));
 for(let i=0;i<40;i++){
  view.advance(.025,{},moves=>tick(s,moves));
  const hidden=s.buildings.filter(b=>warehouses.has(b.id)).reduce((n,b)=>n+(b.inv.gear||0),0)-view.transfers.filter(t=>warehouses.has(t.toId)).reduce((n,t)=>n+t.count,0),packets=view.packets(s);
  assert.equal(packets.length+hidden,initial);assert.equal(stressInventory(s),initial);
  assert.ok(packets.every(p=>p.count===1&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=32&&p.y>=0&&p.y<=32));
 }
});
