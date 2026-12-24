// What the office rooms share (the Night Shift, the Rehearsal): how a baked surface, a toy, an eye and fur are drawn.
// Each room was baked once per lamp; the light maps are stored as cube roots and add up in the shader.
import {
	DataTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, RepeatWrapping,
	Color, Texture, TextureLoader, Vector2, Vector3,
} from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { WorkerDracoLoader } from './draco-main.js';

export const at = ( x, y, z ) => new Vector3( x, z, - y ); // Blender metres (z up) to three.js
export const clamp01 = ( v ) => Math.max( 0, Math.min( 1, v ) );
export const smooth = ( t ) => t * t * ( 3 - 2 * t );
export const ink = ( ctx, font, colour ) => { ctx.font = font; ctx.fillStyle = colour; };
export const FONT = '"Inter", system-ui, "Segoe UI", sans-serif';
const f = ( v ) => Number( v ).toFixed( 3 );

// zones (optional): { lamp, boxes: [ [ lo, hi, light ], ... ] } lets parts of one lamp's map be brighter or darker than others
// box: the room's inside, for reflections (lo, hi) and how far from the middle still counts as inside (x, z)
export function createSurfaces( { renderer, meta, maps, lamps: LAMPS, detail, probeNight, probeDawn, small, box, zones } ) {
	const weights = LAMPS.map( () => 0 );
	// a lamp's map can come later (setMap); until then it is black, and seen() fades it in
	const black = new DataTexture( new Uint8Array( [ 0, 0, 0, 255 ] ), 1, 1 );
	black.needsUpdate = true;
	const mapU = maps.map( ( m ) => ( { value: m || black } ) ), have = maps.map( ( m ) => ( m ? 1 : 0 ) );
	const setMap = ( i, tex ) => { renderer.initTexture( tex ); mapU[ i ].value = tex; };
	const seen = ( i, dt ) => have[ i ] = mapU[ i ].value === black ? 0 : Math.min( 1, have[ i ] + dt * 2 );
	detail.wrapS = detail.wrapT = RepeatWrapping;
	detail.anisotropy = Math.min( 8, renderer.capabilities.getMaxAnisotropy() );
	for ( const t of [ probeNight, probeDawn ] ) t.wrapS = RepeatWrapping;
	for ( const t of [ detail, probeNight, probeDawn ] ) {
		t.colorSpace = NoColorSpace;
		t.generateMipmaps = true;
		t.minFilter = LinearMipmapLinearFilter;
		t.needsUpdate = true;
	}
	// how much of each reflection is in the room now, and where the lamps are
	const shared = {
		probeNight: { value: probeNight }, probeDawn: { value: probeDawn }, detail: { value: detail }, probeMix: { value: new Vector2( 1, 0 ) },
		probeAt: { value: at( ...meta.probe ) }, lampAt: { value: LAMPS.map( ( k ) => at( ...meta.lights[ k ] ) ) },
	};
	const REFLECT = `
		uniform sampler2D probeNight, probeDawn; uniform vec2 probeMix; uniform vec3 probeAt;
		vec3 mirror( vec3 P, vec3 R, float rough, float inside ) { // the room, seen in a surface at P
			vec3 lo = vec3( ${ box.lo.map( f ) } ), hi = vec3( ${ box.hi.map( f ) } );
			vec3 q = max( ( hi - P ) / R, ( lo - P ) / R );
			vec3 d = normalize( mix( R, P + R * max( 0.0, min( min( q.x, q.y ), q.z ) ) - probeAt, inside ) );
			vec2 uv = vec2( atan( d.x, - d.z ) * 0.15915494 + 0.5, 0.5 - asin( clamp( d.y, - 1.0, 1.0 ) ) * 0.31830989 );
			float lod = rough * 7.0;
			vec3 n = textureLod( probeNight, uv, lod ).rgb, m = textureLod( probeDawn, uv, lod ).rgb;
			return ( n * n * n * probeMix.x + m * m * m * probeMix.y ) * 6.0;
		}`;

	const Z = zones ? zones.boxes.length : 0, zone = { value: Array( Z ).fill( 1 ) };
	const roomMaterial = new MeshBasicMaterial( { vertexColors: true } );
	const wUniform = { value: weights };
	roomMaterial.onBeforeCompile = ( shader ) => {
		shader.uniforms.wt = wUniform;
		if ( Z ) Object.assign( shader.uniforms, { zone, zLo: { value: zones.boxes.map( ( b ) => b[ 0 ] ) }, zHi: { value: zones.boxes.map( ( b ) => b[ 1 ] ) }, zAt: { value: zones.boxes.map( ( b ) => b[ 2 ] ) } } );
		Object.assign( shader.uniforms, shared );
		LAMPS.forEach( ( k, i ) => { shader.uniforms[ 'lm' + i ] = mapU[ i ]; } );
		shader.vertexShader = 'attribute vec2 uv1, uv2; varying vec2 vLm, vSurf; varying vec2 vKind; varying vec3 vP, vN;\n' + shader.vertexShader.replace( '#include <begin_vertex>', `#include <begin_vertex>
			vLm = uv; vSurf = uv1; vKind = uv2;
			vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
			vN = mat3( modelMatrix ) * normal;` );
		shader.fragmentShader = `varying vec2 vLm, vSurf, vKind; varying vec3 vP, vN;
			uniform float wt[ ${ LAMPS.length } ]; uniform vec3 lampAt[ ${ LAMPS.length } ]; uniform sampler2D detail;
			${ LAMPS.map( ( k, i ) => `uniform sampler2D lm${ i };` ).join( '\n' ) }
			${ Z ? `uniform float zone[ ${ Z } ]; uniform vec3 zLo[ ${ Z } ], zHi[ ${ Z } ], zAt[ ${ Z } ];` : '' }
			${ REFLECT }
			vec3 bump( vec3 N, float h, float amount ) { // tilt the surface by its own grain
				vec3 px = dFdx( vP ), py = dFdy( vP );
				vec3 a = cross( py, N ), b = cross( N, px );
				float det = dot( px, a );
				vec3 g = sign( det ) * ( dFdx( h ) * a + dFdy( h ) * b ) * amount;
				return normalize( abs( det ) * N - g );
			}
			` + shader.fragmentShader.replace( '#include <opaque_fragment>', `
				vec3 N = normalize( vN ), V = normalize( cameraPosition - vP );
				float kind = floor( vKind.x * 8.0 );
				float near = 1.0 - smoothstep( 14.0, 34.0, distance( cameraPosition, vP ) ) * 0.6;
				// 0 paint, 1 wood, 2 plaster, 3 cloth, 4 metal, 5 gloss, 6 stone, 7 leaf
				float rough = 0.5, f0 = 0.04, tone = 1.0, h = 0.0, deep = 0.0, shine = 1.0;
				vec3 g1 = texture2D( detail, vSurf * vec2( 0.45, 0.95 ) ).rgb;
				vec3 g2 = texture2D( detail, vSurf * 2.1 ).rgb;
				if ( kind == 1.0 ) { h = g1.r; tone = mix( 1.0, 0.42 + 1.05 * g1.r, 0.95 ) * ( 0.93 + 0.14 * vKind.y ); rough = 0.3 + 0.24 * ( 1.0 - g1.r ); deep = 0.0022; shine = 1.25; }
				else if ( kind == 2.0 ) { h = g1.g; tone = 0.93 + 0.14 * g1.g; rough = 0.85; deep = 0.003; shine = 0.35; }
				else if ( kind == 3.0 ) { h = g2.b; tone = 0.52 + 0.85 * g2.b; rough = 0.95; deep = 0.006; shine = 0.2; }
				else if ( kind == 4.0 ) { rough = 0.24 + 0.12 * g2.g; f0 = 0.72; tone = 0.95 + 0.1 * g2.g; }
				else if ( kind == 5.0 ) { rough = 0.16; f0 = 0.05; shine = 1.3; }
				else if ( kind == 6.0 ) { h = g2.g; tone = 0.8 + 0.4 * g2.g; rough = 0.8; deep = 0.006; shine = 0.4; }
				else if ( kind == 7.0 ) { tone = 0.8 + 0.4 * g2.g; rough = 0.42; shine = 0.8; }
				else { h = g1.g; tone = 0.95 + 0.1 * g1.g; rough = 0.42; deep = 0.0008; }
				vec3 Nb = deep > 0.0 ? bump( N, h, deep * near ) : N;
				float nv = max( 0.02, dot( Nb, V ) ), al = rough * rough, a2 = al * al;
				float fres = f0 + ( 1.0 - f0 ) * pow( 1.0 - nv, 5.0 ) * ( 1.0 - rough * 0.75 );
				vec3 lit = vec3( 0.0 ), gloss = vec3( 0.0 ), s, L, H;
				float lean, nh, dd;
				${ Z ? `float zl = 1.0; vec3 za = lampAt[ ${ LAMPS.indexOf( zones.lamp ) } ];
				for ( int i = 0; i < ${ Z }; i ++ ) if ( all( greaterThan( vP, zLo[ i ] ) ) && all( lessThan( vP, zHi[ i ] ) ) ) { zl = zone[ i ]; za = zAt[ i ]; }` : '' }
				${ LAMPS.map( ( k, i ) => `if ( wt[ ${ i } ] > 0.001 ) {
					s = texture2D( lm${ i }, vLm ).rgb; s = s * s * s * wt[ ${ i } ]${ Z && k === zones.lamp ? ' * zl' : '' };
					L = normalize( ${ Z && k === zones.lamp ? 'za' : `lampAt[ ${ i } ]` } - vP );
					lean = clamp( 1.0 + dot( Nb - N, L ) * 1.6, 0.45, 1.6 );
					lit += s * lean;
					H = normalize( L + V ); nh = max( 0.0, dot( Nb, H ) ); dd = nh * nh * ( a2 - 1.0 ) + 1.0;
					gloss += s * step( 0.0, dot( N, L ) ) * min( 14.0, a2 / ( dd * dd ) * 0.25 );
				}` ).join( '\n' ) }
				vec3 own = diffuseColor.rgb * tone, tint = kind == 4.0 ? own * 1.5 : vec3( 1.0 );
				float inside = step( abs( vP.x ), ${ f( box.x ) } ) * step( abs( vP.z ), ${ f( box.z ) } );
				float air = clamp( dot( lit, vec3( 1.6 ) ) + 0.1, 0.0, 1.0 ); // little to reflect in a dark corner
				vec3 seen = kind == 6.0 || kind == 2.0 || kind == 3.0 ? vec3( 0.0 ) : mirror( vP, reflect( - V, Nb ), rough, inside ) * air;
				outgoingLight = own * lit * ( kind == 4.0 ? 0.35 : 1.0 ) + ( gloss * fres * 2.2 + seen * fres ) * tint * shine;
				if ( kind == 3.0 ) outgoingLight += own * lit * pow( 1.0 - nv, 3.0 ) * 0.7; // the soft edge cloth has
				#include <opaque_fragment>` );
	};
	const rim = { value: new Color( '#7F9BE8' ) };
	const EDGE = `
			float edge = pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 3.0 );`;
	// hard parts: eyes, noses, hats, tags, balloons, the door
	const solid = new MeshStandardMaterial( { vertexColors: true, roughness: 0.6, metalness: 0 } );
	solid.onBeforeCompile = ( shader ) => {
		Object.assign( shader.uniforms, shared, { rimColour: rim } );
		shader.vertexShader = 'attribute vec2 uv2; varying float vKind; varying vec3 vP, vN;\n' + shader.vertexShader.replace( '#include <begin_vertex>', `#include <begin_vertex>
			vKind = uv2.x; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vN = mat3( modelMatrix ) * normal;` );
		shader.fragmentShader = 'varying float vKind; varying vec3 vP, vN; uniform vec3 rimColour;\n' + REFLECT + '\n' + shader.fragmentShader
			.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\tfloat kind = floor( vKind * 8.0 );\n\troughnessFactor = kind == 5.0 ? 0.12 : kind == 4.0 ? 0.28 : kind == 3.0 ? 0.95 : 0.5;' )
			.replace( '#include <opaque_fragment>', `${ EDGE }
			outgoingLight += rimColour * edge * 0.4 * ( 0.25 + diffuseColor.rgb );
			if ( kind == 5.0 || kind == 4.0 ) {
				vec3 n = normalize( vN ), e = normalize( cameraPosition - vP );
				float fr = kind == 4.0 ? 0.7 : 0.045 + 0.95 * pow( 1.0 - max( 0.0, dot( n, e ) ), 5.0 );
				outgoingLight += mirror( vP, reflect( - e, n ), 0.12, 1.0 ) * fr * ( kind == 4.0 ? diffuseColor.rgb * 1.5 : vec3( 1.6 ) );
			}
			#include <opaque_fragment>` );
	};
	// fur: the skin drawn again and again, a little further out each time, keeping only where a hair passes through
	const SHELLS = small ? 9 : 18;
	const furMaterial = ( layered ) => {
		const m = new MeshStandardMaterial( { vertexColors: true, roughness: 0.92, metalness: 0 } );
		m.onBeforeCompile = ( shader ) => {
			shader.uniforms.rimColour = rim;
			shader.vertexShader = 'attribute vec2 uv2; varying vec3 vRoot; varying float vUp, vLong;\n' + shader.vertexShader.replace( '#include <begin_vertex>', `
				float up = ${ layered ? `( float( gl_InstanceID ) + 1.0 ) / ${ SHELLS }.0` : '0.0' };
				float len = uv2.x * 0.15;
				vRoot = position; vUp = up; vLong = len;
				vec3 lie = vec3( 0.0, - 1.0, 0.0 ); // it falls downwards, more towards the tip
				lie -= normal * dot( lie, normal );
				vec3 curl = vec3( sin( position.y * 23.0 + position.x * 11.0 ), 0.0, cos( position.x * 19.0 - position.y * 13.0 ) );
				curl -= normal * dot( curl, normal );
				vec3 transformed = position + normal * len * up * ( 1.0 - 0.22 * up ) + ( lie * 0.62 + curl * 0.2 ) * len * up * up;` );
			shader.fragmentShader = `uniform vec3 rimColour; varying vec3 vRoot; varying float vUp, vLong;
				vec3 h3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
				` + shader.fragmentShader.replace( '#include <color_fragment>', `#include <color_fragment>
				float thick = clamp( vLong / 0.1, 0.0, 1.0 );
				float per = mix( 175.0, 88.0, thick );
				vec3 q = mat3( 0.68, 0.48, -0.55, -0.26, 0.86, 0.43, 0.68, -0.15, 0.71 ) * vRoot * per; q += 0.7 * sin( q.yzx * 0.31 + 1.7 * sin( q.zxy * 0.17 ) ); // no rings where the hair grid meets the skin
				vec3 cell = floor( q ), r = h3( cell + 7.0 );
				float d = length( fract( q ) - 0.5 - ( r - 0.5 ) * 0.45 );
				float blur = clamp( length( fwidth( q ) ) * 0.9 - 0.35, 0.0, 1.0 ); // far away single hairs melt together
				float tall = 0.45 + 0.55 * r.x;
				float clump = 0.5 + 0.5 * sin( vRoot.x * 31.0 + 4.0 * sin( vRoot.y * 17.0 ) ) * sin( vRoot.y * 27.0 + vRoot.z * 21.0 );
				tall *= mix( 1.0, 0.62 + 0.38 * clump, thick );
				${ layered ? `if ( vUp > tall || d > mix( 0.62, 0.16, vUp / tall ) + blur * 0.3 * ( 1.0 - vUp ) ) discard;` : '' }
				float root = mix( 0.72, 1.06, smoothstep( 0.0, 0.8, vUp + blur * 0.25 ) );
				diffuseColor.rgb *= root * ( 0.94 + 0.12 * mix( r.y, 0.5, blur ) );` ).replace( '#include <opaque_fragment>', `${ EDGE }
				outgoingLight += rimColour * edge * 0.9 * smoothstep( - 0.3, 0.7, normal.y ) * ( 0.1 + diffuseColor.rgb ) * ( 0.35 + 0.8 * vUp );
				outgoingLight += diffuseColor.rgb * vec3( 0.2, 0.145, 0.12 ) * ( 0.35 + 0.65 * smoothstep( 0.35, - 0.7, normal.y ) ); // light bouncing back up off the desk, so chins never go black
				#include <opaque_fragment>` );
		};
		m.customProgramCacheKey = () => 'fur' + layered + SHELLS;
		return m;
	};
	const furSkin = furMaterial( false ), furCoat = furMaterial( true );
	const none = new Matrix4();
	function growFur( o ) {
		o.material = furSkin;
		const coat = new InstancedMesh( o.geometry, furCoat, SHELLS );
		for ( let i = 0; i < SHELLS; i ++ ) coat.setMatrixAt( i, none );
		coat.frustumCulled = false;
		coat.raycast = () => {};
		o.add( coat );
		return coat;
	}
	const glint = new MeshBasicMaterial( { vertexColors: true } );
	return { shared, weights, setMap, seen, zone: zone.value, roomMaterial, rim, solid, growFur, glint };
}

