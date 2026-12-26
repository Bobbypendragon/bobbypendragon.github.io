// What happens in the building (Dec 25, 2026): each room acts out its project, and the workshop under the street makes one
// small house in five steps. Shapes only, no words. js/building-room.js calls update() for the rooms that can be seen.
// With reduced motion every scene is held at its finished moment (HOLD, in seconds).
import {
	BoxGeometry, Color, ConeGeometry, Curve, CylinderGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from './vendor/three/three.module.js';
import { at, clamp01, smooth } from './night-kit.js?v=9e7334ef';
import { markGlow } from './post.js?v=9e7334ef';

const ease = ( v ) => smooth( clamp01( v ) );
const part = ( t, a, b ) => clamp01( ( t - a ) / ( b - a ) );
const pop = ( v ) => { v = clamp01( v ); return v === 0 ? 0.0001 : v === 1 ? 1 : 1 + 2.4 * ( v - 1 ) ** 3 + 1.4 * ( v - 1 ) ** 2; };
const mix = ( a, b, k ) => a + ( b - a ) * k;
const seed = ( i ) => { const v = Math.sin( i * 91.7 ) * 43758.5; return v - Math.floor( v ); };

class Route extends Curve { // straight pieces, walked at one speed
	constructor( pts ) {
		super();
		this.pts = pts;
		this.far = [ 0 ];
		for ( let i = 1; i < pts.length; i ++ ) this.far.push( this.far[ i - 1 ] + pts[ i ].distanceTo( pts[ i - 1 ] ) );
	}
	getPoint( u, out = new Vector3() ) {
		const d = clamp01( u ) * this.far.at( - 1 );
		let i = 1;
		while ( i < this.pts.length - 1 && this.far[ i ] < d ) i ++;
		return out.lerpVectors( this.pts[ i - 1 ], this.pts[ i ], ( d - this.far[ i - 1 ] ) / ( this.far[ i ] - this.far[ i - 1 ] ) );
	}
	getPointAt( u, out ) { return this.getPoint( u, out ); }
}

export function createActs( { scene, meta, node, solid, small } ) {
	const back = meta.depth, room = ( s ) => { const [ x0, x1, z0 ] = meta.rooms[ s ]; return { x0, x1, z: z0, cx: ( x0 + x1 ) / 2 }; };
	const paint = ( c, rough = 0.6 ) => new MeshStandardMaterial( { color: c, roughness: rough } );
	const glow = ( c, k = 1 ) => { const m = new MeshBasicMaterial( { color: new Color( c ).multiplyScalar( k ) } ); markGlow( m ); return m; };
	const groups = {}, runs = {};
	const add = ( s, geo, mat, x = 0, y = 0, z = 0 ) => { const m = new Mesh( geo, mat ); m.position.copy( at( x, y, z ) ); groups[ s ].add( m ); return m; };
	const crowd = ( s, geo, mat, n ) => { const m = new InstancedMesh( geo, mat, n ); m.frustumCulled = false; groups[ s ].add( m ); return m; };
	const dot = new SphereGeometry( 1, 16, 12 ), brick = new BoxGeometry( 1, 1, 1 ), o = new Object3D(), v = new Vector3();
	const set = ( mesh, i, x, y, z, k = 1, turn = 0, tip = 0 ) => { o.position.copy( at( x, y, z ) ); o.rotation.set( tip, turn, 0 ); o.scale.setScalar( Math.max( 0.0001, k ) ); o.updateMatrix(); mesh.setMatrixAt( i, o.matrix ); };
	const act = ( slug, make ) => { if ( ! meta.rooms[ slug ] ) return; const g = groups[ slug ] = new Group(); scene.add( g ); runs[ slug ] = make( room( slug ), slug ); };
	const AMBER = '#FFB733', RED = '#FF4433', MINT = '#4FE39A', BLUE = '#5AB6FF';
	// paper bits over something that went well
	const confetti = ( s, n = 26 ) => {
		const m = crowd( s, new BoxGeometry( 0.035, 0.006, 0.05 ), paint( '#FFFFFF' ), n ), tints = [ '#F0B132', '#E5533F', '#2F9E8F', '#5A7FD6', '#FFFFFF' ];
		for ( let i = 0; i < n; i ++ ) m.setColorAt( i, new Color( tints[ i % 5 ] ) );
		return ( t, x, y, z ) => { // t: seconds since it went up
			for ( let i = 0; i < n; i ++ ) {
				const a = seed( i ) * 6.28, r = 0.2 + 0.55 * seed( i + 40 ), up = 1.5 + 0.9 * seed( i + 80 ), h = up * t - 1.9 * t * t;
				set( m, i, x + Math.cos( a ) * r * t, y - 0.12 + Math.sin( a ) * r * t * 0.4, z + h, t <= 0 || t > 1.5 ? 0 : 1 - part( t, 1.1, 1.5 ), t * 6 + i, t * 9 + i );
			}
			m.instanceMatrix.needsUpdate = true;
		};
	};

	// ---- Event planner: a line forms at one staircase, turns red, then splits over two and everyone sits down
	act( 'event-planner', ( { cx, z }, s ) => {
		const N = 14, tx = cx - 0.1, y = 1.02 - 0.262, low = z + 0.5 + 0.072, high = low + 0.58;
		const body = crowd( s, new CylinderGeometry( 0.016, 0.04, 0.112, 12 ), paint( '#FFFFFF' ), N ), head = crowd( s, new SphereGeometry( 0.042, 14, 12 ), paint( '#FFF1DE' ), N );
		for ( let i = 0; i < N; i ++ ) body.setColorAt( i, new Color( i % 2 ? '#2E7BE6' : '#F0A21E' ) );
		const poles = [ 1, - 1 ].map( ( k ) => add( s, new BoxGeometry( 0.03, 0.86, 0.03 ), glow( MINT ), tx + k * 1.27, y, z + 0.5 + 0.48 ) );
		const red = new Color( RED ), good = new Color( MINT ), off = new Color( '#2A3550' );
		return ( t ) => {
			const T = t % 13, split = 5.4;
			for ( let i = 0; i < N; i ++ ) {
				const inLine = 1.08 - i * 0.082, side = i % 2 ? - 1 : 1;
				let x = Math.min( inLine, - 1.15 + Math.max( 0, T - i * 0.2 ) * 0.95 ), h = low, k = part( T, i * 0.2, i * 0.2 + 0.25 );
				if ( T > split ) {
					const g = part( T, split + Math.floor( i / 2 ) * 0.34, split + Math.floor( i / 2 ) * 0.34 + 2.7 ), end = side * ( 0.98 - Math.floor( i / 2 ) * 0.13 );
					x = g < 0.4 ? mix( inLine, side * 1.13, g / 0.4 ) : g < 0.7 ? side * 1.13 : mix( side * 1.13, end, ( g - 0.7 ) / 0.3 );
					h = mix( low, high, ease( ( g - 0.4 ) / 0.3 ) );
				}
				k *= 1 - part( T, 12.4, 12.8 );
				const hop = 0.012 * Math.abs( Math.sin( t * 9 + i ) );
				set( body, i, tx + x, y, h + 0.056 + hop, k );
				set( head, i, tx + x, y, h + 0.14 + hop, k );
			}
			body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
			const jam = part( T, 2.2, 3.6 ) * ( 1 - part( T, split, split + 0.5 ) );
			poles[ 0 ].material.color.copy( good ).lerp( red, jam );
			poles[ 1 ].material.color.copy( off ).lerp( good, part( T, split, split + 0.4 ) * ( 1 - part( T, 12.4, 12.8 ) ) );
			return jam;
		};
	} );

	// ---- Virtual Office: a draft flies from one desk to the other, is read, and gets a tick
	act( 'virtual-office', ( { x0, x1, z }, s ) => {
		const from = x0 + 1.75, to = x1 - 1.86, top = z + 0.93, y = 0.98, white = paint( '#FFFFFF', 0.8 );
		const sheets = [ 0, 1, 2 ].map( () => { const m = add( s, new BoxGeometry( 0.27, 0.008, 0.36 ), white ); return m; } );
		const tick = new Group();
		for ( const [ x, h, w, r ] of [ [ - 0.075, - 0.03, 0.13, - 0.8 ], [ 0.055, 0.02, 0.25, 0.9 ] ] ) { const m = new Mesh( brick, glow( MINT, 0.95 ) ); m.scale.set( w, 0.052, 0.03 ); m.position.set( x, h, 0 ); m.rotation.z = r; tick.add( m ); }
		tick.position.copy( at( to, y, top + 0.52 ) );
		groups[ s ].add( tick );
		return ( t ) => {
			const L = 3.4, T = t % L;
			sheets.forEach( ( m, i ) => { // one leaves as the last one lands
				const k = part( T, 0.15 + i * 0.28, 1.5 + i * 0.28 ), e = ease( k );
				m.position.copy( at( mix( from, to, e ), y - 0.1 * Math.sin( e * 3.14 ), top + i * 0.014 + 0.78 * Math.sin( e * 3.14 ) ) );
				m.rotation.set( Math.sin( e * 6.28 ) * 0.5, e * 6.28, Math.sin( e * 3.14 ) * - 0.5 );
				m.scale.setScalar( pop( part( T, i * 0.1, 0.2 + i * 0.1 ) ) * ( 1 - part( T, L - 0.3, L ) ) + 0.0001 );
			} );
			tick.scale.setScalar( pop( part( T, 2.15, 2.5 ) ) * ( 1 - part( T, L - 0.25, L ) ) + 0.0001 );
		};
	} );

	// ---- Relationship Desk: one star has gone quiet; a light travels out to it and it shines again
	act( 'relationship-desk', ( { cx, z }, s ) => {
		const hub = [ cx + 0.18, z + 1.62 ], far = [ cx + 1.25, z + 1.5 ], y = back - 0.13;
		const ring = add( s, new TorusGeometry( 0.12, 0.012, 8, 40 ), glow( RED ), far[ 0 ], y, far[ 1 ] ), ring2 = add( s, new TorusGeometry( 0.12, 0.012, 8, 40 ), glow( AMBER ), far[ 0 ], y, far[ 1 ] );
		const spark = add( s, dot, glow( '#FFE2A0', 1.3 ) ), star = add( s, dot, glow( AMBER, 1.3 ), far[ 0 ], y, far[ 1 ] );
		const line = add( s, new CylinderGeometry( 0.013, 0.013, 1, 8 ).rotateZ( Math.PI / 2 ), glow( AMBER ) );
		line.rotation.z = Math.atan2( far[ 1 ] - hub[ 1 ], far[ 0 ] - hub[ 0 ] );
		const len = Math.hypot( far[ 0 ] - hub[ 0 ], far[ 1 ] - hub[ 1 ] );
		return ( t ) => {
			const T = t % 8, go = ease( part( T, 2.6, 4 ) ), end = 1 - part( T, 7.3, 7.8 ), lost = 1 - part( T, 3.8, 4.1 );
			ring.scale.setScalar( ( 0.7 + 0.9 * ( T * 0.8 % 1 ) ) * lost + 0.0001 );
			spark.position.copy( at( mix( hub[ 0 ], far[ 0 ], go ), y, mix( hub[ 1 ], far[ 1 ], go ) ) );
			spark.scale.setScalar( go > 0 && go < 1 ? 0.045 : 0.0001 );
			const l = Math.max( 0.0001, len * go * ( T > 7.3 ? end : 1 ) );
			line.position.copy( at( mix( hub[ 0 ], far[ 0 ], go / 2 ), y + 0.04, mix( hub[ 1 ], far[ 1 ], go / 2 ) ) );
			line.scale.set( l, 1, 1 );
			star.scale.setScalar( Math.max( 0.0001, 0.085 * pop( part( T, 3.95, 4.4 ) ) * end * ( 1 + 0.1 * Math.sin( t * 5 ) ) ) );
			const wide = part( T, 4, 5.2 );
			ring2.scale.setScalar( wide > 0 && wide < 1 ? 0.6 + 2.6 * wide : 0.0001 );
		};
	} );

	// ---- Atlas: the way draws itself across the map to the door
	act( 'atlas', ( { cx, z }, s ) => {
		const mz = z + 1.42, y = back - 0.062, P = [ [ - 0.95, - 0.31 ], [ - 0.5, - 0.31 ], [ - 0.5, 0.15 ], [ 0.09, 0.15 ], [ 0.09, - 0.31 ], [ 0.56, - 0.31 ], [ 0.56, 0.13 ], [ 0.8, 0.13 ] ].map( ( [ a, b ] ) => at( cx + a, y, mz + b ) );
		const way = new Route( P ), STEPS = 150, line = new Mesh( new TubeGeometry( way, STEPS, 0.024, 6 ), glow( AMBER, 1.05 ) );
		groups[ s ].add( line );
		const me = add( s, dot, glow( '#FFFFFF', 1.1 ) ), ring = add( s, new TorusGeometry( 0.1, 0.011, 8, 40 ), glow( RED ), cx + 0.8, y - 0.03, mz + 0.13 );
		return ( t ) => {
			const T = t % 8, u = ease( part( T, 0.4, 4.6 ) );
			line.geometry.setDrawRange( 0, T > 7.4 ? 0 : Math.floor( u * STEPS ) * 36 );
			me.position.copy( way.getPoint( u, v ) );
			me.position.z += 0.02;
			me.scale.setScalar( T > 7.4 ? 0.0001 : 0.046 + 0.008 * Math.sin( t * 8 ) );
			const k = u >= 1 && T < 7.4 ? ( T - 4.6 ) * 0.9 % 1 : 0;
			ring.scale.setScalar( k ? 0.5 + 1.6 * k : 0.0001 );
		};
	} );

	// ---- Pricing: more people, more bars; the coins pile up as the bars climb
	act( 'micro-credential-pricing', ( { cx, z }, s ) => {
		const bars = Array.from( { length: 8 }, ( _, k ) => add( s, brick, glow( k < 5 ? '#3FC7B4' : '#FF5F93', 0.85 ) ) );
		const coins = Array.from( { length: 7 }, () => add( s, new CylinderGeometry( 0.05, 0.05, 0.018, 24 ), new MeshStandardMaterial( { color: '#F2B632', roughness: 0.3, metalness: 0.35 } ) ) );
		return ( t ) => {
			const T = t % 8.5, end = 1 - part( T, 7.9, 8.4 );
			bars.forEach( ( b, k ) => {
				const h = Math.max( 0.0001, ( 0.06 + 0.075 * k ) * ease( part( T, 0.4 + k * 0.42, 1.1 + k * 0.42 ) ) * end );
				b.scale.set( 0.145, h, 0.014 );
				b.position.copy( at( cx - 0.77 + k * 0.22, back - 0.045, z + 1.16 + h / 2 ) );
			} );
			coins.forEach( ( c, k ) => {
				const f = part( T, 0.7 + k * 0.5, 1.15 + k * 0.5 );
				c.position.copy( at( cx + 0.17, 0.74, z + 0.73 + k * 0.0195 + 0.7 * ( 1 - f * f ) ) );
				c.scale.setScalar( f > 0 ? end + 0.0001 : 0.0001 );
			} );
		};
	} );

	// ---- The Clarke Prize: a small car tries the bridge, and it holds
	act( 'clarke-prize', ( { cx, z }, s ) => {
		const tx = cx + 1.16, y = 0.98, deck = z + 0.745 + 0.18, car = new Group();
		for ( const [ w, h, d, x, u, c ] of [ [ 0.2, 0.055, 0.11, 0, 0.055, '#E5533F' ], [ 0.11, 0.055, 0.1, - 0.01, 0.105, '#FFF1DE' ] ] ) { const m = new Mesh( brick, paint( c, 0.35 ) ); m.scale.set( w, h, d ); m.position.set( x, u, 0 ); car.add( m ); }
		for ( const x of [ - 0.062, 0.062 ] ) for ( const d of [ - 0.055, 0.055 ] ) { const w = new Mesh( new CylinderGeometry( 0.026, 0.026, 0.02, 14 ).rotateX( Math.PI / 2 ), paint( '#1B2434' ) ); w.position.set( x, 0.026, d ); car.add( w ); }
		groups[ s ].add( car );
		const road = add( s, brick, paint( '#C9A06A' ), tx, y, deck - 0.006 );
		road.scale.set( 0.98, 0.012, 0.15 );
		const star = add( s, dot, glow( AMBER, 1.3 ), cx - 1.12, y, z + 0.745 + 1.02 ), paper = confetti( s );
		return ( t ) => {
			const T = t % 7, k = ease( part( T, 0.6, 3.6 ) );
			car.position.copy( at( tx + mix( - 0.38, 0.38, k ), y, deck + 0.004 * Math.sin( t * 30 ) * ( k > 0 && k < 1 ? 1 : 0 ) ) );
			car.scale.setScalar( Math.max( 0.0001, pop( part( T, 0, 0.4 ) ) * ( 1 - part( T, 6.6, 6.95 ) ) ) );
			star.scale.setScalar( 0.035 + 0.022 * ( T > 3.6 && T < 6.5 ? 1 : 0 ) * ( 1 + 0.4 * Math.sin( t * 7 ) ) );
			paper( T - 3.6, tx, y, deck + 0.35 );
		};
	} );

	// ---- Event operations: lunch lands plate by plate, each with its own card
	act( 'event-operations', ( { cx, z }, s ) => {
		const top = z + 0.828, y = 0.76, foods = [ '#E5533F', '#4FA35E', '#F0B132', '#4FA35E' ];
		const plates = foods.map( ( c, i ) => {
			const g = new Group(), plate = new Mesh( new CylinderGeometry( 0.112, 0.085, 0.02, 28 ), paint( '#FFFFFF', 0.25 ) ), food = new Mesh( new SphereGeometry( 0.078, 20, 10, 0, 6.3, 0, 1.57 ), paint( c, 0.5 ) );
			const card = new Mesh( new BoxGeometry( 0.12, 0.085, 0.008 ), paint( '#FFFFFF' ) ), mark = new Mesh( new BoxGeometry( 0.085, 0.022, 0.004 ), paint( c ) );
			food.position.y = 0.009;
			card.position.set( 0, 0.045, 0.125 );
			card.rotation.x = - 0.3;
			mark.position.set( 0, - 0.012, 0.006 );
			card.add( mark );
			g.add( plate, food, card );
			groups[ s ].add( g );
			return { g, food, card, x: cx - 0.36 + i * 0.235 };
		} );
		return ( t ) => {
			const T = t % 8, end = 1 - part( T, 7.4, 7.8 );
			plates.forEach( ( p, i ) => {
				const f = part( T, 0.3 + i * 0.75, 0.75 + i * 0.75 ), b = part( T, 0.75 + i * 0.75, 1.15 + i * 0.75 );
				p.g.position.copy( at( p.x, y, top + 0.01 + 0.75 * ( 1 - f * f ) + 0.05 * Math.sin( b * 3.14 ) ) );
				p.g.scale.setScalar( f > 0 ? end + 0.0001 : 0.0001 );
				p.food.scale.set( 1, 1 - 0.3 * Math.sin( b * 3.14 ), 1 );
				p.card.scale.setScalar( pop( part( T, 0.95 + i * 0.75, 1.3 + i * 0.75 ) ) );
			} );
		};
	} );

	// ---- The workshop. u runs from 0 (Brief) to 4 (Decide) as the visitor scrolls; the page turns it into the belt.
	const WX = meta.stations || [], piece = {};
	let shop = null;
	if ( meta.rooms.workshop && node( 'mv_ita' ) ) {
		const g = groups.workshop = new Group();
		scene.add( g );
		for ( const k of [ 'itnote', 'itplan', 'ita', 'itb', 'itc', 'itw' ] ) {
			const m = node( ( k === 'itw' ? 'mg_' : 'mv_' ) + k ), p = piece[ k ] = new Group(), home = at( ...meta.pivots[ k ] );
			m.traverse( ( q ) => { if ( q.isMesh ) q.material = k === 'itw' ? glow( '#FFFFFF', 1.25 ) : solid; } );
			if ( k === 'itw' ) m.traverse( ( q ) => { if ( q.isMesh ) q.material.vertexColors = true; } );
			g.add( p );
			p.position.copy( home );
			p.updateMatrixWorld( true );
			p.attach( m );
		}
		const belt = meta.belt, up = [ 0, 0.23, 0.46 ], y = 0.8;
		const beam = add( 'workshop', brick, glow( MINT, 1.1 ) ), lamp = add( 'workshop', dot, glow( MINT ), WX[ 1 ] + 0.1, back - 0.32, belt + 1.52 ), paper = confetti( 'workshop', 40 );
		beam.scale.set( 1.16, 0.022, 0.022 );
		const red = new Color( RED ), good = new Color( MINT );
		let won = - 1;
		shop = ( t, u, calm ) => {
			const near = ( a, b, w = 0.18 ) => ease( part( u, a - w, a + w ) ) * ( 1 - ease( part( u, b - w, b + w ) ) ); // 1 between a and b
			const i = Math.min( 3, Math.floor( u ) ), x = mix( WX[ i ], WX[ i + 1 ], u - i ), bob = calm ? 0 : Math.sin( t * 2.1 ) * 0.012;
			const show = ( p, k, dx = 0, h = 0, turn = 0 ) => { p.scale.setScalar( Math.max( 0.0001, k ) ); p.position.copy( at( x + dx, y, belt + h ) ); p.rotation.y = turn; };
			show( piece.itnote, 1 - ease( part( u, 0.4, 0.62 ) ), 0, 0, calm ? 0 : Math.sin( t * 1.3 ) * 0.08 );
			show( piece.itplan, near( 0.62, 1.5, 0.12 ), 0, 0, calm ? 0 : Math.sin( t * 1.3 ) * 0.06 );
			const there = ease( part( u, 1.5, 1.72 ) ), apart = near( 1.82, 2.45, 0.16 );
			[ 'ita', 'itb', 'itc' ].forEach( ( k, j ) => show( piece[ k ], there, ( j - 1 ) * 0.72 * apart, mix( up[ j ], 0.05 + ( calm ? 0 : 0.03 * Math.sin( t * 3 + j * 2 ) ), apart ) + ( apart < 0.02 ? 0 : bob * apart ), apart * ( calm ? 0 : Math.sin( t * 1.5 + j ) * 0.2 ) ) );
			show( piece.itw, u > 3.45 ? pop( part( u, 3.45, 3.8 ) ) : 0 );
			const scan = near( 2.72, 3.3, 0.12 );
			beam.scale.x = 1.16 * scan + 0.0001;
			beam.position.copy( at( WX[ 3 ], 0.52, belt + 0.06 + ( calm ? 0.5 : 0.42 + 0.4 * Math.sin( t * 2.4 ) ) ) );
			lamp.material.color.copy( red ).lerp( good, part( u, 0.8, 1 ) );
			lamp.scale.setScalar( 0.07 );
			if ( u > 3.82 && won < 0 ) won = t; else if ( u < 3.5 ) won = - 1;
			paper( calm || won < 0 ? 0 : ( t - won ) % 5, x, y, belt + 0.75 );
			return x;
		};
	}
	const HOLD = { 'event-planner': 11.5, 'virtual-office': 2.9, 'relationship-desk': 6, atlas: 6.8, 'micro-credential-pricing': 7, 'clarke-prize': 6, 'event-operations': 6 };
	const clock = {};
	return {
		groups, shop,
		// near: the room the visitor is in starts from the beginning; the others run on by themselves
		update( slug, dt, calm ) { if ( ! runs[ slug ] ) return; clock[ slug ] = calm ? HOLD[ slug ] : ( clock[ slug ] ?? seed( slug.length ) * 5 ) + dt; runs[ slug ]( clock[ slug ] ); },
		restart( slug ) { clock[ slug ] = 0; },
	};
}
