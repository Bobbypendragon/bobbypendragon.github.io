// The Projects page: the building's windows are links laid over the 3D picture, so they work with a keyboard and a
// screen reader, and open in a new tab like any link. Without 3D the list under the picture has every project.
const root = document.querySelector( '.house' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const home = [ ...card.childNodes ];
const pins = root.querySelector( '.house-windows' );
const items = [ ...document.querySelectorAll( '.all-list > li' ) ].map( ( li ) => ( {
	slug: li.dataset.slug, short: li.dataset.short, name: li.querySelector( 'h3' ).textContent, line: li.querySelector( '.all-line' ).textContent, page: li.querySelector( 'h3 a' ).getAttribute( 'href' ),
	play: li.querySelector( '.all-play' )?.getAttribute( 'href' ), game: li.querySelector( '.all-play' )?.dataset.game, meta: li.querySelector( '.all-meta' ),
} ) );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const phone = window.matchMedia( '(max-width: 59.99em)' );
const small = phone.matches || navigator.connection?.saveData === true;
const model = import( small ? '../models/building-phone.model.js?v=ce3159bf' : '../models/building.model.js?v=ce3159bf' ); // the big download starts first
model.catch( () => 0 );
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
		if ( ! house ) return; // before the 3D is up, a window is a plain link to its project
		e.preventDefault();
		enter( it );
	} );
	pins.append( a );
}
function enter( it ) {
	open = it;
	history.replaceState( history.state, '', '#' + it.slug ); // so Back from the project's page returns to its window
	root.classList.add( 'is-open' );
	house.open( it.slug );
	const i = items.indexOf( it ), h = el( 'h2', { tabIndex: - 1 }, it.name );
	const step = ( k, label ) => { const to = items[ ( i + k + items.length ) % items.length ]; const b = el( 'button', { type: 'button', className: 'house-step' }, label ); b.setAttribute( 'aria-label', `${ label } project: ${ to.name }` ); b.addEventListener( 'click', () => enter( to ) ); return b; };
	const facts = it.meta.cloneNode( true );
	facts.querySelector( '.all-play' )?.remove(); // it's the main button here
	const back = el( 'button', { type: 'button', className: 'house-step' }, 'All windows' );
	back.addEventListener( 'click', leave );
	card.replaceChildren( h, el( 'p', {}, it.line ), facts,
		el( 'p', { className: 'night-buttons' }, ...( it.play ? [ el( 'a', { className: 'btn-stage', href: it.play }, `Play ${ it.game }` ), el( 'a', { className: 'btn-line', href: it.page }, 'See the project' ) ] : [ el( 'a', { className: 'btn-stage', href: it.page }, 'See the project' ) ] ) ),
		el( 'div', { className: 'house-steps' }, step( - 1, 'Previous' ), step( 1, 'Next' ), back ) );
	card.scrollTop = 0;
	h.focus( { preventScroll: true } );
	fit();
}
function leave() {
	const was = open;
	open = null;
	history.replaceState( history.state, '', location.pathname + location.search );
	root.classList.remove( 'is-open' );
	card.replaceChildren( ...home );
	house.open( null );
	fit();
	setTimeout( () => was?.pin.focus( { preventScroll: true } ), 60 ); // once the windows can be seen again
}
root.addEventListener( 'keydown', ( e ) => { if ( e.key === 'Escape' && open ) leave(); } );

function fit() {
	if ( ! house ) return;
	const s = root.getBoundingClientRect(), c = card.getBoundingClientRect();
	if ( phone.matches ) house.setFree( { x: 0, y: 8, w: s.width, h: Math.max( 120, c.top - s.top - 14 ) } );
	else { const left = c.right - s.left; house.setFree( { x: left + 8, y: 14, w: Math.max( 200, s.width - left - 24 ), h: s.height - 22 } ); }
}
// Until the 3D is up the links sit on the still picture: data-windows has each window's box in it, as shares of the picture.
const shares = JSON.parse( root.dataset.windows || '{}' );
function early() {
	const part = shares[ still.naturalWidth < still.naturalHeight ? 'tall' : 'wide' ];
	if ( house || ! part || ! still.naturalWidth ) return;
	const w = still.clientWidth, h = still.clientHeight, k = Math.max( w / still.naturalWidth, h / still.naturalHeight ), W = still.naturalWidth * k, H = still.naturalHeight * k;
	place( ( s ) => { const b = part[ s ] || [ 0, 0, 0, 0 ]; return [ ( w - W ) / 2 + b[ 0 ] * W, ( h - H ) / 2 + b[ 1 ] * H, b[ 2 ] * W, b[ 3 ] * H ]; } );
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
addEventListener( 'resize', early );

( async () => {
	try {
		const { createBuilding } = await import( './building-room.js?v=8f2d8872' );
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
	const from = items.find( ( i ) => '#' + i.slug === location.hash );
	if ( from ) enter( from );
	new ResizeObserver( () => { house.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'building-lost', () => { if ( open ) leave(); house = null; root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); early(); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.house = house; // for testing on this computer
} )();
