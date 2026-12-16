import {ITEMS,RECIPES,kitItem,recipeById,STARTER_INVENTORY} from './catalog.js?v=0.12.7';
import {currentContract,newContractState,record,gridLoad,finishSecond,validateContract} from './campaign.js?v=0.12.7';
export {ITEMS,RECIPES,kitItem,recipeById};
export const VERSION = 2;
export const MAX_SIZE=32,MAX_DEVICES=1024;
export const DIRECTIONS = [[1,0],[0,1],[-1,0],[0,-1]];
export const DEFS = {
  miner: {name:'採掘機',en:'EXTRACTOR',power:2,group:'production',color:'#8bd4ca',desc:'放在鐵礦、銅礦或燃料礦點採集物料。出口沿箭頭方向。'},
  belt: {name:'輸送帶',en:'CONVEYOR',power:0,group:'logistics',color:'#d3b36e',desc:'沿箭頭方向每秒運送 2 件物料。拖曳可連續鋪設，R 旋轉。'},
  furnace: {name:'電熔爐',en:'SMELTER',power:4,group:'production',color:'#e9a26d',desc:'選擇鐵板或銅板配方，每秒冶煉 2 礦石。由箭頭反方向進料。'},
  assembler: {name:'組裝機',en:'ASSEMBLER',power:4,group:'production',color:'#94b4da',desc:'可選擇工業零件、齒輪、電路、馬達與設備成品等配方。由箭頭反方向進料。'},
  warehouse: {name:'倉庫',en:'STORAGE',power:0,group:'logistics',color:'#c9c5a8',desc:'存放 200 件材料或設備成品，各方向可進料，沿箭頭方向出貨。'},
  lab: {name:'研究室',en:'LABORATORY',power:2,group:'production',color:'#bba2e0',desc:'每 4 秒消耗 1 工業零件，製作 1 份研究資料。由箭頭反方向進料。'},
  solar: {name:'太陽能板',en:'SOLAR ARRAY',power:0,group:'energy',color:'#74b6ea',desc:'持續供應 8 電力／秒。不需要燃料，不受日夜影響。'},
  reactor: {name:'熱源機組',en:'HEAT CORE',power:0,group:'energy',color:'#f2a876',tech:'thermal',desc:'每秒消耗 1 燃料，產生 40 熱量。需要相鄰換熱機，過熱自動降載。'},
  exchanger: {name:'換熱機',en:'HEAT EXCHANGER',power:0,group:'energy',color:'#8cd1c2',tech:'thermal',desc:'處理相鄰熱源的熱量，75% 轉為電力。每秒上限 24，需相鄰冷卻塔。'},
  cooler: {name:'冷卻塔',en:'COOLING TOWER',power:2,group:'energy',color:'#9ecce1',tech:'thermal',desc:'每秒排除 12 廢熱，與所有相鄰換熱機共享容量。優先供電。'}
};
export const TECHS = [
  {id:'thermal',name:'熱能發電',en:'THERMAL POWER',inputs:{researchData:10,part:3},desc:'解鎖熱源機組、換熱機與冷卻塔。'},
  {id:'land10',name:'平台擴建 I',en:'MORE ROOM TO GROW',inputs:{researchData:15,frame:4},requires:'thermal',desc:'工業平台擴展為 10 × 10 格。'},
  {id:'hotcore',name:'高效熱源',en:'ADVANCED HEAT CORE',inputs:{researchData:25,motor:2,circuit:4},requires:'thermal',desc:'熱源每秒產熱由 40 提升至 64，請先準備足夠換熱與冷卻。'},
  {id:'land12',name:'平台擴建 II',en:'THE BIGGER PICTURE',inputs:{researchData:30,frame:8},requires:'land10',desc:'工業平台擴展為 12 × 12 格。'},
  {id:'final',name:'區域供電站',en:'LIGHT UP THE ISLAND',inputs:{researchData:40,frame:12,circuit:12,motor:4},requires:'land12',desc:'需要高效熱源科技與累積出貨 100 零件，完成島嶼供電工程。'},
  {id:'land32',name:'大型工業平台',en:'INDUSTRIAL DISTRICT',inputs:{researchData:50,frame:16},requires:'land12',desc:'擴展為 32 × 32 格，可容納最多 1,023 個設備與輸送帶。'}
];
export const LEGACY_TUTORIAL_STEPS = [
  {action:'build',title:'建造練習倉庫',hint:'選倉庫，在標示的空白格點一下建造。',button:'選倉庫'},
  {action:'move',title:'搬移練習倉庫',hint:'直接拖動練習倉庫到另一個空格。',button:'定位倉庫'},
  {action:'rotate',title:'旋轉練習倉庫',hint:'點練習倉庫，再按底部「旋轉」。',button:'選取倉庫'},
  {action:'undo',title:'練習撤銷',hint:'按「撤銷」復原剛才操作；若不可用，先旋轉倉庫一次。',button:'選取倉庫'},
  {action:'connect',title:'連接練習輸送帶',hint:'選練習倉庫，按「連線」，再點標示空格。',button:'選取倉庫'},
  {action:'remove',title:'拆除練習倉庫',hint:'回到瀏覽，點練習倉庫，再按「拆除」。',button:'選取倉庫'}
];
export const TUTORIAL_STEPS = [
  {action:'build',title:'恢復基本供電',hint:'先建造一片太陽能板。沒電的設備仍可配置，供電不足只會降速。',button:'選太陽能板'},
  {action:'remove',title:'拆除擋路倉庫',hint:'點標示的倉庫，再按「拆除」，騰出電熔爐的位置。庫存會回收。',button:'定位倉庫'},
  {action:'move',title:'把電熔爐接回產線',hint:'直接把電熔爐拖到「移到這裡」，對準後放手。',button:'定位電熔爐'},
  {action:'rotate',title:'修正輸送帶朝向',hint:'點標示輸送帶，按「旋轉」直到朝東，把金屬板送往組裝機。',button:'選輸送帶'},
  {action:'connect',title:'接通出貨路線',hint:'選組裝機、按「連線」，再點東側出貨站。',button:'選組裝機'},
  {action:'ship',title:'驗收三件工業零件',hint:'讓產線實際交付 3 件零件。若暫停中請先繼續；可增加太陽能板改善供電。',button:'查看產線'}
];
export const tutorialSteps = s => s.tutorial?.mode==='repair'?TUTORIAL_STEPS:LEGACY_TUTORIAL_STEPS;
export function activeOrder(s){const order=currentContract(s)||ORDERS[s.order];return s.order===0&&s.tutorial?.mode!=='repair'?{...order,name:'工廠基本操作',desc:'完成原有練習倉庫的六種基本操作，領取物資獎勵。'}:order;}
export const ORDERS = [
 {name:'修復第一條產線',desc:'恢復供電與物流，實際交付 3 件零件。',goal:TUTORIAL_STEPS.length,kind:'tutorial'},
 {name:'製造第一台採掘機',desc:'由材料製作 1 台新採掘機；工作台可一起製作前置零件。既有的啟動設備不計入。',goal:1,kind:'minerCrafted'},
 {name:'點亮熱能機組',desc:'累積產生 200 熱能電力。',goal:200,kind:'thermalPower'},
 {name:'穩定生產線',desc:'累積交付 30 件工業零件。',goal:30,kind:'shipped'},
 {name:'從零件到知識',desc:'讓研究室累積製作 5 份研究資料。',goal:5,kind:'labResearch'},
 {name:'能源供應協議',desc:'累積供應 1,000 單位剩餘電力。',goal:1000,kind:'exportedPower'},
 {name:'城市復甦計畫',desc:'累積交付 60 件工業零件。',goal:60,kind:'shipped'},
 {name:'知識的力量',desc:'讓研究室累積製作 15 份研究資料。',goal:15,kind:'labResearch'},
 {name:'島嶼能源網',desc:'累積產生 3,000 熱能電力。',goal:3000,kind:'thermalPower'},
 {name:'最後一哩',desc:'累積交付 100 件工業零件。',goal:100,kind:'shipped'}
].map(order=>({...order,rewards:{researchData:10,plate:8,copperPlate:4}}));

