import {blockCount,createDriver,GEARS,PHASES,motionTable,renderBatch} from './benchmark-runtime.js?v=0.12.8';
import {BLOCK,LEVELS,createBlock,STEP_MS,newSample,recordFrame,summarize,WARMUP_MS,SAMPLE_MS} from './stress.js?v=0.12.8';
import {drawMachine,drawCargo} from './art.js?v=0.12.8';
import {beltInputs} from './simulation-view.js?v=0.12.8';

const $=id=>document.getElementById(id),canvas=$('world'),ctx=canvas.getContext('2d');
const fmt=n=>n.toLocaleString('en-US'),TILE=32;
const blockWidth=BLOCK.width*TILE,blockHeight=BLOCK.height*TILE,gap=TILE*.6;
const results=[],camera={x:0,y:0,z:1};
let level=0,columns=1,width,height,dpr,drag=null;
let paused=false,auto=false,last=null,live=newSample(),trial=newSample(),warm=0,redraw=true;
let adaptive=true,cursor=0,costPerBlock=.3,paintMs=0,updated=0,visibleCount=0;
let worker=null,local=null,epoch=0,ids=null,received=0,pendingSteps=0,pendingCost=0;
let phase=PHASES,ready=false,paintFrames=0,paintTotal=0;
const duration=WARMUP_MS+SAMPLE_MS;
const count=()=>blockCount(LEVELS[level]);
const frames=motionTable(),layer=background(createBlock(0).state);

function receive(data){
 if(data.epoch!==epoch)return;
 ids=data.ids;received=data.step?performance.now():-Infinity;
 if(!data.step){
   phase=PHASES;ready=true;redraw=true;last=null;
 }else{
   phase=0;pendingSteps++;pendingCost+=data.cost;
 }
}
function sync(configure=false){
 const playing=!paused&&!document.hidden&&!$('results').open;
 const message={epoch:++epoch,playing,count:configure||!ready?LEVELS[level]:0};
 if(worker)worker.postMessage(message);
 else local(message);
}
function fallback(){
 worker?.terminate();worker=null;
 local=createDriver(receive);
 ready=false;restartClock();sync(true);
}
function startDriver(){
 if(typeof Worker==='undefined'){local=createDriver(receive);return;}
 try{
   worker=new Worker('./benchmark-worker.js?v=0.12.8',{type:'module'});
   worker.onmessage=e=>receive(e.data);
   worker.onerror=e=>{e.preventDefault();fallback();};
 }catch{local=createDriver(receive);}
}

