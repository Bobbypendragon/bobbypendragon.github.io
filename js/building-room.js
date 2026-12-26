// The Projects building: a small brick house at night where every lit window is a project.
// js/building.js runs the page and calls this. Surfaces and fur come from js/night-kit.js, as in the playable rooms.
import {
	BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
	PointLight, Points, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from './vendor/three/three.module.js';
import { at, createSurfaces, loadRoom, smooth } from './night-kit.js?v=9457da8b';
import { createPost, markGlow } from './post.js?v=9457da8b';
import { createActs } from './building-acts.js?v=9457da8b';

const LAMPS = [ 'moon', 'rooms', 'street', 'dawn' ];
const GAIN = { moon: 1.5, rooms: 1.35, street: 1.25, dawn: 0.85 };
const CAST = { bob: 'virtual-office', nickel: 'virtual-office', coco: 'event-planner', luna: 'relationship-desk', maple: 'atlas', pepper: 'micro-credential-pricing', olive: 'event-operations', biscuit: 'clarke-prize', rex: '', mochi: '', otis: 'workshop', kit: 'workshop', kit2: 'workshop', kit3: 'workshop' };
const COPY = { kit2: [ 'kit', 0.72 ], kit3: [ 'kit', 1.44 ] }; // the same animal again, further along

export async function createBuilding( canvas, { model, reduce, small, slugs, onFrame, light } ) {
	const renderer = new WebGLRenderer( { canvas, antialias: false, powerPreference: 'high-performance' } );
	renderer.outputColorSpace = SRGBColorSpace;
	// sunset and moonlight are never both needed at first: the other one follows, on a phone only if someone pulls the lamp
	const { meta, gltf, maps, detail, probeNight, probeDawn, late, sharper } = await loadRoom( model, { lamps: LAMPS, later: [ light ? 'moon' : 'dawn' ] } );
	const names = Object.keys( meta.rooms );
	const mid = ( s ) => { const [ x0, x1, z0, z1 ] = meta.rooms[ s ]; return [ ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, x1 - x0, z1 - z0 ]; };
	const boxes = names.map( ( s ) => { const [ x0, x1, z0, z1 ] = meta.rooms[ s ]; return [ at( x0 - 0.2, meta.depth + 0.12, z0 - 0.06 ), at( x1 + 0.2, 0.0, z1 + 0.22 ), at( ( x0 + x1 ) / 2, 0.8, z1 - 0.2 ) ]; } );
	const surfaces = createSurfaces( {
		renderer, meta, maps, lamps: LAMPS, detail, probeNight, probeDawn, small, zones: { lamp: 'rooms', boxes }, box: { lo: [ - 20, 0, - 3 ], hi: [ 20, 14, 12 ], x: 0, z: 0 },
	} ), { shared, weights, seen: arrived, zone, roomMaterial, rim, solid, growFur, glint } = surfaces;
	const scene = new Scene();
	const camera = new PerspectiveCamera( 22, 1, 1, 120 );
	const post = createPost( renderer, { samples: small ? 2 : 4, film: true } );
	const node = ( name ) => gltf.scene.getObjectByName( name );
	const dress = ( name, material ) => { const o = node( name ); o?.traverse( ( m ) => { if ( m.isMesh ) m.material = material; } ); return o; };
	scene.add( gltf.scene );
	dress( 'room', roomMaterial );
	const glows = {};
	for ( const k of [ ...names, 'street', 'sign', 'pane' ] ) { glows[ k ] = new MeshBasicMaterial( { vertexColors: true } ); markGlow( glows[ k ] ); dress( 'glow_' + k, glows[ k ] ); }

	// ---------------------------------------------------------------- the sky
	const sky = new Mesh( new PlaneGeometry( 2, 2 ), new ShaderMaterial( {
		depthWrite: false, depthTest: false, uniforms: { day: { value: 0 }, shift: { value: 0 } },
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.9999, 1.0 ); }',
		fragmentShader: `varying vec2 vUv; uniform float day, shift;
			void main() { float h = clamp( vUv.y + shift, 0.0, 1.0 );
				vec3 night = mix( vec3( 0.035, 0.06, 0.17 ), vec3( 0.007, 0.012, 0.05 ), smoothstep( 0.1, 1.0, h ) );
				vec3 dusk = mix( vec3( 0.95, 0.42, 0.22 ), mix( vec3( 0.62, 0.32, 0.42 ), vec3( 0.16, 0.2, 0.46 ), smoothstep( 0.45, 1.0, h ) ), smoothstep( 0.12, 0.6, h ) );
				gl_FragColor = vec4( mix( night, dusk, day ), 1.0 );
			}`,
	} ) );
	sky.frustumCulled = false;
	sky.renderOrder = - 10;
	scene.add( sky );
	const seed = ( i ) => { const v = Math.sin( i * 127.1 ) * 43758.5; return v - Math.floor( v ); };
	const S = 260, spots = new Float32Array( S * 3 ), sizes = new Float32Array( S );
	for ( let i = 0; i < S; i ++ ) {
		const p = at( - 34 + 68 * seed( i ), 32, 6 + 26 * seed( i + 900 ) );
		p.toArray( spots, i * 3 );
		sizes[ i ] = 0.6 + 2.2 * seed( i + 1800 ) ** 4;
	}
	const starGeo = new BufferGeometry();
	starGeo.setAttribute( 'position', new BufferAttribute( spots, 3 ) );
	starGeo.setAttribute( 'size', new BufferAttribute( sizes, 1 ) );
	const stars = new Points( starGeo, new ShaderMaterial( {
		transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, dpr: { value: 1 }, up: { value: 1 } },
		vertexShader: 'attribute float size; varying float vS; uniform float dpr; void main() { vS = size; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_PointSize = ( 1.4 + size * 1.3 ) * dpr; }',
		fragmentShader: 'varying float vS; uniform float t, up; void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( vec3( 0.86, 0.91, 1.0 ), smoothstep( 0.5, 0.05, d ) * up * ( 0.55 + 0.45 * sin( t * ( 0.6 + vS ) + vS * 40.0 ) ) ); }',
	} ) );
	stars.frustumCulled = false;
	scene.add( stars );
	const moon = new Mesh( new PlaneGeometry( 9, 9 ), new ShaderMaterial( {
		transparent: true, depthWrite: false, uniforms: { up: { value: 1 } },
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
		fragmentShader: `varying vec2 vUv; uniform float up; void main() { float d = length( vUv ), disc = smoothstep( 0.262, 0.25, d );
			float seas = 0.5 + 0.5 * sin( vUv.x * 17.0 + 2.0 * sin( vUv.y * 13.0 ) ) * sin( vUv.y * 15.0 + 1.0 );
			vec3 c = mix( vec3( 1.0, 0.95, 0.82 ), vec3( 0.86, 0.82, 0.76 ), seas * 0.55 );
			gl_FragColor = vec4( mix( vec3( 0.5, 0.62, 1.0 ), c, disc ), max( disc, 0.34 * pow( max( 0.0, 1.0 - d ), 3.0 ) ) * up ); }`,
	} ) );
	moon.position.copy( at( - 12.6, 24, 15.2 ) );
	scene.add( moon );

	// ---------------------------------------------------------------- light for the animals (the building's own is baked)
	const hemi = new HemisphereLight( '#7F98E8', '#4A3330', 0.6 );
	const moonlight = new DirectionalLight( '#8FA9F0', 0.7 );
	moonlight.position.set( 5, 10, 7 );
	const sun = new DirectionalLight( '#FFB078', 0 );
	sun.position.set( - 7, 5, 8 );
	scene.add( hemi, moonlight, sun );
	const inside = names.map( ( s ) => {
		const [ x, , w ] = mid( s ), l = new PointLight( '#FFCE9A', 0, w * 0.5 + 2.4, 1.2 );
		l.position.copy( at( x, 0.15, meta.rooms[ s ][ 3 ] - 0.35 ) );
		scene.add( l );
		return l;
	} );
	const porch = new PointLight( '#FFC48A', 0, 5, 1.3 );
	porch.position.copy( at( 1.6, - 2.3, 2.6 ) );
	scene.add( porch );

	// ---------------------------------------------------------------- the animals
	const cast = {};
	for ( const who of Object.keys( CAST ).reverse() ) { // copies before the animal they are copied from
		const [ from, along ] = COPY[ who ] || [ who, 0 ];
		if ( ! meta.pivots[ from ] ) continue;
		const pivot = ( k ) => at( ...meta.pivots[ k ] ).add( new Vector3( along, 0, 0 ) );
		const c = cast[ who ] = { room: CAST[ who ], root: new Group(), j: {}, coats: [], blink: 1 + Math.random() * 4, ear: 2 + Math.random() * 5, seed: Math.random() * 9, glad: 0 };
		c.root.position.copy( pivot( from ) );
		c.root.rotation.y = meta.heading[ from ] || 0;
		scene.add( c.root );
		c.root.updateMatrixWorld( true );
		for ( const part of [ '', 'head', 'eyes', 'earl', 'earr', 'tail', 'arml', 'armr' ] ) {
			const name = from + ( part && '__' + part );
			if ( ! meta.pivots[ name ] ) continue;
			const j = new Group();
			scene.add( j );
			j.position.copy( pivot( name ) );
			j.rotation.y = c.root.rotation.y;
			j.updateMatrixWorld( true );
			( /^(eyes|ear)/.test( part ) ? c.j.head : c.root ).attach( j );
			for ( const prefix of [ 'mv_', 'fu_', 'mg_' ] ) {
				const own = node( prefix + name ), m = own && along ? own.clone() : own, parts = [];
				if ( m && along ) { m.position.x += along; scene.add( m ); m.updateMatrixWorld( true ); }
				m?.traverse( ( o ) => { if ( o.isMesh ) parts.push( o ); } );
				for ( const o of parts ) { o.material = prefix === 'mg_' ? glint : solid; if ( prefix === 'fu_' ) c.coats.push( growFur( o ) ); }
				if ( m ) j.attach( m );
			}
			c.j[ part || 'body' ] = j;
		}
	}
	const acts = createActs( { scene, meta, node, solid, small } );
	const ease = ( o, k, to, by ) => { o[ k ] += ( to - o[ k ] ) * by; };
	function live( c, t, dt, awake ) {
		const { j } = c, slow = 1 - Math.exp( - dt * 3.2 ), fast = 1 - Math.exp( - dt * 34 ), s = c.seed;
		j.body.scale.y = 1 + 0.014 * Math.sin( t * 1.9 + s );
		if ( ! j.head ) return;
		c.glad += ( ( awake ? 1 : 0 ) - c.glad ) * ( 1 - Math.exp( - dt * 5 ) );
		ease( j.head.rotation, 'x', 0.05 - pointer.y * 0.12 * c.glad + 0.03 * Math.sin( t * 0.7 + s ), slow );
		ease( j.head.rotation, 'y', awake ? pointer.x * 0.3 : 0.22 * Math.sin( t * 0.31 + s * 3 ), slow );
		ease( j.head.rotation, 'z', 0.05 * Math.sin( t * 0.45 + s ) + c.glad * 0.09 * Math.sin( t * 3.2 ), slow );
		c.blink -= dt;
		if ( c.blink < - 0.13 ) c.blink = 1.8 + Math.random() * 3.6;
		if ( j.eyes ) ease( j.eyes.scale, 'y', c.blink < 0 ? 0.08 : 1, fast );
		c.ear -= dt;
		if ( c.ear < - 0.22 ) c.ear = 2 + Math.random() * 6;
		if ( j.earl ) ease( j.earl.rotation, 'z', c.ear < 0 ? Math.sin( c.ear * 40 ) * 0.22 : 0, 1 - Math.exp( - dt * 7 ) );
		if ( j.tail ) j.tail.rotation.z = 0.13 * Math.sin( t * ( 1.6 + 3 * c.glad ) + s );
		if ( j.armr ) ease( j.armr.rotation, 'x', awake && c.wave > 0 ? - 1.5 + 0.3 * Math.sin( t * 13 ) : 0, 1 - Math.exp( - dt * 12 ) ); // a small hello
		c.wave = Math.max( 0, ( c.wave || 0 ) - dt );
	}

	// ---------------------------------------------------------------- the camera
	let width = 1, height = 1, ratio = Math.min( window.devicePixelRatio || 1, 2 ), free = { x: 0, y: 0, w: 1, h: 1 }, settle = 0, day = light ? 1 : 0, dayGoal = day, warm = 0;
	let lit = null, open = null, step = 0, belt = 0;
	const otisHome = cast.otis?.root.position.x;
	const WIDE = { t: new Vector3( 0.05, 0, 5.75 ), w: 12.4, h: 12.7, tilt: 88, turn: 9 };
	const TALL = { t: new Vector3( 0, 0, 5.75 ), w: 11.9, h: 12.6, tilt: 88, turn: 5 };
	let goal = WIDE;
	const now = { t: goal.t.clone(), d: 0, tilt: goal.tilt, turn: goal.turn };
	const pointer = new Vector2(), drift = new Vector2(), eye = new Vector3(), aim = new Vector3();
	const distanceFor = ( s ) => { const tan = Math.tan( camera.fov * Math.PI / 360 ); return Math.max( s.h / 2 / ( tan * free.h / height ), s.w / 2 / ( tan * free.w / height ) ); };
	const roomShot = ( s ) => { const [ x, z, w, h ] = mid( s ); if ( s === 'event-planner' ) return { t: new Vector3( x, 1.0, z - 0.08 ), w: free.w < 700 ? 3.3 : 4.1, h: 2.5, tilt: 86, turn: 5 }; return { // close enough to follow the guests
		 t: new Vector3( x, 1.0, z ), w: w + 0.25, h: h + 0.5, tilt: 86, turn: x > 1 ? 7 : x < - 1 ? - 7 : 4 }; };
	const shopShot = () => { const x = meta.stations[ step ], narrow = free.w < 700, w = narrow ? 2.75 : 4.7, half = w / 2 - 0.1; return { t: new Vector3( narrow ? x - 0.18 : Math.max( - 5.6 + half, Math.min( 5.6 - half, x ) ), 0.9, - 2.02 ), w, h: 2.95, tilt: 88, turn: narrow ? 3 : 5 }; };
	const reshoot = () => { goal = open === 'workshop' ? shopShot() : open ? roomShot( open ) : free.w < 700 ? TALL : WIDE; TALL.t.z = Math.max( 5.75, TALL.w * free.h / free.w / 2 - 1.05 ); }; // on a tall screen the spare room goes to the sky, not under the street
	function place( dt, t ) {
		const k = reduce() ? 1 : 1 - Math.exp( - dt * 2.6 ), calm = reduce() ? 0 : open ? 0.7 : 1;
		now.t.lerp( goal.t, k );
		const far = Math.min( 6, now.t.distanceTo( goal.t ) ); // it steps back a little on the way to a window further off
		now.d += ( distanceFor( goal ) + ( reduce() ? 0 : far * 0.9 ) - now.d ) * k;
		now.tilt += ( goal.tilt - now.tilt ) * k;
		now.turn += ( goal.turn - now.turn ) * k;
		drift.lerp( pointer, 1 - Math.exp( - dt * 3 ) );
		const tilt = Math.min( 91, now.tilt + calm * ( - drift.y * 1.6 + Math.sin( t * 0.21 ) * 0.3 ) ) * Math.PI / 180, turn = ( now.turn + calm * ( drift.x * 5 + Math.sin( t * 0.13 ) * 0.8 ) ) * Math.PI / 180;
		aim.copy( at( now.t.x, now.t.y, now.t.z ) );
		eye.copy( at( Math.sin( turn ) * Math.sin( tilt ), - Math.cos( turn ) * Math.sin( tilt ), Math.cos( tilt ) ) );
		camera.position.copy( aim ).addScaledVector( eye, now.d );
		camera.lookAt( aim );
		camera.near = Math.max( 0.4, now.d - 14 );
		camera.far = now.d + 60;
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		camera.projectionMatrix.elements[ 8 ] = - ( ( free.x + free.w / 2 ) / width * 2 - 1 ); // the subject sits in the part the card leaves free
		camera.projectionMatrix.elements[ 9 ] = ( free.y + free.h / 2 ) / height * 2 - 1;
		camera.projectionMatrixInverse.copy( camera.projectionMatrix ).invert();
		camera.updateMatrixWorld();
	}

	// ---------------------------------------------------------------- each frame
	const glow = names.map( () => 0 ), nightRim = new Color( '#6F8FE8' ), dayRim = new Color( '#FFB48A' ), nightSky = new Color( '#7F98E8' ), daySky = new Color( '#F2C4C8' );
	let t = 0, last = 0, raf = 0, dead = false, frames = 0, spent = 0, slowRuns = 0, begin = reduce() ? 9 : 0;
	function frame( time ) {
		raf = 0;
		if ( dead ) return;
		const raw = ( time - last ) / 1000, dt = Math.min( 0.05, Math.max( 0, raw ) );
		last = time;
		if ( ! reduce() ) t += dt;
		begin += dt;
		if ( raw < 0.25 ) { frames ++; spent += raw; }
		if ( frames >= 45 ) { // drop the resolution a step at a time if the device can't keep up
			if ( spent / frames > 1 / 40 && ++ slowRuns >= 2 ) { if ( post.lens ) post.lens = false; else if ( ratio > 1 ) { ratio = Math.max( 1, ratio - 0.35 ); resize(); } slowRuns = 0; }
			frames = spent = 0;
		}
		day += reduce() ? dayGoal - day : Math.sign( dayGoal - day ) * Math.min( Math.abs( dayGoal - day ), dt * 0.7 );
		const d = smooth( day ), snap = reduce() ? 1 : 1 - Math.exp( - dt * 7 );
		warm += ( 1 - warm ) * snap;
		names.forEach( ( s, i ) => {
			const on = begin > 0.5 + i * 0.22 ? 1 : 0, dark = slugs.includes( s ) || s === 'workshop' ? 1 : 0.06; // the windows come on one by one
			const to = on * dark * ( open ? ( s === open ? 1.15 : 0.34 ) : lit ? ( s === lit ? 1.45 : 0.62 ) : 1 );
			glow[ i ] += ( to - glow[ i ] ) * snap;
			zone[ i ] = glow[ i ];
			glows[ s ].color.setScalar( 0.12 + 1.15 * glow[ i ] );
			inside[ i ].intensity = ( s === 'workshop' ? 9 : 4.4 ) * glow[ i ];
		} );
		const lampsOn = 1 - 0.45 * d;
		[ 1 - 0.9 * d, 1, lampsOn, d ].forEach( ( w, i ) => { weights[ i ] = arrived( i, reduce() ? 9 : dt ) * w * meta.scales[ LAMPS[ i ] ] * GAIN[ LAMPS[ i ] ]; } );
		glows.street.color.setScalar( 1.2 * lampsOn );
		glows.sign.color.setScalar( ( 1.2 + 0.25 * d ) * ( begin > 2.2 ? 1 : 0.15 ) );
		glows.pane.color.setScalar( 0.75 );
		shared.probeMix.value.set( 0.8 * ( 1 - 0.7 * d ), 0.8 * d );
		rim.value.copy( nightRim ).lerp( dayRim, d ).multiplyScalar( 0.5 );
		hemi.color.copy( nightSky ).lerp( daySky, d );
		hemi.intensity = 0.55 + 0.6 * d;
		moonlight.intensity = 0.75 * ( 1 - d );
		sun.intensity = 1.5 * d;
		porch.intensity = 7 * lampsOn;
		sky.material.uniforms.day.value = d;
		stars.material.uniforms.t.value = t;
		stars.material.uniforms.dpr.value = ratio;
		stars.material.uniforms.up.value = 1 - 0.92 * d;
		moon.material.uniforms.up.value = 1 - 0.55 * d;
		for ( const c of Object.values( cast ) ) {
			live( c, t, dt, c.room && c.room === ( open || lit ) );
			const near = open ? c.room === open : ! small; // long fur only where it can be seen
			for ( const f of c.coats ) f.visible = near;
			c.root.visible = ! open || ! c.room || c.room === open || now.d > 9;
		}
		const wide = ! open || now.d > 12;
		for ( const s of slugs ) { // a room that can't be seen rests
			const show = acts.groups[ s ] && ( wide || s === open ) && glow[ names.indexOf( s ) ] > 0.02;
			if ( acts.groups[ s ] ) acts.groups[ s ].visible = show;
			if ( show && ( s === open || s === lit || ! open ) ) acts.update( s, dt, reduce() );
		}
		if ( acts.shop ) {
			const under = open === 'workshop' || now.t.z < 0.6;
			acts.groups.workshop.visible = under;
			for ( const c of [ cast.otis, cast.kit, cast.kit2, cast.kit3 ] ) if ( c ) c.root.visible = under;
			if ( under ) {
				belt = reduce() ? step : belt + Math.sign( step - belt ) * Math.min( Math.abs( step - belt ), dt * ( 0.85 + 3 * Math.max( 0, Math.abs( step - belt ) - 1 ) ) ); // one step at a walk, a long jump at a run
				const x = acts.shop( t, belt, reduce() ), busy = Math.max( 0, 1 - Math.abs( belt - 2 ) * 1.6 );
				if ( cast.otis ) cast.otis.root.position.x = otisHome + ( x - meta.stations[ 0 ] ) - 0.6 * busy - 0.42 * Math.max( 0, 1 - Math.abs( belt - 3 ) * 1.6 ); // clear of the kittens, then of the arch
				inside[ names.indexOf( 'workshop' ) ].position.copy( at( x + 0.2, - 0.5, - 1.3 ) );
				[ cast.kit, cast.kit2, cast.kit3 ].forEach( ( c, i ) => { if ( ! c ) return; if ( busy > 0.5 ) c.wave = 0.3; c.root.position.y = at( ...meta.pivots.kit ).y + ( reduce() ? 0 : busy * 0.05 * Math.abs( Math.sin( t * 5 + i ) ) ); } );
			}
		}
		place( dt, t );
		post.render( scene, camera, 1 - ( free.y + free.h / 2 ) / height, 0.6 );
		onFrame?.();
		if ( ! reduce() || settle -- > 0 ) raf = requestAnimationFrame( frame );
	}
	let ready = false; // nothing is drawn until its programs are compiled, so the first frame doesn't freeze the page
	function wake() { settle = 6; if ( ready && ! raf && ! dead && seen ) { last = performance.now(); raf = requestAnimationFrame( frame ); } }
	let seen = true;
	new IntersectionObserver( ( [ e ] ) => { seen = e.isIntersecting; if ( seen ) wake(); else if ( raf ) { cancelAnimationFrame( raf ); raf = 0; } } ).observe( canvas ); // rests while you read further down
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
	addEventListener( 'pointermove', ( e ) => {
		if ( e.pointerType !== 'mouse' ) return;
		const r = canvas.getBoundingClientRect();
		pointer.set( Math.max( - 1, Math.min( 1, ( e.clientX - r.left ) / r.width * 2 - 1 ) ), Math.max( - 1, Math.min( 1, - ( ( e.clientY - r.top ) / r.height * 2 - 1 ) ) ) );
		wake();
	}, { passive: true } );
	resize();
	now.d = distanceFor( goal ) * 1.15;
	try { await post.prepare( scene, camera ); } catch ( e ) { /* compiled on first draw instead */ }
	ready = true;
	wake();
	const sharp = sharper( renderer, wake );
	document.addEventListener( 'visibilitychange', () => { if ( ! document.hidden ) wake(); } );
	canvas.addEventListener( 'webglcontextlost', () => { dead = true; canvas.dispatchEvent( new Event( 'building-lost', { bubbles: true } ) ); } );
	const other = ( k ) => late( k, surfaces ).then( wake ).catch( () => 0 );
	if ( ! small ) sharp.then( () => { other( 'moon' ); other( 'dawn' ); } );
	const v = new Vector3();
	return {
		resize, wake,
		setFree( b ) { const first = free.w === 1; free = b; reshoot(); if ( first ) now.d = distanceFor( goal ) * ( reduce() ? 1 : 1.18 ); wake(); },
		light( s ) { if ( lit !== s ) { lit = s; for ( const c of Object.values( cast ) ) if ( s && c.room === s ) c.wave = 1.5; } wake(); },
		open( s, at = 0 ) { const moved = s !== open; if ( s === 'workshop' && moved && step !== at ) belt = at; open = s; step = at; lit = null; if ( ! moved ) { reshoot(); wake(); return; } if ( s ) acts.restart( s ); for ( const c of Object.values( cast ) ) if ( s && c.room === s ) c.wave = 2.4; reshoot(); wake(); },
		day( on ) { other( on ? 'dawn' : 'moon' ).then( () => { dayGoal = on ? 1 : 0; wake(); } ); },
		// where a window is on the page now
		windowBox( s ) {
			const [ x0, x1, z0, z1 ] = meta.rooms[ s ];
			let a = 1e9, b = 1e9, c = - 1e9, d = - 1e9;
			for ( const x of [ x0, x1 ] ) for ( const z of [ z0, z1 ] ) {
				v.copy( at( x, 0, z ) ).project( camera );
				const px = ( v.x * 0.5 + 0.5 ) * width, py = ( - v.y * 0.5 + 0.5 ) * height;
				a = Math.min( a, px ); b = Math.min( b, py ); c = Math.max( c, px ); d = Math.max( d, py );
			}
			return [ a, b, c - a, d - b ];
		},
		acts, stats: () => ( { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio } ),
	};
}
