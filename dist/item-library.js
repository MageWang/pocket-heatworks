import {RECIPES,DEFS} from './engine.js?v=0.11.0';
import {planCraft,craftCombined,baseRequirements,gatherAt} from './crafting.js?v=0.11.0';
import {ITEM_GROUPS,itemInfo,listItems,readySourceIndex,readyCount,resourceLocations,collectSource,collectReady,normalizeFavorites} from './inventory.js?v=0.11.0';
import {svg,itemCanvas} from './art.js?v=0.11.0';
const PREF_KEY='heatworks-item-library-v1';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=n=>n.toLocaleString('en-US');
const itemButton=(item,n)=>`<button type="button" class="library-ingredient" data-library-item="${item}"><span data-item-art="${item}"></span><span>${esc(itemInfo(item).name)} <b>${number(n)}</b></span></button>`;
function hydrate(root){for(const slot of root.querySelectorAll('[data-item-art]'))if(!slot.firstChild)slot.append(itemCanvas(slot.dataset.itemArt,36));}

export function createItemLibrary({getState,root,modal,onChange,onPlace,onLocate,onResearch,onPreferences,onNotice}){
 let prefs={};try{prefs=JSON.parse(localStorage.getItem(PREF_KEY)||'{}')||{};}catch{}
 let favorites=normalizeFavorites(prefs.favorites),view={group:ITEM_GROUPS[prefs.group]?prefs.group:'equipment',item:itemInfo(prefs.item)?prefs.item:'kit_miner',query:'',heldOnly:false,quantity:1,sources:false},history=[],visible=[],sourceRows=[],gridKey='',detailKey='';
 const $=id=>root.querySelector('#'+id),notice=text=>{if($('library-status'))$('library-status').textContent=text;onNotice?.(text);};
 function savePrefs(){try{localStorage.setItem(PREF_KEY,JSON.stringify({favorites,group:view.group,item:view.item}));}catch{}}
 function open(options={}){
  if(options.item&&itemInfo(options.item)){view.item=options.item;view.group=itemInfo(options.item).group;view.query='';view.heldOnly=false;view.quantity=1;view.sources=false;}
  if(options.group&&ITEM_GROUPS[options.group]){view.group=options.group;view.query='';view.heldOnly=false;}
  if(options.heldOnly!==undefined)view.heldOnly=options.heldOnly;
  history=[];view.sources=false;gridKey='';detailKey='';modal.classList.add('item-library-modal');root.dataset.kind='library';
  root.innerHTML=`<div class="item-library"><div class="library-toolbar"><div class="library-search-row"><label class="library-search">${svg('search')}<input id="library-search" type="search" placeholder="搜尋名稱或用途" aria-label="搜尋物品"></label><button type="button" class="library-clear" data-library-clear aria-label="清除搜尋">${svg('close')}</button><label class="library-held"><input id="library-held" type="checkbox">只看持有</label></div><div class="library-groups" aria-label="物品分類">${Object.entries(ITEM_GROUPS).map(([id,label])=>`<button type="button" data-library-group="${id}">${label}</button>`).join('')}</div><p id="library-status" role="status" aria-live="polite"></p></div><div class="library-main"><div class="library-catalog"><p id="library-count" class="library-result-count"></p><div id="library-grid" class="library-grid" aria-label="物品清單"></div></div><section id="library-detail" class="library-detail" aria-label="物品詳情"></section></div></div>`;
  $('library-search').value=view.query;$('library-held').checked=view.heldOnly;
  $('library-search').oninput=e=>{view.query=e.target.value;view.sources=false;if(view.query.trim()){view.heldOnly=false;$('library-held').checked=false;}refresh();};
  $('library-held').onchange=e=>{view.heldOnly=e.target.checked;refresh();};root.onclick=handle;refresh();
 }
 function select(item,remember=false){if(!itemInfo(item))return;if(remember)history.push({...view});if(history.length>12)history.shift();view.item=item;view.group=itemInfo(item).group;view.query='';view.heldOnly=false;view.quantity=1;view.sources=false;$('library-search').value='';$('library-held').checked=false;detailKey='';refresh();savePrefs();}
 function refresh(){
  if(!modal.open||root.dataset.kind!=='library'||!$('library-grid'))return;
  const s=getState(),bag=s.crafting.inventory,index=readySourceIndex(s);
  visible=listItems({group:view.group,query:view.query,heldOnly:view.heldOnly,bag});
  if(visible.length&&!visible.includes(view.item)){view.item=visible[0];view.quantity=1;view.sources=false;}
  for(const btn of root.querySelectorAll('[data-library-group]'))btn.setAttribute('aria-pressed',String(btn.dataset.libraryGroup===view.group&&!view.query.trim()));
  const key=JSON.stringify([visible,favorites,s.tech,view.query,view.group]);
  if(key!==gridKey){gridKey=key;$('library-grid').innerHTML=visible.map(id=>{const info=itemInfo(id),locked=info.recipe?.tech&&!s.tech.includes(info.recipe.tech);return`<button type="button" class="library-tile" data-library-select="${id}"><span class="library-item-art" data-item-art="${id}"></span><span class="library-item-name">${esc(info.name)}</span><span class="library-item-count" data-library-count="${id}"></span>${locked?`<span class="library-locked" aria-label="待研究">${svg('lock')}</span>`:favorites.includes(info.type)?`<span class="library-pinned" aria-label="已加入常用">${svg('star')}</span>`:''}</button>`;}).join('')||`<div class="library-empty"><p>沒有符合條件的物品</p><button type="button" class="secondary-button" data-library-reset>顯示全部物品</button></div>`;hydrate($('library-grid'));}
  for(const btn of root.querySelectorAll('[data-library-select]')){const id=btn.dataset.librarySelect;btn.setAttribute('aria-pressed',String(id===view.item));btn.setAttribute('aria-label',`${itemInfo(id).name}，背包 ${bag[id]||0} 件`);btn.querySelector('[data-library-count]').textContent=number(bag[id]||0);}
  $('library-count').textContent=`${visible.length} 種物品 · 格內數字為背包數量`;
  const nextDetailKey=JSON.stringify([visible.length>0,view.item,view.quantity,view.sources,history.length,bag,[...index],s.tech,favorites]);
  if(nextDetailKey!==detailKey){detailKey=nextDetailKey;const detail=$('library-detail'),same=detail.dataset.item===view.item&&detail.dataset.sources===String(view.sources),content=detail.querySelector('.library-detail-content'),scroll=same?content?.scrollTop||0:0,expanded=same&&detail.querySelector('.library-recipe')?.open;renderDetail(s,index);detail.dataset.item=view.item;detail.dataset.sources=String(view.sources);const next=detail.querySelector('.library-detail-content'),recipe=detail.querySelector('.library-recipe');if(recipe&&expanded)recipe.open=true;if(next)next.scrollTop=scroll;}
 }
 function renderDetail(s,index){
  const panel=$('library-detail');if(!visible.length){panel.innerHTML='<div class="library-empty">調整分類或搜尋後，可點物品查看配方。</div>';return;}
  const info=itemInfo(view.item),bag=s.crafting.inventory,recipe=info.recipe,plan=recipe?planCraft(s,recipe.id,view.quantity):null,ready=readyCount(index,info.id),stock=bag[info.id]||0,locked=recipe?.tech&&!s.tech.includes(recipe.tech),favorite=favorites.includes(info.type);
  const quantities=recipe&&!locked?`<div class="library-quantity" aria-label="製作份數">${[1,5,10].map(n=>`<button type="button" data-library-quantity="${n}" aria-pressed="${view.quantity===n}">${n} 份</button>`).join('')}<span>產出 ${number(recipe.count*view.quantity)} 個</span></div>`:'';
  let body;
  if(view.sources)body=renderSources(s,index,info,plan);
  else if(recipe){const consumed=Object.entries(plan.consumed||{}).filter(([,n])=>n>0),missing=Object.entries(plan.missing||{}),base=Object.entries(baseRequirements(recipe.id));body=`<div class="library-plan"><h4>本次背包用料</h4>${consumed.length?`<div class="library-ingredients">${consumed.map(([id,n])=>itemButton(id,n)).join('')}</div>`:locked?'<p>完成研究後可製作。</p>':'<p>尚無可用材料，先收取或採集。</p>'}${plan.error?`<p class="library-shortage" role="status">${esc(plan.error)}</p>`:'<p class="library-available">材料已備齊，含前置零件一起合成。</p>'}${missing.length?`<div class="library-ingredients">${missing.map(([id,n])=>itemButton(id,n)).join('')}</div>`:''}</div><details class="library-recipe"><summary>配方與材料換算</summary><p>直接配方</p><div class="library-ingredients">${Object.entries(recipe.inputs).map(([id,n])=>itemButton(id,n*view.quantity)).join('')}</div><p>基礎材料換算：${base.map(([id,n])=>`${itemInfo(id).name} ${number(n*view.quantity)}`).join('、')}</p><p>會優先使用現有零件；本次實際用料以上方清單為準。</p><p>自動生產：${DEFS[recipe.machine].name} · 每份 ${recipe.time/1000} 秒</p></details>`;}
  else{const locations=resourceLocations(s,info.id);body=`<p class="library-raw-note">可點礦點手採，或配置採掘機自動生產。手採不耗電。</p>${locations.length?`<button type="button" class="secondary-button" data-library-resource="${info.id}">定位${info.name}來源</button>`:'<p>目前開放的平台尚無可用礦點。</p>'}<div class="library-uses"><h4>可用於</h4>${RECIPES.filter(r=>r.inputs[info.id]).map(r=>`<button type="button" class="library-use" data-library-item="${r.output}">${itemInfo(r.output).name}</button>`).join('')}</div>`;}
  const actions=recipe?`${info.type&&stock>0?`<button type="button" class="primary-button" data-library-place="${info.type}">放置${info.name}（有 ${number(stock)} 個）</button>`:''}<button type="button" class="${info.type&&stock>0?'secondary-button':'primary-button'}" data-library-craft="${recipe.id}" ${plan.error?'disabled':''}>製作 ${number(recipe.count*view.quantity)} 個${info.name}</button>${locked?'<button type="button" class="secondary-button" data-library-research>前往研究</button>':`<button type="button" class="secondary-button" data-library-sources>${view.sources?'返回詳情':plan.error?'找缺料':'材料來源'}</button>`}`:`<button type="button" class="secondary-button" data-library-sources>${view.sources?'返回詳情':'取得來源'}</button>`;
  panel.innerHTML=`<div class="library-detail-content">${history.length?'<button type="button" class="library-back" data-library-back>返回上一個物品</button>':''}<div class="library-item-heading"><span class="library-large-art" data-item-art="${info.id}"></span><div><h3>${esc(info.name)}</h3><p>${esc(info.description)}</p></div>${info.type?`<button type="button" class="library-favorite" data-library-favorite="${info.type}" aria-pressed="${favorite}">${svg('star')}<span>${favorite?'移出常用':'加入常用'}</span></button>`:''}</div><div class="library-stocks"><span>背包可用 <b id="library-bag-count">${number(stock)}</b></span><span>場上待收 <b id="library-ready-count">${number(ready)}</b></span></div>${ready?`<button type="button" class="library-take-ready" data-library-take="${info.id}">收取待收 ${number(ready)} 件${info.name}</button>`:''}<p class="library-stock-note">製作只使用背包；場上物品需先收取。</p>${quantities}${body}</div><div class="library-primary-actions">${actions}</div>`;hydrate(panel);
 }
 function renderSources(s,index,info,plan){
  sourceRows=[];const ids=[info.id,...Object.keys(plan?.deficits||{})],unique=[...new Set(ids)],available=unique.filter(id=>readyCount(index,id)>0);
  let html=`<div class="library-sources"><h4>${plan?'補齊'+esc(info.name)+'材料':'取得'+esc(info.name)}</h4>`;
  for(const id of available){html+=`<h5>${esc(itemInfo(id).name)} · 待收 ${number(readyCount(index,id))} 件</h5>`;for(const source of index.get(id)){const i=sourceRows.push(source)-1;html+=`<div class="library-source-row"><div><span data-item-art="${id}"></span><span>${esc(source.label)}${Number.isInteger(source.x)?`<small>X ${source.x+1}、Y ${source.y+1}</small>`:''}<b>${number(source.count)} 件</b></span></div><div><button type="button" data-library-collect="${i}">收取</button>${source.kind==='building'||source.kind==='delivery'?`<button type="button" data-library-locate="${i}">定位</button>`:''}</div></div>`;}}
  const rawIds=plan?Object.keys(plan.missing||{}):[info.id];
  for(const id of rawIds){const locations=resourceLocations(s,id);if(!locations.length)continue;const source=locations[0],i=sourceRows.push(source)-1;html+=`<h5>${esc(itemInfo(id).name)} · ${plan?.missing[id]?`還缺 ${number(plan.missing[id])} 件`:'採集來源'}</h5><div class="library-source-row"><div><span data-item-art="${id}"></span><span>${source.label}<small>X ${source.x+1}、Y ${source.y+1}</small></span></div><div><button type="button" data-library-gather="${i}">手採 1 件</button><button type="button" data-library-locate="${i}">定位</button></div></div>`;}
  if(!sourceRows.length)html+='<p>目前沒有待收物料。可展開配方查看材料，或先開放相關礦點與科技。</p>';
  return html+'<p class="library-stock-note">待收數量不含機器內正在加工的投入材料。</p></div>';
 }
 function handle(e){
  if(root.dataset.kind!=='library')return;const btn=e.target.closest('button');if(!btn||btn.disabled)return;if($('library-status'))$('library-status').textContent='';const s=getState();
  if(btn.hasAttribute('data-library-clear')){view.query='';$('library-search').value='';}
  else if(btn.hasAttribute('data-library-reset')){view.query='';view.heldOnly=false;view.group='all';$('library-search').value='';$('library-held').checked=false;}
  else if(btn.dataset.libraryGroup){view.group=btn.dataset.libraryGroup;view.query='';view.sources=false;$('library-search').value='';history=[];savePrefs();}
  else if(btn.dataset.librarySelect){select(btn.dataset.librarySelect);return;}
  else if(btn.dataset.libraryItem){select(btn.dataset.libraryItem,true);return;}
  else if(btn.hasAttribute('data-library-back')){const previous=history.pop();if(previous){view=previous;$('library-search').value=view.query;$('library-held').checked=view.heldOnly;}}
  else if(btn.dataset.libraryQuantity){view.quantity=Number(btn.dataset.libraryQuantity);}
  else if(btn.dataset.libraryFavorite){const type=btn.dataset.libraryFavorite;if(favorites.includes(type))favorites=favorites.filter(id=>id!==type);else if(favorites.length<4)favorites.push(type);else{notice('常用列最多四項，請先移出一項再加入');return;}savePrefs();onPreferences?.();}
  else if(btn.hasAttribute('data-library-sources'))view.sources=!view.sources;
  else if(btn.dataset.libraryCraft){const result=craftCombined(s,btn.dataset.libraryCraft,view.quantity);if(result.error){notice(result.error);refresh();return;}notice(`已製作 ${itemInfo(result.recipe.output).name} ×${result.count}`);onChange?.(result,'craft');}
  else if(btn.dataset.libraryPlace){onPlace?.(btn.dataset.libraryPlace);return;}
  else if(btn.hasAttribute('data-library-research')){onResearch?.();return;}
  else if(btn.dataset.libraryResource){const source=resourceLocations(s,btn.dataset.libraryResource)[0];if(source)onLocate?.(source);return;}
  else if(btn.dataset.libraryTake){const result=collectReady(s,btn.dataset.libraryTake);if(result.error){notice(result.error);refresh();return;}notice(`已收取 ${itemInfo(result.item).name} ×${result.count}`);onChange?.(result,'collect');}
  else if(btn.hasAttribute('data-library-collect')){const source=sourceRows[Number(btn.dataset.libraryCollect)];if(!source)return;const result=collectSource(s,source.item,source);if(result.error){notice(result.error);refresh();return;}notice(`已收取 ${itemInfo(result.item).name} ×${result.count}`);onChange?.(result,'collect');}
  else if(btn.hasAttribute('data-library-gather')){const source=sourceRows[Number(btn.dataset.libraryGather)];if(!source)return;const result=gatherAt(s,source.x,source.y);if(result.error){notice(result.error);return;}notice(`已手採 ${itemInfo(result.item).name} ×1`);onChange?.(result,'gather');}
  else if(btn.hasAttribute('data-library-locate')){const source=sourceRows[Number(btn.dataset.libraryLocate)];if(source)onLocate?.(source);return;}
  else return;refresh();
 }
 return{open,refresh,getFavorites:()=>[...favorites]};
}
