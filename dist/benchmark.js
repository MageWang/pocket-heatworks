import {BLOCK,LEVELS,resizeBlocks,advanceBlocks,stressInventory,newSample,recordFrame,summarize,WARMUP_MS,SAMPLE_MS} from './stress.js?v=0.12.7';
import {drawMachine,drawCargo} from './art.js?v=0.12.7';
import {beltInputs} from './simulation-view.js?v=0.12.7';

const $=id=>document.getElementById(id),canvas=$('world'),ctx=canvas.getContext('2d');
const fmt=n=>n.toLocaleString('en-US'),TILE=32;
const blockWidth=BLOCK.width*TILE,blockHeight=BLOCK.height*TILE,gap=TILE*.6;
const blocks=[],results=[],camera={x:0,y:0,z:1};
let level=0,columns=1,width,height,dpr,layer,drag=null;
let paused=false,auto=false,last=null,live=newSample(),trial=newSample(),warm=0,redraw=true;
const duration=WARMUP_MS+SAMPLE_MS;

// The layout is identical in every district. Only the static background is
// reused. Goods, transfer paths, inventories and timing are simulated per block.
function background(state){
 const image=document.createElement('canvas');
 image.width=blockWidth;image.height=blockHeight;
 const c=image.getContext('2d');
 c.fillStyle='#203b30';c.fillRect(0,0,image.width,image.height);
 for(const b of state.buildings){
   drawMachine(c,b.type,b.x*TILE,(b.y-BLOCK.top)*TILE,TILE,b.dir,true,0,0,b.type==='belt'?beltInputs(state,b):null);
 }
 return image;
}
function fit(){
 redraw=true;
 const rect=canvas.getBoundingClientRect();
 width=Math.max(1,rect.width);height=Math.max(1,rect.height);
 dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 const area=Math.max(1,height-66),available=Math.max(1,width-16);
 let best=0;
 for(let cols=1;cols<=blocks.length;cols++){
   const rows=Math.ceil(blocks.length/cols);
   const w=cols*(blockWidth+gap)-gap,h=rows*(blockHeight+gap)-gap;
   const scale=Math.min(available/w,area/h);
   if(scale<=best)continue;
   best=scale;columns=cols;
   camera.z=scale;camera.x=(width-w*scale)/2;camera.y=8+(area-h*scale)/2;
 }
}
function zoom(factor){
 redraw=true;
 const z=Math.max(.002,Math.min(3,camera.z*factor)),ratio=z/camera.z;
 camera.x=width/2-(width/2-camera.x)*ratio;
 camera.y=height/2-(height/2-camera.y)*ratio;camera.z=z;
}
function paint(){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#10221d';ctx.fillRect(0,0,width,height);
 ctx.translate(camera.x,camera.y);ctx.scale(camera.z,camera.z);
 for(const [index,block] of blocks.entries()){
   const x=index%columns*(blockWidth+gap),y=Math.floor(index/columns)*(blockHeight+gap);
   if(camera.x+(x+blockWidth)*camera.z<0||camera.x+x*camera.z>width||
      camera.y+(y+blockHeight)*camera.z<0||camera.y+y*camera.z>height)continue;
   ctx.drawImage(layer,x,y);
   ctx.save();ctx.translate(x,y-BLOCK.top*TILE);
   for(const packet of block.view.packets(block.state))drawCargo(ctx,packet,TILE,camera.z);
   ctx.restore();
 }
}
function restartClock(){
 last=null;live=newSample();trial=newSample();warm=0;
 $('progress').value=0;$('phase').textContent='';
 for(const id of ['fps','ups','simulation']){
   $(id).textContent='—';$(id).classList.remove('low');
 }
}
function controls(){
 $('half').disabled=auto||level===0;
 $('double').disabled=auto||level===LEVELS.length-1;
 $('run').textContent=paused?'繼續':'暫停';
 $('run').setAttribute('aria-pressed',String(paused));
 $('auto').textContent=auto?'停止倍增':'自動倍增';
 $('auto').setAttribute('aria-pressed',String(auto));
 for(const id of ['fit','zoom-in','zoom-out','report'])$(id).disabled=auto;
}
function scaleTo(index){
 if(index<0||index>=LEVELS.length)return;
 level=index;drag=null;
 resizeBlocks(blocks,LEVELS[level]);
 layer??=background(blocks[0].state);
 const inventory=blocks.reduce((sum,b)=>sum+stressInventory(b.state),0);
 $('objects').textContent=fmt(LEVELS[level]);
 $('inventory').textContent=blocks.length+' 區 · '+fmt(inventory)+' 件齒輪';
 fit();restartClock();controls();
 $('status').textContent=auto?'暖機中':paused?'已暫停':level===LEVELS.length-1?'已達測試上限':'手動測試 · 可連按 ×2 增加物件';
}
function showMetrics({fps,ups,ms}){
 $('fps').textContent=fps.toFixed(1);$('fps').classList.toggle('low',fps<30);
 $('ups').textContent=ups.toFixed(1);$('ups').classList.toggle('low',ups<9.5);
 $('simulation').textContent=ms.toFixed(2);
}
function report(){
 const best=results.filter(r=>r.passed).at(-1);
 $('summary').textContent=best?'本次通過的最高規模為 '+fmt(best.count)+' 個物件。':
   results.length?'第一級未達效能目標。':'按「自動倍增」比較各級效能。';
 $('history').innerHTML=results.map(r=>`<tr class="${r.passed?'pass':'fail'}"><td>${r.passed?'✓':'×'} ${fmt(r.count)}</td><td>${r.fps.toFixed(1)}</td><td>${r.ups.toFixed(1)}</td><td>${r.ms.toFixed(2)}</td></tr>`).join('');
 $('results').showModal();
}
function stop(message){
 auto=false;paused=true;last=null;drag=null;
 $('status').textContent=message;$('phase').textContent='';controls();
}
function measure(elapsed,steps,cost){
 recordFrame(live,elapsed,steps,cost);
 if(live.elapsed>=1000){showMetrics(summarize(live));live=newSample();}
 if(!auto)return;
 if(warm<WARMUP_MS){
   warm+=elapsed;
   if(warm>=WARMUP_MS)$('status').textContent='量測中 · 第 '+(level+1)+' 級';
 }else recordFrame(trial,elapsed,steps,cost);
 const progress=Math.min(warm,WARMUP_MS)+trial.elapsed;
 $('progress').value=Math.min(progress,duration);
 $('phase').textContent=Math.max(0,Math.ceil((duration-progress)/1000))+' 秒';
 if(trial.elapsed<SAMPLE_MS)return;
 const row={count:LEVELS[level],...summarize(trial)};
 results.push(row);
 if(row.passed&&level+1<LEVELS.length){scaleTo(level+1);return;}
 showMetrics(row);stop(row.passed?'已通過所有級別':'本級未達標，已停止倍增');report();
}
function draw(now){
 if(!document.hidden){
   const elapsed=last===null?0:Math.max(0,now-last);last=now;
   if(!paused&&!$('results').open&&elapsed>0){
     const start=performance.now(),steps=advanceBlocks(blocks,elapsed);
     measure(elapsed,steps,performance.now()-start);
   }
   if(redraw||(!paused&&!$('results').open)){paint();redraw=false;}
 }
 requestAnimationFrame(draw);
}
$('double').onclick=()=>scaleTo(level+1);
$('half').onclick=()=>scaleTo(level-1);
$('run').onclick=()=>{
 paused=!paused;live=newSample();controls();
 $('status').textContent=paused?'已暫停':auto?(warm<WARMUP_MS?'暖機中':'量測中'):'手動測試';
};
$('auto').onclick=()=>{
 if(auto){stop('已停止，保留完成的級別');return;}
 results.length=0;blocks.length=0;auto=true;paused=false;scaleTo(0);
};
$('reset').onclick=()=>{
 auto=false;paused=false;results.length=0;blocks.length=0;scaleTo(0);
 $('status').textContent='自動測試從 500 個開始，每級 6 秒';
};
$('report').onclick=report;
$('close').onclick=()=>$('results').close();
$('results').addEventListener('close',()=>{last=null;});
$('fit').onclick=fit;$('zoom-in').onclick=()=>zoom(1.4);$('zoom-out').onclick=()=>zoom(1/1.4);
canvas.addEventListener('pointerdown',e=>{
 if(auto||drag)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 redraw=true;
 camera.x+=e.clientX-drag.x;camera.y+=e.clientY-drag.y;
 drag.x=e.clientX;drag.y=e.clientY;
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
 canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
}
document.addEventListener('visibilitychange',()=>{last=null;live=newSample();});
$('reset').onclick();
new ResizeObserver(()=>{fit();if(auto)restartClock();}).observe(canvas);
requestAnimationFrame(draw);
