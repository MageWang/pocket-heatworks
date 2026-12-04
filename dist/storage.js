import {validateState} from './engine.js?v=0.11.0';
const FALLBACK='pocket-heatworks-save-v1';
let dbPromise;
function db(){return dbPromise??=new Promise((resolve,reject)=>{const req=indexedDB.open('pocket-heatworks',1);req.onupgradeneeded=()=>req.result.createObjectStore('saves');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
export async function saveGame(state){
 const copy=structuredClone(state);copy.savedAt=Date.now();
 try{const database=await db();await new Promise((resolve,reject)=>{const tx=database.transaction('saves','readwrite'),store=tx.objectStore('saves'),r=store.get('current');r.onsuccess=()=>{if(r.result)store.put(r.result,'previous');store.put(copy,'current');};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});state.savedAt=copy.savedAt;return 'indexeddb';}
 catch{const old=localStorage.getItem(FALLBACK);if(old)localStorage.setItem(FALLBACK+'-backup',old);localStorage.setItem(FALLBACK,JSON.stringify(copy));state.savedAt=copy.savedAt;return 'localstorage';}
}
export async function loadGame(){
 let candidates=[];
 try{const database=await db();candidates=await new Promise((resolve,reject)=>{const tx=database.transaction('saves','readonly'),store=tx.objectStore('saves');const a=store.get('current'),b=store.get('previous');tx.oncomplete=()=>resolve([a.result,b.result]);tx.onerror=()=>reject(tx.error);});}catch{}
 for(const name of[FALLBACK,FALLBACK+'-backup']){try{const str=localStorage.getItem(name);if(str)candidates.push(JSON.parse(str));}catch{}}
 candidates=candidates.filter(Boolean).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0));
 for(const v of candidates)try{return validateState(v);}catch{}
 return null;
}
