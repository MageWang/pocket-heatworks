import {product,productName,drawDeposit,drawMachineMarkers,showLegend} from './map-markers.js?v=0.12.8';
import {recoverStrandedOutputs,sideIngredient,DEFS,ITEMS,RECIPES,kitItem,machineRecipe,copperAt,MAX_SIZE,TECHS,ORDERS,TUTORIAL_STEPS,tutorialSteps,activeOrder,repairChecks,DIRECTIONS,freshState,at,place,remove,tick,advance,claimOrder,orderProgress,recordTutorialAction,unlock,oreAt,coalAt,total,canPlace,validateState,restoreBlueprint} from './engine.js?v=0.12.8';
import {setMachineRecipe,supplyMachine,collectMachine,gatherAt,collectFieldItem,collectDelivery} from './crafting.js?v=0.12.8';
import {svg,hydrateIcons,drawMachine,iconCanvas,itemCanvas,drawCargo,cargoBounds} from './art.js?v=0.12.8';
import {saveGame,loadGame} from './storage.js?v=0.12.8';
import {inputItem,hasInput,hasOutput,edit,undoEdit,previewPlace,placeDevice,previewMove,moveDevice,rotateDevice,removeDevice,suggestDirection,planConnection,connectDevices} from './editor.js?v=0.12.8';
import {dragIntent,movedEnough,moveTarget,navigationSnapshot,samePair} from './gestures.js?v=0.12.8';
import {lineCells,rectangleCells,previewBuildBatch,buildDevices,previewRemoveBatch,removeDevices} from './batch.js?v=0.12.8';
import {SimulationView,beltInputs} from './simulation-view.js?v=0.12.8';
import {createItemLibrary} from './item-library.js?v=0.12.8';
import {contracts,startTrial,gridLoad,newContractState} from './campaign.js?v=0.12.8';
const simulation=new SimulationView();
const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>n>=100000?`${(n/1000).toFixed(1)}K`:n.toLocaleString('en-US',{maximumFractionDigits:d});
const compact=n=>n>=1000000?`${(n/1000000).toFixed(1)}M`:n>=1000?`${(n/1000).toFixed(1)}K`:fmt(n);
let state=freshState(),selected=null,tool=null,direction=0,ghost=null,hover=null,category='all',heatView=false,undo=[],pathPreview=[],storageOK=true,busy=false,toastTimer,hiddenAt=0;
let directionLocked=false,connection=null,connectionPreview=null,dragGhost=null,inspectionKey='';
let navigating=false;
let removing=false,buildStyle='single',batch=null;
let tutorialTarget=null,tutorialUiKey='';
let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('factory-canvas'),ctx=canvas.getContext('2d'),TILE=56;
let camera={x:0,y:0,zoom:1},width=600,height=450,dpr=1,drag=null,pointers=new Map(),pinch=null;
hydrateIcons();
function notify(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3300);}
function openModal(title,html,eyebrow='POCKET HEATWORKS'){if(pointers.size||drag||navigating)abortPointerGesture(true);closeSheet();$('modal').classList.remove('item-library-modal');$('modal-content').onclick=null;$('modal-content').dataset.kind='';$('modal-title').textContent=title;$('modal-eyebrow').textContent=eyebrow;$('modal-content').innerHTML=html;hydrateIcons($('modal-content'));if(!$('modal').open)$('modal').showModal();}
function closeModal(){if(!busy)$('modal').close();}
$('close-modal').onclick=closeModal;
$('modal').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const r=$('modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
function isMobile(){return matchMedia('(max-width:900px)').matches;}
const stock=type=>state.crafting?.inventory[kitItem(type)]||0;
const buildPrice=type=>`成品 ${stock(type)}`;
const itemsText=inv=>Object.entries(inv).filter(([,n])=>n>0).map(([item,n])=>`${ITEMS[item]} ${fmt(n)}`).join('、');
function renderFabrication(b){
 const section=$('machine-manufacturing');section.hidden=!b||!['assembler','furnace','miner','warehouse','belt','lab'].includes(b.type);if(section.hidden)return;
 const key=`${b.id}:${b.type}:${b.recipe||''}:${state.tech.join(',')}`,r=machineRecipe(b),choices=RECIPES.filter(r=>r.machine===b.type);
 if(section.dataset.key!==key){section.dataset.key=key;section.innerHTML=`<div class="machine-output"><h3>可收取產出</h3><div id="machine-cargo" class="machine-cargo"></div><button class="primary-button" data-fabricate="collect">收取產出</button></div><details class="machine-production" ${r?'open':''}><summary>生產配方與投入材料</summary>${choices.length?`<label class="recipe-label">自動生產配方<select id="machine-recipe">${choices.map(c=>`<option value="${c.id}" ${c.id===r.id?'selected':''} ${c.tech&&!state.tech.includes(c.tech)?'disabled':''}>${c.name}${c.tech&&!state.tech.includes(c.tech)?'（待研究）':''}</option>`).join('')}</select></label>`:''}<p class="recipe-note">${r?`${Object.entries(r.inputs).map(([k,n])=>ITEMS[k]+' '+n).join(' ＋ ')||'採集礦點'} → ${ITEMS[r.output]||'物料'} ${r.count} · ${r.time/1000} 秒`:'倉庫與輸送帶儲存的物品皆可直接收取。'}</p>${sideIngredient(b)?`<p class="recipe-note">面朝出料方向時，左側入口可接 ${ITEMS[sideIngredient(b)]}，背面可接全部配方材料。</p>`:''}<p id="machine-input" class="recipe-note"></p>${r&&Object.keys(r.inputs).length?'<button class="secondary-button" data-fabricate="supply">從背包補入配方材料</button>':''}</details><details class="machine-advanced"><summary>其他操作</summary><button class="secondary-button" data-fabricate="withdraw">收回投入材料與產出</button>${b.type==='miner'?'<button class="secondary-button" data-fabricate="gather">手動採集此礦點（不耗電）</button>':''}</details><p class="recipe-note">收取後才能用於製作。未供電仍可補料與收取。</p>`;
 const select=$('machine-recipe');if(select)select.onchange=e=>{const result=setMachineRecipe(state,b.id,e.target.value);if(result.error){notify(result.error);return;}simulation.clear();section.dataset.key='';renderUI();persist();notify('配方已切換，加工進度重置；原有庫存保留');};
 section.onclick=e=>{const action=e.target.closest('[data-fabricate]')?.dataset.fabricate;if(!action)return;const result=action==='gather'?gatherAt(state,b.x,b.y):action==='supply'?supplyMachine(state,b.id):collectMachine(state,b.id,action==='withdraw');if(result.error){notify(result.error);return;}simulation.clear();renderBuildings();renderUI();persist();notify(`${action==='supply'?'已補充':'已收取'} ${result.count} 件物料`);};}
 const cargo=['warehouse','belt'].includes(b.type)?b.inv:b.out,entries=Object.entries(cargo).filter(([,n])=>n>0),cargoKey=JSON.stringify(entries);
 if($('machine-cargo').dataset.key!==cargoKey){$('machine-cargo').dataset.key=cargoKey;$('machine-cargo').innerHTML=entries.map(([id,n])=>`<span><i data-machine-item="${id}"></i>${ITEMS[id]} <b>${fmt(n)}</b></span>`).join('')||'<p class="recipe-note">目前沒有可收取產出</p>';for(const slot of section.querySelectorAll('[data-machine-item]'))slot.append(itemCanvas(slot.dataset.machineItem,28));}
 section.querySelector('[data-fabricate="collect"]').disabled=!entries.length;$('machine-input').textContent=['warehouse','belt'].includes(b.type)?'':`已投入：${itemsText(b.inv)||'尚無材料'}`;
}
const itemLibrary=createItemLibrary({getState:()=>state,root:$('modal-content'),modal:$('modal'),onNotice:notify,
 onChange:(result,kind)=>{if(kind==='collect')simulation.clear();if(result.recovery)undo=[];renderBuildings();renderUI();persist();},
 onPlace:type=>{closeModal();chooseTool(type);},onResearch:()=>{closeModal();showResearch();},onPreferences:()=>renderQuickbuild(),
 onLocate:source=>{closeModal();cancelTool();selected=source.kind==='building'?source.id:at(state,source.x,source.y)?.id||null;camera.x=width/2-(source.x+.5)*TILE*camera.zoom;camera.y=height/2-(source.y+.5)*TILE*camera.zoom;renderInspector();updateHint();if(selected)sheet('inspect');notify(`${source.label} · X ${source.x+1}、Y ${source.y+1}${source.kind==='resource'?' · 可手動採集，不耗電':''}`);}
});
function showWorkshop(tab=null,focus=null){openModal('物品庫','','ITEMS · CRAFT · BUILD');itemLibrary.open({...tab==='inventory'?{group:'all',heldOnly:true}:tab?{group:tab,heldOnly:false}:{heldOnly:false},...focus?{item:'kit_'+focus}:{}});}
$('workshop-button').onclick=()=>showWorkshop();
function closeSheet(){document.querySelectorAll('.mobile-sheet,.orders-only').forEach(el=>el.classList.remove('mobile-sheet','inspect-only','orders-only'));$('sheet-backdrop').hidden=true;$('details-heading').textContent='設備資訊';document.querySelectorAll('[data-mobile]').forEach(el=>el.classList.remove('active'));}
function sheet(which){closeSheet();if(which==='factory')return;if(which==='research'){showResearch();return;}const panel=which==='build'?$('build-panel'):$('details-panel');if(which==='orders'){panel.classList.add('orders-only');$('details-heading').textContent='訂單與獎勵';}if(which==='inspect')panel.classList.add('inspect-only');if(isMobile()||which==='build'){panel.classList.add('mobile-sheet');$('sheet-backdrop').hidden=false;}document.querySelectorAll('[data-mobile]').forEach(el=>el.classList.toggle('active',el.dataset.mobile===which));}
$('sheet-backdrop').onclick=closeSheet;
document.querySelectorAll('[data-close-sheet]').forEach(el=>el.onclick=closeSheet);
document.querySelectorAll('[data-mobile]').forEach(el=>el.onclick=()=>sheet(el.dataset.mobile));

function renderBuildings(){
 const list=$('building-list');list.innerHTML='';
 for(const [id,d]of Object.entries(DEFS)){
  if(category!=='all'&&category!==d.group)continue;
  const locked=d.tech&&!state.tech.includes(d.tech),btn=document.createElement('button');
  btn.className=`building-card${tool===id?' selected':''}${locked?' locked':''}`;btn.dataset.building=id;btn.setAttribute('aria-label',`${d.name}，${locked?'需研究熱能發電':buildPrice(id)}`);btn.setAttribute('aria-pressed',String(tool===id));
  btn.innerHTML=`<span class="building-art"></span><span><span class="building-name">${d.name}</span><span class="building-en">${d.en}</span></span><span class="building-price">${locked?svg('lock'):stock(id)+'<small>成品</small>'}</span>`;
  btn.querySelector('.building-art').append(iconCanvas(id));btn.onclick=()=>{if(locked){showResearch();return;}chooseTool(id);};list.append(btn);
 }
 renderQuickbuild();
}
function renderQuickbuild(){const bar=$('quickbuild');bar.innerHTML='';const favorites=itemLibrary.getFavorites();for(let i=0;i<4;i++){const id=favorites[i],btn=document.createElement('button');btn.className='quickbuild-item'+(tool===id?' active':'');if(id){const d=DEFS[id];btn.dataset.favorite=id;btn.setAttribute('aria-pressed',String(tool===id));btn.setAttribute('aria-label',`${d.name}，${buildPrice(id)}，點選建造或查看配方`);btn.innerHTML=`<span class="quickbuild-art"></span><span>${d.name}</span><small>${buildPrice(id)}</small>`;btn.querySelector('.quickbuild-art').append(itemCanvas(kitItem(id),36));btn.onclick=()=>tool===id?cancelTool():chooseTool(id);}else{btn.setAttribute('aria-label','加入常用設備');btn.innerHTML=`<span class="quickbuild-art">${svg('star')}</span><span>加入常用</span><small>物品庫收藏</small>`;btn.onclick=()=>showWorkshop('equipment');}bar.append(btn);}const all=document.createElement('button');all.className='quickbuild-item quickbuild-all';all.id='all-buildings';all.setAttribute('aria-label','開啟全部設備與配方');all.innerHTML=`<span class="quickbuild-art">${svg('grid')}</span><span>全部</span><small>設備與配方</small>`;all.onclick=()=>showWorkshop('equipment');bar.append(all);}
document.querySelectorAll('[data-category]').forEach(btn=>btn.onclick=()=>{category=btn.dataset.category;document.querySelectorAll('[data-category]').forEach(el=>{el.classList.toggle('active',el===btn);el.setAttribute('aria-selected',String(el===btn));});renderBuildings();});
function chooseTool(id){if(!stock(id)){showWorkshop('equipment',id);return;}if(pointers.size||drag||navigating)abortPointerGesture(true);removing=false;batch=null;buildStyle=id==='belt'?'line':'single';tool=id;selected=null;ghost=null;pathPreview=[];connection=null;connectionPreview=null;directionLocked=false;closeSheet();if(TILE*camera.zoom<48)zoomAt(48/(TILE*camera.zoom));renderBuildings();renderInspector();updateHint();canvas.classList.add('building-mode');notify(`${DEFS[id].name} · ${id==='belt'?'拖曳預覽鋪線，再按建造':'點格子建造；選「拉線建造」可一次放多個'}`);}
function cancelTool(){if(pointers.size||drag||navigating)abortPointerGesture(true);tool=null;removing=false;batch=null;ghost=null;pathPreview=[];connection=null;connectionPreview=null;dragGhost=null;canvas.classList.remove('building-mode');renderBuildings();renderInspector();updateHint();}
function updateHint(){
 const box=$('build-hint');
 if(batch){box.hidden=false;box.textContent=batch.plan.error||`${batch.kind==='remove'?'紅色設備將拆除':'虛線設備將建造'} · 放開後按底部確認`;}
 else if(removing){box.hidden=false;box.textContent='拆除模式 · 點設備或拖曳框選，再按底部確認；雙指操作鏡頭';}
 else if(connection){box.hidden=false;box.textContent=connectionPreview?.error||`連線模式 · ${connectionPreview?`${connectionPreview.count} 格 / ${connectionPreview.count+' 個輸送帶成品'}，點選或放開即鋪設`:'點選目的設備或空格，自動鋪設輸送帶'}`;}
 else if(dragGhost){
   box.hidden=false;
   const device=state.buildings.find(b=>b.id===dragGhost.id);
   const hint=dragGhost.error|| (dragGhost.unchanged?'拖到其他格':dragGhost.replaces?'放開替換輸送帶':'放開即可搬移');
   box.textContent=device?`${DEFS[device.type].name} · ${hint}`:hint;
   box.classList.toggle('above-drop',camera.y+(dragGhost.y+.5)*TILE*camera.zoom>height/2);
 }
 else if(tool){box.hidden=false;box.textContent=`${DEFS[tool].name} · ${buildPrice(tool)} · ${buildStyle==='line'?'拖曳預覽，再按底部建造':'點格子即建造'} · 可撤銷`;}
 else box.hidden=true;
 canvas.classList.toggle('building-mode',!!tool||!!connection||removing);canvas.classList.toggle('removing-mode',removing);
 for(const[id,active]of[['browse-tool',!tool&&!connection&&!removing],['build-tool',!!tool],['remove-tool',removing]]){$(id).classList.toggle('selected',active);$(id).setAttribute('aria-pressed',String(active));}
 $('direction-label').textContent='朝'+['東','南','西','北'][direction];$('quickbuild-instruction').textContent=removing?'點選或框選設備，預覽後確認拆除':tool?'選單點或拉線建造；批次放置前先確認':connection?'點選目的設備或空格；取消連線可回到瀏覽':'拖空地平移，拖設備搬移，點設備後可選連線';
}
function finishEdit(r,action,details={}){if(r.error){notify(r.error);return false;}simulation.clear();if(r.entry)undo.push(r.entry);const advanced=action&&recordTutorialAction(state,action,{entry:r.entry,...details});renderUI();updateHint();persist();notify(advanced?state.tutorial.step===TUTORIAL_STEPS.length?'基本操作教學完成！點教學標籤領獎':`教學進度 ${state.tutorial.step} / ${TUTORIAL_STEPS.length} · 下一步：${tutorialSteps(state)[state.tutorial.step].title}`:`${r.entry?.label||'操作'}完成 · 可撤銷`);return true;}
function confirmBuild(tile=ghost){if(!tile||!tool)return;const dir=directionLocked?direction:suggestDirection(state,tool,tile.x,tile.y,direction),r=placeDevice(state,tool,tile.x,tile.y,dir);if(finishEdit(r,'build')){selected=null;ghost=null;renderInspector();}}
function rotate(){
 if(dragGhost)return;
 if(tool){direction=(direction+1)%4;directionLocked=true;if(batch?.kind==='build'){batch.dir=direction;renderInspector();}updateHint();return;}
 if(selected)finishEdit(rotateDevice(state,selected),'rotate');
}
$('browse-tool').onclick=()=>{selected=null;cancelTool();};$('quick-rotate').onclick=rotate;
$('cancel-connection').onclick=()=>{cancelTool();notify('已取消連線，可拖空地平移');};
$('build-tool').onclick=()=>{if(pointers.size||drag||navigating)abortPointerGesture(true);selected=null;cancelTool();showWorkshop('equipment');};
$('remove-tool').onclick=()=>{if(pointers.size||drag||navigating)abortPointerGesture(true);const wasRemoving=removing;selected=null;cancelTool();removing=!wasRemoving;closeSheet();renderInspector();updateHint();if(removing)notify('拆除模式：點設備或拖曳框選，確認後才會拆除');};
for(const[id,style]of[['build-single','single'],['build-line','line']])$(id).onclick=()=>{if(pointers.size||drag||navigating)abortPointerGesture(true);batch=null;buildStyle=style;renderInspector();updateHint();};
$('batch-cancel').onclick=()=>{if(pointers.size||drag||navigating)abortPointerGesture(true);batch=null;renderInspector();updateHint();};
$('batch-confirm').onclick=()=>{if(!batch?.ready||pointers.size||drag||navigating)return;refreshBatch();if(batch.plan.error){renderInspector();updateHint();return;}const pending=batch,r=pending.kind==='remove'?removeDevices(state,pending.ids):buildDevices(state,pending.type,pending.cells,pending.dir);if(!r.error)batch=null;finishEdit(r,pending.kind);renderInspector();};
function renderUI(){
 baseRevision++;
 const m=state.metrics||freshState().metrics;
 $('bag-total').innerHTML=`${compact(total(state.crafting.inventory))}<span> 件</span>`;$('research').innerHTML=`${compact(state.crafting.inventory.researchData||0)}<span> 份</span>`;
 $('power').innerHTML=`${fmt(m.power,1)} <span>/ ${fmt(m.demand,1)}</span>`;$('power-tag').textContent=m.power===0?'未供電':m.supply<.99?'供電不足':'供電充足';$('power-tag').style.color=m.supply<.99?'#e9b694':'';
 $('shipped').innerHTML=`${fmt(state.stats.shipped)} <small>零件</small>`;$('surplus').innerHTML=`${fmt(m.surplus,1)} <small>/ 秒</small>`;$('efficiency').innerHTML=`${Math.round(m.supply*100)}<small>%</small>`;$('efficiency-note').textContent=m.power===0?'目前未供電：設備可配置，生產已停止':m.supply<.99?'增設太陽能板或換熱機':'供電正常，持續生產';
 $('map-size').textContent=`${state.size} × ${state.size}`;$('map-clock').textContent=`${String(Math.floor(state.seconds/60)).padStart(2,'0')}:${String(state.seconds%60).padStart(2,'0')}`;
 $('top-region').textContent=state.tech.includes('final')?'供電站已啟動':state.size===32?'大型工業平台':state.size===12?'第三平台':state.size===10?'第二平台':'第一平台';
 $('simulation-label').textContent=state.paused?'已暫停':'運行中';$('pause-button').innerHTML=svg(state.paused?'play':'pause');$('pause-button').setAttribute('aria-label',state.paused?'繼續模擬':'暫停模擬');$('speed-button').textContent=state.speed+'×';
 const warnings=state.buildings.filter(b=>['出口堵塞','缺少電力','供電不足','換熱能力不足','安全降載'].includes(b.status));
 $('status-text').textContent=state.paused?'模擬已暫停，可安心調整布局':warnings.length?`${warnings.length} 台設備需要留意 · 點選查看`:'產線自動運作中';
 const next=TECHS.find(t=>!state.tech.includes(t.id));$('next-tech').textContent=next?.name||'小島再次亮起';$('next-tech-note').textContent=next?.id==='thermal'?'更強的能源，更多的可能。':next?.desc||'供電站已啟動，繼續打造理想工廠。';$('next-tech-cost').textContent=next?itemsText(next.inputs):'已完成';
 const order=activeOrder(state),progress=orderProgress(state);
 renderContract(order);
 if(order){const n=progress.value,done=progress.done;$('order-number').textContent=`${String(state.order+1).padStart(2,'0')} / 10`;$('order-title').textContent=order.name;$('order-desc').textContent=order.desc;$('order-unit').textContent=order.kind==='contract'?'驗收項目':order.kind==='tutorial'?'基本操作':order.kind==='minerCrafted'?'製造採掘機成品':order.kind==='shipped'?'零件交付':order.kind==='labResearch'?'研究產出':'電力累積';$('order-progress').innerHTML=`${fmt(Math.min(n,order.goal))} <span>/ ${fmt(order.goal)}</span>`;$('order-fill').style.width=Math.min(100,n/order.goal*100)+'%';$('order-reward').textContent=itemsText(order.rewards);$('claim-order').disabled=!done;$('claim-order').textContent=done?'領取訂單獎勵':order.kind==='tutorial'?'請完成基本操作教學':'生產進行中';$('order-badge').hidden=!done;}
 else{$('order-number').textContent='10 / 10';$('order-title').textContent='所有訂單已完成';$('order-desc').textContent='研究區域供電站，完成小島的復甦工程。';$('order-progress').textContent='完成';$('order-fill').style.width='100%';$('claim-order').disabled=true;$('claim-order').textContent='感謝你的工程傑作';$('order-badge').hidden=true;}
 $('order-action').hidden=!['minerCrafted','contract'].includes(order?.kind)||progress.done;
 $('order-action').textContent=order?.kind==='contract'?(order.tool==='start'?(state.campaign.running?'負載測試中':'開始 60 秒負載測試'):order.tool==='research'?'開啟熱能研究':'查看'+ITEMS[order.tool]):'製作採掘機（含前置零件）';
 $('order-action').disabled=!!state.campaign?.running;const currentOrder=activeOrder(state),done=progress.done;$('order-chip').classList.toggle('ready',!!done);$('order-chip-label').textContent=currentOrder?done?'訂單完成 · 領獎':`${currentOrder.kind==='contract'?currentOrder.short:currentOrder.kind==='tutorial'?'教學':currentOrder.kind==='minerCrafted'?'採掘機':currentOrder.kind==='shipped'?'零件':currentOrder.kind==='labResearch'?'研究':'電力'} ${fmt(Math.min(progress.value,currentOrder.goal))} / ${fmt(currentOrder.goal)}`:'所有訂單完成';$('order-chip').setAttribute('aria-label',done?'領取已完成訂單的獎勵':'查看當前訂單進度');
 const last=undo.at(-1);$('undo-action').disabled=!last;$('undo-label').textContent=last?`撤銷${last.label}`:'撤銷';$('undo-action').title=last?`撤銷${last.label}`:'尚無可撤銷操作';$('undo-action').setAttribute('aria-label',$('undo-action').title);renderInspector();
 if($('modal').open&&$('modal-content').dataset.kind==='research')updateResearchButtons();if($('modal').open&&$('modal-content').dataset.kind==='library')itemLibrary.refresh();renderTutorial();
}
$('claim-order').onclick=()=>{const r=claimOrder(state);if(r.error){notify(r.error);return;}notify(`訂單完成！獲得 ${itemsText(r.order.rewards)}`);renderBuildings();renderUI();persist();
 if(r.order.tool==='start')openModal('港區恢復供電',`<p>你的工廠通過了 8、16、24 電的三段驗收，同時維持零件出貨與研究。港區工程已完成。</p><p>接下來可研究區域供電站，或擴建工業平台。</p>`,'港區併網');};
function renderContract(order){
 const route=$('port-route');
 route.hidden=!state.campaign;
 if(state.campaign && route.dataset.stage!==String(state.order)){
   route.dataset.stage=String(state.order);
   const stages=[ORDERS[0],ORDERS[1],...contracts];
   $('port-stages').innerHTML=stages.map((stage,index)=>{
     const status=index<state.order?'✓ ':index===state.order?'進行中 · ':'';
     return `<li ${index===state.order?'aria-current="step"':''}>${status}${stage.name}</li>`;
   }).join('');
 }
 const panel=$('contract-panel');
 panel.hidden=order?.kind!=='contract';
 if(panel.hidden)return;
 const c=state.campaign;
 const status=c.running?`第 ${(c.counts.passed||0)+1} 段 · 港區負載 ${gridLoad(state)} 電 · ${c.elapsed}/20 秒 · 交付 ${c.parts}/3 · 研究 ${c.data}/2`:c.feedback;
 panel.innerHTML=order.objectives.map(obj=>`<div><span>${obj.label}</span><b>${fmt(c.counts[obj.key]||0)} / ${obj.target}</b></div>`).join('')+(status?`<p>${esc(status)}</p>`:'');
}
$('order-action').onclick=()=>{
 const order=activeOrder(state);
 if(order?.kind!=='contract'){showWorkshop('equipment','miner');return;}
 if(order.tool==='research'){showResearch();return;}
 if(order.tool==='start'){if(startTrial(state)){renderUI();persist();notify(state.paused?'測試已就緒，按繼續後開始送電':'已送電，點訂單查看各段驗收');}return;}
 openModal('物品庫','','物品與配方');itemLibrary.open({item:order.tool});
};$('inventory-button').onclick=()=>showWorkshop('inventory');
$('order-chip').onclick=()=>{if(orderProgress(state).done)$('claim-order').click();else sheet('orders');};
function tutorialCell(step,practice){
 if(state.tutorial?.mode==='repair')return step===0?{x:0,y:0}:step===2?{x:3,y:2}:step===3?{x:4,y:2}:step>=4?step===4&&at(state,5,2)?.type!=='assembler'?{x:5,y:2}:{x:8,y:2}:practice?{x:practice.x,y:practice.y}:null;
 const empty=p=>p.x>=0&&p.y>=0&&p.x<state.size&&p.y<state.size&&!at(state,p.x,p.y)&&!(p.x===8&&p.y===2);
 if(step===0){const candidates=[{x:4,y:4},{x:3,y:4},{x:5,y:4}];for(let y=3;y<state.size;y++)for(let x=0;x<state.size;x++)candidates.push({x,y});return candidates.find(p=>empty(p)&&!oreAt(p.x,p.y)&&!coalAt(p.x,p.y))||null;}
 if(!practice)return null;
 if(step===1)return [{x:practice.x,y:practice.y+1},{x:practice.x+1,y:practice.y},{x:practice.x-1,y:practice.y},{x:practice.x,y:practice.y-1}].find(empty)||null;
 if(step===4){const candidates=[];for(let y=0;y<state.size;y++)for(let x=0;x<state.size;x++)if(empty({x,y}))candidates.push({x,y});candidates.sort((a,b)=>(Math.abs(a.x-practice.x)+Math.abs(a.y-practice.y))-(Math.abs(b.x-practice.x)+Math.abs(b.y-practice.y)));return candidates.find(p=>{const plan=planConnection(state,practice.id,p);return !plan.error&&plan.count>0;})||null;}
 return {x:practice.x,y:practice.y};
}
function renderTutorial(){
 const active=state.order===0,p=orderProgress(state),step=state.tutorial?.step||0,steps=tutorialSteps(state),definition=steps[step],repair=state.tutorial?.mode==='repair',practice=state.buildings.find(b=>b.id===state.tutorial?.practiceId);
 $('tutorial-guide').hidden=!active;$('tutorial-checklist').hidden=!active;$('canvas-wrap').classList.toggle('tutorial-active',active);document.querySelectorAll('.tutorial-focus').forEach(el=>el.classList.remove('tutorial-focus'));tutorialTarget=active&&!p.done?tutorialCell(step,practice):null;
 if(!tutorialTarget)$('tutorial-guide').classList.remove('below-goal');
 if(!active){tutorialUiKey='';return;}
 let hint=p.done?repair?'產線已恢復並交付 3 件零件，領獎後即可研究熱能發電。':'六種基本操作已完成，領獎後即可研究熱能發電。':definition.hint;
 if(repair&&!p.done){if(step===2&&!practice)hint='電熔爐已拆除，請在標記位置重建一台朝東的電熔爐。';else if(step===2&&practice.x===3&&practice.y===2&&practice.dir!==0)hint='電熔爐已在正確位置，按「旋轉」直到朝東出料。';if(step===3&&practice?.type!=='belt')hint='請在標記位置補一格朝東的輸送帶。';if(step===4&&practice?.type!=='assembler')hint='請先在標記位置補回朝東的組裝機，再連到出貨站。';if(step===5)hint+=`（已交付 ${Math.min(3,Math.max(0,state.stats.shipped-state.tutorial.shippingBaseline))} / 3）`;}
 if(tutorialTarget&&!p.done&&(!repair?[0,1,4].includes(step):step!==5))hint+=`（X ${tutorialTarget.x+1}，Y ${tutorialTarget.y+1}）`;
 const uiKey=`${state.tutorial.mode}:${step}:${state.tutorial.practiceId}:${hint}:${repair?repairChecks(state).join(','):''}`;
 if(uiKey!==tutorialUiKey){tutorialUiKey=uiKey;$('tutorial-title').textContent=p.done?repair?'第一條產線恢復運作':'基本操作完成':`教學 ${step+1} / ${steps.length} · ${definition.title}`;$('tutorial-hint').textContent=hint;$('tutorial-action').textContent=p.done?'領取獎勵':definition.button;const checks=repair?[...repairChecks(state),p.done]:steps.map((_,i)=>i<step);$('tutorial-checklist').innerHTML=steps.map((s,i)=>`<li class="${checks[i]?'done':i===step?'current':''}" ${i===step?'aria-current="step"':''}><span>${checks[i]?'✓':i+1}</span>${s.title}</li>`).join('');}
 const selector=repair?step===1?'[data-context=remove]':step===2&&practice?.x===3&&practice?.y===2||step===3?'[data-context=rotate]':step===4?'[data-context=connect]':step===5&&state.paused?'#pause-button':null:step===2?'[data-context=rotate]':step===3?undo.length?'#undo-action':'[data-context=rotate]':step===4?'[data-context=connect]':step===5?'[data-context=remove]':null;if(selector){const control=selector.startsWith('[data-context')&&selected!==practice?.id?$('tutorial-action'):document.querySelector(selector);control?.classList.add('tutorial-focus');}
}
$('tutorial-action').onclick=()=>{
 if(busy)return;if(orderProgress(state).done){$('claim-order').click();return;}
 const step=state.tutorial.step,practice=state.buildings.find(b=>b.id===state.tutorial.practiceId),target=tutorialTarget;
 if(state.tutorial.mode==='repair'&&(step===0||step===2&&!practice||step===3&&practice?.type!=='belt'||step===4&&practice?.type!=='assembler')){chooseTool(step===0?'solar':step===2?'furnace':step===3?'belt':'assembler');direction=0;directionLocked=true;buildStyle='single';renderInspector();updateHint();}else if(state.tutorial.mode!=='repair'&&step===0)chooseTool('warehouse');else{cancelTool();selected=practice?.id??null;closeSheet();renderInspector();updateHint();}
 const focus=practice||target;if(focus){camera.x=width/2-(focus.x+.5)*TILE*camera.zoom;camera.y=Math.min(height-64,Math.max(156,height*.65))-(focus.y+.5)*TILE*camera.zoom;}
 renderTutorial();
};
function renderInspector(){
 const area=$('inspector-content'),b=state.buildings.find(b=>b.id===selected),t=b?.type||tool;
 const output=b&&product(b);
 $('context-details-label').textContent=b&&['assembler','furnace'].includes(b.type)?'配方':'更多';$('context-actions').hidden=!b||!!batch||!!connection;
 $('quickbuild').hidden=!!b||!!tool||removing||!!batch||!!connection;$('build-actions').hidden=!tool||!!batch;$('batch-actions').hidden=!batch;$('remove-instructions').hidden=!removing||!!batch;$('connection-actions').hidden=!connection;
 $('editor-dock').dataset.mode=batch?'batch':removing?'remove':connection?'connect':b?'device':tool?'build':'browse';$('context-title').textContent=removing?'拆除模式':connection?`連線模式 · ${DEFS[b?.type]?.name||'設備'}`:b?`${DEFS[t].name} · ${b.status}`:tool?`建造${DEFS[t].name}`:'快捷建造';$('context-status').textContent=removing?'點選或框選 · 雙指移動畫面':connection?'點目的地鋪線 · 瀏覽可取消':output?'產物 · '+productName(output):b?'直接拖移 · 按連線接產線':tool?`${buildPrice(t)} · ${buildStyle==='line'?'拖曳預覽，再確認':'點格子立即放置'}`:'拖空地平移 · 拖設備搬移';
 $('build-single').setAttribute('aria-pressed',String(buildStyle==='single'));$('build-line').setAttribute('aria-pressed',String(buildStyle==='line'));renderBatch();
 if(b){document.querySelector('[data-context=collect]').hidden=!total(['belt','warehouse'].includes(b.type)?b.inv:b.out);document.querySelector('[data-context=connect]').hidden=!hasOutput(b);document.querySelector('[data-context=rotate]').disabled=!hasInput(b)&&!hasOutput(b);}
 const key=b?`device:${b.id}:${t}`:tool?`tool:${tool}`:'empty';
 if(key!==inspectionKey){
  inspectionKey=key;
  if(!t)area.innerHTML=`<div class="inspector-empty"><span>${svg('cursor')}</span><p>拖空地平移，拖設備搬移<br>選設備，按連線，再點目的地</p><small>建造與鋪線完成後，都能撤銷。</small></div>`;
  else{const d=DEFS[t];area.innerHTML=`<div class="device-heading"><span class="building-art"></span><div><h3>${d.name}</h3><p>${d.en}</p></div></div><p class="device-description">${d.desc}</p>${b?`<div class="device-status" id="device-status"></div><dl class="device-stats"><div><dt>平台位置</dt><dd id="device-position"></dd></div><div><dt>出料朝向</dt><dd id="device-direction"></dd></div><div><dt>${t==='reactor'?'熱負載':t==='cooler'?'實際排熱':t==='exchanger'||t==='solar'?'發電量':'額定用電'}</dt><dd id="device-rate"></dd></div><div><dt>設備庫存</dt><dd id="device-inventory"></dd></div></dl><div class="device-actions"><button data-device="rotate">${svg('rotate')}旋轉</button><button data-device="copy">${svg('package')}複製</button><button data-device="connect">${svg('connect')}連線</button><button data-device="remove" class="danger">${svg('trash')}拆除 <span id="device-refund"></span></button></div>${t==='warehouse'?'<button class="build-action" data-device="recover" hidden></button>':''}`:`<dl class="device-stats"><div><dt>設備成品</dt><dd>${stock(t)} 個</dd></div><div><dt>用電需求</dt><dd>${d.power} / 秒</dd></div></dl><div class="device-status">點格子立即放置，可連續建造。可直接替換輸送帶。</div>`}`;area.querySelector('.building-art').append(iconCanvas(t));}
 }
 if(b){const d=DEFS[t],inventory=[...Object.entries(b.inv),...Object.entries(b.out)].filter(([,n])=>n>0).map(([i,n])=>`${ITEMS[i]} ${n}`).join('、')||'暫無物料';$('device-status').textContent=b.status;$('device-position').textContent=`${b.x+1}, ${b.y+1}`;$('device-direction').textContent=['東','南','西','北'][b.dir];$('device-rate').textContent=`${fmt(t==='reactor'?b.heat:['cooler','exchanger','solar'].includes(t)?b.rate:d.power,1)}${t==='reactor'?' / 160':' / 秒'}`;$('device-inventory').textContent=inventory;$('device-refund').textContent='收回成品';area.querySelector('[data-device=connect]').hidden=!hasOutput(b);const recover=area.querySelector('[data-device=recover]');if(recover){recover.hidden=!total(state.recovery);recover.textContent=`領取回收物料 ${total(state.recovery)} 件`;}}
 renderFabrication(b);
}
function operateSelected(action){
 const b=state.buildings.find(b=>b.id===selected);if(!b)return;
 if(action==='collect'){const r=collectMachine(state,b.id);if(r.error){notify(r.error);return;}simulation.clear();renderBuildings();renderUI();persist();notify(`已收取 ${r.count} 件物料`);return;}
 if(action==='rotate'){tool=null;rotate();}
 if(action==='copy'){const{type,dir}=b;chooseTool(type);direction=dir;directionLocked=true;updateHint();}
 if(action==='connect'){if(!hasOutput(b))return;if(pointers.size||drag||navigating)abortPointerGesture(true);selected=b.id;tool=null;removing=false;batch=null;ghost=null;pathPreview=[];connection={sourceId:b.id};connectionPreview=null;closeSheet();renderBuildings();renderInspector();updateHint();notify('連線模式：點選目的設備或空格，自動鋪設輸送帶');}
 if(action==='remove'){const r=removeDevice(state,b.id);if(r.error){notify(r.error);return;}selected=null;closeSheet();finishEdit(r,'remove');}
 if(action==='details'){if(isMobile())sheet('inspect');else $('inspector').scrollIntoView({block:'nearest',behavior:motion?'smooth':'instant'});}
 if(action==='recover'&&b.type==='warehouse'){let room=200-total(b.inv),count=0;for(const[k,n]of Object.entries(state.recovery)){const q=Math.min(room,n);b.inv[k]=(b.inv[k]||0)+q;state.recovery[k]-=q;room-=q;count+=q;}if(count)undo=[];renderUI();persist();notify(count?`已領回 ${count} 件物料，從此建立新的撤銷紀錄`:'倉庫已滿');}
}
$('inspector-content').addEventListener('click',e=>{const btn=e.target.closest('[data-device]');if(btn)operateSelected(btn.dataset.device);});$('context-actions').addEventListener('click',e=>{const btn=e.target.closest('[data-context]');if(btn)operateSelected(btn.dataset.context);});
function showResearch(){
 openModal('讓工廠繼續進化',`<p class="modal-lead">研究新技術，為下一次擴建做好準備。</p><div class="tech-list">${TECHS.map(t=>`<div class="tech-card ${state.tech.includes(t.id)?'tech-done':''}" data-tech-card="${t.id}"><div class="tech-top"><div><h3>${t.name}</h3><span class="eyebrow">${t.en}</span></div><span class="tech-cost">${itemsText(t.inputs)}</span></div><p>${t.desc}</p><button class="primary-button" data-tech="${t.id}"></button></div>`).join('')}</div>`,'RESEARCH & DEVELOPMENT');
 $('modal-content').dataset.kind='research';updateResearchButtons();
 document.querySelectorAll('[data-tech]').forEach(btn=>btn.onclick=()=>{const r=unlock(state,btn.dataset.tech);if(r.error){notify(r.error);return;}renderBuildings();renderUI();persist();notify(`${r.tech.name}研究完成`);if(r.tech.id==='final'){showWin();return;}showResearch();});
}
function updateResearchButtons(){for(const btn of document.querySelectorAll('[data-tech]')){const t=TECHS.find(t=>t.id===btn.dataset.tech),done=state.tech.includes(t.id),prereq=t.requires&&!state.tech.includes(t.requires),final=t.id==='final'&&(!state.tech.includes('hotcore')||state.stats.shipped<100),afford=Object.entries(t.inputs).every(([item,n])=>(state.crafting.inventory[item]||0)>=n);const port=t.id==='final'&&state.campaign&&state.order<10;btn.disabled=done||prereq||port||final||!afford;btn.textContent=done?'已完成研究':prereq?'需要前置科技':port?'先完成港區併網驗收':final?'需要高效熱源與出貨 100 零件':!afford?'研究材料不足':'開始研究';}}
$('open-research').onclick=showResearch;$('region-button').onclick=showResearch;
function showWin(){openModal('小島，再次亮起。',`<p class="modal-lead">區域供電站正式啟動。你的工廠，讓這座島重新開始。</p><div class="offline-grid"><div><span>累計出貨</span><strong>${fmt(state.stats.shipped)} 件</strong></div><div><span>熱能發電</span><strong>${fmt(state.stats.thermalPower)} E</strong></div></div><p>你已完成 MVP Demo 的主要目標。工廠仍會持續運轉，你可以繼續最佳化產線、調整熱能模組，或保存一份滿意的布局。</p><button class="primary-button" id="continue-game">繼續建造</button>`,'ISLAND POWER RESTORED');$('modal-content').dataset.kind='win';$('continue-game').onclick=closeModal;}
function showHelp(welcome=false){
 openModal('三個操作，開始建造',`<div class="welcome-grid"><div>${svg('build')}<b>選設備，點格子</b><p>立即建造，可連續放置<br>放到輸送帶上會自動替換</p></div><div>${svg('connect')}<b>選設備，按連線</b><p>再點目的地即接通<br>遊戲自動處理轉角與入口</p></div><div>${svg('undo')}<b>做錯，直接撤銷</b><p>底部顯示可撤銷動作<br>整批建造與拆除一次復原</p></div></div><h3>調整設備</h3><p>直接拖設備到亮框內，放開就能搬移。紅色叉號表示無法放置。拖回原格可取消，搬完也可撤銷。底部可旋轉與連線，設備詳情中可複製；底部可直接按「拆除」；「更多」可展開庫存與產能。連線需先選設備，再按底部「連線」，最後點目的設備或空格；完成後自動回到瀏覽。</p><h3>製造零件與設備</h3><p>新遊戲使用設備成品建造，右上角「物品」開啟格狀物品庫，可依原料、零件、設備分類，或搜尋名稱與用途。點一個物品查看背包可用與場上待收數量；製作只使用背包物品。缺料時按「找缺料」，可收取產線、倉庫、交付站與回收庫，或定位與手採礦點。設備詳情可加入四格常用快捷列；零庫存與待研究物品也能查看。可選製作 1、5、10 份，每份產量會清楚列出。先由鐵板製作齒輪與機架，由銅板製作銅線，再組合電路、馬達及設備成品。材料不足時，點機器或倉庫的「更多／配方」收取物料；銅礦在 X 7、Y 6。組裝機與電熔爐可選生產配方，手動補料或由輸送帶進料。成品能沿輸送帶送入倉庫，收取後再放置。工作台手工製作不耗電，機器自動製作需要供電。初始只提供有限啟動物資，擴建需繼續生產。所有存檔皆使用物品。工作台可一次合成前置零件；製作採掘機從金屬板起算需 17 鐵板、2 銅板。可直接點場上物料收取，空礦點可手採；採掘機面板也可手動採集。</p><h3>物流排隊</h3><p>每個小物品圖示代表 1 件物料，圖案與物品庫一致。輸送帶塞滿時，整條路線上的物料以一致間距連續排列，轉角也沿帶面排隊。物料停止與排隊表示前方正在等待收料。可檢查前方設備的庫存、方向與配方。</p><h3>開始研究與熱能</h3><p>新開局沒有電源，產線也有待修復的配置。跟著教學卡建造電源、拆掉擋路倉庫、搬回電熔爐、修正輸送帶朝向，再把組裝機接到出貨站。實際交付 3 件零件後才可領獎、研究熱能發電。撤銷可修正操作失誤；撤回必要修復時，教學會回到對應步驟。舊存檔保留原有教學與布局。研究室將工業零件加工為研究資料，點擊產出的資料收進背包，再搭配其他物品完成研究。選組裝機、按「連線」、再點研究室即可自動鋪線。</p><div class="thermal-diagram"><div>冷卻塔</div><div>換熱機</div><div>換熱機</div><div>熱源機組</div></div><p>燃料礦點位於平台左下方。熱源與換熱機、換熱機與冷卻塔都需要正交相鄰；過熱會自動降載。</p><h3>手勢與備份</h3><p>瀏覽時拖空地平移，拖設備搬移，輕點設備可選取；連線需先選設備並按「連線」，再點目的地，也可在連線模式拖曳到終點。只有連線模式顯示放大的金色出料口與藍色進料口。雙指拖曳平移畫面，捏合縮放。拖動設備時鏡頭固定。第二根手指加入會取消未完成的搬移或鋪線，所有手指離開後才能重新操作。選設備後可切換「單點建造」或「拉線建造」。拉線拖曳先預覽數量與成品需求，再按「建造 N 個」；輸送帶也會先預覽再確認。底部「拆除」可輕點選一個或拖曳框選多個，確認設備成品與回收物料後按「拆除 N 個」。紅色選區與虛線建築在確認前都不會改變工廠；「取消選區」可重新選擇，「瀏覽」退出模式。整批操作可一次撤銷。桌面保留滑鼠中鍵或 Alt 加拖曳平移；R 旋轉、Ctrl／⌘ Z 撤銷、Esc 取消、空白鍵暫停。</p><p>設備在未供電時仍可建造、搬移、旋轉與拆除；沒電會停止需要電力的生產，庫存和進度保留。可拆除最後一片太陽能板，補回電源後繼續運轉。輸送帶與倉庫不耗電。本機自動存檔，離線最多 8 小時。撤銷保留後續產出的物料；拆除收回的設備成品若已用掉，需補回成品才能撤銷。領取回收物料、還原布局、匯入或重開遊戲會開始新的撤銷紀錄。</p><button class="primary-button" id="start-game">回到工廠</button>`,'REPAIR THE FACTORY · VERSION 0.12.8');
 $('modal-content').dataset.kind='help';$('start-game').onclick=()=>{closeModal();try{localStorage.setItem('heatworks-welcomed','1');}catch{}};
}
$('help-button').onclick=()=>showHelp();
function showSettings(){
 openModal('工廠設定與存檔',`<p>進度儲存在這個瀏覽器中。清除網站資料或更換裝置前，請先匯出備份。</p><p class="settings-note ${!storageOK?'storage-warning':''}" id="storage-status">${storageOK?'自動存檔已啟用，每 15 秒及重要操作後儲存。':'目前無法寫入本機儲存，請立即匯出備份。'}</p><div class="settings-actions"><button class="secondary-button" id="export-save">匯出存檔 JSON</button><button class="secondary-button" id="import-save">匯入存檔</button><button class="secondary-button" id="save-blueprint">儲存目前布局</button><button class="secondary-button" id="restore-blueprint" ${!state.blueprint?'disabled':''}>還原已儲存布局</button></div><p class="settings-note">布局保存設備、方向與配方，還原會按設備差額結算成品，設備中的物料進入回收庫，可在倉庫領回。背包、科技與訂單進度不會回溯。</p><label class="modal-controls"><input type="checkbox" id="motion-toggle" ${motion?'checked':''}>降低動畫效果</label><div class="settings-actions">${!state.campaign?'<button class="secondary-button" id="join-campaign">沿用工廠參加港區工程</button>':''}<button class="secondary-button danger" id="reset-game">重新開始 Demo</button></div><p class="settings-note">目前版本：0.12.8 · 十種設備、六項研究、十筆訂單、19 份製造配方。MVP 使用本機存檔，尚未加入雲端同步與音效。</p>`,'SETTINGS & BACKUP');
 $('modal-content').dataset.kind='settings';$('motion-toggle').checked=!motion;$('motion-toggle').onchange=e=>{motion=!e.target.checked;};const help=document.createElement('button');help.className='secondary-button';help.textContent='查看操作說明';help.onclick=()=>showHelp();$('modal-content').append(help);const benchmark=document.createElement('a');benchmark.href='./benchmark.html?v=0.12.8';benchmark.className='secondary-button benchmark-link';benchmark.textContent='開啟物件倍增測試';$('modal-content').append(benchmark);
 $('export-save').onclick=exportSave;$('import-save').onclick=()=>$('import-file').click();
 $('save-blueprint').onclick=()=>{state.blueprint=state.buildings.map(({type,x,y,dir,recipe})=>({type,x,y,dir,...(recipe?{recipe}:{})}));persist();notify('目前布局已儲存');showSettings();};
 $('restore-blueprint').onclick=()=>{const r=restoreBlueprint(state,state.blueprint);if(r.error){notify(r.error);return;}simulation.clear();undo=[];selected=null;cancelTool();renderUI();persist();closeModal();notify('布局已還原，庫存物料已送往回收庫');};
 if($('join-campaign'))$('join-campaign').onclick=()=>{
   openModal('參加港區工程','<p>沿用目前的設備、背包與科技。現有訂單將換成港區工程，已完成基本教學與採掘機任務的工廠從銅礦支線開始。</p><button class="primary-button" id="confirm-campaign">參加工程</button>');
   $('confirm-campaign').onclick=()=>{state.order=Math.min(state.order,2);state.campaign=newContractState();closeModal();renderUI();persist();sheet('orders');};
 };
 $('reset-game').onclick=()=>{openModal('重新開始工廠',`<p>目前進度會被新的待修復工廠取代。你可以先匯出存檔，之後再匯入繼續。</p><div class="settings-actions"><button class="secondary-button" id="export-before-reset">先匯出備份</button><button class="secondary-button danger" id="confirm-reset">確認重新開始</button></div>`,'NEW FACTORY');$('modal-content').dataset.kind='reset';$('export-before-reset').onclick=exportSave;$('confirm-reset').onclick=async()=>{state=freshState();simulation.reset();undo=[];selected=null;cancelTool();renderBuildings();renderUI();fitCamera();await persist();closeModal();notify('待修復工廠已準備好');};};
}
$('settings-button').onclick=showSettings;
function exportSave(){const copy=structuredClone(state);copy.savedAt=Date.now();const blob=new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}),a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=`pocket-heatworks-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('存檔已匯出');}
$('import-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1000000){notify('存檔大小超過限制');return;}try{const imported=validateState(JSON.parse(await f.text()));
 const returned=itemsText(recoverStrandedOutputs(imported));
 const recoveryNote=returned?`<p>進料輸送帶上殘留的成品將退回背包（${returned}）。</p>`:'';
 openModal('匯入這座工廠',`<p>將以備份中的 ${imported.buildings.length} 台設備與 ${fmt(total(imported.crafting.inventory))} 件背包物品 取代目前工廠。建議先匯出目前進度。</p>${recoveryNote}<div class="settings-actions"><button class="secondary-button" id="backup-before-import">先匯出目前存檔</button><button class="primary-button" id="confirm-import" style="margin:0">確認匯入</button></div>`,'IMPORT FACTORY');$('modal-content').dataset.kind='import';$('backup-before-import').onclick=exportSave;$('confirm-import').onclick=async()=>{state=imported;simulation.reset();state.savedAt=Date.now();undo=[];selected=null;cancelTool();renderBuildings();renderUI();fitCamera();await persist();closeModal();notify(returned?`存檔已匯入，進料軌道殘留的${returned} 已退回背包`:'存檔已匯入');};}catch{notify('存檔格式錯誤或版本不相容，原本進度已保留');}};
async function persist(){try{await saveGame(state);storageOK=true;$('save-label').textContent='進度已儲存於本機';}catch{storageOK=false;$('save-label').textContent='儲存失敗，請匯出備份';}}
$('save-now').onclick=async()=>{await persist();notify(storageOK?'工廠進度已儲存':'無法儲存，請從設定匯出備份');};
$('pause-button').onclick=()=>{logicPulse();state.paused=!state.paused;renderUI();persist();};$('speed-button').onclick=()=>{logicPulse();state.speed=state.speed===1?3:1;renderUI();persist();};
function undoAction(){if(busy)return;const action=undo.at(-1),r=undoEdit(state,action);if(r.error){notify(r.error);return;}simulation.clear();const advanced=recordTutorialAction(state,'undo',{entry:action});undo.pop();selected=null;cancelTool();renderUI();persist();notify(advanced?'撤銷後配置已更新，依教學卡繼續操作':`已撤銷${r.label}`);}
$('undo-action').onclick=undoAction;

function resize(){const r=$('canvas-wrap').getBoundingClientRect();width=r.width;height=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
function fitCamera(){resize();const cols=Math.max(9,state.size),rows=state.size;camera.zoom=Math.max(.35,Math.min(1.25,(width-24)/(cols*TILE),(height-112)/(rows*TILE)));camera.x=(width-cols*TILE*camera.zoom)/2;camera.y=(height-rows*TILE*camera.zoom)/2;}
new ResizeObserver(()=>{const oldWidth=width,oldHeight=height;resize();if(Math.abs(oldWidth-width)>140)fitCamera();else{camera.x+=(width-oldWidth)/2;camera.y+=(height-oldHeight)/2;}}).observe($('canvas-wrap'));
function tileFromPoint(x,y){return{x:Math.floor((x-camera.x)/camera.zoom/TILE),y:Math.floor((y-camera.y)/camera.zoom/TILE)};}
function localPoint(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
function zoomAt(factor,x=width/2,y=height/2){const z=Math.max(.4,Math.min(2,camera.zoom*factor)),f=z/camera.zoom;camera.x=x-(x-camera.x)*f;camera.y=y-(y-camera.y)*f;camera.zoom=z;}
$('zoom-in').onclick=()=>zoomAt(1.2);$('zoom-out').onclick=()=>zoomAt(1/1.2);$('zoom-fit').onclick=fitCamera;
let markersEnabled=true;
try{markersEnabled=localStorage.getItem('heatworks-map-markers')!=='off';}catch{}
$('map-legend').onclick=()=>showLegend(openModal,markersEnabled,enabled=>{
 markersEnabled=enabled;
 try{localStorage.setItem('heatworks-map-markers',enabled?'on':'off');}catch{}
});
$('heat-toggle').onclick=()=>{heatView=!heatView;$('heat-toggle').setAttribute('aria-pressed',String(heatView));};
canvas.addEventListener('wheel',e=>{e.preventDefault();const p=localPoint(e);zoomAt(Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});
function clickTile(tile,point=null){
 if(busy)return;
 if(removing){stageBatch('remove',tile,tile,true);return;}
 if(connection){finishConnection(tile);return;}
 if(tool){if(buildStyle==='line')stageBatch('build',tile,tile,true);else confirmBuild(tile);return;}
 if(point&&pickField(point))return;
 if(tile.x===8&&tile.y===2){const r=collectDelivery(state);if(r.error){notify('交付站可存放送達的金屬板與零件，點這裡即可收取；交付紀錄仍計入任務。');return;}simulation.clear();renderUI();persist();notify(`已收取 ${r.count} 件交付物料`);return;}
 if(tile.x<0||tile.y<0||tile.x>=MAX_SIZE||tile.y>=MAX_SIZE)return;
 const b=at(state,tile.x,tile.y);
 if(b){selected=b.id;ghost=null;renderInspector();updateHint();return;}
 if(tile.x>=state.size||tile.y>=state.size){notify('這塊平台尚未開放，可在「研究」解鎖擴建');return;}
 selected=null;renderInspector();if(oreAt(tile.x,tile.y)||coalAt(tile.x,tile.y)||copperAt(tile.x,tile.y)){const r=gatherAt(state,tile.x,tile.y);if(!r.error){renderUI();persist();notify(`手動採集 ${ITEMS[r.item]} +1`);}}
}
function previewDrag(pointer,point){
 const target=moveTarget(pointer.tile,pointer.start,point,camera.zoom,TILE);
 if(dragGhost?.x===target.x&&dragGhost.y===target.y)return;
 const id=pointer.buildingId;
 dragGhost={id,...target,...previewMove(state,id,target.x,target.y)};
 canvas.classList.add('dragging-device');
 updateHint();
}
function commitMove(pointer,end){
 if(end.x<0||end.y<0||end.x>=width||end.y>=height){notify('已取消搬移，設備留在原位');return;}
 const target=moveTarget(pointer.tile,pointer.start,end,camera.zoom,TILE);
 const id=pointer.buildingId;
 if(target.x===pointer.tile.x&&target.y===pointer.tile.y)return;
 const result=moveDevice(state,id,target.x,target.y);
 if(result.error){notify(result.error+'，設備留在原位');return;}
 selected=id;
 finishEdit(result,'move');
}
function stageBatch(kind,a,b,ready=false){
 const end={x:Math.max(0,Math.min(MAX_SIZE-1,b.x)),y:Math.max(0,Math.min(MAX_SIZE-1,b.y))};
 const cells=kind==='remove'?rectangleCells(a,end):tool==='belt'&&a.x>=0&&a.y>=0&&a.x<MAX_SIZE&&a.y<MAX_SIZE?pathBetween(a,end):lineCells(a,end);
 batch={kind,type:tool,dir:direction,cells,ids:kind==='remove'?cells.map(p=>at(state,p.x,p.y)?.id).filter(id=>id!==undefined):null,ready};ghost=null;pathPreview=[];renderInspector();updateHint();
}
function refreshBatch(){if(batch)batch.plan=batch.kind==='remove'?previewRemoveBatch(state,batch.ids):previewBuildBatch(state,batch.type,batch.cells,batch.dir);}
function renderBatch(){
 if(!batch)return;refreshBatch();const p=batch.plan,isRemove=batch.kind==='remove';
 $('batch-summary').textContent=`${p.count} 個${isRemove?'設備':DEFS[batch.type].name} · ${isRemove?'收回設備成品 '+p.kits+' 個':'需成品 '+p.needed+'／現有 '+p.stock+' 個'}${isRemove&&p.items?' · 物料回收 '+fmt(p.items)+' 件':''}${p.error?'\n'+p.error:''}`;
 $('batch-confirm').textContent=`${isRemove?'拆除':'建造'} ${p.count} 個`;$('batch-confirm').disabled=!batch.ready||!!p.error;$('batch-confirm').classList.toggle('danger',isRemove);updateHint();
}
function pathBetween(a,b){const result=[];let x=a.x,y=a.y;result.push({x,y});while(x!==b.x){x+=Math.sign(b.x-x);result.push({x,y});}while(y!==b.y){y+=Math.sign(b.y-y);result.push({x,y});}return result;}
function finishConnection(tile){if(!connection)return;const sourceId=connection.sourceId,r=connectDevices(state,sourceId,tile);if(r.error){notify(r.error);connectionPreview=null;pathPreview=[];updateHint();return;}connection=null;connectionPreview=null;pathPreview=[];finishEdit(r,'connect',{sourceId});}
function portPosition(b,kind='out'){const[dx,dy]=DIRECTIONS[b.dir],sign=kind==='out'?1:-1;return{x:(b.x+.5+dx*.40*sign)*TILE,y:(b.y+.5+dy*.40*sign)*TILE};}
function abortPointerGesture(clearPointers=false){
 const before=drag?.before;if(before){selected=before.selected;tool=before.tool;}
 if(['build','belt','remove'].includes(drag?.kind))batch=null;
 drag=null;pathPreview=[];dragGhost=null;connectionPreview=null;connection=null;canvas.classList.remove('dragging-device');
 if(clearPointers){pointers.clear();navigating=false;pinch=null;}
 renderBuildings();renderInspector();updateHint();
}
canvas.addEventListener('pointerdown',e=>{
 if(busy||e.button===2)return;const p=localPoint(e);pointers.set(e.pointerId,p);canvas.setPointerCapture(e.pointerId);
 if(pointers.size>=2){if(!navigating)abortPointerGesture();navigating=true;pinch=navigationSnapshot(pointers);return;}
 if(navigating)return;
 const tile=tileFromPoint(p.x,p.y),b=at(state,tile.x,tile.y);
 const before={selected,tool},kind=dragIntent({panShortcut:e.button===1||e.altKey,tool,buildingId:b?.id??null,connecting:!!connection,removing,lineBuild:buildStyle==='line'});
 drag={start:p,last:p,tile,moved:false,kind,id:e.pointerId,buildingId:b?.id,before,panShortcut:e.button===1||e.altKey};
});
canvas.addEventListener('pointermove',e=>{
 const p=localPoint(e);hover=tileFromPoint(p.x,p.y);$('tile-coord').textContent=`X ${String(hover.x+1).padStart(2,'0')} · Y ${String(hover.y+1).padStart(2,'0')}`;
 canvas.classList.toggle('hover-device',!tool&&!removing&&!connection&&!!at(state,hover.x,hover.y));
 if(connection&&!pointers.size){connectionPreview=planConnection(state,connection.sourceId,hover);pathPreview=connectionPreview.path||[];updateHint();}
 if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,p);
 if(navigating){const next=navigationSnapshot(pointers);if(next&&samePair(pinch,next)){if(pinch.distance>0&&next.distance>0)zoomAt(next.distance/pinch.distance,pinch.mid.x,pinch.mid.y);camera.x+=next.mid.x-pinch.mid.x;camera.y+=next.mid.y-pinch.mid.y;}pinch=next;return;}
 if(!drag||e.pointerId!==drag.id)return;
 const wasMoved=drag.moved;if(movedEnough(drag.start,p))drag.moved=true;
 if(drag.moved){
  if(drag.kind==='pan'){const previous=wasMoved?drag.last:drag.start;camera.x+=p.x-previous.x;camera.y+=p.y-previous.y;}
  if(drag.kind==='belt'||drag.kind==='build')stageBatch('build',drag.tile,hover);
  if(drag.kind==='remove')stageBatch('remove',drag.tile,hover);
  if(drag.kind==='connect'){connectionPreview=planConnection(state,connection.sourceId,hover);pathPreview=connectionPreview.path||[];updateHint();}
  if(drag.kind==='move')previewDrag(drag,p);
 }
 drag.last=p;
});
canvas.addEventListener('pointerup',e=>{
 pointers.delete(e.pointerId);if(navigating){pinch=navigationSnapshot(pointers);if(!pointers.size){navigating=false;pinch=null;}return;}
 if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
 const end=localPoint(e);
 if(!d.moved&&movedEnough(d.start,end)&&d.kind==='pan'){
   camera.x+=end.x-d.start.x;camera.y+=end.y-d.start.y;return;
 }
 if(!d.moved&&!movedEnough(d.start,end)){if(d.panShortcut)return;clickTile(d.tile,d.start);}
 else if(['belt','build','remove'].includes(d.kind))stageBatch(d.kind==='remove'?'remove':'build',d.tile,tileFromPoint(end.x,end.y),true);
 else if(d.kind==='connect')finishConnection(tileFromPoint(end.x,end.y));
 else if(d.kind==='move'){
   dragGhost=null;canvas.classList.remove('dragging-device');
   commitMove(d,end);
   renderInspector();updateHint();
 }
});
function cancelPointer(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);abortPointerGesture();canvas.classList.remove('dragging-device');pinch=navigationSnapshot(pointers);if(!pointers.size){navigating=false;pinch=null;}}
canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);
canvas.addEventListener('pointerleave',()=>{if(!drag)hover=null;});
$('modal').addEventListener('close',()=>{pathPreview=[];$('modal-content').dataset.kind='';});
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea')||$('modal').open)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undoAction();return;}
 if(e.key==='Escape'){if(pointers.size||drag||navigating)abortPointerGesture(true);selected=null;cancelTool();closeSheet();return;}
 if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();}
 if(e.code==='Space'&&(e.target===canvas||e.target===document.body)){e.preventDefault();$('pause-button').click();}
 if(document.activeElement===canvas){const delta={ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowUp:[0,-1]}[e.key];if(delta){e.preventDefault();hover=hover||{x:0,y:0};hover={x:Math.max(0,Math.min(MAX_SIZE-1,hover.x+delta[0])),y:Math.max(0,Math.min(MAX_SIZE-1,hover.y+delta[1]))};$('tile-coord').textContent=`X ${hover.x+1} · Y ${hover.y+1}`;}if(e.key==='Enter'){e.preventDefault();clickTile(hover||{x:0,y:0});}}
});

function viewport(){
 const scale=TILE*camera.zoom;
 return {left:Math.floor(-camera.x/scale)-1,top:Math.floor(-camera.y/scale)-1,
   right:Math.ceil((width-camera.x)/scale)+1,bottom:Math.ceil((height-camera.y)/scale)+1};
}
let visibleCache;
function visibleBuildings(bounds){
 const {left,top,right,bottom}=bounds,key=[left,top,right,bottom,state.buildings.length].join(',');
 if(visibleCache?.layout===state.buildings&&visibleCache.key===key)return visibleCache.list;
 const belts=[],machines=[];
 for(const b of state.buildings){
   if(b.x<left||b.y<top||b.x>right||b.y>bottom)continue;
   (b.type==='belt'?belts:machines).push(b);
 }
 visibleCache={layout:state.buildings,key,list:belts.concat(machines)};
 return visibleCache.list;
}
function fieldPackets(bounds=viewport()){
 const packets=simulation.packets(state,motion,bounds);
 // The simulation credits warehouse stock at the start of each transfer.
 // Do not show that stock twice while it is still visible on the belt.
 const arriving=new Map();
 for(const packet of packets){
   if(!packet.enteringWarehouse||!cargoBounds(packet,TILE,camera.zoom))continue;
   const key=packet.ownerId+':'+packet.item;
   arriving.set(key,(arriving.get(key)||0)+packet.count);
 }
 for(const b of visibleBuildings(bounds)){
   if(b.type==='belt')continue;
   const store=b.type==='warehouse'?'inv':'out',entries=Object.entries(b[store]);
   if(store==='inv')for(const entry of entries)entry[1]-=arriving.get(b.id+':'+entry[0])||0;
   // Keep the physical stock at the outlet separate from the recipe badge.
   const [dx,dy]=DIRECTIONS[b.dir],visible=entries.filter(([,n])=>n>0).slice(0,store==='inv'?1:3);
   visible.forEach(([item,count],i)=>{
     const offset=.34-i*.34;
     packets.push({item,count,ownerId:b.id,store,dx,dy,mixed:visible.length>1,x:b.x+.5+dx*offset,y:b.y+.5+dy*offset});
   });
 }
 return packets;
}
function pickField(point){
 let best=null,distance=Infinity;
 const tile=tileFromPoint(point.x,point.y);
 for(const packet of fieldPackets()){
   const cell=packet.beltCell;
   if(cell&&(cell.x!==tile.x||cell.y!==tile.y))continue;
   const box=cargoBounds(packet,TILE,camera.zoom);
   if(!box)continue;
   const x=cell?(box.left+box.right)/2:packet.x*TILE;
   const y=cell?(box.top+box.bottom)/2:packet.y*TILE;
   const d=Math.hypot(point.x-camera.x-x*camera.zoom,point.y-camera.y-y*camera.zoom);
   if(d<=Math.max(10,6*camera.zoom)&&d<distance){best=packet;distance=d;}
 }
 if(!best)return false;
 const r=collectFieldItem(state,best);
 if(r.error){notify(r.error);return true;}
 simulation.clear();renderBuildings();renderUI();persist();notify(`已收取 ${ITEMS[r.item]} ×${r.count}`);return true;
}
let baseRevision=0,baseLayer=null,baseKey='',paintCost=0,cacheUntil=0;
function drawBase(ctx,visualTime,bounds,visible){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 ctx.fillStyle='#14291f';ctx.fillRect(0,0,width,height);
 // Quiet chart-grid texture around the reclaimed industrial platform.
 ctx.strokeStyle='#6c916509';ctx.lineWidth=.5;for(let x=(camera.x%28);x<width;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}for(let y=(camera.y%28);y<height;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
 ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
 const s=state.size;
 ctx.fillStyle='#07191055';ctx.fillRect(5,8,s*TILE+5,s*TILE+5);
 for(let y=Math.max(0,bounds.top);y<MAX_SIZE&&y<=bounds.bottom;y++)for(let x=Math.max(0,bounds.left);x<MAX_SIZE&&x<=bounds.right;x++){
  if(camera.x+(x+1)*TILE*camera.zoom<0||camera.y+(y+1)*TILE*camera.zoom<0||camera.x+x*TILE*camera.zoom>width||camera.y+y*TILE*camera.zoom>height)continue;
  const locked=x>=s||y>=s,px=x*TILE,py=y*TILE;
  ctx.fillStyle=locked?((x+y)%2?'#1b30230a':'#2437290d'):((x+y)%2?'#283b2c':'#2a3d2e');ctx.fillRect(px+1,py+1,TILE-2,TILE-2);
  ctx.strokeStyle=locked?'#7692670b':'#9ba98b12';ctx.lineWidth=.7;ctx.strokeRect(px+.5,py+.5,TILE-1,TILE-1);
  if(!locked){ctx.fillStyle='#94ae6918';ctx.fillRect(px+5,py+5,2,2);ctx.fillRect(px+TILE-7,py+TILE-7,2,2);}
  const resource=oreAt(x,y)?'ore':coalAt(x,y)?'coal':copperAt(x,y)?'copperOre':null;
  if(resource){
    const occupied=at(state,x,y);
    ctx.globalAlpha=locked?.28:occupied?.48:1;
    drawDeposit(ctx,resource,px,py,TILE,camera.zoom,markersEnabled&&!occupied&&!locked);
    ctx.globalAlpha=1;
  }
 }
 // Platform perimeter and worn yellow safety markings.
 ctx.strokeStyle='#a4ad7560';ctx.lineWidth=3;ctx.strokeRect(-2,-2,s*TILE+4,s*TILE+4);
 for(let i=0;i<s*TILE;i+=28){ctx.strokeStyle='#b6aa6760';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(i,-5);ctx.lineTo(i+8,-5);ctx.stroke();ctx.beginPath();ctx.moveTo(-5,i);ctx.lineTo(-5,i+8);ctx.stroke();}
 const hx=8*TILE,hy=2*TILE;
 ctx.fillStyle='#38482c';ctx.fillRect(hx+1,hy+1,TILE-2,TILE-2);ctx.strokeStyle='#baa76d';ctx.lineWidth=1;ctx.strokeRect(hx+3,hy+3,TILE-6,TILE-6);
 ctx.fillStyle='#c3b980';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText(total(state.delivery)?`收取 ${fmt(total(state.delivery))}`:'交付站',hx+TILE/2,hy+43);ctx.strokeStyle='#c4b27a';ctx.lineWidth=1.5;ctx.strokeRect(hx+18,hy+13,20,16);ctx.beginPath();ctx.moveTo(hx+18,hy+13);ctx.lineTo(hx+28,hy+19);ctx.lineTo(hx+38,hy+13);ctx.moveTo(hx+28,hy+19);ctx.lineTo(hx+28,hy+29);ctx.stroke();
 if(heatView){for(const b of visible.filter(v=>v.type==='reactor'||v.type==='exchanger'))for(const other of visible.filter(v=>(b.type==='reactor'?v.type==='exchanger':v.type==='cooler')&&Math.abs(v.x-b.x)+Math.abs(v.y-b.y)===1)){ctx.strokeStyle=b.type==='reactor'?'#f0ba7755':'#a6d6c655';ctx.lineWidth=17;ctx.beginPath();ctx.moveTo((b.x+.5)*TILE,(b.y+.5)*TILE);ctx.lineTo((other.x+.5)*TILE,(other.y+.5)*TILE);ctx.stroke();}}
 for(const b of visible){
  if(camera.x+(b.x+1)*TILE*camera.zoom<0||camera.y+(b.y+1)*TILE*camera.zoom<0||camera.x+b.x*TILE*camera.zoom>width||camera.y+b.y*TILE*camera.zoom>height)continue;const x=b.x*TILE,y=b.y*TILE,active=b.status==='運轉中'||b.status==='運輸中'||b.rate>0;
  if(b.id===selected){ctx.fillStyle='#e6c68c19';ctx.fillRect(x,y,TILE,TILE);ctx.strokeStyle='#e7c387';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,TILE-4,TILE-4);}
  drawMachine(ctx,b.type,b.type==='belt'?x:x+4,b.type==='belt'?y:y+4,b.type==='belt'?TILE:TILE-8,b.dir,active,visualTime,b.heat,b.type==='belt'?beltInputs(state,b):null);
  if(markersEnabled&&!connection)drawMachineMarkers(ctx,b,TILE,camera.zoom,heatView);
  if(heatView&&['reactor','exchanger','cooler'].includes(b.type)){ctx.fillStyle='#17281be8';ctx.fillRect(x+3,y+TILE-17,TILE-6,14);ctx.font='9px sans-serif';ctx.fillStyle=b.type==='reactor'?'#efc084':'#bed5b3';ctx.textAlign='center';ctx.fillText(b.type==='reactor'?`${fmt(b.heat)} / 160`:`${fmt(b.rate,1)} / s`,x+TILE/2,y+TILE-7);}
 }
 ctx.restore();
}
function draw(time,now){
 const bounds=viewport(),visible=visibleBuildings(bounds),visualTime=motion?time:0;
 if(paintCost>10)cacheUntil=now+2000;
 const heavy=visible.length>=120||now<cacheUntil;
 // Cache the expensive scenery on busy maps. Keep drag previews, cargo,
 // tutorial targets and connection endpoints on the foreground canvas.
 if(heavy){
   const key=[baseRevision,width,height,dpr,camera.x,camera.y,camera.zoom,selected,heatView,markersEnabled,!!connection,Math.floor(visualTime*4)].join('/');
   if(!baseLayer)baseLayer=document.createElement('canvas');
   if(key!==baseKey){
     if(baseLayer.width!==canvas.width||baseLayer.height!==canvas.height){
       baseLayer.width=canvas.width;baseLayer.height=canvas.height;
     }
     drawBase(baseLayer.getContext('2d'),visualTime,bounds,visible);
     baseKey=key;
   }
   ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(baseLayer,0,0);
   ctx.setTransform(dpr,0,0,dpr,0,0);
 }else drawBase(ctx,visualTime,bounds,visible);
 const s=state.size;
 ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
 for(const packet of fieldPackets(bounds)){const x=packet.x*TILE,y=packet.y*TILE;if(camera.x+(x+8)*camera.zoom<0||camera.y+(y+8)*camera.zoom<0||camera.x+(x-8)*camera.zoom>width||camera.y+(y-8)*camera.zoom>height)continue;drawCargo(ctx,packet,TILE,camera.zoom);
   if(packet.count>1&&!packet.mixed&&camera.zoom>=.58){
     ctx.save();ctx.translate(x,y);ctx.scale(1/camera.zoom,1/camera.zoom);
     ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
     const label=packet.count>99?'99+':String(packet.count),w=label.length*6+4;
     ctx.translate(-(packet.dx||0)*11,-(packet.dy||0)*11);
     ctx.fillStyle='#091718';ctx.fillRect(-w/2,-5.5,w,11);ctx.fillStyle='#ffefc4';ctx.fillText(label,0,0);
     ctx.restore();
   }}
 // Ports appear only after explicitly entering connection mode.
 if(connection)for(const b of visible){
  if(b.id===connection.sourceId&&hasOutput(b))paintPort(b,'out',true);
  else if(hasInput(b)){
   paintPort(b,'in',hover?.x===b.x&&hover?.y===b.y);
   if(sideIngredient(b))paintPort({...b,dir:(b.dir+1)%4},'in');
  }
 }
 if(connectionPreview?.path){ctx.strokeStyle=connectionPreview.error?'#e5a783':'#e5c387';ctx.lineWidth=3;ctx.setLineDash([5,5]);ctx.beginPath();connectionPreview.path.forEach((p,i)=>i?ctx.lineTo((p.x+.5)*TILE,(p.y+.5)*TILE):ctx.moveTo((p.x+.5)*TILE,(p.y+.5)*TILE));ctx.stroke();ctx.setLineDash([]);}
 const previews=batch||removing?[]:pathPreview.length?pathPreview:ghost?[ghost]:hover&&tool?[hover]:[];
 for(let i=0;i<previews.length;i++){
  const p=previews[i],old=at(state,p.x,p.y),isPath=pathPreview.length>0,type=isPath?'belt':tool;if(!type)continue;
  if(isPath&&((old&&old.type!=='belt')||(p.x===8&&p.y===2)))continue;
  let dir=isPath?direction:directionLocked?direction:suggestDirection(state,type,p.x,p.y,direction);if(isPath&&pathPreview[i+1]){const n=pathPreview[i+1];dir=DIRECTIONS.findIndex(([dx,dy])=>dx===n.x-p.x&&dy===n.y-p.y);}
  const error=isPath?(connectionPreview?.error||(!old&&canPlace(state,'belt',p.x,p.y))):previewPlace(state,type,p.x,p.y,dir).error;
  ctx.fillStyle=error?'#df8b652a':'#e5c38725';ctx.fillRect(p.x*TILE,p.y*TILE,TILE,TILE);ctx.strokeStyle=error?'#c88967':'#e5c387';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(p.x*TILE+2,p.y*TILE+2,TILE-4,TILE-4);ctx.setLineDash([]);ctx.globalAlpha=.65;drawMachine(ctx,type,p.x*TILE+4,p.y*TILE+4,TILE-8,dir<0?direction:dir,true,visualTime);ctx.globalAlpha=1;
 }
 if(batch){
  if(batch.kind==='remove'&&batch.cells.length){const xs=batch.cells.map(p=>p.x),ys=batch.cells.map(p=>p.y),x=Math.min(...xs)*TILE,y=Math.min(...ys)*TILE,w=(Math.max(...xs)-Math.min(...xs)+1)*TILE,h=(Math.max(...ys)-Math.min(...ys)+1)*TILE;ctx.fillStyle='#e98d8515';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#ec9c92';ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.strokeRect(x+1,y+1,w-2,h-2);ctx.setLineDash([]);}
  for(const p of batch.plan.cells){const x=p.x*TILE,y=p.y*TILE,bad=!!p.error||!!batch.plan.error,remove=batch.kind==='remove';ctx.fillStyle=remove?'#dc685755':bad?'#df8b6540':'#b9d8a83a';ctx.fillRect(x+1,y+1,TILE-2,TILE-2);ctx.strokeStyle=remove||bad?'#f2a39b':'#d5e6bb';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(x+2,y+2,TILE-4,TILE-4);ctx.setLineDash([]);if(remove){ctx.beginPath();ctx.moveTo(x+18,y+18);ctx.lineTo(x+TILE-18,y+TILE-18);ctx.moveTo(x+TILE-18,y+18);ctx.lineTo(x+18,y+TILE-18);ctx.stroke();}else{ctx.globalAlpha=.65;drawMachine(ctx,batch.type,x+4,y+4,TILE-8,p.dir,true,visualTime);ctx.globalAlpha=1;}}
 }
 if(hover&&!dragGhost&&!tool&&hover.x>=0&&hover.y>=0&&hover.x<s&&hover.y<s){ctx.strokeStyle='#c7d8ad66';ctx.lineWidth=1.5;ctx.strokeRect(hover.x*TILE+2,hover.y*TILE+2,TILE-4,TILE-4);}
 ctx.restore();
 const grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,'#0d211c90');grad.addColorStop(.15,'#0d211c00');grad.addColorStop(.85,'#0d211c00');grad.addColorStop(1,'#0d211c90');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
 paintMoveTargets(visualTime);
}
// Draw in screen pixels so the landing frame and label stay legible at every zoom.
function drawTarget(cell,label,color,offset){
 const size=TILE*camera.zoom;
 const x=camera.x+cell.x*size,y=camera.y+cell.y*size;
 if(x+size<0||x>width||y+size<0||y>height)return;
 const cx=x+size/2,cy=y+size/2;
 ctx.save();
 ctx.fillStyle=color+'38';
 ctx.fillRect(x,y,size,size);
 ctx.strokeStyle='#081f1d';ctx.lineWidth=5;
 ctx.strokeRect(x,y,size,size);
 ctx.strokeStyle=color;ctx.lineWidth=2.5;
 ctx.strokeRect(x,y,size,size);
 const reach=Math.min(16,size*.38);
 ctx.lineWidth=4;ctx.lineCap='round';
 for(const dx of [-1,1])for(const dy of [-1,1]){
   const cornerX=cx+dx*(size/2+4),cornerY=cy+dy*(size/2+4);
   ctx.beginPath();ctx.moveTo(cornerX-dx*reach,cornerY);
   ctx.lineTo(cornerX,cornerY);ctx.lineTo(cornerX,cornerY-dy*reach);ctx.stroke();
 }
 if(!label){ctx.restore();return;}
 ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 const w=Math.min(width-12,Math.ceil(ctx.measureText(label)?.width||label.length*14)+22);
 const left=Math.max(6,Math.min(width-w-6,cx-w/2));
 const lift=Math.max(size/2+25,offset);
 const labelY=cy-lift<(dragGhost?20:80)?Math.min(height-20,cy+lift):cy-lift;
 ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,cy+Math.sign(labelY-cy)*size/2);
 ctx.lineTo(left+w/2,labelY);ctx.stroke();
 ctx.fillStyle='#092521';ctx.fillRect(left-2,labelY-16,w+4,32);
 ctx.fillStyle=color;ctx.fillRect(left,labelY-14,w,28);
 ctx.fillStyle='#102520';ctx.fillText(label,left+w/2,labelY+1,w-8);
 ctx.restore();
}
function paintMoveTargets(time){
 const target=dragGhost;
 const onGoal=target&&tutorialTarget?.x===target.x&&tutorialTarget?.y===target.y;
 const aligned=onGoal&&target.id===state.tutorial.practiceId&&tutorialSteps(state)[state.tutorial.step]?.action==='move';
 if(tutorialTarget&&!onGoal){
   // Keep the instruction card clear of both the goal and its callout.
   const goalY=camera.y+(tutorialTarget.y+.5)*TILE*camera.zoom;
   const guide=$('tutorial-guide');
   if(!target)guide.classList.toggle('below-goal',goalY<Math.min(height*.5,110+guide.offsetHeight+TILE*camera.zoom/2));
   const step=state.tutorial.step;
   const label=state.tutorial.mode==='repair'?['建造供電','拆除阻擋','移到這裡','朝東出料','出貨站','驗收出貨'][step]
     :step===0?'建造':step===1?'移到這裡':step===4?'連線終點':'練習倉庫';
   drawTarget(tutorialTarget,target?'':label,'#ffe391',0);
 }
 if(!target)return;
 const device=state.buildings.find(b=>b.id===target.id);
 if(!device)return;
 const size=TILE*camera.zoom;
 const x=camera.x+target.x*size,y=camera.y+target.y*size;
 ctx.save();
 if(!target.unchanged){
   const sx=camera.x+device.x*size,sy=camera.y+device.y*size;
   ctx.fillStyle='#071b1d88';ctx.fillRect(sx,sy,size,size);
   ctx.strokeStyle='#b3edff';ctx.lineWidth=2;ctx.setLineDash([5,4]);
   ctx.strokeRect(sx+1,sy+1,size-2,size-2);
   ctx.beginPath();ctx.moveTo(sx+size/2,sy+size/2);ctx.lineTo(x+size/2,y+size/2);ctx.stroke();
   ctx.setLineDash([]);
   if(!target.error)drawMachine(ctx,device.type,x+size*.06,y+size*.06,size*.88,device.dir,true,time);
 }
 if(target.error){
   ctx.strokeStyle='#ffafa0';ctx.lineWidth=4;
   ctx.beginPath();ctx.moveTo(x+size*.25,y+size*.25);ctx.lineTo(x+size*.75,y+size*.75);
   ctx.moveTo(x+size*.75,y+size*.25);ctx.lineTo(x+size*.25,y+size*.75);ctx.stroke();
 }
 ctx.restore();
 const status=target.error?'× 無法放置':target.unchanged?'原位':target.replaces?'替換輸送帶':aligned?'✓ 已對準':'✓ 可放置';
 const inside=target.x>=0&&target.y>=0&&target.x<state.size&&target.y<state.size;
 const coords=inside?`   X ${target.x+1}  Y ${target.y+1}`:'';
 drawTarget(target,status+coords,target.error?'#ff9b90':target.unchanged?'#b3edff':'#76ffcc',78);
}
function paintPort(b,kind,label=false){const p=portPosition(b,kind),out=kind==='out',radius=out?9:8;ctx.save();ctx.translate(p.x,p.y);ctx.scale(1/camera.zoom,1/camera.zoom);ctx.fillStyle=out?'#efd08d':'#8fcedb';ctx.strokeStyle='#12251b';ctx.lineWidth=2;ctx.beginPath();if(out)ctx.arc(0,0,radius,0,Math.PI*2);else ctx.rect(-radius,-radius,radius*2,radius*2);ctx.fill();ctx.stroke();if(label){const[dx,dy]=DIRECTIONS[b.dir],lx=dy*18,ly=-dx*18;ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#10251ee8';ctx.fillRect(lx-12,ly-10,24,16);ctx.fillStyle=out?'#f2d398':'#a8dbe3';ctx.fillText(out?'出':'進',lx,ly+2);}ctx.restore();}
let lastTime=performance.now(),lastDraw=0,uiPending=false;
function logicPulse(now=performance.now()){
 const dt=Math.max(0,(now-lastTime)/1000);
 lastTime=now;
 if(document.hidden||busy||state.paused)return;
 if(simulation.advance(dt,{speed:state.speed},transfers=>tick(state,transfers)))uiPending=true;
}
function frame(now){
 if(!document.hidden){
   if(uiPending){uiPending=false;renderUI();}
   const interval=drag||navigating?16:!motion?150:paintCost>22?60:30;
   if(now-lastDraw>=interval){
     const start=performance.now();
     draw(simulation.time,now);
     paintCost=paintCost*.85+(performance.now()-start)*.15;
     lastDraw=now;
   }
 }
 requestAnimationFrame(frame);
}
async function settleOffline(seconds){
 if(seconds<10||state.paused)return;
 const amount=Math.min(28800,Math.floor(seconds)),oldDelivery=total(state.delivery),oldParts=state.stats.shipped,oldResearch=state.stats.labResearch;busy=true;document.body.classList.add('busy');$('close-modal').disabled=true;
 if(amount>60){
  openModal('工廠正在交接班',`<p>正在計算離線 ${fmt(amount)} 秒的工廠運作，請稍候。</p>`,'OFFLINE PROGRESS');$('modal-content').dataset.kind='offline-busy';
  try{state=await new Promise((resolve,reject)=>{const worker=new Worker('./offline-worker.js?v=0.12.8',{type:'module'});const timer=setTimeout(()=>{worker.terminate();reject(new Error('timeout'));},15000);worker.onmessage=({data})=>{clearTimeout(timer);worker.terminate();data.error?reject(new Error(data.error)):resolve(data.state);};worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject(new Error('worker'));};worker.postMessage({state,seconds:amount});});}
  catch{advance(state,amount);}
 }else advance(state,amount);
 lastTime=performance.now();busy=false;document.body.classList.remove('busy');$('close-modal').disabled=false;simulation.reset();state.savedAt=Date.now();renderUI();await persist();
 const blocks=state.buildings.filter(b=>['出口堵塞','缺少電力','等待燃料','換熱能力不足','安全降載'].includes(b.status));
 openModal('歡迎回到工廠',`<p class="modal-lead">你離開時，工廠仍在繼續運轉。</p><p>本次結算 ${amount>=3600?(amount/3600).toFixed(1)+' 小時':Math.floor(amount/60)+' 分 '+amount%60+' 秒'}${seconds>28800?'，已套用 8 小時上限':''}。</p><div class="offline-grid"><div><span>交付站新增物料</span><strong>+${fmt(total(state.delivery)-oldDelivery)} 件</strong></div><div><span>交付零件</span><strong>+${fmt(state.stats.shipped-oldParts)} 件</strong></div><div><span>研究產出</span><strong>+${fmt(state.stats.labResearch-oldResearch)} 份</strong></div><div><span>目前待處理設備</span><strong>${blocks.length} 台</strong></div></div><p>${blocks.length?'有設備等待物料或出貨，點選平台設備可查看目前原因。':'目前生產線運作穩定。選一個新目標，繼續擴大工廠。'}</p><button class="primary-button" id="offline-done">回到工廠</button>`,'WHILE YOU WERE AWAY');$('modal-content').dataset.kind='offline';$('offline-done').onclick=closeModal;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(pointers.size||drag||navigating)abortPointerGesture(true);hiddenAt=Date.now();persist();}else{lastTime=performance.now();if(hiddenAt&&!busy){const seconds=Math.floor((Date.now()-hiddenAt)/1000);hiddenAt=0;settleOffline(seconds);}}});
window.addEventListener('blur',()=>{if(pointers.size||drag||navigating)abortPointerGesture(true);});
window.addEventListener('pagehide',()=>{persist();});
async function init(){
 const loaded=await loadGame();
 if(loaded)state=loaded;
 const returned=loaded?itemsText(recoverStrandedOutputs(state)):'';
 renderBuildings();renderUI();fitCamera();lastTime=performance.now();
 setInterval(logicPulse,25);requestAnimationFrame(frame);
 const away=loaded?Math.max(0,Math.floor((Date.now()-state.savedAt)/1000)):0;
 if(away>=10&&!state.paused)await settleOffline(away);
 else if(!loaded){notify('工廠尚未供電，先跟著教學卡修復第一條產線');}
 if(returned){
   const message=`進料輸送帶殘留的成品已退回背包（${returned}）`;
   if($('modal').open){
     const note=document.createElement('p');note.textContent=message;
     $('modal-content').prepend(note);
   }else notify(message);
 }
 await persist();setInterval(()=>{if(!busy&&!document.hidden)persist();},15000);
}
init();
