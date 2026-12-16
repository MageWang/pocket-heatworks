import {machineRecipe,ITEMS,DIRECTIONS} from './engine.js?v=0.12.5';
import {paintItem,itemCanvas} from './art.js?v=0.12.5';

export const RESOURCES={
  ore:['鐵礦','#9bdbff'],copperOre:['銅礦','#ffab6e'],coal:['燃料','#d9c6ff']
};
const utilities={solar:'power',exchanger:'power',reactor:'heat',cooler:'cooling'};
const utilitiesText={power:'電力',heat:'熱能',cooling:'排熱'};
export function product(b){
  return utilities[b.type]||machineRecipe(b)?.output||null;
}
export function productName(item){
  return utilitiesText[item]||ITEMS[item]?.replace(/成品$/,'')||'';
}

// One shape per state, including when the player cannot distinguish the colors.
const signals={
  running:['運轉中','#73f3b5'],
  waiting:['待機','#b9c9ce'],
  missing:['缺料或缺燃料','#ffd18b'],
  power:['缺電或供電不足','#ff9084'],
  blocked:['出口堵塞','#ffa4b2'],
  thermal:['熱能系統異常','#ff9567']
};
export function machineSignal(b){
  if(b.type==='belt')return null;
  if(b.status==='出口堵塞')return 'blocked';
  if(b.status==='缺少電力'||b.status==='供電不足')return 'power';
  if(b.stopped||['安全降載','換熱能力不足','需要相鄰熱源與冷卻塔'].includes(b.status))return 'thermal';
  if(b.status==='等待燃料'||b.status?.startsWith('缺少'))return 'missing';
  if(b.rate>0||['穩定供熱','運轉中','運輸中','穩定發電','熱能發電','排熱運轉'].includes(b.status))return 'running';
  return 'waiting';
}

function signalIcon(c,key,x,y,size){
  c.save();c.translate(x,y);c.scale(size/16,size/16);
  c.fillStyle=signals[key][1];c.strokeStyle='#0c1c1c';c.lineWidth=1.6;
  c.beginPath();c.arc(0,0,7.2,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#102124';
  if(key==='running'){
    c.beginPath();c.moveTo(-2.4,-4);c.lineTo(4,0);c.lineTo(-2.4,4);c.fill();
  }else if(key==='power'){
    c.beginPath();c.moveTo(.2,-5);c.lineTo(-4,1);c.lineTo(-.6,1);c.lineTo(-1.4,5);
    c.lineTo(4,-1);c.lineTo(.7,-1);c.lineTo(2,-5);c.fill();
  }else if(key==='blocked'){
    c.fillRect(-3.7,-3.5,2.7,7);c.fillRect(1,-3.5,2.7,7);
  }else if(key==='missing'){
    c.fillRect(-1.2,-4.4,2.4,5.2);c.fillRect(-1.2,2,2.4,2.3);
  }else if(key==='thermal'){
    c.beginPath();c.moveTo(-4,2);c.lineTo(0,-3);c.lineTo(4,2);c.stroke();
  }else c.fillRect(-3.7,-1.15,7.4,2.3);
  c.restore();
}

export function drawDeposit(c,item,x,y,tile,zoom,showName){
  const [label,color]=RESOURCES[item],size=tile*zoom;
  c.save();c.translate(x+tile/2,y+tile/2);c.scale(1/zoom,1/zoom);
  c.fillStyle=color+'21';c.strokeStyle=color+'a0';c.lineWidth=1.2;
  c.beginPath();c.roundRect(-size/2+2,-size/2+2,size-4,size-4,size*.17);c.fill();c.stroke();
  const caption=showName&&size>=30,diameter=size*(caption?.73:.89);
  paintItem(c,item,-diameter/2,-diameter/2-(caption?size*.14:0),diameter);
  if(caption){
    const font=Math.min(15,Math.max(10,size*.27));
    c.font='bold '+font+'px sans-serif';c.fillStyle=color;
    c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,size*.27,size-6);
  }
  c.restore();
}

function badgeLayout(size){
  const icon=Math.min(27,size*.41);
  const font=Math.min(13,Math.max(8,Math.floor(size*.28)));
  const width=Math.min(size*.47-1,Math.max(icon,font*1.5));
  return {icon,font,width,height:Math.min(size-2,icon+font+1)};
}

