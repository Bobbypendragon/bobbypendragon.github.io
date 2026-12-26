// The Rehearsal's room: Coco's dollhouse of a made-up venue, and 200 toy guests moved by js/rehearsal-sim.js.
// js/rehearsal.js tells the story and calls this. Surfaces, fur and toys are drawn by js/night-kit.js, as in the Night Shift.
import {
	CanvasTexture, Color, CustomBlending, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, OneFactor,
	PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, Scene, ShaderMaterial, SRGBColorSpace, SrcAlphaFactor, Vector2, Vector3, WebGLRenderer, ZeroFactor,
} from './vendor/three/three.module.js';
import { FONT, at, clamp01, createSurfaces, ink, loadRoom, smooth } from './night-kit.js?v=9e7334ef';
import { createPost, markGlow } from './post.js?v=9e7334ef';
import { FLOOR, NEEDS, RULES, clock as says, lunchSeat, rehearse, stairPath } from './rehearsal-sim.js?v=9e7334ef';

const LAMPS = [ 'moon', 'house', 'key', 'dawn' ];
const SHOTS = { // looked-at point, metres that must fit across and up, tilt (90 is level), turn to the right; `narrow` changes it on phones
	wide: { t: [ 0.15, 0.3, 2.78 ], w: 6.7, h: 4.7, tilt: 79, turn: 9 },
	hall: { t: [ 0.16, 0, 2.62 ], w: 5.75, h: 4.1, tilt: 75, turn: 5, narrow: { t: [ - 0.02, 0, 2.7 ], w: 6.1 } },
	lift: { t: [ 0.7, - 0.3, 1.78 ], w: 3.1, h: 1.9, tilt: 68, turn: 12, narrow: { t: [ 0.95, - 0.3, 1.72 ], w: 2.5 } },
	stairs: { t: [ - 1.55, - 0.3, 1.78 ], w: 2.6, h: 2.1, tilt: 74, turn: - 9, narrow: { t: [ - 1.6, - 0.3, 1.78 ], w: 2.2 } },
	lunch: { t: [ - 0.05, 0.1, 2.78 ], w: 3.5, h: 2.1, tilt: 67, turn: 4, narrow: { t: [ - 0.1, 0.1, 2.7 ], w: 3.2 } },
	last: { t: [ 0.5, - 0.3, 1.4 ], w: 1.9, h: 1.2, tilt: 69, turn: 8, narrow: { w: 1.6 } },
	ground: { t: [ - 0.15, - 0.35, 1.42 ], w: 4.1, h: 1.6, tilt: 70, turn: 3, narrow: { t: [ - 0.4, - 0.35, 1.95 ], w: 3.3 } },
	stuck: { t: [ - 1.2, - 0.6, 1.24 ], w: 1.05, h: 0.62, tilt: 72, turn: - 3 },
	coco: { t: [ - 0.35, 0.6, 3.4 ], w: 5.3, h: 3.2, tilt: 80, turn: 4, narrow: { w: 5.6 } },
	party: { t: [ 0, 0.3, 3.2 ], w: 4.4, h: 2.9, tilt: 72, turn: 3, narrow: { t: [ - 0.45, 0.3, 3.1 ], w: 5.5 } },
};
const TOP = FLOOR * 2;
const ROUTES = { // the ways up, in the crowd's own units: drawn as moving dots while a plan is being made
	lift: [ [ 0.74, 0.25, 0 ], [ 0.74, - 0.32, 0 ], [ 1.75, - 0.32, 0 ], [ 1.75, 0.18, 0 ], [ 1.75, 0.18, TOP ], [ 1.75, - 0.28, TOP ], [ 1.25, - 0.28, TOP ], [ 1.25, 0.03, TOP ], [ 0.5, 0.03, TOP ] ],
	stairs: [ [ - 1.32, 0.25, 0 ], [ - 1.32, - 0.55, 0 ], ...stairPath( 0 ), [ - 1.55, - 0.28, TOP ], [ - 1.55, 0.03, TOP ], [ - 0.8, 0.03, TOP ] ],
	second: [ [ 0.74, 0.25, 0 ], [ 0.74, - 0.55, 0 ], ...stairPath( 1 ), [ 1.25, - 0.05, TOP ], [ 1.25, 0.36, TOP ], [ 0.5, 0.36, TOP ] ],
};
const BY_LIFT = '#4FA8FF', BY_STAIRS = '#FFB022';
const COATS = [ '#FBF3E6', '#E0A060', '#8D97A6', '#C98A52', '#4A4250', '#F3D9B0', '#B9A48E', '#FFFFFF' ];
const SHIRTS = [ '#D8436B', '#17A398', '#F0B132', '#3E6FB0', '#7A4FA3', '#E8743B', '#4F9A5B', '#F2E6D0' ];

