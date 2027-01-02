// Who and what fills the picture house: the light on every surface, the audience, the trees and bulbs, and what comes out of
// each film. cinema.js owns the page, the camera and the screen.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, CustomBlending, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, Object3D, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, Quaternion, SRGBColorSpace, ShaderMaterial, Vector2, Vector3, Vector4, ZeroFactor } from './vendor/three/three.module.js';

const clamp = ( v, a = 0, b = 1 ) => Math.max( a, Math.min( b, v ) ), mix = ( a, b, t ) => a + ( b - a ) * t, smooth = ( t ) => t * t * ( 3 - 2 * t );
export const B = ( x, y, z ) => new Vector3( x, z, - y ); // Blender's z-up metres to three's y-up

// ---- one light for every surface: the baked evening, dimmed; the film's own colour, from the screen; warm pools under the lamps
const LAMPS = [ [ - 8.6, - 0.6, 2.5 ], [ 8.8, - 1.7, 2.4 ], [ 0, 5.2, 1.5 ], [ - 4.9, - 2.8, 2.2 ], [ 5.75, - 3.7, 3.4 ], [ - 5.75, - 3.7, 3.4 ], [ 5.75, 2.9, 3.4 ], [ - 5.75, 2.9, 3.4 ] ];
export const light = { uTint: { value: new Color( 1, 1, 1 ) }, uFilm: { value: new Color( 0, 0, 0 ) }, uShow: { value: null }, uLit: { value: 0 }, uHouse: { value: 0.3 }, uHaze: { value: new Color( 0.5, 0.45, 0.6 ) }, uTime: { value: 0 }, uTall: { value: 900 }, uWave: { value: new Vector3( 0, 0, 1 ) }, uScreen: { value: B( 0, 7, 3.55 ) }, uLamp: { value: LAMPS.map( ( p ) => B( ...p ) ) } };
const lit = new Set();
// uShow is the film itself, shrunk to 32 x 20: soft enough to be its own glow. It colours the crowd from the side each part of
// the picture is on, and lies on the varnished stage as a reflection.
// bend: GLSL that moves `transformed` and its normal `grain` before the light falls on them (uniforms in m.userData.bend).
export function relight( m, { sway = 0, shine = 1, bend = '', name = '' } = {} ) {
	if ( ! m || lit.has( m ) ) return m;
	lit.add( m );
	const before = m.onBeforeCompile, key = m.customProgramCacheKey?.bind( m );
	m.onBeforeCompile = ( s, r ) => {
		before?.call( m, s, r );
		Object.assign( s.uniforms, light, m.userData.bend );
		s.vertexShader = `varying vec3 vAt; varying vec3 vGrain; uniform float uTime;\n${ bend ? bend.split( '//main' )[ 0 ] : '' }\n` + s.vertexShader.replace( '#include <project_vertex>', `
	vec3 grain = normal;
	${ bend ? bend.split( '//main' )[ 1 ] : '' }
	#ifdef USE_INSTANCING
	vAt = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz; vGrain = mat3( modelMatrix ) * ( mat3( instanceMatrix ) * grain );
	#else
	vAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vGrain = mat3( modelMatrix ) * grain;
	#endif
	${ sway ? `vec3 wind = vec3( sin( uTime * 1.3 + vAt.x * 0.9 + vAt.z * 0.7 ), 0.0, cos( uTime * 1.1 + vAt.x ) ) * ${ sway.toFixed( 3 ) } + vec3( sin( uTime * 5.0 + vAt.x * 7.0 + vAt.y * 9.0 ) ) * ${ ( sway * 0.35 ).toFixed( 4 ) };` : '' }
	#include <project_vertex>
	${ sway ? 'mvPosition.xyz += ( viewMatrix * vec4( wind, 0.0 ) ).xyz; gl_Position = projectionMatrix * mvPosition;' : '' }` );
		s.fragmentShader = `varying vec3 vAt; varying vec3 vGrain; uniform vec3 uWave; uniform vec3 uTint; uniform vec3 uFilm; uniform sampler2D uShow; uniform float uLit; uniform float uHouse; uniform vec3 uHaze; uniform vec3 uScreen; uniform vec3 uLamp[ ${ LAMPS.length } ];\n` + s.fragmentShader.replace( '#include <opaque_fragment>', `
	vec3 flatN = cross( dFdx( vAt ), dFdy( vAt ) ), nAt = normalize( dot( vGrain, vGrain ) > 0.01 ? vGrain : flatN ), eye = normalize( cameraPosition - vAt );
	vec3 toS = uScreen - vAt; float dS = length( toS ); toS /= dS;
	float sx = vAt.x / 6.4 + 0.5, soft = 0.06 + dS * 0.008; // softer the further the light has come
	vec3 side = ( texture2D( uShow, vec2( clamp( sx - soft, 0.06, 0.94 ), 0.36 ) ).rgb + texture2D( uShow, vec2( clamp( sx, 0.06, 0.94 ), 0.5 ) ).rgb + texture2D( uShow, vec2( clamp( sx + soft, 0.06, 0.94 ), 0.42 ) ).rgb ) / 3.0;
	float nS = dot( nAt, toS ), near = clamp( - toS.z * 1.6, 0.0, 1.0 ) * 46.0 / ( 14.0 + dS * dS ), film = ( max( nS * 0.88 + 0.12, 0.0 ) + 0.06 ) * near;
	float edge = pow( 1.0 - clamp( dot( nAt, eye ), 0.0, 1.0 ), 2.4 );
	float warm = 0.0;
	for ( int i = 0; i < ${ LAMPS.length }; i ++ ) { vec3 l = uLamp[ i ] - vAt; float d = dot( l, l ); warm += ( max( dot( nAt, l / sqrt( d ) ), 0.0 ) * 0.9 + 0.16 ) / ( 0.7 + d * 0.42 ); }
	vec3 base = diffuseColor.rgb;
	vec3 glow = mix( uFilm, side * dot( uFilm, vec3( 0.6 ) ), 0.65 );
	outgoingLight = outgoingLight * uTint + base * ( glow * film + vec3( 1.0, 0.56, 0.22 ) * warm * uHouse );
	float front = ( length( vec2( vAt.x * 0.7, vAt.z + 6.9 ) ) - uWave.x ) / uWave.z; // a breath of warm light leaving the screen
	outgoingLight += ( base + 0.04 ) * vec3( 1.5, 0.95, 0.42 ) * uWave.y * exp( - front * front * ( front > 0.0 ? 5.0 : 0.7 ) ) * ( 0.45 + 0.75 * max( nS, 0.0 ) );
	${ shine ? `float up = step( 0.2, vAt.y ); // a cool edge from the sky, and the film's own colour round every head and shoulder
	outgoingLight += uTint * vec3( 0.42, 0.5, 0.72 ) * edge * 0.13 * up + ( base * 0.8 + 0.05 ) * glow * edge * smoothstep( - 0.15, 0.6, nS ) * near * 0.9 * up;
	float hi = max( base.r, max( base.g, base.b ) ), gold = smoothstep( 0.09, 0.02, abs( base.g / max( hi, 0.01 ) - 0.52 ) ) * smoothstep( 0.42, 0.2, base.b / max( hi, 0.01 ) ) * smoothstep( 0.16, 0.42, hi );
	vec3 back = reflect( - eye, nAt ); // gilding catches the lamps, the screen and the sky
	outgoingLight += gold * base * ( 0.3 * uTint * smoothstep( 0.0, 0.9, back.y ) + vec3( 1.5, 1.05, 0.6 ) * pow( max( dot( back, normalize( vec3( -0.49, 0.47, 0.73 ) ) ), 0.0 ), 10.0 ) * uTint + uFilm * 1.2 * pow( max( dot( back, toS ), 0.0 ), 4.0 ) );
	if ( nAt.y > 0.8 && vAt.y > 0.6 && vAt.y < 0.8 && vAt.z < - 5.1 && abs( vAt.x ) < 4.6 ) { // the varnished stage
		float t = ( uScreen.z - vAt.z ) / min( back.z, - 0.02 ); vec3 hit = vAt + back * t; vec2 at = vec2( hit.x / 6.4 + 0.5, ( hit.y - 1.55 ) / 4.0 );
		vec2 inside = smoothstep( vec2( - 0.06 ), vec2( 0.06 ), at ) * smoothstep( vec2( 1.06 ), vec2( 0.94 ), at );
		outgoingLight += texture2D( uShow, clamp( at, 0.02, 0.98 ) ).rgb * inside.x * inside.y * ( 0.16 + 0.55 * pow( 1.0 - max( eye.y, 0.0 ), 3.0 ) ) * uLit;
	}` : '' }
	float far = smoothstep( 6.0, - 15.0, vAt.z ) * 0.16 * smoothstep( 7.0, 0.0, vAt.y ); // evening air
	outgoingLight = mix( outgoingLight, uHaze, far * uTint.b );
	#include <opaque_fragment>` );
	};
	m.customProgramCacheKey = () => ( key ? key() : '' ) + '-cinema' + sway + shine + name;
	m.needsUpdate = true;
	return m;
}

