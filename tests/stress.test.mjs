import test from 'node:test';
import assert from 'node:assert/strict';
import {tick,validateState} from '../dist/engine.js';
import {createStressState,stressInventory} from '../dist/stress.js';
for(const count of[500,1000])test(`${count} object stress scene is valid and conserves moving materials`,()=>{const s=createStressState(count),before=stressInventory(s),layout=s.buildings.map(b=>b.id+':'+b.x+':'+b.y),positions=s.buildings.map(b=>b.inv.gear||0),start=performance.now();for(let i=0;i<100;i++)tick(s);assert.equal(s.buildings.length,count);assert.equal(stressInventory(s),before);assert.deepEqual(s.buildings.map(b=>b.id+':'+b.x+':'+b.y),layout);assert.notDeepEqual(s.buildings.map(b=>b.inv.gear||0),positions);validateState(s);console.log(JSON.stringify({objects:count,msPerSimulationStep:Math.round((performance.now()-start)/100*100)/100,environment:'Node; not browser FPS'}));});
