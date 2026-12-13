export const DRAG_THRESHOLD = 8;
export function dragIntent({panShortcut=false,tool=null,buildingId=null,movingId=null,connecting=false,removing=false,lineBuild=false}={}){
  if(panShortcut)return 'pan';
  if(removing)return 'remove';
  if(connecting)return 'connect';
  if(lineBuild&&tool)return tool==='belt'?'belt':'build';
  if(tool==='belt')return 'belt';
  if(tool)return 'idle';
  if(movingId!==null)return buildingId===movingId?'move':'idle';
  return 'pan';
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
