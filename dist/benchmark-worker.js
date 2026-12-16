import {createDriver} from './benchmark-runtime.js?v=0.12.8';
const dispatch=createDriver(message=>self.postMessage(message,[message.ids.buffer]));
self.onmessage=event=>dispatch(event.data);
