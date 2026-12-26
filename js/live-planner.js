// The event planner: two copies of the same building run the same lunch at the same moment. The left one sends everybody
// to the lift; the right one is the visitor's. It is the Rehearsal's own crowd simulation (js/rehearsal-sim.js), so every
// time shown is measured. The three-storey venue and its 200 guests are made up.
import { FLOOR, LIFT_X, RULES, TABLES, clock, hallSeat, rehearse, stairPath } from './rehearsal-sim.js?v=f3514b8a';
import { C, alpha, blend, clamp } from './live-kit.js?v=f3514b8a';

const PACE = 60, STEP = 0.5; // one second here is a minute there
const X0 = - 1.74, X1 = 2.2, Y0 = - 0.72, Y1 = 0.64;

export default ( ui ) => {
	const mine = { stairs: 0.7, second: true };
	let runs = [], timer = 0, told = false;
	const run = ( plan, name ) => {
		const sim = rehearse( { ...plan, first: true } ); // guests who need the lift board first, in both
		return { plan, name, sim, was: sim.people.map( ( a ) => a.p.slice() ), left: 0, over: false };
	};
	const reset = () => {
		runs = [ run( {}, 'Everyone takes the lift' ), run( { ...mine }, 'Your plan' ) ];
		told = false;
		ui.say( 'The talk is over, and lunch is two floors up. Which plan wins?', false );
		ui.wake();
	};
	ui.range( 'Send by the stairs', { min: 0, max: 90, step: 10, value: 70, show: ( v ) => `${ v }%` }, ( v ) => { mine.stairs = v / 100; clearTimeout( timer ); timer = setTimeout( reset, 220 ); } );
	ui.toggle( 'Open the second stair', true, ( v ) => { mine.second = v; reset(); } );
	ui.button( 'Run it again', reset, { main: true } );
	reset();

	function advance( r, dt ) {
		if ( r.over ) return;
		r.left += dt * PACE;
		while ( r.left >= STEP && ! r.over ) {
			r.left -= STEP;
			r.sim.people.forEach( ( a, i ) => { const w = r.was[ i ]; w[ 0 ] = a.p[ 0 ]; w[ 1 ] = a.p[ 1 ]; w[ 2 ] = a.p[ 2 ]; } );
			if ( ! r.sim.step( STEP ) ) { r.over = true; r.left = STEP; }
		}
	}
	function building( r, bx, by, bw, bh ) {
		const { ctx } = ui, s = Math.min( bw / 5.35, bh / 2.35 ), K = clamp( ( bh / s - 1.12 ) / ( FLOOR * 2 ), 0.9, 2.5 );
		const cx = bx + bw / 2, cy = by + bh - s * 0.3;
		const P = ( x, y, z ) => [ cx + s * ( ( x - 0.23 ) * 0.93 + y * 0.42 ), cy - s * ( z * K + ( y - Y0 ) * 0.36 ) ];
		const k = r.left / STEP, floors = [ [], [], [] ];
		r.sim.people.forEach( ( a, i ) => {
			const w = r.was[ i ], q = [ 0, 1, 2 ].map( ( n ) => w[ n ] + ( a.p[ n ] - w[ n ] ) * k );
			floors[ Math.min( 2, Math.floor( ( q[ 2 ] + 0.02 ) / FLOOR ) ) ].push( [ q, a ] );
		} );
		const stair = ( n, f ) => {
			const shut = n === 1 && ! ( r.plan.second && r.plan.stairs ) || ! r.plan.stairs, p = stairPath( n ).slice( f * 5, f * 5 + 5 ).map( ( v ) => P( ...v ) );
			ctx.lineJoin = 'round';
			ui.line( p, shut ? alpha( C.edge, 0.55 ) : C.edge, s * 0.1 );
			ui.line( p, shut ? alpha( C.soft, 0.2 ) : alpha( C.pale, 0.75 ), Math.max( 1.5, s * 0.035 ), [ s * 0.03, s * 0.03 ] );
		};
		for ( let f = 0; f < 3; f ++ ) {
			const z = f * FLOOR, t = 0.05;
			ui.poly( [ P( X0, Y0, z ), P( X1, Y0, z ), P( X1, Y0, z - t ), P( X0, Y0, z - t ) ], '#0F1838' );
			ui.poly( [ P( X1, Y0, z ), P( X1, Y1, z ), P( X1, Y1, z - t ), P( X1, Y0, z - t ) ], '#0C1430' );
			ui.poly( [ P( X0, Y0, z ), P( X1, Y0, z ), P( X1, Y1, z ), P( X0, Y1, z ) ], f === 2 ? '#24346A' : C.slab, C.edge );
			if ( f === 0 ) for ( let i = 0; i < 200; i ++ ) { const q = P( ...hallSeat( i ) ); ctx.fillStyle = '#33457F'; ctx.fillRect( q[ 0 ] - 1.4, q[ 1 ] - 1.4, 2.8, 2.8 ); }
			if ( f === 1 ) for ( const [ x, y ] of [ [ - 1, 0.1 ], [ - 0.4, - 0.2 ], [ 0.3, 0.2 ], [ 0.9, - 0.15 ] ] ) { const q = P( x, y, z ); ctx.fillStyle = '#2B3B70'; ctx.beginPath(); ctx.ellipse( q[ 0 ], q[ 1 ], s * 0.1, s * 0.045, 0, 0, 7 ); ctx.fill(); }
			if ( f === 2 ) for ( const y of TABLES ) ui.poly( [ P( - 1.48, y - 0.045, z ), P( 1.05, y - 0.045, z ), P( 1.05, y + 0.045, z ), P( - 1.48, y + 0.045, z ) ], C.paper );
			for ( const c of r.sim.cars ) { // the lift shafts, and the cars where they are now
				const L = c.x - 0.17, R = c.x + 0.17, A = 0.12, B = 0.42;
				if ( f < 2 ) for ( const [ x, y ] of [ [ L, A ], [ R, A ], [ L, B ], [ R, B ] ] ) ui.line( [ P( x, y, z ), P( x, y, z + FLOOR ) ], alpha( C.soft, 0.35 ) );
				if ( Math.min( 2, Math.floor( ( c.z + 0.02 ) / FLOOR ) ) === f ) {
					ui.poly( [ P( L, A, c.z ), P( R, A, c.z ), P( R, B, c.z ), P( L, B, c.z ) ], alpha( C.sky, 0.5 ), C.sky );
					ui.poly( [ P( L, B, c.z ), P( R, B, c.z ), P( R, B, c.z + 0.26 ), P( L, B, c.z + 0.26 ) ], alpha( C.sky, 0.16 ), alpha( C.sky, 0.6 ) );
				}
			}
			floors[ f ].sort( ( a, b ) => b[ 0 ][ 1 ] - a[ 0 ][ 1 ] );
			const size = Math.max( 1.8, s * 0.031 );
			if ( f !== 1 ) { const q = P( X0, Y0, z ); ui.text( f ? 'Lunch' : 'The talk', q[ 0 ] + s * 0.04, q[ 1 ] + ( ui.tall ? 15 : 19 ), ui.tall ? 12 : 13, alpha( C.pale, 0.85 ), 700 ); }
			for ( const [ q, a ] of floors[ f ] ) {
				const p = P( ...q ), st = a.state;
				ui.person( p[ 0 ], p[ 1 ], a.needs ? size * 1.15 : size, a.needs ? C.white : st === 'sits' ? '#6E82BC' : st === 'eats' ? C.mint : st === 'rides' ? C.sky : st === 'queues' ? blend( C.amber, C.red, a.waited / 150 ) : C.amber );
			}
			if ( f < 2 ) { stair( 0, f ); stair( 1, f ); }
		}
	}
	function panel( r, x, y, w, h, small ) {
		const done = r.over, res = r.sim.result, late = done && ! res.ok;
		const now = done ? res.last : r.sim.t, colour = done ? late ? C.red : C.mint : C.white;
		const big = small ? 27 : 38, top = y + ( small ? 18 : 26 );
		ui.text( r.name, x, top, small ? 13 : 15, C.pale, 700 );
		ui.text( clock( now ), x, top + big * 1.02, big, colour, 800 );
		const tx = x + ( small ? 84 : 118 ), bw = Math.min( w - ( tx - x ), small ? 190 : 260 ), by = top + big * 0.5;
		ui.text( `${ r.sim.seated } of 200 at lunch`, tx, by, 13, C.pale, 600 );
		ui.box( tx, by + 9, bw, 7, C.slab );
		ui.box( tx, by + 9, bw * r.sim.seated / 200, 7, done ? colour : C.amber );
		building( r, x, top + big * 1.15, w, y + h - top - big * 1.15 );
	}
	return {
		frame( dt ) {
			for ( const r of runs ) if ( ui.calm ) { r.sim.finish(); r.over = true; r.left = STEP; r.sim.people.forEach( ( a, i ) => { r.was[ i ] = a.p.slice(); } ); } else advance( r, dt );
			const pad = ui.tall ? 16 : 30, { w, h } = ui;
			if ( ui.tall ) {
				panel( runs[ 0 ], pad, 4, w - pad * 2, h / 2 - 6, true );
				ui.line( [ [ 0, h / 2 ], [ w, h / 2 ] ], alpha( C.edge, 0.7 ) );
				panel( runs[ 1 ], pad, h / 2 + 2, w - pad * 2, h / 2 - 6, true );
			} else {
				panel( runs[ 0 ], pad, 6, w / 2 - pad * 1.6, h - 14 );
				ui.line( [ [ w / 2, 24 ], [ w / 2, h - 24 ] ], alpha( C.edge, 0.7 ) );
				panel( runs[ 1 ], w / 2 + pad * 0.7, 6, w / 2 - pad * 1.6, h - 14 );
			}
			const [ a, b ] = runs;
			if ( a.over && b.over && ! told ) {
				told = true;
				const d = Math.round( Math.ceil( a.sim.result.last / 60 ) - Math.ceil( b.sim.result.last / 60 ) );
				ui.say( d > 0 ? `Your plan gets everyone to lunch ${ d } ${ d === 1 ? 'minute' : 'minutes' } sooner. Now you know before the day.` : d === 0 ? 'No faster. Try sending more people by the stairs.' : `Your plan is ${ - d } ${ d === - 1 ? 'minute' : 'minutes' } slower. Good to know before the day.` );
			}
			return ! ( a.over && b.over );
		},
	};
};
