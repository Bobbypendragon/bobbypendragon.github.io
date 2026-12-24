// Opens the site's packed 3D models (made by journey/tools/pack_mesh.mjs) and gives back a plain .glb.
// js/open-model.js runs this file as a worker, or on the page itself if a worker can't start. Plain JavaScript on purpose:
// the site's security policy allows no WebAssembly, and Draco's plain decoder took two to three seconds for one model.
//
// How a mesh is packed: triangles in an order where each usually shares an edge with a recent one, so most need one
// small number. Points and their colours, directions and light-map places are whole numbers, stored as the difference
// from a guess made from their neighbours. The numbers go through rANS, an entropy coder, with separate statistics
// for each kind of number.
globalThis.unpackModel = function ( json, bytes ) {
	const gltf = JSON.parse( json ), view = new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );
	// ---- statistics: one table for each kind of number
	let q = 12;
	const kinds = view.getUint32( 0, true ), words = view.getUint32( 4, true ), SLOT = view.getUint32( 8, true ), SLOTS = 1 << SLOT, MASK = SLOTS - 1;
	const small = () => { let v = 0, s = 0, b; do { b = bytes[ q ++ ]; v |= ( b & 127 ) << s; s += 7; } while ( b & 128 ); return v; };
	const T = new Uint32Array( kinds << SLOT );
	for ( let k = 0; k < kinds; k ++ ) {
		let start = 0, sym = 0;
		while ( start < SLOTS ) {
			const f = small();
			if ( f === 0 ) { sym += small() + 1; continue; }
			T.fill( ( sym << 24 | start << 12 | f - 1 ) >>> 0, ( k << SLOT ) + start, ( k << SLOT ) + start + f );
			start += f;
			sym ++;
		}
	}
	// ---- the coded numbers, then the plain low bits of the big ones. The running state lives in typed arrays: as plain
	// variables its large values would each become an object, which is ten times slower.
	const X = new Uint32Array( 1 ), S = new Int32Array( 4 ); // X: the coder. S: where we are in the words; in the low bits; bits held; how many
	const w = q + ( q & 1 );
	X[ 0 ] = view.getUint32( w, true );
	S[ 0 ] = w + 4;
	S[ 1 ] = w + words * 2;
	const low = ( n ) => {
		let held = S[ 3 ], acc = S[ 2 ], p = S[ 1 ];
		while ( held < n ) { acc |= bytes[ p ++ ] << held; held += 8; }
		S[ 1 ] = p;
		S[ 2 ] = acc >>> n;
		S[ 3 ] = held - n;
		return acc & ( 1 << n ) - 1;
	};
	const next = ( k ) => {
		const x = X[ 0 ], e = T[ k << SLOT | x & MASK ];
		let y = ( Math.imul( ( e & 4095 ) + 1, x >>> SLOT ) >>> 0 ) + ( x & MASK ) - ( e >>> 12 & 4095 );
		if ( y < 65536 ) { const w = S[ 0 ]; y = ( y << 16 | bytes[ w ] | bytes[ w + 1 ] << 8 ) >>> 0; S[ 0 ] = w + 2; }
		X[ 0 ] = y;
		return e >>> 24;
	};
	const whole = ( t ) => { if ( t < 16 ) return t; const n = ( t >> 2 ) - 2; return ( 4 | t & 3 ) << n | low( n ); }; // a token and its low bits

	const out = [];
	let size = 0;
	const add = ( array, target ) => {
		const i = gltf.bufferViews.length;
		gltf.bufferViews.push( { buffer: 0, byteOffset: size, byteLength: array.byteLength, target } );
		out.push( [ size, array ] );
		size += array.byteLength + 3 & ~ 3;
		return i;
	};
	gltf.bufferViews = [];
	for ( const mesh of gltf.meshes ) for ( const prim of mesh.primitives ) {
		const { t: tris, v: count, p: places, a: attrs, k } = prim.pack;
		delete prim.pack;
		// ---- triangles. Corners point at a "place"; one place can have several points (a hard edge has two directions).
		const index = count > 65535 ? new Uint32Array( tris * 3 ) : new Uint16Array( tris * 3 );
		const placeOf = new Int32Array( count ), older = new Int32Array( count ), newest = new Int32Array( places ).fill( - 1 );
		const near = new Int32Array( count ), A = new Int32Array( count ).fill( - 1 ), B = new Int32Array( count ), O = new Int32Array( count ); // guesses: a neighbour, or the far corner of a parallelogram
		const pNear = new Int32Array( places ), pA = new Int32Array( places ).fill( - 1 ), pB = new Int32Array( places ), pO = new Int32Array( places );
		const E = new Int32Array( 32 * 3 ), R = new Int32Array( 16 ); // recent edges (as points) and recent places
		let en = 0, rn = 0, hp = 0, hw = 0, was = 0, i = 0;
		const place = ( c, from ) => {
			const t = next( k + c );
			if ( t === 0 ) { pNear[ hp ] = from; newest[ hp ] = - 1; R[ rn ++ & 15 ] = hp; return hp ++; }
			if ( t < 17 ) return R[ rn - t & 15 ];
			const p = hp - 1 - whole( next( k + 5 ) );
			R[ rn ++ & 15 ] = p;
			return p;
		};
		const point = ( p, guess, c, from ) => { // which of the place's points: the guess, a new one, or an earlier one
			if ( newest[ p ] >= 0 ) {
				let t = next( k + c );
				if ( t === 0 ) return guess;
				if ( t > 1 ) { let n = newest[ p ]; while ( t -- > 2 ) n = older[ n ]; return n; }
			}
			placeOf[ hw ] = p;
			older[ hw ] = newest[ p ];
			newest[ p ] = hw;
			near[ hw ] = from < 0 ? Math.max( 0, hw - 1 ) : from;
			return hw ++;
		};
		for ( let n = 0; n < tris; n ++ ) {
			const e = next( k + was );
			was = e === 0 ? 0 : e < 32 ? 1 : 2;
			let a, b, c;
			if ( e < 32 ) {
				const s = ( en - 1 - e & 31 ) * 3, ga = E[ s ], gb = E[ s + 1 ], go = E[ s + 2 ], pa = placeOf[ ga ], pb = placeOf[ gb ], hadP = hp;
				const both = next( k + 6 ); // usually the triangle carries on from its neighbour smoothly
				a = both & 1 ? point( pa, ga, 7, - 1 ) : ga;
				b = both & 2 ? point( pb, gb, 7, a ) : gb;
				const pc = place( 3, pb ), had = hw;
				if ( hp > hadP ) { pA[ pc ] = pa; pB[ pc ] = pb; pO[ pc ] = placeOf[ go ]; }
				c = point( pc, newest[ pc ], 8, b );
				if ( hw > had && a === ga && b === gb ) { A[ c ] = a; B[ c ] = b; O[ c ] = go; }
			} else {
				const pa = place( 4, Math.max( 0, hp - 1 ) );
				a = point( pa, newest[ pa ], 9, - 1 );
				const pb = place( 4, pa );
				b = point( pb, newest[ pb ], 9, a );
				const pc = place( 4, pb );
				c = point( pc, newest[ pc ], 9, b );
			}
			let s = ( en ++ & 31 ) * 3; E[ s ] = a; E[ s + 1 ] = c; E[ s + 2 ] = b; // as the neighbour across each edge will see them
			s = ( en ++ & 31 ) * 3; E[ s ] = c; E[ s + 1 ] = b; E[ s + 2 ] = a;
			if ( e === 32 ) { s = ( en ++ & 31 ) * 3; E[ s ] = b; E[ s + 1 ] = a; E[ s + 2 ] = c; }
			index[ i ++ ] = a;
			index[ i ++ ] = b;
			index[ i ++ ] = c;
		}
		// ---- the points' numbers
		prim.attributes = {};
		for ( const at of attrs ) {
			const { n: name, c: size, m: mode, k: kind, i: accessor } = at, isPlace = name === 'POSITION', many = isPlace ? places : count;
			const V = new Int32Array( many * size ), nr = isPlace ? pNear : near, a = isPlace ? pA : A, b = isPlace ? pB : B, o = isPlace ? pO : O;
			numbers( V, many, size, mode, kind, nr, a, b, o, older );
			prim.attributes[ name ] = accessor;
			gltf.accessors[ accessor ].bufferView = add( finish( at, V, many, isPlace ? placeOf : null, count ), 34962 );
		}
		gltf.accessors[ prim.indices ].bufferView = add( index, 34963 );
		gltf.accessors[ prim.indices ].componentType = count > 65535 ? 5125 : 5123;
	}

	// ---- the points' numbers: each is a guess from its neighbours plus a small correction
	function numbers( V, many, size, mode, kind, near, A, B, O, older ) {
		const usePara = ( mode & 1 ) !== 0, useOld = ( mode & 2 ) !== 0, flags = ( mode & 4 ) !== 0;
		let x = X[ 0 ], w = S[ 0 ], first = 0, same = 0;
		for ( let i = 0; i < many; i ++ ) {
			const at = i * size;
			let para = usePara && A[ i ] >= 0, r = near[ i ] * size;
			if ( useOld && older[ i ] >= 0 ) { r = older[ i ] * size; para = false; }
			let a = r, b = 0, o = 0;
			if ( para ) { a = A[ i ] * size; b = B[ i ] * size; o = O[ i ] * size; }
			if ( flags ) { // often nothing changes at all
				const e = T[ kind + 24 + ( para ? 2 : 0 ) + same << SLOT | x & MASK ];
				x = ( Math.imul( ( e & 4095 ) + 1, x >>> SLOT ) >>> 0 ) + ( x & MASK ) - ( e >>> 12 & 4095 );
				if ( x < 65536 ) { x = ( x << 16 | bytes[ w ] | bytes[ w + 1 ] << 8 ) >>> 0; w += 2; }
				same = e >>> 24;
				if ( same === 1 ) {
					if ( para ) for ( let j = 0; j < size; j ++ ) V[ at + j ] = V[ a + j ] + V[ b + j ] - V[ o + j ];
					else if ( i ) for ( let j = 0; j < size; j ++ ) V[ at + j ] = V[ a + j ];
					continue;
				}
			}
			const base = kind + ( para ? 12 : 0 );
			let level = first;
			for ( let j = 0; j < size; j ++ ) {
				const e = T[ base + j * 3 + level << SLOT | x & MASK ];
				x = ( Math.imul( ( e & 4095 ) + 1, x >>> SLOT ) >>> 0 ) + ( x & MASK ) - ( e >>> 12 & 4095 );
				if ( x < 65536 ) { x = ( x << 16 | bytes[ w ] | bytes[ w + 1 ] << 8 ) >>> 0; w += 2; }
				let t = e >>> 24;
				level = t === 0 ? 0 : t < 12 ? 1 : 2;
				if ( j === 0 ) first = level;
				if ( t > 15 ) { const n = ( t >> 2 ) - 2; t = ( 4 | t & 3 ) << n | low( n ); }
				const d = t >>> 1 ^ - ( t & 1 );
				V[ at + j ] = d + ( para ? V[ a + j ] + V[ b + j ] - V[ o + j ] : i ? V[ a + j ] : 0 );
			}
		}
		X[ 0 ] = x;
		S[ 0 ] = w;
	}

	// ---- whole numbers back to real ones
	function finish( at, V, many, placeOf, count ) {
		const f = Math.fround, { c: size } = at;
		if ( at.oct ) { // directions, folded onto an octahedron
			const N = new Float32Array( count * 3 ), scale = f( 2 / ( ( 1 << at.oct ) - 2 ) );
			for ( let i = 0; i < count; i ++ ) {
				let y = f( f( V[ i * 2 ] * scale ) - 1 ), z = f( f( V[ i * 2 + 1 ] * scale ) - 1 );
				const X = 1 - Math.abs( y ) - Math.abs( z ), over = X < 0 ? - X : 0;
				y += y < 0 ? over : - over;
				z += z < 0 ? over : - over;
				const d = 1 / Math.sqrt( X * X + y * y + z * z );
				N[ i * 3 ] = X * d; N[ i * 3 + 1 ] = y * d; N[ i * 3 + 2 ] = z * d;
			}
			return N;
		}
		if ( at.table ) { // colours: a list of the shades used
			const all = at.all, C = new Uint16Array( count * all ).fill( at.rest ), table = at.table;
			for ( let i = 0; i < count; i ++ ) for ( let j = 0; j < size; j ++ ) C[ i * all + j ] = table[ V[ i * size + j ] ];
			return C;
		}
		const F = new Float32Array( count * size ), step = f( at.range / ( ( 1 << at.bits ) - 1 ) ), min = at.min.map( f );
		for ( let i = 0; i < count; i ++ ) {
			const s = ( placeOf ? placeOf[ i ] : i ) * size;
			for ( let j = 0; j < size; j ++ ) F[ i * size + j ] = f( V[ s + j ] * step ) + min[ j ];
		}
		return F;
	}

	// ---- one plain .glb
	gltf.buffers = [ { byteLength: size } ];
	let text = JSON.stringify( gltf );
	text += ' '.repeat( ( 4 - text.length % 4 ) % 4 );
	const glb = new ArrayBuffer( 28 + text.length + size ), head = new DataView( glb ), all = new Uint8Array( glb );
	[ 0x46546C67, 2, glb.byteLength, text.length, 0x4E4F534A ].forEach( ( v, i ) => head.setUint32( i * 4, v, true ) );
	for ( let i = 0; i < text.length; i ++ ) all[ 20 + i ] = text.charCodeAt( i );
	head.setUint32( 20 + text.length, size, true );
	head.setUint32( 24 + text.length, 0x004E4942, true );
	for ( const [ from, array ] of out ) all.set( new Uint8Array( array.buffer, array.byteOffset, array.byteLength ), 28 + text.length + from );
	return glb;
};
globalThis.modelBytes = function ( text ) { // base64 to bytes
	if ( Uint8Array.fromBase64 ) return Uint8Array.fromBase64( text ); // quick where the browser has it
	const bin = atob( text ), bytes = new Uint8Array( bin.length );
	for ( let i = 0; i < bin.length; i ++ ) bytes[ i ] = bin.charCodeAt( i );
	return bytes;
};
if ( typeof document === 'undefined' && typeof postMessage === 'function' ) onmessage = ( { data } ) => {
	try {
		const glb = unpackModel( data.gltf, modelBytes( data.mesh ) );
		postMessage( { id: data.id, glb }, [ glb ] );
	} catch ( e ) {
		postMessage( { id: data.id, error: String( e ) } );
	}
};
