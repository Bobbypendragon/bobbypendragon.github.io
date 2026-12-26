// Atlas: tap anywhere on a made-up campus and watch the way being found. It is the same kind of search the real tool runs in
// the browser (Dijkstra's shortest path, spreading out from the destination until it reaches you), with stairs to avoid.
import { C, alpha, clamp, dice, lerp, pop } from './live-kit.js?v=9457da8b';

const COLS = 12, ROWS = 7, BLOCK = 62; // metres between corners, on average

export default ( ui ) => {
	const rnd = dice( 21 ), key = ( c, r ) => r * COLS + c;
	const nodes = [], edges = [], next = [];
	for ( let r = 0; r < ROWS; r ++ ) for ( let c = 0; c < COLS; c ++ ) nodes.push( { c, r, x: c + ( rnd() - 0.5 ) * 0.34, y: r + ( rnd() - 0.5 ) * 0.34 } );
	const gone = new Set( [ '3,2-4,2', '4,2-5,2', '4,2-4,3', '7,4-8,4', '8,4-8,5', '1,4-1,5', '9,1-9,2', '6,0-6,1', '2,5-3,5', '10,3-11,3' ] ), steps = new Set( [ '5,3-6,3', '6,2-6,3', '7,3-8,3', '8,2-8,3', '3,3-3,4', '9,4-9,5', '5,4-5,5', '2,1-2,2' ] );
	const add = ( a, b ) => { const n = `${ nodes[ a ].c },${ nodes[ a ].r }-${ nodes[ b ].c },${ nodes[ b ].r }`; if ( gone.has( n ) ) return; const e = { a, b, d: Math.hypot( nodes[ a ].x - nodes[ b ].x, nodes[ a ].y - nodes[ b ].y ) * BLOCK, stairs: steps.has( n ) }; edges.push( e ); ( next[ a ] ||= [] ).push( [ b, e ] ); ( next[ b ] ||= [] ).push( [ a, e ] ); };
	for ( let r = 0; r < ROWS; r ++ ) for ( let c = 0; c < COLS; c ++ ) { if ( c < COLS - 1 ) add( key( c, r ), key( c + 1, r ) ); if ( r < ROWS - 1 ) add( key( c, r ), key( c, r + 1 ) ); }
	const END = key( 9, 3 ), GREEN = [ '3,2', '4,2', '7,4', '8,4', '0,4', '1,4' ];
	const trees = GREEN.flatMap( ( p ) => { // each well inside its own block
		const [ c, r ] = p.split( ',' ).map( Number ), q = [ key( c, r ), key( c + 1, r ), key( c + 1, r + 1 ), key( c, r + 1 ) ].map( ( n ) => nodes[ n ] );
		return Array.from( { length: 5 }, ( _, i ) => { const u = 0.24 + 0.52 * ( ( i % 3 ) / 2 ), v = 0.3 + 0.4 * ( i > 2 ? 1 : 0 ) + rnd() * 0.08, at = ( k ) => lerp( lerp( q[ 0 ][ k ], q[ 1 ][ k ], u ), lerp( q[ 3 ][ k ], q[ 2 ][ k ], u ), v ); return [ at( 'x' ), at( 'y' ), 0.075 + rnd() * 0.05 ]; } );
	} );
	let from = key( 1, 5 ), flat = false, dist = [], back = [], front = 0, walked = 0, route = [], S = 1, SY = 1, ox = 0, oy = 0, told = false, order = 0;

	function solve() {
		dist = nodes.map( () => Infinity );
		back = [];
		dist[ END ] = 0;
		const open = new Set( [ END ] );
		order = 0;
		while ( open.size ) {
			let n = - 1;
			for ( const q of open ) if ( n < 0 || dist[ q ] < dist[ n ] ) n = q;
			open.delete( n );
			if ( n === from ) break;
			for ( const [ m, e ] of next[ n ] || [] ) {
				if ( flat && e.stairs ) continue;
				const d = dist[ n ] + e.d;
				if ( d < dist[ m ] ) { dist[ m ] = d; back[ m ] = n; open.add( m ); }
			}
		}
		route = [ from ];
		while ( route.at( - 1 ) !== END && back[ route.at( - 1 ) ] !== undefined ) route.push( back[ route.at( - 1 ) ] );
		front = walked = 0;
		told = false;
		ui.say( 'Looking for the shortest way\u2026', false );
		ui.wake();
	}
	const XY = ( n ) => ui.tall ? [ ox + n.y * S, oy + n.x * SY ] : [ ox + n.x * S, oy + n.y * SY ];
	ui.toggle( 'Avoid stairs', false, ( v ) => { flat = v; solve(); } );
	const spots = [ key( 1, 5 ), key( 0, 0 ), key( 4, 6 ), key( 2, 2 ), key( 11, 6 ), key( 5, 0 ) ];
	ui.button( 'Start somewhere else', () => { from = spots[ ( spots.indexOf( from ) + 1 ) % spots.length ]; solve(); }, { main: true } );
	ui.stage.addEventListener( 'click', ( e ) => {
		if ( e.target.tagName !== 'CANVAS' ) return;
		const b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
		let best = - 1, d = 1e9;
		nodes.forEach( ( n, i ) => { const p = XY( n ), q = Math.hypot( p[ 0 ] - x, p[ 1 ] - y ); if ( q < d && i !== END ) { d = q; best = i; } } );
		from = best;
		solve();
	} );
	ui.stage.classList.add( 'can-tap' );
	solve();
	return {
		layout() {
			const pad = ui.tall ? 30 : 46, top = ui.tall ? 62 : 66, a = ui.tall ? ROWS - 1 : COLS - 1, b = ui.tall ? COLS - 1 : ROWS - 1;
			S = ( ui.w - pad * 2 ) / a;
			SY = ( ui.h - top - pad ) / b;
			ox = pad;
			oy = top;
		},
		frame( dt ) {
			const { ctx, w, h } = ui, far = dist[ from ], found = front >= far;
			if ( ui.calm ) { front = far + 1; walked = far; }
			else if ( ! found ) front += dt * 430;
			else if ( walked < far ) walked = Math.min( far, walked + dt * 260 );
			const at = ( c, r ) => XY( nodes[ key( c, r ) ] );
			// blocks: buildings, and three parks
			for ( let r = 0; r < ROWS - 1; r ++ ) for ( let c = 0; c < COLS - 1; c ++ ) {
				const q = [ at( c, r ), at( c + 1, r ), at( c + 1, r + 1 ), at( c, r + 1 ) ], m = [ 0, 1 ].map( ( i ) => ( q[ 0 ][ i ] + q[ 1 ][ i ] + q[ 2 ][ i ] + q[ 3 ][ i ] ) / 4 ), inset = Math.min( 0.26, 11 / Math.min( S, SY ) + 0.06 );
				const green = GREEN.includes( `${ c },${ r }` );
				const p = q.map( ( v ) => [ lerp( v[ 0 ], m[ 0 ], inset ), lerp( v[ 1 ], m[ 1 ], inset ) ] ), tall = ( c * 7 + r * 13 ) % 4;
				ui.poly( p, green ? '#17463C' : [ '#1B2853', '#1F2E5E', '#18244B', '#233468' ][ tall ] );
				if ( ! green ) ui.poly( p.map( ( v ) => [ lerp( v[ 0 ], m[ 0 ], 0.16 ), lerp( v[ 1 ], m[ 1 ], 0.16 ) - 2 - tall ] ), [ '#25356C', '#2A3D7A', '#212F61', '#304486' ][ tall ] );
			}
			for ( const [ x, y, r ] of trees ) { const p = XY( { x, y } ); ui.disc( p[ 0 ], p[ 1 ], r * Math.min( S, SY ) * 1.25, '#2B7A5B' ); ui.disc( p[ 0 ] - 1, p[ 1 ] - 2, r * Math.min( S, SY ) * 0.75, '#3B9A73' ); }
			// the paths, lit as far as the search has come
			ctx.lineCap = 'round';
			for ( const e of edges ) {
				const a = nodes[ e.a ], b = nodes[ e.b ], p = XY( a ), q = XY( b );
				ui.line( [ p, q ], '#34457F', 5 );
				const near = dist[ e.a ] <= dist[ e.b ] ? [ e.a, p, q ] : [ e.b, q, p ], k = flat && e.stairs ? 0 : clamp( ( front - dist[ near[ 0 ] ] ) / e.d );
				if ( k > 0 && dist[ near[ 0 ] ] < Infinity ) ui.line( [ near[ 1 ], [ lerp( near[ 1 ][ 0 ], near[ 2 ][ 0 ], k ), lerp( near[ 1 ][ 1 ], near[ 2 ][ 1 ], k ) ] ], alpha( C.sky, found ? 0.32 : 0.8 ), 5 );
				if ( e.stairs ) { // stairs: rungs across the path
					const dx = q[ 0 ] - p[ 0 ], dy = q[ 1 ] - p[ 1 ], l = Math.hypot( dx, dy ), nx = - dy / l * 6, ny = dx / l * 6;
					for ( let i = 3; i < 8; i ++ ) { const f = i / 10; ui.line( [ [ p[ 0 ] + dx * f - nx, p[ 1 ] + dy * f - ny ], [ p[ 0 ] + dx * f + nx, p[ 1 ] + dy * f + ny ] ], flat ? C.red : C.pale, 2.2 ); }
				}
			}
			if ( ! found ) for ( const n of nodes.keys() ) { const g = front - dist[ n ]; if ( g > 0 && g < 90 ) { const p = XY( nodes[ n ] ); ui.glow( p[ 0 ], p[ 1 ], 22, C.sky, 0.7 * ( 1 - g / 90 ) ); } }
			// the way, and somebody walking it
			if ( found ) {
				let left = walked;
				const pts = [ XY( nodes[ route[ 0 ] ] ) ];
				for ( let i = 1; i < route.length && left > 0; i ++ ) {
					const d = dist[ route[ i - 1 ] ] - dist[ route[ i ] ], f = Math.min( 1, left / d ), p = XY( nodes[ route[ i - 1 ] ] ), q = XY( nodes[ route[ i ] ] );
					pts.push( [ lerp( p[ 0 ], q[ 0 ], f ), lerp( p[ 1 ], q[ 1 ], f ) ] );
					left -= d;
				}
				ctx.lineJoin = 'round';
				ui.line( pts, C.white, 11 );
				ui.line( pts, '#E0660F', 7 );
				const p = pts.at( - 1 );
				if ( walked < far ) ui.person( p[ 0 ], p[ 1 ] + 4, 7, C.amber );
			}
			const s = XY( nodes[ from ] ), e = XY( nodes[ END ] ), bob = pop( clamp( ui.t * 1.5 ) );
			ui.disc( s[ 0 ], s[ 1 ], 9, C.white, C.ink, 4 );
			ctx.fillStyle = C.amber;
			ctx.beginPath(); ctx.moveTo( e[ 0 ], e[ 1 ] + 2 ); ctx.bezierCurveTo( e[ 0 ] - 24 * bob, e[ 1 ] - 22, e[ 0 ] - 19 * bob, e[ 1 ] - 50 * bob, e[ 0 ], e[ 1 ] - 50 * bob ); ctx.bezierCurveTo( e[ 0 ] + 19 * bob, e[ 1 ] - 50 * bob, e[ 0 ] + 24 * bob, e[ 1 ] - 22, e[ 0 ], e[ 1 ] + 2 ); ctx.fill();
			ui.disc( e[ 0 ], e[ 1 ] - 31 * bob, 7 * bob, C.night );
			const tag = ( t, x, y, bg, fg ) => { ctx.font = `700 13px "Inter", system-ui, sans-serif`; const tw = ctx.measureText( t ).width + 16; x = clamp( x, tw / 2 + 6, w - tw / 2 - 6 ); ui.box( x - tw / 2, y, tw, 25, bg ); ui.text( t, x, y + 17, 13, fg, 700, 'center' ); };
			tag( 'You', s[ 0 ], s[ 1 ] > h - 60 ? s[ 1 ] - 40 : s[ 1 ] + 15, C.white, C.ink );
			tag( 'The event', e[ 0 ], e[ 1 ] + 11, C.amber, C.ink );
			const m = Math.round( far / 10 ) * 10, x = ui.tall ? 14 : 24;
			ui.text( found ? `${ m } m` : 'Searching', x, 34, ui.tall ? 21 : 26, C.white, 800 );
			const climbs = route.slice( 1 ).filter( ( n, i ) => next[ n ].some( ( [ q, d ] ) => q === route[ i ] && d.stairs ) ).length;
			if ( found ) ui.text( `${ Math.max( 1, Math.round( far / 75 ) ) } min walk${ climbs ? ', with stairs' : ', no stairs' }`, x, 53, 13, climbs ? C.pale : C.mint, 700 );
			if ( found && walked >= far && ! told ) { told = true; ui.say( climbs ? 'That way has stairs. Press \u201CAvoid stairs\u201D, or tap the map to start there.' : 'Found, with no stairs. Tap the map to start somewhere else.' ); }
			return ! ( found && walked >= far );
		},
	};
};