// The model file carries no normals (they would double its weight), so they are worked out here, once: smooth over every curve,
// crisp at every real corner. Faces that meet at less than about 50 degrees share their light.
function soften( g, crease = 0.64 ) {
	if ( g.attributes.normal || ! g.index || g.attributes.position.data ) return;
	const at = g.attributes.position.array, I = g.index.array, n = I.length, count = g.attributes.position.count;
	const big = new Float32Array( n ), one = new Float32Array( n ); // each face: its normal by area, and at length one
	for ( let c = 0; c < n; c += 3 ) {
		const a = I[ c ] * 3, b = I[ c + 1 ] * 3, d = I[ c + 2 ] * 3, x1 = at[ b ] - at[ a ], y1 = at[ b + 1 ] - at[ a + 1 ], z1 = at[ b + 2 ] - at[ a + 2 ], x2 = at[ d ] - at[ a ], y2 = at[ d + 1 ] - at[ a + 1 ], z2 = at[ d + 2 ] - at[ a + 2 ];
		const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.hypot( x, y, z ) || 1;
		big[ c ] = x; big[ c + 1 ] = y; big[ c + 2 ] = z; one[ c ] = x / l; one[ c + 1 ] = y / l; one[ c + 2 ] = z / l;
	}
	// points in the same place are one point, whatever their colours
	const size = 1 << Math.ceil( Math.log2( count * 2 + 2 ) ), table = new Int32Array( size ).fill( - 1 ), same = new Int32Array( count );
	for ( let v = 0; v < count; v ++ ) {
		const x = Math.round( at[ v * 3 ] * 4096 ), y = Math.round( at[ v * 3 + 1 ] * 4096 ), z = Math.round( at[ v * 3 + 2 ] * 4096 );
		let h = ( Math.imul( x, 73856093 ) ^ Math.imul( y, 19349663 ) ^ Math.imul( z, 83492791 ) ) & ( size - 1 );
		for ( ;; h = ( h + 1 ) & ( size - 1 ) ) { const u = table[ h ]; if ( u < 0 ) { table[ h ] = v; same[ v ] = v; break; } if ( Math.round( at[ u * 3 ] * 4096 ) === x && Math.round( at[ u * 3 + 1 ] * 4096 ) === y && Math.round( at[ u * 3 + 2 ] * 4096 ) === z ) { same[ v ] = u; break; } }
	}
	const from = new Int32Array( count + 1 ), faces = new Int32Array( n ), put = new Int32Array( count );
	for ( let c = 0; c < n; c ++ ) from[ same[ I[ c ] ] + 1 ] ++;
	for ( let v = 0; v < count; v ++ ) from[ v + 1 ] += from[ v ];
	for ( let c = 0; c < n; c ++ ) { const v = same[ I[ c ] ]; faces[ from[ v ] + put[ v ] ++ ] = c - c % 3; }
	// each corner of each face; a point becomes two where its faces disagree
	const N = new Int8Array( n * 4 ), src = new Int32Array( n ), next = new Int32Array( n ).fill( - 1 ), first = new Int32Array( count ).fill( - 1 ), index = new Uint32Array( n );
	let made = 0;
	for ( let c = 0; c < n; c ++ ) {
		const f = c - c % 3, v = I[ c ], w = same[ v ]; let x = 0, y = 0, z = 0;
		for ( let k = from[ w ]; k < from[ w + 1 ]; k ++ ) { const o = faces[ k ]; if ( one[ f ] * one[ o ] + one[ f + 1 ] * one[ o + 1 ] + one[ f + 2 ] * one[ o + 2 ] > crease ) { x += big[ o ]; y += big[ o + 1 ]; z += big[ o + 2 ]; } }
		const l = 127 / ( Math.hypot( x, y, z ) || 1 ), X = Math.round( x * l ), Y = Math.round( y * l ), Z = Math.round( z * l );
		let u = first[ v ]; while ( u >= 0 && ( Math.abs( N[ u * 4 ] - X ) > 3 || Math.abs( N[ u * 4 + 1 ] - Y ) > 3 || Math.abs( N[ u * 4 + 2 ] - Z ) > 3 ) ) u = next[ u ];
		if ( u < 0 ) { u = made ++; N[ u * 4 ] = X; N[ u * 4 + 1 ] = Y; N[ u * 4 + 2 ] = Z; src[ u ] = v; next[ u ] = first[ v ]; first[ v ] = u; }
		index[ c ] = u;
	}
	for ( const [ name, a ] of Object.entries( g.attributes ) ) { if ( a.isInstancedBufferAttribute ) continue; const s = a.itemSize, old = a.array, now = new old.constructor( made * s ); for ( let u = 0; u < made; u ++ ) for ( let k = 0; k < s; k ++ ) now[ u * s + k ] = old[ src[ u ] * s + k ]; g.setAttribute( name, new BufferAttribute( now, s, a.normalized ) ); }
	g.setAttribute( 'normal', new BufferAttribute( N.slice( 0, made * 4 ), 4, true ) );
	g.setIndex( new BufferAttribute( made < 65536 ? new Uint16Array( index ) : index, 1 ) );
}
function softenAll( scene ) { // a few milliseconds at a time, while the page is still opening; until its turn comes, a shape is lit flat
	const wait = new Set(); scene.traverse( ( o ) => { if ( o.isMesh && lit.has( o.material ) ) wait.add( o.geometry ); } );
	const some = () => { const t = performance.now(); for ( const g of wait ) { wait.delete( g ); soften( g ); if ( performance.now() - t > 5 ) break; } if ( wait.size ) setTimeout( some ); };
	setTimeout( some );
}

// ---- everything there are many of: modelled once in Blender, drawn here as often as needed
export function crowd( scene, part, notes, small ) {
	const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), UP = new Vector3( 0, 1, 0 );
	softenAll( scene );
	const place = ( mesh, i, x, y, z, turn = 0, size = 1 ) => mesh.setMatrixAt( i, M.compose( P.set( x, z, - y ), Q.setFromAxisAngle( UP, turn ), S.setScalar( size ) ) );
	const copies = ( name, n, how ) => { const o = part( name ); let src = null; o?.traverse( ( c ) => { if ( ! src && c.isMesh ) src = c; } ); if ( ! src ) return null; o.visible = false; const m = new InstancedMesh( src.geometry, how ? new MeshBasicMaterial( { vertexColors: true } ) : src.material, n ); relight( m.material, how ); m.frustumCulled = false; scene.add( m ); return m; };

	const seats = copies( 'seat', notes.seats.length );
	notes.seats.forEach( ( [ x, y, z ], i ) => place( seats, i, x, y, z ) );
	const cast = {}; for ( const g of notes.guests ) ( cast[ g[ 5 ] ] ??= [] ).push( g );
	const near = ( list, x, y ) => list.findIndex( ( s ) => Math.abs( s[ 0 ] - x ) < 0.06 && Math.abs( s[ 1 ] - y ) < 0.06 ), dye = new Color();
	// how brightly one seat, or the guest in it, is lit: 1 is as modelled
	const mood = ( mesh, i, r, g, b ) => { if ( ! mesh || i < 0 ) return; mesh.setColorAt( i, dye.setRGB( r, g, b ) ); mesh.instanceColor.needsUpdate = true; };
	const rows = Object.entries( cast ).map( ( [ who, list ] ) => [ copies( `guest${ who }s`, list.length ), list ] ).filter( ( r ) => r[ 0 ] );
	const sit = ( time, still ) => rows.forEach( ( [ mesh, list ] ) => { list.forEach( ( [ x, y, z, turn, size ], i ) => { const p = x * 3.1 + y * 5.7; place( mesh, i, x + ( still ? 0 : Math.sin( time * 0.5 + p ) * 0.012 ), y, z + ( still ? 0 : Math.max( 0, Math.sin( time * 0.9 + p * 2 ) ) * 0.012 ), turn + ( still ? 0 : Math.sin( time * 0.37 + p ) * 0.12 ), size ); } ); mesh.instanceMatrix.needsUpdate = true; } );
	sit( 0, true );
	dye.setRGB( 1, 1, 1 ); for ( const m of [ seats, ...rows.map( ( r ) => r[ 0 ] ) ] ) if ( m ) for ( let i = 0; i < m.count; i ++ ) m.setColorAt( i, dye );

	// bulbs: round at any size, with a soft halo
	const b = notes.bulbs, at = new Float32Array( b.length * 3 ), info = new Float32Array( b.length * 3 );
	b.forEach( ( [ x, y, z, r, power ], i ) => { at.set( [ x, z, - y ], i * 3 ); info.set( [ r, power, ( i * 0.618 ) % 1 ], i * 3 ); } );
	const shape = new BufferGeometry(); shape.setAttribute( 'position', new BufferAttribute( at, 3 ) ); shape.setAttribute( 'info', new BufferAttribute( info, 3 ) );
	const bulbs = new Points( shape, new ShaderMaterial( { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
		uniforms: { tall: { value: 1 }, time: light.uTime, night: { value: 0 } },
		vertexShader: 'attribute vec3 info; uniform float tall; uniform float time; uniform float night; varying float power; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); p.z += 0.12; gl_Position = projectionMatrix * p; gl_PointSize = max( 5.0, info.x * 8.0 * tall * projectionMatrix[ 1 ][ 1 ] * 0.5 / - p.z ); power = info.y * ( 0.94 + 0.06 * sin( time * 1.7 + info.z * 40.0 ) ) * mix( 0.85, 1.0, night ); }',
		fragmentShader: 'varying float power; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard; float core = smoothstep( 0.27, 0.22, d ), halo = pow( 1.0 - d, 2.6 ); gl_FragColor = vec4( ( mix( vec3( 1.0, 0.62, 0.22 ), vec3( 1.0, 0.86, 0.55 ), core ) * ( core * 1.5 + halo * 0.42 ) ) * power, core ); }' } ) );
	bulbs.frustumCulled = false; bulbs.renderOrder = 7; scene.add( bulbs );

	// leaves: small folded cards all over each crown, coloured by the low sun; they move in the wind
	const leaf = new BufferGeometry(); leaf.setAttribute( 'position', new Float32BufferAttribute( [ 0, - 1, 0, 0.55, 0, 0.16, 0, 1, 0, 0, - 1, 0, 0, 1, 0, - 0.55, 0, 0.16 ], 3 ) );
	const spots = [], sun = new Vector3( - 0.49, 0.47, 0.73 ), dice = ( () => { let s = 7; return () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647; } )(), balls = notes.lobes.map( ( [ x, y, z, rx, rz ] ) => [ x, z, - y, rx, rz ] );
	for ( const [ x, y, z, rx, rz, size, hex ] of notes.lobes ) {
		const count = Math.round( ( small ? 62 : 110 ) * rx * ( rx + rz ) / ( size * size ) * 0.9 ), tone = new Color( hex );
		for ( let i = 0; i < count; i ++ ) {
			const a = dice() * Math.PI * 2, h = - 0.55 + 1.55 * dice(), c = Math.sqrt( 1 - h * h ), n = new Vector3( c * Math.cos( a ), h, c * Math.sin( a ) ), k = 0.9 + 0.2 * dice(), p = new Vector3( x + n.x * rx * k, z + n.y * rz * k, - y + n.z * rx * k );
			if ( balls.some( ( [ X, Y, Z, RX, RZ ] ) => ( X !== x || Y !== z ) && ( p.x - X ) ** 2 / RX ** 2 + ( p.y - Y ) ** 2 / RZ ** 2 + ( p.z - Z ) ** 2 / RX ** 2 < 0.72 ) ) continue; // inside its neighbour
			spots.push( { p, n, s: size * ( 0.1 + 0.055 * dice() ), spin: dice() * 6.28, tone: tone.clone().multiplyScalar( ( 0.42 + 0.62 * Math.max( 0, n.dot( sun ) ) + 0.22 * h ) * ( 0.84 + 0.36 * dice() ) ) } );
		}
	}
	const leaves = new InstancedMesh( leaf, relight( new MeshBasicMaterial( { side: DoubleSide } ), { sway: 0.028, shine: 0 } ), spots.length ), R2 = new Quaternion(), Zed = new Vector3( 0, 0, 1 ), tip = new Vector3();
	spots.forEach( ( { p, n, s, spin, tone }, i ) => { tip.copy( n ).multiplyScalar( 0.75 ).add( new Vector3( 0, 0.35, 0 ) ).normalize(); Q.setFromUnitVectors( Zed, tip ).multiply( R2.setFromAxisAngle( Zed, spin ) ); leaves.setMatrixAt( i, M.compose( p, Q, S.setScalar( s ) ) ); leaves.setColorAt( i, tone ); } );
	leaves.frustumCulled = false; scene.add( leaves );

	return { copies, place, leaves: spots.length, seat: ( x, y, r, g, b ) => mood( seats, near( notes.seats, x, y ), r, g, b ), guest: ( x, y, r, g, b ) => { for ( const [ mesh, list ] of rows ) { const i = near( list, x, y + 0.02 ); if ( i >= 0 ) mood( mesh, i, r, g, b ); } }, step( time, still, dim, tall ) {
		light.uTall.value = tall;
		bulbs.material.uniforms.tall.value = tall; bulbs.material.uniforms.night.value = dim;
		if ( ! still ) sit( time, false );
	} };
}

