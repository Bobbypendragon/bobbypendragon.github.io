// The Night Shift's room: a baked office whose lamps can each be switched, with cats, a dog and me.
// js/night.js tells the story and calls this; nothing here knows the plot. Same rules as the journey: no fetch, no
// blob: workers, no WebAssembly, no HTML strings, so it runs under the site's Content-Security-Policy.
//
// Light: the room was baked once per lamp (journey/blender/night_bake.py). Each light map is stored as a cube root and
// they add up in the shader, so turning on a desk lamp really does light the wall behind it. The characters are lit
// live by matching lamps, because they move.

import {
	BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CustomBlending, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh,
	MeshBasicMaterial, OneFactor, PerspectiveCamera, PlaneGeometry, PointLight, Points, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, SrcAlphaFactor,
	Sprite, SpriteMaterial, TubeGeometry, Vector2, Vector3, WebGLRenderer, ZeroFactor,
} from './vendor/three/three.module.js';
import { FONT, at, clamp01, createSurfaces, ink, loadRoom, smooth } from './night-kit.js?v=077244c4';
import { createPost, markGlow } from './post.js?v=077244c4';

const LAMPS = [ 'moon', 'rex', 'bob', 'coco', 'nickel', 'table', 'dawn' ];
const FZ = 0.16;

// Where the camera stands for each shot: what it looks at, how many metres must fit across and up, how steeply it
// looks down (90 is level) and how far round to the right it stands.
const SHOTS = {
	wide: { t: [ 0.1, 0.55, 1.75 ], w: 13.4, h: 8.3, tilt: 63, turn: 38 },
	rex: { t: [ - 4.95, - 1.9, 1.12 ], w: 3.9, h: 3.0, tilt: 75, turn: 38 },
	bob: { t: [ - 3.55, 1.3, 1.72 ], w: 3.9, h: 3.75, tilt: 77, turn: 17 },
	coco: { t: [ 0.8, 1.3, 1.72 ], w: 3.9, h: 3.75, tilt: 77, turn: - 9 },
	nickel: { t: [ 4.95, 1.3, 1.72 ], w: 3.9, h: 3.75, tilt: 77, turn: 22 },
	mochi: { t: [ 5.55, - 2.65, 0.7 ], w: 3.0, h: 2.3, tilt: 66, turn: 34 },
	desks: { t: [ 2.7, 1.2, 1.65 ], w: 7.6, h: 4.5, tilt: 67, turn: 4 },
	table: { t: [ 2.0, - 1.4, 1.36 ], w: 3.75, h: 2.95, tilt: 66, turn: - 6 },
	list: { t: [ - 4.32, - 1.42, 1.12 ], w: 3.75, h: 2.75, tilt: 77, turn: 38, phone: { w: 2.72, h: 2.05 } }, // Rex and the guest list
	check: { t: [ 1.78, 0.0, 1.62 ], w: 4.3, h: 4.7, tilt: 68, turn: - 6 }, // the menu above the cards, to trace one to the other
	door: { t: [ - 3.4, - 1.3, 1.35 ], w: 7.6, h: 4.6, tilt: 68, turn: 30 },
	morning: { t: [ - 0.9, - 0.2, 1.45 ], w: 14.4, h: 7.6, tilt: 65, turn: 38 },
};

