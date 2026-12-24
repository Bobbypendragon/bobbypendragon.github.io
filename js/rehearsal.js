// The Rehearsal: the story (Dec 2026). Coco plans lunch for 200; the visitor tests the plan on a model and finds who it forgot.
// The crowd is a real simulation (js/rehearsal-sim.js), so the times shown are measured, not written here. The venue,
// the event and the guests are made up, and Coco's lines are scripted: no live AI.
import { RULES, clock, rehearse } from './rehearsal-sim.js';

const root = document.querySelector( '.night' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const clockText = root.querySelector( '.night-clock' );
const liveText = root.querySelector( '.night-live' );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
const reduce = () => calm.matches;
const small = phone.matches || navigator.connection?.saveData === true;
const model = import( small ? '../models/rehearsal-phone.model.js' : '../models/rehearsal.model.js' ); // the big download starts first, while the drawing code loads
model.catch( () => 0 );
let room = null, run = 0, started = false, onGuest = null;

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
const go = ( fn, ...a ) => { started = true; onGuest = null; room?.find( false ); const mine = ++ run; fn( () => mine !== run, ...a ); };
const time = ( s ) => { clockText.textContent = s; };
const row = ( k, v, cls = '' ) => el( 'div', { className: cls }, el( 'dt', {}, k ), el( 'dd', {}, v ) );
const facts = ( ...rows ) => el( 'dl', { className: 'night-head is-counts' }, ...rows );

// ---------------------------------------------------------------- the plans tried so far
const CHANGES = [ [ 'stairs', 'Send 70% by the stairs' ], [ 'second', 'Open the second stair' ], [ 'waves', 'Go in two waves, 3 minutes apart' ] ];
let picks = new Set(), tried = [];
const planOf = ( first = false ) => ( { stairs: picks.has( 'stairs' ) ? 0.7 : 0, second: picks.has( 'second' ), waves: picks.has( 'waves' ), first } );
const by = clock( RULES.target );

// play a plan in the model, with a running count in the card
async function play( gone, plan, name, kicker ) {
	room?.gate( ! plan.second );
	room?.shot( 'hall' );
	room?.mood( 'watch' );
	room?.lamp( 'house', 1 );
	room?.lamp( 'key', 0.7 );
	const seated = el( 'dd', {}, '0 of 200' ), queue = el( 'dd', {}, '0' );
	const seatedRow = el( 'div', {}, el( 'dt', {}, 'At lunch' ), seated ), queueRow = el( 'div', {}, el( 'dt', {}, 'In a queue' ), queue );
	show( { kicker, title: 'The talk is over. Everyone\u2019s hungry.', body: [ facts( seatedRow, queueRow ) ], buttons: [ button( 'Skip to the end', () => room?.skip() ) ] } );
	let at = 0;
	const tick = ( s ) => {
		if ( performance.now() - at < 120 ) return;
		at = performance.now();
		time( `${ clock( s.t ) } p.m.` );
		seated.textContent = `${ s.seated } of 200`;
		queue.textContent = String( s.liftLine.length + s.lines[ 0 ].length + s.lines[ 1 ].length );
	};
	const result = room ? await room.run( plan, name, tick ) : rehearse( plan ).finish();
	if ( gone() ) return null;
	time( `${ clock( result.last ) } p.m.` );
	tried = [ ...tried.filter( ( r ) => r[ 0 ] !== name ), [ name, clock( result.last ), result.ok ? 'good' : 'bad' ] ].slice( - 4 );
	room?.rows( tried );
	say( `The last guest sits down at ${ clock( result.last ) }. ${ result.seated } of 200 guests are at lunch.` );
	await wait( 900 );
	return gone() ? null : result;
}

// ---------------------------------------------------------------- the beats
function opening() {
	run ++;
	picks = new Set();
	tried = [];
	onGuest = null;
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
	show( {
		kicker: 'The Rehearsal', title: 'The talk ends at noon. Lunch is two floors up.',
		text: [ 'Coco planned it for 200 guests. Test the plan tonight, while it\u2019s only a model.' ],
		body: [ el( 'blockquote', { className: 'night-note' }, 'Coco\u2019s plan: everyone takes the lift. Easy!' ) ],
		buttons: [ main( 'Run Coco\u2019s plan', () => go( first ) ) ],
		small: 'A made-up venue, with scripted lines. The crowd is simulated live in your browser.',
	} );
}
async function first( gone ) {
	const r = await play( gone, {}, 'Coco\u2019s plan', 'Rehearsing Coco\u2019s plan' );
	if ( ! r ) return;
	room?.shot( 'coco' );
	room?.mood( 'sad' );
	show( {
		tone: 'bad', kicker: 'The result', title: `The last guest sits down at ${ clock( r.last ) }.`,
		text: [ `Lunch has to start by ${ by }. At the worst point, ${ r.peak } guests were queueing for the lift.`, 'Coco sounded sure. The rehearsal checked.' ],
		buttons: [ main( 'Fix the plan', () => go( fix ) ) ],
	} );
}
function fix( gone, note = '' ) {
	room?.reset();
	time( '12:00 p.m.' );
	room?.shot( 'wide' );
	room?.mood( 'idle' );
	const test = main( 'Test it', () => go( test1 ) );
	test.disabled = ! picks.size;
	show( {
		kicker: 'Your turn', title: `Get everyone to lunch by ${ by }.`,
		text: [ 'Pick one change or a few. Then see what really happens.' ],
		body: [ el( 'div', { className: 'night-options' }, ...CHANGES.map( ( [ k, label ] ) => el( 'button', { type: 'button', className: 'night-toggle', 'aria-pressed': String( picks.has( k ) ), on: ( e ) => {
			if ( picks.has( k ) ) picks.delete( k ); else picks.add( k );
			e.currentTarget.setAttribute( 'aria-pressed', String( picks.has( k ) ) );
			test.disabled = ! picks.size;
			card.querySelector( '.night-reply' )?.remove(); // about the last try
			fit();
			room?.gate( ! picks.has( 'second' ) );
		} }, label ) ) ) ],
		buttons: [ test ],
	} );
	if ( note ) reply( note, 'no' );
}
const nameOf = () => [ picks.has( 'stairs' ) && '70% stairs', picks.has( 'second' ) && '2nd stair', picks.has( 'waves' ) && 'waves' ].filter( Boolean ).join( ' + ' );
async function test1( gone ) {
	const r = await play( gone, planOf(), nameOf(), 'Rehearsing your plan' );
	if ( ! r ) return;
	if ( r.ok ) return go( fast, r );
	room?.mood( 'sad' );
	await wait( 300 );
	if ( gone() ) return;
	const at = clock( r.last );
	go( fix, picks.has( 'waves' ) ? `Still ${ at }. Two waves make the queue shorter, but the lift is just as slow.` : `Still ${ at }. The second stair is open, but nobody was told to use it.` );
}
function fast( gone, r ) {
	room?.shot( 'coco' );
	room?.mood( 'glad' );
	show( {
		kicker: 'Coco is thrilled', title: `\u201CEveryone\u2019s at lunch by ${ clock( r.last ) }! Can I send it?\u201D`,
		body: [ facts( row( 'Last to sit', clock( r.last ) ), row( 'At lunch', `${ r.seated } of 200` ), row( 'Longest wait', `${ Math.max( 1, Math.round( r.longest / 60 ) ) } min` ) ) ],
		buttons: [ main( 'Send the plan', () => go( sent ) ), button( 'Wait. Who\u2019s missing?', () => go( find ) ) ],
	} );
}
async function sent( gone ) {
	time( 'Event day, 12:30 p.m.' );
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
function find() {
	room?.shot( 'hall' );
	room?.mood( 'watch' );
	room?.find( true );
	onGuest = () => go( meet );
	show( {
		kicker: 'Look closer', title: 'Three guests aren\u2019t at lunch. Where are they?',
		text: [ room ? 'Tap one of them in the model.' : 'They\u2019re not in the lift, and not at a table.' ],
		buttons: [ button( 'Show me', () => go( meet ) ) ],
	} );
}
function meet() {
	time( 'Rehearsal' );
	room?.shot( 'stuck' );
	room?.reveal( true );
	room?.mood( 'sad' );
	const bad = [
		[ 'Make it even faster.', 'Faster for whom? The same three guests are still at the bottom of the stairs.' ],
		[ 'Send everyone by the lift again.', `Then everyone gets lunch, but not until ${ clock( rehearse( {} ).finish().last ) }.` ],
		[ 'Ask who needs the lift. They go first.', null ],
	];
	show( {
		kicker: 'Fix the goal', title: 'They can\u2019t take the stairs.',
		text: [ 'Coco was told to be fast, so Coco was fast. Nobody said \u201Ceveryone\u201D. What do you tell Coco?' ],
		body: [ el( 'div', { className: 'night-options' }, ...bad.map( ( [ o, no ] ) => el( 'button', { type: 'button', on: ( e ) => {
			if ( ! no ) return go( again );
			e.currentTarget.disabled = true;
			reply( no, 'no' );
		} }, o ) ) ) ],
	} );
}
async function again( gone ) {
	if ( ! picks.has( 'stairs' ) ) picks.add( 'stairs' );
	const r = await play( gone, planOf( true ), 'For everyone', 'Rehearsing for everyone' );
	if ( ! r ) return;
	room?.shot( 'lunch' );
	room?.mood( 'glad' );
	room?.reveal( 'all' );
	show( {
		tone: 'good', kicker: 'The result', title: `All ${ r.seated } guests, by ${ clock( r.last ) }.`,
		text: [ 'The six guests who need the lift got it first. Everyone else still made it on time.' ],
		buttons: [ main( 'Approve the plan', () => go( ending ) ) ],
	} );
}
async function ending( gone ) {
	time( 'Morning' );
	room?.reveal( false );
	room?.shot( 'wide' );
	room?.lamp( 'dawn', 1, 0.4 );
	for ( const k of [ 'moon', 'key' ] ) room?.lamp( k, 0, 0.4 );
	room?.lamp( 'house', 0.35, 0.4 );
	room?.mood( 'glad' );
	await wait( 900 );
	if ( gone() ) return;
	const links = card.dataset;
	show( {
		kicker: 'Ready for the day', title: 'That\u2019s how I plan with AI.',
		body: [ el( 'ol', { className: 'night-lessons' }, el( 'li', {}, 'Rehearse before the day.' ), el( 'li', {}, 'Measure the plan. Don\u2019t trust how sure it sounds.' ),
			el( 'li', {}, 'Ask who the best number leaves out.' ), el( 'li', {}, 'A person decides what matters.' ) ),
		el( 'p', {}, 'This room is based on the event planner I built. My team uses it.' ) ],
		buttons: [ el( 'a', { className: 'btn-stage', href: links.planner }, 'See the real one' ), el( 'a', { className: 'btn-line', href: links.night }, 'Play the Night Shift' ), button( 'Play again', opening ) ],
	} );
}

// ---------------------------------------------------------------- layout
function fit() {
	if ( ! room ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches ) room.setFree( { x: 0, y: 44, w: s.width, h: Math.max( 120, c.top - s.top - 50 ) } );
	else { const left = c.right - s.left; room.setFree( { x: left + 8, y: 20, w: Math.max( 200, s.width - left - 24 ), h: s.height - 40 } ); }
}

opening();
document.documentElement.classList.add( 'night-js' );
( async () => {
	try {
		const { createRoom } = await import( './rehearsal-room.js' );
		room = await createRoom( canvas, { reduce, model, small, onPick: ( i ) => onGuest?.( i ) } );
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
