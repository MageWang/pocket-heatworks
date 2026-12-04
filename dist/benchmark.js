import {tick,MAX_SIZE} from './engine.js?v=0.10.0';
import {createStressState,stressInventory} from './stress.js?v=0.10.0';
import {drawMachine,drawCargo} from './art.js?v=0.10.0';
import {SimulationView,beltInputs} from './simulation-view.js?v=0.10.0';
const $=id=>document.getElementById(id),canvas=$('world'),ctx=canvas.getContext('2d'),TILE=48,sprites=new Map(),simulation=new SimulationView(.1);let state=createStressState(),camera={x:0,y:0,z:1},width=800,height=600,dpr=1,drag=null,paused=false,last=performance.now(),frames=0,measuredAt=last,simMs=0,steps=0;
let inputs=new Map(state.buildings.map(b=>[b.id,beltInputs(state,b)]));
function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;}
function fit(){resize();camera.z=Math.min((width-20)/(MAX_SIZE*TILE),(height-20)/(MAX_SIZE*TILE));camera.x=(width-MAX_SIZE*TILE*camera.z)/2;camera.y=(height-MAX_SIZE*TILE*camera.z)/2;}
function sprite(b){const ports=inputs.get(b.id),key=b.type+b.dir+':'+ports.join(',');if(!sprites.has(key)){const c=document.createElement('canvas');c.width=TILE;c.height=TILE;drawMachine(c.getContext('2d'),b.type,0,0,TILE,b.dir,false,0,0,b.type==='belt'?ports:null);sprites.set(key,c);}return sprites.get(key);}
function zoom(f){const z=Math.max(.1,Math.min(2,camera.z*f)),ratio=z/camera.z;camera.x=width/2-(width/2-camera.x)*ratio;camera.y=height/2-(height/2-camera.y)*ratio;camera.z=z;}
$('count').onchange=()=>{state=createStressState(Number($('count').value));inputs=new Map(state.buildings.map(b=>[b.id,beltInputs(state,b)]));simulation.reset();simMs=0;steps=0;};$('fit').onclick=fit;$('zoom-in').onclick=()=>zoom(1.3);$('zoom-out').onclick=()=>zoom(1/1.3);$('run').onclick=()=>{paused=!paused;$('run').textContent=paused?'繼續':'暫停';$('run').setAttribute('aria-pressed',String(paused));};
canvas.addEventListener('pointerdown',e=>{if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;camera.x+=e.clientX-drag.x;camera.y+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;});for(const event of['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
function draw(now){const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;if(!document.hidden){simulation.advance(dt,{running:!paused},transfers=>{const begin=performance.now();tick(state,transfers);simMs+=performance.now()-begin;steps++;return state;});
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#14271f';ctx.fillRect(0,0,width,height);ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.z,camera.z);
 for(const b of state.buildings){const x=b.x*TILE,y=b.y*TILE;if(camera.x+(x+TILE)*camera.z<0||camera.y+(y+TILE)*camera.z<0||camera.x+x*camera.z>width||camera.y+y*camera.z>height)continue;ctx.drawImage(sprite(b),x,y,TILE,TILE);}
 for(const packet of simulation.packets(state)){const x=packet.x*TILE,y=packet.y*TILE;if(camera.x+(x+8)*camera.z<0||camera.y+(y+8)*camera.z<0||camera.x+(x-8)*camera.z>width||camera.y+(y-8)*camera.z>height)continue;drawCargo(ctx,packet,TILE);}
 ctx.restore();frames++;if(now-measuredAt>=1000){$('fps').textContent=`繪圖 FPS：${(frames*1000/(now-measuredAt)).toFixed(1)}`;$('simulation').textContent=`模擬時間：${steps?(simMs/steps).toFixed(2):'0'} ms／步`;$('objects').textContent=`設備與輸送帶：${state.buildings.length} · 模擬 ${state.seconds} 步`;$('inventory').textContent=`場內零件：${stressInventory(state)} 件`;frames=0;measuredAt=now;simMs=0;steps=0;}}
 requestAnimationFrame(draw);
}
new ResizeObserver(fit).observe(canvas);document.addEventListener('visibilitychange',()=>{last=performance.now();frames=0;measuredAt=last;simMs=0;steps=0;});fit();requestAnimationFrame(draw);
