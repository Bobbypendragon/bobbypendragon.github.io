// Between pages, the picture you tapped grows into the next page's picture (Dec 2026; styles: show-vt.css). Pages: Projects
// and each project. Browsers without this just change pages. It also fetches the next picture when a link is pointed at.
( () => {
	const slugOf = ( url ) => ( /projects\/([\w-]+)\.html/.exec( url || '' ) || [] )[ 1 ];
	const inView = ( n ) => { const b = n?.getBoundingClientRect(); return !! b && b.width > 0 && b.bottom > 60 && b.top < innerHeight; };
	const hero = () => document.querySelector( '.pj-room' );
	const img = document.currentScript.src.replace( /js\/grow\.js.*$/, 'img/' );
	const ready = new Set();
	let tapped = null, came = null, marked = [];
	const mark = ( n, name ) => { if ( n ) { n.style.viewTransitionName = name; marked.push( n ); } };
	const clear = () => { for ( const n of marked ) { n.style.viewTransitionName = ''; n.classList.remove( 'is-going' ); } marked = []; };
	// what stands for a project on this page: the link tapped if it is a window, else its picture
	const pictureOf = ( slug ) => {
		if ( tapped?.classList.contains( 'house-window' ) && slugOf( tapped.href ) === slug ) return tapped;
		return document.querySelector( `[data-slug="${ slug }"] img` );
	};
	addEventListener( 'click', ( e ) => { tapped = e.target.closest?.( 'a[href]' ) || null; }, true );
	const ahead = ( e ) => {
		const a = e.target.closest?.( 'a[href]' ), slug = a && slugOf( a.href );
		if ( ! slug || ready.has( slug ) || navigator.connection?.saveData ) return;
		ready.add( slug );
		new Image().src = `${ img }${ matchMedia( '(max-width: 59.99em)' ).matches ? 'room' : 'ride' }-${ slug }.webp`;
	};
	for ( const on of [ 'pointerover', 'focusin', 'touchstart' ] ) addEventListener( on, ahead, { passive: true, capture: true } );
	addEventListener( 'pageswap', ( e ) => {
		clear();
		const to = came = slugOf( e.activation?.entry?.url );
		if ( ! e.viewTransition ) return;
		const next = to && pictureOf( to );
		if ( hero() && ( ! inView( hero() ) || inView( next ) ) ) mark( hero(), 'none' );
		if ( inView( next ) ) { mark( next, 'room' ); next.classList.add( 'is-going' ); }
	} );
	addEventListener( 'pagereveal', ( e ) => {
		clear();
		if ( ! e.viewTransition ) return;
		// Back can bring this page out of the browser's memory: then the page it last sent someone to is the one they return from
		const from = slugOf( window.navigation?.activation?.from?.url ) || ( came && came !== slugOf( location.href ) ? came : '' );
		const back = from && pictureOf( from );
		came = tapped = null;
		if ( hero() && ( ! inView( hero() ) || inView( back ) ) ) mark( hero(), 'none' );
		if ( inView( back ) ) mark( back, 'room' );
		e.viewTransition.finished.finally( clear );
	} );
} )();
