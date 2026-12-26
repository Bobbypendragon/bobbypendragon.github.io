// The live picture at the top of each project page (Dec 2026): something small to play with instead of a screenshot to
// read. This file runs the stage, the controls and the clock; js/live-<name>.js draws. Plain 2D canvas, so it is light on
// a phone. It only moves while it can be seen, it can be paused, and with reduced motion it shows results, not movement.
// Pages: _tools/live.py. Without JavaScript the page shows the project's screenshot instead.

import { C, pen } from './live-kit.js?v=077244c4';

const make = ( tag, props = {}, ...kids ) => { const n = Object.assign( document.createElement( tag ), props ); n.append( ...kids ); return n; };
const calm = window.matchMedia( '(prefers-reduced-motion: reduce)' );

function mount( root, build ) {
	const stage = root.querySelector( '.live-stage' ), bar = root.querySelector( '.live-bar' ), said = root.querySelector( '.live-say' );
	const canvas = make( 'canvas', { className: 'live-canvas' } ), ctx = canvas.getContext( '2d' );
	canvas.setAttribute( 'role', 'img' );
	canvas.setAttribute( 'aria-label', root.dataset.label );
	stage.append( canvas );
	let raf = 0, last = 0, seen = false, begun = false, paused = false, spoken = 0;

	const ui = {
		root, stage, bar, ctx, w: 1, h: 1, tall: false, t: 0, ...pen( ctx ),
		get calm() { return calm.matches; },
		get paused() { return paused; },
		// the sentence under the picture. It is read out only when it settles, so a running count never chatters.
		say( s, now = true ) {
			if ( said.textContent === s ) return;
			said.textContent = s;
			clearTimeout( spoken );
			if ( now ) spoken = setTimeout( () => { heard.textContent = s; }, 700 );
		},
		button( label, on, { main = false, pressed, parent = bar } = {} ) {
			const b = make( 'button', { type: 'button', className: main ? 'btn-stage' : 'live-btn' }, label );
			if ( pressed !== undefined ) b.setAttribute( 'aria-pressed', String( pressed ) );
			b.addEventListener( 'click', () => { touched(); on( b ); wake(); } );
			parent.append( b );
			return b;
		},
		toggle( label, value, on ) {
			return ui.button( label, ( b ) => { const v = b.getAttribute( 'aria-pressed' ) !== 'true'; b.setAttribute( 'aria-pressed', String( v ) ); on( v ); }, { pressed: value } );
		},
		choice( label, options, value, on ) {
			const group = make( 'div', { className: 'live-choice' } );
			group.setAttribute( 'role', 'group' );
			group.setAttribute( 'aria-label', label );
			group.append( make( 'span', {}, label ) );
			const all = options.map( ( [ v, text ] ) => ui.button( text, () => { set( v ); on( v ); }, { pressed: v === value, parent: group } ) );
			const set = ( v ) => options.forEach( ( o, i ) => all[ i ].setAttribute( 'aria-pressed', String( o[ 0 ] === v ) ) );
			bar.append( group );
			return { set };
		},
		range( label, { min, max, step = 1, value, show = String }, on ) {
			const input = make( 'input', { type: 'range', min, max, step, value } ), out = make( 'output', {}, show( value ) );
			const text = () => { const v = Number( input.value ); out.textContent = show( v ); input.setAttribute( 'aria-valuetext', show( v ) ); return v; };
			text();
			input.addEventListener( 'input', () => { touched(); on( text() ); wake(); } );
			bar.append( make( 'label', { className: 'live-range' }, make( 'span', {}, label, ' ' , out ), input ) );
			return { set( v ) { input.value = v; text(); }, get value() { return Number( input.value ); } };
		},
		wake,
		touch: () => { touched(); wake(); }, // the picture itself was used
		onTouch: null,
	};
	const heard = make( 'p', { className: 'sr-only' } );
	heard.setAttribute( 'role', 'status' );
	root.append( heard );
	const touched = () => { if ( paused ) hold( false ); ui.onTouch?.(); };

	const demo = build( ui );
	const pause = make( 'button', { type: 'button', className: 'live-pause' } );
	const hold = ( on ) => { paused = on; pause.textContent = on ? 'Play' : 'Pause'; if ( ! on ) wake(); };
	pause.addEventListener( 'click', () => hold( ! paused ) );
	hold( false );
	stage.append( pause );
	const showPause = () => { pause.hidden = calm.matches; };
	showPause();
	calm.addEventListener( 'change', () => { showPause(); wake(); } );

	function size() {
		const dpr = Math.min( window.devicePixelRatio || 1, 2 );
		ui.w = Math.max( 1, stage.clientWidth );
		ui.h = Math.max( 1, stage.clientHeight );
		ui.tall = ui.w < 620;
		canvas.width = Math.round( ui.w * dpr );
		canvas.height = Math.round( ui.h * dpr );
		ctx.setTransform( dpr, 0, 0, dpr, 0, 0 );
		demo.layout?.();
		paint( 0 );
	}
	function paint( dt ) {
		ui.t += dt;
		ctx.fillStyle = C.night;
		ctx.fillRect( 0, 0, ui.w, ui.h );
		return demo.frame( dt );
	}
	function frame( now ) {
		raf = 0;
		const dt = Math.min( 0.05, Math.max( 0, ( now - last ) / 1000 ) );
		last = now;
		const more = paint( calm.matches ? 0 : dt );
		pause.classList.toggle( 'is-idle', ! more );
		if ( more && seen && ! paused && ! calm.matches ) raf = requestAnimationFrame( frame );
	}
	function wake() {
		if ( raf || ! seen || paused ) return;
		last = performance.now();
		raf = requestAnimationFrame( frame );
	}
	new ResizeObserver( size ).observe( stage );
	size();
	new IntersectionObserver( ( [ e ] ) => { // the picture is fixed to the screen on a project page, so its stop is what comes and goes
		seen = e.isIntersecting;
		if ( seen && ! begun && e.intersectionRatio > 0.3 ) { begun = true; demo.start?.(); }
		if ( seen ) wake();
	}, { threshold: [ 0, 0.35 ] } ).observe( root );
	document.fonts?.ready.then( () => { if ( ! raf ) paint( 0 ); } );
	root.classList.add( 'is-live' );
	if ( /(localhost|127\.0\.0\.1)$/.test( location.hostname ) ) window.live = { ui, demo }; // for testing on this computer
}

for ( const root of document.querySelectorAll( '.live' ) ) {
	import( `./live-${ root.dataset.live }.js?v=077244c4` ).then( ( m ) => mount( root, m.default ) ).catch( ( e ) => { console.error( e ); root.classList.add( 'no-live' ); } );
}
