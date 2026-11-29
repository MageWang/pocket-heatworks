import test from 'node:test';
import assert from 'node:assert/strict';
import {dragIntent,movedEnough,moveTarget,navigationSnapshot,samePair,loadInputSettings,saveInputSettings,INPUT_SETTINGS_KEY} from '../dist/gestures.js';
import {freshState,place} from '../dist/engine.js';
import {previewMove} from '../dist/editor.js';

test('default blank-space dragging never pans the camera',()=>assert.equal(dragIntent(),'idle'));
test('an unselected device can be moved directly',()=>assert.equal(dragIntent({buildingId:9,selectedId:3}),'move'));
test('selected devices retain direct movement',()=>assert.equal(dragIntent({buildingId:9,selectedId:9}),'move'));
test('former outlet areas cannot start connections in browse or belt construction',()=>{assert.equal(dragIntent({buildingId:9,port:true}),'move');assert.equal(dragIntent({buildingId:9,tool:'belt',port:true}),'belt');});
test('middle button or Alt drag always pans regardless of tool',()=>{for(const tool of[null,'belt','furnace'])assert.equal(dragIntent({panShortcut:true,tool,port:true,buildingId:9}),'pan');});
test('belt drawing and other construction tools do not accidentally move devices',()=>{assert.equal(dragIntent({tool:'belt',buildingId:9}),'belt');assert.equal(dragIntent({tool:'furnace',buildingId:9}),'idle');});
test('one-handed mode only pans blank areas and always moves devices directly',()=>{assert.equal(dragIntent({oneHandPan:true}),'pan');assert.equal(dragIntent({oneHandPan:true,buildingId:9,selectedId:3}),'move');assert.equal(dragIntent({oneHandPan:true,buildingId:9,selectedId:9}),'move');});
test('explicit connection mode accepts a destination instead of moving or panning',()=>assert.equal(dragIntent({connecting:true,buildingId:9,oneHandPan:true}),'connect'));

test('explicit connection mode handles empty endpoints as well as device bodies',()=>{for(const buildingId of[null,3])assert.equal(dragIntent({connecting:true,buildingId}),'connect');});
test('pan shortcuts and removal retain priority over connection state',()=>{assert.equal(dragIntent({connecting:true,panShortcut:true}),'pan');assert.equal(dragIntent({connecting:true,removing:true}),'remove');});
test('line construction cannot be intercepted by former outlet positions',()=>assert.equal(dragIntent({lineBuild:true,tool:'furnace',port:true,buildingId:3}),'build'));
test('blank space never starts a connection without the explicit mode',()=>assert.equal(dragIntent({port:true}),'idle'));
test('tap jitter is ignored until more than eight screen pixels',()=>{assert.equal(movedEnough({x:0,y:0},{x:4,y:4}),false);assert.equal(movedEnough({x:0,y:0},{x:8,y:0}),false);assert.equal(movedEnough({x:0,y:0},{x:9,y:0}),true);});
test('movement snaps relative to the original cell without jumping when grabbed at an edge',()=>{const tile={x:3,y:4},start={x:47,y:12};assert.deepEqual(moveTarget(tile,start,{x:56,y:12},1,48),tile);assert.deepEqual(moveTarget(tile,start,{x:95,y:60},1,48),{x:4,y:5});});
test('movement displacement is compensated for zoom',()=>assert.deepEqual(moveTarget({x:3,y:4},{x:10,y:10},{x:34,y:10},.5,48),{x:4,y:4}));
test('navigation begins only with a pair and records midpoint and pinch distance',()=>{const p=new Map([[1,{x:10,y:20}]]);assert.equal(navigationSnapshot(p),null);p.set(2,{x:70,y:100});assert.deepEqual(navigationSnapshot(p),{ids:[1,2],distance:100,mid:{x:40,y:60}});});
test('a third finger does not change the pair until an original finger leaves',()=>{const p=new Map([[1,{x:0,y:0}],[2,{x:100,y:0}]]),before=navigationSnapshot(p);p.set(3,{x:50,y:50});assert.ok(samePair(before,navigationSnapshot(p)));p.delete(1);assert.equal(samePair(before,navigationSnapshot(p)),false);});
test('input preference defaults are safe for missing, corrupt or denied storage',()=>{for(const raw of[null,'oops','{"oneHandPan":"true"}'])assert.deepEqual(loadInputSettings({getItem:()=>raw}),{oneHandPan:false});assert.deepEqual(loadInputSettings({getItem(){throw new Error('denied');}}),{oneHandPan:false});});
test('single-handed input preference is stored separately and restores on reload',()=>{const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};assert.equal(saveInputSettings(storage,{oneHandPan:true}),true);assert.equal(loadInputSettings(storage).oneHandPan,true);assert.equal(values.has(INPUT_SETTINGS_KEY),true);assert.equal(saveInputSettings({setItem(){throw new Error('denied');}},{oneHandPan:false}),false);});
test('movement preview never modifies layout, money or inventory',()=>{const s=freshState(),before=structuredClone(s),b=s.buildings.find(b=>b.type==='furnace');assert.equal(previewMove(s,b.id,b.x,b.y).unchanged,true);assert.ok(!previewMove(s,b.id,3,4).error);assert.ok(previewMove(s,b.id,-1,4).error);assert.deepEqual(s,before);});
test('a mineral extractor cannot be dragged away from resource nodes',()=>{const s=freshState(),b=s.buildings.find(b=>b.type==='miner'),before=structuredClone(s);assert.match(previewMove(s,b.id,4,4).error,/礦點/);assert.deepEqual(s,before);});
