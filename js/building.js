// The Projects page: the building's windows are links laid over the 3D picture, so they work with a keyboard and a
// screen reader, and open in a new tab like any link. Choosing one steps inside: its photo shows at once, and the 3D takes
// over when it is ready. Computers fetch the 3D straight away; phones only when someone steps in. Scrolling just scrolls.
const root = document.querySelector( '.house' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const home = [ ...card.childNodes ];
const pins = root.querySelector( '.house-windows' );
const items = [ ...document.querySelectorAll( '.all-list > li' ) ].sort( ( a, b ) => a.dataset.tour - b.dataset.tour ).map( ( li ) => ( {
	slug: li.dataset.slug, short: li.dataset.short, name: li.querySelector( 'h3' ).textContent, line: li.querySelector( '.all-line' ).textContent, page: li.querySelector( 'h3 a' ).getAttribute( 'href' ),
	play: li.querySelector( '.all-play' )?.getAttribute( 'href' ), game: li.querySelector( '.all-play' )?.dataset.game, meta: li.querySelector( '.all-meta' ),
} ) );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
const small = phone.matches || navigator.connection?.saveData === true;
const peek = Object.assign( document.createElement( 'img' ), { className: 'house-peek', alt: '', hidden: true } );
root.querySelector( '.night-scene' ).before( peek );
const still = root.querySelector( '.night-still' );
const mode = () => document.documentElement.dataset.mode === 'light';
const el = ( tag, props = {}, ...kids ) => { const n = Object.assign( document.createElement( tag ), props ); n.append( ...kids ); return n; };
let house = null, open = null;

// the windows
for ( const it of items ) {
	const a = it.pin = el( 'a', { href: it.page, className: 'house-window' }, el( 'span', {}, it.short ) );
	const on = () => { if ( ! open ) house?.light( it.slug ); }, off = () => { if ( ! open ) house?.light( null ); };
	a.addEventListener( 'pointerenter', on );
	a.addEventListener( 'pointerleave', off );
	a.addEventListener( 'focus', on );
	a.addEventListener( 'blur', off );
	a.addEventListener( 'click', ( e ) => {
		if ( e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button ) return; // a new tab gets the project's page
		e.preventDefault();
		enter( it );
	} );
	pins.append( a );
}
// ---- the visit: window by window, then down to the workshop, where the five steps are
const low = window.matchMedia( '(max-height: 30em)' );
const steps = [ ...document.querySelectorAll( '.steps li' ) ].map( ( li ) => [ li.querySelector( 'h3' ).textContent, li.querySelector( 'p' ).textContent ] );
const stops = [ {}, ...items.map( ( it ) => ( { it } ) ), ...steps.map( ( s, k ) => ( { k } ) ) ];
let stop = 0;
const go = ( i, focus ) => { show( i, focus ); if ( root.getBoundingClientRect().top < 0 ) scrollTo( { top: 0, behavior: 'instant' } ); };
const stepTo = ( i, label, name ) => { const b = el( 'button', { type: 'button', className: 'house-step' }, label ); b.setAttribute( 'aria-label', name ); b.addEventListener( 'click', () => go( i, true ) ); return b; };
const nameOf = ( i ) => stops[ i ].it ? stops[ i ].it.name : i ? `How I work with Claude, ${ steps[ stops[ i ].k ][ 0 ] }` : 'the whole building';
function show( i, focus ) {
	if ( i === stop ) return;
	const s = stops[ i ], was = stops[ stop ];
	stop = i;
	open = s.it || ( i ? s : null );
	root.classList.toggle( 'is-open', !! open );
	if ( i ) load();
	peek.hidden = ! i;
	if ( i ) peek.src = s.it ? `img/room-${ s.it.slug }.webp` : root.dataset.workshop;
	peek.style.objectPosition = s.it?.slug === 'virtual-office' ? '20% 50%' : ''; // two cats: a narrow screen shows one, not the gap
	house?.open( s.it ? s.it.slug : i ? 'workshop' : null, s.k );
	history.replaceState( history.state, '', i ? '#' + ( s.it ? s.it.slug : 'workshop' ) : location.pathname + location.search ); // so Back from a project's page returns to its window
	if ( ! i ) {
		card.replaceChildren( ...home );
		if ( focus ) setTimeout( () => was.it?.pin.focus( { preventScroll: true } ), 60 ); // once the windows can be seen again
		return fit();
	}
	const nav = el( 'div', { className: 'house-steps' }, stepTo( i - 1, 'Previous', `Previous: ${ nameOf( i - 1 ) }` ) );
	if ( i < stops.length - 1 ) nav.append( stepTo( i + 1, 'Next', `Next: ${ nameOf( i + 1 ) }` ) );
	nav.append( stepTo( 0, 'All windows', 'All windows' ) );
	const h = el( 'h2', { tabIndex: - 1 }, s.it ? s.it.name : 'How I work with Claude' );
	if ( s.it ) {
		const { it } = s, chip = it.meta.cloneNode( true );
		for ( const n of chip.querySelectorAll( '.all-play, .when' ) ) n.remove();
		card.replaceChildren( h, el( 'p', {}, it.line ), chip,
			el( 'p', { className: 'night-buttons' }, ...( it.play ? [ el( 'a', { className: 'btn-stage', href: it.play }, it.game ), el( 'a', { className: 'btn-line', href: it.page }, 'See the project' ) ] : [ el( 'a', { className: 'btn-stage', href: it.page }, 'See the project' ) ] ) ), nav );
	} else {
		const marks = el( 'ol', { className: 'house-marks' }, ...steps.map( ( [ n ], k ) => { const b = el( 'button', { type: 'button' }, String( k + 1 ) ); b.setAttribute( 'aria-label', n ); if ( k === s.k ) b.setAttribute( 'aria-current', 'step' ); b.addEventListener( 'click', () => go( stops.findIndex( ( q ) => q.k === k ), true ) ); return el( 'li', { className: k <= s.k ? 'is-done' : '' }, b ); } ) );
		card.replaceChildren( h, marks, el( 'p', { className: 'house-now' }, el( 'strong', {}, steps[ s.k ][ 0 ] ), steps[ s.k ][ 1 ] ), nav );
	}
	card.scrollTop = 0;
	if ( focus ) h.focus( { preventScroll: true } );
	fit();
}
const enter = ( it ) => go( stops.findIndex( ( s ) => s.it === it ), true );
const leave = () => go( 0, true );
root.addEventListener( 'keydown', ( e ) => { if ( e.key === 'Escape' && open ) leave(); } );
function fit() {
	if ( ! house ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches && ! low.matches ) house.setFree( { x: 0, y: 8, w: s.width, h: Math.max( 120, c.top - s.top - 14 ) } );
	// a sideways phone's header still takes some room while at the top
	else { const left = c.right - s.left, tall = stop ? s.height : Math.min( s.height, innerHeight - Math.max( 0, s.top ) ); house.setFree( { x: left + 8, y: 14, w: Math.max( 200, s.width - left - 24 ), h: Math.max( 120, tall - 22 ) } ); }
}
// Until the 3D is up the links sit on the still picture: data-windows has each window's box in it, as shares of the picture.
const shares = JSON.parse( root.dataset.windows || '{}' );
function early() {
	const part = shares[ still.naturalWidth < still.naturalHeight ? 'tall' : 'wide' ];
	if ( house || ! part || ! still.naturalWidth ) return;
	const w = still.clientWidth, h = still.clientHeight, k = Math.max( w / still.naturalWidth, h / still.naturalHeight ), W = still.naturalWidth * k, H = still.naturalHeight * k, down = parseFloat( getComputedStyle( still ).objectPosition.split( ' ' )[ 1 ] ) / 100; // which part of a tall picture shows
	place( ( s ) => { const b = part[ s ] || [ 0, 0, 0, 0 ]; return [ still.offsetLeft + ( w - W ) / 2 + b[ 0 ] * W, ( h - H ) * down + b[ 1 ] * H, b[ 2 ] * W, b[ 3 ] * H ]; } );
	root.classList.add( 'has-windows' );
}
const follow = () => { if ( ! open ) place( ( s ) => house.windowBox( s ) ); }; // keep each link on its window
function place( box ) {
	for ( const it of items ) {
		const [ x, y, w, h ] = box( it.slug ), st = it.pin.style;
		st.transform = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px)`;
		st.width = `${ w.toFixed( 1 ) }px`;
		st.height = `${ h.toFixed( 1 ) }px`;
	}
}

// the lamp was pulled on an earlier visit: the loading picture should agree with it
if ( mode() === window.matchMedia( '(prefers-color-scheme: dark)' ).matches ) for ( const s of root.querySelectorAll( 'source' ) ) s.media = s.media.includes( 'dark' ) ? s.media.replace( 'dark', 'light' ) : s.media.replace( 'light', 'dark' );
if ( still.complete ) early();
still.addEventListener( 'load', early );
new ResizeObserver( early ).observe( still );

let loading = false;
async function load() {
	if ( loading ) return;
	loading = true;
	const model = import( small ? '../models/building-phone.model.js?v=38ea66d8' : '../models/building.model.js?v=38ea66d8' ); // the big download starts first
	model.catch( () => 0 );
	try {
		const { createBuilding } = await import( './building-room.js?v=9457da8b' );
		house = await createBuilding( canvas, { model, light: mode(), reduce: () => calm.matches, small, slugs: items.map( ( i ) => i.slug ), onFrame: () => house && follow() } );
	} catch ( e ) {
		console.error( e );
		root.classList.add( 'no-3d' );
		return;
	}
	const day = () => house.day( mode() ); // the lamp in the header: evening, or night
	day();
	new MutationObserver( day ).observe( document.documentElement, { attributes: true, attributeFilter: [ 'data-mode' ] } );
	fit();
	root.classList.add( 'has-3d' );
	if ( stop ) house.open( stops[ stop ].it ? stops[ stop ].it.slug : 'workshop', stops[ stop ].k ); // scrolled on while it loaded
	new ResizeObserver( () => { house.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'building-lost', () => { house = null; root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); early(); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.house = house; // for testing on this computer
}
document.documentElement.classList.add( 'has-tour' );
if ( ! small ) load();
const from = location.hash === '#workshop' ? items.length + 1 : stops.findIndex( ( s ) => s.it && '#' + s.it.slug === location.hash );
if ( from > 0 ) show( from );