export async function createRoom( canvas, { model, reduce, small, onPick, onFrame } ) {

	const renderer = new WebGLRenderer( { canvas, antialias: false, powerPreference: 'high-performance' } );
	renderer.outputColorSpace = SRGBColorSpace;
	const [ { meta, gltf, maps, detail, probeNight, probeDawn, late, sharper } ] = await Promise.all( [
		loadRoom( model, { lamps: LAMPS, later: [ 'dawn' ] } ),
		document.fonts?.load ? document.fonts.load( `700 40px ${ FONT }` ).catch( () => 0 ) : 0,
	] );

	const surfaces = createSurfaces( {
		renderer, meta, maps, lamps: LAMPS, detail, probeNight, probeDawn, small, box: { lo: [ - 6.6, 0.16, - 3.9 ], hi: [ 6.6, 3.7, 6.5 ], x: 6.7, z: 4 },
	} ), { shared, weights, seen, roomMaterial, rim, solid, growFur, glint } = surfaces;
	const morning = () => late( 'dawn', surfaces ).then( () => wake() ).catch( () => 0 ); // the morning light isn't needed until the end
	setTimeout( morning, 4000 );
	const scene = new Scene();
	const camera = new PerspectiveCamera( 24, 1, 1, 200 );
	const post = createPost( renderer, { samples: small ? 2 : 4, film: true } );
	const lamps = Object.fromEntries( LAMPS.map( ( k ) => [ k, { now: 0, goal: 0, speed: 3 } ] ) );
	const day = () => lamps.dawn.now;

	// ---------------------------------------------------------------- the sky
	const sky = new Mesh( new PlaneGeometry( 2, 2 ), new ShaderMaterial( {
		uniforms: { day: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, pan: { value: new Vector2() } },
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
		fragmentShader: `
			varying vec2 vUv; uniform float day, time, aspect; uniform vec2 pan;
			float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
			vec3 lin( vec3 c ) { return pow( c, vec3( 2.2 ) ); }
			void main() {
				float y = vUv.y;
				vec3 n = mix( lin( vec3( 0.16, 0.2, 0.4 ) ), lin( vec3( 0.035, 0.05, 0.13 ) ), smoothstep( 0.1, 0.95, y ) );
				vec3 d = mix( lin( vec3( 1.0, 0.71, 0.5 ) ), lin( vec3( 0.98, 0.84, 0.74 ) ), smoothstep( 0.25, 0.62, y ) );
				d = mix( d, lin( vec3( 0.58, 0.74, 0.93 ) ), smoothstep( 0.55, 1.0, y ) );
				vec3 rose = mix( lin( vec3( 0.75, 0.42, 0.5 ) ), lin( vec3( 0.2, 0.24, 0.47 ) ), smoothstep( 0.2, 0.9, y ) );
				vec3 c = day < 0.5 ? mix( n, rose, day * 2.0 ) : mix( rose, d, day * 2.0 - 1.0 );
				vec2 p = vec2( vUv.x * aspect, y ) * 34.0 + pan * 6.0;
				vec2 cell = floor( p ); float h = hash( cell );
				vec2 q = fract( p ) - 0.5 - ( vec2( hash( cell + 3.0 ), hash( cell + 7.0 ) ) - 0.5 ) * 0.7;
				float tw = 0.65 + 0.35 * sin( time * ( 0.6 + h * 2.0 ) + h * 40.0 );
				float star = step( 0.8, h ) * smoothstep( 0.075 * ( 0.4 + h ), 0.0, length( q ) ) * tw * ( 1.0 - smoothstep( 0.0, 0.45, day ) ) * smoothstep( 0.3, 0.8, y );
				c += vec3( 0.75, 0.83, 1.0 ) * star;
				gl_FragColor = vec4( c, 1.0 - star * 0.6 );
			}`,
		depthTest: false, depthWrite: false,
	} ) );
	sky.frustumCulled = false;
	sky.renderOrder = - 10;
	scene.add( sky );

	// ---------------------------------------------------------------- the room
	const node = ( name ) => gltf.scene.getObjectByName( name );
	const dress = ( name, material ) => {
		const n = node( name );
		n?.traverse( ( o ) => { if ( o.isMesh ) o.material = material; } );
		return n;
	};
	scene.add( gltf.scene );
	dress( 'room', roomMaterial );

	const glows = {};
	for ( const k of [ 'moon', 'rex', 'bob', 'coco', 'nickel', 'table', 'city', 'cityb', 'pane' ] ) {
		const m = new MeshBasicMaterial( { vertexColors: k !== 'pane' } );
		if ( k !== 'pane' ) markGlow( m );
		glows[ k ] = m;
		dress( 'glow_' + k, m );
	}

	// ---------------------------------------------------------------- the characters
	const hemi = new HemisphereLight( '#6C86D8', '#2B2230', 0.5 );
	scene.add( hemi );
	const sun = new DirectionalLight( '#FFB780', 0 );
	sun.position.set( - 9, 5.2, - 1.5 );
	const front = new DirectionalLight( '#FFE2CC', 0 );
	front.position.set( 3, 5, 8 );
	const moonlight = new DirectionalLight( '#8FA9F0', 0.7 );
	moonlight.position.set( - 3.4, 6, - 3 );
	scene.add( sun, front, moonlight );
	const bulbs = {};
	for ( const [ k, p, c, i ] of [
		[ 'rex', [ - 3.9, - 3.1, 2.1 ], '#FFC18A', 9 ], [ 'bob', [ - 3.9, 0.15, 2.05 ], '#FFC788', 8 ], [ 'coco', [ 0.55, 0.15, 2.05 ], '#FFC788', 8 ],
		[ 'nickel', [ 4.8, 0.15, 2.05 ], '#FFC788', 8 ], [ 'table', [ 2.1, - 1.95, 2.7 ], '#FFD3A0', 13 ],
	] ) {
		const l = new PointLight( c, 0, 9, 1.8 );
		l.position.copy( at( ...p ) );
		l.userData.full = i;
		scene.add( l );
		bulbs[ k ] = l;
	}

	const cast = {};
	const pickable = [];
	const pivot = ( k ) => at( ...meta.pivots[ k ] );
	function character( name, joints ) {
		const root = new Group();
		root.position.copy( pivot( name ) );
		root.rotation.y = meta.heading[ name ] || 0;
		scene.add( root );
		root.updateMatrixWorld( true );
		const c = { name, root, joints: {}, mood: 'sleep', since: 0, seed: Object.keys( cast ).length * 1.7 + 0.4, blink: 2, ear: 3, look: new Vector2(), y: 1.4, bounce: 0 };
		const hang = ( key, parent, meshName ) => {
			const j = new Group();
			scene.add( j );
			j.position.copy( pivot( key ) );
			j.rotation.y = root.rotation.y;
			j.updateMatrixWorld( true );
			parent.attach( j );
			for ( const prefix of [ 'mv_', 'fu_', 'mg_' ] ) {
				const m = node( prefix + meshName );
				if ( ! m ) continue;
				const parts = [];
				m.traverse( ( o ) => { if ( o.isMesh ) parts.push( o ); } );
				for ( const o of parts ) {
					o.material = prefix === 'mg_' ? glint : solid;
					o.userData.who = name;
					if ( prefix !== 'mg_' ) pickable.push( o );
					if ( prefix === 'fu_' ) growFur( o );
				}
				j.attach( m );
			}
			return j;
		};
		c.joints.body = hang( name, root, name );
		for ( const j of joints ) c.joints[ j ] = hang( `${ name }__${ j }`, /^(eyes|ear)/.test( j ) ? c.joints.head : root, `${ name }__${ j }` );
		cast[ name ] = c;
		return c;
	}
	for ( const n of [ 'bob', 'coco', 'nickel' ] ) character( n, [ 'head', 'eyes', 'earl', 'earr', 'tail', 'arml', 'armr' ] );
	character( 'rex', [ 'head', 'eyes', 'earl', 'earr', 'tail' ] ).y = 1.75;
	character( 'mochi', [] ).y = 0.75;
	const rob = character( 'rob', [ 'head', 'legl', 'legr', 'arml', 'armr' ] );
	rob.root.visible = false;
	rob.walk = - 1;

	const loose = {};
	for ( const k of [ 'door', 'clock__hour', 'clock__minute', 'balloon0', 'balloon1', 'balloon2' ] ) {
		const m = node( 'mv_' + k );
		m.traverse( ( o ) => { if ( o.isMesh ) o.material = solid; } );
		loose[ k ] = m;
	}
	let doorGoal = 0, minutes = 0, minutesGoal = 0;

	// ---------------------------------------------------------------- things drawn on canvases
	const paint = ( w, h, draw ) => {
		const c = document.createElement( 'canvas' );
		c.width = w;
		c.height = h;
		const ctx = c.getContext( '2d' );
		const tex = new CanvasTexture( c );
		tex.colorSpace = SRGBColorSpace;
		tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
		const again = ( ...a ) => { ctx.clearRect( 0, 0, w, h ); draw( ctx, ...a ); tex.needsUpdate = true; };
		return { tex, again, w, h };
	};
	const roundRect = ( ctx, x, y, w, h ) => { ctx.beginPath(); ctx.rect( x, y, w, h ); };

	const boards = {};
	function board( name, x, w, draw ) {
		const p = paint( Math.round( w * 440 ), Math.round( 1.35 * 440 ), draw );
		const m = new Mesh( new PlaneGeometry( w, 1.35 ), new MeshBasicMaterial( { map: p.tex, transparent: true } ) );
		m.position.copy( at( x, 3.9 - 0.1, FZ + 2.175 ) );
		scene.add( m );
		boards[ name ] = { ...p, mesh: m, t: - 1, length: 1, at: - 1 };
	}
	const chalk = '#F4EBD8', amber = '#FFC247', soft = 'rgba(244,235,216,.62)';
	const line = ( ctx, x0, y0, x1, y1, k, colour = chalk, width = 5 ) => {
		if ( k <= 0 ) return;
		ctx.strokeStyle = colour;
		ctx.lineWidth = width;
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.moveTo( x0, y0 );
		ctx.lineTo( x0 + ( x1 - x0 ) * Math.min( 1, k ), y0 + ( y1 - y0 ) * Math.min( 1, k ) );
		ctx.stroke();
	};
	const type = ( ctx, text, x, y, k ) => ctx.fillText( text.slice( 0, Math.ceil( text.length * clamp01( k ) ) ), x, y );
	// Bob's board: one job becomes two
	board( 'bob', - 3.65, 2.5, ( ctx, t ) => {
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'left';
		ink( ctx, `700 62px ${ FONT }`, chalk );
		type( ctx, 'Lunch for 35', 60, 92, t / 0.8 );
		line( ctx, 60, 136, 440, 136, ( t - 0.7 ) * 3, amber, 6 );
		for ( const [ i, title, what ] of [ [ 0, 'Coco', 'Dish cards' ], [ 1, 'Nickel', 'How many?' ] ] ) {
			const u = t - 1.1 - i * 0.7, x = 90 + i * 500;
			line( ctx, 240, 150, x + 200, 258, u * 2.5, soft, 5 );
			if ( u > 0.35 ) {
				ctx.globalAlpha = clamp01( ( u - 0.35 ) * 4 );
				ctx.fillStyle = i ? '#17A398' : '#D8436B';
				roundRect( ctx, x, 272, 420, 220 );
				ctx.fill();
				ink( ctx, `700 60px ${ FONT }`, '#fff' );
				ctx.fillText( title, x + 34, 340 );
				ink( ctx, `600 46px ${ FONT }`, '#fff' );
				ctx.fillText( what, x + 34, 422 );
				ctx.globalAlpha = 1;
			}
		}
	} );
	// Coco's board: the menu, with one label missing. opt.menu 'next' is another week's, to try an instruction on
	const MENU = [ [ 'Cheese', 'vegetarian' ], [ 'BBQ Chicken', 'contains meat' ], [ 'Garden Veggie', 'vegetarian' ], [ 'Brooklyn Pepperoni', '' ] ];
	const NEXT = [ [ 'Margherita', 'vegetarian' ], [ 'Smoky Brisket', 'contains meat' ], [ 'Harvest', 'vegetarian' ], [ 'Chef\u2019s Special', '' ] ];
	const ROW = [ 170, 106 ]; // the first row's middle and the step to the next, in the board's pixels
	board( 'coco', 0.85, 1.9, ( ctx, t, { menu, marks = {}, scan = 0, stop } = {} ) => {
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'left';
		ink( ctx, `700 50px ${ FONT }`, chalk );
		ctx.fillText( menu === 'next' ? 'Next week\u2019s menu' : 'Menu', 44, 70 );
		const row = scan ? Math.floor( t / scan ) : - 1, at = stop ? Math.min( 3, row ) : row % 4;
		( menu === 'next' ? NEXT : MENU ).forEach( ( [ dish, label ], i ) => {
			const y = ROW[ 0 ] + i * ROW[ 1 ], here = at === i, mark = marks[ i ];
			if ( here || mark ) {
				ctx.fillStyle = mark === 'bad' ? 'rgba(255,90,80,.34)' : mark === 'ok' ? 'rgba(70,200,120,.3)' : 'rgba(255,194,71,.22)';
				roundRect( ctx, 26, y - 48, 784, 96 );
				ctx.fill();
			}
			ink( ctx, `600 40px ${ FONT }`, chalk );
			ctx.fillText( dish, 44, y );
			ctx.textAlign = 'right';
			ink( ctx, `600 34px ${ FONT }`, label ? mark ? chalk : soft : mark ? '#FFB3A8' : 'rgba(244,235,216,.35)' );
			ctx.fillText( label || ( mark ? 'no label!' : '. . .' ), 790, y );
			ctx.textAlign = 'left';
		} );
	} );
	// Nickel's board: the sum
	board( 'nickel', 5.0, 1.9, ( ctx, t ) => {
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'left';
		const rows = [ [ '9 vegetarian x 2 slices', soft ], [ '18 / 8 = 2.25, so 3', chalk ], [ '26 others x 2 slices', soft ], [ '52 / 8 = 6.5, so 7', chalk ], [ '10 pizzas', amber ] ];
		rows.forEach( ( [ s, c ], i ) => {
			ink( ctx, `${ i === 4 ? 700 : 600 } ${ i === 4 ? 64 : 46 }px ${ FONT }`, c );
			type( ctx, s.replace( / x /, ' \u00D7 ' ).replace( ' / ', ' \u00F7 ' ), 50, 76 + i * 108, ( t - i * 0.9 ) / 0.7 );
		} );
		line( ctx, 50, 458, 560, 458, ( t - 3.4 ) * 2.5, soft, 4 );
	} );

	// ---- the four tent cards on the table
	const CARDS = [];
	function drawCard( ctx, dish, label, state ) {
		ctx.fillStyle = '#FFFDF7';
		ctx.fillRect( 0, 0, 640, 440 );
		ctx.strokeStyle = state === 'wrong' ? '#C2281D' : state === 'ask' ? '#B87500' : state === 'ok' ? '#1E7A45' : '#D9A441';
		ctx.lineWidth = state ? 16 : 7;
		ctx.strokeRect( 18, 18, 604, 404 );
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ink( ctx, `800 70px ${ FONT }`, '#13233D' );
		const words = dish.split( ' ' );
		if ( words.length > 1 ) {
			ctx.fillText( words[ 0 ], 320, 112 );
			ctx.fillText( words.slice( 1 ).join( ' ' ), 320, 192 );
		} else ctx.fillText( dish, 320, 152 );
		const colour = label === 'Vegetarian' ? '#1E7A45' : label === 'Contains meat' ? '#A8332A' : '#8A5600';
		ctx.fillStyle = colour;
		roundRect( ctx, 70, 270, 500, 96 );
		ctx.fill();
		ink( ctx, `700 48px ${ FONT }`, '#fff' );
		ctx.fillText( label, 320, 320 );
		if ( state === 'ok' ) { // checked against the menu
			line( ctx, 540, 72, 562, 94, 1, '#1E7A45', 14 );
			line( ctx, 562, 94, 600, 44, 1, '#1E7A45', 14 );
		}
	}
	const tent = new BufferGeometry();
	{ // front and back leaf, meeting at the fold
		const w = 0.31, h = 0.4, d = 0.13;
		const v = [ - w, 0, d, w, 0, d, w, h, 0, - w, h, 0, w, 0, - d, - w, 0, - d, - w, h, 0, w, h, 0 ];
		tent.setAttribute( 'position', new BufferAttribute( new Float32Array( v ), 3 ) );
		tent.setAttribute( 'uv', new BufferAttribute( new Float32Array( [ 0, 0, 1, 0, 1, 1, 0, 1, 0.02, 0.98, 0.03, 0.98, 0.03, 0.99, 0.02, 0.99 ] ), 2 ) );
		tent.setIndex( [ 0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7 ] );
	}
	const blob = paint( 128, 128, ( ctx ) => {
		const g = ctx.createRadialGradient( 64, 64, 6, 64, 64, 62 );
		g.addColorStop( 0, 'rgba(40,20,10,.62)' );
		g.addColorStop( 1, 'rgba(40,20,10,0)' );
		ctx.fillStyle = g;
		ctx.fillRect( 0, 0, 128, 128 );
	} );
	blob.again();
	const KEEP_ALPHA = { blending: CustomBlending, blendSrc: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
	const shadowMaterial = new MeshBasicMaterial( { map: blob.tex, transparent: true, depthWrite: false, ...KEEP_ALPHA } );
	MENU.forEach( ( [ dish, label ], i ) => {
		const p = paint( 640, 440, drawCard );
		const m = new Mesh( tent, new MeshBasicMaterial( { map: p.tex, side: DoubleSide } ) );
		const x = 2.1 + ( i - 1.5 ) * 0.74, y = - 2.07 - 0.16 * Math.cos( ( i - 1.5 ) * 0.9 );
		m.position.copy( at( x, y, FZ + 0.795 ) );
		m.rotation.y = 0.08 - ( i - 1.5 ) * 0.06;
		m.scale.y = 0.001;
		m.visible = false;
		m.userData.card = i;
		const s = new Mesh( new PlaneGeometry( 0.95, 0.55 ), shadowMaterial );
		s.rotation.x = - Math.PI / 2;
		s.position.copy( at( x, y - 0.02, FZ + 0.793 ) );
		s.visible = false;
		scene.add( m, s );
		pickable.push( m );
		CARDS.push( { dish, label: label === 'contains meat' ? 'Contains meat' : 'Vegetarian', state: '', p, m, s, up: 0, goal: 0, wait: 0, hop: 0, y: m.position.y } );
	} );
	const redraw = ( c ) => c.p.again( c.dish, c.label, c.state );
	CARDS.forEach( redraw );

	// ---------------------------------------------------------------- paper planes, tokens, dust, shafts, steam
	const additive = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
	const spark = paint( 64, 64, ( ctx ) => {
		const g = ctx.createRadialGradient( 32, 32, 0, 32, 32, 32 );
		g.addColorStop( 0, 'rgba(255,236,190,1)' );
		g.addColorStop( 0.3, 'rgba(255,205,110,.55)' );
		g.addColorStop( 1, 'rgba(255,190,80,0)' );
		ctx.fillStyle = g;
		ctx.fillRect( 0, 0, 64, 64 );
	} );
	spark.again();
	const planeGeo = new BufferGeometry();
	planeGeo.setAttribute( 'position', new BufferAttribute( new Float32Array( [
		0, 0, 0.3, - 0.19, 0.05, - 0.2, 0, 0.03, - 0.2, 0, 0, 0.3, 0, 0.03, - 0.2, 0.19, 0.05, - 0.2, 0, 0, 0.3, 0, 0.03, - 0.2, 0, - 0.09, - 0.17,
	] ), 3 ) );
	planeGeo.setAttribute( 'color', new BufferAttribute( new Float32Array( [ 1, .97, .9, 1, .97, .9, 1, .97, .9, .86, .84, .8, .86, .84, .8, .86, .84, .8, .6, .58, .56, .6, .58, .56, .6, .58, .56 ] ), 3 ) );
	const planeMaterial = new MeshBasicMaterial( { vertexColors: true, side: DoubleSide } );
	const flights = [];
	const SPOTS = {
		slot: [ - 6.5, - 2.35, 1.3 ], list: [ - 3.72, - 1.25, 1.3 ], rex: [ - 4.75, - 2.35, 1.35 ], bob: [ - 3.45, 0.85, 1.35 ], coco: [ 0.75, 0.9, 1.35 ], nickel: [ 4.95, 0.9, 1.35 ],
		table: [ 2.1, - 1.85, 1.25 ], window: [ - 9.5, 0.4, 5.5 ], sky: [ 4, 12, 13 ],
	};
	function fly( from, to, { wait = 0, time = 1.25, lift = 1.5 } = {} ) {
		return new Promise( ( done ) => {
			if ( reduce() ) return done();
			const a = at( ...SPOTS[ from ] ), b = at( ...SPOTS[ to ] );
			const mid1 = a.clone().lerp( b, 0.3 ), mid2 = a.clone().lerp( b, 0.72 );
			mid1.y = Math.max( a.y, b.y ) + lift;
			mid2.y = Math.max( a.y, b.y ) + lift * 0.8;
			const m = new Mesh( planeGeo, planeMaterial );
			m.visible = false;
			scene.add( m );
			const trail = [];
			for ( let i = 0; i < 16; i ++ ) {
				const s = new Sprite( new SpriteMaterial( { map: spark.tex, ...additive, opacity: 0 } ) );
				scene.add( s );
				trail.push( s );
			}
			flights.push( { m, trail, curve: new CatmullRomCurve3( [ a, mid1, mid2, b ] ), t: - wait, time, done, ended: false } );
		} );
	}

	const tokens = [];
	function think( who, words ) {
		for ( const s of tokens ) s.goal = 0;
		if ( ! who ) return;
		const c = cast[ who ];
		words.forEach( ( word, i ) => {
			const hot = word === '?';
			const ctx0 = document.createElement( 'canvas' ).getContext( '2d' );
			ctx0.font = `700 44px ${ FONT }`;
			const w = Math.ceil( ctx0.measureText( word ).width ) + 52;
			const p = paint( w, 84, ( ctx ) => {
				ctx.fillStyle = hot ? '#C2281D' : 'rgba(11,24,48,.92)';
				ctx.fillRect( 3, 3, w - 6, 78 );
				ctx.strokeStyle = hot ? '#FFB3A8' : '#FFC247';
				ctx.lineWidth = 5;
				ctx.strokeRect( 3, 3, w - 6, 78 );
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ink( ctx, `700 44px ${ FONT }`, '#FFF6E2' );
				ctx.fillText( word, w / 2, 45 );
			} );
			p.again();
			const s = new Sprite( new SpriteMaterial( { map: p.tex, transparent: true, depthTest: false, opacity: 0, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } ) );
			s.renderOrder = 5;
			s.scale.set( 0.19 * w / 84, 0.19, 1 );
			scene.add( s );
			tokens.push( { s, w: s.scale.x, i, n: words.length, c, goal: 1, on: 0, wait: i * 0.09, tex: p.tex } );
		} );
	}

	// ---- the guest list Rex checks at the door: three columns, and black bars over the ones the visitor covers
	const COLS = [ [ 'Name', 44, 200 ], [ 'Diet', 226, 464 ], [ 'ID number', 492, 738 ] ];
	const sheet = { on: 0, goal: 0, cover: [ 0, 0, 0 ], want: [ 0, 0, 0 ], at: '' };
	sheet.p = paint( 780, 860, ( ctx ) => {
		ctx.fillStyle = '#FFFDF7';
		ctx.fillRect( 0, 0, 780, 860 );
		ctx.fillStyle = '#FFC247';
		ctx.fillRect( 0, 0, 780, 18 );
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'left';
		ink( ctx, `800 62px ${ FONT }`, '#13233D' );
		ctx.fillText( 'Guest list', 44, 88 );
		COLS.forEach( ( [ title, x ] ) => { ink( ctx, `700 44px ${ FONT }`, '#5A6474' ); ctx.fillText( title, x, 178 ); } );
		for ( let r = 0; r < 7; r ++ ) {
			const y = 254 + r * 80;
			line( ctx, 44, y - 40, 736, y - 40, 1, '#D8D4C8', 3 );
			if ( r === 6 ) { ink( ctx, `600 44px ${ FONT }`, '#5A6474' ); ctx.fillText( 'and 29 more', 44, y ); break; }
			ctx.strokeStyle = '#2B4A8C'; // a name nobody can read: the list is made up
			ctx.lineWidth = 6;
			ctx.beginPath();
			for ( let x = 0; x <= 96 + ( r * 37 ) % 52; x += 4 ) ctx.lineTo( 48 + x, y + 13 * Math.sin( x * 0.21 + r * 2 ) * Math.sin( x * 0.047 + r ) );
			ctx.stroke();
			const veg = r === 1 || r === 4;
			ink( ctx, `600 44px ${ FONT }`, veg ? '#1E7A45' : '#13233D' );
			ctx.fillText( veg ? 'Vegetarian' : 'Anything', 226, y );
			ink( ctx, `600 44px ${ FONT }`, '#13233D' );
			ctx.fillText( `${ 40 + ( r * 17 ) % 50 }\u2022 \u2022\u2022\u2022 \u2022${ ( r * 7 + 3 ) % 10 }`, 492, y );
		}
		sheet.cover.forEach( ( k, c ) => {
			ctx.fillStyle = '#10131C';
			for ( let r = 0; r < 6; r ++ ) {
				const u = clamp01( k * 2.2 - r * 0.2 );
				if ( u > 0 ) ctx.fillRect( COLS[ c ][ 1 ] - 10, 226 + r * 80, ( COLS[ c ][ 2 ] - COLS[ c ][ 1 ] + 12 ) * u, 56 );
			}
		} );
	} );
	sheet.m = new Mesh( new PlaneGeometry( 1.42, 1.42 * 860 / 780 ), new MeshBasicMaterial( { map: sheet.p.tex, transparent: true } ) );
	sheet.m.position.copy( at( - 3.72, - 1.2, 1.28 ) );
	sheet.m.rotation.set( - 0.1, 38 * Math.PI / 180, 0, 'YXZ' );
	sheet.m.visible = false;
	sheet.m.userData.sheet = true;
	scene.add( sheet.m );
	pickable.push( sheet.m );

	// ---- a glowing thread from a card up to its line on the menu, and a flag there that says what the menu says
	const threadMaterial = new MeshBasicMaterial( { color: '#FFC247' } );
	markGlow( threadMaterial );
	const thread = { m: null, t: 0, colour: new Color(), flag: null, done: null };
	const perPixel = () => 2 * Math.tan( camera.fov * Math.PI / 360 ) * now.d / height; // metres on one CSS pixel, near the target
	function label( lines, colour, back ) { // a sprite with one or two lines of text, h metres tall but never too small to read
		const ctx0 = document.createElement( 'canvas' ).getContext( '2d' ), sizes = lines.map( ( l, i ) => i === lines.length - 1 ? 700 : 600 );
		const w = Math.ceil( Math.max( ...lines.map( ( l, i ) => { ctx0.font = `${ sizes[ i ] } 44px ${ FONT }`; return ctx0.measureText( l ).width; } ) ) ) + 60, h = 30 + lines.length * 58;
		const p = paint( w, h, ( ctx ) => {
			ctx.fillStyle = back;
			ctx.fillRect( 0, 0, w, h );
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			lines.forEach( ( l, i ) => { ink( ctx, `${ sizes[ i ] } 44px ${ FONT }`, colour ); ctx.fillText( l, w / 2, 46 + i * 58 ); } );
		} );
		p.again();
		const s = new Sprite( new SpriteMaterial( { map: p.tex, transparent: true, depthTest: false, opacity: 0, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } ) );
		s.renderOrder = 6;
		scene.add( s );
		return { s, w, h, on: 0, goal: 1, tex: p.tex };
	}
	const drop = ( f ) => { if ( f ) { scene.remove( f.s ); f.s.material.dispose(); f.tex.dispose(); } };
	const showLabel = ( f, dt ) => {
		f.on += ( f.goal - f.on ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 9 ) );
		const k = Math.max( 0.0032, 13 / 44 * perPixel() ) * ( 0.7 + 0.3 * f.on ); // the words are at least 13 px tall
		f.s.scale.set( f.w * k, f.h * k, 1 );
		f.s.material.opacity = f.on;
	};
	function untrace() {
		if ( thread.m ) { scene.remove( thread.m ); thread.m.geometry.dispose(); thread.m = null; }
		drop( thread.flag );
		thread.flag = null;
		thread.done = null;
	}
	function trace( i, ok ) { // resolves when the thread has reached the menu
		untrace();
		const c = CARDS[ i ], b = boards.coco.mesh.position;
		const a = c.m.position.clone();
		a.y += 0.42;
		const end = new Vector3( b.x + 0.86, b.y + 0.675 - ( ROW[ 0 ] + i * ROW[ 1 ] ) / 440, b.z + 0.04 );
		const mid = a.clone().lerp( end, 0.45 );
		mid.y += 0.55;
		mid.x += 0.25;
		thread.m = new Mesh( new TubeGeometry( new CatmullRomCurve3( [ a, mid, end ] ), 48, 0.014, 6 ), threadMaterial );
		thread.m.geometry.setDrawRange( 0, 0 );
		scene.add( thread.m );
		thread.end = end;
		thread.t = 0;
		thread.ok = ok;
		threadMaterial.color.set( '#FFC247' );
		c.hop = 0.7;
		wake();
		return new Promise( ( done ) => {
			thread.done = () => {
				threadMaterial.color.set( ok ? '#4FD98A' : '#FF6A5C' );
				boards.coco.opt = { ...boards.coco.opt, scan: 0, marks: { ...boards.coco.opt?.marks, [ i ]: ok ? 'ok' : 'bad' } };
				boards.coco.at = - 1;
				boards.coco.t = Math.max( 0, boards.coco.t );
				thread.flag = label( [ MENU[ i ][ 1 ] || 'no label!' ], '#fff', ok ? '#1E7A45' : '#C2281D' );
				thread.flag.s.position.copy( end );
				thread.flag.s.position.y += 0.02;
				c.state = ok ? 'ok' : 'wrong';
				redraw( c );
				done();
			};
		} );
	}
	let bubble = null; // what a cat says out loud
	function speak( who, lines, tone ) {
		drop( bubble );
		bubble = null;
		if ( ! lines ) return wake();
		bubble = label( lines, tone === 'ask' ? '#13233D' : '#fff', tone === 'ask' ? '#FFC247' : '#C2281D' );
		bubble.who = who;
		wake();
	}

	const N = small ? 90 : 170;
	const dustAt = new Float32Array( N * 3 ), dustSeed = [];
	for ( let i = 0; i < N; i ++ ) dustSeed.push( [ - 6 + Math.random() * 12, - 3.6 + Math.random() * 7, 0.5 + Math.random() * 3, Math.random() * 6.28 ] );
	const dustGeo = new BufferGeometry();
	dustGeo.setAttribute( 'position', new BufferAttribute( dustAt, 3 ) );
	const dust = new Points( dustGeo, new ShaderMaterial( {
		uniforms: { map: { value: spark.tex }, k: { value: 0 }, size: { value: 1 } },
		vertexShader: 'uniform float size; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_PointSize = size / - p.z; }',
		fragmentShader: 'uniform sampler2D map; uniform float k; void main() { gl_FragColor = vec4( texture2D( map, gl_PointCoord ).rgb, texture2D( map, gl_PointCoord ).a * k ); }',
		...additive,
	} ) );
	dust.frustumCulled = false;
	scene.add( dust );

	const shaftMaterial = new ShaderMaterial( {
		uniforms: { k: { value: 0 } },
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
		fragmentShader: 'varying vec2 vUv; uniform float k; void main() { gl_FragColor = vec4( 1.0, 0.72, 0.42, k * pow( clamp( 1.0 - vUv.x, 0.0, 1.0 ), 1.4 ) * smoothstep( 0.0, 0.12, vUv.y ) * smoothstep( 1.0, 0.88, vUv.y ) ); }',
		side: DoubleSide, ...additive,
	} );
	for ( const [ y0, y1 ] of [ [ - 0.35, 0.95 ], [ 1.75, 3.05 ] ] ) { // the dawn's direction, from night.py
		for ( let i = 0; i < 5; i ++ ) {
			const y = y0 + ( y1 - y0 ) * ( i + 0.5 ) / 5, g = new BufferGeometry(), v = [];
			for ( const [ s, z ] of [ [ 0, 1.42 ], [ 0, 3.05 ], [ 1, 1.42 ], [ 1, 3.05 ] ] ) {
				const run = s ? ( z - FZ ) / 4.4 : 0;
				v.push( ...at( - 6.6 + 9 * run, y - 3.1 * run, z - 4.4 * run ).toArray() );
			}
			g.setAttribute( 'position', new BufferAttribute( new Float32Array( v ), 3 ) );
			g.setAttribute( 'uv', new BufferAttribute( new Float32Array( [ 0, 0, 0, 1, 1, 0, 1, 1 ] ), 2 ) );
			g.setIndex( [ 0, 2, 1, 1, 2, 3 ] );
			scene.add( new Mesh( g, shaftMaterial ) );
		}
	}
	const wisps = [];
	const mug = at( - 2.87, 1.3, FZ + 1.0 );
	for ( let i = 0; i < 5; i ++ ) {
		const s = new Sprite( new SpriteMaterial( { map: spark.tex, ...additive, color: '#C8D4F0', opacity: 0 } ) );
		scene.add( s );
		wisps.push( s );
	}
	const zed = paint( 96, 96, ( ctx ) => { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ink( ctx, `800 76px ${ FONT }`, '#DCE6FF' ); ctx.fillText( 'z', 48, 44 ); } );
	zed.again();
	const zeds = [ 0, 1, 2 ].map( () => {
		const s = new Sprite( new SpriteMaterial( { map: zed.tex, transparent: true, depthWrite: false, opacity: 0, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } ) );
		scene.add( s );
		return s;
	} );

	// ---------------------------------------------------------------- the camera
	let width = 1, height = 1, ratio = Math.min( window.devicePixelRatio || 1, 2 ), free = { x: 0, y: 0, w: 1, h: 1 };
	const goal = { ...SHOTS.wide, t: new Vector3( ...SHOTS.wide.t ) };
	const now = { t: goal.t.clone(), d: 0, tilt: goal.tilt, turn: goal.turn };
	const pointer = new Vector2(), drift = new Vector2();
	let shotName = 'wide', settle = 0;
	const v = new Vector3();
	function distanceFor( s ) {
		const tan = Math.tan( camera.fov * Math.PI / 360 ); // half the screen's height, one metre away
		return Math.max( s.h / 2 / ( tan * free.h / height ), s.w / 2 / ( tan * free.w / height ) );
	}
	function place( dt, clock ) {
		const k = reduce() ? 1 : 1 - Math.exp( - dt * 2.6 );
		now.t.lerp( goal.t, k );
		now.d += ( distanceFor( goal ) - now.d ) * k;
		now.tilt += ( goal.tilt - now.tilt ) * k;
		now.turn += ( goal.turn - now.turn ) * k;
		drift.lerp( pointer, 1 - Math.exp( - dt * 3 ) );
		const calm = reduce() ? 0 : 1;
		const tilt = ( now.tilt + calm * ( - drift.y * 1.6 + Math.sin( clock * 0.21 ) * 0.4 ) ) * Math.PI / 180;
		const turn = ( now.turn + calm * ( drift.x * 3.2 + Math.sin( clock * 0.13 ) * 0.8 ) ) * Math.PI / 180;
		const target = at( now.t.x, now.t.y, now.t.z );
		v.copy( at( Math.sin( turn ) * Math.sin( tilt ), - Math.cos( turn ) * Math.sin( tilt ), Math.cos( tilt ) ) );
		camera.position.copy( target ).addScaledVector( v, now.d );
		camera.lookAt( target );
		camera.near = Math.max( 0.5, now.d - 14 );
		camera.far = now.d + 40;
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		// move the subject into the part of the screen the card leaves free
		camera.projectionMatrix.elements[ 8 ] = - ( ( free.x + free.w / 2 ) / width * 2 - 1 );
		camera.projectionMatrix.elements[ 9 ] = ( ( free.y + free.h / 2 ) / height * 2 - 1 );
		camera.projectionMatrixInverse.copy( camera.projectionMatrix ).invert();
		camera.updateMatrixWorld();
	}

	// ---------------------------------------------------------------- how the characters behave
	const ease = ( o, key, to, k ) => { o[ key ] += ( to - o[ key ] ) * k; };
	function animate( c, clock, dt ) {
		const j = c.joints, t = clock + c.seed * 3, k = 1 - Math.exp( - dt * 7 ), slow = 1 - Math.exp( - dt * 3.2 );
		c.since += dt;
		const mood = c.mood, asleep = mood === 'sleep', sad = mood === 'sad', work = mood === 'work', glad = mood === 'glad';
		j.body.scale.set( 1 + 0.006 * Math.sin( t * 2 ), 1 + 0.014 * Math.sin( t * ( asleep ? 1.3 : 2 ) ), 1 + 0.012 * Math.sin( t * 2 ) );
		c.bounce = Math.max( 0, c.bounce - dt * 1.4 );
		c.root.position.y = pivot( c.name ).y + Math.abs( Math.sin( c.bounce * Math.PI * 3 ) ) * 0.12 * c.bounce;
		if ( c.name === 'mochi' ) {
			j.body.scale.y = 1 + 0.035 * Math.sin( t * 1.2 );
			return;
		}
		if ( c.name === 'rob' ) return walk( c, clock, dt, k );
		// the head: asleep it nods down, working it reads, otherwise it follows the visitor's pointer
		let pitch = 0.0, yaw = 0, roll = 0;
		if ( asleep ) { pitch = 0.4 + 0.03 * Math.sin( t * 1.3 ); roll = 0.13; }
		else if ( work ) { pitch = 0.13 + 0.03 * Math.sin( t * 6 ); yaw = 0.16 * Math.sin( t * 0.9 ); }
		else if ( sad ) { pitch = 0.27; roll = - 0.08; }
		else {
			pitch = - 0.03 + pointer.y * - 0.18 + 0.02 * Math.sin( t * 0.8 );
			yaw = pointer.x * 0.4 + 0.05 * Math.sin( t * 0.5 );
			roll = glad ? 0.09 * Math.sin( t * 5 ) * Math.exp( - c.since * 0.5 ) : 0.045 + 0.05 * Math.sin( t * 0.45 ); // a curious tilt
		}
		if ( c.gaze !== undefined && ! asleep ) yaw = c.gaze;
		ease( j.head.rotation, 'x', pitch, slow );
		ease( j.head.rotation, 'y', yaw, slow );
		ease( j.head.rotation, 'z', roll, slow );
		// eyes: blink now and then; shut when asleep; narrow when pleased
		c.blink -= dt;
		if ( c.blink < - 0.13 ) c.blink = 1.8 + Math.random() * 3.6;
		const open = asleep ? 0.07 : c.blink < 0 ? 0.08 : sad ? 0.86 : 1;
		ease( j.eyes.scale, 'y', open, 1 - Math.exp( - dt * 34 ) );
		// ears: a twitch now and then; flat when sorry
		c.ear -= dt;
		if ( c.ear < - 0.22 ) c.ear = 2 + Math.random() * 5;
		const twitch = c.ear < 0 && ! asleep ? Math.sin( c.ear * 40 ) * 0.22 : 0;
		const flat = sad ? 0.85 : asleep ? 0.25 : 0;
		ease( j.earl.rotation, 'z', - flat + twitch, k );
		ease( j.earr.rotation, 'z', flat, k );
		// tail
		const wag = c.name === 'rex' ? ( glad ? 0.5 * Math.sin( t * 16 ) : asleep ? 0 : 0.12 * Math.sin( t * 5 ) ) : ( sad ? 0.03 : asleep ? 0.04 : 0.14 ) * Math.sin( t * ( glad ? 6 : 1.7 ) );
		j.tail.rotation.z = wag;
		j.tail.rotation.y = wag * 0.6;
		if ( j.arml ) for ( const [ arm, ph ] of [ [ j.arml, 0 ], [ j.armr, 2.2 ] ] ) {
			const tap = work ? - 0.1 * Math.max( 0, Math.sin( t * 13 + ph ) ) * ( Math.sin( t * 1.1 ) > - 0.7 ? 1 : 0 ) : glad && c.since < 1.7 ? - 0.95 + 0.25 * Math.sin( t * 14 + ph ) : 0;
			ease( arm.rotation, 'x', tap, 1 - Math.exp( - dt * 26 ) );
		}
	}
	// me: in through the door, round the dog, to the table
	const path = new CatmullRomCurve3( [ [ - 8.7, - 2.4 ], [ - 7.2, - 2.42 ], [ - 6.1, - 2.6 ], [ - 5.0, - 3.05 ], [ - 3.4, - 2.95 ], [ - 1.5, - 2.35 ], [ - 0.75, - 2.2 ] ].map( ( [ x, y ] ) => at( x, y, FZ ) ) );
	const pathLength = path.getLength();
	function walk( c, clock, dt, k ) {
		if ( c.walk < 0 ) return;
		const was = c.walk;
		c.walk = reduce() ? 1 : Math.min( 1, c.walk + dt * 1.55 / pathLength );
		const moving = c.walk < 1 && was < 1;
		path.getPointAt( c.walk, c.root.position );
		const dir = path.getTangentAt( Math.min( 0.999, c.walk ) );
		const facing = moving ? Math.atan2( dir.x, dir.z ) : 0.75;
		c.root.rotation.y += ( facing - c.root.rotation.y ) * ( reduce() ? 1 : k * 0.7 );
		const stride = c.walk * pathLength * 4.6, a = moving ? 1 : 0;
		ease( c.joints.legl.rotation, 'x', a * 0.55 * Math.sin( stride ), k * 1.4 );
		ease( c.joints.legr.rotation, 'x', - a * 0.55 * Math.sin( stride ), k * 1.4 );
		ease( c.joints.arml.rotation, 'x', - a * 0.4 * Math.sin( stride ), k * 1.4 );
		const waving = c.walk >= 1 && c.wave > 0;
		if ( c.walk >= 1 ) c.wave -= dt;
		ease( c.joints.armr.rotation, 'x', moving ? 0.4 * Math.sin( stride ) : 0, k * 1.4 );
		ease( c.joints.armr.rotation, 'z', waving ? - 2.5 + 0.3 * Math.sin( clock * 9 ) : 0, k );
		c.root.position.y = FZ + a * 0.035 * Math.abs( Math.sin( stride ) );
		ease( c.joints.head.rotation, 'y', moving ? 0 : pointer.x * 0.3, k );
		if ( was < 1 && c.walk >= 1 ) c.arrived?.();
	}

	// ---------------------------------------------------------------- each frame
	const tint = new Color(), nightPane = new Color( '#1B2C5C' ), dawnPane = new Color( '#FFD9B0' ), nightRim = new Color( '#6F8FE8' ), dawnRim = new Color( '#FFC79A' );
	const nightSky = new Color( '#5F7CD6' ), daySky = new Color( '#FFE9D6' ), nightGround = new Color( '#2A2130' ), dayGround = new Color( '#A8694A' );
	let clock = 0, last = 0, raf = 0, dead = false, frames = 0, spent = 0, slowRuns = 0;
	function frame( time ) {
		raf = 0;
		if ( dead ) return;
		const raw = ( time - last ) / 1000;
		const dt = Math.min( 0.05, Math.max( 0, raw ) );
		last = time;
		if ( ! reduce() ) clock += dt;
		// drop resolution a step at a time if the device can't keep up
		if ( raw < 0.25 ) { frames ++; spent += raw; }
		if ( frames >= 45 ) {
			if ( spent / frames > 1 / 40 && ++ slowRuns >= 2 ) {
				if ( post.lens ) post.lens = false;
				else if ( ratio > 1 ) { ratio = Math.max( 1, ratio - 0.35 ); resize(); }
				slowRuns = 0;
			}
			frames = spent = 0;
		}
		LAMPS.forEach( ( name, i ) => {
			const l = lamps[ name ];
			l.now += reduce() ? l.goal - l.now : Math.sign( l.goal - l.now ) * Math.min( Math.abs( l.goal - l.now ), dt * l.speed );
			const w = name === 'dawn' ? smooth( l.now ) : l.now;
			weights[ i ] = seen( i, reduce() ? 9 : dt ) * w * meta.scales[ name ] * ( name === 'moon' ? 1.9 : name === 'dawn' ? 1.0 : name === 'table' ? 1.0 : 1.15 );
			if ( bulbs[ name ] ) bulbs[ name ].intensity = w * bulbs[ name ].userData.full;
			if ( glows[ name ] && name !== 'moon' ) glows[ name ].color.setScalar( 0.12 + 1.5 * w );
		} );
		const d = smooth( day() ), m = lamps.moon.now;
		glows.moon.color.setScalar( 0.2 + 1.2 * m );
		glows.city.color.setScalar( 0.07 + 1.0 * clamp01( 1 - d * 1.5 ) );
		glows.cityb.color.setScalar( 0.07 + 1.0 * clamp01( 1.5 - d * 1.6 ) );
		glows.pane.color.copy( nightPane ).lerp( dawnPane, d );
		const lampsOn = ( lamps.rex.now + lamps.bob.now + lamps.coco.now + lamps.nickel.now + lamps.table.now ) / 5;
		shared.probeMix.value.set( ( 0.12 + 0.88 * lampsOn ) * ( 1 - d ), d );
		rim.value.copy( nightRim ).lerp( dawnRim, d ).multiplyScalar( 0.5 + 0.25 * d );
		hemi.color.copy( nightSky ).lerp( daySky, d );
		hemi.groundColor.copy( nightGround ).lerp( dayGround, d );
		hemi.intensity = 0.42 + 1.25 * d;
		moonlight.intensity = 0.75 * m;
		sun.intensity = 2.3 * d;
		front.intensity = 0.95 * d;
		sky.material.uniforms.day.value = d;
		sky.material.uniforms.time.value = clock;
		sky.material.uniforms.aspect.value = width / height;
		sky.material.uniforms.pan.value.set( now.turn * 0.02, now.tilt * 0.01 );
		shaftMaterial.uniforms.k.value = 0.085 * d * ( 1 + 0.15 * Math.sin( clock * 0.7 ) );
		for ( const [ name, b ] of Object.entries( boards ) ) {
			b.mesh.material.color.setScalar( 0.16 + 0.95 * lamps[ name ].now * ( 1 - 0.3 * d ) + 0.5 * d );
			if ( b.t < 0 ) continue;
			b.t += reduce() ? 99 : dt;
			const step = Math.floor( b.t * 24 );
			if ( step !== b.at && ( b.t < b.length || b.loop || b.at < 0 ) ) { b.at = step; b.again( reduce() ? 98.9 : b.t, b.opt ); }
		}
		for ( const c of Object.values( cast ) ) if ( c.root.visible ) animate( c, clock, reduce() ? 1 : dt );
		// door, clock, balloons
		ease( loose.door.rotation, 'y', doorGoal, reduce() ? 1 : 1 - Math.exp( - dt * 3.5 ) );
		minutes += ( minutesGoal - minutes ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 2.2 ) );
		loose.clock__hour.rotation.z = - minutes / 720 * Math.PI * 2;
		loose.clock__minute.rotation.z = - minutes / 60 * Math.PI * 2;
		for ( let i = 0; i < 3; i ++ ) {
			loose[ 'balloon' + i ].rotation.z = 0.035 * Math.sin( clock * 0.8 + i * 2 );
			loose[ 'balloon' + i ].rotation.x = 0.025 * Math.sin( clock * 0.63 + i );
		}
		// the cards
		const shine = 0.14 + 0.2 * m + 0.86 * lamps.table.now * ( 1 - 0.5 * d ) + 0.62 * d;
		for ( const c of CARDS ) {
			c.wait -= reduce() ? 9 : dt; // with reduced motion few frames are drawn: no waiting in turn
			if ( c.wait <= 0 ) c.up += ( c.goal - c.up ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 9 ) );
			c.hop = Math.max( 0, c.hop - dt * 1.7 );
			c.m.visible = c.s.visible = c.up > 0.02;
			const over = c.over ? 0.05 : 0;
			c.lift = ( c.lift || 0 ) + ( over - ( c.lift || 0 ) ) * ( 1 - Math.exp( - dt * 14 ) );
			c.m.scale.set( 1, Math.max( 0.001, c.up ), 1 );
			c.m.position.y = c.y + c.lift + 0.2 * Math.sin( c.hop * Math.PI );
			c.m.material.color.setRGB( shine, shine * 0.965, shine * 0.9 );
		}
		shadowMaterial.opacity = 0.35 + 0.5 * lamps.table.now;
		// paper planes
		for ( const f of flights ) {
			f.t += dt / f.time;
			const u = smooth( clamp01( f.t ) );
			f.m.visible = f.t > 0 && f.t < 1;
			if ( f.m.visible ) {
				f.curve.getPointAt( u, f.m.position );
				f.m.lookAt( v.copy( f.curve.getPointAt( Math.min( 1, u + 0.02 ) ) ) );
				f.m.rotateZ( Math.sin( f.t * 9 ) * 0.25 );
			}
			f.trail.forEach( ( s, i ) => {
				const back = f.t - i * 0.028;
				const on = back > 0 && back < 1;
				if ( on ) f.curve.getPointAt( smooth( back ), s.position );
				s.material.opacity = on ? ( 1 - i / 16 ) * 0.8 : 0;
				s.scale.setScalar( 0.2 * ( 1 - i / 22 ) );
			} );
			if ( f.t >= 1 && ! f.ended ) { f.ended = true; f.done(); }
		}
		for ( let i = flights.length - 1; i >= 0; i -- ) if ( flights[ i ].t > 1.5 ) {
			scene.remove( flights[ i ].m, ...flights[ i ].trail );
			flights[ i ].trail.forEach( ( s ) => s.material.dispose() );
			flights.splice( i, 1 );
		}
		// the guest list, the thread and what a cat says
		sheet.on += ( sheet.goal - sheet.on ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 6 ) );
		sheet.m.visible = sheet.on > 0.02;
		if ( sheet.m.visible ) {
			sheet.cover = sheet.cover.map( ( k, i ) => k + Math.sign( sheet.want[ i ] - k ) * Math.min( Math.abs( sheet.want[ i ] - k ), reduce() ? 1 : dt * 2.4 ) );
			const key = sheet.cover.map( ( k ) => k.toFixed( 2 ) ).join();
			if ( key !== sheet.at ) { sheet.at = key; sheet.p.again(); }
			sheet.m.scale.setScalar( 0.4 + 0.6 * sheet.on );
			sheet.m.material.opacity = Math.min( 1, sheet.on * 1.4 );
			sheet.m.material.color.setScalar( 0.3 + 0.66 * lamps.rex.now );
			sheet.m.position.y = 1.28 + ( reduce() ? 0 : 0.018 * Math.sin( clock * 1.1 ) ) - ( 1 - sheet.on ) * 0.4;
			sheet.m.rotation.z = reduce() ? 0 : 0.012 * Math.sin( clock * 0.9 );
		}
		if ( thread.m ) {
			thread.t = reduce() ? 1 : Math.min( 1, thread.t + dt / 0.75 );
			thread.m.geometry.setDrawRange( 0, Math.floor( 48 * smooth( thread.t ) ) * 36 );
			if ( thread.t >= 1 && thread.done ) { const d2 = thread.done; thread.done = null; d2(); }
			if ( thread.flag ) showLabel( thread.flag, dt );
		}
		if ( bubble ) {
			showLabel( bubble, dt );
			const c = cast[ bubble.who ];
			bubble.s.position.copy( c.root.position );
			bubble.s.position.y += c.y + 0.02 + ( reduce() ? 0 : 0.015 * Math.sin( clock * 1.6 ) );
			bubble.s.position.x += 0.5 + bubble.s.scale.x / 2;
			bubble.s.position.z += 0.3;
		}
		// the words in a character's head
		for ( let i = tokens.length - 1; i >= 0; i -- ) {
			const q = tokens[ i ];
			q.wait -= dt;
			if ( q.wait < 0 || reduce() ) q.on += ( q.goal - q.on ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 5 ) );
			// in pairs, top to bottom: the left word beside the head, and what goes with it on the right
			const side = q.i % 2 ? 1 : - 1, line = Math.floor( q.i / 2 ), lines = Math.ceil( q.n / 2 );
			const beat = reduce() ? 0 : Math.max( 0, 1 - Math.abs( ( clock * 0.7 ) % lines - line - 0.5 ) * 2 ); // each pair in turn
			const size = ( 0.94 + 0.1 * beat ) * ( 0.5 + 0.5 * q.on );
			q.s.position.set( side * ( ( q.c.name === 'rex' ? 0.72 : 0.58 ) + q.w / 2 ), 0, 0 ).applyAxisAngle( v.set( 0, 1, 0 ), now.turn * Math.PI / 180 );
			q.s.position.add( q.c.root.position );
			q.s.position.y = q.c.root.position.y + q.c.y + 0.03 - line * 0.235 + ( reduce() ? 0 : 0.012 * Math.sin( clock * 1.3 + q.i ) ) - ( 1 - q.on ) * 0.3;
			q.s.scale.set( q.w * size, 0.19 * size, 1 );
			q.s.material.opacity = q.on * ( 0.8 + 0.2 * beat );
			if ( q.goal === 0 && q.on < 0.02 ) { scene.remove( q.s ); q.s.material.dispose(); q.tex.dispose(); tokens.splice( i, 1 ); }
		}
		// dust, steam and snores
		dust.material.uniforms.k.value = 0.1 + 0.5 * d;
		dust.material.uniforms.size.value = 0.05 * height * ratio / Math.tan( camera.fov * Math.PI / 360 ) * 0.5;
		dustSeed.forEach( ( [ x, y, z, p ], i ) => {
			dustAt[ i * 3 ] = x + 0.5 * Math.sin( clock * 0.11 + p );
			dustAt[ i * 3 + 1 ] = z + 0.35 * Math.sin( clock * 0.17 + p * 2 );
			dustAt[ i * 3 + 2 ] = - y + 0.4 * Math.cos( clock * 0.13 + p );
		} );
		dustGeo.attributes.position.needsUpdate = true;
		wisps.forEach( ( s, i ) => {
			const u = ( clock * 0.28 + i / 5 ) % 1;
			s.position.set( mug.x + 0.03 * Math.sin( u * 7 + i ), mug.y + u * 0.42, mug.z );
			s.scale.setScalar( 0.07 + 0.14 * u );
			s.material.opacity = 0.16 * Math.sin( u * Math.PI ) * ( 0.3 + lamps.bob.now );
		} );
		zeds.forEach( ( s, i ) => {
			const u = ( clock * 0.2 + i / 3 ) % 1;
			s.position.copy( at( 5.37 + u * 0.35 + 0.05 * Math.sin( u * 9 ), - 2.95, 1.0 + u * 0.85 ) );
			s.scale.setScalar( 0.1 + 0.14 * u );
			s.material.opacity = reduce() ? 0 : 0.8 * Math.sin( u * Math.PI );
		} );
		place( dt, clock );
		post.render( scene, camera, 1 - ( free.y + free.h / 2 ) / height, shotName === 'check' || shotName === 'list' ? 0.12 : shotName === 'wide' || shotName === 'morning' ? 0.45 : 0.75 );
		onFrame?.();
		if ( ! reduce() || settle -- > 0 ) raf = requestAnimationFrame( frame );
	}
	let ready = false; // nothing is drawn until its programs are compiled, so the first frame doesn't freeze the page
	function wake() {
		settle = 6;
		if ( ready && ! raf && ! dead ) { last = performance.now(); raf = requestAnimationFrame( frame ); }
	}
	function resize() {
		const r = canvas.getBoundingClientRect();
		width = Math.max( 1, r.width );
		height = Math.max( 1, r.height );
		renderer.setPixelRatio( ratio );
		renderer.setSize( width, height, false );
		const s = renderer.getDrawingBufferSize( new Vector2() );
		post.setSize( s.x, s.y );
		wake();
	}

	// ---------------------------------------------------------------- pointing and picking
	const ray = new Raycaster(), spot = new Vector2();
	function under( e ) {
		const r = canvas.getBoundingClientRect();
		spot.set( ( e.clientX - r.left ) / r.width * 2 - 1, - ( ( e.clientY - r.top ) / r.height * 2 - 1 ) );
		ray.setFromCamera( spot, camera );
		const hit = ray.intersectObjects( pickable.filter( ( o ) => o.visible && ! ( o.userData.who === 'rob' ) ), false )[ 0 ];
		if ( hit?.object.userData.sheet ) { const col = COLS.findIndex( ( [ , a, b ] ) => hit.uv.x * 780 > a - 24 && hit.uv.x * 780 < b + 12 ); return col < 0 ? undefined : { col }; }
		return hit && ( hit.object.userData.card !== undefined ? { card: hit.object.userData.card } : { who: hit.object.userData.who } );
	}
	let downAt = null;
	canvas.addEventListener( 'pointermove', ( e ) => {
		const r = canvas.getBoundingClientRect();
		if ( e.pointerType === 'mouse' ) {
			pointer.set( ( e.clientX - r.left ) / r.width * 2 - 1, - ( ( e.clientY - r.top ) / r.height * 2 - 1 ) );
			const h = under( e );
			CARDS.forEach( ( c, i ) => { c.over = h?.card === i; } );
			canvas.classList.toggle( 'can-pick', !! h );
		}
		wake();
	} );
	canvas.addEventListener( 'pointerdown', ( e ) => { downAt = [ e.clientX, e.clientY ]; } );
	canvas.addEventListener( 'pointerup', ( e ) => {
		if ( ! downAt || Math.hypot( e.clientX - downAt[ 0 ], e.clientY - downAt[ 1 ] ) > 8 ) return;
		const h = under( e );
		if ( h ) onPick( h );
	} );

	lamps.moon.now = lamps.moon.goal = 1;
	resize();
	now.d = distanceFor( goal ) * 1.25;
	try { await post.prepare( scene, camera ); } catch ( e ) { /* compiled on first draw instead */ }
	ready = true;
	wake();
	const sharp = sharper( renderer, wake );
	document.addEventListener( 'visibilitychange', () => { if ( ! document.hidden ) wake(); } );
	canvas.addEventListener( 'webglcontextlost', () => { dead = true; canvas.dispatchEvent( new Event( 'night-lost', { bubbles: true } ) ); } );

	return {
		resize, wake,
		// the part of the canvas the card leaves free, in CSS pixels
		setFree( box ) { const first = free.w === 1; free = box; if ( first ) now.d = distanceFor( goal ) * ( reduce() ? 1 : 1.3 ); wake(); },
		shot( name ) {
			const s = width < 700 ? { ...SHOTS[ name ], ...SHOTS[ name ].phone } : SHOTS[ name ];
			shotName = name;
			goal.t = new Vector3( ...s.t );
			Object.assign( goal, { w: s.w, h: s.h, tilt: s.tilt, turn: s.turn } );
			wake();
		},
		lamp( name, on, speed = 3 ) { lamps[ name ].goal = on; lamps[ name ].speed = speed; if ( name === 'dawn' && on ) morning(); wake(); },
		sun: morning, // resolves once the daylight has arrived
		mood( name, mood ) {
			const c = cast[ name ];
			if ( c.mood !== mood ) { c.mood = mood; c.since = 0; }
			if ( mood === 'glad' ) c.bounce = 1;
			wake();
		},
		gaze( name, yaw ) { cast[ name ].gaze = yaw; wake(); },
		board( name, { loop = false, length = 6, ...opt } = {} ) { Object.assign( boards[ name ], { t: 0, at: - 1, opt, loop, length } ); wake(); },
		clearBoards() { for ( const b of Object.values( boards ) ) { b.t = - 1; b.opt = undefined; b.tex.image.getContext( '2d' ).clearRect( 0, 0, b.w, b.h ); b.tex.needsUpdate = true; } wake(); },
		time( m ) { minutesGoal = m; if ( ! minutes ) minutes = m; wake(); },
		fly, think, trace, untrace, speak,
		list( on, covered = [ 0, 0, 0 ] ) { sheet.goal = on ? 1 : 0; if ( on ) sheet.want = [ ...covered ]; wake(); },
		cover( col, on ) { sheet.want[ col ] = on ? 1 : 0; wake(); },
		cards( up ) { CARDS.forEach( ( c, i ) => { c.goal = up ? 1 : 0; c.wait = up ? i * 0.16 : 0; } ); wake(); },
		card( i, { label, state, hop } ) { const c = CARDS[ i ]; if ( label ) c.label = label; if ( state !== undefined ) c.state = state; if ( hop ) c.hop = 1; redraw( c ); wake(); },
		door( open ) { doorGoal = open ? 1.5 : 0; wake(); },
		arrive() {
			return new Promise( ( done ) => { Object.assign( rob, { walk: 0, wave: 3.2, arrived: done } ); rob.root.visible = true; wake(); } );
		},
		leave() { rob.root.visible = false; rob.walk = - 1; wake(); },
		// where a character's name tag goes, in CSS pixels
		tag( name ) {
			const c = cast[ name ];
			v.copy( c.root.position );
			v.y += c.y + ( name === 'coco' ? 0.42 : 0.14 );
			v.project( camera );
			return [ ( v.x * 0.5 + 0.5 ) * width, ( - v.y * 0.5 + 0.5 ) * height ];
		},
		stats: () => ( { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio } ),
	};
}
