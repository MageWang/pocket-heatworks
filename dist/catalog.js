export const EQUIPMENT_NAMES={miner:'採掘機',belt:'輸送帶',furnace:'電熔爐',assembler:'組裝機',warehouse:'倉庫',lab:'研究室',solar:'太陽能板',reactor:'熱源機組',exchanger:'換熱機',cooler:'冷卻塔'};
export const kitItem=type=>`kit_${type}`;
export const ITEMS={ore:'鐵礦石',coal:'燃料',plate:'鐵板',part:'工業零件',copperOre:'銅礦石',copperPlate:'銅板',gear:'齒輪',wire:'銅線',circuit:'電路',motor:'馬達',frame:'機架',researchData:'研究資料',...Object.fromEntries(Object.entries(EQUIPMENT_NAMES).map(([k,v])=>[kitItem(k),v+'成品']))};
const r=(id,name,machine,inputs,output,count=1,time=2000,tech=null)=>({id,name,machine,inputs,output,count,time,tech});
export const RECIPES=[
 r('iron-plate','冶煉鐵板','furnace',{ore:2},'plate',1,1000),r('copper-plate','冶煉銅板','furnace',{copperOre:2},'copperPlate',1,1000),
 r('research-data','研究資料','lab',{part:1},'researchData',1,4000),r('industrial-part','工業零件','assembler',{plate:2},'part'),r('gear','齒輪','assembler',{plate:2},'gear'),r('wire','銅線','assembler',{copperPlate:1},'wire',2),
 r('circuit','電路','assembler',{plate:1,wire:2},'circuit'),r('motor','馬達','assembler',{gear:2,wire:2},'motor'),r('frame','機架','assembler',{plate:4},'frame'),
 r('kit-belt','輸送帶成品','assembler',{plate:1,gear:1},'kit_belt',2),r('kit-warehouse','倉庫成品','assembler',{frame:2,plate:2},'kit_warehouse'),
 r('kit-solar','太陽能板成品','assembler',{plate:2,wire:4,circuit:1},'kit_solar',1,4000),r('kit-miner','採掘機成品','assembler',{frame:2,gear:2,motor:1,circuit:1},'kit_miner',1,4000),
 r('kit-furnace','電熔爐成品','assembler',{frame:2,plate:4,wire:2},'kit_furnace',1,4000),r('kit-assembler','組裝機成品','assembler',{frame:3,gear:2,motor:2,circuit:2},'kit_assembler',1,4000),
 r('kit-lab','研究室成品','assembler',{frame:2,circuit:3,wire:4},'kit_lab',1,4000),r('kit-reactor','熱源機組成品','assembler',{frame:4,motor:2,circuit:4},'kit_reactor',1,4000,'thermal'),
 r('kit-exchanger','換熱機成品','assembler',{frame:3,copperPlate:4,gear:2},'kit_exchanger',1,4000,'thermal'),r('kit-cooler','冷卻塔成品','assembler',{frame:2,motor:2,wire:4},'kit_cooler',1,4000,'thermal')
];
export const recipeById=id=>RECIPES.find(r=>r.id===id);
export const STARTER_INVENTORY={plate:20,copperPlate:8,kit_solar:1,kit_belt:12,kit_furnace:1,kit_miner:1};
