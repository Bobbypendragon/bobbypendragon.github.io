// The Clarke Prize: a lunch room for 200 sets itself up one job at a time, then the doors open. Every piece is one of the
// jobs on the page. The room is made up (30 by 18 m) and so is the pace: each food line serves one guest every 9 seconds.
import { C, alpha, clamp, dice, ease, lerp, pop } from './live-kit.js?v=077244c4';

const L = 30, D = 18, HALL = 5.2, EVERY = 9, ALONG = 38, WALK = 1.3, PACE = 85;
const JOBS = [
	[ 'Room', 'Book the room.' ], [ 'CAD plan', 'Draw the plan: 20 tables, 200 seats, clear aisles.' ], [ 'Food', 'Bring in the caterers.' ],
	[ 'A/V', 'Set up the screen and the sound.' ], [ 'Nametags', 'Put out 200 nametags.' ], [ 'Waste', 'Plan where the waste goes.' ], [ 'Team', 'Brief 16 people. The one in amber is me.' ],
];
const TABLES = [];
for ( let c = 0; c < 5; c ++ ) for ( let r = 0; r < 4; r ++ ) TABLES.push( [ 7.6 + c * 3.75, 4.75 + r * 2.83 ] );
const SEATS = TABLES.flatMap( ( [ u, v ], t ) => Array.from( { length: 10 }, ( _, k ) => { const a = k / 10 * Math.PI * 2 + 0.3; return { u: u + 1.12 * Math.cos( a ), v: v + 1.12 * Math.sin( a ), aisle: u - 1.88, t }; } ) );
// a food line: where it starts, the way guests move along it and the side they stand on
const LINES = [ { v: 1.75, side: 1 }, { v: 16.25, side: - 1 }, { v: 1.75, side: - 1 }, { v: 16.25, side: 1 } ].map( ( l ) => ( { ...l, at: l.v + l.side * 0.72 } ) );
const START = 3.4, END = 12.4;
const TEAM = [ [ 4.6, 0.6 ], [ 9.6, 0.6 ], [ 4.6, 17.4 ], [ 9.6, 17.4 ], [ 2.7, 5.6 ], [ 2.7, 12.4 ], [ 4.8, 6.8 ], [ 4.8, 11.2 ], [ 7.6, 9 ], [ 15.1, 9 ], [ 20.6, 9 ], [ 24.7, 5.2 ], [ 24.7, 12.8 ], [ 28.3, 14.3 ], [ 28.3, 3.4 ], [ 2.6, 9 ] ];

