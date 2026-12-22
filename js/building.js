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
function enter( it ) {
	open = it;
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
function follow() { // keep each link on its window
	if ( open ) return;
	for ( const it of items ) {
		const [ x, y, w, h ] = house.windowBox( it.slug ), st = it.pin.style;
		st.transform = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px)`;
		st.width = `${ w.toFixed( 1 ) }px`;
		st.height = `${ h.toFixed( 1 ) }px`;
	}
}

( async () => {
	try {
		const { createBuilding } = await import( './building-room.js' );
		house = await createBuilding( canvas, { reduce: () => calm.matches, small: phone.matches || navigator.connection?.saveData === true, slugs: items.map( ( i ) => i.slug ), onFrame: () => house && follow() } );
	} catch ( e ) {
		console.error( e );
		root.classList.add( 'no-3d' );
		return;
	}
	const day = () => house.day( document.documentElement.dataset.mode === 'light' ); // the lamp in the header: evening, or night
	day();
	new MutationObserver( day ).observe( document.documentElement, { attributes: true, attributeFilter: [ 'data-mode' ] } );
	fit();
	root.classList.add( 'has-3d' );
	new ResizeObserver( () => { house.resize(); fit(); } ).observe( root );
	new ResizeObserver( fit ).observe( card );
	canvas.addEventListener( 'building-lost', () => { if ( open ) leave(); root.classList.remove( 'has-3d' ); root.classList.add( 'no-3d' ); } );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.house = house; // for testing on this computer
} )();
