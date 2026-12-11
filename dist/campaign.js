// Each contract measures events since it was accepted. Goods stay in the factory.
const objective = (key, label, target) => ({key, label, target});
export const contracts = [
  {
    name:'開闢銅礦支線', short:'銅礦支線', unit:'銅礦支線', tool:'kit_furnace',
    desc:'把新採掘機放在 X 7、Y 6 的銅礦點。熔爐預設煉鐵，改成銅板配方，再把礦石接進背面。爐內最多存 10 件，記得收板或接倉庫。',
    objectives:[objective('make_copperOre','採掘機產出銅礦',24),objective('make_copperPlate','熔爐產出銅板',12)],
    rewards:{kit_assembler:1,kit_belt:8,kit_solar:1}
  },{
    name:'替線圈工坊備貨', short:'線圈工坊', tool:'wire',
    desc:'組裝機選銅線配方，讓銅板從背面進料。將出口連到倉庫，空出機器的成品格，讓生產持續。',
    objectives:[objective('make_wire','機製銅線',32),objective('store_wire','銅線經物流入庫',24)],
    rewards:{kit_assembler:1,kit_warehouse:1,plate:20,kit_belt:8}
  },{
    name:'兩種材料，一塊電路板', short:'雙料組裝', tool:'circuit',
    desc:'每塊電路板需要 1 鐵板、2 銅線。面朝出料方向，左側入口專收銅線，背面可接鐵板。兩條輸送帶可同時進料，也可從背包補鐵板。',
    objectives:[objective('feed_wire','銅線經物流送入電路組裝機',24),objective('make_circuit','機製電路',12)],
    rewards:{kit_lab:1,kit_solar:1,kit_belt:10,frame:4}
  },{
    name:'研究室的補給線', short:'研究物流', tool:'researchData',
    desc:'把原本送去交付站的工業零件改送研究室，將研究資料送進倉庫。之後可將產線切回出貨，或另建零件線。',
    objectives:[objective('feed_part','零件經物流送入研究室',12),objective('store_researchData','研究資料入庫',12)],
    rewards:{kit_reactor:1,kit_exchanger:1,kit_cooler:1,kit_miner:1,researchData:15,part:3}
  },{
    name:'燃料線點火', short:'熱能點火', tool:'research',
    desc:'研究熱能發電，將 X 2、Y 7 的燃料送進機組背面。換熱機要緊鄰熱源與冷卻塔，冷卻塔需要太陽能供電。',
    objectives:[objective('fuel','燃料送入熱源',20),objective('heat','實際熱能發電',300)],
    rewards:{kit_exchanger:2,kit_cooler:2,kit_belt:8,kit_solar:1}
  },{
    name:'把熱留在安全範圍', short:'持續供熱', tool:'kit_exchanger',
    desc:'連續 45 秒每秒發出至少 27 熱電，且所有熱源都低於 80 熱量。單台換熱機最多發 18 電，可在熱源另一側加一組換熱與冷卻。',
    objectives:[objective('steady','連續穩定秒數',45)],
    rewards:{kit_assembler:2,kit_furnace:1,kit_miner:1,kit_belt:16,gear:20,wire:20}
  },{
    name:'馬達備件線', short:'馬達備件', tool:'motor',
    desc:'準備最終供電測試。用組裝機把鐵板製成齒輪、銅板製成銅線，再組裝馬達。可用倉庫暫存，分批換線投產。',
    objectives:[objective('make_gear','機製齒輪',24),objective('make_motor','機製馬達',12)],
    rewards:{kit_solar:2,kit_belt:12,kit_warehouse:1,kit_lab:1}
  },{
    name:'港區併網驗收', short:'港區併網', tool:'start',
    desc:'準備好再送電。港區每 20 秒提高負載，依序抽用 8、16、24 電。每段都要供足港區用電、交付 3 件零件並由研究室製作 2 份資料。可預存物料或另開產線。',
    objectives:[objective('passed','通過負載級數',3)],
    rewards:{researchData:40,frame:12,circuit:12,motor:4}
  }
].map(contract=>({...contract,kind:'contract',goal:contract.objectives.length}));

export function newContractState(){return {counts:{},elapsed:0,running:false,parts:0,data:0,shortfall:0,feedback:''};}
export function currentContract(state){return state.campaign && contracts[state.order-2];}
export function record(state,key,amount){
  const mission=currentContract(state);
  const requirement=mission?.objectives.find(entry=>entry.key===key);
  if(!requirement)return;
  const counts=state.campaign.counts;
  counts[key]=Math.min(requirement.target,(counts[key]||0)+amount);
}
export function startTrial(state){
  const c=state.campaign;
  if(currentContract(state)?.tool!=='start'||c.running||c.counts.passed===3)return false;
  Object.assign(c,newContractState(),{running:true});
  return true;
}
export function gridLoad(state){return currentContract(state)?.tool==='start'&&state.campaign.running?8*(1+(state.campaign.counts.passed||0)):0;}
export function finishSecond(state,thermal,reactors,parts,data,unserved){
  const mission=currentContract(state);
  if(!mission)return;
  const c=state.campaign;
  if(mission.objectives[0].key==='steady' && c.counts.steady!==45){
    if(thermal>=27&&reactors.every(b=>b.heat<80&&!b.stopped))record(state,'steady',1);
    else c.counts.steady=0;
  }
  if(!c.running)return;
  c.parts+=parts;c.data+=data;c.shortfall+=unserved;c.elapsed++;
  if(c.elapsed<20)return;
  const missing=[];
  if(c.shortfall>0)missing.push('港區缺電 '+Math.ceil(c.shortfall));
  if(c.parts<3)missing.push('零件交付 '+c.parts+'/3');
  if(c.data<2)missing.push('研究資料 '+c.data+'/2');
  if(missing.length){
    c.feedback='第 '+((c.counts.passed||0)+1)+' 段未通過 · '+missing.join('、')+'。調整後可重新送電。';
    c.running=false;return;
  }
  record(state,'passed',1);
  c.elapsed=0;c.parts=0;c.data=0;c.shortfall=0;
  if(c.counts.passed===3){c.running=false;c.feedback='三段負載驗收完成，港區已通電。';}
}
export function validateContract(state){
  const c=state.campaign;
  if(c===undefined)return;
  const mission=currentContract(state);
  if(!c||!c.counts||typeof c.counts!=='object'||Array.isArray(c.counts)||typeof c.running!=='boolean'||typeof c.feedback!=='string'
    ||![c.parts,c.data,c.elapsed].every(n=>Number.isSafeInteger(n)&&n>=0)||c.elapsed>20||!Number.isFinite(c.shortfall)||c.shortfall<0
    ||(c.running&&(mission?.tool!=='start'||c.elapsed>=20||c.counts.passed===3))
    ||Object.entries(c.counts).some(([key,n])=>!mission?.objectives.some(obj=>obj.key===key&&Number.isFinite(n)&&n>=0&&n<=obj.target)))throw new Error('工程進度無效');
}
