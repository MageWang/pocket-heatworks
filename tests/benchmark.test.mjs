import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,resizeBlocks,advanceBlocks,stressInventory,newSample,recordFrame,summarize} from '../dist/stress.js';

test('every scale doubles the physical logistics workload',()=>{
  assert.deepEqual(LEVELS,[500,1000,2000,4000,8000,16000,32000,64000]);
  const blocks=[];
  for(const count of [500,1000,2000,4000,2000,500]){
    resizeBlocks(blocks,count);
    assert.equal(blocks.reduce((n,b)=>n+b.state.buildings.length,0),count);
    assert.equal(blocks.reduce((n,b)=>n+stressInventory(b.state),0),count*.4);
    assert.equal(new Set(blocks.map(b=>b.state)).size,blocks.length);
    const before=blocks.map(b=>b.state.seconds);
    assert.equal(advanceBlocks(blocks,100),1);
    blocks.forEach(({state,view},i)=>{
      assert.equal(state.seconds,before[i]+1);
      assert.equal(view.transfers.reduce((sum,t)=>sum+t.count,0),200);
      assert.equal(stressInventory(state),200);
    });
  }
  assert.throws(()=>resizeBlocks(blocks,128000),RangeError);
  assert.equal(blocks.length,1);
});

test('adding blocks mid-step keeps all active blocks on the same clock',()=>{
  const blocks=[];
  resizeBlocks(blocks,500);
  assert.equal(advanceBlocks(blocks,60),0);
  resizeBlocks(blocks,1000);
  assert.equal(advanceBlocks(blocks,40),1);
  assert.equal(advanceBlocks(blocks,2000),1);
  assert.deepEqual(blocks.map(b=>b.state.seconds),[2,2]);
});

test('frame rate, simulation throughput and time budget must each pass',()=>{
  function sample(frames,steps,cost){
    const stats=newSample();
    for(let i=0;i<frames;i++)recordFrame(stats,5000/frames,i<steps?1:0,cost);
    return summarize(stats);
  }
  assert.deepEqual(sample(150,50,12),{fps:30,ups:10,ms:12,passed:true});
  assert.equal(sample(149,50,12).passed,false);
  assert.equal(sample(300,45,12).passed,false);
  assert.equal(sample(300,50,100).passed,false);
});