// ---- what comes out of each film. Every one has step( on, dt, time, still ). One language for all five: a breath of warm light
// leaves the screen, and ribbons of it run down over the stage and along the paving. Everything is a function of one clock, t,
// so leaving the shot simply runs it backwards, into the film again.
const BLEND = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor }; // alpha is what glows
const IVORY = '#FFE3B4', AMBER = '#FFB238', FLOOR = 0.13;

// a path through corners, each one rounded: where, which way is sideways, and how far along
function route( corners, round = 0.6 ) {
	const P = [], at = corners.map( ( c ) => B( ...c ) ), q = new Vector3();
	at.forEach( ( p, i ) => {
		if ( ! i || i === at.length - 1 ) return P.push( p );
		const a = at[ i - 1 ], b = at[ i + 1 ], r = Math.min( round, p.distanceTo( a ) * 0.48, p.distanceTo( b ) * 0.48 ), s = p.clone().lerp( a, r / p.distanceTo( a ) ), e = p.clone().lerp( b, r / p.distanceTo( b ) );
		for ( let k = 0; k <= 8; k ++ ) { const t = k / 8; P.push( s.clone().multiplyScalar( ( 1 - t ) ** 2 ).addScaledVector( p, 2 * t * ( 1 - t ) ).addScaledVector( e, t * t ) ); }
	} );
	const L = [ 0 ], side = [];
	for ( let i = 1; i < P.length; i ++ ) L.push( L[ i - 1 ] + P[ i ].distanceTo( P[ i - 1 ] ) );
	let last = null;
	P.forEach( ( p, i ) => {
		q.subVectors( P[ Math.min( i + 1, P.length - 1 ) ], P[ Math.max( i - 1, 0 ) ] ); const l = q.length(); q.y = 0;
		if ( q.length() > l * 0.2 ) { q.normalize(); last = new Vector3( - q.z, 0, q.x ); if ( i && ! side[ i - 1 ] ) side.fill( last, 0, i ); }
		side[ i ] = last;
	} );
	let hint = 1;
	return { P, L, side, length: L[ L.length - 1 ], at( d, into ) { // returns the way it faces there
		d = clamp( d, 0, L[ L.length - 1 ] ); if ( L[ hint - 1 ] > d ) hint = 1; while ( hint < P.length - 1 && L[ hint ] < d ) hint ++;
		const a = P[ hint - 1 ], b = P[ hint ]; into.lerpVectors( a, b, ( d - L[ hint - 1 ] ) / ( L[ hint ] - L[ hint - 1 ] || 1 ) ); return Math.atan2( a.x - b.x, a.z - b.z );
	} };
}
// a ribbon of light along a path. core: how much of its width is solid. open: only its edges are drawn, and a soft fill.
function ribbon( g, path, width, tone, { core = 0.5, open = 0, air = false, pulse = 0.5 } = {} ) {
	const n = path.P.length, at = new Float32Array( n * 6 ), side = new Float32Array( n * 6 ), dir = new Float32Array( n * 6 ), run = new Float32Array( n * 4 ), index = [], d = new Vector3();
	path.P.forEach( ( p, i ) => {
		d.subVectors( path.P[ Math.min( i + 1, n - 1 ) ], path.P[ Math.max( i - 1, 0 ) ] ).normalize();
		for ( const k of [ 0, 1 ] ) { const s = k ? 1 : - 1, v = i * 2 + k; at.set( [ p.x, p.y, p.z ], v * 3 ); if ( ! air ) side.set( [ path.side[ i ].x * s, 0, path.side[ i ].z * s ], v * 3 ); dir.set( [ d.x, d.y, d.z ], v * 3 ); run.set( [ s, path.L[ i ] ], v * 2 ); }
		if ( i ) { const v = i * 2; index.push( v - 2, v - 1, v, v - 1, v + 1, v ); }
	} );
	const shape = new BufferGeometry(); shape.setAttribute( 'position', new BufferAttribute( at, 3 ) ); shape.setAttribute( 'side', new BufferAttribute( side, 3 ) ); shape.setAttribute( 'dir', new BufferAttribute( dir, 3 ) ); shape.setAttribute( 'run', new BufferAttribute( run, 2 ) ); shape.setIndex( index );
	const u = { tone: { value: new Color( tone ) }, go: { value: new Vector4( 0, - 9, 1, path.length ) }, form: { value: new Vector4( width / 2, core, open, pulse ) }, time: light.uTime };
	const m = new Mesh( shape, new ShaderMaterial( { ...BLEND, side: DoubleSide, uniforms: u,
		vertexShader: 'attribute vec3 side; attribute vec3 dir; attribute vec2 run; uniform vec4 form; varying vec2 at; void main() { at = run; vec3 s = dot( side, side ) > 0.1 ? side : normalize( cross( dir, cameraPosition - position ) ) * run.x; gl_Position = projectionMatrix * viewMatrix * vec4( position + s * form.x, 1.0 ); }',
		fragmentShader: `uniform vec3 tone; uniform vec4 go; uniform vec4 form; uniform float time; varying vec2 at; void main() {
			float a = min( abs( at.x ), 1.0 ), w = fwidth( at.x ) * 1.3, d = go.x - at.y;
			float shown = smoothstep( 0.0, 0.3, d ) * smoothstep( 0.0, 1.6, at.y - go.y ) * smoothstep( 0.0, 1.0, at.y );
			if ( shown < 0.002 ) discard;
			float solid = smoothstep( form.y + w, form.y - w, a ), line = smoothstep( 0.045 + w, 0.045, abs( a - form.y ) ), soft = pow( 1.0 - a, 2.2 );
			float body = mix( solid, line * 1.1 + solid * 0.42, form.z );
			float beat = fract( at.y * 0.17 - time * 0.24 ), pulse = smoothstep( 0.45, 0.9, beat ) * smoothstep( 1.0, 0.9, beat ) * form.w, head = exp( - d * 1.3 ) * smoothstep( 0.0, 0.6, go.w - go.x );
			float glow = body * ( 0.66 + 0.55 * pulse + 0.7 * head ) + soft * ( 0.14 + 0.2 * pulse + 0.35 * head );
			gl_FragColor = vec4( tone * glow * shown * go.z, clamp( body * 0.8 + soft * 0.1, 0.0, 1.0 ) * shown * min( go.z, 1.0 ) ); }` } ) );
	m.frustumCulled = false; m.renderOrder = 5; g.add( m );
	return { go: u.go.value, length: path.length };
}
// soft shadows under what moves (the real ones are baked, and these were not there)
function shadows( g, n ) {
	const m = new InstancedMesh( new PlaneGeometry( 1, 1 ).rotateX( - Math.PI / 2 ), new ShaderMaterial( { ...BLEND, blendDstAlpha: OneFactor,
		vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
		fragmentShader: 'varying vec2 at; void main() { float d = 1.0 - min( 1.0, length( at ) ); gl_FragColor = vec4( 0.01, 0.01, 0.03, 0.5 * d * d * ( 3.0 - 2.0 * d ) ); }' } ), n );
	m.frustumCulled = false; m.renderOrder = 6; g.add( m ); return m;
}
const ease = ( t, a, b ) => smooth( clamp( ( t - a ) / ( b - a ) ) ), pop = ( t ) => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow( 2, - 8 * t ) * Math.cos( t * 7 ); // settles, hardly springs
const land = ( t, a, b ) => 1 - ( 1 - clamp( ( t - a ) / ( b - a ) ) ** 1.35 ) ** 3.2; // off quickly, arrives softly
const dice = ( s ) => () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
// one clock for each, all the same length: it can be read after 1.2 s and is still after 2.3. On, it runs to the end; off, it runs back within most of a second
function clock() {
	const end = 2.4; let t = 0;
	return ( on, dt, still ) => {
		t = on ? still ? end : Math.min( end, t + dt ) : still ? 0 : Math.max( 0, t - dt * 4 );
		if ( on ) light.uWave.value.set( 1 + t * 15, still ? 0 : ease( t, 0, 0.12 ) * ( 1 - ease( t, 0.45, 1.15 ) ), 1.5 + t * 2 ); else if ( t > 0 ) light.uWave.value.y = 0;
		return t;
	};
}

