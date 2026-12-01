import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,makeBuilding,tick} from '../dist/engine.js';
import {SimulationView,beltInputs} from '../dist/simulation-view.js';
const empty=()=>{const s=freshState({scenario:'legacy'});s.buildings=[];return s;};
const add=(s,type,x,y,dir=0)=>{const b=makeBuilding(type,x,y,dir,s.nextId++);s.buildings.push(b);return b;};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('pause freezes simulation, animation time and the exact in-flight position, then resumes without jumping',()=>{
 const s=empty(),source=add(s,'belt',0,0);add(s,'belt',1,0);source.inv.ore=1;
 const view=new SimulationView();view.advance(1.4,{},moves=>tick(s,moves));
 const snapshot=structuredClone(s),packets=view.packets(s),time=view.time;
 assert.equal(packets.length,1);close(packets[0].x,.9);
 for(let i=0;i<100;i++)assert.equal(view.advance(.25,{running:false},()=>assert.fail('paused tick')),0);
 assert.deepEqual(s,snapshot);assert.deepEqual(view.packets(s),packets);assert.equal(view.time,time);
 view.advance(.1,{},moves=>tick(s,moves));close(view.packets(s)[0].x,1);assert.equal(s.seconds,1);
});
test('a packet reaches the next cell and continues through a corner without wrapping or duplicating',()=>{
 const s=empty(),source=add(s,'belt',0,0);add(s,'belt',1,0,1);add(s,'belt',1,1);source.inv.gear=2;
 const view=new SimulationView();view.advance(1.999,{},moves=>tick(s,moves));
 const end=view.packets(s);assert.equal(end.length,1);assert.equal(end[0].count,2);close(end[0].x,1.499);
 view.advance(.001,{},moves=>tick(s,moves));let packets=view.packets(s);assert.equal(packets.length,1);close(packets[0].x,1.5);close(packets[0].y,.5);
 view.advance(.5,{},moves=>tick(s,moves));packets=view.packets(s);close(packets[0].x,1.5);close(packets[0].y,1);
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
 const view=new SimulationView();view.advance(1.2,{},moves=>tick(s,moves));assert.equal(view.packets(s,false)[0].x,1.5);
 b.inv.wire=0;view.clear();assert.deepEqual(view.packets(s),[]);const time=view.time;view.advance(.1,{},moves=>tick(s,moves));assert.ok(view.time>time);
 view.reset();assert.equal(view.time,0);assert.equal(view.accumulator,0);assert.deepEqual(view.transfers,[]);
});
test('belt geometry joins real incoming directions through turns and branches',()=>{
 const s=empty(),turn=add(s,'belt',1,1,1);add(s,'belt',0,1);add(s,'warehouse',1,0,1);add(s,'belt',2,1,0);
 assert.deepEqual(beltInputs(s,turn),[2,3]);
});
