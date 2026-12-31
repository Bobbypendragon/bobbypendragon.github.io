/* Builds the scenes in a worker, so the page stays smooth. */
import {build} from './stage-scenes.js?v=fa5e22c6';
onmessage=e=>{ const {name,N,Q}=e.data; try { const s=build(name,N,Q); postMessage({name,s},[...new Set(Object.values(s).filter(x=>x instanceof Float32Array).map(x=>x.buffer))]); } catch { postMessage({name}); } };