// All districts share the layout and motion table. Each district has its
// own state, so only snapshots determine which cells have cargo.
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
 for(let cols=1;cols<=count();cols++){
   const rows=Math.ceil(count()/cols);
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
 if(!ready||!ids)return;
 const start=performance.now(),visible=[];
 ctx.setTransform(dpr,0,0,dpr,0,0);
 if(redraw){ctx.fillStyle='#10221d';ctx.fillRect(0,0,width,height);}
 ctx.translate(camera.x,camera.y);ctx.scale(camera.z,camera.z);
 for(let i=0;i<count();i++){
   const x=i%columns*(blockWidth+gap),y=Math.floor(i/columns)*(blockHeight+gap);
   if(camera.x+(x+blockWidth)*camera.z<0||camera.x+x*camera.z>width||
      camera.y+(y+blockHeight)*camera.z<0||camera.y+y*camera.z>height)continue;
   visible.push(i);
 }
 // Retain untouched pixels on the canvas. Under load, aim to spend at most
 // 7 ms on updates and visit districts fairly even on very slow devices.
 const limit=adaptive&&!redraw?Math.max(1,Math.min(Math.floor(7/costPerBlock),Math.max(8,Math.ceil(visible.length/5)))):visible.length;
 const batch=renderBatch(visible,cursor,limit);
 cursor=batch.next;updated=batch.indices.length;visibleCount=visible.length;
 const positions=frames[phase];
 for(const index of batch.indices){
   const x=index%columns*(blockWidth+gap),y=Math.floor(index/columns)*(blockHeight+gap);
   ctx.fillStyle='#10221d';ctx.fillRect(x-2,y-2,blockWidth+4,blockHeight+4);
   ctx.drawImage(layer,x,y);
   ctx.save();ctx.translate(x,y-BLOCK.top*TILE);
   for(let j=index*GEARS;j<(index+1)*GEARS;j++){
     drawCargo(ctx,positions[ids[j]],TILE,camera.z);
   }
   ctx.restore();
 }
 const cost=performance.now()-start;
 if(updated)costPerBlock=.85*costPerBlock+.15*cost/updated;
 paintMs+=cost;paintFrames++;paintTotal+=updated;
 if(redraw)showLoad();
 redraw=false;
}
function showLoad(){
 const ms=paintFrames?paintMs/paintFrames:0;
 const n=redraw?updated:paintFrames?Math.round(paintTotal/paintFrames):updated;
 $('load').textContent=(worker?'背景模擬':'本機計時')+' · 每幀 '+n+' / '+visibleCount+' 區 · 繪圖 '+ms.toFixed(1)+' ms';
 paintFrames=0;paintMs=0;paintTotal=0;
}
function restartClock(){
 cursor=pendingSteps=pendingCost=paintFrames=paintTotal=paintMs=0;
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
 $('mode').textContent=adaptive?'自動分區':'每幀全繪';
 $('mode').setAttribute('aria-pressed',String(adaptive));
 for(const id of ['mode','fit','zoom-in','zoom-out','report'])$(id).disabled=auto;
}
function scaleTo(index){
 if(index<0||index>=LEVELS.length)return;
 level=index;drag=null;
 ready=false;ids=null;
 $('load').textContent='準備測試區…';
 const inventory=count()*GEARS;
 $('objects').textContent=fmt(LEVELS[level]);
 $('inventory').textContent=count()+' 區 · '+fmt(inventory)+' 件齒輪';
 fit();restartClock();controls();sync(true);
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
 $('results').showModal();sync();
}
function stop(message){
 auto=false;paused=true;last=null;drag=null;sync();
 $('status').textContent=message;$('phase').textContent='';controls();
}
function measure(elapsed,steps,cost){
 recordFrame(live,elapsed,steps,cost);
 if(live.elapsed>=1000){showMetrics(summarize(live));showLoad();live=newSample();}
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
 if(!document.hidden&&ready){
   const elapsed=last===null?0:Math.max(0,now-last);last=now;
   const playing=!paused&&!$('results').open;
   if(playing){
     phase=Math.min(PHASES,Math.floor(Math.max(0,now-received)*PHASES/STEP_MS));
     if(elapsed>0){
       const steps=pendingSteps,cost=pendingCost;
       pendingSteps=pendingCost=0;
       measure(elapsed,steps,cost);
     }
   }
   if(redraw||playing)paint();
 }
 requestAnimationFrame(draw);
}
$('mode').onclick=()=>{
 adaptive=!adaptive;redraw=true;cursor=0;live=newSample();controls();
};
$('double').onclick=()=>scaleTo(level+1);
$('half').onclick=()=>scaleTo(level-1);
$('run').onclick=()=>{
 paused=!paused;last=null;pendingSteps=pendingCost=0;live=newSample();controls();sync();
 $('status').textContent=paused?'已暫停':auto?(warm<WARMUP_MS?'暖機中':'量測中'):'手動測試';
};
$('auto').onclick=()=>{
 if(auto){stop('已停止，保留完成的級別');return;}
 results.length=0;auto=true;paused=false;scaleTo(0);
};
$('reset').onclick=()=>{
 auto=false;paused=false;results.length=0;scaleTo(0);
 $('status').textContent='自動測試從 500 個開始，每級 6 秒';
};
$('report').onclick=report;
$('close').onclick=()=>$('results').close();
$('results').addEventListener('close',()=>{last=null;live=newSample();pendingSteps=pendingCost=0;sync();});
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
document.addEventListener('visibilitychange',()=>{last=null;live=newSample();pendingSteps=pendingCost=0;sync();});
startDriver();
$('reset').onclick();
new ResizeObserver(()=>{fit();if(auto)restartClock();}).observe(canvas);
requestAnimationFrame(draw);
