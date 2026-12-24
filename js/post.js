// Finishing touches after the board is drawn: lit signs, lanterns and grills glow softly, edges stay smooth
// (the board is drawn with 4x multisampling), and a light grade adds a little colour and depth.
//
// Only lit things glow. Their materials go through markGlow(), which makes them write alpha 0 where everything
// else writes alpha 1, and the glow is blurred out of those pixels alone, so sunlit white paving never blooms.

import {
	BufferGeometry, Float32BufferAttribute, HalfFloatType, Mesh, OrthographicCamera, ShaderMaterial, UnsignedByteType,
	Vector2, Vector3, WebGLRenderTarget,
} from './vendor/three/three.module.js';

export function markGlow( material ) {
	material.onBeforeCompile = ( shader ) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <dithering_fragment>',
			'#include <dithering_fragment>\n\tgl_FragColor.a = 0.0;'
		);
	};
	material.customProgramCacheKey = () => 'glow';
}

const VERTEX = `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

// Quarter size: average 4 taps (each a bilinear 2x2), keeping only the glowing pixels.
const PICK = `
uniform sampler2D tex;
uniform vec2 texel;
varying vec2 vUv;
vec3 pick( vec2 o ) {
	vec4 c = texture2D( tex, vUv + o * texel );
	return min( c.rgb, vec3( 2.0 ) ) * ( 1.0 - c.a );
}
void main() {
	vec3 c = pick( vec2( - 1.0, - 1.0 ) ) + pick( vec2( 1.0, - 1.0 ) ) + pick( vec2( - 1.0, 1.0 ) ) + pick( vec2( 1.0, 1.0 ) );
	gl_FragColor = vec4( c * 0.25, 1.0 );
}`;

// A 9-tap Gaussian in 5 bilinear taps, along one direction.
const BLUR = `
uniform sampler2D tex;
uniform vec2 dir;
varying vec2 vUv;
void main() {
	vec3 c = texture2D( tex, vUv ).rgb * 0.2270270270;
	c += texture2D( tex, vUv + dir * 1.3846153846 ).rgb * 0.3162162162;
	c += texture2D( tex, vUv - dir * 1.3846153846 ).rgb * 0.3162162162;
	c += texture2D( tex, vUv + dir * 3.2307692308 ).rgb * 0.0702702703;
	c += texture2D( tex, vUv - dir * 3.2307692308 ).rgb * 0.0702702703;
	gl_FragColor = vec4( c, 1.0 );
}`;

// The board plus its glow, softened towards the top and bottom like a photo of a miniature; then the grade: a touch
// more colour, warm lights and cool shadows, a gentle S-curve, darker corners, and a grain too fine to see that
// keeps the sky from showing bands.
const FINISH = `
uniform sampler2D board;
uniform sampler2D glow;
uniform sampler2D soft;
uniform vec3 focus; // the sharp band: its middle, its half height, and how much blur lies beyond it
uniform float strength;
varying vec2 vUv;
void main() {
	vec3 c = texture2D( board, vUv ).rgb;
	if ( focus.z > 0.0 ) {
		float away = smoothstep( focus.y, focus.y + 0.3, abs( vUv.y - focus.x ) ) * focus.z;
		if ( away > 0.004 ) c = mix( c, texture2D( soft, vUv ).rgb, away );
	}
	c += texture2D( glow, vUv ).rgb * strength;
	c = clamp( c, 0.0, 1.0 );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = clamp( mix( vec3( l ), c, 1.07 ), 0.0, 1.0 );
	c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.1 );
	c *= mix( vec3( 0.965, 0.985, 1.05 ), vec3( 1.025, 1.0, 0.97 ), smoothstep( 0.05, 0.6, l ) );
	vec2 d = vUv - 0.5;
	c *= 1.0 - 0.3 * dot( d, d );
	gl_FragColor = vec4( c, 1.0 );
	#include <colorspace_fragment>
	gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
}`;

// Quarter size, for the soft top and bottom.
const SHRINK = `
uniform sampler2D tex;
varying vec2 vUv;
void main() {
	gl_FragColor = vec4( min( texture2D( tex, vUv ).rgb, vec3( 1.5 ) ), 1.0 );
}`;

export function createPost( renderer, { samples = 4 } = {} ) {
	const ext = renderer.extensions;
	const type = ext.has( 'EXT_color_buffer_float' ) || ext.has( 'EXT_color_buffer_half_float' ) ? HalfFloatType : UnsignedByteType;
	const board = new WebGLRenderTarget( 1, 1, { samples, type } ); // phones: 2 (their screens are dense anyway)
	const a = new WebGLRenderTarget( 1, 1, { type, depthBuffer: false } );
	const b = new WebGLRenderTarget( 1, 1, { type, depthBuffer: false } );
	const s = new WebGLRenderTarget( 1, 1, { type, depthBuffer: false } );
	let lens = true;

	const shader = ( fragmentShader, uniforms ) => new ShaderMaterial( {
		uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false,
	} );
	const pick = shader( PICK, { tex: { value: null }, texel: { value: new Vector2() } } );
	const blur = shader( BLUR, { tex: { value: null }, dir: { value: new Vector2() } } );
	const shrink = shader( SHRINK, { tex: { value: null } } );
	const finish = shader( FINISH, {
		board: { value: board.texture }, glow: { value: a.texture }, soft: { value: s.texture }, strength: { value: 0.7 }, focus: { value: new Vector3( 0.5, 0.3, 0 ) },
	} );

	// One triangle that covers the screen.
	const geometry = new BufferGeometry();
	geometry.setAttribute( 'position', new Float32BufferAttribute( [ - 1, - 1, 0, 3, - 1, 0, - 1, 3, 0 ], 3 ) );
	geometry.setAttribute( 'uv', new Float32BufferAttribute( [ 0, 0, 2, 0, 0, 2 ], 2 ) );
	const quad = new Mesh( geometry, finish );
	quad.frustumCulled = false;
	const quadCamera = new OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
	const size = new Vector2();

	function pass( material, target ) {
		quad.material = material;
		renderer.setRenderTarget( target );
		renderer.render( quad, quadCamera );
	}

	return {
		setSize( width, height ) { // in device pixels
			board.setSize( width, height );
			const w = Math.max( 1, Math.round( width / 4 ) ), h = Math.max( 1, Math.round( height / 4 ) );
			a.setSize( w, h );
			b.setSize( w, h );
			s.setSize( w, h );
			size.set( w, h );
		},
		// a struggling device gives up the lens before it gives up sharpness
		get lens() { return lens; },
		set lens( on ) { lens = on; },
		// Compile everything ahead of the first frame, for where it will really be drawn: three makes a different program for
		// the screen than for the board, so compiling with no target set prepares the wrong one and the first frame stalls.
		prepare( object, camera, scene = null ) {
			const jobs = [];
			renderer.setRenderTarget( board );
			jobs.push( renderer.compileAsync( object, camera, scene ) );
			for ( const [ material, target ] of [ [ pick, a ], [ blur, a ], [ shrink, s ], [ finish, null ] ] ) {
				quad.material = material;
				renderer.setRenderTarget( target );
				jobs.push( renderer.compileAsync( quad, quadCamera ) );
			}
			renderer.setRenderTarget( null );
			return Promise.all( jobs );
		},
		render( scene, camera, focusY = 0.5, amount = 0 ) {
			renderer.setRenderTarget( board );
			renderer.render( scene, camera );

			finish.uniforms.focus.value.set( focusY, 0.27, lens ? amount : 0 );
			if ( lens && amount > 0.01 ) {
				shrink.uniforms.tex.value = board.texture;
				pass( shrink, s );
				blur.uniforms.tex.value = s.texture;
				blur.uniforms.dir.value.set( 1 / size.x, 0 );
				pass( blur, b );
				blur.uniforms.tex.value = b.texture;
				blur.uniforms.dir.value.set( 0, 1 / size.y );
				pass( blur, s );
			}

			pick.uniforms.tex.value = board.texture;
			pick.uniforms.texel.value.set( 1 / ( size.x * 4 ), 1 / ( size.y * 4 ) );
			pass( pick, a );
			for ( const spread of [ 1, 2.2 ] ) { // two rounds: a tight halo, then a wider one
				blur.uniforms.tex.value = a.texture;
				blur.uniforms.dir.value.set( spread / size.x, 0 );
				pass( blur, b );
				blur.uniforms.tex.value = b.texture;
				blur.uniforms.dir.value.set( 0, spread / size.y );
				pass( blur, a );
			}
			pass( finish, null );
		},
	};
}