export async function createRoom( canvas, { model, reduce, small, onPick, onTap, onFrame } ) {
	const renderer = new WebGLRenderer( { canvas, antialias: false, powerPreference: 'high-performance' } );
	renderer.outputColorSpace = SRGBColorSpace;
	const [ { meta, gltf, maps, detail, probeNight, probeDawn, late, sharper } ] = await Promise.all( [
		loadRoom( model, { lamps: LAMPS, later: [ 'dawn' ] } ),
		document.fonts?.load ? document.fonts.load( `700 40px ${ FONT }` ).catch( () => 0 ) : 0,
	] );
	const surfaces = createSurfaces( {
		renderer, meta, maps, lamps: LAMPS, detail, probeNight, probeDawn, small, box: { lo: [ - 4.3, 0.16, - 2.35 ], hi: [ 6, 5.3, 6 ], x: 6.2, z: 6 },
	} ), { shared, weights, seen, roomMaterial, rim, solid, growFur, glint } = surfaces;
	const morning = () => late( 'dawn', surfaces ).then( () => wake() ).catch( () => 0 ); // the morning light isn't needed until the end
	setTimeout( morning, 2500 );
	const scene = new Scene();
	scene.background = new Color( '#0B1022' );
	const camera = new PerspectiveCamera( 24, 1, 1, 100 );
	const post = createPost( renderer, { samples: small ? 2 : 4, film: true } );
	const lamps = Object.fromEntries( LAMPS.map( ( k ) => [ k, { now: 0, goal: 0, speed: 2 } ] ) );

	// ---------------------------------------------------------------- the room, its lamps, Coco
	const node = ( name ) => gltf.scene.getObjectByName( name );
	const dress = ( name, material ) => { node( name )?.traverse( ( o ) => { if ( o.isMesh ) o.material = material; } ); return node( name ); };
	scene.add( gltf.scene );
	dress( 'room', roomMaterial );
	const houseGlow = new MeshBasicMaterial( { vertexColors: true } ), pane = new MeshBasicMaterial();
	markGlow( houseGlow );
	dress( 'glow_house', houseGlow );
	dress( 'glow_pane', pane );
	const hemi = new HemisphereLight( '#6C86D8', '#3A2A2C', 0.5 );
	const moonlight = new DirectionalLight( '#8FA9F0', 0.6 );
	moonlight.position.set( 3, 5, - 3 );
	const front = new DirectionalLight( '#FFE2CC', 0 );
	front.position.set( - 2, 5, 8 );
	const back = new DirectionalLight( '#FFC48A', 0 );
	back.position.set( 3.2, 3.6, - 5 );
	const key = new PointLight( '#FFC88C', 0, 0, 1.6 );
	key.position.copy( at( - 1.4, - 3.0, 4.9 ) );
	scene.add( hemi, moonlight, front, back, key );
	const insides = [ 0, 1, 2 ].map( ( f ) => {
		const l = new PointLight( '#FFC58A', 0, 3.4, 1.4 );
		l.position.copy( at( 0, - 0.2, meta.hall + f * 0.66 + 0.5 ) );
		scene.add( l );
		return l;
	} );
	const pivot = ( k ) => at( ...meta.pivots[ k ] );
	const coco = { root: new Group(), j: {}, mood: 'idle', since: 0, blink: 2, ear: 3, bounce: 0, gaze: null };
	coco.root.position.copy( pivot( 'coco' ) );
	coco.root.rotation.y = meta.heading.coco;
	scene.add( coco.root );
	coco.root.updateMatrixWorld( true );
	for ( const part of [ '', 'head', 'eyes', 'earl', 'earr', 'tail', 'arml', 'armr' ] ) {
		const name = 'coco' + ( part && '__' + part ), j = new Group();
		scene.add( j );
		j.position.copy( pivot( name ) );
		j.rotation.y = coco.root.rotation.y;
		j.updateMatrixWorld( true );
		( /^(eyes|ear)/.test( part ) ? coco.j.head : coco.root ).attach( j );
		for ( const prefix of [ 'mv_', 'fu_', 'mg_' ] ) {
			const m = node( prefix + name ), parts = [];
			m?.traverse( ( o ) => { if ( o.isMesh ) parts.push( o ); } );
			for ( const o of parts ) { o.material = prefix === 'mg_' ? glint : solid; if ( prefix === 'fu_' ) growFur( o ); }
			if ( m ) j.attach( m );
		}
		coco.j[ part || 'body' ] = j;
	}
	coco.root.scale.setScalar( meta.coco );
	const loose = {};
	for ( const k of [ 'clock__hour', 'clock__minute', 'balloon0', 'balloon1', 'balloon2', 'gate', 'car0', 'car1' ] ) loose[ k ] = dress( 'mv_' + k, solid );
	for ( const k of [ 0, 1 ] ) { const lit = dress( 'mg_car' + k, glint ); if ( lit ) loose[ 'car' + k ].attach( lit ); }
	const carY = loose.car0.position.y;

	// ---------------------------------------------------------------- the guests
	const n = RULES.guests, m4 = new Matrix4(), q4 = new Quaternion(), up = new Vector3( 0, 1, 0 ), one = new Vector3( 1, 1, 1 ), v = new Vector3(), tint = new Color();
	const meshOf = ( name ) => { let g = null; const o = node( 'mv_' + name ); o.traverse( ( x ) => { if ( x.isMesh ) g = x; } ); o.removeFromParent(); return g.geometry; };
	const twin = () => { const m = solid.clone(); m.onBeforeCompile = solid.onBeforeCompile; return m; }; // the crowd's own copies: sharing Coco's makes three.js work its settings out again on every draw
	const painted = twin(), plain = twin();
	const crowd = ( name, count, colours ) => {
		const m = new InstancedMesh( meshOf( name ), colours ? painted : plain, count );
		m.frustumCulled = false;
		if ( colours ) for ( let i = 0; i < count; i ++ ) m.setColorAt( i, tint.set( colours[ ( i * 7 + ( i >> 3 ) * 3 ) % colours.length ] ) );
		scene.add( m );
		return m;
	};
	const coats = crowd( 'guest_coat', n, COATS ), shirts = crowd( 'guest_shirt', n, SHIRTS ), faces = crowd( 'guest_face', n );
	const carried = { wheels: [ crowd( 'wheels', 3 ), [ 23, 58, 91 ] ], pram: [ crowd( 'pram', 2 ), [ 124, 157 ] ], cane: [ crowd( 'cane', 1 ), [ 186 ] ] };
	const paint = ( w, h, draw ) => {
		const c = document.createElement( 'canvas' );
		c.width = w; c.height = h;
		const ctx = c.getContext( '2d' ), tex = new CanvasTexture( c );
		tex.colorSpace = SRGBColorSpace;
		tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
		return { tex, again: ( ...a ) => { ctx.clearRect( 0, 0, w, h ); draw( ctx, ...a ); tex.needsUpdate = true; } };
	};
	const KEEP = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
	const soft = paint( 64, 64, ( ctx ) => {
		const g = ctx.createRadialGradient( 32, 32, 2, 32, 32, 31 );
		g.addColorStop( 0, 'rgba(255,255,255,.8)' );
		g.addColorStop( 1, 'rgba(255,255,255,0)' );
		ctx.fillStyle = g;
		ctx.fillRect( 0, 0, 64, 64 );
	} );
	soft.again();
	const disc = new PlaneGeometry( 1, 1 ).rotateX( - Math.PI / 2 );
	const pools = new InstancedMesh( disc, new MeshBasicMaterial( { map: soft.tex, ...KEEP } ), n ); // a shadow under each guest; it turns red as they wait
	pools.frustumCulled = false;
	for ( let i = 0; i < n; i ++ ) pools.setColorAt( i, tint.set( '#000' ) );
	scene.add( pools );
	const ringArt = paint( 128, 128, ( ctx ) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 13; ctx.beginPath(); ctx.arc( 64, 64, 54, 0, 7 ); ctx.stroke(); } );
	ringArt.again();
	const rings = NEEDS.map( () => {
		const r = new Mesh( disc, new MeshBasicMaterial( { map: ringArt.tex, color: '#FFC247', ...KEEP, blendDst: OneFactor, depthTest: false } ) );
		r.visible = false;
		scene.add( r );
		return r;
	} );
	const starRing = new Mesh( disc, new MeshBasicMaterial( { map: ringArt.tex, color: '#FF6A4A', ...KEEP, depthTest: false } ) );
	starRing.visible = false;
	scene.add( starRing );
	let sim = rehearse( {} ), old = null, part = 0, running = null, showing = false, speed = 0, planning = false, star = null;
	const heads = new Float32Array( n ).fill( - Math.PI / 2 ), steps = new Float32Array( n );
	const keep = () => { old = sim.people.map( ( a ) => [ a.p[ 0 ], a.p[ 1 ], a.p[ 2 ] ] ); };
	keep();
	const COAT = [ ...Array( n ) ].map( ( _, i ) => new Color( { 23: '#FBF3E6', 58: '#E9A25C', 91: '#8D97A6', 124: '#FFFFFF', 157: '#C98A52', 186: '#A9B4C4' }[ i ] || COATS[ ( i * 7 + ( i >> 3 ) * 3 ) % COATS.length ] ) );
	const wearing = COAT.map( ( c ) => c.clone() ), byLift = new Color( BY_LIFT ), byStairs = new Color( BY_STAIRS );
	const cross = new Color( '#FF3B22' );
	const cold = new Color( '#120A08' ), warm = new Color( '#FF9A2E' ), hot = new Color( '#F2301E' );
	const spotOf = ( i, out ) => { const a = sim.people[ i ].p, b = old[ i ]; return out.copy( at( b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) * part, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) * part, meta.hall + b[ 2 ] + ( a[ 2 ] - b[ 2 ] ) * part ) ); };
	function drawCrowd( dt, t ) {
		for ( let i = 0; i < n; i ++ ) {
			const a = sim.people[ i ], b = old[ i ], moved = Math.hypot( a.p[ 0 ] - b[ 0 ], a.p[ 1 ] - b[ 1 ] );
			spotOf( i, v );
			const face = a.state === 'sits' ? - Math.PI / 2 : a.state === 'eats' ? ( a.face > 0 ? 0 : Math.PI ) : a.state === 'stuck' ? 0.15 : a.dir ? Math.atan2( a.dir[ 0 ], - a.dir[ 1 ] ) : 0;
			let turn = ( face - heads[ i ] ) % ( Math.PI * 2 );
			if ( turn > Math.PI ) turn -= Math.PI * 2;
			if ( turn < - Math.PI ) turn += Math.PI * 2;
			heads[ i ] += turn * ( reduce() ? 1 : 1 - Math.exp( - dt * 12 ) );
			steps[ i ] += moved > 0.004 ? dt * 17 : 0;
			const wheels = i === 23 || i === 58 || i === 91;
			const floor = v.y;
			if ( ! reduce() ) {
				if ( moved > 0.004 && ! wheels && a.state !== 'rides' ) v.y += Math.abs( Math.sin( steps[ i ] + i ) ) * 0.014;
				else if ( a.state === 'eats' ) v.y += 0.004 * Math.max( 0, Math.sin( t * 5 + i * 1.7 ) );
				else if ( a.state === 'stuck' && showing === true && ! wheels ) v.y += Math.abs( Math.sin( t * 4 + i ) ) * 0.02;
			}
			if ( wheels ) v.y += 0.026;
			else if ( a.state === 'eats' || a.state === 'sits' ) v.y += 0.012;
			q4.setFromAxisAngle( up, heads[ i ] );
			m4.compose( v, q4, one );
			coats.setMatrixAt( i, m4 );
			shirts.setMatrixAt( i, m4 );
			faces.setMatrixAt( i, m4 );
			if ( a.needs ) {
				v.y = floor;
				m4.compose( v, q4, one );
				for ( const [ mesh, who ] of Object.values( carried ) ) { const k = who.indexOf( i ); if ( k >= 0 ) mesh.setMatrixAt( k, m4 ); }
				const r = rings[ NEEDS.indexOf( i ) ];
				const seat = showing === 'seats' && a.state === 'stuck' ? lunchSeat( a.seat ).p : null; // the places nobody reached
				r.visible = Boolean( showing ) && ( a.state === 'stuck' || showing === 'all' );
				if ( r.visible ) {
					const u = reduce() ? 0.4 : ( t * 0.8 + i * 0.13 ) % 1;
					if ( seat ) r.position.copy( at( seat[ 0 ], seat[ 1 ], meta.hall + seat[ 2 ] + 0.07 ) );
					else r.position.set( v.x, floor + 0.012, v.z );
					r.scale.setScalar( 0.12 + 0.08 * u );
					r.material.opacity = 1 - u * 0.8;
				}
			}
			const w = a.state === 'queues' ? clamp01( ( a.waited - 45 ) / 240 ) : 0, on = a.state === 'queues' && a.waited > 45 ? 1 : 0;
			a.glow = ( a.glow || 0 ) + ( on - ( a.glow || 0 ) ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 5 ) );
			tint.copy( warm ).lerp( hot, w ).lerp( cold, 1 - a.glow );
			const way = a.stairs ? byStairs : byLift;
			if ( planning ) tint.copy( way );
			pools.setColorAt( i, tint );
			tint.copy( COAT[ i ] );
			if ( planning ) tint.lerp( way, a.wave ? 0.5 : 0.85 ); // who goes which way; the second wave is paler
			wearing[ i ].lerp( tint, reduce() ? 1 : 1 - Math.exp( - dt * 9 ) );
			coats.setColorAt( i, tint.copy( wearing[ i ] ).lerp( cross, a.glow * ( 0.12 + 0.6 * w ) ) ); // redder the longer they wait
			const wide = 0.085 + 0.055 * Math.max( a.glow, planning ? 0.5 : 0 );
			m4.makeScale( wide, 1, wide ).setPosition( v.x, floor + 0.0075, v.z );
			pools.setMatrixAt( i, m4 );
		}
		starRing.visible = star !== null;
		if ( star !== null ) {
			spotOf( star, v );
			starRing.position.set( v.x, v.y + 0.012, v.z );
			starRing.scale.setScalar( reduce() ? 0.17 : 0.16 + 0.02 * Math.sin( t * 5 ) );
		}
		for ( const m of [ coats, shirts, faces, pools, ...Object.values( carried ).map( ( c ) => c[ 0 ] ) ] ) m.instanceMatrix.needsUpdate = true;
		pools.instanceColor.needsUpdate = coats.instanceColor.needsUpdate = true;
		sim.cars.forEach( ( c, k ) => { loose[ 'car' + k ].position.y = carY + ( c.was ?? c.z ) + ( c.z - ( c.was ?? c.z ) ) * part; } );
	}

	// ---------------------------------------------------------------- the blackboard
	const [ bx, by, bz, bw, bh ] = meta.board;
	const board = paint( Math.round( bw * 400 ), Math.round( bh * 400 ), ( ctx, rows, live ) => {
		const W = bw * 400;
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'left';
		ink( ctx, `700 54px ${ FONT }`, '#F4EBD8' );
		ctx.fillText( 'Last guest sits down', 56, 74 );
		ctx.fillStyle = '#FFC247';
		ctx.fillRect( 56, 112, 560, 6 );
		ctx.textAlign = 'right';
		ink( ctx, `600 40px ${ FONT }`, 'rgba(244,235,216,.78)' );
		ctx.fillText( `Goal ${ says( RULES.target ) }`, W - 56, 76 );
		( live ? [ ...rows, live ] : rows ).slice( - 4 ).forEach( ( r, i ) => {
			const y = 188 + i * 106;
			ctx.textAlign = 'left';
			ink( ctx, `600 46px ${ FONT }`, r === live ? '#FFE2A0' : 'rgba(244,235,216,.78)' );
			ctx.fillText( r[ 0 ], 56, y );
			ctx.textAlign = 'right';
			ink( ctx, `800 64px ${ FONT }`, r[ 2 ] === 'good' ? '#7FE0A8' : r[ 2 ] === 'bad' ? '#FF9A8A' : '#FFE2A0' );
			ctx.fillText( r[ 1 ], W - 56, y );
		} );
	} );
	const boardMesh = new Mesh( new PlaneGeometry( bw, bh ), new MeshBasicMaterial( { map: board.tex, transparent: true } ) );
	boardMesh.position.copy( at( bx, by, bz ) );
	scene.add( boardMesh );
	let rows = [], livePlan = null, liveAt = '';
	board.again( rows );

	// ---------------------------------------------------------------- dust in the light
	const N = small ? 50 : 110, motes = new InstancedMesh( new PlaneGeometry( 1, 1 ), new MeshBasicMaterial( { map: soft.tex, color: '#FFD9A0', ...KEEP, blendDst: OneFactor, opacity: 0.2 } ), N );
	motes.frustumCulled = false;
	const seeds = [ ...Array( N ) ].map( () => [ - 3.8 + Math.random() * 8, - 2.6 + Math.random() * 4.4, 1.2 + Math.random() * 3.8, Math.random() * 6.28 ] );
	scene.add( motes );

	// ---------------------------------------------------------------- the ways up, as moving dots
	const dotArt = paint( 64, 64, ( ctx ) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc( 32, 32, 25, 0, 7 ); ctx.fill(); } );
	dotArt.again();
	const GAP = 0.13, paths = Object.entries( ROUTES ).map( ( [ name, points ] ) => {
		const p = points.map( ( [ x, y, z ] ) => at( x, y, meta.hall + z + 0.05 ) ), ends = [ 0 ];
		for ( let i = 1; i < p.length; i ++ ) ends.push( ends[ i - 1 ] + p[ i ].distanceTo( p[ i - 1 ] ) );
		return { name, p, ends, length: ends.at( - 1 ), count: Math.floor( ends.at( - 1 ) / GAP ), on: 0, goal: 0, colour: new Color( name === 'lift' ? BY_LIFT : BY_STAIRS ) };
	} );
	const dots = new InstancedMesh( new PlaneGeometry( 1, 1 ), new MeshBasicMaterial( { map: dotArt.tex, ...KEEP, depthTest: false } ), paths.reduce( ( k, r ) => k + r.count, 0 ) );
	dots.frustumCulled = false;
	dots.renderOrder = 5;
	{ let k = 0; for ( const r of paths ) for ( let i = 0; i < r.count; i ++ ) dots.setColorAt( k ++, r.colour ); }
	scene.add( dots );
	function drawRoutes( dt, t ) {
		for ( const r of paths ) r.on += ( r.goal - r.on ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 6 ) );
		dots.visible = paths.some( ( r ) => r.on > 0.01 );
		if ( ! dots.visible ) return;
		let k = 0;
		for ( const r of paths ) {
			let leg = 1;
			for ( let i = 0; i < r.count; i ++ ) {
				const d = ( i + ( reduce() ? 0.5 : ( t * 2.4 ) % 1 ) ) * GAP;
				while ( leg < r.p.length - 1 && d > r.ends[ leg ] ) leg ++;
				v.lerpVectors( r.p[ leg - 1 ], r.p[ leg ], clamp01( ( d - r.ends[ leg - 1 ] ) / Math.max( 1e-4, r.ends[ leg ] - r.ends[ leg - 1 ] ) ) );
				const tail = Math.min( 1, d / 0.3, ( r.length - d ) / 0.3 ), beat = reduce() ? 0.5 : Math.max( 0, Math.sin( d * 2.2 - t * 5 ) );
				dots.setMatrixAt( k ++, m4.compose( v, camera.quaternion, shineScale.setScalar( Math.max( 1e-4, r.on * tail * ( 0.034 + 0.022 * beat ) ) ) ) );
			}
		}
		dots.instanceMatrix.needsUpdate = true;
	}

	// ---------------------------------------------------------------- confetti, when everyone gets lunch
	const BITS = small ? 80 : 170, paper = new InstancedMesh( new PlaneGeometry( 0.05, 0.032 ), new MeshBasicMaterial( { side: DoubleSide } ), BITS );
	paper.frustumCulled = false;
	const bits = [ ...Array( BITS ) ].map( ( _, i ) => { paper.setColorAt( i, tint.set( [ '#F0B132', '#D8436B', '#17A398', '#4FA8FF', '#FBF3E6', '#E8743B' ][ i % 6 ] ) ); return [ Math.random(), Math.random(), Math.random(), Math.random() ]; } );
	scene.add( paper );
	let thrown = - 99;
	function drawPaper( t ) {
		const age = t - thrown;
		paper.visible = age < 6 && ! reduce();
		if ( ! paper.visible ) return;
		bits.forEach( ( [ a, b, c, d ], i ) => {
			const s = age - c * 0.7, fall = 4.7 + b * 0.7 - s * ( 0.42 + 0.3 * d );
			v.copy( at( - 2 + a * 4.2 + 0.12 * Math.sin( s * 2.6 + d * 6.28 ), - 0.75 + d * 1.5, fall ) );
			q4.setFromAxisAngle( spinAxis.set( a - 0.5, c - 0.5, 0.6 ).normalize(), s * ( 3 + 5 * b ) );
			paper.setMatrixAt( i, m4.compose( v, q4, shineScale.setScalar( s < 0 ? 1e-4 : clamp01( s * 5 ) * clamp01( ( fall - 2.42 ) * 6 ) + 1e-4 ) ) );
		} );
		paper.instanceMatrix.needsUpdate = true;
	}
	const spinAxis = new Vector3();

	// ---------------------------------------------------------------- the camera
	let width = 1, height = 1, ratio = Math.min( window.devicePixelRatio || 1, 2 ), free = { x: 0, y: 0, w: 1, h: 1 }, settle = 0;
	let spin = 0, spinGoal = 0; // a drag turns the model a little
	const goal = { ...SHOTS.wide, t: new Vector3( ...SHOTS.wide.t ), follow: null }, now = { t: goal.t.clone(), d: 0, tilt: goal.tilt, turn: goal.turn };
	const pointer = new Vector2(), drift = new Vector2(), eye = new Vector3(), aim = new Vector3();
	const distanceFor = ( s ) => { const tan = Math.tan( camera.fov * Math.PI / 360 ); return Math.max( s.h / 2 / ( tan * free.h / height ), s.w / 2 / ( tan * free.w / height ) ); };
	function place( dt, t ) {
		const k = reduce() ? 1 : 1 - Math.exp( - dt * 2.2 ), calm = reduce() ? 0 : 1;
		if ( goal.follow !== null ) {
			const g = sim.people[ goal.follow ].p;
			goal.t.set( Math.max( - 1.3, Math.min( 1.55, g[ 0 ] ) ), g[ 1 ], meta.hall + g[ 2 ] + 0.36 );
		}
		now.t.lerp( goal.t, goal.follow !== null && ! reduce() ? 1 - Math.exp( - dt * 5 ) : k ); // a followed guest moves fast
		spin += ( spinGoal - spin ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 9 ) );
		now.d += ( distanceFor( goal ) - now.d ) * k;
		now.tilt += ( goal.tilt - now.tilt ) * k;
		now.turn += ( goal.turn - now.turn ) * k;
		drift.lerp( pointer, 1 - Math.exp( - dt * 3 ) );
		const tilt = Math.min( 88, now.tilt + calm * ( - drift.y * 1.6 + Math.sin( t * 0.21 ) * 0.3 ) ) * Math.PI / 180, turn = ( now.turn + spin + calm * ( drift.x * 4 + Math.sin( t * 0.13 ) * 0.7 ) ) * Math.PI / 180;
		aim.copy( at( now.t.x, now.t.y, now.t.z ) );
		eye.copy( at( Math.sin( turn ) * Math.sin( tilt ), - Math.cos( turn ) * Math.sin( tilt ), Math.cos( tilt ) ) );
		camera.position.copy( aim ).addScaledVector( eye, now.d );
		camera.lookAt( aim );
		camera.near = Math.max( 0.3, now.d - 7 );
		camera.far = now.d + 14;
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		camera.projectionMatrix.elements[ 8 ] = - ( ( free.x + free.w / 2 ) / width * 2 - 1 ); // the subject sits in the part the card leaves free
		camera.projectionMatrix.elements[ 9 ] = ( free.y + free.h / 2 ) / height * 2 - 1;
		camera.projectionMatrixInverse.copy( camera.projectionMatrix ).invert();
		camera.updateMatrixWorld();
	}

	// ---------------------------------------------------------------- Coco
	const ease = ( o, k, to, by ) => { o[ k ] += ( to - o[ k ] ) * by; };
	function live( t, dt ) {
		const { j, mood } = coco, k = 1 - Math.exp( - dt * 7 ), slow = 1 - Math.exp( - dt * 3.2 ), sad = mood === 'sad', glad = mood === 'glad', watch = mood === 'watch';
		coco.since += dt;
		coco.bounce = Math.max( 0, coco.bounce - dt * 1.4 );
		coco.root.position.y = pivot( 'coco' ).y + Math.abs( Math.sin( coco.bounce * Math.PI * 3 ) ) * 0.12 * coco.bounce;
		j.body.scale.y = 1 + 0.014 * Math.sin( t * 2 );
		ease( j.head.rotation, 'x', ( watch ? 0.3 : sad ? 0.3 : 0.12 - pointer.y * 0.16 ) + 0.02 * Math.sin( t * 0.8 ), slow );
		ease( j.head.rotation, 'y', coco.gaze ?? ( watch ? 0.35 * Math.sin( t * 0.55 ) : pointer.x * 0.4 + 0.05 * Math.sin( t * 0.5 ) ), slow );
		ease( j.head.rotation, 'z', glad ? 0.1 * Math.sin( t * 5 ) * Math.exp( - coco.since * 0.5 ) : sad ? - 0.1 : 0.05 + 0.05 * Math.sin( t * 0.45 ), slow );
		coco.blink -= dt;
		if ( coco.blink < - 0.13 ) coco.blink = 1.8 + Math.random() * 3.6;
		ease( j.eyes.scale, 'y', coco.blink < 0 ? 0.08 : sad ? 0.86 : 1, 1 - Math.exp( - dt * 34 ) );
		coco.ear -= dt;
		if ( coco.ear < - 0.22 ) coco.ear = 2 + Math.random() * 5;
		ease( j.earl.rotation, 'z', ( sad ? - 0.85 : 0 ) + ( coco.ear < 0 ? Math.sin( coco.ear * 40 ) * 0.22 : 0 ), k );
		ease( j.earr.rotation, 'z', sad ? 0.85 : 0, k );
		j.tail.rotation.z = 0.14 * Math.sin( t * ( glad ? 6 : 1.7 ) );
		for ( const [ arm, p ] of [ [ j.arml, 0 ], [ j.armr, 2.2 ] ] ) ease( arm.rotation, 'x', glad && coco.since < 1.7 ? - 0.9 + 0.25 * Math.sin( t * 14 + p ) : 0, 1 - Math.exp( - dt * 20 ) );
	}

	// ---------------------------------------------------------------- each frame
	const nightPane = new Color( '#1B2C5C' ), dawnPane = new Color( '#FFD9B0' ), nightRim = new Color( '#6F8FE8' ), dawnRim = new Color( '#FFC79A' );
	const nightSky = new Color( '#5F7CD6' ), daySky = new Color( '#FFE9D6' ), nightGround = new Color( '#33262B' ), dayGround = new Color( '#A8694A' ), shine = new Color();
	let t = 0, last = 0, raf = 0, dead = false, frames = 0, spent = 0, slowRuns = 0, minutes = 0;
	function advance( dt ) {
		if ( ! running ) return;
		// quick at first; quicker still while a long queue drains
		const want = running.skip ? 400 : sim.t < 100 ? 17 : sim.t < 260 ? 27 : 52;
		speed += ( want - speed ) * ( running.skip ? 1 : 1 - Math.exp( - dt * 1.5 ) );
		part += dt * speed / 0.5;
		while ( part >= 1 && ! sim.done ) { keep(); sim.cars.forEach( ( c ) => { c.was = c.z; } ); sim.step( 0.5 ); part -= 1; }
		running?.tick?.( sim );
		const label = says( sim.t );
		if ( label !== liveAt ) { liveAt = label; board.again( rows, [ livePlan, label, '' ] ); }
		if ( sim.done ) { part = 1; const r = running; running = null; r.done( sim.result ); }
	}
	function frame( time ) {
		raf = 0;
		if ( dead ) return;
		const raw = ( time - last ) / 1000, dt = Math.min( 0.05, Math.max( 0, raw ) );
		last = time;
		if ( ! reduce() ) t += dt;
		if ( raw < 0.25 ) { frames ++; spent += raw; }
		if ( frames >= 45 ) { // drop the resolution a step at a time if the device can't keep up
			if ( spent / frames > 1 / 40 && ++ slowRuns >= 2 ) { if ( post.lens ) post.lens = false; else if ( ratio > 1 ) { ratio = Math.max( 1, ratio - 0.35 ); resize(); } slowRuns = 0; }
			frames = spent = 0;
		}
		LAMPS.forEach( ( name, i ) => {
			const l = lamps[ name ];
			l.now += reduce() ? l.goal - l.now : Math.sign( l.goal - l.now ) * Math.min( Math.abs( l.goal - l.now ), dt * l.speed );
			weights[ i ] = seen( i, reduce() ? 9 : dt ) * ( name === 'dawn' ? smooth( l.now ) : l.now ) * meta.scales[ name ] * { moon: 1.35, house: 1.5, key: 1.5, dawn: 0.9 }[ name ];
		} );
		const d = smooth( lamps.dawn.now ), h = lamps.house.now, kNow = lamps.key.now;
		houseGlow.color.setScalar( 0.12 + 1.4 * h );
		pane.color.copy( nightPane ).lerp( dawnPane, d );
		shared.probeMix.value.set( ( 0.15 + 0.85 * ( h + kNow ) / 2 ) * ( 1 - d ), d );
		rim.value.copy( nightRim ).lerp( dawnRim, d ).multiplyScalar( 0.5 + 0.25 * d );
		hemi.color.copy( nightSky ).lerp( daySky, d );
		hemi.groundColor.copy( nightGround ).lerp( dayGround, d );
		hemi.intensity = 0.5 + 1.1 * d;
		moonlight.intensity = 0.6 * lamps.moon.now;
		front.intensity = 1.1 * d;
		back.intensity = 2.0 * d;
		key.intensity = 30 * kNow;
		for ( const l of insides ) l.intensity = 0.62 * h;
		boardMesh.material.color.setScalar( 0.35 + 0.6 * kNow + 0.4 * d );
		advance( dt );
		drawCrowd( dt, t );
		drawPaper( t );
		live( t, reduce() ? 1 : dt );
		minutes += ( sim.t / 60 - minutes ) * ( reduce() ? 1 : 1 - Math.exp( - dt * 9 ) );
		loose.clock__minute.rotation.z = - minutes / 60 * Math.PI * 2;
		loose.clock__hour.rotation.z = - minutes / 720 * Math.PI * 2;
		for ( let i = 0; i < 3; i ++ ) { loose[ 'balloon' + i ].rotation.z = 0.03 * Math.sin( t * 0.8 + i * 2 ); loose[ 'balloon' + i ].rotation.x = 0.02 * Math.sin( t * 0.63 + i ); }
		seeds.forEach( ( [ x, y, z, p ], i ) => {
			v.copy( at( x + 0.4 * Math.sin( t * 0.11 + p ), y + 0.3 * Math.cos( t * 0.13 + p ), z + 0.3 * Math.sin( t * 0.17 + p * 2 ) ) );
			motes.setMatrixAt( i, m4.compose( v, camera.quaternion, shineScale.setScalar( 0.02 + 0.02 * ( i % 3 ) ) ) );
		} );
		motes.instanceMatrix.needsUpdate = true;
		place( dt, t );
		drawRoutes( dt, t );
		post.render( scene, camera, 1 - ( free.y + free.h / 2 ) / height, 0.5 );
		onFrame?.();
		if ( ! reduce() || settle -- > 0 || running ) raf = requestAnimationFrame( frame );
	}
	const shineScale = new Vector3();
	let ready = false; // nothing is drawn until its programs are compiled, so the first frame doesn't freeze the page
	function wake() { settle = 6; if ( ready && ! raf && ! dead ) { last = performance.now(); raf = requestAnimationFrame( frame ); } }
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
	const toScreen = ( p ) => { p.project( camera ); return [ ( p.x * 0.5 + 0.5 ) * width, ( - p.y * 0.5 + 0.5 ) * height ]; };
	// the stuck guest nearest to a click, if it's close: toys are small, so a finger gets some room
	function under( e ) {
		const r = canvas.getBoundingClientRect();
		let best = null, near = e.pointerType === 'mouse' ? 26 : 44;
		for ( const a of sim.stuck ) {
			spotOf( a.i, v );
			v.y += 0.07;
			const [ x, y ] = toScreen( v ), gap = Math.hypot( x - e.clientX + r.left, y - e.clientY + r.top );
			if ( gap < near ) { near = gap; best = a.i; }
		}
		return best;
	}
	let downAt = null, picking = false;
	canvas.addEventListener( 'pointermove', ( e ) => {
		const r = canvas.getBoundingClientRect();
		if ( e.pointerType === 'mouse' ) {
			pointer.set( ( e.clientX - r.left ) / r.width * 2 - 1, - ( ( e.clientY - r.top ) / r.height * 2 - 1 ) );
			canvas.classList.toggle( 'can-pick', picking && under( e ) !== null );
		}
		if ( downAt && e.buttons ) spinGoal = Math.max( - 17, Math.min( 17, downAt[ 2 ] - ( e.clientX - downAt[ 0 ] ) / r.width * 60 ) );
		wake();
	} );
	canvas.addEventListener( 'pointerdown', ( e ) => { downAt = [ e.clientX, e.clientY, spinGoal ]; } );
	canvas.addEventListener( 'pointerup', ( e ) => {
		const from = downAt;
		downAt = null;
		if ( ! from || Math.hypot( e.clientX - from[ 0 ], e.clientY - from[ 1 ] ) > 8 ) return;
		const i = picking ? under( e ) : null, r = canvas.getBoundingClientRect();
		if ( i !== null ) onPick( i );
		else onTap?.( e.clientX - r.left, e.clientY - r.top );
	} );
	for ( const k of [ 'pointercancel', 'pointerleave' ] ) canvas.addEventListener( k, () => { downAt = null; } );

	lamps.moon.now = lamps.moon.goal = 1;
	resize();
	now.d = distanceFor( goal ) * 1.2;
	try { await post.prepare( scene, camera ); } catch ( e ) { /* compiled on first draw instead */ }
	ready = true;
	wake();
	const sharp = sharper( renderer, wake );
	document.addEventListener( 'visibilitychange', () => { if ( ! document.hidden ) wake(); } );
	canvas.addEventListener( 'webglcontextlost', () => { dead = true; running?.done( sim.finish() ); canvas.dispatchEvent( new Event( 'night-lost', { bubbles: true } ) ); } );

	return {
		resize, wake,
		setFree( b ) { const first = free.w === 1; free = b; if ( first ) now.d = distanceFor( goal ) * ( reduce() ? 1 : 1.25 ); wake(); },
		shot( name, follow = null ) { // follow: a guest to keep in the middle
			const s = { ...SHOTS[ name ], ...( width < 960 ? SHOTS[ name ].narrow : null ) };
			goal.t = new Vector3( ...s.t );
			Object.assign( goal, { w: s.w, h: s.h, tilt: s.tilt, turn: s.turn, follow } );
			spinGoal = 0;
			wake();
		},
		lamp( name, on, by = 2 ) { lamps[ name ].goal = on; lamps[ name ].speed = by; if ( name === 'dawn' && on ) morning(); wake(); },
		mood( m ) { if ( coco.mood !== m ) { coco.mood = m; coco.since = 0; } if ( m === 'glad' ) coco.bounce = 1; wake(); },
		gaze( y = null ) { coco.gaze = y; wake(); },
		gate( shut ) { loose.gate.visible = shut; wake(); },
		// everyone back in their seats, ready for a plan
		reset( plan = {} ) { running = null; sim = rehearse( plan ); part = 0; keep(); showing = false; planning = false; star = null; for ( const r of paths ) r.goal = 0; heads.fill( - Math.PI / 2 ); wake(); },
		// before a run: who goes which way, and the ways up
		plan( plan, colours = true ) {
			this.reset( plan );
			planning = colours;
			const on = { lift: ! ( plan.stairs >= 1 ) || plan.first, stairs: plan.stairs > 0, second: plan.stairs > 0 && plan.second };
			for ( const r of paths ) r.goal = on[ r.name ] ? 1 : 0;
			wake();
		},
		routes( ...names ) { for ( const r of paths ) r.goal = names.includes( r.name ) ? 1 : 0; wake(); },
		star( i = null ) { star = i; wake(); },
		confetti() { thrown = t; wake(); },
		crowd: () => sim,
		guest( i ) { const a = sim.people[ i ].p, b = old[ i ]; return a.map( ( x, k ) => b[ k ] + ( x - b[ k ] ) * part ); },
		spot( [ x, y, z ] ) { return toScreen( v.copy( at( x, y, meta.hall + z ) ) ); }, // where a place in the model is on the screen
		run( plan, name, tick ) {
			this.reset( plan );
			livePlan = name;
			liveAt = '';
			speed = 6;
			return new Promise( ( done ) => { running = { tick, done, skip: reduce() }; wake(); } );
		},
		skip() { if ( running ) running.skip = true; wake(); },
		rows( r ) { rows = r; livePlan = null; board.again( rows ); wake(); },
		find( on ) { picking = on; if ( ! on ) canvas.classList.remove( 'can-pick' ); },
		reveal( on ) { showing = on; wake(); },
		stats: () => ( { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio } ),
	};
}
