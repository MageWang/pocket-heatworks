import {freshState,makeBuilding,MAX_SIZE,validateState,total} from './engine.js?v=0.9.4';
export function createStressState(count=1000){
 if(![500,1000].includes(count))throw new Error('測試規模需為 500 或 1,000');
 const s=freshState({scenario:'legacy'});s.size=MAX_SIZE;s.tech=['thermal','land10','land12','land32'];s.order=10;s.tutorial={mode:'legacy',step:6,practiceId:null};s.buildings=[];s.nextId=1;s.cash=1e6;
 let remaining=count,row=0;
 while(remaining){const width=Math.min(32,remaining/2),cells=[];for(let x=0;x<width;x++)cells.push({x,y:row,dir:x===width-1?1:0});for(let x=width-1;x>=0;x--)cells.push({x,y:row+1,dir:x===0?3:2});for(let i=0;i<cells.length;i++){const p=cells[i];if(row===2&&p.x===8)continue;if(row===2&&p.x===7&&p.y===2)p.dir=1;if(row===2&&p.x===9&&p.y===3)p.dir=3;const b=makeBuilding(i===0?'warehouse':'belt',p.x,p.y,p.dir,s.nextId++);if(i%3===0)b.inv.gear=1;s.buildings.push(b);}remaining-=cells.length;row+=2;}
 // Split a loop around the fixed shipping station and keep two reserve buffers outside it.
 while(s.buildings.length<count){const b=makeBuilding('warehouse',31-(count-s.buildings.length-1),31,0,s.nextId++);b.inv.gear=1;s.buildings.push(b);}
 s.metrics={power:0,demand:0,used:0,surplus:0,supply:1,thermal:0,cooling:0,income:0};validateState(s);return s;
}
export const stressInventory=s=>s.buildings.reduce((n,b)=>n+total(b.inv)+total(b.out),0);