export function spills( scene, part, many ) {
	const o = new Object3D(), v = new Vector3(), w = new Vector3(), q = new Quaternion(), X = new Vector3( 1, 0, 0 ), FLAT = new Quaternion().setFromAxisAngle( X, - Math.PI / 2 );
	const group = () => { const g = new Group(); g.visible = false; scene.add( g ); return g; };
	const DROP = ( x ) => [ [ x, 6.84, 3.2 ], [ x, 6.84, 0.76 ], [ x, 5.1, 0.76 ], [ x, 5.1, FLOOR ] ]; // from the screen, over the stage, to the ground
	const LEFT_STEPS = [ [ - 2.7, 6.84, 3.2 ], [ - 2.7, 6.84, 0.76 ], [ - 2.7, 6.1, 0.76 ], [ - 3.7, 5.9, 0.76 ], [ - 3.7, 5.2, 0.76 ], [ - 3.7, 4.5, 0.3 ], [ - 4.72, 4.2, FLOOR ], [ - 4.72, - 1.3, FLOOR ] ];
	const walkers = [ part( 'walk1' ), part( 'walk2' ) ], clear = ( on ) => { for ( const p of walkers ) if ( p ) p.visible = on; }; // passers-by keep out of it

	// Event planner: one line of 47 down the carpet and round the corner. A second way lights up, the last 18 swing over to it,
	// and the line is 29: two short lines, side by side, in the open.
	const planner = ( () => {
		const g = group(), N = 47, STAY = 29, go = Array.from( { length: 5 }, () => new InstancedBufferAttribute( new Float32Array( 20 ), 2 ) );
		const bend = `attribute vec2 aGo;
//main
	{ float w = 1.0 - smoothstep( 0.1, 0.42, transformed.y ), s = clamp( transformed.x / 0.04, - 1.0, 1.0 ), arm = smoothstep( 0.12, 0.17, abs( transformed.x ) ) * smoothstep( 0.3, 0.4, transformed.y ) * smoothstep( 0.74, 0.5, transformed.y );
	transformed.z += aGo.y * sin( aGo.x ) * s * ( w * 0.13 - arm * 0.07 ); transformed.y += aGo.y * max( 0.0, cos( aGo.x ) * s ) * w * 0.045; }`; // legs and arms swing with the distance walked
		const kinds = go.map( ( a, i ) => { const m = many.copies( `line${ i + 1 }s`, 10, { bend, name: 'go' } ); if ( m ) { m.geometry.setAttribute( 'aGo', a ); m.visible = false; } return m; } ).filter( Boolean ), under = shadows( g, N );
		const LANE = - 2.15, main = route( [ ...DROP( 0 ), [ 0, - 3.72, FLOOR ], [ - 4.05, - 3.72, FLOOR ] ], 0.45 ), other = route( [ ...LEFT_STEPS.slice( 0, - 1 ), [ - 4.72, - 0.75, FLOOR ], [ LANE, - 0.75, FLOOR ], [ LANE, - 4.2, FLOOR ] ], 0.6 ), back = main.length - 3.6;
		const red = ribbon( g, main, 0.92, IVORY, { core: 0.86, open: 1, pulse: 0.25 } ), gold = ribbon( g, other, 0.92, AMBER, { core: 0.86, open: 1, pulse: 0.6 } );
		const d = dice( 11 ), people = Array.from( { length: N }, ( _, i ) => {
			const r = Math.floor( i / 2 ), s = ( i % 2 ? 0.18 : - 0.18 ) + ( d() - 0.5 ) * 0.04, j = ( d() - 0.5 ) * 0.08, p = { x: s, y: 2.62 - r * 0.45 + j, size: 0.95 + d() * 0.09, turn: ( d() - 0.5 ) * 0.5, seen: 0 };
			p.seen = back - 3.72 - p.y; if ( i < STAY ) return p;
			const n = i - STAY, k = Math.floor( n / 2 ), tx = LANE + s, ty = - 0.95 - k * 0.37 + j; // the line turns like a gate: nobody crosses anybody
			p.x = - 0.62 - k * 0.4 + j; p.y = - 3.72 + s; p.turn -= Math.PI / 2; p.seen = back - p.x; p.to = p.turn + Math.PI / 2;
			p.way = route( [ [ p.x, p.y, 0.1 ], [ mix( p.x, tx, 0.62 ), mix( p.y, ty, 0.4 ), 0.1 ], [ tx, ty, 0.1 ] ], 0.9 ); p.from = 0.46 + k * 0.016 + d() * 0.05;
			return p;
		} );
		const tick = clock(), me = { k: 0, step( on, dt, time, still ) {
			const t = tick( on, dt, still ), vis = t > 0;
			if ( g.visible !== vis ) { g.visible = vis; clear( ! vis ); for ( const k of kinds ) k.visible = vis; }
			if ( ! vis ) { me.k = 0; return; }
			const head = main.length * land( t, 0, 0.62 ); red.go.x = head - 4.1 * ease( t, 0.55, 1.15 ); gold.go.x = other.length * land( t, 0.3, 1.1 ); gold.go.z = 1.15;
			for ( const k of kinds ) k.count = 0;
			let gone = 0;
			for ( let i = 0; i < N; i ++ ) {
				const p = people[ i ], kind = i % kinds.length, mesh = kinds[ kind ], n = mesh.count ++; let x = p.x, y = p.y, turn = p.turn + ( still ? 0 : Math.sin( time * 0.5 + i * 2.1 ) * 0.14 ), step = 0, phase = 0;
				const u = p.way ? clamp( ( t - p.from ) / 0.95 ) : 0;
				if ( u > 0 ) { // off at once, and an easy stop
					const far = land( u, 0, 1 ) * p.way.length, face = p.way.at( far, v ), calm = ease( u, 0.5, 0.95 );
					if ( u > 0.45 ) gone ++; x = v.x; y = - v.z; step = Math.min( 1, u * 8 ) * ( 1 - ease( u, 0.45, 0.85 ) ); phase = far * 7; turn = mix( mix( turn, face, Math.min( 1, u * 6 ) ), p.to, calm );
				}
				const size = Math.max( 0.001, ease( head * 1.06, p.seen - 0.3, p.seen + 0.6 ) * p.size );
				many.place( mesh, n, x, y, 0.11 + Math.abs( Math.cos( phase ) ) * 0.022 * step, turn, size ); go[ kind ].setXY( n, phase, step );
				o.position.set( x, FLOOR + 0.006, - y ); o.scale.set( 0.62 * size, 1, 0.55 * size ); o.updateMatrix(); under.setMatrixAt( i, o.matrix );
			}
			me.k = gone / ( N - STAY ); for ( let i = 0; i < kinds.length; i ++ ) { kinds[ i ].instanceMatrix.needsUpdate = true; go[ i ].needsUpdate = true; } under.instanceMatrix.needsUpdate = true; o.scale.setScalar( 1 );
		} };
		return me;
	} )();

	// Virtual Office: the cats hop out of the film; each catches a page from it, passes it on to the person who checks
	// them all, and catches the next.
	const office = ( () => {
		const g = group(), ROUNDS = 1, PILE = 9, N = 6 * ( ROUNDS + 1 ) + PILE, THICK = 0.017, ORDER = [ 2, 1, 0, 0.5, 1.5, 2.5 ], cats = [ 1, 2, 3, 4, 5, 6 ].map( ( i ) => part( 'cat' + i ) );
		const bend = `uniform vec4 uCat;
//main
	{ float h = smoothstep( 0.5, 0.62, transformed.y ); vec3 a = uCat.xyw * h, c = cos( a ), s = sin( a ), neck = vec3( 0.0, 0.56, 0.0 );
	mat3 turn = mat3( c.x, 0.0, - s.x, 0.0, 1.0, 0.0, s.x, 0.0, c.x ) * mat3( 1.0, 0.0, 0.0, 0.0, c.y, s.y, 0.0, - s.y, c.y ) * mat3( c.z, s.z, 0.0, - s.z, c.z, 0.0, 0.0, 0.0, 1.0 );
	transformed = neck + turn * ( transformed - neck ); grain = turn * grain;
	float tail = smoothstep( 0.28, 0.46, transformed.x ) * ( 1.0 - h ); transformed.z += tail * sin( uCat.z ) * 0.07; transformed.x += tail * cos( uCat.z * 0.5 ) * 0.03; }`; // the head turns, nods and tips; the tail sways
		const look = cats.map( ( c ) => { const u = { value: new Vector4() }; if ( c ) { c.visible = false; c.material = new MeshBasicMaterial( { vertexColors: true } ); c.material.userData.bend = { uCat: u }; relight( c.material, { bend, name: 'cat' } ); } return u.value; } );
		const home = cats.map( ( c, i ) => { const x = - 3 + i * 1.2; return x + Math.sign( x ) * 0.27; } ), CY = 5.72;

		// the person who checks: me, at a small round table
		const desk = new Group(); desk.position.copy( B( 0, 5.62, 0.71 ) ); g.add( desk );
		const turned = ( rows, color ) => desk.add( new Mesh( new LatheGeometry( rows.map( ( [ r, h ] ) => new Vector2( r, h ) ), 40 ), relight( new MeshBasicMaterial( { color } ) ) ) );
		turned( [ [ 0, 0 ], [ 0.2, 0 ], [ 0.21, 0.02 ], [ 0.17, 0.045 ], [ 0.07, 0.07 ], [ 0.045, 0.14 ], [ 0.06, 0.22 ], [ 0.04, 0.32 ], [ 0.1, 0.4 ], [ 0.33, 0.415 ] ], '#22304F' ); turned( [ [ 0.33, 0.405 ], [ 0.4, 0.41 ], [ 0.415, 0.432 ], [ 0.4, 0.455 ], [ 0.37, 0.46 ] ], '#F2B134' ); turned( [ [ 0.38, 0.458 ], [ 0.001, 0.46 ] ], '#9C6A44' );
		const me = part( 'me' )?.clone(), TURN = 0.45, NOD = new Vector3( Math.cos( TURN ), 0, - Math.sin( TURN ) ), REACH = new Quaternion(), RAISED = new Quaternion(); let face = null, arm = null;
		if ( me ) { me.position.copy( B( 0, 6.1, 0.71 ) ); me.rotation.set( 0, - TURN, 0 ); g.add( me ); me.traverse( ( c ) => { if ( /head/.test( c.name ) ) face ??= c; if ( /armr/.test( c.name ) ) arm ??= c; } ); }
		REACH.setFromUnitVectors( v.set( - 0.5, 0.86, 0.1 ).normalize(), w.set( 0.1, - 0.55, 0.83 ).applyAxisAngle( new Vector3( 0, 1, 0 ), TURN ).normalize() );

		// the pages
		const c2 = document.createElement( 'canvas' ), ink = c2.getContext( '2d' ); c2.width = 128; c2.height = 168; ink.fillStyle = '#FFFAEF'; ink.fillRect( 0, 0, 128, 168 ); ink.fillStyle = '#F2B134'; ink.fillRect( 16, 16, 56, 12 ); ink.fillStyle = '#9AA3B5'; for ( let i = 0; i < 8; i ++ ) ink.fillRect( 16, 44 + i * 14, [ 96, 88, 94, 54, 96, 90, 78, 40 ][ i ], 5 );
		const print = new CanvasTexture( c2 ); print.colorSpace = SRGBColorSpace; print.anisotropy = 4;
		const curl = new InstancedBufferAttribute( new Float32Array( N ), 1 ), sheet = new PlaneGeometry( 0.36, 0.47, 1, 8 ); sheet.setAttribute( 'aCurl', curl );
		const paper = new MeshBasicMaterial( { map: print, side: DoubleSide } ); paper.onBeforeCompile = ( s ) => { s.vertexShader = 'attribute float aCurl;\n' + s.vertexShader.replace( '#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.z += aCurl * ( position.y * position.y * 1.6 + position.y * 0.25 );' ); };
		const sheets = new InstancedMesh( sheet, paper, N ), white = new Color(), under = shadows( g, 8 ); sheets.frustumCulled = false; g.add( sheets );
		const FLY = 0.72, PASS = 0.62, d = dice( 5 ), P = Array.from( { length: N }, ( _, i ) => { const c = i % 6, r = Math.floor( i / 6 ), done = r > ROUNDS, from = done ? - 9 : 0.24 + r * 0.78 + ORDER[ c ] * 0.035; return { c, r, from, caught: from + FLY, give: done ? - 9 : r < ROUNDS ? from + FLY + 0.18 : 99, x: ( d() - 0.5 ) * 0.5, yaw: ( d() - 0.5 ) * 0.12, tilt: d() - 0.5, place: 0 }; } );
		P.filter( ( p ) => p.give < 9 ).sort( ( a, b ) => a.give - b.give ).forEach( ( p, i ) => { p.place = i; } );
		const UPRIGHT = new Quaternion().setFromAxisAngle( X, - 0.2 ), spin = new Quaternion(), from = new Vector3(), to = new Vector3(), arc = ( t, lift, into ) => { into.lerpVectors( from, to, t ); into.y += Math.sin( t * Math.PI ) * lift; }, tick = clock();
		return { step( on, dt, time, still ) {
			const t = tick( on, dt, still ), vis = t > 0;
			if ( g.visible !== vis ) { g.visible = vis; for ( const c of cats ) if ( c ) c.visible = vis; }
			if ( ! vis ) return;
			const idle = still ? 0 : 1, here = Math.max( 0.001, ease( t, 0, 0.25 ) ); desk.scale.setScalar( here ); me?.scale.setScalar( here * 1.12 );
			for ( let c = 0; c < 6; c ++ ) {
				const cat = cats[ c ], x = home[ c ], since = t - 0.02 - ORDER[ c ] * 0.05, j = clamp( since / 0.5 ), sat = since - 0.5; if ( ! cat ) continue;
				from.set( x * 0.62, c % 2 ? 2.7 : 3.5, - 6.9 ); to.set( x, 0.71, - CY ); arc( j, 0.55, cat.position ); // out of the picture in one leap, and sit
				const size = mix( 0.3, 1.05, smooth( Math.min( 1, j * 1.25 ) ) ); let stretch = j > 0 && j < 1 ? Math.sin( j * Math.PI ) * 0.12 : sat > 0 ? - 0.17 * Math.exp( - sat * 8 ) * Math.cos( sat * 14 ) : 0, yaw = 0, up = 0, tip = 0;
				for ( let r = 0; r <= ROUNDS; r ++ ) { // watch it come, catch it, read it, watch it go
					const p = P[ r * 6 + c ], u = t - p.caught, k = t - p.give, reading = ease( u, 0, 0.25 ) * ( 1 - ease( k, 0, 0.2 ) );
					up += 0.16 * reading - 0.3 * ease( u, - 0.5, - 0.2 ) * ( 1 - ease( u, - 0.08, 0.2 ) ); tip += 0.1 * reading * ( c % 2 ? 1 : - 1 ); yaw -= ease( k, 0, 0.3 ) * ( 1 - ease( k, 0.3, 0.7 ) ) * Math.sign( x ) * 0.45;
					if ( u > 0 && u < 1 ) stretch -= 0.05 * Math.exp( - u * 8 ) * Math.sin( u * 16 );
				}
				stretch += 0.012 * Math.sin( time * 1.5 + c * 1.9 ) * idle; cat.scale.set( size * ( 1 - stretch * 0.5 ), size * ( 1 + stretch ), size * ( 1 - stretch * 0.5 ) ); cat.rotation.y = x * - 0.045;
				look[ c ].set( yaw + 0.1 * Math.sin( time * 0.45 + c * 2.4 ) * idle, up, still ? 0.6 : time * 1.3 + c * 1.7, tip );
				o.position.set( cat.position.x, 0.745, - CY ); o.scale.set( 0.95, 1, 0.75 ).multiplyScalar( Math.max( 0.001, j ) ); o.updateMatrix(); under.setMatrixAt( c, o.matrix );
			}
			let nod = 0;
			for ( let i = 0; i < N; i ++ ) {
				const p = P[ i ], x = home[ p.c ], u = clamp( ( t - p.from ) / FLY ), k = clamp( ( t - p.give ) / PASS ); let size = u > 0 ? 1 : 0, bow = 1, lit = 0.9;
				to.set( x, 1.07, - CY + 0.43 );
				if ( k > 0 ) { // across to the table, flat on the pile
					from.copy( to ); to.set( 0, 0.71 + 0.475 + p.place * THICK, - 5.62 ); arc( smooth( k ), 0.62, o.position ); q.copy( UPRIGHT ).slerp( spin.setFromAxisAngle( w.set( 0, 1, 0 ), p.yaw ).multiply( FLAT ), ease( k, 0.2, 0.95 ) ); bow = 0.3 * ( 1 - k ) + Math.sin( k * Math.PI ) * 0.7;
					if ( p.r < ROUNDS ) nod += ease( t, p.give + 0.5, p.give + 0.65 ) * ( 1 - ease( t, p.give + 0.7, p.give + 0.95 ) );
				} else if ( u > 0 ) { // off the screen and down to its cat
					from.set( x * 0.62 + p.x, p.c % 2 ? 2.9 : 3.9, - 6.86 ); arc( 1 - ( 1 - u ) ** 2.2, 0.7, o.position ); size = mix( 0.35, 1, ease( u, 0, 0.45 ) ); const sway = Math.sin( u * Math.PI );
					q.copy( UPRIGHT ).multiply( spin.setFromAxisAngle( v.set( 1, 0.6 * p.tilt, 0.5 * p.tilt ).normalize(), sway * ( 0.55 + p.tilt * 0.5 ) ) ); bow = 0.3 + sway; lit = mix( 1.35, 0.9, ease( u, 0.1, 0.8 ) ); if ( u >= 1 ) o.position.y += Math.sin( time * 1.5 + p.c * 1.9 ) * 0.006 * idle;
				}
				o.scale.setScalar( p.r > ROUNDS ? here : size ); o.quaternion.copy( q ); o.updateMatrix(); sheets.setMatrixAt( i, o.matrix ); sheets.setColorAt( i, white.setScalar( lit ) ); curl.setX( i, bow );
			}
			o.quaternion.identity(); for ( let i = 6; i < 8; i ++ ) { o.position.set( 0, 0.745, i === 6 ? - 5.62 : - 6.12 ); o.scale.set( 0.9, 1, 0.7 ).multiplyScalar( here ); o.updateMatrix(); under.setMatrixAt( i, o.matrix ); } o.scale.setScalar( 1 );
			sheets.instanceMatrix.needsUpdate = sheets.instanceColor.needsUpdate = curl.needsUpdate = under.instanceMatrix.needsUpdate = true;
			face?.quaternion.setFromAxisAngle( NOD, 0.3 + 0.12 * Math.min( 1, nod ) + 0.03 * Math.sin( time * 0.8 ) * idle ); arm?.quaternion.copy( RAISED ).slerp( REACH, 1 - 0.1 * Math.min( 1, nod ) );
		} };
	} )();

	// Atlas: the film's light runs out to the platform, and from there one ribbon goes all the way to an empty seat.
	const atlas = ( () => {
		const SEAT = [ 0.62, 0.061 ], g = group(), first = ribbon( g, route( [ ...LEFT_STEPS, [ - 9.2, - 1.3, FLOOR ], [ - 9.2, - 4.6, 0.3 ] ], 0.6 ), 0.6, IVORY, { core: 0.4, pulse: 0 } );
		const way = ribbon( g, route( [ [ - 9.2, - 5.75, 0.45 ], [ - 9.2, - 4.84, 0.45 ], [ - 9.2, - 4.6, FLOOR ], [ - 9.2, - 3.5, FLOOR ], [ 0, - 3.5, FLOOR ], [ 0, SEAT[ 1 ] - 0.42, FLOOR ], [ SEAT[ 0 ], SEAT[ 1 ] - 0.42, FLOOR ] ], 0.6 ), 0.74, AMBER, { core: 0.42, pulse: 1 } );
		// the marker: a fine gold outline standing in a shaft of light
		const go = { value: new Vector2() }, pin = new Mesh( new PlaneGeometry( 1.5, 3.4 ).translate( 0, 1.7, 0 ), new ShaderMaterial( { ...BLEND, side: DoubleSide, uniforms: { go, time: light.uTime, tone: { value: new Color( AMBER ) } },
			vertexShader: 'varying vec2 at; void main() { at = position.xy; vec3 p = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz, e = cameraPosition - p; e.y = 0.0; e = normalize( e ); gl_Position = projectionMatrix * viewMatrix * vec4( p + vec3( e.z, 0.0, - e.x ) * position.x + vec3( 0.0, position.y, 0.0 ) + e * 0.3, 1.0 ); }',
			fragmentShader: `uniform vec2 go; uniform float time; uniform vec3 tone; varying vec2 at; void main() {
				vec2 p = at - vec2( 0.0, 1.62 + 0.035 * sin( time * 1.4 ) * go.y + 0.5 * ( 1.0 - go.x ) ), s = vec2( abs( p.x ), - p.y ); // a drop: a circle, and its tangents down to the tip
				const float r = 0.27, k = 0.435, c = 0.9004; float d = s.y * c > s.x * k ? s.x * c + s.y * k - r : length( p ) - r, w = fwidth( d );
				float line = smoothstep( 0.026 + w, 0.026, abs( d ) ), eye = smoothstep( 0.085 + w, 0.085, length( p ) ), fill = smoothstep( w, 0.0, d );
				float shaft = exp( - at.x * at.x * 26.0 ) * smoothstep( 0.0, 0.3, at.y ) * smoothstep( 3.3, 0.6, at.y ) * 0.3, halo = exp( - max( d, 0.0 ) * 9.0 ) * 0.16 * smoothstep( 0.75, 0.4, abs( at.x ) );
				gl_FragColor = vec4( ( tone * ( line * 1.15 + halo + shaft ) + vec3( 1.0, 0.92, 0.76 ) * eye ) * go.x, ( max( line, eye ) * 0.95 + fill * 0.25 ) * go.x ); }` } ) );
		pin.scale.setScalar( 1.15 ); pin.position.copy( B( SEAT[ 0 ], SEAT[ 1 ], 0.42 ) ); pin.renderOrder = 7; pin.frustumCulled = false; g.add( pin );
		const tick = clock(), me = { k: 0, step( on, dt, time, still ) {
			const t = tick( on, dt, still ); g.visible = t > 0; if ( ! t ) { if ( me.k ) { me.k = 0; many.seat( ...SEAT, 1, 1, 1 ); } return; }
			first.go.x = ease( t, 0, 0.5 ) * ( first.length + 0.4 ); first.go.y = ease( t, 0.15, 0.75 ) * ( first.length + 2 ) - 1.6; first.go.z = 1.5 - 1.5 * ease( t, 0.55, 0.8 );
			me.k = clamp( ( t - 0.3 ) / 0.85 ); way.go.x = way.length * land( t, 0.3, 1.15 ); const there = ease( t, 0.85, 1.35 ); go.value.set( there, still ? 0 : 1 ); many.seat( ...SEAT, 1 + there * 1.3, 1 + there * 1.1, 1 + there * 0.7 );
		} };
		return me;
	} )();

	// Relationship Desk: a network draws itself over the audience, one fine line from guest to guest. One partner is left in the dark
	// until a warm line from me reaches them; then the network reaches someone new, standing outside it.
	const desk = ( () => {
		const LONE = [ - 3.42, 0.377 ], FRESH = [ - 1.25, - 1.2 ], END = 3.6, g = group(), at = ( [ r, k ] ) => { const x = ( k - 5.5 ) * 0.56 + ( k > 5 ? 0.34 : - 0.34 ); return [ x, 3.95 - r * 0.78 + 0.028 * x * x, 1.3 ]; };
		const S = [ [ 0, 1 ], [ 0, 4 ], [ 1, 3 ], [ 2, 2 ], [ 2, 4 ], [ 3, 2 ], [ 4, 5 ], [ 5, 2 ], [ 0, 7 ], [ 0, 11 ], [ 1, 8 ], [ 2, 7 ], [ 3, 10 ], [ 2, 11 ], [ 4, 7 ], [ 5, 9 ], [ 4, 11 ], [ 5, 0 ] ]; // row and seat; the last one is alone
		const E = [ [ 2, 0 ], [ 2, 1 ], [ 4, 2 ], [ 4, 3 ], [ 3, 5 ], [ 4, 6 ], [ 6, 7 ], [ 1, 8 ], [ 10, 8 ], [ 10, 9 ], [ 4, 11 ], [ 10, 12 ], [ 11, 14 ], [ 12, 13 ], [ 12, 15 ], [ 13, 16 ], [ 7, 17 ], [ 7, 18 ] ];
		const to = S.map( ( s ) => B( ...at( s ) ) ); to.push( B( FRESH[ 0 ], FRESH[ 1 ], 1.42 ) );
		const late = to.map( ( p ) => 0.15 + 0.17 * p.distanceTo( to[ 4 ] ) ); // it spreads from the middle
		const go = { value: new Vector4() }, more = { value: new Vector2() }, data = { a1: [], b1: [], when: [] }, index = [];
		const add = ( i, j, kind ) => { const n = data.when.length / 4; for ( const e of [ 0, 1 ] ) for ( const s of [ - 1, 1 ] ) { data.a1.push( ...to[ i ].toArray() ); data.b1.push( ...to[ j ].toArray() ); data.when.push( e, s, kind, late[ i ] ); } index.push( n, n + 1, n + 2, n + 1, n + 3, n + 2 ); };
		E.forEach( ( [ i, j ] ) => add( i, j, j === 17 ? 1 : j === 18 ? 4 : 0 ) ); to.forEach( ( _, i ) => add( i, i, i === 17 ? 3 : i === 18 ? 5 : 2 ) );
		const shape = new BufferGeometry(); for ( const [ k, a ] of Object.entries( data ) ) shape.setAttribute( k, new Float32BufferAttribute( a, k === 'when' ? 4 : 3 ) ); shape.setAttribute( 'position', shape.attributes.a1 ); shape.setIndex( index );
		const map = new Mesh( shape, new ShaderMaterial( { ...BLEND, side: DoubleSide, uniforms: { go, more, time: light.uTime, warm: { value: new Color( AMBER ) } }, // kinds: 0 a line, 1 the line to the quiet one, 2 a star, 3 their star, 4 the line to someone new, 5 their star
			vertexShader: `attribute vec3 a1; attribute vec3 b1; attribute vec4 when; uniform vec4 go; uniform vec2 more; varying vec2 at; varying float kind; varying float seed; varying float up;
				void main() {
					kind = when.z; float k = smoothstep( 0.0, 1.0, ( go.x - when.w ) / 0.75 ), star = smoothstep( 0.0, 1.0, ( go.x - when.w ) / 0.5 );
					float grow = kind < 0.5 ? k : kind < 1.5 ? go.z : kind < 2.5 ? star : kind < 3.5 ? go.z : kind < 4.5 ? more.x : more.y; up = kind == 0.0 || kind == 1.0 || kind == 4.0 ? step( 0.001, grow ) : grow;
					vec3 a = a1, b = mix( a1, b1, grow ), p = mix( a, b, when.x ), e = cameraPosition - p; seed = fract( a1.x * 7.3 + a1.z * 3.1 ); at = vec2( when.y, when.x * 2.0 - 1.0 );
					if ( kind < 1.5 || kind == 4.0 ) p += normalize( cross( b - a + 1e-5, e ) ) * ( kind > 0.5 ? 0.055 : 0.04 ) * when.y;
					else { vec3 x = normalize( cross( vec3( 0.0, 1.0, 0.0 ), e ) ), y = normalize( cross( e, x ) ); p += ( x * at.x + y * at.y ) * ( kind > 2.5 ? 0.42 : 0.26 ) * ( 0.5 + 0.5 * grow ); }
					gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
			fragmentShader: `uniform vec4 go; uniform vec3 warm; uniform float time; varying vec2 at; varying float kind; varying float seed; varying float up; void main() {
				float a = min( abs( at.x ), 1.0 ), on = up * go.y, w = fwidth( at.x ), glow, cover; bool line = kind < 1.5 || ( kind > 3.5 && kind < 4.5 ); vec3 tone = kind > 2.5 || ( kind > 0.5 && kind < 1.5 ) ? warm : vec3( 1.0, 0.88, 0.68 );
				if ( line ) { float l = smoothstep( 0.3 + w, 0.3 - w, a ), ends = smoothstep( 1.0, 0.82, abs( at.y ) ); glow = ( l * ( kind > 0.5 ? 0.95 : 0.62 ) + pow( 1.0 - a, 2.0 ) * 0.1 ) * ends; cover = l * 0.5 * ends; }
				else { float r = length( at ), core = smoothstep( 0.2, 0.12, r ), out_ = max( 0.0, 1.0 - r ), rays = max( 0.0, 1.0 - abs( at.x * at.y ) * 60.0 ) * out_ * out_; glow = ( core + rays * 0.7 + out_ * out_ * out_ * 0.5 ) * ( 0.9 + 0.1 * sin( time * 1.1 + seed * 40.0 ) ); cover = core * 0.9; }
				gl_FragColor = vec4( tone * glow * on, cover * on ); }` } ) );
		map.frustumCulled = false; map.renderOrder = 7; g.add( map );
		const a = B( 2.34, - 2.42, 1.2 ), b = to[ 17 ], m = a.clone().lerp( b, 0.5 ), bow = { P: [], L: [ 0.8 ] }; m.y += 2.3;
		for ( let i = 0; i <= 40; i ++ ) { const t = i / 40; bow.P.push( a.clone().multiplyScalar( ( 1 - t ) ** 2 ).addScaledVector( m, 2 * t * ( 1 - t ) ).addScaledVector( b, t * t ) ); if ( i ) bow.L.push( bow.L[ i - 1 ] + bow.P[ i ].distanceTo( bow.P[ i - 1 ] ) ); }
		bow.length = bow.L[ 40 ]; const call = ribbon( g, bow, 0.26, AMBER, { core: 0.17, air: true, pulse: 0.8 } );
		const fresh = many.copies( 'line3s', 1 ), under = shadows( g, 1 ); if ( fresh ) fresh.visible = false;
		let t = 0, seen = 0;
		const me = { call: false, fresh: false, step( on, dt, time, still ) {
			// it plays once, and on the way out it only fades: nothing runs backwards
			seen = still ? on : clamp( seen + ( on ? dt / 0.45 : - dt / 0.4 ) ); t = ! seen ? 0 : still ? END : on ? Math.min( END, t + dt ) : t;
			if ( g.visible !== seen > 0 ) { g.visible = seen > 0; if ( fresh ) fresh.visible = g.visible; if ( ! seen ) { many.guest( ...LONE, 1, 1, 1 ); many.seat( ...LONE, 1, 1, 1 ); } }
			me.call = me.fresh = false; if ( ! seen ) return;
			const k = ease( t, 1, 2 ), there = ease( t, 1.8, 2.4 ) * seen, dark = 1 - 0.78 * ease( t, 0, 0.6 ) * seen * ( 1 - there ); me.call = t > 1.5; me.fresh = t > 2.7;
			call.go.x = k * call.length; call.go.z = seen; go.value.set( t, smooth( seen ), ease( t, 1.8, 2.5 ), 0 ); more.value.set( ease( t, 2.1, 2.9 ), ease( t, 2.6, 3.2 ) );
			many.guest( ...LONE, dark + there * 0.9, dark + there * 0.6, dark + there * 0.2 ); many.seat( ...LONE, dark + there * 0.4, dark + there * 0.25, dark );
			if ( fresh ) { const z = Math.max( 0.001, smooth( seen ) ); many.place( fresh, 0, ...FRESH, 0.1, - 1.95, z ); fresh.instanceMatrix.needsUpdate = true; many.place( under, 0, ...FRESH, 0.13, 0, 0.62 * z ); under.instanceMatrix.needsUpdate = true; }
		} };
		return me;
	} )();

	// Clarke Prize: the floor plan slides off the screen and lies down on the square, and along its lines the square turns green.
	const clarke = ( () => {
		const g = group(), T = Math.PI * 2, LINE = [], R = 0.43, line = ( ...s ) => LINE.push( s );
		const tables = [ [ - 4.72, 4.25, 1 ], [ - 4.72, 2.95, 1 ], [ - 4.72, 1.65, 1 ], [ - 4.72, 0.35, 1 ], [ 4.72, 4.25, 1 ], [ 4.72, 2.95, 1 ], [ - 2.75, - 1.5, 0 ], [ - 1.4, - 1.5, 0 ], [ - 2.75, - 3.35, 1 ], [ - 1.4, - 3.35, 0 ], [ 1.4, - 1.5, 0 ], [ 1.4, - 3.35, 0 ], [ 4.35, - 1.5, 1 ], [ 4.35, - 3.35, 0 ] ]; // where, and whether a tree grows there
		line( - 5.32, - 4.15, 5.32, - 4.15 ); line( 5.32, - 4.15, 5.32, 4.95 ); line( 5.32, 4.95, - 5.32, 4.95 ); line( - 5.32, 4.95, - 5.32, - 4.15 );
		for ( const s of [ - 1, 1 ] ) { line( s * 4.05, - 0.62, s * 0.62, - 0.62 ); line( s * 4.05, - 0.62, s * 4.05, 4.8 ); line( s * 0.62, - 0.62, s * 0.62, - 4.15 ); }
		const BED = LINE.slice();
		for ( const [ x, y ] of tables ) { // round tables, eight chairs each
			for ( let i = 0; i < 28; i ++ ) line( x + Math.cos( i / 28 * T ) * R, y + Math.sin( i / 28 * T ) * R, x + Math.cos( ( i + 1 ) / 28 * T ) * R, y + Math.sin( ( i + 1 ) / 28 * T ) * R );
			for ( let i = 0; i < 8; i ++ ) { const a = ( i + 0.5 ) / 8 * T, c = Math.cos( a ), s = Math.sin( a ), X = x + c * 0.58, Y = y + s * 0.58; line( X - s * 0.09, Y + c * 0.09, X + s * 0.09, Y - c * 0.09 ); }
		}
		const strips = ( list, half, round ) => {
			const p = [], e = [], index = [];
			for ( const [ x0, y0, x1, y1 ] of list ) { const l = Math.hypot( x1 - x0, y1 - y0 ), nx = ( y1 - y0 ) / l * half, ny = - ( x1 - x0 ) / l * half, n = Math.max( 1, Math.ceil( Math.abs( y1 - y0 ) / 0.2 ) ); for ( let i = 0; i <= n; i ++ ) { const k = i / n, x = mix( x0, x1, k ), y = mix( y0, y1, k ), v0 = p.length / 3; p.push( x - nx, y - ny, 0, x + nx, y + ny, 0 ); e.push( - 1, 1 ); if ( i ) index.push( v0 - 2, v0 - 1, v0, v0 - 1, v0 + 1, v0 ); } }
			if ( round ) for ( const [ x, y ] of tables ) for ( let i = 0; i < 24; i ++ ) { const v0 = p.length / 3, a = i / 24 * T, b = ( i + 1 ) / 24 * T; p.push( x, y, 0, x + Math.cos( a ) * round, y + Math.sin( a ) * round, 0, x + Math.cos( b ) * round, y + Math.sin( b ) * round, 0 ); e.push( 0, 1, 1 ); index.push( v0, v0 + 1, v0 + 2 ); }
			const s = new BufferGeometry(); s.setAttribute( 'position', new Float32BufferAttribute( p, 3 ) ); s.setAttribute( 'edge', new Float32BufferAttribute( e, 1 ) ); s.setIndex( index ); return s;
		};
		// the plan runs on a track: down the screen, over the stage, onto the paving, growing as it comes
		const go = { value: new Vector3() }, track = ( lift ) => `attribute float edge; uniform vec3 go; varying float a; varying vec2 at; void main() { a = edge; at = position.xy; float q = mix( 0.36, 1.0, go.x ), s = mix( - 5.15, 4.72, go.x ) + ( 0.4 - position.y ) * q;
			vec2 f = s >= 0.0 ? vec2( 5.12 - s, ${ lift } ) : s >= - 0.62 ? vec2( 5.12, ${ lift } - s ) : s >= - 2.35 ? vec2( 4.5 - s, ${ lift } + 0.62 ) : vec2( 6.85, ${ lift } - 1.73 - s ); gl_Position = projectionMatrix * viewMatrix * vec4( position.x * q, f.y, - f.x, 1.0 ); }`;
		const plan = new Mesh( strips( LINE, 0.032 ), new ShaderMaterial( { ...BLEND, side: DoubleSide, uniforms: { go }, vertexShader: track( '0.135' ), fragmentShader: 'uniform vec3 go; varying float a; void main() { float w = fwidth( a ), l = smoothstep( 1.0, 1.0 - w * 1.2, abs( a ) ) * go.y; gl_FragColor = vec4( vec3( 1.0, 0.93, 0.78 ) * l * 0.95, l * 0.8 ); }' } ) );
		const moss = new Mesh( strips( BED, 0.33, 0.6 ), new ShaderMaterial( { ...BLEND, blendDstAlpha: OneFactor, side: DoubleSide, uniforms: { go, tint: light.uTint }, vertexShader: track( '0.128' ), fragmentShader: `uniform vec3 go; uniform vec3 tint; varying float a; varying vec2 at; void main() {
			float n = sin( at.x * 23.0 + sin( at.y * 17.0 ) * 1.7 ) * sin( at.y * 21.0 + sin( at.x * 13.0 ) * 1.9 ), k = smoothstep( 0.0, 0.35, go.z - ( 4.9 - at.y ) * 0.03 - abs( a ) * 0.2 - n * 0.08 ), c = smoothstep( 1.0, 0.55, abs( a ) + n * 0.14 ) * k * 0.9;
			gl_FragColor = vec4( mix( vec3( 0.065, 0.195, 0.05 ), vec3( 0.17, 0.39, 0.09 ), n * 0.5 + 0.5 ) * ( tint * 0.8 + vec3( 0.22, 0.2, 0.12 ) ) * c, c ); }` } ) );
		for ( const [ m, k ] of [ [ moss, 4 ], [ plan, 5 ] ] ) { m.frustumCulled = false; m.renderOrder = k; g.add( m ); }
		// grass and flowers, each tuft in its own time
		const d = dice( 23 ), spots = [], taken = ( x, y ) => Math.abs( x ) < 4 && y > - 0.55 || Math.abs( x ) < 0.5 || Math.hypot( x - 2.7, y + 2.5 ) < 0.5 || Math.hypot( x - 5, y - 1.2 ) < 0.85;
		for ( const [ x0, y0, x1, y1 ] of BED ) { const l = Math.hypot( x1 - x0, y1 - y0 ); for ( let i = Math.round( l * 17 ); i --; ) { const k = d(), b = ( d() + d() - 1 ) * 0.27, x = mix( x0, x1, k ) + ( y1 - y0 ) / l * b, y = mix( y0, y1, k ) + ( x1 - x0 ) / l * b, s = 0.75 + 0.5 * d(); if ( ! taken( x, y ) ) spots.push( [ x, y, s ] ); } }
		for ( const [ x, y ] of tables ) for ( let i = 0; i < 30; i ++ ) { const a = d() * T, r = Math.sqrt( d() ) * 0.54; spots.push( [ x + Math.cos( a ) * r, y + Math.sin( a ) * r, 1.25 - r * 0.9 ] ); }
		const grow = { value: 0 }, bend = `attribute float aLate; uniform float uGrow;
//main
	{ float g = clamp( ( uGrow - aLate ) / 0.7, 0.0, 1.0 ); g = 1.0 - pow( 1.0 - g, 3.0 ); transformed *= vec3( 0.4 + 0.6 * g, g, 0.4 + 0.6 * g ) * step( 0.001, g ); }`;
		const meadow = ( list, tones, build ) => {
			const p = [], c = [], s = new BufferGeometry(), late = new InstancedBufferAttribute( new Float32Array( list.length ), 1 ), mat = new MeshBasicMaterial( { vertexColors: true, side: DoubleSide } ), col = new Color(); build( ( pts, foot, tip ) => pts.forEach( ( q, i ) => { p.push( ...q ); c.push( ...( i === 2 ? tip : foot ) ); } ) );
			s.setAttribute( 'position', new Float32BufferAttribute( p, 3 ) ); s.setAttribute( 'color', new Float32BufferAttribute( c, 3 ) ); s.setAttribute( 'aLate', late ); mat.userData.bend = { uGrow: grow };
			const m = new InstancedMesh( s, relight( mat, { sway: 0.012, shine: 0, bend, name: 'grow' } ), list.length ); m.frustumCulled = false; g.add( m );
			list.forEach( ( [ x, y, size ], i ) => { many.place( m, i, x, y, 0.1, d() * T, size ); m.setColorAt( i, col.set( tones[ Math.floor( d() * tones.length ) ] ) ); late.setX( i, ( 4.9 - y ) * 0.035 + d() * 0.45 ); } );
		};
		meadow( spots, [ '#7FB04F', '#5E9A48', '#96BE58', '#4F8A48' ], ( put ) => { for ( let i = 0; i < 6; i ++ ) { // six bent blades
			const a = i * 1.05 + 0.3, r = 0.02 + 0.02 * ( i % 2 ), h = 0.13 + 0.07 * ( ( i * 7 ) % 5 ) / 5, c = Math.cos( a ), s = Math.sin( a ), w = 0.014, mid = r + 0.035, tip = r + 0.085;
			put( [ [ c * r - s * w, 0, s * r + c * w ], [ c * r + s * w, 0, s * r - c * w ], [ c * mid, h * 0.62, s * mid ] ], [ 0.3, 0.42, 0.28 ], [ 0.8, 0.9, 0.7 ] );
			put( [ [ c * mid - s * w, h * 0.37, s * mid + c * w ], [ c * mid + s * w, h * 0.37, s * mid - c * w ], [ c * tip, h, s * tip ] ], [ 0.55, 0.68, 0.5 ], [ 1, 1, 0.85 ] );
		} } );
		meadow( spots.filter( ( _, i ) => i % 6 === 0 ), [ '#FFF6E2', '#FFF6E2', '#FFC95C', '#FFB0A0' ], ( put ) => { for ( let i = 0; i < 6; i ++ ) { // six petals
			const C = ( r, k, y ) => [ Math.cos( i * T / 6 + k ) * r, 0.21 + y, Math.sin( i * T / 6 + k ) * r ], W = [ 1, 1, 1 ];
			put( [ C( 0.05, - 0.42, 0.012 ), C( 0.05, 0.42, 0.012 ), C( 0.085, 0, 0.02 ) ], W, W ); put( [ C( 0.05, - 0.42, 0.012 ), C( 0.05, 0.42, 0.012 ), C( 0, 0, 0 ) ], W, [ 0.9, 0.7, 0.4 ] );
		} } );
		const trees = tables.filter( ( p ) => p[ 2 ] ), pots = many.copies( 'pots', trees.length ), tick = clock(); if ( pots ) pots.visible = false; let set = - 1;
		return { step( on, dt, time, still ) {
			const t = tick( on, dt, still ), vis = t > 0;
			if ( g.visible !== vis ) { g.visible = vis; clear( ! vis ); if ( pots ) pots.visible = vis; }
			if ( ! vis || t === set ) return;
			set = t; go.value.set( land( t, 0.06, 1 ), ease( t, 0, 0.12 ), t - 0.55 ); grow.value = t - 0.55;
			if ( pots ) { for ( let i = 0; i < trees.length; i ++ ) { const y = trees[ i ][ 1 ]; many.place( pots, i, trees[ i ][ 0 ], y, 0.1, i * 1.9, Math.max( 0.001, pop( ( t - 0.6 - ( 4.9 - y ) * 0.04 ) / 1.05 ) * ( 0.95 + 0.08 * ( i % 3 ) ) ) ); } pots.instanceMatrix.needsUpdate = true; }
		} };
	} )();
	return [ planner, office, atlas, desk, clarke ];
}
