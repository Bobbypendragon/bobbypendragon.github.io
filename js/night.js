// The Night Shift: a showcase (Dec 2026). An office of cats handles one lunch order, and the visitor walks around it: how AI
// work is split up, where it goes wrong and why a person decides. js/night-room.js draws the room; if it can't run, the
// story still works over a still picture. Everything said here is scripted: a replay of a made-up lunch, no live AI.

const root = document.querySelector( '.night' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const clockText = root.querySelector( '.night-clock span' );
const clockBar = root.querySelector( '.night-clock i' );
const tagLayer = root.querySelector( '.night-tags' );
const live = root.querySelector( '.night-live' );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
const side = window.matchMedia( '(max-width: 59.99em) and (orientation: landscape) and (max-height: 30em)' ); // a phone held sideways (css/night-side.css)
const reduce = () => calm.matches;
const small = phone.matches || navigator.connection?.saveData === true;
const model = import( small ? '../models/night-phone.model.js?v=38ea66d8' : '../models/night.model.js?v=38ea66d8' ); // the big download starts first, while the drawing code loads
model.catch( () => 0 );
let room = null, run = 0, started = false, tagsOn = false, inside = null;

const el = ( tag, props = {}, ...kids ) => {
	const n = document.createElement( tag );
	for ( const [ k, v ] of Object.entries( props ) ) {
		if ( k === 'on' ) n.addEventListener( 'click', v );
		else if ( k in n && k !== 'list' ) n[ k ] = v;
		else n.setAttribute( k, v );
	}
	n.append( ...kids.filter( ( x ) => x !== null && x !== undefined ) );
	return n;
};
const wait = ( ms ) => new Promise( ( r ) => setTimeout( r, reduce() ? 0 : ms ) );

// ---------------------------------------------------------------- the card
function show( { kicker, title, text = [], body = [], buttons = [], tone = '', small } ) {
	card.className = 'night-card' + ( tone ? ' is-' + tone : '' );
	const h = el( 'h1', { tabIndex: - 1 }, title );
	card.replaceChildren(
		...( kicker ? [ el( 'p', { className: 'night-kicker' }, kicker ) ] : [] ), h,
		...text.map( ( t ) => el( 'p', {}, t ) ), ...body,
		...( buttons.length ? [ el( 'div', { className: 'night-buttons' }, ...buttons ) ] : [] ),
		...( small ? [ el( 'p', { className: 'night-small' }, small ) ] : [] ),
	);
	card.scrollTop = 0;
	if ( started ) h.focus( { preventScroll: true } );
	fit();
}
const button = ( label, on, cls = 'btn-line' ) => el( 'button', { type: 'button', className: cls, on }, label );
const main = ( label, on ) => button( label, on, 'btn-stage' );
const say = ( t ) => { live.textContent = ''; setTimeout( () => { live.textContent = t; }, 60 ); };
function reply( text, tone = '' ) { // an answer under the choices
	let p = card.querySelector( '.night-reply' );
	if ( ! p ) card.append( p = el( 'p', { className: 'night-reply' } ) ); // a scene keeps a place for it, so its buttons don't move
	p.className = 'night-reply' + ( tone ? ' is-' + tone : '' );
	p.textContent = text;
	say( text );
	fit();
	const nav = card.querySelector( '.night-nav' ), end = nav ? nav.getBoundingClientRect().top : card.getBoundingClientRect().bottom; // only the card scrolls, never the page: the room has to stay in view
	card.scrollTop += Math.max( 0, p.getBoundingClientRect().bottom + 8 - end );
}
const time = ( label, minutes ) => { // the clock on the wall, the one in the corner and how much of the night is gone
	clockText.textContent = label;
	clockBar.style.transform = `scaleX(${ Math.min( 1, Math.max( 0.02, ( minutes - 705 ) / 435 ) ).toFixed( 3 ) })`;
	room?.time( minutes );
};
const tags = ( on ) => { tagsOn = on; tagLayer.classList.toggle( 'is-on', on ); };

// ---------------------------------------------------------------- inside a head
const HEADS = {
	bob: {
		name: 'Bob', job: 'splits the work', words: [ 'lunch', '35', 'cards', 'count', 'who?', 'done?' ],
		told: '\u201CGet lunch ready for 35 people.\u201D', sees: 'What each cat is good at.', sure: 'Only that both pieces are finished. Not that they\u2019re right.',
	},
	coco: {
		name: 'Coco', job: 'makes the dish cards', words: [ 'Cheese', 'vegetarian', 'BBQ', 'meat', 'Garden', 'vegetarian', 'Pepperoni', '?' ],
		told: '\u201CMake a card for each dish, with its label.\u201D', sees: 'Four dishes. Three labels.', sure: '\u201C100%! All four cards are done.\u201D',
	},
	nickel: {
		name: 'Nickel', job: 'does the count', words: [ '35', '9', '26', '\u00D7 2', '\u00F7 8', '2.25', '6.5', '10' ],
		told: '\u201C35 guests, 9 vegetarian, 2 slices each.\u201D', sees: 'Only the counts. No names.', sure: 'Yes. Nickel used a calculator instead of guessing.',
	},
	rex: {
		name: 'Rex', job: 'guards the data', words: [ 'names?', 'diets', 'ID no.', 'stop', 'counts', 'ok' ],
		told: '\u201CStop private data the job doesn\u2019t need.\u201D', sees: 'Every file, before any cat does.', sure: 'About columns. A private note hidden in a sentence can slip past.',
	},
};
const row = ( k, v, cls = '' ) => el( 'div', { className: cls }, el( 'dt', {}, k ), el( 'dd', {}, v ) );
const crew = ( now ) => el( 'div', { className: 'night-crew' + ( now ? ' is-short' : '' ), role: 'group', 'aria-label': 'Look inside a head' }, ...[ 'rex', 'bob', 'coco', 'nickel' ].map( ( who ) => { const h = HEADS[ who ]; // everyone, always one tap apart
	const b = el( 'button', { type: 'button', on: () => look( who ) }, el( 'strong', {}, h.name ), el( 'span', {}, h.job ) );
	if ( who === now ) b.setAttribute( 'aria-current', 'true' );
	return b;
} ) );
function look( who ) {
	if ( who === inside ) return;
	if ( who === 'mochi' ) {
		room?.mood( 'mochi', 'idle' );
		reply( 'That\u2019s Mochi. Not AI, just asleep.' );
		return;
	}
	const h = HEADS[ who ];
	if ( ! h ) return;
	run ++; // whatever was playing stops here
	started = true;
	leaveHead();
	inside = who;
	acts = {};
	tags( false );
	clear();
	night();
	room?.shot( who );
	room?.lamp( who, 1 );
	room?.mood( who, 'glad' );
	room?.think( who, h.words );
	show( {
		kicker: `Inside ${ h.name }\u2019s head`, title: `${ h.name } ${ h.job }.`,
		body: [ el( 'dl', { className: 'night-head' }, row( 'Told', h.told ), row( 'Can see', h.sees ), row( 'Sure?', h.sure, 'is-unsure' ) ), crew( who ), el( 'div', { className: 'night-nav' }, el( 'div', { className: 'night-buttons' }, stop ? main( 'Back to the tour', () => visit( stop ) ) : main( 'Follow a lunch order', () => visit( 1 ) ), button( 'Whole office', () => visit( 0 ), 'night-link' ) ) ) ],
	} );
}
function leaveHead() {
	inside = null;
	room?.think( null );
}

// ---------------------------------------------------------------- the tour
// A showcase, not a game: every scene plays by itself, nothing has to be solved, and Next, Previous, the numbers and
// Whole office always work (Dec 25, 2026). The things to tap are extras.
const CARDS = [ [ 'Cheese', 'Vegetarian', 'vegetarian' ], [ 'BBQ Chicken', 'Contains meat', 'contains meat' ], [ 'Garden Veggie', 'Vegetarian', 'vegetarian' ], [ 'Brooklyn Pepperoni', 'Vegetarian', '' ] ];
const WRONG = 3, CATS = [ 'bob', 'coco', 'nickel' ], ALL = [ 'rex', ...CATS ];
const STOPS = [ opening, door, split, work, review, instruct, morning ];
const NAMES = [ 'The whole office', 'Rex checks the file', 'Bob splits the job', 'Two cats at work', 'The mistake', 'The fix', 'Morning' ];
let stop = 0, acts = {}; // acts: what tapping something in the room does at this stop
function clear() { // the room as it is between scenes, whichever one the visitor comes from
	if ( ! room ) return;
	room.untrace();
	room.speak( null );
	room.list( false );
	room.cards( false );
	room.card( WRONG, { label: 'Vegetarian', state: '' } );
	room.clearBoards();
	room.door( false );
	room.leave();
	for ( const k of ALL ) { room.gaze( k, undefined ); room.mood( k, 'idle' ); }
}
function night( lit = {}, low = 0.12 ) { // which lamps are on
	room?.lamp( 'dawn', 0, 0.9 );
	room?.lamp( 'moon', 1, 0.9 );
	for ( const k of [ ...ALL, 'table' ] ) room?.lamp( k, lit[ k ] ?? low, 1.8 );
}
function visit( i ) {
	const mine = ++ run;
	started = true;
	stop = i;
	acts = {};
	leaveHead();
	tags( false );
	clear();
	STOPS[ i ]( () => mine !== run );
}
const marks = () => el( 'ol', { className: 'night-marks', 'aria-label': 'The tour' }, ...NAMES.slice( 1 ).map( ( n, k ) => {
	const b = el( 'button', { type: 'button', 'aria-label': `${ k + 1 }: ${ n }`, on: () => visit( k + 1 ) }, String( k + 1 ) );
	if ( k + 1 === stop ) b.setAttribute( 'aria-current', 'step' );
	return el( 'li', { className: k + 1 <= stop ? 'is-done' : '' }, b );
} ) );
function scene( { body = [], extra = [], first = null, answers = false, ...rest } ) { // a stop's card: the way on is always there
	const last = stop === STOPS.length - 1;
	show( { ...rest, body: [ ...body, ...( extra.length ? [ el( 'div', { className: 'night-buttons is-extra' }, ...extra ) ] : [] ), ...( answers ? [ el( 'p', { className: 'night-reply is-empty' } ) ] : [] ), el( 'div', { className: 'night-nav' }, marks(), el( 'div', { className: 'night-buttons' }, ...[
		first || ( last ? null : main( 'Next', () => visit( stop + 1 ) ) ), button( 'Previous', () => visit( stop - 1 ), 'night-link' ), button( 'Whole office', () => visit( 0 ), 'night-link' ),
	].filter( Boolean ) ) ) ] } );
}

function opening() {
	time( '11:52 p.m.', 712 );
	room?.shot( 'wide' );
	night( { rex: 0.85, bob: 0.85, coco: 0.85, nickel: 0.85, table: 0.5 } );
	for ( const k of CATS ) room?.mood( k, 'work' );
	show( {
		kicker: 'The Night Shift', title: 'I went home. The cats are still working.',
		text: [ 'Meet the crew, or follow one lunch order through the night.' ],
		body: [ crew(), el( 'p', { className: 'night-small' }, 'A scripted replay of a made-up lunch. No live AI.' ),
			el( 'div', { className: 'night-nav' }, el( 'div', { className: 'night-buttons' }, main( 'Follow a lunch order', () => visit( 1 ) ), el( 'a', { className: 'night-link', href: card.dataset.office }, 'See the real one' ) ) ) ],
	} );
	tags( true );
}

async function door( gone ) {
	time( '11:58 p.m.', 718 );
	room?.shot( 'list' );
	night( { rex: 1 }, 0.06 );
	const covered = [ false, false, false ];
	const flip = ( i, on = ! covered[ i ] ) => {
		covered[ i ] = on;
		room?.cover( i, on );
		card.querySelectorAll( '.night-toggle' )[ i ]?.setAttribute( 'aria-pressed', String( on ) );
	};
	const verdict = () => {
		const [ names, diets, ids ] = covered, good = names && ids && ! diets;
		room?.mood( 'rex', good ? 'glad' : 'sad' );
		reply( good ? 'Only the diets go in.' : diets ? 'Now nobody can tell who\u2019s vegetarian.' : `Lunch doesn\u2019t need ${ names ? 'ID numbers' : ids ? 'names' : 'names or ID numbers' }.`, good ? '' : 'no' );
	};
	let mine = false; // the visitor took over
	acts.col = ( i ) => { mine = true; flip( i ); verdict(); };
	scene( {
		kicker: 'At the door', title: 'Rex checks every file first.', answers: true, text: [ 'Lunch for 35 comes in. Rex blacks out what the cats don\u2019t need.' ],
		body: [ el( 'div', { className: 'night-options is-row' }, ...[ 'Names', 'Diets', 'IDs' ].map( ( n, i ) => el( 'button', { type: 'button', className: 'night-toggle', 'aria-pressed': 'false', 'aria-label': `Black out ${ [ 'names', 'diets', 'ID numbers' ][ i ] }`, on: () => acts.col( i ) }, n ) ) ) ],
	} );
	room?.fly( 'slot', 'list', { wait: 0.3, time: 1, lift: 0.5 } );
	await wait( 1200 );
	if ( gone() ) return;
	room?.list( true, covered.map( Number ) );
	for ( const i of [ 0, 2 ] ) {
		await wait( 1100 );
		if ( gone() || mine ) return;
		flip( i, true );
	}
	await wait( 600 );
	if ( ! gone() && ! mine ) verdict();
}

async function split( gone ) {
	time( '12:10 a.m.', 730 );
	room?.shot( 'bob' );
	night( { bob: 1 } );
	scene( { kicker: 'Splitting the work', title: 'Bob turns one job into two.', text: [ 'Small jobs are easier to do well, and easier to check.' ] } );
	room?.fly( 'list', 'bob', { time: 1.1 } );
	await wait( 900 );
	if ( ! gone() ) room?.board( 'bob', { length: 4 } );
}

async function work( gone ) {
	time( '1:20 a.m.', 800 );
	room?.shot( 'desks' );
	night( { bob: 0.5 } );
	scene( {
		kicker: 'Both at once', title: 'Coco writes the cards. Nickel does the count.', text: [ 'See what each one was told, and how sure it is.' ],
		extra: [ 'coco', 'nickel' ].map( ( w ) => button( `Inside ${ HEADS[ w ].name }\u2019s head`, () => look( w ) ) ),
	} );
	room?.fly( 'bob', 'coco', { time: 1.15 } );
	room?.fly( 'bob', 'nickel', { time: 1.5, wait: 0.12, lift: 1.9 } );
	await wait( 1000 );
	if ( gone() ) return;
	room?.lamp( 'coco', 1, 2.2 );
	room?.mood( 'coco', 'work' );
	room?.board( 'coco', { loop: true, scan: 0.9 } );
	await wait( 420 );
	if ( gone() ) return;
	room?.lamp( 'nickel', 1, 2.2 );
	room?.mood( 'nickel', 'work' );
	room?.board( 'nickel', { length: 5 } );
}

async function review( gone ) {
	time( '2:00 a.m.', 840 );
	room?.shot( 'check' );
	night( { table: 1, coco: 0.6 }, 0.35 );
	room?.board( 'coco', { length: 0.1 } );
	room?.cards( true );
	const checked = new Set();
	let turn = 0, mine = false;
	const pick = async ( i, auto ) => {
		if ( ! auto ) mine = true;
		const now = ++ turn, list = () => card.querySelectorAll( '.night-cards button' );
		list().forEach( ( b, k ) => b.classList.toggle( 'is-on', k === i ) );
		await room?.trace( i, i !== WRONG );
		if ( gone() || now !== turn ) return;
		if ( i === WRONG ) {
			room?.card( WRONG, { state: 'wrong', hop: true } );
			room?.mood( 'coco', 'sad' );
			return reply( 'The menu never says what this one is. Coco guessed, and sounded sure.', 'no' );
		}
		checked.add( i );
		list()[ i ]?.classList.add( 'is-ok' );
		reply( `The menu says ${ CARDS[ i ][ 2 ] }. ${ CARDS[ i ][ 0 ] } is right.` );
	};
	acts.pick = pick;
	scene( {
		kicker: 'The mistake', title: 'Everyone\u2019s sure. One card is wrong.', answers: true, text: [ 'Tap a card to trace it back to the menu.' ],
		body: [ el( 'div', { className: 'night-cards' }, ...CARDS.map( ( [ d, l ], i ) => el( 'button', { type: 'button', on: () => pick( i ) }, el( 'strong', {}, d ), el( 'span', { className: l === 'Vegetarian' ? 'veg' : 'meat' }, l ) ) ) ) ],
		extra: [ button( 'What if nobody checked?', () => noon( ++ run ) ) ],
	} );
	await wait( 3200 );
	if ( ! gone() && ! mine ) pick( WRONG, true );
}
async function noon( mine ) { // the same card, sent out unchecked
	acts = {};
	room?.untrace();
	room?.card( WRONG, { state: '' } );
	room?.shot( 'table' );
	scene( { tone: 'bad', kicker: 'Thursday, noon', title: 'A vegetarian guest takes the pepperoni.', text: [ 'It looked finished, so nobody checked.' ], extra: [ button( 'Back to 2 a.m.', () => visit( stop ) ) ] } );
	time( 'Thursday, noon', 1440 );
	await daylight( () => mine !== run, 0.9 );
	await wait( 1300 );
	if ( mine !== run ) return;
	room?.card( WRONG, { state: 'wrong', hop: true } );
	room?.mood( 'coco', 'sad' );
}

// each instruction is tried on another menu with a gap in it, so the visitor sees what it does
const OPTIONS = [
	[ 'Be more careful.', 'Coco guesses again. It was careful, but still didn\u2019t know what to do with a gap.' ],
	[ 'Pepperoni is meat. Fix that card.', 'That card is fixed. The next gap gets another guess.' ],
	[ 'If the menu doesn\u2019t say, don\u2019t guess. Ask me.', '' ],
];
async function instruct( gone ) {
	time( '2:08 a.m.', 848 );
	room?.shot( 'coco' );
	night( { coco: 1 } );
	room?.mood( 'coco', 'sad' );
	room?.board( 'coco', { marks: { [ WRONG ]: 'bad' }, length: 0.1 } );
	let turn = 0;
	const test = async ( i ) => {
		const now = ++ turn, bad = OPTIONS[ i ][ 1 ], old = () => gone() || now !== turn;
		card.querySelectorAll( '.night-options button' ).forEach( ( b, k ) => b.setAttribute( 'aria-pressed', String( k === i ) ) );
		const said = card.querySelector( '.night-reply' );
		said.textContent = '';
		said.className = 'night-reply is-empty';
		room?.speak( null );
		room?.mood( 'coco', 'work' );
		room?.board( 'coco', { menu: 'next', scan: 0.55, stop: true, length: 2.3 } );
		await wait( 2300 );
		if ( old() ) return;
		room?.board( 'coco', { menu: 'next', marks: { 0: 'ok', 1: 'ok', 2: 'ok', 3: bad ? 'bad' : 'ok' }, length: 0.1 } );
		room?.speak( 'coco', bad ? [ 'Chef\u2019s Special?', 'Vegetarian!' ] : [ 'Chef\u2019s Special?', 'I\u2019ll ask first.' ], bad ? 'no' : 'ask' );
		room?.mood( 'coco', bad ? 'idle' : 'glad' );
		reply( bad || 'Coco stops and asks. Same gap, no guess.', bad ? 'no' : '' );
	};
	scene( {
		kicker: 'The fix', title: 'Tell it what to do when it doesn\u2019t know.', answers: true, text: [ 'Tap an instruction to test it on next week\u2019s menu.' ],
		body: [ el( 'div', { className: 'night-options' }, ...OPTIONS.map( ( [ o ], i ) => el( 'button', { type: 'button', 'aria-pressed': 'false', on: () => test( i ) }, `\u201C${ o }\u201D` ) ) ) ],
	} );
	await wait( 2000 );
	if ( ! gone() && ! turn ) test( 2 );
}

async function daylight( gone, speed ) { // the lamps stay on until the sun is really there: a visitor can jump here right away
	await room?.sun();
	if ( gone() ) return;
	room?.lamp( 'dawn', 1, speed );
	for ( const k of [ ...ALL, 'table', 'moon' ] ) room?.lamp( k, 0, speed );
}
async function morning( gone ) {
	time( '6:48 a.m.', 1128 );
	room?.shot( 'morning' );
	room?.cards( true );
	room?.card( WRONG, { label: 'Contains meat', state: '' } );
	night( {}, 0.6 );
	scene( {
		kicker: 'Morning', title: 'It\u2019s still a draft until a person says yes.', text: [ 'The cats did the typing. I walk in and make the final call.' ],
		first: main( 'Approve it', approve ),
	} );
	await daylight( gone, 0.6 );
	await wait( 900 );
	if ( gone() || ! room ) return;
	room.door( true );
	room.mood( 'rex', 'glad' );
	await wait( 500 );
	if ( gone() ) return;
	for ( const k of CATS ) room.gaze( k, - 0.75 );
	await Promise.race( [ room.arrive(), wait( 9000 ) ] );
	if ( ! gone() ) for ( const k of CATS ) room.gaze( k, undefined );
}
function approve() {
	time( '7:00 a.m.', 1140 );
	room?.fly( 'table', 'sky', { time: 2, lift: 3.2 } );
	for ( const k of ALL ) room?.mood( k, 'glad' );
	scene( {
		tone: 'good', kicker: 'Sent', title: 'That\u2019s how I build with AI.',
		body: [ el( 'ol', { className: 'night-lessons' },
			el( 'li', {}, 'Share only what the job needs.' ), el( 'li', {}, 'Split big jobs into small ones.' ),
			el( 'li', {}, 'Trace answers back to the source.' ), el( 'li', {}, 'Say what to do when it doesn\u2019t know.' ), el( 'li', {}, 'A person makes the final call.' ) ) ],
		first: el( 'a', { className: 'btn-stage', href: card.dataset.office }, 'See the real one' ),
	} );
}
root.addEventListener( 'keydown', ( e ) => { if ( e.key === 'Escape' && ( inside || stop ) ) visit( inside ? stop : 0 ); } );

// ---------------------------------------------------------------- layout: the card's box, the free space beside it, the name tags
function fit() {
	if ( ! room ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches && ! side.matches ) room.setFree( { x: 0, y: 44, w: s.width, h: Math.max( 120, c.top - s.top - 50 ) } );
	else {
		const left = c.right - s.left;
		room.setFree( { x: left + 8, y: 20, w: Math.max( 200, s.width - left - 24 ), h: s.height - 40 } );
	}
}
const TAGS = [ [ 'rex', 'Rex' ], [ 'bob', 'Bob' ], [ 'coco', 'Coco' ], [ 'nickel', 'Nickel' ] ].map( ( [ who, name ] ) => {
	const n = el( 'span', { className: 'night-tag', 'aria-hidden': 'true', on: () => look( who ) }, name ); // the same as the buttons in the card
	tagLayer.append( n );
	return { who, n, css: '' };
} );
function placeTags() {
	if ( ! tagsOn || ! room ) return;
	for ( const t of TAGS ) {
		const [ x, y ] = room.tag( t.who );
		const css = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px) translate(-50%, -100%)`;
		if ( css !== t.css ) t.n.style.transform = t.css = css;
	}
}

opening();
document.documentElement.classList.add( 'night-js' );
( async () => {
	try {
		const { createRoom } = await import( './night-room.js?v=9457da8b' );
		room = await createRoom( canvas, {
			reduce, model, small, onFrame: placeTags,
			onPick: ( { who, card: i, col } ) => { // anyone can be clicked, any time
				if ( col !== undefined ) acts.col?.( col );
				else if ( i !== undefined ) acts.pick?.( i );
				else if ( who ) look( who );
			},
		} );
	} catch ( e ) {
		console.error( e );
		room = null;
		root.classList.add( 'no-3d' );
		return;
	}
	if ( inside ) { const who = inside; inside = null; look( who ); } else STOPS[ stop ]( ( ( mine ) => () => mine !== run )( ++ run ) ); // put the room where the visitor is
	fit();
	root.classList.add( 'has-3d' );
	new ResizeObserver( () => { room.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'night-lost', () => { root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.night = room; // for testing on this computer
} )();
