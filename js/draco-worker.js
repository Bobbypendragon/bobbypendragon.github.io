// Draco decoding off the main thread, so unpacking a station never freezes scrolling. A plain worker file from this
// site (the page's CSP allows it through script-src 'self'; blob: workers and fetch stay blocked), with the plain
// JavaScript decoder, no WebAssembly. Receives { id, buffer, config }, answers { id, geometry } or { id, error }.
//
// The decode step is adapted from three.js examples/jsm/loaders/DRACOLoader.js (MIT licence, copyright three.js
// authors), where it lives inside DRACOLoader's own worker.

importScripts( 'vendor/three/draco_decoder.js' );

let pending = null;
const module = () => pending || ( pending = new Promise( ( resolve ) => {
	self.DracoDecoderModule( { onModuleLoaded: ( draco ) => resolve( { draco } ) } );
} ).then( ( m ) => m.draco ) );

function dataType( draco, name ) {
	switch ( name ) {
		case 'Float32Array': return draco.DT_FLOAT32;
		case 'Int8Array': return draco.DT_INT8;
		case 'Int16Array': return draco.DT_INT16;
		case 'Int32Array': return draco.DT_INT32;
		case 'Uint8Array': return draco.DT_UINT8;
		case 'Uint16Array': return draco.DT_UINT16;
		case 'Uint32Array': return draco.DT_UINT32;
	}
	return draco.DT_FLOAT32;
}

function decodeAttribute( draco, decoder, geom, name, typeName, attribute ) {
	const TypedArray = self[ typeName ];
	const count = geom.num_points();
	const itemSize = attribute.num_components();
	const srcStride = itemSize * TypedArray.BYTES_PER_ELEMENT;
	const dstStride = Math.ceil( srcStride / 4 ) * 4;
	const ptr = draco._malloc( count * srcStride );
	decoder.GetAttributeDataArrayForAllPoints( geom, attribute, dataType( draco, typeName ), count * srcStride, ptr );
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
			const attribute = decoder.GetAttributeByUniqueId( geom, config.attributeIDs[ name ] );
			const result = decodeAttribute( draco, decoder, geom, name, config.attributeTypes[ name ], attribute );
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

self.onmessage = ( { data } ) => {
	const { id, buffer, config } = data;
	module().then( ( draco ) => {
		const geometry = decode( draco, new Int8Array( buffer ), config );
		const transfer = geometry.attributes.map( ( a ) => a.array.buffer );
		transfer.push( geometry.index.array.buffer );
		self.postMessage( { id, geometry }, transfer );
	} ).catch( ( e ) => self.postMessage( { id, error: String( e && e.message || e ) } ) );
};