export const oreAt = (x,y) => (y===2 && [1,9].includes(x)) || (y===8 && [2,5].includes(x));
export const coalAt = (x,y) => (x===1 && y===6) || (x===9 && y===9);
export const copperAt=(x,y)=>(x===6&&y===5)||(x===10&&y===5)||(x===22&&y===18);
export const key = (x,y) => `${x},${y}`;
export const total = inv => Object.values(inv || {}).reduce((a,b)=>a+b,0);
const sum = (arr,fn) => arr.reduce((a,b)=>a+fn(b),0);
const adjacent = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const topologyCache = new WeakMap();
const positionCache=new WeakMap();
export function makeBuilding(type,x,y,dir=0,id=1) {
  return {id,type,x,y,dir,inv:{},out:{},progress:0,heat:0,spent:0,buildSource:'kit',status:'等待運轉',rate:0,stopped:false};
}
export function freshState({scenario='repair'}={}) {
  const legacy=scenario==='legacy';
  const s={version:VERSION,delivery:{},size:8,tech:[],order:0,tutorial:legacy?{mode:'legacy',step:0,practiceId:null}:{mode:'repair',step:0,practiceId:null,done:{power:false,clear:false,move:false,rotate:false,connect:false},blockerId:3,shippingBaseline:0},nextId:1,buildings:[],stats:{shipped:0,plates:0,thermalPower:0,labResearch:0,exportedPower:0},seconds:0,paused:false,speed:1,savedAt:Date.now(),recovery:{},blueprint:null};
  s.economy='materials';s.crafting={inventory:{...STARTER_INVENTORY},starterGranted:true};if(legacy)s.crafting.inventory.kit_warehouse=1;s.stats.minerCrafted=0;
  const layout=legacy?[['solar',0,0],['solar',1,0],['miner',1,2],['belt',2,2],['furnace',3,2],['belt',4,2],['assembler',5,2],['belt',6,2],['belt',7,2]]:[['miner',1,2],['belt',2,2],['warehouse',3,2,3],['furnace',3,3],['belt',4,2,3],['assembler',5,2]];
  for(const [t,x,y,dir=0] of layout)s.buildings.push(makeBuilding(t,x,y,dir,s.nextId++));
  for(const b of s.buildings){b.buildSource='kit';b.spent=0;}
  s.metrics=legacy?{power:16,demand:10,used:10,surplus:6,supply:1,thermal:0,cooling:0}:{power:0,demand:2,used:0,surplus:0,supply:0,thermal:0,cooling:0};
  if(!legacy){s.campaign=newContractState();tickInitialStatus(s);}
  return s;
}
function tickInitialStatus(s){for(const b of s.buildings)b.status=DEFS[b.type].power>0?'缺少電力':'等待物料';}
export function at(s,x,y) {let cache=positionCache.get(s);if(!cache||cache.array!==s.buildings||cache.length!==s.buildings.length){cache={array:s.buildings,length:s.buildings.length,map:new Map(s.buildings.map(b=>[key(b.x,b.y),b]))};positionCache.set(s,cache);}return cache.map.get(key(x,y));}
export function canPlace(s,type,x,y) {
  if(!DEFS[type])return '未知設備';
  if(x<0||y<0||x>=s.size||y>=s.size)return '這塊平台尚未解鎖';
  if(x===8&&y===2)return '這裡是固定出貨站';
  if(at(s,x,y))return '這格已經有設備';
  if(DEFS[type].tech&&!s.tech.includes(DEFS[type].tech))return '請先研究熱能發電';
  if(type==='miner'&&!oreAt(x,y)&&!coalAt(x,y)&&!copperAt(x,y))return '採掘機需要放在鐵礦、銅礦或燃料礦點上';
  if((s.crafting?.inventory[kitItem(type)]||0)<1)return `缺少${DEFS[type].name}成品，請先到製造工作台製作`;
  return null;
}
export function place(s,type,x,y,dir=0) {
  const error=canPlace(s,type,x,y);if(error)return {error};
  const b=makeBuilding(type,x,y,dir,s.nextId++);if(DEFS[type].power>0&&!s.buildings.some(v=>v.type==='solar')&&!(s.metrics?.thermal>0))b.status='缺少電力';s.crafting.inventory[kitItem(type)]--;s.buildings.push(b);return {building:b};
}
export function remove(s,id) {
  const b=s.buildings.find(b=>b.id===id);if(!b)return {error:'找不到設備'};
  s.crafting.inventory[kitItem(b.type)]=(s.crafting.inventory[kitItem(b.type)]||0)+1;
  for(const [item,n] of Object.entries(b.inv))s.recovery[item]=(s.recovery[item]||0)+n;
  for(const [item,n] of Object.entries(b.out))s.recovery[item]=(s.recovery[item]||0)+n;
  s.buildings=s.buildings.filter(v=>v.id!==id);return {kits:1};
}
export function machineRecipe(b) {
  if(b.type==='miner')return {inputs:{},output:coalAt(b.x,b.y)?'coal':copperAt(b.x,b.y)?'copperOre':'ore',count:coalAt(b.x,b.y)?1:2,time:1000};
  if(['furnace','assembler'].includes(b.type))return recipeById(b.recipe||(b.type==='furnace'?'iron-plate':'industrial-part'));
  if(b.type==='lab')return recipeById('research-data');
  return null;
}
const recipe=machineRecipe;
function receiveType(b,item) {
  if(b.type==='belt'||b.type==='warehouse')return true;
  return b.type==='reactor'?item==='coal':!!machineRecipe(b)?.inputs[item];
}
// Multi-input assembly keeps its rear universal intake and adds a dedicated side port.
export function sideIngredient(b){
  return b.type==='assembler'?Object.keys(machineRecipe(b).inputs)[1]:undefined;
}
export function acceptsDirection(b,item,dir){
  if(b.type==='belt'||b.type==='warehouse'||dir===b.dir)return true;
  return !!item&&item===sideIngredient(b)&&dir===(b.dir+1)%4;
}
function accepts(b,item,sx,sy) {
  if(!receiveType(b,item))return false;
  if(b.type==='belt'||b.type==='warehouse')return true;
  const incoming=DIRECTIONS.findIndex(([dx,dy])=>sx+dx===b.x&&sy+dy===b.y);
  return acceptsDirection(b,item,incoming);
}
function storage(b) { return ['belt','warehouse'].includes(b.type)?b.inv:b.out; }

