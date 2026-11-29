export const DRAG_THRESHOLD = 8;
export const INPUT_SETTINGS_KEY = 'pocket-heatworks-input-v1';

export function dragIntent({panShortcut=false,port=false,tool=null,buildingId=null,selectedId=null,connecting=false,oneHandPan=false,removing=false,lineBuild=false}={}){
  if(panShortcut)return 'pan';
  if(removing)return 'remove';
  if(port)return 'connect';
  if(lineBuild&&tool)return tool==='belt'?'belt':'build';
  if(tool==='belt')return 'belt';
  if(!tool&&!connecting&&buildingId!==null)return oneHandPan&&buildingId!==selectedId?'pan':'move';
  if(oneHandPan&&!tool&&!connecting)return 'pan';
  return 'idle';
}
export function movedEnough(start,current){return Math.hypot(current.x-start.x,current.y-start.y)>DRAG_THRESHOLD;}
export function moveTarget(tile,start,current,zoom,tileSize){
  return {x:tile.x+Math.round((current.x-start.x)/(zoom*tileSize)),y:tile.y+Math.round((current.y-start.y)/(zoom*tileSize))};
}
export function navigationSnapshot(pointers){
  const pair=[...pointers.entries()].slice(0,2);if(pair.length<2)return null;
  const [[a,p],[b,q]]=pair;
  return {ids:[a,b],distance:Math.hypot(p.x-q.x,p.y-q.y),mid:{x:(p.x+q.x)/2,y:(p.y+q.y)/2}};
}
export function samePair(a,b){return a&&b&&a.ids[0]===b.ids[0]&&a.ids[1]===b.ids[1];}
export function loadInputSettings(storage){
  try{storage=storage||globalThis.localStorage;const data=JSON.parse(storage.getItem(INPUT_SETTINGS_KEY)||'null');return {oneHandPan:data?.oneHandPan===true};}catch{return {oneHandPan:false};}
}
export function saveInputSettings(storage,settings){
  try{storage=storage||globalThis.localStorage;storage.setItem(INPUT_SETTINGS_KEY,JSON.stringify({oneHandPan:settings.oneHandPan===true}));return true;}catch{return false;}
}
