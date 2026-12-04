import {freshState,DEFS} from '../dist/engine.js';
// Layout and physics regression fixtures supply equipment stocks so each test
// isolates the transaction being exercised. Economy tests use real freshState.
export function factoryState(options){const s=freshState(options);if(options?.scenario==='legacy')for(const type of Object.keys(DEFS))s.crafting.inventory['kit_'+type]=1000;return s;}
