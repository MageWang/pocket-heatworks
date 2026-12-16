import {EQUIPMENT_NAMES} from './catalog.js?v=0.12.7';
export const PATHS={
 search:'m21 21-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
 star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
 core:'M12 2 3 7v10l9 5 9-5V7z M12 7v10 M7.5 9.5l9 5 M7.5 14.5l9-5',
 coin:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M15 8h-4a2.5 2.5 0 0 0 0 5h2a2.5 2.5 0 0 1 0 5H9 M12 6v2 M12 18v1',
 flask:'M9 3h6 M10 3v6L4 19q-.6 2 2 2h12q2.6 0 2-2L14 9V3 M7 15h10 M10 17h.01 M14 18h.01',
 bolt:'m13 2-9 12h7l-1 8 10-12h-7z',
 help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M9 8a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01',
 settings:'m9 3-.5 2.2-2 .9-2-.6L2 10l1.8 1.5v2L2 15l2.5 4.5 2-.6 2 .9L9 22h6l.5-2.2 2-.9 2 .6L22 15l-1.8-1.5v-2L22 10l-2.5-4.5-2 .6-2-.9L15 3z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
 package:'M3 7 12 2l9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 4l9 5v5',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 build:'M14 4a6 6 0 0 0-7 7L2 17l5 5 6-6a6 6 0 0 0 7-7l-4 3-4-4z',
 heat:'M9 3c-4 5 3 6 0 11 M15 3c-4 5 3 6 0 11 M4 17h16 M6 21h12',
 map:'m3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17 M15 5v17',
 cursor:'m5 2 15 11-7 1-3 7z',
 save:'M4 3h13l4 4v14H3V3z M7 3v6h10V3 M7 21v-8h10v8',
 focus:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6 M9 9h6v6H9z',
 undo:'M4 4v7h7 M4 11a8 8 0 1 1 1 8',
 pause:'M8 4v16 M16 4v16',
 play:'m7 4 14 8-14 8z',
 chart:'M3 3v18h18 M7 16l4-5 4 2 6-8',
 spark:'m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
 close:'M5 5l14 14 M19 5 5 19',
 rotate:'M20 8a8 8 0 1 0 0 8 M20 2v6h-6',
 move:'M12 2v20 M2 12h20 M8 6l4-4 4 4 M8 18l4 4 4-4 M6 8l-4 4 4 4 M18 8l4 4-4 4',
 trash:'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
 lock:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
 check:'m4 12 5 5L20 6',
 info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 10v7 M12 6h.01'
 ,connect:'M4 7h5v5H4z M15 12h5v5h-5z M9 9h5v6h1'
};
export const svg=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name]||PATHS.grid}"/></svg>`;
export function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=svg(el.dataset.icon);});}
const rect=(c,x,y,w,h,fill,r=2)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
const line=(c,points,color,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();};
const circle=(c,x,y,r,fill)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();};
function base(c,color='#667461'){rect(c,5,9,38,33,'#0b1715',4);rect(c,4,5,38,33,color,3);rect(c,5,34,36,4,'#354437',1);for(const x of[8,37])for(const y of[9,31])circle(c,x,y,1,'#b4baa0');}
export function drawMachine(c,type,x,y,size,dir=0,active=true,time=0,heat=0,inputs=null){
 c.save();c.translate(x,y);c.scale(size/48,size/48);if(!active)c.globalAlpha=.63;
 if(type==='belt'&&inputs){
  const dirs=[...new Set([dir,...(inputs.length?inputs:[(dir+2)%4])])],vectors=[[1,0],[0,1],[-1,0],[0,-1]];
  c.lineCap='butt';c.lineJoin='round';
  for(const[width,color]of[[34,'#151d17'],[28,'#a29561'],[22,'#363e2b']]){c.beginPath();for(const d of dirs){const[dx,dy]=vectors[d];c.moveTo(24,24);c.lineTo(24+dx*24,24+dy*24);}c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  c.save();c.beginPath();c.rect(13,13,22,22);for(const d of dirs){const[dx,dy]=vectors[d];c.rect(dx<0?0:13,dy<0?0:13,dx?35:22,dy?35:22);}c.clip();
  c.translate(24,24);c.rotate(dir*Math.PI/2);c.translate(-24,-24);
  for(let p=-8;p<58;p+=10){const a=p+(active?(time*12)%10:0);line(c,[[a,16],[a+6,24],[a,32]],'#8b8758',2);}c.restore();
 }else if(type==='belt'){
  c.translate(24,24);c.rotate(dir*Math.PI/2);c.translate(-24,-24);
  rect(c,0,9,48,32,'#151d17',2);rect(c,0,10,48,26,'#66634b',1);rect(c,0,12,48,21,'#363e2b',1);
  for(let p=-8;p<58;p+=10){let a=p+(active?(time*12)%10:0);line(c,[[a,13],[a+6,22],[a,31]],'#8b8758',2);}
  rect(c,0,9,48,3,'#b4a36c',1);rect(c,0,33,48,3,'#8c8357',1);
 }else if(type==='solar'){
  rect(c,7,9,36,32,'#233b3e',2);rect(c,4,5,37,30,'#7c9680',2);rect(c,6,7,33,25,'#284c64',1);
  for(let i=1;i<4;i++)line(c,[[6+i*8,7],[6+i*8,32]],'#6693a0',.8);
  for(let i=1;i<3;i++)line(c,[[6,7+i*8],[39,7+i*8]],'#6693a0',.8);
  line(c,[[8,8],[37,8]],'#adc2bc',1);rect(c,11,35,5,5,'#7d8670',1);rect(c,30,35,5,5,'#7d8670',1);
 }else if(type==='miner'){
  base(c,'#8b9d7d');rect(c,8,13,28,17,'#4e665a',2);rect(c,9,8,11,9,'#b9b597',1);
  circle(c,25,23,10,'#1e3028');circle(c,25,23,7,'#6f8a7d');c.save();c.translate(25,23);c.rotate(active?time*1.5:0);for(let i=0;i<4;i++){c.rotate(Math.PI/2);rect(c,-1,-8,3,8,'#bfc7a5',1);}c.restore();circle(c,25,23,3,'#334f40');rect(c,34,21,10,8,'#758a70',1);
 }else if(type==='furnace'){
  base(c,'#8c8972');rect(c,9,10,26,22,'#3a4032',2);rect(c,13,13,18,15,'#6c412a',2);rect(c,15,16,14,10,active?'#e7a256':'#956448',1);
  if(active){rect(c,17,20,3,5,'#ffd08b',1);rect(c,23,17,4,8,'#f9c26c',1);}
  rect(c,29,2,8,11,'#8b907b',1);rect(c,28,1,10,3,'#b0af94',1);rect(c,7,32,30,3,'#ada183',1);
 }else if(type==='assembler'){
  base(c,'#74968b');rect(c,8,9,28,22,'#2d4e47',2);circle(c,22,21,9,'#9cae92');circle(c,22,21,5,'#314f46');
  c.save();c.translate(22,21);c.rotate(active?time:0);for(let i=0;i<6;i++){c.rotate(Math.PI/3);rect(c,-2,-10,4,5,'#b7c0a2',1);}c.restore();
  rect(c,31,11,4,8,'#bdd9b1',1);rect(c,9,28,9,4,'#8bab98',1);rect(c,33,29,10,6,'#5b8071',1);
 }else if(type==='warehouse'){
  base(c,'#8e9677');rect(c,8,11,28,22,'#696d4d',1);rect(c,10,13,24,18,'#9d9b6d',1);line(c,[[11,14],[33,30]],'#61644a',3);line(c,[[33,14],[11,30]],'#61644a',3);rect(c,11,14,5,5,'#c2b783',1);rect(c,20,3,13,7,'#a8aa83',1);
 }else if(type==='lab'){
  base(c,'#8d9892');rect(c,10,10,24,21,'#34443d',2);rect(c,13,14,18,14,'#74869d',2);rect(c,17,7,9,8,'#aebfb1',1);rect(c,18,12,7,14,active?'#baa5d1':'#837995',1);circle(c,22,21,3,'#d8c5e6');rect(c,30,10,5,6,'#7aac9d',1);rect(c,10,31,25,3,'#b9baa0',1);
 }else if(type==='reactor'){
  base(c,'#a09b77');circle(c,23,21,14,'#444d35');circle(c,23,20,11,'#c39355');circle(c,23,20,8,active?'#eab76b':'#807052');circle(c,23,20,4,active?'#f9d49b':'#a18a62');
  for(let i=0;i<4;i++){c.save();c.translate(23,20);c.rotate(i*Math.PI/2);rect(c,-2,-14,4,6,'#c5b78c',1);c.restore();}
  if(heat>80){c.strokeStyle='#efac6c';c.lineWidth=1.5;c.beginPath();c.arc(23,20,16,0,Math.PI*2*heat/160);c.stroke();}
 }else if(type==='exchanger'){
  base(c,'#6f8c7c');rect(c,9,10,27,22,'#3d6256',2);for(let i=0;i<4;i++)rect(c,12+i*6,12,3,17,'#b1c6a0',1);rect(c,7,14,4,13,'#a2ad88',1);rect(c,35,17,9,8,'#809e7c',1);
 }else if(type==='cooler'){
  base(c,'#769783');c.fillStyle='#afbea4';c.beginPath();c.moveTo(13,33);c.quadraticCurveTo(20,20,13,9);c.lineTo(31,9);c.quadraticCurveTo(25,20,33,33);c.closePath();c.fill();c.beginPath();c.ellipse(22,9,9,4,0,0,Math.PI*2);c.fillStyle='#d1d6ba';c.fill();c.beginPath();c.ellipse(22,9,6,2.5,0,0,Math.PI*2);c.fillStyle='#3b6052';c.fill();
  if(active){for(let i=0;i<3;i++){const v=(time*.5+i*.3)%1;circle(c,19+Math.sin(i+time)*3,5-v*15,2+v*3,`rgba(179,201,179,${.2*(1-v)})`);}}
 }
 if(!['solar','belt','cooler','exchanger'].includes(type)){
  c.save();c.translate(41,39);c.rotate(dir*Math.PI/2);
  circle(c,0,0,6,'#122019');
  line(c,[[-4,0],[3,0]],'#ffe1a6',2.3);
  line(c,[[0,-3.7],[3.6,0],[0,3.7]],'#ffe1a6',2.3);c.restore();
 }
 c.restore();
}
function shape(c,points,color,outline=null){
 c.beginPath();for(const [i,[x,y]] of points.entries())i?c.lineTo(x,y):c.moveTo(x,y);
 c.closePath();c.fillStyle=color;c.fill();
 if(outline){c.strokeStyle=outline;c.lineWidth=2;c.lineJoin='round';c.stroke();}
}
function mineral(c,item){
 if(item==='ore'){
  shape(c,[[3,30],[7,17],[14,16],[21,4],[33,9],[37,19],[44,24],[41,36],[22,43],[9,39]],'#6093bc','#c8efff');
  shape(c,[[7,21],[15,18],[22,6],[24,21],[13,31]],'#bcecff');
  shape(c,[[24,21],[22,6],[32,10],[36,21],[29,27]],'#89c4e7');
  shape(c,[[13,31],[25,21],[42,25],[24,36]],'#ddf6ff');
  shape(c,[[24,36],[42,25],[40,35],[22,42]],'#3c678b');
 }else if(item==='copperOre'){
  for(const [x,y,angle,scale] of [[32,28,.62,.82],[13,28,-.55,.74],[23,22,0,1]]){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
   shape(c,[[-10,13],[-9,-9],[1,-18],[10,-10],[9,10],[-1,19]],'#de632f','#ffbe76');
   shape(c,[[-9,-9],[1,-18],[10,-10],[0,-3]],'#ffe2a4');
   shape(c,[[-9,-9],[0,-3],[-1,19],[-9,12]],'#ff9a51');
   c.restore();
  }
 }else{
  shape(c,[[3,28],[9,15],[19,13],[23,7],[35,10],[45,29],[36,39],[15,41]],'#18172b','#e1d6ff');
  shape(c,[[5,27],[10,16],[20,14],[24,21],[13,25]],'#817aa3');
  shape(c,[[24,21],[34,11],[43,29],[32,33]],'#44405e');
  shape(c,[[14,26],[24,22],[31,33],[20,38]],'#323047');
  line(c,[[23,11],[31,13]],'#b2acd5',3);
 }
}
const ITEM_COLORS={plate:'#a1dbff',part:'#ffe18d',copperPlate:'#ff9864',gear:'#c9dfe9',wire:'#ff9750',circuit:'#94eb9d',motor:'#6de1dc',frame:'#d0cf9c',researchData:'#d3a3ff'};
export function drawItem(c,item,x,y,size){
 c.save();c.translate(x,y);c.scale(size/48,size/48);const color=ITEM_COLORS[item]||'#a8d5be',type=item.startsWith('kit_')?item.slice(4):null;
 if(type&&EQUIPMENT_NAMES[type])drawMachine(c,type,0,0,48,0,true,0);
 else if(['ore','copperOre','coal'].includes(item))mineral(c,item);
 else if(item==='power')shape(c,[[26,3],[7,28],[21,28],[17,45],[41,17],[27,17],[34,3]],'#ffe37c','#ffbd54');
 else if(item==='heat'){
  shape(c,[[23,3],[35,17],[37,11],[43,29],[36,41],[22,45],[10,39],[6,27],[16,13],[16,23]],'#ff8554');
  shape(c,[[23,21],[32,35],[25,43],[17,39]],'#ffe8a6');
 }
 else if(item==='cooling'){
  shape(c,[[24,2],[39,24],[40,34],[33,43],[17,43],[8,34],[9,24]],'#75d8ff');
  line(c,[[15,28],[17,35],[23,37]],'#dffaff',4);
 }
 else if(item==='plate'||item==='copperPlate'){
  shape(c,[[3,24],[26,10],[45,17],[45,28],[21,40],[3,34]],item==='plate'?'#3e6588':'#9a452c','#162928');
  shape(c,[[3,24],[26,10],[45,17],[21,31]],color);
  line(c,[[5,24],[21,30],[43,17]],item==='plate'?'#e0f5ff':'#ffe1b1',2);
 }
 else if(item==='gear'){c.save();c.translate(24,24);for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);rect(c,-4,-21,8,12,color,1);c.restore();}circle(c,0,0,16,color);circle(c,0,0,7,'#293e32');circle(c,0,0,3,'#cdd8c2');c.restore();}
 else if(item==='wire'){rect(c,7,11,34,27,'#614d38',4);for(let i=0;i<6;i++){c.beginPath();c.ellipse(12+i*5,24,5,16,0,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=3;c.stroke();}line(c,[[34,30],[43,39]],color,3);}
 else if(item==='circuit'){rect(c,6,7,36,35,'#3eae65',3);rect(c,16,15,16,17,'#152f2d',1);for(let i=0;i<3;i++){line(c,[[9,14+i*9],[15,14+i*9],[15,19+i*4]],color,2);line(c,[[31,17+i*6],[39,17+i*6]],'#ffeb91',3);}for(const p of[[11,11],[37,37]])circle(c,...p,2,'#d8cea4');}
 else if(item==='motor'){rect(c,7,15,30,22,color,7);rect(c,3,20,6,12,'#6e8c7a',2);rect(c,36,22,9,6,'#c0cbbc',1);for(let i=0;i<3;i++)line(c,[[14+i*6,19],[14+i*6,33]],'#51786d',2);}
 else if(item==='frame'){c.strokeStyle=color;c.lineWidth=6;c.strokeRect(8,9,31,30);line(c,[[10,12],[36,36]],'#91a18b',4);for(const p of[[9,10],[38,38]])circle(c,...p,3,'#d5dbc1');}
 else if(item==='researchData'){rect(c,10,5,29,38,color,2);rect(c,14,10,13,5,'#514d6d',1);line(c,[[16,21],[33,21]],'#746c8b',2);line(c,[[16,27],[33,27]],'#746c8b',2);line(c,[[16,33],[27,33]],'#746c8b',2);}
 else{rect(c,6,8,12,31,color,2);rect(c,16,28,26,12,color,2);circle(c,12,15,3,'#3c5141');circle(c,33,34,3,'#3c5141');}
 c.restore();
}
const itemSprites=new Map();
function itemSprite(item){if(!itemSprites.has(item)){const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;drawItem(canvas.getContext('2d'),item,0,0,96);itemSprites.set(item,canvas);}return itemSprites.get(item);}
export function itemCanvas(item,size=36){const canvas=document.createElement('canvas');canvas.width=size*2;canvas.height=size*2;canvas.setAttribute('aria-hidden','true');canvas.getContext('2d').drawImage(itemSprite(item),0,0,canvas.width,canvas.height);return canvas;}
export function paintItem(c,item,x,y,size){
 if(typeof document==='undefined')drawItem(c,item,x,y,size);
 else c.drawImage(itemSprite(item),x,y,size,size);
}
// Use the same visible portion for painting and picking at a belt entrance or exit.
export function cargoBounds(packet,tile,zoom=1){
 const size=Math.min(tile*.42,Math.max(17,14/zoom));
 const x=packet.x*tile-size/2,y=packet.y*tile-size/2,cell=packet.beltCell;
 if(!cell)return {x,y,size};
 const left=Math.max(x,cell.x*tile),top=Math.max(y,cell.y*tile);
 const right=Math.min(x+size,(cell.x+1)*tile),bottom=Math.min(y+size,(cell.y+1)*tile);
 if(right<=left||bottom<=top)return null;
 return {x,y,size,left,top,right,bottom};
}
export function drawCargo(c,packet,tile,zoom=1){
 const box=cargoBounds(packet,tile,zoom);
 if(!box)return;
 const {x,y,size,left,top,right,bottom}=box;
 if(packet.beltCell){
   c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
 }
 paintItem(c,packet.item,x,y,size);
 if(packet.beltCell)c.restore();
}
export function iconCanvas(type,size=48){const canvas=document.createElement('canvas');canvas.width=size*2;canvas.height=size*2;const c=canvas.getContext('2d');c.scale(2,2);drawMachine(c,type,0,0,size,0,true,0);return canvas;}
