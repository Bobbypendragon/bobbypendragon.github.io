// The sky behind the boards. The ride is one long evening: golden dusk in Singapore, rose twilight in Sydney, and
// night with stars and a moon in Toronto. It is a single full-screen triangle drawn first, with one small noise
// texture for the haze, so it costs about as much as a plain gradient.

import {
	BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh, NoColorSpace, RepeatWrapping, ShaderMaterial, Vector2,
} from './vendor/three/three.module.js';

// top, middle, bottom, haze; how starry; the light on the board (multiplied into its colours)
const HOURS = [
	{ sky: [ '#2C3D66', '#9486A6', '#F2BB8C', '#FFE0BE' ], stars: 0.12, light: '#FFFFFF' }, // Singapore, 0
	{ sky: [ '#1D2A55', '#6A6C9C', '#D6A49E', '#EBCBC0' ], stars: 0.5, light: '#F7F5FF' }, // Sydney, 1
	{ sky: [ '#111A37', '#37447A', '#A97F94', '#C9AFC2' ], stars: 1, light: '#E6E8FB' }, // Toronto, 2
].map( ( h ) => ( { ...h, sky: h.sky.map( ( c ) => new Color( c ) ), light: new Color( h.light ) } ) );
const RAIN = [ '#3B4556', '#7D8492', '#AEAAAA', '#C4C4C6' ].map( ( c ) => new Color( c ) );

const VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`;

const FRAGMENT = `
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 haze;
uniform sampler2D noise;
uniform vec2 size;   // in CSS pixels, so stars and wisps keep their size on every screen
uniform float stars; uniform float moon; uniform float time; uniform float drift; uniform float moonX; uniform float moonT; uniform float clear;
varying vec2 vUv;
float hash( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
void main() {
	float h = vUv.y;
	vec3 c = h > 0.45 ? mix( c1, c0, smoothstep( 0.45, 1.0, h ) ) : mix( c2, c1, smoothstep( 0.0, 0.45, h ) );
	vec2 px = vUv * size;

	// long thin wisps, and a bank of mist along the bottom that the boards seem to float on
	vec2 w = vec2( px.x + drift * 60.0, px.y * 3.2 ) / 1500.0;
	float n = texture2D( noise, w + vec2( time * 0.0016, 0.0 ) ).r * 0.65
		+ texture2D( noise, w * 2.3 - vec2( time * 0.0011, 0.3 ) ).r * 0.35;
	float wisp = smoothstep( 0.5, 0.82, n );
	float bank = smoothstep( 0.42, 0.0, h );
	c = mix( c, haze, wisp * ( 0.16 + 0.42 * bank ) );

	float a = 1.0;
	float up = smoothstep( 0.42, 0.85, h ) * clear * stars * ( 1.0 - wisp * 0.8 );
	if ( up > 0.01 ) {
		vec2 g = ( px + vec2( drift * 9.0, 0.0 ) ) / 34.0, id = floor( g );
		float r = hash( id );
		if ( r > 0.72 ) {
			vec2 at = vec2( hash( id + 7.1 ), hash( id + 3.7 ) ) * 0.7 + 0.15;
			float d = length( fract( g ) - at ) * 34.0;
			float rad = 0.55 + 1.05 * fract( r * 57.0 ) * fract( r * 57.0 );
			float tw = 0.72 + 0.28 * sin( time * ( 0.6 + 2.0 * fract( r * 91.0 ) ) + r * 60.0 );
			c += vec3( 1.0, 0.95, 0.86 ) * smoothstep( rad + 0.7, rad * 0.3, d ) * tw * up;
		}
	}
	if ( moon * clear > 0.01 ) {
		vec2 m = px - vec2( size.x * ( size.x > size.y ? moonX : moonT ), size.y * ( size.x > size.y ? 0.835 : 0.87 ) );
		float R = clamp( size.y * 0.032, 19.0, 34.0 ), d = length( m );
		float disc = smoothstep( R + 0.8, R - 0.8, d );
		float seas = texture2D( noise, m / 260.0 + 0.2 ).r;
		vec3 face = vec3( 1.0, 0.94, 0.82 ) * ( 0.8 + 0.3 * smoothstep( 0.3, 0.6, seas ) );
		float k = moon * clear;
		c += vec3( 0.5, 0.52, 0.72 ) * exp( - max( d - R, 0.0 ) / ( R * 1.5 ) ) * 0.34 * k;
		c = mix( c, face, disc * k );
	}
	gl_FragColor = vec4( c, a );
}`;

// Smooth tiling noise, drawn once into a small canvas.
function noiseTexture() {
	const N = 256, data = new Float32Array( N * N );
	let seed = 7;
	const rand = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
	for ( const [ cells, amp ] of [ [ 4, 0.5 ], [ 8, 0.27 ], [ 16, 0.15 ], [ 32, 0.08 ] ] ) {
		const g = Array.from( { length: cells * cells }, rand );
		for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {
			const u = x / N * cells, v = y / N * cells, i = Math.floor( u ), j = Math.floor( v );
			const s = ( t ) => t * t * ( 3 - 2 * t ), fu = s( u - i ), fv = s( v - j );
			const at = ( a, b ) => g[ ( b % cells ) * cells + a % cells ];
			data[ y * N + x ] += amp * ( ( at( i, j ) * ( 1 - fu ) + at( i + 1, j ) * fu ) * ( 1 - fv ) + ( at( i, j + 1 ) * ( 1 - fu ) + at( i + 1, j + 1 ) * fu ) * fv );
		}
	}
	const c = document.createElement( 'canvas' );
	c.width = c.height = N;
	const ctx = c.getContext( '2d' ), img = ctx.createImageData( N, N );
	data.forEach( ( v, i ) => {
		img.data[ i * 4 ] = img.data[ i * 4 + 1 ] = img.data[ i * 4 + 2 ] = v * 255;
		img.data[ i * 4 + 3 ] = 255;
	} );
	ctx.putImageData( img, 0, 0 );
	const t = new CanvasTexture( c );
	t.wrapS = t.wrapT = RepeatWrapping;
	t.colorSpace = NoColorSpace;
	return t;
}

export function createSky( scene ) {
	const u = {
		c0: { value: new Color() }, c1: { value: new Color() }, c2: { value: new Color() }, haze: { value: new Color() },
		noise: { value: noiseTexture() }, size: { value: new Vector2( 1, 1 ) },
		stars: { value: 0 }, moon: { value: 0 }, moonX: { value: 0.44 }, moonT: { value: 0.2 }, time: { value: 0 }, drift: { value: 0 }, clear: { value: 1 },
	};
	const geometry = new BufferGeometry();
	geometry.setAttribute( 'position', new Float32BufferAttribute( [ - 1, - 1, 0, 3, - 1, 0, - 1, 3, 0 ], 3 ) );
	geometry.setAttribute( 'uv', new Float32BufferAttribute( [ 0, 0, 2, 0, 0, 2 ], 2 ) );
	const mesh = new Mesh( geometry, new ShaderMaterial( { uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false } ) );
	mesh.frustumCulled = false;
	mesh.renderOrder = - 100;
	scene.add( mesh );

	const slots = [ u.c0, u.c1, u.c2, u.haze ];
	return {
		hours: HOURS,
		moonAt( wide, tall ) { u.moonX.value = wide; u.moonT.value = tall; }, // across a wide and an upright screen, 0 to 1
		// hour: 0 Singapore, 1 Sydney, 2 Toronto, and between them on the way
		update( hour, rain, time, x, width, height ) {
			const i = Math.min( HOURS.length - 2, Math.floor( hour ) ), k = hour - i, a = HOURS[ i ], b = HOURS[ i + 1 ];
			slots.forEach( ( s, n ) => s.value.copy( a.sky[ n ] ).lerp( b.sky[ n ], k ).lerp( RAIN[ n ], rain * 0.62 ) );
			u.stars.value = a.stars + ( b.stars - a.stars ) * k;
			u.moon.value = Math.max( 0, Math.min( 1, ( hour - 1.45 ) * 2.2 ) );
			u.clear.value = Math.pow( 1 - rain, 3 );
			u.time.value = time;
			u.drift.value = x;
			u.size.value.set( width, height );
		},
	};
}