export default ( ui ) => {
	let build = 0, shown = - 1, phase = 'build', clockAt = 0, sides = 1, guests = [], served = [], result = 0, line = 0, longest = 0, S = 10, ox = 0, oy = 0, look = - 1;
	const chips = JOBS.map( ( [ name ], i ) => ui.button( name, () => { look = look === i ? - 1 : i; if ( phase === 'build' ) build = Math.max( build, i + 1 ); ui.say( JOBS[ i ][ 1 ] ); }, { pressed: false } ) );
	const br = document.createElement( 'span' );
	br.className = 'live-break';
	ui.bar.append( br );
	const pick = ui.choice( 'Food lines', [ [ 1, '1' ], [ 2, '2' ], [ 4, '4' ] ], 1, ( v ) => { sides = v; open(); } );
	ui.button( 'Open the doors', () => open(), { main: true } );

	function open() {
		phase = 'lunch';
		build = JOBS.length + 1;
		look = - 1;
		clockAt = result = longest = 0;
		const rnd = dice( 11 ), order = SEATS.map( ( _, i ) => i ).sort( ( a, b ) => ( SEATS[ a ].t % 4 - SEATS[ b ].t % 4 ) * 0.4 + rnd() - 0.5 ), next = Array( sides ).fill( 0 );
		served = Array.from( { length: sides }, () => [] );
		guests = Array.from( { length: 200 }, ( _, i ) => {
			const j = i % sides, comes = i * 0.75, seat = SEATS[ order[ i ] ], t = next[ j ] = Math.max( comes + 14, next[ j ] + EVERY );
			served[ j ].push( t );
			const way = [ [ END, LINES[ j ].at ], [ Math.max( 5.7, seat.aisle ), LINES[ j ].at ], [ Math.max( 5.7, seat.aisle ), seat.v ], [ seat.u, seat.v ] ];
			let far = 0;
			const legs = way.map( ( p, k ) => { if ( k ) far += Math.hypot( p[ 0 ] - way[ k - 1 ][ 0 ], p[ 1 ] - way[ k - 1 ][ 1 ] ); return far; } );
			return { i, j, k: served[ j ].length - 1, comes, serve: t, sits: t + ALONG + far / WALK, way, legs, seat, u: - HALL - 1.5 - rnd() * 2, v: 9 + ( rnd() - 0.5 ) * 2, coat: [ '#E9776B', '#F0B132', '#7CC4FF', '#B79BEB', '#7AD9B0', '#F2E6D0' ][ Math.floor( rnd() * 6 ) ] };
		} );
		line = Math.max( ...guests.map( ( g ) => g.sits ) );
		ui.say( 'The doors are open. 200 people want lunch.', false );
		ui.wake();
	}
	// how far back in the line somebody stands: along the wall to the door, then the hall outside
	function slot( j, n ) {
		const top = LINES[ j ].side * ( LINES[ j ].v < 9 ? 1 : - 1 ) > 0 ? 0 : 1, up = LINES[ j ].v < 9, d = n * 0.62, off = 0.85 + top * 0.85, lane = LINES[ j ].at;
		const a = START - off, b = Math.abs( 9 - lane ) - 0.9;
		if ( d < a ) return [ START - d, lane ];
		if ( d < a + b ) return [ off, lane + ( up ? 1 : - 1 ) * ( d - a ) ];
		// the hall: a first row to its end, then full rows back and forth (half rows when lines share it)
		const m = Math.floor( ( d - a - b ) / 0.62 ), way = up ? - 1 : 1, side = 1.7 * top;
		if ( sides > 1 ) { const row = Math.floor( m / 12 ), k = m % 12; return [ - 0.75 - side - row * 0.62, 9 + way * ( 0.5 + ( row % 2 ? 11 - k : k ) * 0.66 ) ]; }
		if ( m < 13 ) return [ - 0.75, 9 - 0.4 - m * 0.63 ];
		const row = Math.floor( ( m - 13 ) / 26 ), k = ( m - 13 ) % 26;
		return [ - 1.4 - row * 0.64, row % 2 ? 17.3 - k * 0.65 : 1 + k * 0.65 ];
	}
	const M = ( u, v ) => ui.tall ? [ ox + v * S, oy + ( u + HALL ) * S ] : [ ox + ( u + HALL ) * S, oy + v * S ];
	const rect = ( u, v, du, dv, fill, stroke, w ) => { const a = M( u, v ), b = M( u + du, v + dv ); ui.box( Math.min( a[ 0 ], b[ 0 ] ), Math.min( a[ 1 ], b[ 1 ] ), Math.abs( b[ 0 ] - a[ 0 ] ), Math.abs( b[ 1 ] - a[ 1 ] ), fill, stroke, w ); };
	const trace = ( pts, k, colour, w ) => { // a line that draws itself
		const p = pts.map( ( q ) => M( ...q ) ), len = p.slice( 1 ).map( ( q, i ) => Math.hypot( q[ 0 ] - p[ i ][ 0 ], q[ 1 ] - p[ i ][ 1 ] ) );
		let go = len.reduce( ( a, b ) => a + b, 0 ) * k;
		const out = [ p[ 0 ] ];
		len.forEach( ( l, i ) => { if ( go <= 0 ) return; const f = Math.min( 1, go / l ); out.push( [ lerp( p[ i ][ 0 ], p[ i + 1 ][ 0 ], f ), lerp( p[ i ][ 1 ], p[ i + 1 ][ 1 ], f ) ] ); go -= l; } );
		if ( out.length > 1 ) ui.line( out, colour, w );
	};
	// on a phone the room stands on end, and names go beside it so they never land on a table
	const label = ( s, u, v, k, out = 0 ) => { const p = M( u, ui.tall && out ? out < 0 ? - 0.7 : D + 0.7 : v ); ui.text( s, p[ 0 ], p[ 1 ] + 4, 12.5, alpha( C.pale, k ), 700, ui.tall && out ? out < 0 ? 'right' : 'left' : 'center' ); };
	const amount = ( i ) => clamp( build - i ), hot = ( i ) => look === i ? 0.5 + 0.5 * Math.sin( ui.t * 6 ) : 0;

	return {
		layout() {
			if ( ui.h < ui.w * 0.95 ) ui.tall = false; // a short phone: lie the room down instead
			const top = ui.tall ? 54 : 54, W = ui.w - 24, H = ui.h - top - 14, long = L + HALL + 0.6;
			S = ui.tall ? Math.min( W / D, H / long ) : Math.min( W / long, H / D );
			ox = ui.tall ? ( ui.w - D * S ) / 2 : ( ui.w - long * S ) / 2;
			oy = top + ( H - ( ui.tall ? long : D ) * S ) / 2;
		},
		start() { if ( ui.calm ) { build = JOBS.length + 1; } },
		frame( dt ) {
			if ( ui.calm ) { build = JOBS.length + 1; if ( phase === 'lunch' ) clockAt = line + 1; }
			if ( phase === 'build' ) {
				build = Math.min( JOBS.length + 1, build + dt * 0.8 );
				const i = Math.min( JOBS.length - 1, Math.floor( build ) );
				if ( i !== shown && look < 0 ) { shown = i; ui.say( JOBS[ i ][ 1 ], false ); }
				if ( build >= JOBS.length + 1 && ! ui.calm ) open();
			} else if ( clockAt < line ) clockAt = Math.min( line, clockAt + dt * PACE );
			chips.forEach( ( b, i ) => { b.classList.toggle( 'is-done', build > i + 0.4 ); b.setAttribute( 'aria-pressed', String( look === i ) ); } );

			// 0, 1: the room, then the plan drawn over it
			const room = ease( amount( 0 ) * 1.2 ), cad = amount( 1 );
			ui.ctx.save();
			ui.ctx.globalAlpha = room;
			rect( - HALL, 0, HALL, D, '#0E1838' );
			rect( 0, 0, L, D, hot( 0 ) ? '#22346E' : '#152150' );
			ui.ctx.restore();
			if ( cad > 0 ) for ( let g = 2; g < L; g += 2 ) { ui.line( [ M( g, 0 ), M( g, D ) ], alpha( C.sky, 0.07 * cad ) ); if ( g < D ) ui.line( [ M( 0, g ), M( L, g ) ], alpha( C.sky, 0.07 * cad ) ); }
			trace( [ [ 0, 7.4 ], [ 0, 0 ], [ L, 0 ], [ L, D ], [ 0, D ], [ 0, 10.6 ] ], room, C.pale, 2.5 );
			label( 'Doors', - 0.05, 9, clamp( room - ( phase === 'lunch' ? 1 : 0 ) ) );
			TABLES.forEach( ( [ u, v ], i ) => {
				const k = clamp( cad * 2.2 - i * 0.055 );
				if ( k <= 0 ) return;
				const p = M( u, v );
				ui.disc( p[ 0 ], p[ 1 ], S * 0.76 * pop( k ), i % 10 === 4 ? '#2A5C8C' : '#24356F', hot( 1 ) ? C.amber : C.sky, 1.2 );
				for ( let n = 0; n < 10 && k > 0.6; n ++ ) { const s = SEATS[ i * 10 + n ], q = M( s.u, s.v ); ui.disc( q[ 0 ], q[ 1 ], S * 0.17, null, alpha( C.sky, 0.5 ) ); }
			} );
			// 2: food
			const food = pop( amount( 2 ) );
			if ( food > 0 ) for ( const [ v, on ] of [ [ 1.75, true ], [ 16.25, sides > 1 || phase === 'build' ] ] ) {
				rect( START, v - 0.36, ( END - START ) * food, 0.72, on ? '#F4E9D2' : '#4A5688', hot( 2 ) ? C.amber : null, 3 );
				for ( let n = 0; n < 9 * food; n ++ ) { const p = M( START + 0.55 + n, v ); ui.disc( p[ 0 ], p[ 1 ], S * 0.24, on ? [ '#D9573B', '#4F9A5B', '#E5A93A' ][ n % 3 ] : '#39457A' ); }
				if ( phase === 'build' ) label( 'Food', ( START + END ) / 2, v < 9 ? 3 : 15, amount( 2 ), v < 9 ? - 1 : 1 );
			}
			// 3: screen and sound
			const av = pop( amount( 3 ) );
			if ( av > 0 ) {
				rect( L - 0.55, 9 - 3 * av, 0.35, 6 * av, C.sky );
				const p = M( L - 0.4, 9 );
				ui.glow( p[ 0 ], p[ 1 ], S * 4, C.sky, 0.24 * av + hot( 3 ) * 0.4 );
				for ( const v of [ 4.6, 13.4 ] ) rect( L - 1, v - 0.35, 0.6, 0.7, '#5C6FB0' );
				if ( phase === 'build' ) label( 'Screen', L - 2.4, 9, amount( 3 ) );
			}
			// 4: nametags, 5: waste
			const tags = pop( amount( 4 ) ), waste = pop( amount( 5 ) );
			if ( tags > 0 ) for ( const v of [ 5.9, 10.2 ] ) {
				rect( 3.4, v, 0.75, 1.9 * tags, '#F4E9D2', hot( 4 ) ? C.amber : null, 3 );
				for ( let n = 0; n < 8; n ++ ) rect( 3.54 + ( n % 2 ) * 0.3, v + 0.15 + Math.floor( n / 2 ) * 0.42 * tags, 0.2, 0.26, n % 3 ? '#24356F' : C.amber );
				if ( phase === 'build' ) label( 'Nametags', 3.8, v < 9 ? 5.2 : 12.9, amount( 4 ), v < 9 ? - 1 : 1 );
			}
			if ( waste > 0 ) for ( const v of [ 2.2, 15.8 ] ) {
				[ '#4F9A5B', '#3E7CC0', '#8791AB' ].forEach( ( c, n ) => rect( 25.7 + n * 0.8, v - 0.34 * waste, 0.62, 0.68 * waste, c, hot( 5 ) ? C.amber : null, 3 ) );
				if ( phase === 'build' ) label( 'Waste', 26.8, v < 9 ? 3.6 : 14.6, amount( 5 ), v < 9 ? - 1 : 1 );
			}
			// guests
			const now = clockAt;
			let eating = 0, waiting = 0;
			const gone = served.map( ( s ) => { let n = 0; while ( n < s.length && s[ n ] <= now ) n ++; return n; } );
			for ( const g of guests ) {
				if ( now < g.comes ) continue;
				let to;
				if ( now < g.serve ) { to = slot( g.j, g.k - gone[ g.j ] ); waiting ++; }
				else if ( now < g.serve + ALONG ) to = [ lerp( START, END, ( now - g.serve ) / ALONG ), LINES[ g.j ].at ];
				else if ( now < g.sits ) {
					const d = ( now - g.serve - ALONG ) * WALK, k = g.legs.findIndex( ( l ) => l >= d ), a = g.way[ Math.max( 0, k - 1 ) ], b = g.way[ Math.max( 0, k ) ], f = k > 0 ? ( d - g.legs[ k - 1 ] ) / Math.max( 0.001, g.legs[ k ] - g.legs[ k - 1 ] ) : 0;
					to = [ lerp( a[ 0 ], b[ 0 ], f ), lerp( a[ 1 ], b[ 1 ], f ) ];
				} else { to = [ g.seat.u, g.seat.v ]; eating ++; }
				const e = ui.calm ? 1 : 1 - Math.exp( - dt * 9 );
				g.u = lerp( g.u, to[ 0 ], e );
				g.v = lerp( g.v, to[ 1 ], e );
				const p = M( g.u, g.v ), wait = now < g.serve ? clamp( ( now - g.comes ) / 700 ) : 0;
				ui.above( p[ 0 ], p[ 1 ], Math.max( 2.3, S * 0.27 ), now >= g.sits ? C.mint : wait > 0.35 ? C.red : g.coat );
			}
			longest = Math.max( longest, waiting );
			// 6: the team, and me
			const crew = amount( 6 );
			if ( crew > 0 ) TEAM.forEach( ( [ u, v ], i ) => {
				const k = ease( crew * 2 - i * 0.05 ), me = i === 15, p = M( lerp( - 4, u, k ), lerp( 9, v, k ) );
				if ( me || hot( 6 ) ) ui.glow( p[ 0 ], p[ 1 ], S * 1.5, C.amber, me ? 0.55 : hot( 6 ) * 0.5 );
				ui.above( p[ 0 ], p[ 1 ], Math.max( 3.8, S * 0.32 ), me ? C.amber : C.white, me ? '#2B2420' : '#5A6EA8' );
				if ( me ) ui.text( 'Me', p[ 0 ], p[ 1 ] - Math.max( 8, S * 0.62 ), 12.5, alpha( C.amber, k ), 800, 'center' );
			} );
			// the count
			const x = ui.tall ? 14 : ox, y = ui.tall ? 26 : 36;
			if ( phase === 'build' ) ui.text( 'Lunch for 200', x, y, ui.tall ? 17 : 22, C.white, 800 );
			else {
				const m = Math.ceil( now / 60 ), w = ui.text( `${ m } min`, x, y, ui.tall ? 22 : 28, clockAt >= line ? C.mint : C.white, 800 );
				ui.text( `${ eating } of 200 eating${ waiting ? `, ${ waiting } in line` : '' }`, ui.tall ? x : x + w + 14, ui.tall ? y + 18 : y - 2, 14, waiting > 60 ? C.red : C.pale, 700 );
				if ( clockAt >= line && ! result ) {
					result = m;
					ui.say( sides === 1 ? `One food line: the last guest eats after ${ m } minutes. Try 4 lines.` : `${ sides } food lines: everyone is eating after ${ m } minutes.` );
				}
			}
			return phase === 'build' || clockAt < line || look >= 0;
		},
	};
};