// Follow a single dedicated feeder backwards. A merge, warehouse, mixed
// upstream inventory or loop means the intended cargo cannot be inferred.
function dedicatedFeed(s,belt,item){
  const visited=new Set();
  while(!visited.has(belt.id)){
    visited.add(belt.id);
    let source;
    for(const [dir,[dx,dy]] of DIRECTIONS.entries()){
      const b=at(s,belt.x-dx,belt.y-dy);
      if(!b||b.dir!==dir)continue;
      if(source||b.type==='warehouse')return false;
      source=b;
    }
    if(!source||Object.entries(storage(source)).some(([key,n])=>n>0&&key!==item))return false;
    if(source.type!=='belt')return machineRecipe(source)?.output===item;
    belt=source;
  }
  return false;
}

// Loaded layouts may retain an assembler's product on its own input belt
// after a line is repurposed. Only recover it when a valid ingredient shares
// that tile and the entire upstream line exclusively supplies that ingredient.
export function recoverStrandedOutputs(s){
  const returned={},bag=s.crafting.inventory;
  for(const belt of s.buildings){
    if(belt.type!=='belt'||belt.status!=='出口堵塞')continue;
    const [dx,dy]=DIRECTIONS[belt.dir],dest=at(s,belt.x+dx,belt.y+dy);
    if(dest?.type!=='assembler')continue;
    const {output,inputs}=machineRecipe(dest),count=belt.inv[output];
    if(!count||inputs[output]||(bag[output]||0)+count>1e9)continue;
    const input=Object.keys(inputs).find(item=>belt.inv[item]>0&&accepts(dest,item,belt.x,belt.y));
    if(!input||!dedicatedFeed(s,belt,input))continue;
    delete belt.inv[output];
    bag[output]=(bag[output]||0)+count;
    returned[output]=(returned[output]||0)+count;
  }
  return returned;
}

