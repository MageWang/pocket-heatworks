import {advance} from './engine.js?v=0.9.2';
self.onmessage=({data})=>{try{const {state,seconds}=data;advance(state,seconds);self.postMessage({state});}catch(e){self.postMessage({error:e.message});}};
