import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,makeBuilding,recoverStrandedOutputs,tick,validateState} from '../dist/engine.js';
import {SimulationView} from '../dist/simulation-view.js';

function fixture(){
  const s=freshState();
  s.buildings=[];
  const add=(type,x,y,dir)=>{
    const b=makeBuilding(type,x,y,dir,s.nextId++);
    s.buildings.push(b);
    return b;
  };
  const producer=add('furnace',6,4,3),turn=add('belt',6,3,2),end=add('belt',5,3,1),dest=add('assembler',5,4,1);
  producer.recipe='copper-plate';producer.out.copperPlate=10;
  turn.inv.copperPlate=2;
  end.inv={copperPlate:1,wire:1};end.status='出口堵塞';
  dest.recipe='wire';dest.inv.copperPlate=10;dest.out.wire=10;
  return {s,add,producer,turn,end,dest};
}

test('a stranded product returns once and the turning feeder refills with plates',()=>{
  const {s,end,dest}=fixture(),before=structuredClone(dest);
  assert.deepEqual(recoverStrandedOutputs(s),{wire:1});
  assert.deepEqual(end.inv,{copperPlate:1});
  assert.deepEqual(dest,before);
  assert.deepEqual(recoverStrandedOutputs(validateState(s)),{});
  assert.equal(s.crafting.inventory.wire,1);
  const view=new SimulationView();
  for(let i=0;i<80;i++){
    view.advance(.1,{},moves=>tick(s,moves));
    assert.ok(view.packets(s).every(p=>p.item==='copperPlate'));
  }
  assert.deepEqual(end.inv,{copperPlate:2});
  assert.equal(dest.out.wire,10);
});

test('uncertain feeds, full bags and intended mixed materials are preserved',()=>{
  for(const setup of [
    ({add})=>add('belt',5,2,1),
    ({producer})=>producer.type='warehouse',
    ({turn})=>turn.inv={wire:1,copperPlate:1},
    ({producer})=>producer.recipe='iron-plate',
    ({dest})=>dest.dir=0,
    ({s})=>s.crafting.inventory.wire=1e9,
    ({end})=>end.inv={wire:2},
    ({dest,end})=>{dest.recipe='circuit';end.inv={wire:1,plate:1};}
  ]){
    const f=fixture();setup(f);
    const before=structuredClone(f.s);
    assert.deepEqual(recoverStrandedOutputs(f.s),{});
    assert.deepEqual(f.s,before);
  }
});
