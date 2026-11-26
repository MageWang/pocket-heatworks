import {DEFS,ITEMS,TECHS,ORDERS,DIRECTIONS,freshState,at,place,remove,tick,advance,claimOrder,unlock,oreAt,coalAt,total,canPlace,validateState,restoreBlueprint} from './engine.js';
import {svg,hydrateIcons,drawMachine,drawOre,iconCanvas} from './art.js';
import {saveGame,loadGame} from './storage.js';
const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=0)=>n>=100000?`${(n/1000).toFixed(1)}K`:n.toLocaleString('en-US',{maximumFractionDigits:d});
let state=freshState(),selected=null,tool=null,direction=0,ghost=null,moving=null,hover=null,category='all',heatView=false,undo=[],pathPreview=[],storageOK=true,busy=false,toastTimer,hiddenAt=0;
let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('factory-canvas'),ctx=canvas.getContext('2d'),TILE=56;
let camera={x:0,y:0,zoom:1},width=600,height=450,dpr=1,drag=null,pointers=new Map(),pinch=null;
hydrateIcons();
function notify(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3300);}
function openModal(title,html,eyebrow='POCKET HEATWORKS'){closeSheet();$('modal-title').textContent=title;$('modal-eyebrow').textContent=eyebrow;$('modal-content').innerHTML=html;hydrateIcons($('modal-content'));if(!$('modal').open)$('modal').showModal();}
function closeModal(){if(!busy)$('modal').close();}
$('close-modal').onclick=closeModal;
$('modal').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const r=$('modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
function isMobile(){return matchMedia('(max-width:900px)').matches;}
function closeSheet(){document.querySelectorAll('.mobile-sheet').forEach(el=>el.classList.remove('mobile-sheet','inspect-only','orders-only'));$('sheet-backdrop').hidden=true;document.querySelectorAll('[data-mobile]').forEach(el=>el.classList.toggle('active',el.dataset.mobile==='factory'));}
function sheet(which){closeSheet();if(which==='factory')return;if(which==='research'){showResearch();return;}const panel=which==='build'?$('build-panel'):$('details-panel');panel.classList.add('mobile-sheet');if(which==='orders')panel.classList.add('orders-only');if(which==='inspect')panel.classList.add('inspect-only');$('sheet-backdrop').hidden=false;document.querySelectorAll('[data-mobile]').forEach(el=>el.classList.toggle('active',el.dataset.mobile===which));}
$('sheet-backdrop').onclick=closeSheet;
document.querySelectorAll('[data-mobile]').forEach(el=>el.onclick=()=>sheet(el.dataset.mobile));

function renderBuildings(){
 const list=$('building-list');list.innerHTML='';
 for(const [id,d]of Object.entries(DEFS)){
  if(category!=='all'&&category!==d.group)continue;
  const locked=d.tech&&!state.tech.includes(d.tech),btn=document.createElement('button');
  btn.className=`building-card${tool===id?' selected':''}${locked?' locked':''}`;btn.dataset.building=id;btn.setAttribute('aria-label',`${d.name}，${locked?'需研究熱能發電':d.cost+' 資金'}`);btn.setAttribute('aria-pressed',String(tool===id));
  btn.innerHTML=`<span class="building-art"></span><span><span class="building-name">${d.name}</span><span class="building-en">${d.en}</span></span><span class="building-price">${locked?svg('lock'):fmt(d.cost)+'<small>C</small>'}</span>`;
  btn.querySelector('.building-art').append(iconCanvas(id));btn.onclick=()=>{if(locked){showResearch();return;}chooseTool(id);};list.append(btn);
 }
}
document.querySelectorAll('[data-category]').forEach(btn=>btn.onclick=()=>{category=btn.dataset.category;document.querySelectorAll('[data-category]').forEach(el=>{el.classList.toggle('active',el===btn);el.setAttribute('aria-selected',String(el===btn));});renderBuildings();});
function chooseTool(id){tool=id;selected=null;moving=null;ghost=null;pathPreview=[];closeSheet();if(TILE*camera.zoom<44)zoomAt(44/(TILE*camera.zoom));renderBuildings();renderInspector();updateHint();canvas.classList.add('building-mode');notify(`已選擇${DEFS[id].name}，點選平台預覽位置`);}
function cancelTool(){tool=null;moving=null;ghost=null;pathPreview=[];canvas.classList.remove('building-mode');renderBuildings();renderInspector();updateHint();}
function updateHint(){
 const box=$('build-hint');
 if(moving){box.hidden=false;box.innerHTML=`移動${DEFS[state.buildings.find(b=>b.id===moving)?.type]?.name||'設備'} · 點選空白格 <button data-cancel-build>取消</button>`;}
 else if(tool&&ghost){const error=canPlace(state,tool,ghost.x,ghost.y);box.hidden=false;box.innerHTML=`<span>${DEFS[tool].name} · ${ghost.x+1},${ghost.y+1} · ${DEFS[tool].cost} C</span><div><button data-rotate-build aria-label="旋轉設備">${svg('rotate')}</button><button data-confirm-build ${error?'disabled':''}>放置</button><button data-cancel-build>取消</button></div>${error?`<small>${error}</small>`:''}`;}
 else if(tool){box.hidden=false;box.innerHTML=`${DEFS[tool].name} · 點選格子${tool==='belt'?'或拖曳鋪線':''}<button data-cancel-build>取消</button>`;}
 else box.hidden=true;
 box.querySelector('[data-confirm-build]')?.addEventListener('click',confirmBuild);box.querySelector('[data-cancel-build]')?.addEventListener('click',cancelTool);box.querySelector('[data-rotate-build]')?.addEventListener('click',rotate);
}
function confirmBuild(){if(!ghost||!tool)return;const r=place(state,tool,ghost.x,ghost.y,direction);if(r.error){notify(r.error);return;}undo.push({kind:'add',ids:[r.building.id]});selected=r.building.id;ghost=null;renderUI();updateHint();persist();notify(`${DEFS[tool].name}已放置`);}
function rotate(){
 if(moving)return;
 if(tool){direction=(direction+1)%4;updateHint();return;}
 const b=state.buildings.find(b=>b.id===selected);if(b){undo.push({kind:'rotate',id:b.id,dir:b.dir});b.dir=(b.dir+1)%4;renderInspector();persist();}
}
function renderUI(){
 const m=state.metrics||freshState().metrics;
 $('cash').innerHTML=`${fmt(state.cash)}<span> C</span>`;$('research').innerHTML=`${fmt(state.research)}<span> RP</span>`;$('income').textContent=`+${fmt(m.income,1)} / 秒`;
 $('power').innerHTML=`${fmt(m.power,1)} <span>/ ${fmt(m.demand,1)}</span>`;$('power-tag').textContent=m.supply<.99?'供電不足':'供電充足';$('power-tag').style.color=m.supply<.99?'#e9b694':'';
 $('shipped').innerHTML=`${fmt(state.stats.shipped)} <small>零件</small>`;$('surplus').innerHTML=`${fmt(m.surplus,1)} <small>/ 秒</small>`;$('efficiency').innerHTML=`${Math.round(m.supply*100)}<small>%</small>`;$('efficiency-note').textContent=m.supply<.99?'增設太陽能板或換熱機':'供電正常，持續生產';
 $('map-size').textContent=`平台 ${state.size} × ${state.size}`;$('map-clock').textContent=`${String(Math.floor(state.seconds/60)).padStart(2,'0')}:${String(state.seconds%60).padStart(2,'0')}`;
 $('top-region').textContent=state.tech.includes('final')?'供電站已啟動':state.size===12?'第三平台':state.size===10?'第二平台':'第一平台';
 $('simulation-label').textContent=state.paused?'已暫停':'運行中';$('pause-button').innerHTML=svg(state.paused?'play':'pause');$('pause-button').setAttribute('aria-label',state.paused?'繼續模擬':'暫停模擬');$('speed-button').textContent=state.speed+'×';
 const warnings=state.buildings.filter(b=>['出口堵塞','缺少電力','供電不足','換熱能力不足','安全降載'].includes(b.status));
 $('status-text').textContent=state.paused?'模擬已暫停，可安心調整布局':warnings.length?`${warnings.length} 台設備需要留意 · 點選查看`:'產線自動運作中';
 const next=TECHS.find(t=>!state.tech.includes(t.id));$('next-tech').textContent=next?.name||'小島再次亮起';$('next-tech-note').textContent=next?.id==='thermal'?'更強的能源，更多的可能。':next?.desc||'供電站已啟動，繼續打造理想工廠。';$('next-tech-cost').textContent=next?`${next.cost} RP`:'已完成';
 const order=ORDERS[state.order];
 if(order){const n=state.stats[order.kind]||0,done=n>=order.goal;$('order-number').textContent=`${String(state.order+1).padStart(2,'0')} / 10`;$('order-title').textContent=order.name;$('order-desc').textContent=order.desc;$('order-unit').textContent=order.kind==='shipped'?'零件交付':order.kind==='labResearch'?'研究產出':'電力累積';$('order-progress').innerHTML=`${fmt(Math.min(n,order.goal))} <span>/ ${fmt(order.goal)}</span>`;$('order-fill').style.width=Math.min(100,n/order.goal*100)+'%';$('order-reward').innerHTML=`${order.cash} C <i>＋</i> ${order.research} RP`;$('claim-order').disabled=!done;$('claim-order').textContent=done?'領取訂單獎勵':'生產進行中';$('order-badge').hidden=!done;}
 else{$('order-number').textContent='10 / 10';$('order-title').textContent='所有訂單已完成';$('order-desc').textContent='研究區域供電站，完成小島的復甦工程。';$('order-progress').textContent='完成';$('order-fill').style.width='100%';$('claim-order').disabled=true;$('claim-order').textContent='感謝你的工程傑作';$('order-badge').hidden=true;}
 $('undo-button').disabled=!undo.length;renderInspector();
 if($('modal').open&&$('modal-content').dataset.kind==='research')updateResearchButtons();
}
$('claim-order').onclick=()=>{const r=claimOrder(state);if(r.error){notify(r.error);return;}notify(`訂單完成！獲得 ${r.order.cash} C 與 ${r.order.research} RP`);renderUI();persist();};
function renderInspector(){
 const area=$('inspector-content'),b=state.buildings.find(b=>b.id===selected),t=b?.type||tool;
 if(!t){area.innerHTML=`<div class="inspector-empty"><span>${svg('cursor')}</span><p>點選平台上的設備<br>看看它如何運作</p><small>每個小改變，都可能提高產能。</small></div>`;return;}
 const d=DEFS[t];
 let detail='';
 if(b){const inventory=[...Object.entries(b.inv),...Object.entries(b.out)].filter(([,n])=>n>0).map(([i,n])=>`${ITEMS[i]} ${n}`).join('、')||'暫無物料';
 detail=`<div class="device-status">${esc(b.status)}</div><dl class="device-stats"><div><dt>平台位置</dt><dd>${b.x+1}, ${b.y+1}</dd></div><div><dt>朝向</dt><dd>${['東','南','西','北'][b.dir]}</dd></div><div><dt>${t==='reactor'?'熱負載':t==='cooler'?'實際排熱':t==='exchanger'||t==='solar'?'發電量':'額定用電'}</dt><dd>${fmt(t==='reactor'?b.heat:['cooler','exchanger','solar'].includes(t)?b.rate:d.power,1)}${t==='reactor'?' / 160':' / 秒'}</dd></div><div><dt>設備庫存</dt><dd>${esc(inventory)}</dd></div></dl><div class="device-actions"><button data-device="rotate">${svg('rotate')}旋轉</button><button data-device="move">${svg('move')}移動</button><button data-device="remove" class="danger">${svg('trash')}拆除 +${b.spent} C</button></div>`;
 if(t==='warehouse'&&total(state.recovery))detail+=`<button class="build-action" data-device="recover">領取回收物料 ${total(state.recovery)} 件</button>`;
 }else detail=`<dl class="device-stats"><div><dt>建造費用</dt><dd>${d.cost} C</dd></div><div><dt>用電需求</dt><dd>${d.power} / 秒</dd></div></dl><div class="device-status">點選平台上的空格預覽位置</div>`;
 area.innerHTML=`<div class="device-heading"><span class="building-art"></span><div><h3>${d.name}</h3><p>${d.en}</p></div></div><p class="device-description">${d.desc}</p>${detail}`;area.querySelector('.building-art').append(iconCanvas(t));
 area.querySelector('[data-device=rotate]')?.addEventListener('click',()=>{tool=null;rotate();});
 area.querySelector('[data-device=move]')?.addEventListener('click',()=>{tool=null;moving=b.id;closeSheet();updateHint();notify('點選新的空白位置，移動不需要費用');});
 area.querySelector('[data-device=remove]')?.addEventListener('click',()=>{const old=structuredClone(b),r=remove(state,b.id);if(r.error){notify(r.error);return;}undo.push({kind:'remove',building:old});selected=null;renderUI();persist();notify(`已拆除${d.name}，返還 ${r.cash} C`);});
 area.querySelector('[data-device=recover]')?.addEventListener('click',()=>{let room=200-total(b.inv),count=0;for(const [k,n]of Object.entries(state.recovery)){const q=Math.min(room,n);b.inv[k]=(b.inv[k]||0)+q;state.recovery[k]-=q;room-=q;count+=q;}notify(`已領回 ${count} 件物料`);renderInspector();persist();});
}
function showResearch(){
 openModal('讓工廠繼續進化',`<p class="modal-lead">研究新技術，為下一次擴建做好準備。</p><div class="tech-list">${TECHS.map(t=>`<div class="tech-card ${state.tech.includes(t.id)?'tech-done':''}" data-tech-card="${t.id}"><div class="tech-top"><div><h3>${t.name}</h3><span class="eyebrow">${t.en}</span></div><span class="tech-cost">${t.cost} RP${t.cash?` · ${t.cash} C`:''}</span></div><p>${t.desc}</p><button class="primary-button" data-tech="${t.id}"></button></div>`).join('')}</div>`,'RESEARCH & DEVELOPMENT');
 $('modal-content').dataset.kind='research';updateResearchButtons();
 document.querySelectorAll('[data-tech]').forEach(btn=>btn.onclick=()=>{const r=unlock(state,btn.dataset.tech);if(r.error){notify(r.error);return;}renderBuildings();renderUI();persist();notify(`${r.tech.name}研究完成`);if(r.tech.id==='final'){showWin();return;}showResearch();});
}
function updateResearchButtons(){for(const btn of document.querySelectorAll('[data-tech]')){const t=TECHS.find(t=>t.id===btn.dataset.tech),done=state.tech.includes(t.id),prereq=t.requires&&!state.tech.includes(t.requires),final=t.id==='final'&&(!state.tech.includes('hotcore')||state.stats.shipped<100),afford=state.research>=t.cost&&state.cash>=(t.cash||0);btn.disabled=done||prereq||final||!afford;btn.textContent=done?'已完成研究':prereq?'需要前置科技':final?'需要高效熱源與出貨 100 零件':!afford?'研究點或資金不足':'開始研究';}}
$('open-research').onclick=showResearch;$('region-button').onclick=showResearch;
function showWin(){openModal('小島，再次亮起。',`<p class="modal-lead">區域供電站正式啟動。你的工廠，讓這座島重新開始。</p><div class="offline-grid"><div><span>累計出貨</span><strong>${fmt(state.stats.shipped)} 件</strong></div><div><span>熱能發電</span><strong>${fmt(state.stats.thermalPower)} E</strong></div></div><p>你已完成 MVP Demo 的主要目標。工廠仍會持續運轉，你可以繼續最佳化產線、調整熱能模組，或保存一份滿意的布局。</p><button class="primary-button" id="continue-game">繼續建造</button>`,'ISLAND POWER RESTORED');$('modal-content').dataset.kind='win';$('continue-game').onclick=closeModal;}
function showHelp(welcome=false){
 openModal(welcome?'你的第一座工廠，準備好了。':'工廠工程師操作手冊',`<p class="modal-lead">一條產線，已經開始運轉。接下來，由你決定它的模樣。</p><div class="welcome-grid"><div>${svg('build')}<b>放置設備</b><p>選建築、點空格<br>預覽後確認放置</p></div><div>${svg('package')}<b>接通產線</b><p>礦石變板材，再組裝<br>送到東側出貨站</p></div><div>${svg('bolt')}<b>最佳化熱能</b><p>完成訂單解鎖研究<br>搭配換熱與冷卻</p></div></div><h3>先完成一筆訂單</h3><p>開局產線會自動交付零件。累積 5 件後領取右側或「訂單」頁的獎勵，即可研究熱能發電。這個 Demo 將節奏縮短，方便快速體驗。</p><h3>物流與研究</h3><p>物料只沿設備箭頭輸出。加工設備由箭頭反方向進料。選中設備可旋轉或移動；輸送帶可以拖曳連續鋪設。若要研究，可把東側最後一格輸送帶轉向南方，接上朝南的研究室；也能另外建一條零件產線。</p><h3>四格熱能模組</h3><div class="thermal-diagram"><div>冷卻塔</div><div>換熱機</div><div>換熱機</div><div>熱源機組</div></div><p>熱源與換熱機、換熱機與冷卻塔，都必須上下左右相鄰。燃料礦點位於平台左下方。熱源從箭頭反方向接收燃料；過熱會自動降載，不會毀損設備。</p><h3>操作與進度</h3><p>手機：單指拖曳移動，雙指縮放。桌面：滾輪縮放，<span class="keyboard">R</span>旋轉，<span class="keyboard">Esc</span>取消，<span class="keyboard">Space</span>暫停。方向鍵與 Enter 可操作選取格。</p><p>本機自動儲存，離線最多結算 8 小時。1×／3×只影響在線速度；暫停時不結算離線收益。設定裡可匯出存檔與保存布局。</p><button class="primary-button" id="start-game">${welcome?'開始建造':'回到工廠'}</button>`,'WELCOME TO POCKET HEATWORKS');
 $('modal-content').dataset.kind='help';$('start-game').onclick=()=>{closeModal();try{localStorage.setItem('heatworks-welcomed','1');}catch{}};
}
$('help-button').onclick=()=>showHelp();
function showSettings(){
 openModal('工廠設定與存檔',`<p>進度儲存在這個瀏覽器中。清除網站資料或更換裝置前，請先匯出備份。</p><p class="settings-note ${!storageOK?'storage-warning':''}" id="storage-status">${storageOK?'自動存檔已啟用，每 15 秒及重要操作後儲存。':'目前無法寫入本機儲存，請立即匯出備份。'}</p><div class="settings-actions"><button class="secondary-button" id="export-save">匯出存檔 JSON</button><button class="secondary-button" id="import-save">匯入存檔</button><button class="secondary-button" id="save-blueprint">儲存目前布局</button><button class="secondary-button" id="restore-blueprint" ${!state.blueprint?'disabled':''}>還原已儲存布局</button></div><p class="settings-note">布局僅保存設備與方向，還原會按建築差額結算資金，設備中的物料進入回收庫，可在倉庫領回。資金、科技、訂單與已賺取收益不會回溯。</p><label class="modal-controls"><input type="checkbox" id="motion-toggle" ${motion?'checked':''}>降低動畫效果</label><div class="settings-actions"><button class="secondary-button danger" id="reset-game">重新開始 Demo</button></div><p class="settings-note">目前版本：0.1.0 · 十種設備、五項研究、十筆訂單。MVP 使用本機存檔，尚未加入雲端同步與音效。</p>`,'SETTINGS & BACKUP');
 $('modal-content').dataset.kind='settings';$('motion-toggle').checked=!motion;$('motion-toggle').onchange=e=>{motion=!e.target.checked;};
 $('export-save').onclick=exportSave;$('import-save').onclick=()=>$('import-file').click();
 $('save-blueprint').onclick=()=>{state.blueprint=state.buildings.map(({type,x,y,dir})=>({type,x,y,dir}));persist();notify('目前布局已儲存');showSettings();};
 $('restore-blueprint').onclick=()=>{const r=restoreBlueprint(state,state.blueprint);if(r.error){notify(r.error);return;}undo=[];selected=null;cancelTool();renderUI();persist();closeModal();notify('布局已還原，庫存物料已送往回收庫');};
 $('reset-game').onclick=()=>{openModal('重新開始工廠',`<p>目前進度會被新的示範工廠取代。你可以先匯出存檔，之後再匯入繼續。</p><div class="settings-actions"><button class="secondary-button" id="export-before-reset">先匯出備份</button><button class="secondary-button danger" id="confirm-reset">確認重新開始</button></div>`,'NEW FACTORY');$('modal-content').dataset.kind='reset';$('export-before-reset').onclick=exportSave;$('confirm-reset').onclick=async()=>{state=freshState();undo=[];selected=null;cancelTool();renderBuildings();renderUI();fitCamera();await persist();closeModal();notify('新工廠已準備好');};};
}
$('settings-button').onclick=showSettings;
function exportSave(){const copy=structuredClone(state);copy.savedAt=Date.now();const blob=new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}),a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=`pocket-heatworks-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('存檔已匯出');}
$('import-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1000000){notify('存檔大小超過限制');return;}try{const imported=validateState(JSON.parse(await f.text()));openModal('匯入這座工廠',`<p>將以備份中的 ${imported.buildings.length} 台設備與 ${fmt(imported.cash)} C 取代目前工廠。建議先匯出目前進度。</p><div class="settings-actions"><button class="secondary-button" id="backup-before-import">先匯出目前存檔</button><button class="primary-button" id="confirm-import" style="margin:0">確認匯入</button></div>`,'IMPORT FACTORY');$('modal-content').dataset.kind='import';$('backup-before-import').onclick=exportSave;$('confirm-import').onclick=async()=>{state=imported;state.savedAt=Date.now();undo=[];selected=null;cancelTool();renderBuildings();renderUI();fitCamera();await persist();closeModal();notify('存檔已匯入');};}catch{notify('存檔格式錯誤或版本不相容，原本進度已保留');}};
async function persist(){try{await saveGame(state);storageOK=true;$('save-label').textContent='進度已儲存於本機';}catch{storageOK=false;$('save-label').textContent='儲存失敗，請匯出備份';}}
$('save-now').onclick=async()=>{await persist();notify(storageOK?'工廠進度已儲存':'無法儲存，請從設定匯出備份');};
$('pause-button').onclick=()=>{state.paused=!state.paused;renderUI();persist();};$('speed-button').onclick=()=>{state.speed=state.speed===1?3:1;renderUI();persist();};
$('undo-button').onclick=()=>{
 const action=undo.pop();if(!action)return;
 if(action.kind==='add'){for(const id of action.ids){const r=remove(state,id);if(r.error)notify(r.error);}}
 if(action.kind==='rotate'){const b=state.buildings.find(b=>b.id===action.id);if(b)b.dir=action.dir;}
 if(action.kind==='move'){const b=state.buildings.find(b=>b.id===action.id);if(b&&!at(state,action.x,action.y)){b.x=action.x;b.y=action.y;}}
 if(action.kind==='remove'){const b=action.building,r=place(state,b.type,b.x,b.y,b.dir);if(r.error){undo.push(action);notify(r.error);return;}}
 selected=null;renderUI();persist();notify('已撤銷上一步操作');
};

function resize(){const r=$('canvas-wrap').getBoundingClientRect();width=r.width;height=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
function fitCamera(){resize();camera.zoom=Math.max(.45,Math.min(1.15,(width-35)/(9*TILE),(height-90)/(8*TILE)));camera.x=(width-9*TILE*camera.zoom)/2;camera.y=(height-8*TILE*camera.zoom)/2;}
new ResizeObserver(()=>{const old=width;resize();if(Math.abs(old-width)>70)fitCamera();}).observe($('canvas-wrap'));
function tileFromPoint(x,y){return{x:Math.floor((x-camera.x)/camera.zoom/TILE),y:Math.floor((y-camera.y)/camera.zoom/TILE)};}
function localPoint(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
function zoomAt(factor,x=width/2,y=height/2){const z=Math.max(.4,Math.min(2,camera.zoom*factor)),f=z/camera.zoom;camera.x=x-(x-camera.x)*f;camera.y=y-(y-camera.y)*f;camera.zoom=z;}
$('zoom-in').onclick=()=>zoomAt(1.2);$('zoom-out').onclick=()=>zoomAt(1/1.2);$('zoom-fit').onclick=fitCamera;
$('heat-toggle').onclick=()=>{heatView=!heatView;$('heat-toggle').setAttribute('aria-pressed',String(heatView));};
canvas.addEventListener('wheel',e=>{e.preventDefault();const p=localPoint(e);zoomAt(Math.exp(-e.deltaY*.001),p.x,p.y);},{passive:false});
function clickTile(tile){
 if(busy)return;
 if(tile.x===8&&tile.y===2){notify('出貨站：將金屬板或工業零件沿輸送帶送進來，自動出售並累積訂單。');return;}
 if(tile.x<0||tile.y<0||tile.x>=12||tile.y>=12)return;
 if(moving){const b=state.buildings.find(b=>b.id===moving),err=b?canPlace({...state,cash:1e10},b.type,tile.x,tile.y):'找不到設備';if(err){notify(err);return;}undo.push({kind:'move',id:b.id,x:b.x,y:b.y});b.x=tile.x;b.y=tile.y;moving=null;selected=b.id;updateHint();renderUI();persist();return;}
 const b=at(state,tile.x,tile.y);
 if(b){selected=b.id;tool=null;ghost=null;renderBuildings();updateHint();renderInspector();if(isMobile())sheet('inspect');return;}
 if(tile.x>=state.size||tile.y>=state.size){showResearch();return;}
 if(tool){ghost=tile;updateHint();renderInspector();return;}
 selected=null;renderInspector();if(oreAt(tile.x,tile.y))notify('礦石礦點：在這裡放置採掘機，每秒產出 2 礦石');else if(coalAt(tile.x,tile.y))notify('燃料礦點：在這裡放置採掘機，每秒產出 1 燃料');
}
function pathBetween(a,b){const result=[];let x=a.x,y=a.y;result.push({x,y});while(x!==b.x){x+=Math.sign(b.x-x);result.push({x,y});}while(y!==b.y){y+=Math.sign(b.y-y);result.push({x,y});}return result;}
function confirmPath(path){
 const nodes=path.filter(p=>!at(state,p.x,p.y));let err=null;for(const p of nodes){err=canPlace({...state,cash:1e10},'belt',p.x,p.y);if(err)break;}
 if(err){notify(err);pathPreview=[];return;}
 const cost=nodes.length*5;if(!nodes.length){pathPreview=[];return;}
 openModal('鋪設這段輸送帶',`<p>沿預覽路徑鋪設 ${nodes.length} 格輸送帶，花費 <b>${cost} C</b>。轉角方向會自動連接，最後一格依拖曳方向出貨。</p><div class="settings-actions"><button class="secondary-button" id="cancel-path">取消</button><button class="primary-button" id="confirm-path" style="margin:0" ${state.cash<cost?'disabled':''}>${state.cash<cost?'資金不足':`確認鋪設 ${cost} C`}</button></div>`,'CONNECT YOUR FACTORY');$('modal-content').dataset.kind='path';
 $('cancel-path').onclick=()=>{pathPreview=[];closeModal();};$('confirm-path').onclick=()=>{const ids=[];for(let i=0;i<path.length;i++){const p=path[i];if(at(state,p.x,p.y))continue;const n=path[i+1]||{x:p.x+(i?Math.sign(p.x-path[i-1].x):DIRECTIONS[direction][0]),y:p.y+(i?Math.sign(p.y-path[i-1].y):DIRECTIONS[direction][1])};const dir=DIRECTIONS.findIndex(([dx,dy])=>dx===n.x-p.x&&dy===n.y-p.y),r=place(state,'belt',p.x,p.y,dir<0?direction:dir);if(r.error){notify(r.error);break;}ids.push(r.building.id);}if(ids.length)undo.push({kind:'add',ids});pathPreview=[];ghost=null;renderUI();updateHint();persist();closeModal();notify(`已鋪設 ${ids.length} 格輸送帶`);};
}
canvas.addEventListener('pointerdown',e=>{
 if(busy)return;const p=localPoint(e);pointers.set(e.pointerId,p);canvas.setPointerCapture(e.pointerId);
 if(pointers.size===2){const[a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.x-b.x,a.y-b.y),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};drag=null;pathPreview=[];return;}
 if(pointers.size>2)return;
 drag={start:p,last:p,tile:tileFromPoint(p.x,p.y),moved:false,pan:e.button===1||e.altKey||tool!=='belt',id:e.pointerId};
});
canvas.addEventListener('pointermove',e=>{
 const p=localPoint(e);hover=tileFromPoint(p.x,p.y);$('tile-coord').textContent=`X ${String(hover.x+1).padStart(2,'0')} · Y ${String(hover.y+1).padStart(2,'0')}`;
 if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,p);
 if(pointers.size===2&&pinch){const[a,b]=[...pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};if(pinch.distance>0)zoomAt(distance/pinch.distance,mid.x,mid.y);camera.x+=mid.x-pinch.mid.x;camera.y+=mid.y-pinch.mid.y;pinch={distance,mid};return;}
 if(!drag||e.pointerId!==drag.id)return;
 if(Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>7)drag.moved=true;
 if(drag.moved){if(drag.pan){camera.x+=p.x-drag.last.x;camera.y+=p.y-drag.last.y;}else pathPreview=pathBetween(drag.tile,hover);}
 drag.last=p;
});
canvas.addEventListener('pointerup',e=>{
 pointers.delete(e.pointerId);if(pinch){if(pointers.size<2)pinch=null;drag=null;return;}
 if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
 if(!d.moved)clickTile(tileFromPoint(d.start.x,d.start.y));else if(!d.pan&&pathPreview.length>1)confirmPath([...pathPreview]);
});
canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);pinch=null;drag=null;pathPreview=[];});
canvas.addEventListener('pointerleave',()=>{if(!drag)hover=null;});
$('modal').addEventListener('close',()=>{pathPreview=[];$('modal-content').dataset.kind='';});
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea')||$('modal').open)return;
 if(e.key==='Escape'){cancelTool();closeSheet();return;}
 if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();}
 if(e.code==='Space'){e.preventDefault();$('pause-button').click();}
 if(document.activeElement===canvas){const delta={ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowUp:[0,-1]}[e.key];if(delta){e.preventDefault();hover=hover||{x:0,y:0};hover={x:Math.max(0,Math.min(11,hover.x+delta[0])),y:Math.max(0,Math.min(11,hover.y+delta[1]))};$('tile-coord').textContent=`X ${hover.x+1} · Y ${hover.y+1}`;}if(e.key==='Enter'){e.preventDefault();if(ghost)confirmBuild();else clickTile(hover||{x:0,y:0});}}
});

function draw(time){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 ctx.fillStyle='#14291f';ctx.fillRect(0,0,width,height);
 // Quiet chart-grid texture around the reclaimed industrial platform.
 ctx.strokeStyle='#6c916510';ctx.lineWidth=.6;for(let x=(camera.x%28);x<width;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}for(let y=(camera.y%28);y<height;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
 ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
 const s=state.size;
 ctx.fillStyle='#07191055';ctx.fillRect(5,8,s*TILE+5,s*TILE+5);
 for(let y=0;y<12;y++)for(let x=0;x<12;x++){
  const locked=x>=s||y>=s,px=x*TILE,py=y*TILE;
  ctx.fillStyle=locked?((x+y)%2?'#1b302316':'#2437291c'):((x+y)%2?'#31452f':'#344832');ctx.fillRect(px+1,py+1,TILE-2,TILE-2);
  ctx.strokeStyle=locked?'#76926712':'#72956625';ctx.lineWidth=1;ctx.strokeRect(px+.5,py+.5,TILE-1,TILE-1);
  if(!locked){ctx.fillStyle='#94ae6930';ctx.fillRect(px+5,py+5,2,2);ctx.fillRect(px+TILE-7,py+TILE-7,2,2);}
  if(oreAt(x,y)||coalAt(x,y)){ctx.globalAlpha=locked?.18:1;drawOre(ctx,px+3,py+3,TILE-6,coalAt(x,y));ctx.globalAlpha=1;}
 }
 // Platform perimeter and worn yellow safety markings.
 ctx.strokeStyle='#a4ad7560';ctx.lineWidth=3;ctx.strokeRect(-2,-2,s*TILE+4,s*TILE+4);
 for(let i=0;i<s*TILE;i+=28){ctx.strokeStyle='#b6aa6760';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(i,-5);ctx.lineTo(i+8,-5);ctx.stroke();ctx.beginPath();ctx.moveTo(-5,i);ctx.lineTo(-5,i+8);ctx.stroke();}
 const hx=8*TILE,hy=2*TILE;
 ctx.fillStyle='#38482c';ctx.fillRect(hx+1,hy+1,TILE-2,TILE-2);ctx.strokeStyle='#baa76d';ctx.lineWidth=1;ctx.strokeRect(hx+3,hy+3,TILE-6,TILE-6);
 ctx.fillStyle='#c3b980';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText('出貨站',hx+TILE/2,hy+43);ctx.strokeStyle='#c4b27a';ctx.lineWidth=1.5;ctx.strokeRect(hx+18,hy+13,20,16);ctx.beginPath();ctx.moveTo(hx+18,hy+13);ctx.lineTo(hx+28,hy+19);ctx.lineTo(hx+38,hy+13);ctx.moveTo(hx+28,hy+19);ctx.lineTo(hx+28,hy+29);ctx.stroke();
 if(heatView){for(const b of state.buildings.filter(v=>v.type==='reactor'||v.type==='exchanger'))for(const other of state.buildings.filter(v=>(b.type==='reactor'?v.type==='exchanger':v.type==='cooler')&&Math.abs(v.x-b.x)+Math.abs(v.y-b.y)===1)){ctx.strokeStyle=b.type==='reactor'?'#f0ba7755':'#a6d6c655';ctx.lineWidth=17;ctx.beginPath();ctx.moveTo((b.x+.5)*TILE,(b.y+.5)*TILE);ctx.lineTo((other.x+.5)*TILE,(other.y+.5)*TILE);ctx.stroke();}}
 const visualTime=motion&&!state.paused?time:0;
 for(const b of [...state.buildings].sort((a,b)=>(a.type==='belt'?0:1)-(b.type==='belt'?0:1))){
  const x=b.x*TILE,y=b.y*TILE,active=b.status==='運轉中'||b.status==='運輸中'||b.rate>0;
  if(b.id===selected){ctx.fillStyle='#e6c68c19';ctx.fillRect(x,y,TILE,TILE);ctx.strokeStyle='#e7c387';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,TILE-4,TILE-4);}
  drawMachine(ctx,b.type,x+4,y+4,TILE-8,b.dir,active,visualTime,b.heat);
  const inv=['belt','warehouse'].includes(b.type)?b.inv:b.out;
  if(total(inv)&&b.type==='belt'){let i=0;for(const [item,n]of Object.entries(inv)){if(n<=0)continue;const v=motion&&!state.paused?(time*.6+i*.3)%1:.5,[dx,dy]=DIRECTIONS[b.dir],cx=x+TILE/2+dx*(v-.5)*30,cy=y+TILE/2+dy*(v-.5)*30;ctx.fillStyle={ore:'#c2c2aa',coal:'#323c32',plate:'#a3bac2',part:'#cfbf8e'}[item];ctx.strokeStyle='#253223';ctx.lineWidth=1;ctx.fillRect(cx-4,cy-4,8,8);ctx.strokeRect(cx-4,cy-4,8,8);i++;}}
  if(!['belt','solar','warehouse'].includes(b.type)){ctx.fillStyle=['出口堵塞','換熱能力不足','安全降載','缺少電力'].includes(b.status)?'#e3b071':active?'#b1cd8e':'#667e5c';ctx.beginPath();ctx.arc(x+TILE-10,y+10,2.4,0,Math.PI*2);ctx.fill();}
  if(heatView&&['reactor','exchanger','cooler'].includes(b.type)){ctx.fillStyle='#17281be8';ctx.fillRect(x+3,y+TILE-17,TILE-6,14);ctx.font='9px sans-serif';ctx.fillStyle=b.type==='reactor'?'#efc084':'#bed5b3';ctx.textAlign='center';ctx.fillText(b.type==='reactor'?`${fmt(b.heat)} / 160`:`${fmt(b.rate,1)} / s`,x+TILE/2,y+TILE-7);}
 }
 const previews=pathPreview.length?pathPreview:ghost?[ghost]:hover&&tool?[hover]:[];
 for(let i=0;i<previews.length;i++){const p=previews[i],error=canPlace(state,tool||'belt',p.x,p.y),type=pathPreview.length?'belt':tool;if(!type)continue;ctx.fillStyle=error?'#df8b652a':'#e5c38725';ctx.fillRect(p.x*TILE,p.y*TILE,TILE,TILE);ctx.strokeStyle=error?'#c88967':'#e5c387';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(p.x*TILE+2,p.y*TILE+2,TILE-4,TILE-4);ctx.setLineDash([]);ctx.globalAlpha=.6;let dir=direction;if(pathPreview[i+1]){const n=pathPreview[i+1];dir=DIRECTIONS.findIndex(([dx,dy])=>dx===n.x-p.x&&dy===n.y-p.y);}drawMachine(ctx,type,p.x*TILE+4,p.y*TILE+4,TILE-8,dir<0?direction:dir,true,visualTime);ctx.globalAlpha=1;}
 if(hover&&!tool&&hover.x>=0&&hover.y>=0&&hover.x<s&&hover.y<s){ctx.strokeStyle='#c7d8ad66';ctx.lineWidth=1.5;ctx.strokeRect(hover.x*TILE+2,hover.y*TILE+2,TILE-4,TILE-4);}
 ctx.restore();
 const grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,'#0d211c90');grad.addColorStop(.15,'#0d211c00');grad.addColorStop(.85,'#0d211c00');grad.addColorStop(1,'#0d211c90');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
}
let lastTime=performance.now(),accumulator=0,lastDraw=0;
function frame(now){const dt=Math.min(5,(now-lastTime)/1000);lastTime=now;if(!document.hidden){if(!busy&&!state.paused){accumulator+=dt*state.speed;let changed=false;while(accumulator>=1){tick(state);accumulator--;changed=true;}if(changed)renderUI();}if(now-lastDraw>=(motion?30:150)){draw(now/1000);lastDraw=now;}}requestAnimationFrame(frame);}
async function settleOffline(seconds){
 if(seconds<10||state.paused)return;
 const amount=Math.min(28800,Math.floor(seconds)),oldCash=state.cash,oldParts=state.stats.shipped,oldResearch=state.research;busy=true;document.body.classList.add('busy');$('close-modal').disabled=true;
 if(amount>60){
  openModal('工廠正在交接班',`<p>正在計算離線 ${fmt(amount)} 秒的工廠運作，請稍候。</p>`,'OFFLINE PROGRESS');$('modal-content').dataset.kind='offline-busy';
  try{state=await new Promise((resolve,reject)=>{const worker=new Worker('./offline-worker.js',{type:'module'});const timer=setTimeout(()=>{worker.terminate();reject(new Error('timeout'));},15000);worker.onmessage=({data})=>{clearTimeout(timer);worker.terminate();data.error?reject(new Error(data.error)):resolve(data.state);};worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject(new Error('worker'));};worker.postMessage({state,seconds:amount});});}
  catch{advance(state,amount);}
 }else advance(state,amount);
 busy=false;document.body.classList.remove('busy');$('close-modal').disabled=false;accumulator=0;state.savedAt=Date.now();renderUI();await persist();
 const blocks=state.buildings.filter(b=>['出口堵塞','缺少電力','等待燃料','換熱能力不足','安全降載'].includes(b.status));
 openModal('歡迎回到工廠',`<p class="modal-lead">你離開時，工廠仍在繼續運轉。</p><p>本次結算 ${amount>=3600?(amount/3600).toFixed(1)+' 小時':Math.floor(amount/60)+' 分 '+amount%60+' 秒'}${seconds>28800?'，已套用 8 小時上限':''}。</p><div class="offline-grid"><div><span>新增資金</span><strong>+${fmt(state.cash-oldCash)} C</strong></div><div><span>交付零件</span><strong>+${fmt(state.stats.shipped-oldParts)} 件</strong></div><div><span>研究產出</span><strong>+${fmt(state.research-oldResearch)} RP</strong></div><div><span>目前待處理設備</span><strong>${blocks.length} 台</strong></div></div><p>${blocks.length?'有設備等待物料或出貨，點選平台設備可查看目前原因。':'目前生產線運作穩定。選一個新目標，繼續擴大工廠。'}</p><button class="primary-button" id="offline-done">回到工廠</button>`,'WHILE YOU WERE AWAY');$('modal-content').dataset.kind='offline';$('offline-done').onclick=closeModal;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();persist();}else{lastTime=performance.now();if(hiddenAt&&!busy){const seconds=Math.floor((Date.now()-hiddenAt)/1000);hiddenAt=0;settleOffline(seconds);}}});
window.addEventListener('pagehide',()=>{persist();});
async function init(){
 const loaded=await loadGame();if(loaded)state=loaded;renderBuildings();renderUI();fitCamera();requestAnimationFrame(frame);
 const away=loaded?Math.max(0,Math.floor((Date.now()-state.savedAt)/1000)):0;
 if(away>=10&&!state.paused)await settleOffline(away);
 else if(!loaded){showHelp(true);}
 await persist();setInterval(()=>{if(!busy&&!document.hidden)persist();},15000);
}
init();
