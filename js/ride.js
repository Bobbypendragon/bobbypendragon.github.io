// A project's own page as a short ride (Dec 2026; _tools/ride.py): one picture stays put while the cards pass, and the
// camera moves to a new part of the room at each stop. Without this file the stops are plain screens in a row.
const photo = document.querySelector( '.ride-photo' ), img = photo.querySelector( 'img' );
const stops = [ ...document.querySelectorAll( '.stop' ) ], links = [ ...document.querySelectorAll( '.line-map a' ) ];
const header = document.querySelector( '.site-header' ), map = document.querySelector( '.line-map' );
const tall = window.matchMedia( '(orientation: portrait), (max-width: 59.99em) and (min-height: 32.01em)' );
let here = null;

// Wide screens: one point of the photo goes to the middle of what the card leaves free. Upright ones have their own
// photo, and the whole room sits in the space above the card. Either way the photo fills the screen.
const room = photo.dataset.room.split( ' ' ).map( Number );
function aim() {
	const [ x, y, zoom ] = here.dataset.cam?.split( ' ' ).map( Number ) ?? [ 0.5, 0.5, 1 ], up = tall.matches;
	const W = photo.clientWidth, H = photo.clientHeight, card = here.querySelector( '.card' ), top = header.offsetHeight;
	const pw = up ? 1100 : 1760, ph = up ? 2240 : 1100, base = Math.max( W / pw, H / ph );
	let s = base * zoom, u = x * pw, v = y * ph, fx, fy;
	if ( up ) {
		const free = Math.max( 248, H - top - map.offsetHeight - card.offsetHeight - 16 );
		s = Math.max( W / pw, H / ph, Math.min( W / pw * ( here.id === 'meet' ? 1.06 : 1.3 ), ( free - 16 ) / room[ 3 ] ) );
		u = room[ 0 ] + x * room[ 2 ];
		v = room[ 1 ] + room[ 3 ] / 2;
		fx = W / 2;
		fy = top + free / 2;
	} else {
		fx = ( card.offsetLeft + card.offsetWidth + W - map.offsetWidth ) / 2;
		fy = ( top + H ) / 2;
	}
	const px = Math.min( 0, Math.max( W - pw * s, fx - u * s ) ), py = Math.min( 0, Math.max( H - ph * s, fy - v * s ) );
	img.style.transform = `translate3d(${ px.toFixed( 1 ) }px, ${ py.toFixed( 1 ) }px, 0) scale(${ s.toFixed( 4 ) })`;
}
// on an upright screen the card sits under the picture: tell the picture how much room is left
function fit() {
	for ( const s of stops ) s.style.setProperty( '--card', s.querySelector( '.card' ).offsetHeight + 'px' );
	document.body.style.setProperty( '--top', header.offsetHeight + 'px' );
	document.body.style.setProperty( '--map', map.offsetHeight + 'px' );
	aim();
}
function go( stop ) {
	if ( stop === here ) return;
	here?.classList.remove( 'is-on' );
	here?.querySelector( 'video' )?.pause();
	here = stop;
	stop.classList.add( 'is-on' );
	photo.classList.toggle( 'is-dim', stop.dataset.view === 'real' );
	for ( const a of links ) {
		if ( a.hash === '#' + stop.id ) a.setAttribute( 'aria-current', 'step' );
		else a.removeAttribute( 'aria-current' );
	}
	aim();
}
const nearest = () => stops.reduce( ( a, b ) => ( b.getBoundingClientRect().top < innerHeight * 0.5 ? b : a ), stops[ 0 ] );
go( nearest() );
document.body.classList.add( 'is-ride' );
fit();
addEventListener( 'scroll', () => go( nearest() ), { passive: true } );
const watch = new ResizeObserver( fit );
for ( const s of stops ) watch.observe( s.querySelector( '.card' ) );
watch.observe( photo );
requestAnimationFrame( () => requestAnimationFrame( () => document.body.classList.add( 'can-move' ) ) ); // the first view is set, not travelled to
