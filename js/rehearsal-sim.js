// The Rehearsal's crowd (Dec 2026): 200 toy guests leave a talk on the ground floor and find lunch two floors up.
// A real, repeatable simulation with no drawing in it, so the story also works without 3D and can be tested alone.
// Everything is in the model's own units: x to the right, y to the back, z up. Times are seconds after noon.
// The building, the event and the guests are made up. Every assumption is in RULES.

export const RULES = {
	guests: 200, metres: 18,          // one unit of the model stands for this many metres
	walk: 1.25, stairPace: 0.75,      // metres a second; slower on the stairs
	doorEvery: 0.5,                   // one guest leaves the hall every half second
	lifts: 2, liftHolds: 10, liftTravel: 20, boardEach: 1.2, leaveEach: 1, liftWait: 6,
	stairEvery: 1.1,                  // one guest starts up a stair every 1.1 seconds
	wave: 180, target: 480,
};
export const FLOOR = 0.66;
export const NEEDS = [ 23, 58, 91, 124, 157, 186 ]; // six guests can't take the stairs: three wheelchairs, two prams, one cane
const SIZE = { 23: 3, 58: 3, 91: 3, 124: 2, 157: 2, 186: 1 };
export const LIFT_X = [ 1.55, 1.95 ];
const TOP = FLOOR * 2;

function dice( seed ) { return () => { seed = ( seed * 1664525 + 1013904223 ) >>> 0; return seed / 4294967296; }; }

export const hallSeat = ( i ) => [ - 1.2 + ( i % 20 ) * 0.095, - 0.2 + Math.floor( i / 20 ) * 0.078, 0 ];
export const TABLES = [ - 0.46, - 0.13, 0.2, 0.53 ];
export function lunchSeat( i ) { // four long tables, 25 a side
	const side = i % 2 ? 1 : - 1, table = Math.floor( i / 2 ) % 4, along = Math.floor( i / 8 );
	return { p: [ - 1.42 + along * 0.1, TABLES[ table ] + side * 0.085, TOP ], aisle: TABLES[ table ] + side * 0.155 };
}
const liftSlot = ( i ) => { const r = Math.floor( i / 40 ), k = i % 40; return [ r % 2 ? - 1.4 + k * 0.085 : 1.915 - k * 0.085, - 0.3 - r * 0.095, 0 ]; };
const stairSlot = ( s, i ) => { const r = Math.floor( i / 24 ), k = i % 24; return [ s ? 2.1 - k * 0.075 : - 1.62 + k * 0.075, - 0.66 + r * 0.09, 0 ]; };
export const stairPath = ( s ) => { // a switchback: two flights a floor
	const out = s ? 2.68 : - 2.22, near = s ? 2.26 : - 1.78, p = [];
	for ( let f = 0; f < 2; f ++ ) {
		const z = f * FLOOR;
		p.push( [ near, - 0.5, z ], [ out, - 0.5, z + FLOOR / 2 ], [ out, - 0.05, z + FLOOR / 2 ], [ near, - 0.05, z + FLOOR ] );
		if ( ! f ) p.push( [ near, - 0.5, z + FLOOR ] );
	}
	return p;
};