export function tick(s,transfers=null) {
  const bs=[...s.buildings].sort((a,b)=>a.id-b.id), map=new Map(bs.map(b=>[key(b.x,b.y),b]));
  const before=new Map(bs.map(b=>[b.id,{...storage(b)}]));
  const researchBefore=s.stats.labResearch;
  const coolers=bs.filter(b=>b.type==='cooler'), exchangers=bs.filter(b=>b.type==='exchanger'), reactors=bs.filter(b=>b.type==='reactor');
  const solar=sum(bs,b=>b.type==='solar'?8:0), coolDemand=coolers.length*2;
  const coolingSupply=coolDemand?Math.min(1,solar/coolDemand):1;
  const budgets=new Map(coolers.map(b=>[b.id,12*coolingSupply]));
  const exRemaining=new Map(exchangers.map(b=>[b.id,24]));
  let thermal=0,cooling=0;
  for(const b of bs){b.rate=0;b.status='等待物料';if(b.type==='solar'){b.rate=8;b.status='穩定發電';}if(b.type==='belt'||b.type==='warehouse')b.status=total(b.inv)?'運輸中':'等待物料';}
  // Independent emergency circulation can discharge stored heat without electricity.
  for(const r of reactors){
    if(r.stopped){r.heat=Math.max(0,r.heat-4);if(r.heat<=80)r.stopped=false;}
    let generated=0;
    if(!r.stopped&&(r.inv.coal||0)>=1){r.inv.coal--;generated=s.tech.includes('hotcore')?64:40;}
    let available=r.heat+generated,processed=0;
    const neighbors=exchangers.filter(e=>adjacent(r,e));
    // Round-robin whole heat units shares cooler and exchanger capacity without double counting.
    for(let pass=0;pass<200&&available>0;pass++){
      let changed=false;
      for(const e of neighbors){
        if(available<1||exRemaining.get(e.id)<1)continue;
        const c=coolers.find(v=>adjacent(e,v)&&budgets.get(v.id)>=0.25);
        if(!c)continue;
        budgets.set(c.id,budgets.get(c.id)-0.25);exRemaining.set(e.id,exRemaining.get(e.id)-1);
        available--;processed++;thermal+=0.75;cooling+=0.25;e.rate+=0.75;c.rate+=0.25;changed=true;
      }
      if(!changed)break;
    }
    r.heat=Math.max(0,available);r.rate=processed;
    if(r.heat>=128){r.heat=Math.min(160,r.heat);r.stopped=true;}
    r.status=r.stopped?'安全降載':generated?(r.heat>0?'換熱能力不足':'穩定供熱'):'等待燃料';
    if(!generated&&r.heat>0&&processed===0)r.heat=Math.max(0,r.heat-4);
  }
  // A running exchanger supplies its own cooling auxiliary load first.
  const gross=solar+thermal;
  const coolingUsed=Math.min(solar,coolDemand);
  let availablePower=Math.max(0,gross-coolingUsed), demand=coolDemand,used=coolingUsed;
  for(const c of coolers)c.status=solar===0?'缺少電力':coolingSupply<1?'供電不足':c.rate?'排熱運轉':'待機冷卻';
  for(const e of exchangers)e.status=e.rate?'熱能發電':'需要相鄰熱源與冷卻塔';
  const requestedLoad=gridLoad(s), servedLoad=Math.min(requestedLoad,availablePower);
  availablePower-=servedLoad;demand+=requestedLoad;used+=servedLoad;
  const consumers=bs.filter(b=>recipe(b));
  function isReady(b){const r=recipe(b);return Object.entries(r.inputs).every(([item,amount])=>(b.inv[item]||0)>=amount)&&(!r.output||total(b.out)+r.count<=10);}
  const ready=consumers.filter(isReady);
  demand+=sum(ready,b=>DEFS[b.type].power);
  const fuelMiners=ready.filter(b=>b.type==='miner'&&coalAt(b.x,b.y)), regular=ready.filter(b=>!fuelMiners.includes(b));
  for(const group of [fuelMiners,regular]){
    const need=sum(group,b=>DEFS[b.type].power),factor=need?Math.min(1,availablePower/need):1;
    availablePower=Math.max(0,availablePower-need*factor);used+=need*factor;
    for(const b of group){
      const r=recipe(b);b.rate=factor;b.status=factor===1?'運轉中':factor>0?'供電不足':'缺少電力';b.progress+=Math.round(1000*factor);
      while(b.progress>=r.time&&isReady(b)){
        b.progress-=r.time;for(const [item,amount]of Object.entries(r.inputs))b.inv[item]-=amount;
        if(r.output){if(currentContract(s))record(s,'make_'+r.output,r.count);b.out[r.output]=(b.out[r.output]||0)+r.count;if(r.output==='kit_miner')s.stats.minerCrafted=(s.stats.minerCrafted||0)+r.count;if(b.type==='lab')s.stats.labResearch+=r.count;}

      }
    }
  }
  for(const b of consumers.filter(b=>!ready.includes(b))){const r=recipe(b),missing=Object.entries(r.inputs).find(([item,amount])=>(b.inv[item]||0)<amount);b.status=gross===0?'缺少電力':r.output&&total(b.out)+r.count>10?'出口堵塞':'缺少'+(ITEMS[missing?.[0]]||'物料');}
  let soldParts=0,soldPlates=0;const received=new Map();
  // Free downstream buffers before accepting upstream items. Only the pre-step
  // source snapshot may leave, so this maintains one-cell travel and full belt throughput.
  let cached=topologyCache.get(s);
  if(!cached||cached.layout.length!==bs.length||bs.some((b,i)=>{const v=cached.layout[i];return b!==v.ref||b.x!==v.x||b.y!==v.y||b.dir!==v.dir;})){
    const depths=new Map();
    function downstreamDepth(b,visiting=new Set()){
      if(depths.has(b.id))return depths.get(b.id);
      if(visiting.has(b.id))return 0;
      const seen=new Set(visiting);seen.add(b.id);
      const [dx,dy]=DIRECTIONS[b.dir],dest=map.get(key(b.x+dx,b.y+dy));
      const d=dest?1+downstreamDepth(dest,seen):0;depths.set(b.id,d);return d;
    }
    for(const b of bs)downstreamDepth(b);
    cached={layout:bs.map(b=>({ref:b,x:b.x,y:b.y,dir:b.dir})),logistics:[...bs].sort((a,b)=>depths.get(a.id)-depths.get(b.id)||a.id-b.id)};topologyCache.set(s,cached);
  }
  const logistics=cached.logistics;
  for(const b of logistics){
    const source=storage(b),snapshot=before.get(b.id);let budget=2;
    const [dx,dy]=DIRECTIONS[b.dir],x=b.x+dx,y=b.y+dy;
    for(const item of Object.keys(snapshot)){
      if(budget<=0)break;
      const count=Math.min(snapshot[item],source[item]||0,budget);if(count<=0)continue;
      if(x===8&&y===2){
        if(!['part','plate'].includes(item))continue;
        const room=1e9-(s.delivery[item]||0),delivered=Math.min(count,room);if(delivered<=0)continue;source[item]-=delivered;budget-=delivered;s.delivery[item]=(s.delivery[item]||0)+delivered;if(item==='part')soldParts+=delivered;else soldPlates+=delivered;
        transfers?.push({fromId:b.id,toId:null,fromX:b.x,fromY:b.y,toX:x,toY:y,item,count:delivered});continue;
      }
      const dest=map.get(key(x,y));if(!dest||!accepts(dest,item,b.x,b.y))continue;
      if(dest.type!=='warehouse'&&!sideIngredient(dest)&&received.has(dest.id)&&received.get(dest.id)!==b.id)continue;
      const cap=dest.type==='warehouse'?200:dest.type==='belt'?2:10;
      // Reserve room for the rest of a batch when a fast ingredient arrives first.
      const inputs=dest.type==='assembler'?machineRecipe(dest).inputs:{};
      let reserved=0;
      for(const [other,required] of Object.entries(inputs)){
        if(other!==item)reserved+=Math.max(0,required-(dest.inv[other]||0));
      }
      const moved=Math.min(count,cap-total(dest.inv)-reserved);if(moved<=0)continue;
      dest.inv[item]=(dest.inv[item]||0)+moved;if(currentContract(s)){
        if(dest.type==='warehouse'&&b.type!=='warehouse')record(s,'store_'+item,moved);
        if(dest.type==='lab'&&item==='part')record(s,'feed_part',moved);
        if(dest.type==='assembler'&&machineRecipe(dest).id==='circuit'&&item==='wire')record(s,'feed_wire',moved);
        if(dest.type==='reactor'&&item==='coal')record(s,'fuel',moved);
      }
      source[item]-=moved;budget-=moved;received.set(dest.id,b.id);
      transfers?.push({fromId:b.id,toId:dest.id,fromX:b.x,fromY:b.y,toX:x,toY:y,item,count:moved});
    }
    if(total(snapshot)>0&&total(source)>0&&budget===2&&!['reactor','solar','exchanger','cooler','lab'].includes(b.type)&&!(gross===0&&DEFS[b.type].power>0))b.status='出口堵塞';
  }
  const surplus=Math.max(0,gross-used);
  s.stats.shipped+=soldParts;s.stats.plates+=soldPlates;s.stats.exportedPower+=surplus;s.stats.thermalPower+=thermal;s.seconds++;
  if(currentContract(s)){
    record(s,'heat',thermal);
    finishSecond(s,thermal,reactors,soldParts,s.stats.labResearch-researchBefore,requestedLoad-servedLoad);
  }
  s.metrics={power:gross,demand,used,surplus,supply:demand?Math.min(1,gross/demand):1,thermal,cooling};
  return s;
}
export function advance(s,seconds) {for(let i=0;i<Math.min(28800,Math.max(0,Math.floor(seconds)));i++)tick(s);return s;}
export function repairTutorial(s){
  s.tutorial??={step:s.order>0?TUTORIAL_STEPS.length:0,practiceId:null};
  const t=s.tutorial;
  if(t.mode==='repair'){
    if(s.order!==0)return false;
    const checks=repairChecks(s),flags=checks.slice();t.done=Object.fromEntries(['power','clear','move','rotate','connect'].map((key,i)=>[key,checks[i]]));
    if(!checks.every(Boolean))t.shippingBaseline=s.stats.shipped;
    flags.push(checks.every(Boolean)&&s.stats.shipped-t.shippingBaseline>=3);
    const next=flags.indexOf(false),previous=t.step;t.step=next<0?TUTORIAL_STEPS.length:next;
    const b=t.step===1?s.buildings.find(b=>b.id===t.blockerId&&b.type==='warehouse'):t.step===2?at(s,3,2)?.type==='furnace'?at(s,3,2):s.buildings.find(b=>b.type==='furnace'):t.step===3?at(s,4,2):t.step<6&&t.step>=4?at(s,5,2):null;t.practiceId=b?.id??null;
    return previous!==t.step;
  }
  if(s.order===0&&t.step>0&&t.step<TUTORIAL_STEPS.length&&!s.buildings.some(b=>b.id===t.practiceId&&b.type==='warehouse')){t.step=0;t.practiceId=null;return true;}
  return false;
}
export function shippingPath(s){
  const source=at(s,5,2);if(source?.type!=='assembler'||source.dir!==0)return false;
  const seen=new Set();let b=source;
  for(let i=0;i<145;i++){if(seen.has(b.id))return false;seen.add(b.id);const[dx,dy]=DIRECTIONS[b.dir],x=b.x+dx,y=b.y+dy;if(x===8&&y===2)return true;b=at(s,x,y);if(b?.type!=='belt')return false;}
  return false;
}
export function repairChecks(s){const t=s.tutorial;return [s.buildings.some(b=>b.type==='solar'),!s.buildings.some(b=>b.id===t.blockerId&&b.type==='warehouse'),at(s,3,2)?.type==='furnace'&&at(s,3,2).dir===0,at(s,4,2)?.type==='belt'&&at(s,4,2).dir===0,shippingPath(s)];}
export function recordTutorialAction(s,action,{entry,sourceId}={}){
  if(s.order!==0||!entry?.changes?.length)return false;
  if(s.tutorial?.mode==='repair'){
    const before=s.tutorial.step;repairTutorial(s);return s.tutorial.step>before;
  }
  const t=s.tutorial??={step:0,practiceId:null},step=LEGACY_TUTORIAL_STEPS[t.step];if(!step||step.action!==action)return false;
  const current=s.buildings.find(b=>b.id===t.practiceId),same=(b,v)=>b&&v&&b.id===v.id&&b.type===v.type&&b.x===v.x&&b.y===v.y&&b.dir===v.dir;
  const applied=c=>c.after?s.buildings.some(b=>same(b,c.after)):!s.buildings.some(b=>b.id===c.before?.id);
  let done=false;
  if(action==='build'){const c=entry.changes.find(c=>!c.before&&c.after?.type==='warehouse'&&applied(c));if(c){t.practiceId=c.after.id;done=true;}}
  if(action==='move')done=entry.changes.some(c=>c.before?.id===t.practiceId&&c.after?.id===t.practiceId&&(c.before.x!==c.after.x||c.before.y!==c.after.y)&&applied(c));
  if(action==='rotate')done=entry.changes.some(c=>c.before?.id===t.practiceId&&c.after?.id===t.practiceId&&c.before.dir!==c.after.dir&&applied(c));
  if(action==='undo')done=entry.changes.some(c=>c.before?.id===t.practiceId&&c.after?.id===t.practiceId&&same(current,c.before)&&(c.before.x!==c.after.x||c.before.y!==c.after.y||c.before.dir!==c.after.dir));
  if(action==='connect')done=!!current&&sourceId===t.practiceId&&entry.changes.some(c=>!c.before&&c.after?.type==='belt'&&applied(c));
  if(action==='remove')done=!current&&entry.changes.some(c=>c.before?.id===t.practiceId&&!c.after&&applied(c));
  if(done){t.step++;if(t.step===TUTORIAL_STEPS.length)t.practiceId=null;}return done;
}
export function orderProgress(s){
  const order=activeOrder(s);if(!order)return {value:0,goal:0,done:false};
  if(order.kind==='contract'){
    const value=order.objectives.filter(obj=>(s.campaign.counts[obj.key]||0)>=obj.target).length;
    return {value,goal:order.goal,done:value===order.goal};
  }
  if(order.kind==='tutorial')repairTutorial(s);
  const value=order.kind==='tutorial'?s.tutorial.step:s.stats[order.kind]||0;
  return {value,goal:order.goal,done:value>=order.goal};
}
export function claimOrder(s) {
  const order=activeOrder(s);if(!order||!orderProgress(s).done)return {error:order?.kind==='tutorial'?'請先完成產線教學與驗收':'訂單尚未完成'};
  if(Object.entries(order.rewards).some(([item,n])=>(s.crafting.inventory[item]||0)+n>1e9))return {error:'背包庫存已滿，請先使用物料'};
  for(const[item,n]of Object.entries(order.rewards))s.crafting.inventory[item]=(s.crafting.inventory[item]||0)+n;s.order++;if(s.campaign)s.campaign=newContractState();return {order};
}
export function unlock(s,id) {
  const t=TECHS.find(t=>t.id===id);if(!t||s.tech.includes(id))return {error:'無法研究此項科技'};
  if(t.requires&&!s.tech.includes(t.requires))return {error:'需要先完成前置科技'};
  if(id==='final'&&s.campaign&&s.order<10)return {error:'請先完成港區併網驗收'};
  if(id==='final'&&(!s.tech.includes('hotcore')||s.stats.shipped<100))return {error:'需要高效熱源科技與累積出貨 100 零件'};
  if(Object.entries(t.inputs).some(([item,n])=>(s.crafting.inventory[item]||0)<n))return {error:'研究材料不足，請先製作或收取所需物品'};
  for(const[item,n]of Object.entries(t.inputs))s.crafting.inventory[item]-=n;s.tech.push(id);if(id==='land10')s.size=10;if(id==='land12')s.size=12;if(id==='land32')s.size=32;return {tech:t};
}
export function validateState(v) {
  if(!v||![1,VERSION].includes(v.version)||!Array.isArray(v.buildings)||v.buildings.length>MAX_DEVICES)throw new Error('存檔版本或設備資料無效');
  const legacy=v.version===1;
  if(legacy){
   v.crafting??={inventory:{},starterGranted:false};
   if(!v.crafting||!v.crafting.inventory||Array.isArray(v.crafting.inventory)||typeof v.crafting.starterGranted!=='boolean')throw new Error('製造資料無效');
   if(v.research!==undefined&&(!Number.isInteger(v.research)||v.research<0||v.research>1e9))throw new Error('舊研究資料無效');
   if(!v.crafting.starterGranted){for(const[item,n]of Object.entries(STARTER_INVENTORY))v.crafting.inventory[item]=(v.crafting.inventory[item]||0)+n;v.crafting.inventory.kit_warehouse=(v.crafting.inventory.kit_warehouse||0)+1;v.crafting.starterGranted=true;}
   v.crafting.inventory.researchData=(v.crafting.inventory.researchData||0)+(v.research||0);
   v.stats??={};v.stats.exportedPower??=v.stats.soldPower||0;delete v.stats.soldPower;delete v.stats.earned;
   v.delivery??={};for(const b of v.buildings){b.spent=0;b.buildSource='kit';}
   v.version=VERSION;
  }
  delete v.cash;delete v.research;v.economy='materials';delete v.metrics?.income;
  v.stats??={};v.stats.minerCrafted??=0;
  if(!v.crafting||typeof v.crafting.starterGranted!=='boolean'||!v.crafting.inventory||Array.isArray(v.crafting.inventory))throw new Error('製造資料無效');
  if(!v.delivery||typeof v.delivery!=='object'||Array.isArray(v.delivery))throw new Error('交付庫存無效');
  for(const[item,n]of Object.entries(v.delivery))if(!ITEMS[item]||!Number.isInteger(n)||n<0||n>1e9)throw new Error('交付庫存無效');
  for(const [item,n]of Object.entries(v.crafting.inventory))if(!ITEMS[item]||!Number.isInteger(n)||n<0||n>1e9)throw new Error('製造庫存無效');
  for(const field of ['seconds','nextId','savedAt','order'])if(!Number.isFinite(v[field])||v[field]<0)throw new Error('存檔數值無效');
  for(const field of ['seconds','nextId'])if(!Number.isInteger(v[field]))throw new Error('存檔數值無效');
  if(!v.metrics||['power','demand','used','surplus','supply','thermal','cooling'].some(k=>!Number.isFinite(v.metrics[k])||v.metrics[k]<0)||v.metrics.supply>1)throw new Error('存檔供電資料無效');
  if(![8,10,12,32].includes(v.size)||!Array.isArray(v.tech)||v.tech.some(t=>!TECHS.some(n=>n.id===t))||!v.stats||!v.recovery)throw new Error('存檔進度無效');
  if(![1,3].includes(v.speed)||typeof v.paused!=='boolean'||!Number.isInteger(v.order)||v.order>ORDERS.length)throw new Error('存檔設定無效');
  if(v.tutorial===undefined)v.tutorial={step:v.order>0?TUTORIAL_STEPS.length:0,practiceId:null};
  if(!v.tutorial||!Number.isInteger(v.tutorial.step)||v.tutorial.step<0||v.tutorial.step>TUTORIAL_STEPS.length||(v.tutorial.practiceId!==null&&(!Number.isInteger(v.tutorial.practiceId)||v.tutorial.practiceId<=0||v.tutorial.practiceId>=v.nextId)))throw new Error('教學進度無效');
  if(v.tutorial.mode==='repair'){
    if(!v.tutorial.done||['power','clear','move','rotate','connect'].some(k=>typeof v.tutorial.done[k]!=='boolean')||!Number.isInteger(v.tutorial.blockerId)||v.tutorial.blockerId<=0||!Number.isFinite(v.tutorial.shippingBaseline)||v.tutorial.shippingBaseline<0||v.tutorial.shippingBaseline>v.stats.shipped)throw new Error('產線修復進度無效');
  }else if(v.tutorial.mode!==undefined&&v.tutorial.mode!=='legacy')throw new Error('教學模式無效');
  else if(v.tutorial.step>0&&v.tutorial.step<TUTORIAL_STEPS.length&&v.tutorial.practiceId===null)throw new Error('教學練習設備無效');
  if((v.size>=10&&!v.tech.includes('land10'))||(v.size>=12&&!v.tech.includes('land12'))||(v.size===32&&!v.tech.includes('land32')))throw new Error('平台解鎖資料無效');
  const cells=new Set(),ids=new Set();
  for(const b of v.buildings){
    if(!DEFS[b.type]||![b.x,b.y,b.id,b.dir].every(Number.isInteger)||b.x<0||b.y<0||b.x>=v.size||b.y>=v.size||(b.x===8&&b.y===2)||b.id<=0||b.id>=v.nextId||![0,1,2,3].includes(b.dir)||cells.has(key(b.x,b.y))||ids.has(b.id))throw new Error('設備位置無效');
    if(b.type==='miner'&&!oreAt(b.x,b.y)&&!coalAt(b.x,b.y)&&!copperAt(b.x,b.y))throw new Error('採掘機位置無效');
    if(b.buildSource!=='kit'||b.spent!==0)throw new Error('設備來源無效');
    if(b.recipe!==undefined){const r=recipeById(b.recipe);if(!r||r.machine!==b.type||r.tech&&!v.tech.includes(r.tech))throw new Error('設備配方無效');}
    if(DEFS[b.type].tech&&!v.tech.includes(DEFS[b.type].tech))throw new Error('設備尚未解鎖');
    for(const field of ['progress','heat','spent'])if(!Number.isFinite(b[field])||b[field]<0)throw new Error('設備狀態無效');
    if(!Number.isFinite(b.rate)||b.rate<0||typeof b.stopped!=='boolean'||typeof b.status!=='string')throw new Error('設備狀態無效');
    if(b.heat>160||b.progress>4000||b.spent>100000)throw new Error('設備狀態超過上限');
    if(b.buildSource==='kit'&&b.spent!==0)throw new Error('設備成品成本無效');
    for(const inv of [b.inv,b.out]){if(!inv||typeof inv!=='object'||Array.isArray(inv))throw new Error('物料資料無效');for(const [k,n]of Object.entries(inv))if(!ITEMS[k]||!Number.isInteger(n)||n<0||n>200)throw new Error('物料數值無效');}
    if(total(b.inv)>(b.type==='warehouse'?200:b.type==='belt'?2:10)||total(b.out)>10)throw new Error('設備容量無效');
    cells.add(key(b.x,b.y));ids.add(b.id);
  }
  for(const k of ['shipped','plates','thermalPower','labResearch','exportedPower','minerCrafted'])if(!Number.isFinite(v.stats[k])||v.stats[k]<0)throw new Error('統計資料無效');
  for(const [k,n]of Object.entries(v.recovery))if(!ITEMS[k]||!Number.isInteger(n)||n<0)throw new Error('回收資料無效');
  validateContract(v);
  // Blueprints are layout-only and are validated again before applying.
  return v;
}
export function restoreBlueprint(s,layout) {
  if(!Array.isArray(layout)||layout.length>MAX_DEVICES)return {error:'布局資料無效'};
  const trial=structuredClone(s);trial.buildings=[];trial.nextId=1;
  for(const b of s.buildings)trial.crafting.inventory[kitItem(b.type)]=(trial.crafting.inventory[kitItem(b.type)]||0)+1;
  for(const b of layout){if(!Number.isInteger(b.x)||!Number.isInteger(b.y)||![0,1,2,3].includes(b.dir))return {error:'布局資料無效'};const r=place(trial,b.type,b.x,b.y,b.dir);if(r.error)return r;if(b.recipe){const recipe=recipeById(b.recipe);if(!recipe||recipe.machine!==b.type||recipe.tech&&!trial.tech.includes(recipe.tech))return {error:'布局配方無效'};r.building.recipe=b.recipe;}}
  for(const b of s.buildings)for(const inv of [b.inv,b.out])for(const [k,n]of Object.entries(inv))trial.recovery[k]=(trial.recovery[k]||0)+n;
  s.buildings=trial.buildings;s.nextId=trial.nextId;s.recovery=trial.recovery;s.crafting=trial.crafting;repairTutorial(s);return {};
}
