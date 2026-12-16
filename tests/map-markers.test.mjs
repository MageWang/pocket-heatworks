import test from 'node:test';
import assert from 'node:assert/strict';
import {product,productName,machineSignal,stockPackets,RESOURCES} from '../dist/map-markers.js';
import {collectFieldItem} from '../dist/crafting.js';
import {makeBuilding,RECIPES,ITEMS,freshState,tick} from '../dist/engine.js';

test('a blocked wire assembler has one collectible badge and no extra outlet token',()=>{
  const s=freshState(),b=makeBuilding('assembler',5,4,1,13);
  Object.assign(b,{recipe:'wire',status:'出口堵塞',inv:{copperPlate:10},out:{wire:10}});
  s.buildings.push(b);
  for(const size of [19.6,24,38.5,56,112]){
    const packets=stockPackets(b,size,true);
    assert.equal(packets.length,1);
    assert.ok(packets[0].badge.width+1<size/2);
    assert.equal(packets[0].count,10);
    assert.equal(packets[0].item,'wire');
  }
  const [badge]=stockPackets(b,38.5,true);
  assert.deepEqual(collectFieldItem(s,badge),{item:'wire',count:10});
  assert.equal(b.inv.copperPlate,10);
  assert.equal(product(b),'wire');
  assert.deepEqual(stockPackets(b,38.5,true),[]);
  assert.ok(collectFieldItem(s,badge).error);
});

test('disabling badges or changing recipe keeps real stock accessible exactly once',()=>{
  const b=makeBuilding('assembler',5,4,1,13);
  b.recipe='wire';b.out={gear:1,wire:2};
  for(const enabled of [true,false]){
    const packets=stockPackets(b,38.5,enabled);
    assert.equal(packets.length,2);
    assert.equal(!!packets.find(p=>p.item==='wire').badge,enabled);
    assert.ok(!packets.find(p=>p.item==='gear').badge);
  }
  b.recipe='frame';
  assert.ok(stockPackets(b,38.5,true).every(p=>!p.badge));
});

test('blocked belts show the queued goods without a round machine status badge',()=>{
  for(const status of ['出口堵塞','運輸中','等待物料']){
    assert.equal(machineSignal({type:'belt',status}),null);
  }
  assert.equal(machineSignal({type:'assembler',status:'出口堵塞'}),'blocked');
});

test('the miner badge follows the deposit even with an empty buffer',()=>{
  const miner=makeBuilding('miner',1,2);
  for(const [x,y,item] of [[1,2,'ore'],[6,5,'copperOre'],[1,6,'coal']]){
    Object.assign(miner,{x,y});
    assert.equal(product(miner),item);
    assert.ok(RESOURCES[item]);
  }
});
test('machine badge follows the selected recipe even if previous goods remain',()=>{
  for(const r of RECIPES){
    const b=makeBuilding(r.machine,3,2);
    b.recipe=r.id;b.out.ore=1;
    assert.equal(product(b),r.output);
    assert.equal(productName(product(b)),ITEMS[r.output].replace(/成品$/,''));
  }
});
test('energy and cooling icons do not invent inventory on logistics devices',()=>{
  for(const [type,item] of Object.entries({solar:'power',reactor:'heat',exchanger:'power',cooler:'cooling',warehouse:null,belt:null})){
    const b=makeBuilding(type,1,2);
    assert.equal(product(b),item);
    assert.equal(!!productName(item),!!item);
  }
});
test('warnings take priority over a partially active machine',()=>{
  const b=makeBuilding('assembler',1,2);b.rate=.5;
  for(const [status,expected] of Object.entries({'運轉中':'running','缺少銅線':'missing','出口堵塞':'blocked','供電不足':'power','缺少電力':'power','安全降載':'thermal','換熱能力不足':'thermal','等待燃料':'missing'})){
    b.status=status;assert.equal(machineSignal(b),expected);
  }
});
test('starting a new factory and restoring power updates map status without changing simulation',()=>{
  const s=freshState(),miner=s.buildings.find(b=>b.type==='miner');
  assert.equal(machineSignal(miner),'power');
  s.buildings.push(makeBuilding('solar',0,0,0,s.nextId++));
  tick(s);
  const before=structuredClone(s);
  assert.equal(machineSignal(miner),'running');
  assert.equal(machineSignal(s.buildings.find(b=>b.type==='assembler')),'missing');
  assert.equal(machineSignal(s.buildings.find(b=>b.type==='belt')),null);
  assert.deepEqual(s,before);
});
