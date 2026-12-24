// The Night Shift: the story (Dec 2026). The visitor gives an office of cats a job and learns, by doing it, how AI work
// is split up, where it goes wrong and why a person decides. js/night-room.js draws the room; if it can't run, the
// story still works over a still picture. Everything said here is scripted: a replay of a made-up lunch, no live AI.

const root = document.querySelector( '.night' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const clockText = root.querySelector( '.night-clock' );
const tagLayer = root.querySelector( '.night-tags' );
const live = root.querySelector( '.night-live' );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
const reduce = () => calm.matches;
const small = phone.matches || navigator.connection?.saveData === true;
const model = import( small ? '../models/night-phone.model.js' : '../models/night.model.js' ); // the big download starts first, while the drawing code loads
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
const time = ( label, minutes ) => { clockText.textContent = label; room?.time( minutes ); };
const tags = ( on ) => { tagsOn = on; tagLayer.classList.toggle( 'is-on', on ); };

// ---------------------------------------------------------------- inside a head
const HEADS = {
	bob: {
		name: 'Bob', job: 'splits the work', words: [ 'lunch', '35', 'cards', 'count', 'who?', 'done?' ],
		told: '\u201CGet lunch ready for 35 people.\u201D',
		sees: 'The request, and what each cat is good at.',
		doing: 'Waiting for both pieces, then putting them together.',
		unsure: 'Whether the cards are true. Bob only checks that they\u2019re finished.',
	},
	coco: {
		name: 'Coco', job: 'makes the dish cards', words: [ 'Cheese', 'vegetarian', 'BBQ', 'meat', 'Garden', 'vegetarian', 'Pepperoni', '?' ],
		told: '\u201CRead the menu. Make a card for each dish, with its dietary label.\u201D',
		sees: 'The menu on the wall. Four dishes, three labels.',
		doing: 'Copying each label onto a card.',
		unsure: '\u201CNothing! All four cards are done.\u201D',
	},
	nickel: {
		name: 'Nickel', job: 'does the count', words: [ '35', '9', '26', '\u00D7 2', '\u00F7 8', '2.25', '6.5', '10' ],
		told: '\u201C35 guests, 9 vegetarian, 2 slices each. How many pizzas?\u201D',
		sees: 'Only the numbers Rex let through. No names.',
		doing: 'Using a calculator. AI can slip on sums, so it shouldn\u2019t do them in its head.',
		unsure: 'Whether anyone wants a third slice. Worth asking.',
	},
	rex: {
		name: 'Rex', job: 'guards the data', words: [ 'names?', 'diets', 'ID no.', 'stop', 'counts', 'ok' ],
		told: '\u201CStop private data that the job doesn\u2019t need.\u201D',
		sees: 'Every file that comes through the door, before any cat does.',
		doing: 'Running a fixed checklist. It gives the same answer every time.',
		unsure: 'A private note buried in a sentence. A checklist can miss that.',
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
	room?.shot( who );
	room?.lamp( who, 1 );
	room?.think( who, h.words );
	show( {
		kicker: `Inside ${ h.name }\u2019s head`, title: `${ h.name } ${ h.job }.`,
		body: [ el( 'dl', { className: 'night-head' }, row( 'Told', h.told ), row( 'Can see', h.sees ), row( 'Doing', h.doing ), row( 'Unsure about', h.unsure, 'is-unsure' ) ) ],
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
const go = ( fn ) => { leaveHead(); tags( false ); const mine = ++ run; beat = { open: false, again: () => 0 }; fn( () => mine !== run ); };
// a beat the visitor can wander from and come back to
const rest = ( again ) => { beat = { open: true, again }; again(); };

function opening() {
	run ++;
	if ( beat ) beat = { open: false, again: () => 0 };
	leaveHead();
	time( '11:52 p.m.', 712 );
	room?.shot( 'wide' );
	for ( const k of [ 'rex', 'bob', 'coco', 'nickel' ] ) { room?.lamp( k, 0.85, 1 ); room?.mood( k, k === 'rex' ? 'idle' : 'work' ); }
	room?.lamp( 'table', 0.5, 1 );
	show( {
		kicker: 'The Night Shift', title: 'I went home. The cats are still working.',
		text: [ 'Give the office a job, see how AI gets it done, and catch the mistake before morning.' ],
		body: [ el( 'blockquote', { className: 'night-note' }, 'Lunch for 35 on Thursday. Some people are vegetarian. Guest list and menu attached.' ) ],
		buttons: [ main( 'Slide it under the door', () => go( door ) ) ],
		small: 'A scripted replay of a made-up lunch. No live AI.',
	} );
	tags( true );
}

async function door( gone ) {
	time( '11:58 p.m.', 718 );
	room?.shot( 'rex' );
	room?.lamp( 'rex', 1, 1.6 );
	for ( const k of [ 'bob', 'coco', 'nickel', 'table' ] ) room?.lamp( k, 0.06, 1.1 ); // each lights up again with its own part
	for ( const k of [ 'bob', 'coco', 'nickel' ] ) room?.mood( k, 'idle' );
	show( { kicker: 'At the door', title: 'Rex sniffs every file first.' } );
	room?.fly( 'slot', 'rex', { wait: 0.5, time: 1.1, lift: 0.5 } );
	await wait( 700 );
	room?.mood( 'rex', 'idle' );
	await wait( 1000 );
	if ( gone() ) return;
	rest( () => {
		room?.shot( 'rex' );
		show( {
			kicker: 'At the door', title: 'Rex sniffs every file first.',
			text: [ 'The guest list has a column of ID numbers. What should the cats get?' ],
			buttons: [
				main( 'Just the counts', () => go( split ) ),
				button( 'The whole list', ( e ) => {
					e.currentTarget.disabled = true;
					room?.mood( 'rex', 'sad' );
					setTimeout( () => room?.mood( 'rex', 'idle' ), 2600 );
					reply( 'Rex sits on the file. Lunch doesn\u2019t need anyone\u2019s ID number.', 'no' );
				} ),
			],
		} );
	} );
}

async function split( gone ) {
	room?.mood( 'rex', 'glad' );
	await wait( 700 );
	if ( gone() ) return;
	time( '12:10 a.m.', 730 );
	room?.fly( 'rex', 'bob', { time: 1.2 } );
	await wait( 350 );
	room?.shot( 'bob' );
	await wait( 750 );
	if ( gone() ) return;
	room?.lamp( 'bob', 1, 2.2 );
	room?.mood( 'bob', 'idle' );
	room?.board( 'bob', { length: 4 } );
	const text = [ 'Two small jobs are easier to do well, and easier to check, than one big one. Each cat gets its own instructions.' ];
	show( { kicker: 'Splitting the work', title: 'Bob turns one job into two.', text } );
	await wait( 2300 );
	if ( gone() ) return;
	rest( () => {
		room?.shot( 'bob' );
		show( { kicker: 'Splitting the work', title: 'Bob turns one job into two.', text, buttons: [ main( 'Hand them out', () => go( work ) ) ] } );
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
	room?.board( 'coco', { loop: true } );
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
			text: [ 'What an AI was told and what it can see explain most of what it gets right, and wrong.' ],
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
	for ( const k of [ 'bob', 'coco', 'nickel', 'rex' ] ) room?.lamp( k, 0.35, 1 );
	await wait( 600 );
	if ( gone() ) return;
	room?.cards( true );
	for ( const k of [ 'coco', 'nickel' ] ) room?.mood( k, 'idle' );
	await wait( 700 );
	if ( gone() ) return;
	rest( choose );
}

function choose() {
	tags( false );
	room?.shot( 'table' );
	const menu = el( 'details', { className: 'night-menu' }, el( 'summary', {}, 'Check the menu' ),
		el( 'ul', {}, ...CARDS.map( ( [ d, , m ] ) => el( 'li', {}, el( 'span', {}, d ), el( 'span', {}, m || 'no label' ) ) ) ) );
	menu.addEventListener( 'toggle', fit );
	show( {
		kicker: 'Your turn', title: 'Everyone\u2019s sure. One card is wrong.',
		text: [ 'Ten pizzas, four cards, all finished. Pick the card you wouldn\u2019t put out.' ],
		body: [ el( 'div', { className: 'night-cards' }, ...CARDS.map( ( [ d, l ], i ) => el( 'button', { type: 'button', on: () => pick( i ) }, el( 'strong', {}, d ), el( 'span', { className: l === 'Vegetarian' ? 'veg' : 'meat' }, l ) ) ) ), menu ],
		buttons: [ button( 'Looks fine, send it', () => go( sent ) ) ],
	} );
	beat.pick = pick;
}
function pick( i ) {
	if ( i === WRONG ) return go( caught );
	room?.card( i, { hop: true } );
	reply( `${ CARDS[ i ][ 0 ] } matches the menu. Keep looking.` );
}

async function sent( gone ) {
	time( 'Thursday, noon', 1440 );
	room?.fly( 'table', 'sky', { time: 1.8, lift: 3 } );
	room?.card( WRONG, { state: 'wrong', hop: true } );
	await wait( 900 );
	if ( gone() ) return;
	show( {
		tone: 'bad', kicker: 'Thursday, noon', title: 'A vegetarian guest picks up the pepperoni.',
		text: [ 'The card looked right, so nobody checked it. That\u2019s how an AI mistake gets out.' ],
		buttons: [ main( 'Go back to 2 a.m.', () => { room?.card( WRONG, { state: '' } ); time( '2:00 a.m.', 840 ); beat = { open: true }; rest( choose ); } ) ],
	} );
}

async function caught( gone ) {
	room?.card( WRONG, { state: 'wrong', hop: true } );
	show( { tone: 'good', kicker: 'You caught it', title: 'Pepperoni isn\u2019t vegetarian.' } );
	await wait( 1300 );
	if ( gone() ) return;
	time( '2:06 a.m.', 846 );
	room?.shot( 'coco' );
	room?.lamp( 'coco', 1, 3 );
	room?.mood( 'coco', 'sad' );
	room?.board( 'coco', { reveal: true, length: 0.1 } );
	await wait( 500 );
	if ( gone() ) return;
	const tried = new Set();
	const options = [
		[ 'Be more careful.', 'Coco nods hard. But the next time a label is missing, Coco still has no idea what to do.' ],
		[ 'Change this card to \u201CContains meat\u201D.', 'This card is fixed. The next menu with a gap has the same trap.' ],
		[ 'If the menu doesn\u2019t say, don\u2019t guess. Leave it blank and ask me.', null ],
	];
	rest( () => {
		room?.shot( 'coco' );
		show( {
			kicker: 'Fix the cause', title: 'What do you tell Coco?',
			text: [ 'The menu had no label for that dish. Coco filled the gap with a guess and sounded just as sure.' ],
			body: [ el( 'div', { className: 'night-options' }, ...options.map( ( [ o, bad ], i ) => el( 'button', { type: 'button', disabled: tried.has( i ), on: ( e ) => {
				if ( ! bad ) return go( fixed );
				tried.add( i );
				e.currentTarget.disabled = true;
				reply( bad, 'no' );
			} }, o ) ) ) ],
		} );
	} );
}

async function fixed( gone ) {
	time( '2:15 a.m.', 855 );
	room?.mood( 'coco', 'glad' );
	show( { tone: 'good', kicker: 'A better instruction', title: 'Now Coco knows what to do with a gap.' } );
	await wait( 1500 );
	if ( gone() ) return;
	room?.fly( 'coco', 'table', { time: 0.9 } );
	await wait( 350 );
	room?.shot( 'table' );
	await wait( 650 );
	if ( gone() ) return;
	room?.card( WRONG, { label: 'Menu doesn\u2019t say', state: 'ask', hop: true } );
	rest( () => {
		room?.shot( 'table' );
		show( {
			kicker: 'Coco asks', title: 'This time, Coco asks.',
			text: [ '\u201CThe menu doesn\u2019t say what Brooklyn Pepperoni is. Can you tell me?\u201D' ],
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
			text: [ 'The cats did the typing. You protected the data, caught the mistake and fixed the instruction.' ],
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
				el( 'li', {}, 'Share only what the job needs.' ), el( 'li', {}, 'Split big jobs into small ones you can check.' ),
				el( 'li', {}, 'Tell it what to do when it doesn\u2019t know.' ), el( 'li', {}, 'A person makes the final call.' ) ),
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
		room.leave();
	}
	opening();
}

// ---------------------------------------------------------------- layout: the card's box, the free space beside it, the name tags
function fit() {
	if ( ! room ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches ) room.setFree( { x: 0, y: 44, w: s.width, h: Math.max( 120, c.top - s.top - 50 ) } );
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
		const { createRoom } = await import( './night-room.js' );
		room = await createRoom( canvas, {
			reduce, model, small, onFrame: placeTags,
			onPick: ( { who, card: i } ) => {
				if ( i !== undefined ) beat?.pick?.( i );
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
