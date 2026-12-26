// Opens a packed model file (models/*.model.js) as a three.js scene. The unpacking runs in this site's own worker file
// (unpack.js), so it never freezes scrolling; if a worker can't start, it runs on the page. The worker starts as soon as
// this file loads, so it is ready before the model is.
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

const waiting = new Map();
let worker = null, nextId = 0;
const here = async ( m ) => { if ( ! globalThis.unpackModel ) await import( './unpack.js?v=f3514b8a' ); return globalThis.unpackModel( m.gltf, globalThis.modelBytes( m.mesh ) ); };
function giveUp() {
	worker = null;
	for ( const { model, resolve, reject } of waiting.values() ) here( model ).then( resolve, reject );
	waiting.clear();
}
try {
	worker = new Worker( new URL( './unpack.js?v=f3514b8a', import.meta.url ) );
	worker.onmessage = ( { data } ) => {
		const task = waiting.get( data.id );
		waiting.delete( data.id );
		if ( data.error ) task?.reject( new Error( data.error ) );
		else task?.resolve( data.glb );
	};
	worker.onerror = ( e ) => { e.preventDefault(); giveUp(); };
} catch ( e ) {
	worker = null;
}

export async function openModel( model ) { // model: the module, with gltf (its description) and mesh (the packed numbers)
	const glb = worker ? await new Promise( ( resolve, reject ) => {
		const id = nextId ++;
		waiting.set( id, { model, resolve, reject } );
		worker.postMessage( { id, gltf: model.gltf, mesh: model.mesh } );
	} ) : await here( model );
	return new GLTFLoader().parseAsync( glb, '' );
}