// A product badge doubles as the pickup target for finished stock. Keep
// other recipes' leftovers and unmarked machines individually collectible.
export function stockPackets(b,size,markers,arriving){
  const store=b.type==='warehouse'?'inv':'out';
  const entries=Object.entries(b[store]);
  if(store==='inv'&&arriving)for(const entry of entries)entry[1]-=arriving.get(b.id+':'+entry[0])||0;
  const item=markers&&store==='out'?product(b):null;
  const packets=[];
  if(item&&b.out[item]>0){
    const badge=badgeLayout(size);
    packets.push({item,count:b.out[item],ownerId:b.id,store,badge,x:b.x,y:b.y});
  }
  const [dx,dy]=DIRECTIONS[b.dir],visible=entries.filter(([key,n])=>n>0&&key!==item).slice(0,store==='inv'?1:3);
  visible.forEach(([key,count],i)=>{
    const offset=.34-i*.34;
    packets.push({item:key,count,ownerId:b.id,store,dx,dy,mixed:visible.length>1,x:b.x+.5+dx*offset,y:b.y+.5+dy*offset});
  });
  return packets;
}

export function drawMachineMarkers(c,b,tile,zoom,heatView){
  const signal=machineSignal(b);
  if(!signal)return;
  const item=product(b),size=tile*zoom;
  const lamp=Math.min(19,Math.max(8,size*.34));
  c.save();c.translate(b.x*tile,b.y*tile);c.scale(1/zoom,1/zoom);
  if(item){
    const {icon,font,width,height}=badgeLayout(size),count=b.out?.[item]||0;
    c.fillStyle='#0c2023';c.strokeStyle=RESOURCES[item]?.[1]||'#98b6ac';c.lineWidth=1;
    c.beginPath();c.roundRect(1,1,width,count?height:icon,4);c.fill();c.stroke();
    paintItem(c,item,1+(width-icon)/2,1,icon);
    if(count){
      c.font='bold '+font+'px sans-serif';c.fillStyle='#fff0bc';c.textAlign='center';c.textBaseline='middle';
      c.fillText(String(count),1+width/2,height-font/2,width-1);
    }
    if(size>=57&&!(heatView&&utilities[b.type])&&b.dir!==1){
      const label=RESOURCES[item]?.[0]||productName(item);
      const font=Math.min(14,size*.2),space=utilities[b.type]&&b.type!=='reactor'?size:size*.72;
      const w=Math.min(space-2,font*label.length+9);
      c.fillStyle='#091c1df5';c.beginPath();c.roundRect((space-w)/2,size-font-5,w,font+5,4);c.fill();
      c.font='bold '+font+'px sans-serif';c.fillStyle='#e2f6e7';c.textAlign='center';c.textBaseline='middle';
      c.fillText(label,space/2,size-(font+4)/2,w-4);
    }
  }
  signalIcon(c,signal,size-lamp/2-1,lamp/2+1,lamp);
  c.restore();
}

export function showLegend(openModal,enabled,onChange){
  openModal('地圖圖例',
    '<p class="legend-guide">左上角顯示產物，有數字時點圖示即可收取庫存。右上角顯示運轉狀態，右下角箭頭指向出料方向。點設備看詳細原因，點輸送帶上的物品可收取。暫停時保留最後的狀態。</p>'+
    '<label class="legend-toggle"><input type="checkbox" id="markers-enabled">顯示礦點名稱、設備產物與狀態</label>'+
    '<h3>設備狀態</h3><div class="legend-status"></div>'+
    '<h3>礦點與產物</h3><div class="legend-products"></div>','MAP LEGEND');
  const box=document.getElementById('markers-enabled');
  box.checked=enabled;box.onchange=()=>onChange(box.checked);
  const row=(container,icon,text)=>{
    const entry=document.createElement('div');entry.append(icon,document.createTextNode(text));
    document.querySelector(container).append(entry);
  };
  for(const [key,[label]] of Object.entries(signals)){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=48;
    signalIcon(canvas.getContext('2d'),key,24,24,44);
    row('.legend-status',canvas,label);
  }
  for(const item of ['ore','copperOre','coal','plate','copperPlate','part','gear','wire','circuit','motor','frame','researchData','power','heat','cooling'])
    row('.legend-products',itemCanvas(item,28),productName(item));
}
