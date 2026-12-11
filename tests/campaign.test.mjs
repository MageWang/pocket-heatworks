import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,place,at,unlock,tick,orderProgress,claimOrder,validateState,recordTutorialAction} from '../dist/engine.js';
import {placeDevice,removeDevice,moveDevice,rotateDevice,connectDevices,planConnection} from '../dist/editor.js';
import {collectDelivery,craftCombined,collectMachine,supplyMachine,setMachineRecipe} from '../dist/crafting.js';
import {startTrial,gridLoad} from '../dist/campaign.js';

function ok(result){assert.ok(!result.error,result.error);return result;}
test('a fresh factory can commission the port with actual kits, cargo and a saved mid-trial restart',t=>{
 let s=freshState();
 const build=(type,x,y,dir=0)=>ok(place(s,type,x,y,dir)).building.id;
 const rotate=(x,y)=>ok(rotateDevice(s,at(s,x,y).id));
 const craft=(id,n=1)=>ok(craftCombined(s,id,n));
 const configure=(id,recipe)=>ok(setMachineRecipe(s,id,recipe));
 const finish=(operate=()=>{})=>{
   let seconds=0;
   while(!orderProgress(s).done&&seconds++<360){operate();tick(s);}
   assert.ok(orderProgress(s).done,JSON.stringify({order:s.order,counts:s.campaign.counts}));
   ok(claimOrder(s));validateState(s);
 };
 const repair=(key,result,details={})=>{ok(result);recordTutorialAction(s,key,{entry:result.entry,...details});};
 repair('build',placeDevice(s,'solar',0,0));
 repair('remove',removeDevice(s,s.tutorial.blockerId));
 repair('move',moveDevice(s,at(s,3,3).id,3,2));
 repair('rotate',rotate(4,2));
 const sourceId=at(s,5,2).id;
 repair('connect',connectDevices(s,sourceId,{x:8,y:2}),{sourceId});
 finish();craft('kit-miner');finish();
 build('miner',6,5,2);
 const smelter=build('furnace',5,5,2);
 configure(smelter,'copper-plate');
 finish(()=>collectMachine(s,smelter));
 const coil=build('assembler',4,5,2);configure(coil,'wire');
 build('warehouse',3,5,2);build('solar',1,0);finish();
 const circuit=build('assembler',2,5,2);configure(circuit,'circuit');
 build('warehouse',1,5,3);finish(()=>supplyMachine(s,circuit));
 rotate(7,2);const lab=build('lab',7,3,1);build('belt',7,4,1);
 craft('kit-warehouse');build('warehouse',7,5,0);
 finish();ok(unlock(s,'thermal'));
 build('miner',1,6,0);build('reactor',2,6);
 build('exchanger',2,7);build('cooler',3,7);finish();
 build('exchanger',3,6);finish();
 // Redirect starter iron plates into the original assembler with its new gear recipe.
 configure(sourceId,'gear');rotate(7,2);rotate(7,2);rotate(7,2);
 const motors=build('assembler',0,3,0);configure(motors,'motor');
 finish(()=>{
   collectMachine(s,sourceId);collectMachine(s,motors);
   collectMachine(s,at(s,3,5).id);
   supplyMachine(s,motors);
 });
 configure(sourceId,'industrial-part');ok(collectMachine(s,sourceId,true));
 for(const [x,y] of [[2,0],[3,0]])build('solar',x,y);
 // Run once with the laboratory disconnected. The failed window states the missing output.
 collectMachine(s,lab,true);
 assert.equal(startTrial(s),true);
 while(s.campaign.running)tick(s);
 assert.match(s.campaign.feedback,/研究資料/);
 collectDelivery(s);supplyMachine(s,lab);
 assert.equal(startTrial(s),true);
 for(let t=0;t<60;t++){
   if(t===23)s=validateState(JSON.parse(JSON.stringify(s)));
   if(t%5===0){collectDelivery(s);supplyMachine(s,lab);}
   assert.equal(gridLoad(s),8*(1+Math.floor(t/20)));
   tick(s);
 }
 assert.equal(orderProgress(s).done,true);ok(claimOrder(s));assert.equal(s.order,10);
 validateState(s);
 t.diagnostic('Scripted route: '+s.seconds+' simulated seconds, excluding player decisions and construction time.');
});
test('legacy factories keep their orders and malformed port windows are rejected',()=>{
 const s=freshState();delete s.campaign;s.order=3;s.stats.shipped=30;
 assert.equal(orderProgress(validateState(s)).done,true);
 const bad=freshState();bad.campaign.running=true;assert.throws(()=>validateState(bad),/工程進度/);
});

test('the wire side port is routable and two active feeders can supply a circuit together',()=>{
 const s=freshState();s.buildings=[];
 Object.assign(s.crafting.inventory,{kit_assembler:2,kit_furnace:1,kit_solar:1});
 const bench=ok(place(s,'assembler',3,4,0)).building;
 const wire=ok(place(s,'assembler',3,3,1)).building;
 const iron=ok(place(s,'furnace',2,4,0)).building;
 ok(place(s,'solar',0,0));ok(setMachineRecipe(s,bench.id,'circuit'));ok(setMachineRecipe(s,wire.id,'wire'));
 assert.equal(ok(planConnection(s,wire.id,bench)).count,0);
 wire.out.wire=10;
 for(let i=0;i<6;i++)tick(s);
 assert.equal(bench.inv.wire,9,'reserve the final slot for iron');
 iron.out.plate=2;tick(s);assert.equal(bench.inv.plate,1);
 tick(s);tick(s);assert.equal(bench.out.circuit,1);
 wire.out.wire=3;iron.out.plate=2;const transfers=[];tick(s,transfers);
 assert.ok(transfers.some(t=>t.toId===bench.id));
});
