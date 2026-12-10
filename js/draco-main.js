// Draco decoding on the main thread, for a page whose Content-Security-Policy allows no workers, no
// WebAssembly and no fetch. three.js's DRACOLoader decodes in a Web Worker built from a blob: URL and loads
// its decoder with fetch; both are blocked here. This subclass keeps everything else DRACOLoader does and
// replaces only the decode step, using the plain-JavaScript Draco decoder (draco_decoder.js), which the page
// loads as an ordinary script before this module.
//
// The decode functions below are adapted from three.js examples/jsm/loaders/DRACOLoader.js (MIT licence,
// copyright three.js authors), where they live inside the worker.

import { DRACOLoader } from './vendor/three/DRACOLoader.js';

let modulePending = null;

function dracoModule() {
	if ( ! modulePending ) {
		modulePending = new Promise( ( resolve, reject ) => {
			if ( typeof window.DracoDecoderModule !== 'function' ) {
				reject( new Error( 'Draco decoder script is missing' ) );
				return;
			}
			window.DracoDecoderModule( { onModuleLoaded: ( draco ) => resolve( { draco } ) } );
		} );
	}
	return modulePending.then( ( m ) => m.draco );
}

function dataType( draco, TypedArray ) {
	switch ( TypedArray ) {
		case Float32Array: return draco.DT_FLOAT32;
		case Int8Array: return draco.DT_INT8;
		case Int16Array: return draco.DT_INT16;
		case Int32Array: return draco.DT_INT32;
		case Uint8Array: return draco.DT_UINT8;
		case Uint16Array: return draco.DT_UINT16;
		case Uint32Array: return draco.DT_UINT32;
	}
	return draco.DT_FLOAT32;
}

function decodeAttribute( draco, decoder, geom, name, TypedArray, attribute ) {
	const count = geom.num_points();
	const itemSize = attribute.num_components();
	const srcStride = itemSize * TypedArray.BYTES_PER_ELEMENT;
	const dstStride = Math.ceil( srcStride / 4 ) * 4;
	const ptr = draco._malloc( count * srcStride );
	decoder.GetAttributeDataArrayForAllPoints( geom, attribute, dataType( draco, TypedArray ), count * srcStride, ptr );
	const src = new TypedArray( draco.HEAPF32.buffer, ptr, count * itemSize );
	let array;
	if ( srcStride === dstStride ) {
		array = src.slice();
	} else {
		const stride = dstStride / TypedArray.BYTES_PER_ELEMENT;
		array = new TypedArray( count * stride );
		for ( let i = 0; i < count; i ++ ) {
			for ( let j = 0; j < itemSize; j ++ ) array[ i * stride + j ] = src[ i * itemSize + j ];
		}
	}
	draco._free( ptr );
	return { name, count, itemSize, array, stride: dstStride / TypedArray.BYTES_PER_ELEMENT };
}

function decode( draco, bytes, config ) {
	const decoder = new draco.Decoder();
	const geom = new draco.Mesh();
	try {
		const status = decoder.DecodeArrayToMesh( bytes, bytes.byteLength, geom );
		if ( ! status.ok() || geom.ptr === 0 ) throw new Error( 'Draco decoding failed: ' + status.error_msg() );
		const out = { index: null, attributes: [] };
		for ( const name in config.attributeIDs ) {
			const TypedArray = globalThis[ config.attributeTypes[ name ] ];
			const attribute = decoder.GetAttributeByUniqueId( geom, config.attributeIDs[ name ] );
			const result = decodeAttribute( draco, decoder, geom, name, TypedArray, attribute );
			if ( name === 'color' ) result.vertexColorSpace = config.vertexColorSpace;
			out.attributes.push( result );
		}
		const numIndices = geom.num_faces() * 3;
		const ptr = draco._malloc( numIndices * 4 );
		decoder.GetTrianglesUInt32Array( geom, numIndices * 4, ptr );
		out.index = { array: new Uint32Array( draco.HEAPF32.buffer, ptr, numIndices ).slice(), itemSize: 1 };
		draco._free( ptr );
		return out;
	} finally {
		draco.destroy( geom );
		draco.destroy( decoder );
	}
}

export class MainThreadDracoLoader extends DRACOLoader {

	preload() {
		dracoModule();
		return this;
	}

	decodeGeometry( buffer, taskConfig ) {
		return dracoModule().then( ( draco ) =>
			this._createGeometry( decode( draco, new Int8Array( buffer ), taskConfig ) ) );
	}

	dispose() {
		return this;
	}

}