const draco = new WorkerDracoLoader().preload();
export function loadModel( glb ) {
	const loader = new GLTFLoader();
	loader.setDRACOLoader( draco );
	let bytes = Uint8Array.fromBase64?.( glb ); // quick where the browser has it
	if ( ! bytes ) {
		const bin = atob( glb );
		bytes = new Uint8Array( bin.length );
		for ( let i = 0; i < bin.length; i ++ ) bytes[ i ] = bin.charCodeAt( i );
	}
	return loader.parseAsync( bytes.buffer, '' );
}
// Everything a room needs before it can be shown. model: the model file, already on its way (the page starts it first).
// Phones get their own lighter model file, whose map list points at the small maps. later: lamps nobody sees yet; late( lamp )
// fetches one, once.
export async function loadRoom( model, { lamps, later = [] } ) {
	const { meta, glb } = await model;
	const [ gltf, detail, probeNight, probeDawn, ...maps ] = await Promise.all( [
		loadModel( glb ), loadMap( meta.maps.detail ), loadMap( meta.maps[ 'probe-night' ] ), loadMap( meta.maps[ 'probe-dawn' ] ),
		...lamps.map( ( k ) => later.includes( k ) ? null : loadMap( meta.maps[ k ] ) ),
	] );
	const asked = {};
	const late = ( k, surfaces ) => later.includes( k ) ? asked[ k ] ||= loadMap( meta.maps[ k ] ).then( ( t ) => surfaces.setMap( lamps.indexOf( k ), t ) ) : Promise.resolve();
	return { meta, gltf, maps, detail, probeNight, probeDawn, late };
}
export async function loadMap( url ) {
	let tex = null;
	try {
		const img = new Image();
		img.src = url;
		await img.decode();
		tex = new Texture( await createImageBitmap( img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } ) );
		tex.needsUpdate = true;
	} catch ( e ) {
		tex = await new TextureLoader().loadAsync( url );
	}
	tex.flipY = false;
	tex.colorSpace = NoColorSpace; // the shader undoes the cube root itself
	tex.generateMipmaps = false;
	tex.minFilter = LinearFilter;
	return tex;
}
