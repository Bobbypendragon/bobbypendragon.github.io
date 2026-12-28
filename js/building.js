// The Projects page: the building's windows are links laid over the picture. One tap on a window opens that project, like
// any link, so it works with a keyboard, a screen reader and in a new tab. Computers get the live 3D building; phones keep
// the still picture, with every window showing, and never download the 3D. The picture that grows is js/grow.js.
const root = document.querySelector( '.house' );
const canvas = root.querySelector( '.night-scene' );
const card = root.querySelector( '.night-card' );
const pins = root.querySelector( '.house-windows' );
const still = root.querySelector( '.night-still' );
const items = [ ...document.querySelectorAll( '.all-list > li' ) ].sort( ( a, b ) => a.dataset.tour - b.dataset.tour ).map( ( li ) => ( {
	slug: li.dataset.slug, short: li.dataset.short, page: li.querySelector( 'h3 a' ).getAttribute( 'href' ),
} ) );
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const small = window.matchMedia( '(max-width: 59.99em)' ).matches || navigator.connection?.saveData === true;
const mode = () => document.documentElement.dataset.mode === 'light';
let house = null;

// addresses from before December 28, 2026: a window had its own, and so did the workshop
const old = items.find( ( it ) => '#' + it.slug === location.hash );
if ( old ) location.replace( old.page );
else if ( location.hash === '#workshop' ) location.replace( '#how-i-work' );

for ( const it of items ) {
	const a = it.pin = document.createElement( 'a' ), name = document.createElement( 'span' );
	a.href = it.page;
	a.className = 'house-window';
	name.textContent = it.short;
	a.append( name );
	const on = () => house?.light( it.slug ), off = () => house?.light( null );
	a.addEventListener( 'pointerenter', on );
	a.addEventListener( 'pointerleave', off );
	a.addEventListener( 'focus', on );
	a.addEventListener( 'blur', off );
	pins.append( a );
}
function place( box ) {
	for ( const it of items ) {
		const [ x, y, w, h ] = box( it.slug ), st = it.pin.style;
		st.transform = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px)`;
		st.width = `${ w.toFixed( 1 ) }px`;
		st.height = `${ h.toFixed( 1 ) }px`;
	}
}
// The links sit on the still picture: data-windows has each window's box in it, as shares of the picture.
const shares = JSON.parse( root.dataset.windows || '{}' );
function early() {
	const part = shares[ still.naturalWidth < still.naturalHeight ? 'tall' : 'wide' ];
	if ( house || ! part || ! still.naturalWidth ) return;
	const w = still.clientWidth, h = still.clientHeight, k = Math.max( w / still.naturalWidth, h / still.naturalHeight ), W = still.naturalWidth * k, H = still.naturalHeight * k, down = parseFloat( getComputedStyle( still ).objectPosition.split( ' ' )[ 1 ] ) / 100; // which part of a tall picture shows
	place( ( s ) => { const b = part[ s ] || [ 0, 0, 0, 0 ]; return [ still.offsetLeft + ( w - W ) / 2 + b[ 0 ] * W, ( h - H ) * down + b[ 1 ] * H, b[ 2 ] * W, b[ 3 ] * H ]; } );
	root.classList.add( 'has-windows' );
}
// the header lamp may disagree with the computer's own light or dark setting: show the picture that agrees with the lamp
const sources = [ ...root.querySelectorAll( 'source' ) ].map( ( s ) => [ s, s.media ] );
function lamp() {
	const swap = mode() === window.matchMedia( '(prefers-color-scheme: dark)' ).matches;
	for ( const [ s, m ] of sources ) { const want = swap ? m.replace( /dark|light/, ( x ) => x === 'dark' ? 'light' : 'dark' ) : m; if ( s.media !== want ) s.media = want; }
	house?.day( mode() );
}
lamp();
new MutationObserver( lamp ).observe( document.documentElement, { attributes: true, attributeFilter: [ 'data-mode' ] } );
if ( still.complete ) early();
still.addEventListener( 'load', early );
new ResizeObserver( early ).observe( still );

function fit() { // the house fills what the card leaves free
	const s = root.getBoundingClientRect(), left = card.getBoundingClientRect().right - s.left;
	const tall = Math.min( s.height, innerHeight - Math.max( 0, s.top ) );
	house.setFree( { x: left + 8, y: 14, w: Math.max( 200, s.width - left - 24 ), h: Math.max( 120, tall - 22 ) } );
}
async function load() {
	const model = import( '../models/building.model.js?v=38ea66d8' ); // the big download starts first
	model.catch( () => 0 );
	try {
		const { createBuilding } = await import( './building-room.js?v=4b341a8b' );
		house = await createBuilding( canvas, { model, light: mode(), reduce: () => calm.matches, small, slugs: items.map( ( i ) => i.slug ), onFrame: () => house && place( ( s ) => house.windowBox( s ) ) } );
	} catch ( e ) {
		console.error( e );
		root.classList.add( 'no-3d' );
		return;
	}
	lamp();
	fit();
	root.classList.add( 'has-3d' );
	new ResizeObserver( () => { if ( house ) { house.resize(); fit(); } } ).observe( root );
	canvas.addEventListener( 'building-lost', () => { house = null; root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); early(); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.house = house; // for testing on this computer
}
if ( ! small && ! old ) load();