// plan: { stairs: share sent by the stairs, second: both stairs open, waves: two groups, first: the lift is kept for those who need it, lifts: how many work }
export function rehearse( plan = {} ) {
	const R = RULES, rnd = dice( 7 ), n = R.guests, pace = R.walk / R.metres;
	const order = [ ...Array( n ).keys() ].map( ( i ) => ( { i, d: ( i % 20 ) * - 0.02 + rnd() } ) ).sort( ( a, b ) => a.d - b.d ).map( ( q ) => q.i );
	// who is told to take the stairs: a plain share of the room, unless somebody says who can't
	const mix = [ ...Array( n ).keys() ].map( ( i ) => ( { i, d: rnd() } ) ).sort( ( a, b ) => a.d - b.d ).map( ( q ) => q.i );
	const forced = [ 58, 124, 186 ]; // in the plain share, three of the six land on the stairs
	const list = mix.filter( ( i ) => ! NEEDS.includes( i ) );
	const byStairs = new Set( ! plan.stairs ? [] : [ ...( plan.first ? [] : forced ), ...list ].slice( 0, Math.round( n * plan.stairs ) ) );
	const people = [ ...Array( n ).keys() ].map( ( i ) => ( {
		i, p: hallSeat( i ).slice(), route: [], next: null, state: 'sits', since: 0, waited: 0, needs: NEEDS.includes( i ), size: SIZE[ i ] || 1,
		stairs: byStairs.has( i ), pace: pace * ( 0.88 + rnd() * 0.24 ) * ( NEEDS.includes( i ) ? 0.85 : 1 ), off: ( rnd() - 0.5 ) * 0.05, seat: 0, face: - 1, climb: false, wave: 0,
	} ) );
	const wave = ( i ) => plan.waves && hallSeat( i )[ 1 ] > 0.15 ? 1 : 0;
	for ( const a of people ) a.wave = wave( a.i );
	const leaving = [ [], [] ];
	for ( const i of plan.first ? [ ...NEEDS, ...order.filter( ( q ) => ! NEEDS.includes( q ) ) ] : order ) leaving[ wave( i ) ].push( i );
	const out = [ { from: 0, k: 0 }, { from: R.wave, k: 0 } ];
	mix.forEach( ( i, k ) => { people[ i ].seat = k; } );
	const liftLine = [], lines = [ [], [] ], stairFree = [ 0, 0 ];
	const cars = LIFT_X.map( ( x, k ) => ( { x, z: 0, state: k < ( plan.lifts ?? R.lifts ) ? 'open' : 'broken', t: k * 4, in: [], load: 0, next: 0 } ) );
	const stuck = [], curve = [ [ 0, 0 ] ]; // guests at lunch, every six seconds
	let slow = null; // who sat down last
	let t = 0, seated = 0, last = 0, peak = 0, longest = 0;

	const go = ( a, route, next, climb = false ) => { a.route = route.map( ( p ) => p.slice() ); a.next = next; a.climb = climb; a.state = 'walks'; };
	function toLunch( a ) {
		const s = lunchSeat( a.seat ), door = a.p[ 0 ] < - 1.5 ? - 1.55 : 1.25;
		go( a, [ [ door, - 0.3 + a.off, TOP ], [ door, s.aisle, TOP ], [ s.p[ 0 ], s.aisle, TOP ], s.p ], () => { a.state = 'eats'; a.face = s.aisle > s.p[ 1 ] ? 1 : - 1; seated ++; last = t; slow = a; } );
	}
	function join( a ) {
		a.since = t;
		if ( a.stairs ) {
			if ( a.needs ) { stuck.push( a ); return go( a, [ [ - 1.3, - 0.5, 0 ], [ - 1.58 + stuck.length * 0.2, - 0.58, 0 ] ], () => { a.state = 'stuck'; } ); }
			const s = plan.second && a.p[ 0 ] > - 0.2 ? 1 : 0;
			a.state = 'queues';
			a.line = lines[ s ];
			a.slot = ( k ) => stairSlot( s, k );
			lines[ s ].push( a );
		} else {
			a.state = 'queues';
			a.line = liftLine;
			a.slot = liftSlot;
			if ( plan.first && a.needs ) liftLine.splice( liftLine.filter( ( q ) => q.needs ).length, 0, a );
			else liftLine.push( a );
		}
	}
	function move( a, to, d ) {
		const dx = to[ 0 ] - a.p[ 0 ], dy = to[ 1 ] - a.p[ 1 ], dz = to[ 2 ] - a.p[ 2 ], l = Math.hypot( dx, dy, dz );
		if ( l > 0.001 ) a.dir = [ dx / l, dy / l ];
		if ( l <= d ) { a.p[ 0 ] = to[ 0 ]; a.p[ 1 ] = to[ 1 ]; a.p[ 2 ] = to[ 2 ]; return d - l; }
		a.p[ 0 ] += dx / l * d; a.p[ 1 ] += dy / l * d; a.p[ 2 ] += dz / l * d;
		return - 1;
	}
	const near = ( a, p ) => Math.hypot( p[ 0 ] - a.p[ 0 ], p[ 1 ] - a.p[ 1 ] ) < 0.14;

	function step( dt = 0.5 ) {
		t += dt;
		out.forEach( ( w, g ) => {
			while ( w.k < leaving[ g ].length && t >= w.from + w.k * R.doorEvery ) {
				const a = people[ leaving[ g ][ w.k ++ ] ], left = a.stairs && ! ( plan.second && a.p[ 0 ] > - 0.2 );
				const x = left ? - 1.32 : 0.74;
				go( a, [ [ x + a.off, a.p[ 1 ], 0 ], [ x + a.off, - 0.3 + a.off, 0 ] ], () => join( a ) );
			}
		} );
		for ( const a of people ) {
			if ( a.state === 'walks' ) {
				let d = a.pace * dt * ( a.climb ? R.stairPace : 1 );
				while ( a.route.length && d >= 0 ) { d = move( a, a.route[ 0 ], d ); if ( d >= 0 ) a.route.shift(); }
				if ( ! a.route.length ) { const f = a.next; a.next = null; f(); }
			} else if ( a.state === 'queues' ) {
				move( a, a.slot( a.line.indexOf( a ) ), a.pace * dt * 1.3 );
				a.waited = t - a.since;
				longest = Math.max( longest, a.waited );
			}
		}
		lines.forEach( ( line, s ) => {
			if ( line.length && t >= stairFree[ s ] && near( line[ 0 ], stairSlot( s, 0 ) ) ) {
				const a = line.shift();
				stairFree[ s ] = t + R.stairEvery;
				go( a, stairPath( s ).map( ( [ x, y, z ] ) => [ x, y + a.off, z ] ), () => toLunch( a ), true );
			}
		} );
		for ( const c of cars ) {
			if ( c.state === 'broken' ) continue;
			c.t += dt;
			if ( c.state === 'open' ) {
				const a = liftLine[ 0 ];
				if ( a && c.load + a.size <= R.liftHolds ) {
					if ( c.t >= c.next && near( a, liftSlot( 0 ) ) ) {
						liftLine.shift();
						const k = c.in.length;
						c.in.push( a );
						c.load += a.size;
						c.next = c.t + R.boardEach * a.size;
						a.state = 'rides';
						a.car = c;
						a.spot = [ c.x - 0.1 + ( k % 3 ) * 0.1, 0.32 - Math.floor( k / 3 ) * 0.1 ];
						c.idle = c.t;
					}
				}
				if ( c.in.length && c.t >= c.next && ( ( a && c.load + a.size > R.liftHolds ) || c.load >= R.liftHolds || c.t - c.idle > R.liftWait ) ) { c.state = 'up'; c.t = 0; }
			} else if ( c.state === 'up' || c.state === 'down' ) {
				const u = Math.min( 1, c.t / R.liftTravel ), e = u * u * ( 3 - 2 * u );
				c.z = TOP * ( c.state === 'up' ? e : 1 - e );
				if ( u >= 1 ) { c.state = c.state === 'up' ? 'empties' : 'open'; c.t = 0; c.next = 0; c.idle = 0; }
			} else if ( c.t >= c.next ) { // letting people out
				const a = c.in.pop();
				if ( a ) { c.load -= a.size; c.next = c.t + R.leaveEach * a.size; a.car = null; go( a, [ [ c.x, - 0.25 + a.off, TOP ] ], () => toLunch( a ) ); }
				else { c.state = 'down'; c.t = 0; }
			}
			for ( const a of c.in ) { move( a, [ a.spot[ 0 ], a.spot[ 1 ], c.z ], 0.12 ); a.p[ 2 ] = c.z; a.dir = [ 0, - 1 ]; }
		}
		peak = Math.max( peak, liftLine.length );
		if ( t % 6 === 0 || api.done ) curve.push( [ t, seated ] );
		return ! api.done;
	}
	const api = {
		people, cars, liftLine, lines, stuck, curve, step,
		get t() { return t; },
		get seated() { return seated; },
		get peak() { return peak; },
		get climbing() { return people.reduce( ( k, a ) => k + ( a.climb && a.state === 'walks' ? 1 : 0 ), 0 ); },
		get settled() { return people.every( ( a ) => a.state !== 'sits' && ( a.state !== 'walks' || a.climb || a.p[ 2 ] > 0.01 ) ); }, // nobody is still on the way to a queue
		get done() { return seated + stuck.length >= n && stuck.every( ( a ) => a.state === 'stuck' ) || t > 3000; },
		get result() { return { last, seated, missing: n - seated, longest, peak, curve, by: slow?.stairs ? 'stairs' : 'lift', ok: last <= R.target }; },
		finish() { while ( step() ); return api.result; },
	};
	return api;
}
export const clock = ( s ) => { const m = Math.ceil( s / 60 ); return `12:${ String( m ).padStart( 2, '0' ) }`; };
