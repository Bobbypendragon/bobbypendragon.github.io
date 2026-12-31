/* Builds the scenes in a worker, so the page stays smooth. */
import {build} from './stage-scenes.js?v=8c1e8682';
onmessage=e=>{ const {name,N,Q}=e.data; try { const s=build(name,N,Q); postMessage({name,s},[...new Set(Object.values(s).filter(x=>x instanceof Float32Array).map(x=>x.buffer))]); } catch { postMessage({name}); } };
