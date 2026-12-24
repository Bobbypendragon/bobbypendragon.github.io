// The Night Shift: the story (Dec 2026). The visitor gives an office of cats a job and learns, by doing it, how AI work
// is split up, where it goes wrong and why a person decides. js/night-room.js draws the room; if it can't run, the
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
const model = import( small ? '../models/night-phone.model.js?v=ce3159bf' : '../models/night.model.js?v=ce3159bf' ); // the big download starts first, while the drawing code loads
model.catch( () => 0 );
let room = null, run = 0, beat = null, tagsOn = false, inside = null;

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
	if ( beat ) h.focus( { preventScroll: true } );
	fit();
}
const button = ( label, on, cls = 'btn-line' ) => el( 'button', { type: 'button', className: cls, on }, label );
const main = ( label, on ) => button( label, on, 'btn-stage' );
const say = ( t ) => { live.textContent = ''; setTimeout( () => { live.textContent = t; }, 60 ); };
function reply( text, tone = '' ) { // an answer under the choices
	let p = card.querySelector( '.night-reply' );
	if ( ! p ) card.append( p = el( 'p', { className: 'night-reply' } ) );
	p.className = 'night-reply' + ( tone ? ' is-' + tone : '' );
	p.textContent = text;
	say( text );
	fit();
	p.scrollIntoView( { block: 'nearest' } );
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
function look( who ) {
	if ( who === 'mochi' ) {
		room?.mood( 'mochi', 'idle' );
		reply( 'That\u2019s Mochi. Not AI, just asleep.' );
		return;
	}
	const h = HEADS[ who ];
	if ( ! h || ! beat?.open ) return;
	inside = who;
	tags( false );
	room?.list( false );
	room?.untrace();
	room?.shot( who );
	room?.lamp( who, 1 );
	room?.think( who, h.words );
	show( {
		kicker: `Inside ${ h.name }\u2019s head`, title: `${ h.name } ${ h.job }.`,
		body: [ el( 'dl', { className: 'night-head' }, row( 'Told', h.told ), row( 'Can see', h.sees ), row( 'Sure?', h.sure, 'is-unsure' ) ) ],
		buttons: [ main( 'Step back out', () => { leaveHead(); beat.again(); } ) ],
	} );
}
function leaveHead() {
	inside = null;
	room?.think( null );
}

// ---------------------------------------------------------------- the beats
const CARDS = [ [ 'Cheese', 'Vegetarian', 'vegetarian' ], [ 'BBQ Chicken', 'Contains meat', 'contains meat' ], [ 'Garden Veggie', 'Vegetarian', 'vegetarian' ], [ 'Brooklyn Pepperoni', 'Vegetarian', '' ] ];
const WRONG = 3;
let slips = 0, tries = 0; // how this visitor's night went: mistakes sent out, instructions that didn't work
const go = ( fn ) => { leaveHead(); tags( false ); room?.untrace(); room?.speak( null ); const mine = ++ run; beat = { open: false, again: () => 0 }; fn( () => mine !== run ); };
// a beat the visitor can wander from and come back to
const rest = ( again ) => { beat = { open: true, again }; again(); };

function opening() {
	run ++;
	slips = tries = 0;
	if ( beat ) beat = { open: false, again: () => 0 };
	leaveHead();
	time( '11:52 p.m.', 712 );
	room?.shot( 'wide' );
	for ( const k of [ 'rex', 'bob', 'coco', 'nickel' ] ) { room?.lamp( k, 0.85, 1 ); room?.mood( k, k === 'rex' ? 'idle' : 'work' ); }
	room?.lamp( 'table', 0.5, 1 );
	show( {
		kicker: 'The Night Shift', title: 'I went home. The cats are still working.',
		text: [ 'Give them a job. Catch their mistake before morning.' ],
		body: [ el( 'blockquote', { className: 'night-note' }, 'Lunch for 35 on Thursday. Some are vegetarian. Guest list and menu attached.' ) ],
		buttons: [ main( 'Slide it under the door', () => go( door ) ) ],
		small: 'A scripted replay of a made-up lunch. No live AI.',
	} );
	tags( true );
}

async function door( gone ) {
	time( '11:58 p.m.', 718 );
	room?.shot( 'list' );
	room?.lamp( 'rex', 1, 1.6 );
	for ( const k of [ 'bob', 'coco', 'nickel', 'table' ] ) room?.lamp( k, 0.06, 1.1 ); // each lights up again with its own part
	for ( const k of [ 'bob', 'coco', 'nickel' ] ) room?.mood( k, 'idle' );
	const head = { kicker: 'At the door', title: 'Rex checks every file first.' };
	show( head );
	room?.fly( 'slot', 'list', { wait: 0.4, time: 1.1, lift: 0.5 } );
	await wait( 1400 );
	if ( gone() ) return;
	room?.list( true );
	await wait( 600 );
	if ( gone() ) return;
	const covered = [ false, false, false ];
	const flip = ( i ) => {
		covered[ i ] = ! covered[ i ];
		room?.cover( i, covered[ i ] );
		card.querySelectorAll( '.night-toggle' )[ i ]?.setAttribute( 'aria-pressed', String( covered[ i ] ) );
		card.querySelector( '.night-reply' )?.remove();
		fit();
	};
	const send = () => {
		const [ names, diets, ids ] = covered;
		if ( names && ids && ! diets ) return go( split );
		room?.mood( 'rex', 'sad' );
		setTimeout( () => { if ( ! gone() ) room?.mood( 'rex', 'idle' ); }, 2200 );
		reply( ! names || ! ids ? `Rex sits on it. Lunch doesn\u2019t need ${ names ? 'ID numbers' : ids ? 'names' : 'names or ID numbers' }.` : 'Now nobody can tell who\u2019s vegetarian. Uncover the diets.', 'no' );
	};
	rest( () => {
		room?.shot( 'list' );
		room?.list( true, covered.map( Number ) );
		show( {
			...head, text: [ 'Black out what the cats don\u2019t need to plan lunch.' ],
			body: [ el( 'div', { className: 'night-options is-row' }, ...[ 'Names', 'Diets', 'IDs' ].map( ( n, i ) => el( 'button', { type: 'button', className: 'night-toggle', 'aria-pressed': String( covered[ i ] ), 'aria-label': `Black out ${ [ 'names', 'diets', 'ID numbers' ][ i ] }`, on: () => flip( i ) }, n ) ) ) ],
			buttons: [ main( 'Let it in', send ) ],
		} );
	} );
	beat.col = flip;
}

async function split( gone ) {
	room?.mood( 'rex', 'glad' );
	const head = { kicker: 'Splitting the work', title: 'Bob turns one job into two.' };
	show( { tone: 'good', kicker: 'At the door', title: 'Good. Only the diets go in.' } );
	await wait( 1100 );
	if ( gone() ) return;
	room?.list( false );
	time( '12:10 a.m.', 730 );
	room?.fly( 'list', 'bob', { time: 1.2 } );
	await wait( 350 );
	room?.shot( 'bob' );
	await wait( 750 );
	if ( gone() ) return;
	room?.lamp( 'bob', 1, 2.2 );
	room?.mood( 'bob', 'idle' );
	room?.board( 'bob', { length: 4 } );
	const text = [ 'Small jobs are easier to do well, and easier to check.' ];
	show( { ...head, text } );
	await wait( 2300 );
	if ( gone() ) return;
	rest( () => {
		room?.shot( 'bob' );
		show( { ...head, text, buttons: [ main( 'Hand them out', () => go( work ) ) ] } );
	} );
}

async function work( gone ) {
	time( '12:14 a.m.', 734 );
	room?.fly( 'bob', 'coco', { time: 1.15 } );
	room?.fly( 'bob', 'nickel', { time: 1.5, wait: 0.12, lift: 1.9 } );
	await wait( 300 );
	room?.shot( 'desks' );
	await wait( 850 );
	if ( gone() ) return;
	room?.lamp( 'coco', 1, 2.2 );
	room?.mood( 'coco', 'work' );
	room?.board( 'coco', { loop: true, scan: 0.9 } );
	await wait( 420 );
	room?.lamp( 'nickel', 1, 2.2 );
	room?.mood( 'nickel', 'work' );
	room?.board( 'nickel', { length: 5 } );
	time( '1:20 a.m.', 800 );
	const seen = new Set();
	rest( () => {
		room?.shot( 'desks' );
		tags( true );
		show( {
			kicker: 'Both at once', title: 'Look inside a head while they work.',
			text: [ 'What it was told, and what it can see, explain what it gets wrong.' ],
			buttons: [
				...[ 'coco', 'nickel' ].map( ( w ) => button( `${ HEADS[ w ].name }\u2019s head${ seen.has( w ) ? ' \u2713' : '' }`, () => { seen.add( w ); look( w ); } ) ),
				main( 'See what they made', () => go( review ) ),
			],
		} );
	} );
}

async function review( gone ) {
	time( '2:00 a.m.', 840 );
	room?.mood( 'coco', 'glad' );
	room?.mood( 'nickel', 'glad' );
	room?.fly( 'coco', 'table', { time: 1 } );
	room?.fly( 'nickel', 'table', { time: 1.2, wait: 0.15 } );
	await wait( 450 );
	room?.shot( 'table' );
	room?.lamp( 'table', 1, 1.8 );
	room?.board( 'coco', { length: 0.1 } );
	for ( const k of [ 'bob', 'coco', 'nickel', 'rex' ] ) room?.lamp( k, k === 'coco' ? 0.6 : 0.35, 1 );
	await wait( 600 );
	if ( gone() ) return;
	room?.cards( true );
	for ( const k of [ 'coco', 'nickel' ] ) room?.mood( k, 'idle' );
	await wait( 1100 );
	if ( gone() ) return;
	checked.clear();
	rest( choose );
}

const checked = new Set();
function choose() {
	tags( false );
	room?.shot( 'check' );
	show( {
		kicker: 'Your turn', title: 'Everyone\u2019s sure. One card is wrong.',
		text: [ 'Tap a card to trace it back to the menu.' ],
		body: [ el( 'div', { className: 'night-cards' }, ...CARDS.map( ( [ d, l ], i ) => el( 'button', { type: 'button', className: checked.has( i ) ? 'is-ok' : '', on: () => pick( i ) }, el( 'strong', {}, d ), el( 'span', { className: l === 'Vegetarian' ? 'veg' : 'meat' }, l ) ) ) ) ],
		buttons: [ button( 'Looks fine, send it', () => go( sent ) ) ],
	} );
	beat.pick = pick;
}
let tracing = 0;
async function pick( i ) {
	if ( inside ) return;
	const mine = run, turn = ++ tracing;
	card.querySelectorAll( '.night-cards button' ).forEach( ( b, k ) => b.classList.toggle( 'is-on', k === i ) );
	const ok = i !== WRONG;
	await room?.trace( i, ok );
	if ( mine !== run || turn !== tracing ) return;
	if ( ! ok ) {
		await wait( 900 );
		return mine === run && turn === tracing ? go( caught ) : undefined;
	}
	checked.add( i );
	card.querySelectorAll( '.night-cards button' )[ i ]?.classList.add( 'is-ok' );
	reply( `The menu says ${ CARDS[ i ][ 2 ] }. ${ CARDS[ i ][ 0 ] } is right.` );
}

async function sent( gone ) {
	slips ++;
	room?.shot( 'table' );
	room?.fly( 'table', 'sky', { time: 1.8, lift: 3 } );
	show( { kicker: 'Sent at 2 a.m.', title: 'Off it goes.' } );
	await wait( 1000 );
	if ( gone() ) return;
	time( 'Thursday, noon', 1440 ); // the night runs out in a second or two
	light( true );
	await wait( 1500 );
	if ( gone() ) return;
	room?.card( WRONG, { state: 'wrong', hop: true } );
	room?.mood( 'coco', 'sad' );
	show( {
		tone: 'bad', kicker: 'Thursday, noon', title: 'A vegetarian guest takes the pepperoni.',
		text: [ 'It looked finished, so nobody checked.' ],
		buttons: [ main( 'Wind back to 2 a.m.', () => go( rewind ) ) ],
	} );
}
function light( day ) { // noon and back again
	room?.lamp( 'dawn', day ? 1 : 0, day ? 0.9 : 1.4 );
	room?.lamp( 'moon', day ? 0 : 1, 1 );
	for ( const k of [ 'bob', 'coco', 'nickel', 'rex', 'table' ] ) room?.lamp( k, day ? 0 : k === 'table' ? 1 : k === 'coco' ? 0.6 : 0.35, 1 );
}
async function rewind( gone ) {
	room?.card( WRONG, { state: '' } );
	room?.mood( 'coco', 'idle' );
	light( false );
	time( '2:00 a.m.', 840 );
	show( { kicker: 'Your turn', title: 'Back to 2 a.m.' } );
	await wait( 1100 );
	if ( ! gone() ) rest( choose );
}

// each instruction gets tried on another menu with a gap in it, so the visitor sees what it does
const tried = new Set();
const OPTIONS = [
	[ 'Be more careful.', 'Coco was careful. Coco still didn\u2019t know what to do with a gap.' ],
	[ 'Pepperoni is meat. Fix that card.', 'That card is fixed. The next gap gets another guess.' ],
	[ 'If the menu doesn\u2019t say, don\u2019t guess. Ask me.', null ],
];
async function caught( gone ) {
	tried.clear();
	show( { tone: 'good', kicker: 'You caught it', title: 'The menu never said that.' } );
	await wait( 1500 );
	if ( gone() ) return;
	time( '2:06 a.m.', 846 );
	go( instruct );
}
function instruct() {
	room?.shot( 'coco' );
	room?.lamp( 'coco', 1, 3 );
	room?.mood( 'coco', 'sad' );
	room?.board( 'coco', { marks: { [ WRONG ]: 'bad' }, length: 0.1 } );
	rest( () => {
		room?.shot( 'coco' );
		show( {
			kicker: 'Fix the cause', title: 'What do you tell Coco?',
			text: [ tried.size ? 'Try a different instruction.' : 'There was no label, so Coco guessed. Your words get tested on next week\u2019s menu.' ],
			body: [ el( 'div', { className: 'night-options' }, ...OPTIONS.map( ( [ o ], i ) => el( 'button', { type: 'button', disabled: tried.has( i ), on: () => go( ( gone ) => tryout( gone, i ) ) }, `\u201C${ o }\u201D` ) ) ) ],
		} );
	} );
}
async function tryout( gone, i ) {
	const [ words, bad ] = OPTIONS[ i ], said = `\u201C${ words }\u201D`;
	time( [ '2:08 a.m.', '2:10 a.m.', '2:12 a.m.' ][ Math.min( 2, tried.size ) ], 848 + tried.size * 2 );
	room?.mood( 'coco', 'glad' );
	show( { kicker: 'Trying it on next week\u2019s menu', title: said } );
	await wait( 900 );
	if ( gone() ) return;
	room?.mood( 'coco', 'work' );
	room?.board( 'coco', { menu: 'next', scan: 0.55, stop: true, length: 2.3 } );
	await wait( 2300 );
	if ( gone() ) return;
	room?.board( 'coco', { menu: 'next', marks: { 0: 'ok', 1: 'ok', 2: 'ok', 3: bad ? 'bad' : 'ok' }, length: 0.1 } );
	room?.speak( 'coco', bad ? [ 'Chef\u2019s Special?', 'Vegetarian!' ] : [ 'Chef\u2019s Special?', 'I\u2019ll ask first.' ], bad ? 'no' : 'ask' );
	room?.mood( 'coco', bad ? 'idle' : 'glad' );
	await wait( 700 );
	if ( gone() ) return;
	if ( bad ) {
		tried.add( i );
		tries ++;
		show( { tone: 'bad', kicker: 'Next week\u2019s menu', title: 'Coco guesses again.', text: [ bad ], buttons: [ main( 'Say it differently', () => go( instruct ) ) ] } );
	} else show( { tone: 'good', kicker: 'Next week\u2019s menu', title: 'Coco stops and asks.', text: [ 'Same gap, no guess.' ], buttons: [ main( 'Redo tonight\u2019s card', () => go( fixed ) ) ] } );
}

async function fixed( gone ) {
	time( '2:15 a.m.', 855 );
	room?.board( 'coco', { marks: { [ WRONG ]: 'bad' }, length: 0.1 } );
	show( { kicker: 'Tonight\u2019s card', title: 'Coco writes it again.' } );
	room?.fly( 'coco', 'table', { time: 0.9 } );
	await wait( 350 );
	room?.shot( 'table' );
	await wait( 650 );
	if ( gone() ) return;
	room?.card( WRONG, { label: 'Menu doesn\u2019t say', state: 'ask', hop: true } );
	rest( () => {
		room?.shot( 'table' );
		show( {
			kicker: 'Coco asks', title: '\u201CThe menu doesn\u2019t say. What is Brooklyn Pepperoni?\u201D',
			buttons: [ main( 'It contains meat', () => go( morning ) ) ],
		} );
	} );
}

async function morning( gone ) {
	room?.card( WRONG, { label: 'Contains meat', state: '', hop: true } );
	show( { tone: 'good', kicker: 'Fixed', title: 'Four cards, four true labels.' } );
	await wait( 1300 );
	if ( gone() ) return;
	time( '6:48 a.m.', 1128 );
	room?.shot( 'morning' );
	room?.lamp( 'dawn', 1, 0.3 );
	room?.lamp( 'moon', 0, 0.35 );
	for ( const k of [ 'bob', 'coco', 'nickel', 'rex', 'table' ] ) room?.lamp( k, 0, 0.4 );
	show( { kicker: 'Morning', title: 'The sun comes up, and I walk in.' } );
	await wait( 1700 );
	if ( gone() ) return;
	room?.door( true );
	room?.mood( 'rex', 'glad' );
	await wait( 500 );
	for ( const k of [ 'bob', 'coco', 'nickel' ] ) room?.gaze( k, - 0.75 );
	if ( room ) await Promise.race( [ room.arrive(), wait( 9000 ) ] );
	if ( gone() ) return;
	for ( const k of [ 'bob', 'coco', 'nickel' ] ) room?.gaze( k, undefined );
	rest( () => {
		room?.shot( 'morning' );
		show( {
			kicker: 'Morning', title: 'It\u2019s still a draft until a person says yes.',
			text: [ `The cats did the typing. You ${ slips ? 'let one mistake out, wound the night back and caught it' : 'caught the mistake before it left the room' }${ tries ? '.' : ', and fixed the cause on the first try.' }` ],
			buttons: [ main( 'Approve and send', () => go( ending ) ) ],
		} );
	} );
}

async function ending( gone ) {
	time( '7:00 a.m.', 1140 );
	room?.fly( 'table', 'sky', { time: 2, lift: 3.2 } );
	for ( const k of [ 'bob', 'coco', 'nickel', 'rex' ] ) room?.mood( k, 'glad' );
	await wait( 1100 );
	if ( gone() ) return;
	const links = card.dataset;
	rest( () => {
		room?.shot( 'morning' );
		show( {
			kicker: 'Sent', title: 'That\u2019s how I build with AI.',
			body: [ el( 'ol', { className: 'night-lessons' },
				el( 'li', {}, 'Share only what the job needs.' ), el( 'li', {}, 'Split big jobs into small ones.' ),
				el( 'li', {}, 'Trace answers back to the source.' ), el( 'li', {}, 'Say what to do when it doesn\u2019t know.' ), el( 'li', {}, 'A person makes the final call.' ) ),
			el( 'p', {}, 'This room is based on Virtual Office, the assistant I built for my team of 10.' ) ],
			buttons: [ el( 'a', { className: 'btn-stage', href: links.office }, 'See the real one' ), el( 'a', { className: 'btn-line', href: links.projects }, 'All projects' ), button( 'Play again', restart ) ],
		} );
	} );
}

function restart() {
	if ( room ) {
		room.lamp( 'dawn', 0, 0.9 );
		room.lamp( 'moon', 1, 0.9 );
		for ( const k of [ 'rex', 'bob', 'coco', 'nickel' ] ) room.gaze( k, undefined );
		room.cards( false );
		room.card( WRONG, { label: 'Vegetarian', state: '' } );
		room.clearBoards();
		room.door( false );
		room.untrace();
		room.speak( null );
		room.list( false );
		room.leave();
	}
	opening();
}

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
	const n = el( 'span', { className: 'night-tag', 'aria-hidden': 'true' }, name );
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
		const { createRoom } = await import( './night-room.js?v=8f2d8872' );
		room = await createRoom( canvas, {
			reduce, model, small, onFrame: placeTags,
			onPick: ( { who, card: i, col } ) => {
				if ( col !== undefined ) beat?.col?.( col );
				else if ( i !== undefined ) beat?.pick?.( i );
				else if ( beat?.open && ! inside ) look( who );
				else if ( ! beat && who === 'mochi' ) look( who );
			},
		} );
	} catch ( e ) {
		console.error( e );
		room = null;
		root.classList.add( 'no-3d' );
		return;
	}
	if ( ! beat ) opening(); // nobody has started: put the room where the story is
	else room.shot( 'wide' );
	fit();
	root.classList.add( 'has-3d' );
	new ResizeObserver( () => { room.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'night-lost', () => { root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.night = room; // for testing on this computer
} )();
