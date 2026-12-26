// The Rehearsal: the story (Dec 2026). Coco plans lunch for 200; the visitor tests the plan on a model and finds who it forgot.
// The crowd is a real simulation (js/rehearsal-sim.js), so the times shown are measured, not written here. The venue,
// the event and the guests are made up, and Coco's lines are scripted: no live AI.
import { FLOOR, RULES, clock, lunchSeat, rehearse } from './rehearsal-sim.js?v=9457da8b';
import { createChart, createTags } from './rehearsal-view.js?v=9457da8b';

const root = document.querySelector( '.night' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const clockText = root.querySelector( '.night-clock' );
const liveText = root.querySelector( '.night-live' );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
let still = calm.matches; // kept, because the room asks for every guest on every frame
calm.addEventListener( 'change', () => { still = calm.matches; } );
const reduce = () => still;
const small = phone.matches || navigator.connection?.saveData === true;
const model = import( small ? '../models/rehearsal-phone.model.js?v=38ea66d8' : '../models/rehearsal.model.js?v=38ea66d8' ); // the big download starts first, while the drawing code loads
model.catch( () => 0 );
const tags = createTags( root );
let room = null, run = 0, started = false, onGuest = null, onPlace = null, free = { x: 0, y: 0, w: 1, h: 1 };

const el = ( tag, props = {}, ...kids ) => {
	const n = document.createElement( tag );
	for ( const [ k, v ] of Object.entries( props ) ) {
		if ( k === 'on' ) n.addEventListener( 'click', v );
		else if ( k in n ) n[ k ] = v;
		else n.setAttribute( k, v );
	}
	n.append( ...kids );
	return n;
};
const wait = ( ms ) => new Promise( ( r ) => setTimeout( r, reduce() ? 0 : ms ) );
const button = ( label, on, cls = 'btn-line' ) => el( 'button', { type: 'button', className: cls, on }, label );
const main = ( label, on ) => button( label, on, 'btn-stage' );
const say = ( t ) => { liveText.textContent = ''; setTimeout( () => { liveText.textContent = t; }, 60 ); };
function show( { kicker, title, text = [], body = [], buttons = [], tone = '', small } ) {
	card.className = 'night-card' + ( tone ? ' is-' + tone : '' );
	const h = el( 'h1', { tabIndex: - 1 }, title );
	card.replaceChildren( el( 'p', { className: 'night-kicker' }, kicker ), h, ...text.map( ( t ) => el( 'p', {}, t ) ), ...body,
		...( buttons.length ? [ el( 'div', { className: 'night-buttons' }, ...buttons ) ] : [] ), ...( small ? [ el( 'p', { className: 'night-small' }, small ) ] : [] ) );
	card.scrollTop = 0;
	if ( started ) h.focus( { preventScroll: true } );
	fit();
}
function reply( text, tone = '' ) {
	let p = card.querySelector( '.night-reply' );
	if ( ! p ) card.append( p = el( 'p', {} ) );
	p.className = 'night-reply' + ( tone ? ' is-' + tone : '' );
	p.textContent = text;
	say( text );
	fit();
	p.scrollIntoView( { block: 'nearest' } );
}
const go = ( fn, ...a ) => { started = true; onGuest = onPlace = null; room?.find( false ); tags.set(); const mine = ++ run; fn( () => mine !== run, ...a ); };
const time = ( s, late = false ) => { clockText.textContent = s; clockText.classList.toggle( 'is-late', late ); };

// ---------------------------------------------------------------- the plan, and the ones tried so far
let share = 0, picks = new Set(), everyone = false, broken = false, tried = [];
const planOf = () => ( { stairs: share, second: picks.has( 'second' ), waves: picks.has( 'waves' ), first: everyone, lifts: broken ? 1 : 2 } );
const nameOf = () => [ `${ share * 100 }% stairs`, picks.has( 'second' ) && '2nd stair', picks.has( 'waves' ) && 'waves' ].filter( Boolean ).join( ', ' );
const by = clock( RULES.target ), TOP = FLOOR * 2;
const chart = ( past = tried ) => { // as wide as the card, and shorter on a short screen
	const box = getComputedStyle( card ), w = card.clientWidth - parseFloat( box.paddingLeft ) - parseFloat( box.paddingRight );
	return createChart( past, broken ? 26 : 15, Math.max( 240, Math.round( w ) ), innerHeight < 720 ? 104 : 134 );
};
const rows = () => room?.rows( tried.map( ( p ) => [ p.name, p.at, p.ok ? 'good' : 'bad' ] ) );
const done = ( r ) => { const c = chart( tried.slice( 0, - 1 ) ); c.set( r.curve, r.ok ? 'good' : 'bad' ); return c.el; };

// where labels sit on the model
const AT = { lift: [ 1.3, - 0.62, 0.5 ], stairs: [ - 1.95, - 0.6, 0.86 ], second: [ 2.45, - 0.6, 0.86 ], lunch: [ - 0.35, - 0.62, TOP + 0.4 ], talk: [ - 0.35, - 0.62, 0.34 ], car: [ 1.75, - 0.1, TOP + 0.62 ] };
const LOOKS = [ [ 'hall', 'All' ], [ 'lift', 'Lift' ], [ 'stairs', 'Stairs' ], [ 'lunch', 'Lunch' ] ];

// Play a plan in the model. The camera follows the action (cuts: when to look where) until the visitor picks a place.
async function play( gone, name, kicker, cuts, note = '' ) {
	const plan = planOf(), c = chart();
	room?.gate( ! plan.second );
	room?.mood( 'watch' );
	if ( ! broken ) { room?.lamp( 'house', 1 ); room?.lamp( 'key', 0.7 ); }
	c.set( [ [ 0, 0 ] ] );
	const count = el( 'p', { className: 'reh-count' }, '0 at lunch' );
	let look = '', chosen = false, star = null, at = 0;
	const aim = ( k ) => {
		if ( k === look ) return;
		look = k;
		room?.shot( k, k === 'last' ? star : null );
		for ( const b of looks.children ) b.setAttribute( 'aria-pressed', String( b.dataset.look === ( k === 'last' ? 'lift' : k ) ) );
	};
	const pick = ( k ) => { chosen = true; aim( k ); };
	const looks = el( 'div', { className: 'reh-looks', role: 'group', 'aria-label': 'Look at' }, ...LOOKS.map( ( [ k, label ] ) => { const b = button( label, () => pick( k ), 'reh-look' ); b.dataset.look = k; return b; } ) );
	show( { kicker, title: 'The talk is over. Lunch!', text: note ? [ note ] : [], body: [ c.el, el( 'div', { className: 'reh-status' }, count, el( 'button', { type: 'button', className: 'reh-look', 'aria-label': 'Skip to the end', on: () => room?.skip() }, 'Skip' ) ), ...( room && ! reduce() ? [ looks ] : [] ) ] } );
	aim( cuts[ 0 ][ 1 ] );
	onPlace = ( k ) => pick( k === look ? 'hall' : { second: 'stairs', star: 'last' }[ k ] || k );
	const tick = ( s ) => {
		const waiting = s.liftLine.length;
		if ( star === null && waiting > 12 && s.t > RULES.guests * RULES.doorEvery && s.settled ) room.star( star = s.liftLine.at( - 1 ).i ); // nobody joins after this
		if ( ! chosen ) { const cut = cuts.findLast( ( q ) => s.t >= q[ 0 ] )[ 1 ]; aim( cut === 'last' && star === null ? 'hall' : cut ); }
		if ( performance.now() - at < 100 && ! s.done ) return;
		at = performance.now();
		time( `${ clock( s.t ) } p.m.`, s.t > RULES.target );
		const queue = waiting + s.lines[ 0 ].length + s.lines[ 1 ].length, a = star === null ? null : s.people[ star ], climbing = s.climbing + s.lines[ 0 ].length + s.lines[ 1 ].length;
		c.set( [ ...s.curve, [ s.t, s.seated ] ] );
		count.textContent = `${ s.seated } at lunch` + ( queue ? `, ${ queue } waiting` : '' );
		tags.set( {
			...( broken ? { car: { at: AT.car, text: 'One lift broken', tone: 'hot' } } : {} ),
			...( waiting ? { lift: { at: AT.lift, text: `${ waiting } waiting`, tone: waiting > 60 ? 'hot' : '' } } : {} ),
			...( climbing ? { stairs: { at: AT.stairs, text: `${ climbing } on the stairs` } } : {} ),
			...( s.seated ? { lunch: { at: AT.lunch, text: `${ s.seated } at lunch`, tone: 'good' } } : {} ),
			...( a && look !== 'lunch' && a.state !== 'eats' ? { star: { at: () => { const g = room.guest( star ); return [ g[ 0 ], g[ 1 ], g[ 2 ] + 0.2 ]; }, text: a.state === 'queues' ? `Last in line: ${ Math.max( 1, Math.floor( a.waited / 60 ) ) } min` : 'Finally!', tone: 'gold' } } : {} ),
		} );
	};
	const result = room ? await room.run( plan, name, tick ) : rehearse( plan ).finish();
	if ( gone() ) return null;
	onPlace = null;
	room?.star( null );
	time( `${ clock( result.last ) } p.m.`, ! result.ok );
	tried = [ ...tried.filter( ( p ) => p.name !== name ), { name, at: clock( result.last ), ok: result.ok, curve: result.curve } ];
	if ( tried.length > 4 ) tried.splice( 1, 1 ); // the first plan stays, to compare with
	rows();
	c.set( result.curve, result.ok ? 'good' : 'bad' );
	count.textContent = `${ result.seated } at lunch`;
	say( `The last guest sits down at ${ clock( result.last ) }. ${ result.seated } of 200 guests are at lunch.` );
	await wait( 1100 );
	tags.set();
	return gone() ? null : result;
}

// ---------------------------------------------------------------- choosing a plan: what you pick shows on the model
function controls( test ) {
	const out = el( 'output', {}, '' ), slider = el( 'input', { type: 'range', min: 0, max: 100, step: 10, value: share * 100 } );
	const paint = () => {
		const plan = planOf(), people = rehearse( plan ).people, up = people.filter( ( a ) => a.stairs ), right = plan.second ? up.filter( ( a ) => a.p[ 0 ] > - 0.2 ).length : 0; // as the crowd splits
		const changed = share > 0 || picks.size > 0;
		out.textContent = `${ share * 100 }%`;
		slider.setAttribute( 'aria-valuetext', `${ share * 100 }% by the stairs` );
		test.disabled = ! changed;
		room?.plan( plan );
		room?.gate( ! plan.second );
		tags.set( {
			...( broken ? { car: { at: AT.car, text: 'One lift broken', tone: 'hot' } } : {} ),
			...( up.length < 200 ? { lift: { at: AT.lift, text: `${ 200 - up.length } by the lift`, tone: 'lift' } } : {} ),
			...( up.length - right > 0 ? { stairs: { at: AT.stairs, text: `${ up.length - right } by the stairs`, tone: 'stairs' } } : {} ),
			...( right ? { second: { at: AT.second, text: `${ right } here`, tone: 'stairs' } } : {} ),
			lunch: { at: AT.lunch, text: 'Lunch' },
		} );
	};
	const change = () => { card.querySelector( '.night-reply' )?.remove(); paint(); fit(); }; // the reply was about the last try
	slider.addEventListener( 'input', () => { share = slider.valueAsNumber / 100; change(); } );
	const toggle = ( k, label ) => el( 'button', { type: 'button', className: 'night-toggle', 'aria-pressed': String( picks.has( k ) ), on: ( e ) => {
		if ( picks.has( k ) ) picks.delete( k ); else picks.add( k );
		e.currentTarget.setAttribute( 'aria-pressed', String( picks.has( k ) ) );
		change();
	} }, label );
	paint();
	return [ el( 'label', { className: 'reh-range' }, el( 'span', {}, 'Send by the stairs ', out ), slider ),
		el( 'div', { className: 'night-options' }, toggle( 'second', 'Open the second stair' ), toggle( 'waves', 'Two waves, 3 minutes apart' ) ) ];
}
// what slowed a plan down, from who sat down last
const why = ( r ) => {
	const at = clock( r.last );
	if ( ! share ) return picks.has( 'waves' ) ? `Still ${ at }. Two waves shorten the queue, but the lift is just as slow.` : `Still ${ at }. The second stair is open, but nobody was told to use it.`;
	if ( r.by === 'lift' ) return `${ at }. The lift is still the slow part. Send more people by the stairs.`;
	return `${ at }. Now the stairs are the slow part. ${ picks.has( 'second' ) ? 'Send fewer people that way.' : 'Open the second one, or send fewer people.' }`;
};
const CUTS = { // seconds after noon, and where to look
	coco: [ [ 0, 'hall' ], [ 48, 'lift' ], [ 165, 'lunch' ], [ 270, 'hall' ], [ 430, 'last' ] ],
	yours: [ [ 0, 'hall' ], [ 45, 'stairs' ], [ 120, 'lift' ], [ 200, 'hall' ], [ 285, 'lunch' ] ],
	all: [ [ 0, 'lift' ], [ 62, 'hall' ], [ 130, 'stairs' ], [ 205, 'hall' ], [ 285, 'lunch' ] ],
};

// ---------------------------------------------------------------- the beats
function opening() {
	const mine = ++ run;
	share = 0;
	picks = new Set();
	everyone = broken = false;
	tried = [];
	onGuest = onPlace = null;
	tags.set();
	time( '12:00 p.m.' );
	room?.reset();
	room?.rows( [] );
	room?.gate( true );
	room?.mood( 'idle' );
	room?.gaze();
	room?.shot( 'wide' );
	room?.lamp( 'moon', 1, 0.8 );
	room?.lamp( 'dawn', 0, 0.8 );
	room?.lamp( 'house', 1, 0.8 );
	room?.lamp( 'key', 0.8, 0.8 );
	if ( room ) setTimeout( () => { // once the room has settled: where they are, where lunch is, how Coco sends them
		if ( mine !== run ) return;
		room.routes( 'lift' );
		tags.set( { talk: { at: AT.talk, text: '200 hungry guests' }, lunch: { at: AT.lunch, text: 'Lunch' } } );
	}, reduce() ? 0 : 1500 );
	show( {
		kicker: 'The Rehearsal', title: 'The talk ends at noon. Lunch is two floors up.',
		body: [ el( 'blockquote', { className: 'night-note' }, 'Coco\u2019s plan: everyone takes the lift. Easy!' ) ],
		buttons: [ main( 'Run Coco\u2019s plan', () => go( first ) ) ],
		small: 'A made-up venue, with scripted lines. The crowd is simulated live in your browser.',
	} );
}
async function first( gone ) {
	const r = await play( gone, 'Coco\u2019s plan', 'Rehearsing Coco\u2019s plan', CUTS.coco );
	if ( ! r ) return;
	room?.shot( 'coco' );
	room?.mood( 'sad' );
	show( {
		tone: 'bad', kicker: 'Too late', title: `The last guest sits down at ${ clock( r.last ) }.`,
		text: [ `Lunch starts at ${ by }. At one point, ${ r.peak } people were waiting for the lift.` ], body: [ done( r ) ],
		buttons: [ main( 'Fix the plan', () => go( fix ) ) ],
	} );
}
function fix( gone, note = '' ) {
	time( '12:00 p.m.' );
	const test = main( 'Test it', () => go( test1 ) );
	show( {
		kicker: 'Your turn', title: `Get everyone to lunch by ${ by }.`,
		text: everyone ? [ 'The guests who need the lift go first.' ] : [],
		body: controls( test ), buttons: [ test ],
	} );
	room?.shot( 'hall' );
	room?.mood( 'idle' );
	if ( note ) reply( note, 'no' );
}
async function test1( gone ) {
	const r = await play( gone, nameOf(), 'Rehearsing your plan', CUTS.yours );
	if ( ! r ) return;
	if ( r.ok ) return go( everyone ? good : fast, r );
	room?.mood( 'sad' );
	await wait( 300 );
	if ( ! gone() ) go( fix, why( r ) );
}
function fast( gone, r ) {
	room?.shot( 'party' );
	room?.mood( 'glad' );
	room?.reveal( 'seats' );
	show( {
		kicker: 'Coco is thrilled', title: `\u201CEveryone\u2019s at lunch by ${ clock( r.last ) }! Can I send it?\u201D`,
		body: [ done( r ), el( 'p', { className: 'reh-count' }, `${ r.seated } of 200 at lunch` ) ],
		buttons: [ main( 'Send the plan', () => go( sent ) ), button( 'Wait. Who\u2019s missing?', () => go( find ) ) ],
	} );
}
async function sent( gone ) {
	time( 'Event day, 12:30 p.m.', true );
	room?.shot( 'stuck' );
	room?.mood( 'sad' );
	room?.reveal( true );
	await wait( 700 );
	if ( gone() ) return;
	show( {
		tone: 'bad', kicker: 'On the day', title: 'Three guests are still downstairs.',
		text: [ 'The plan was fast for almost everyone. Nobody asked who it left behind.' ],
		buttons: [ main( 'Go back to the rehearsal', () => go( meet ) ) ],
	} );
}
async function find( gone ) {
	room?.shot( 'lunch' );
	room?.mood( 'watch' );
	room?.reveal( 'seats' );
	if ( room ) { // one label over the three ringed seats
		const seats = room.crowd().stuck.map( ( a ) => lunchSeat( a.seat ).p ), mean = ( k ) => seats.reduce( ( s, p ) => s + p[ k ], 0 ) / seats.length;
		tags.set( { seats: { at: [ mean( 0 ), mean( 1 ), TOP + 0.34 ], text: '3 empty seats', tone: 'gold' } } );
	}
	room?.find( true );
	onGuest = () => go( meet );
	show( {
		kicker: 'Look closer', title: 'Three seats are empty. Where are the guests?',
		text: [ room ? 'Tap one of them in the model.' : 'They\u2019re not in the lift, and not at a table.' ],
		buttons: [ button( 'Show me', () => go( meet ) ) ],
	} );
	await wait( 2600 );
	if ( gone() ) return;
	tags.set();
	room?.shot( 'ground' );
}
const WHO = { 58: 'Wheelchair', 124: 'Stroller', 186: 'Cane' };
function meet() {
	time( 'Rehearsal' );
	room?.shot( 'stuck' );
	room?.reveal( true );
	room?.mood( 'sad' );
	if ( room ) tags.set( Object.fromEntries( room.crowd().stuck.map( ( a ) => [ 'who' + a.i, { at: [ a.p[ 0 ], a.p[ 1 ], 0.2 ], text: WHO[ a.i ] } ] ) ) );
	const bad = [
		[ 'Make it even faster.', 'Faster for whom? The same three guests are still at the bottom of the stairs.' ],
		[ 'Send everyone by the lift again.', `Then everyone gets lunch, but not until ${ clock( rehearse( {} ).finish().last ) }.` ],
		[ 'Ask who needs the lift. They go first.', null ],
	];
	show( {
		kicker: 'Fix the goal', title: 'They can\u2019t take the stairs.',
		text: [ 'Coco was told to be fast. Nobody said \u201Ceveryone\u201D. What do you tell Coco?' ],
		body: [ el( 'div', { className: 'night-options' }, ...bad.map( ( [ o, no ] ) => el( 'button', { type: 'button', on: ( e ) => {
			if ( ! no ) return go( again );
			e.currentTarget.disabled = true;
			reply( no, 'no' );
		} }, o ) ) ) ],
	} );
}
async function again( gone ) {
	everyone = true;
	const playing = play( gone, 'For everyone', 'Rehearsing for everyone', CUTS.all, 'Six guests need the lift, so they go first.' );
	room?.reveal( 'all' );
	const r = await playing;
	if ( ! r ) return;
	if ( r.ok ) return go( good, r );
	go( fix, `All 200 made it, but at ${ clock( r.last ) }. ${ why( r ).replace( /^[^.]*\. /, '' ) }` );
}
function good( gone, r ) {
	room?.shot( 'party' );
	room?.mood( 'glad' );
	room?.reveal( 'all' );
	room?.confetti();
	show( {
		tone: 'good', kicker: 'Nobody left behind', title: `All ${ r.seated } guests, by ${ clock( r.last ) }.`,
		body: [ done( r ) ],
		buttons: [ main( 'Approve the plan', () => go( ending ) ) ],
	} );
}
function morning() {
	room?.reveal( false );
	room?.lamp( 'dawn', 1, 0.4 );
	for ( const k of [ 'moon', 'key' ] ) room?.lamp( k, 0, 0.4 );
	room?.lamp( 'house', 0.35, 0.4 );
}
async function ending( gone ) {
	time( 'Morning' );
	morning();
	room?.shot( 'wide' );
	room?.mood( 'glad' );
	await wait( 900 );
	if ( gone() ) return;
	const links = card.dataset;
	show( {
		kicker: 'Ready for the day', title: 'That\u2019s how I plan with AI.',
		body: [ el( 'ol', { className: 'reh-lessons' }, ...[ 'Rehearse it.', 'Measure it.', 'Ask who\u2019s missing.', 'A person decides.' ].map( ( s ) => el( 'li', {}, s ) ) ),
			el( 'p', {}, 'This room is based on the event planner I built. My team uses it.' ) ],
		buttons: [ el( 'a', { className: 'btn-stage', href: links.planner }, 'See the real one' ), button( 'Break a lift', () => go( breaks ) ), el( 'a', { className: 'btn-line', href: links.night }, 'Visit the Night Shift' ), button( 'Play again', opening ) ],
	} );
}

// ---------------------------------------------------------------- one more round: a lift breaks on the morning of the event
function breaks( gone, note = '' ) {
	if ( ! broken ) { broken = true; everyone = true; tried = []; rows(); }
	time( '12:00 p.m.' );
	morning();
	const test = main( 'Test it', () => go( test2 ) );
	show( {
		kicker: 'What if?', title: `One lift just broke. Can you still make ${ by }?`,
		body: controls( test ), buttons: [ test ],
	} );
	room?.shot( 'hall' );
	room?.mood( 'idle' );
	if ( note ) reply( note, 'no' );
}
async function test2( gone ) {
	const r = await play( gone, nameOf(), 'Rehearsing with one lift', CUTS.yours );
	if ( ! r ) return;
	if ( ! r.ok ) return go( breaks, why( r ) );
	room?.shot( 'party' );
	room?.mood( 'glad' );
	room?.confetti();
	const links = card.dataset;
	show( {
		tone: 'good', kicker: 'Plan B works', title: `One lift, and all ${ r.seated } guests by ${ clock( r.last ) }.`,
		text: [ 'Now there\u2019s a plan B before anyone needs it.' ], body: [ done( r ) ],
		buttons: [ el( 'a', { className: 'btn-stage', href: links.planner }, 'See the real one' ), button( 'Play again', opening ) ],
	} );
}

// ---------------------------------------------------------------- layout
function fit() {
	if ( ! room ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches ) free = { x: 0, y: 44, w: s.width, h: Math.max( 120, c.top - s.top - 50 ) };
	else { const left = c.right - s.left; free = { x: left + 8, y: 20, w: Math.max( 200, s.width - left - 24 ), h: s.height - 40 }; }
	room.setFree( free );
}

opening();
document.documentElement.classList.add( 'night-js' );
( async () => {
	try {
		const { createRoom } = await import( './rehearsal-room.js?v=9457da8b' );
		room = await createRoom( canvas, { reduce, model, small, onPick: ( i ) => onGuest?.( i ), onFrame: () => { if ( room ) tags.place( room, free ); },
			onTap: ( x, y ) => { const k = onPlace && tags.nearest( x, y ); if ( k && k !== 'car' ) onPlace( k ); } } );
	} catch ( e ) {
		console.error( e );
		room = null;
		root.classList.add( 'no-3d' );
		return;
	}
	if ( ! started ) opening();
	fit();
	root.classList.add( 'has-3d' );
	new ResizeObserver( () => { room.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'night-lost', () => { root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.night = room; // for testing on this computer
} )();
