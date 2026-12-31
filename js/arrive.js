/* Loaded before first paint. When a project was opened by flying into it (js/stage.js), the last picture of the flight stays on
   screen until this page has drawn the same view itself, so the two pages read as one move. Without support the page just opens. */
( () => {
	let f = null;
	try { f = JSON.parse( sessionStorage.getItem( 'flight' ) ); sessionStorage.removeItem( 'flight' ); } catch { /* storage is off */ }
	if ( ! f || Date.now() - f.when > 5000 || ! location.pathname.endsWith( f.page ) || location.hash ) return;
	window.flight = f;
	addEventListener( 'pagereveal', ( e ) => {
		const vt = e.viewTransition, root = document.documentElement;
		if ( ! vt ) return;
		root.dataset.arrive = '1';
		vt.ready.then( () => {
			const old = { pseudoElement: '::view-transition-old(root)' }, hold = root.animate( { opacity: [ 1, 1 ] }, { ...old, duration: 2200 } );
			let done = false;
			const go = () => { if ( done ) return; done = true; root.animate( { opacity: [ 1, 0 ] }, { ...old, duration: 420, easing: 'ease-out', fill: 'forwards' } ); hold.cancel(); };
			hold.finished.then( go, () => {} );
			if ( f.lit ) go(); else f.show = go;
		} ).catch( () => {} );
		vt.finished.finally( () => delete root.dataset.arrive );
	} );
} )();
