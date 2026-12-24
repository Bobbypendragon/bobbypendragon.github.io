// The line: scroll moves an orthographic camera from stop to stop over a baked 3D station.
// No fetch, no blob: workers, no WebAssembly, no HTML strings: it runs under the site's strict CSP (Draco decoding
// runs in this site's own worker file, draco-worker.js).
// The model arrives as a JS module (base64 of a Draco .glb); the lightmap loads as an image.

import {
	Color, MeshBasicMaterial, OrthographicCamera, Scene, SRGBColorSpace,
	Texture, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { WorkerDracoLoader } from './draco-main.js';
import { createLife } from './life.js';
import { createWeather } from './weather.js';
import { createSky } from './sky.js';
import { createLink } from './link.js';
import { createPost, markGlow } from './post.js';
import { applySurface, initSurfaces, surfaceOf } from './surfaces.js';

const root = document.documentElement;
const canvas = document.querySelector( '.scene' );
const pinLayer = document.querySelector( '.pins' );
const sections = [ ...document.querySelectorAll( '.stop' ) ];
const navLinks = [ ...document.querySelectorAll( '.line-map a' ) ];
const navItems = [ ...document.querySelectorAll( '.line-map li' ) ];
const reduceMotion = window.matchMedia( '(prefers-reduced-motion: reduce)' );
const rainButton = document.querySelector( '.weather' );
// Phones, small windows and data saver get the 2048 px light map (under half the bytes) and load each later station
// only as the ride nears it; the 4096 px map is only worth it on a big screen, where its detail shows.
const smallLight = window.matchMedia( '(max-width: 900px), (max-height: 600px)' ).matches || navigator.connection?.saveData === true;

// Blender works in z-up metres; three.js is y-up. (x, y, z) in Blender is (x, z, -y) here.
const fromBlender = ( [ x, y, z ] ) => new Vector3( x, z, - y );

// The stations stand side by side along x, each board built around its own centre; between them, the line.
const BOARDS = { singapore: 0, sydney: 64, toronto: 128 };

// One view per section, in the same order as the page. target and pin are Blender coordinates on that section's
// board; me is where I stand there (personal.py); scale is how many metres of the scene fit across a landscape screen.
const VIEWS = {
	'singapore': { target: [ 1.2, 3.0, 3.6 ], scale: 64, landmarks: [ [ [ - 6.2, 12.3, 2.3 ], 'Merlion' ], [ [ 4.4, 14.6, 8.4 ], 'Marina Bay' ] ] },
	'toa-payoh': { target: [ - 12.0, 3.2, 5.2 ], scale: 23, pin: [ - 12.5, 6.6, 9.6 ], label: 'Toa Payoh', me: [ -11.95, 1.05, 1.22 ] },
	'tiong-bahru': { target: [ - 2.4, 3.4, 1.4 ], scale: 13.5, pin: [ - 2.5, 5.3, 4.5 ], label: 'Tiong Bahru', me: [ -1.3, 0.42, 1.22 ] },
	'raffles': { target: [ 6.2, 5.4, 2.4 ], scale: 15.5, pin: [ 5.8, 8.3, 4.6 ], label: 'Raffles', me: [ 5, 1.15, 1.22 ] },
	'orchard-road': { target: [ 15.0, 4.2, 3.4 ], scale: 19, pin: [ 16.1, 6.4, 8.9 ], label: 'Orchard Road', me: [ 15, 1.25, 1.22 ] },
	'sydney': { target: [ 1.0, 3.4, 4.0 ], scale: 64, landmarks: [ [ [ 16.2, 13.6, 3.0 ], 'Opera House' ], [ [ 0.4, 13.55, 4.7 ], 'Queen Victoria Building' ] ] },
	'macquarie': { target: [ - 12.4, 4.4, 1.8 ], scale: 17.5, pin: [ - 12.9, 7.8, 4.0 ], label: 'Macquarie University', me: [ -13.3, 4.55, 1.22 ] },
	'chatswood': { target: [ - 4.0, 4.8, 4.4 ], scale: 21, pin: [ - 4.6, 7.7, 10.9 ], label: 'Chatswood', me: [ -3.55, 5.25, 1.22 ] },
	'bornga': { target: [ 1.5, 3.9, 1.5 ], scale: 12.5, pin: [ 2.2, 2.7, 4.0 ], label: 'Bornga', me: [ 0.25, 1.35, 1.22 ] },
	'doppeltime': { target: [ 6.0, 7.6, 5.6 ], scale: 16, pin: [ 5.9, 8.5, 11.4 ], label: 'Doppeltime' },
	'sydney-tower': { target: [ 8.8, 6.0, 8.0 ], scale: 29, pin: [ 9.0, 7.8, 17.0 ], label: 'Sydney Tower' },
	'hoyts': { target: [ 15.0, 4.6, 2.8 ], scale: 17, pin: [ 15.3, 5.5, 5.4 ], label: 'Hoyts', me: [ 14.35, 3.25, 1.22 ] },
	'toronto': { target: [ 1.0, 3.4, 4.0 ], scale: 64, landmarks: [ [ [ - 15.4, 13.5, 4.9 ], 'Flatiron' ], [ [ 3.6, 14.4, 3.9 ], 'St Lawrence Market' ], [ [ 16.0, 8.4, 15.6 ], 'CN Tower' ] ] },
	'george-brown': { target: [ - 13.4, 4.2, 1.8 ], scale: 15, pin: [ - 13.6, 3.7, 4.7 ], label: 'George Brown College', me: [ -13, 2.55, 1.22 ] },
	'the-office': { target: [ - 4.2, 4.6, 1.2 ], scale: 13.5, pin: [ - 4.2, 6.5, 4.1 ], label: 'ISTEP', me: [ -3.65, 1.75, 1.22 ] },
	'lecture': { target: [ 4.5, 5.6, 1.2 ], scale: 12.5, pin: [ 4.5, 2.6, 3.4 ], label: 'The lecture', me: [ 6.35, 1.75, 1.22 ] },
	'rotman': { target: [ 12.0, 4.8, 2.4 ], scale: 13, pin: [ 12.0, 4.4, 5.3 ], label: 'Rotman', me: [ 13.45, 2.2, 1.22 ] },
	'next': { target: [ 4.5, 3.6, 7.0 ], scale: 62 },
};
const shift = ( p, x ) => p && [ p[ 0 ] + x, p[ 1 ], p[ 2 ] ];
const views = sections.map( ( s ) => {
	const v = VIEWS[ s.id ] || VIEWS.singapore;
	const x = BOARDS[ s.dataset.station ] || 0;
	return { ...v, target: shift( v.target, x ), pin: shift( v.pin, x ), me: shift( v.me, x ), landmarks: ( v.landmarks || [] ).map( ( [ p, l ] ) => [ shift( p, x ), l ] ) };
} );

// The camera looks down from the front right, as in the Blender renders (tilt 58°, turn 32°).
const tilt = 58 * Math.PI / 180;
const turn = 32 * Math.PI / 180;
const back = fromBlender( [ Math.sin( turn ) * Math.sin( tilt ), - Math.cos( turn ) * Math.sin( tilt ), Math.cos( tilt ) ] );

let renderer;
try {
	// No antialias on the canvas itself: post.js draws the board multisampled, then adds the glow and the grade.
	renderer = new WebGLRenderer( { canvas, antialias: false, powerPreference: 'high-performance' } );
} catch ( e ) {
	root.classList.add( 'no-3d' );
}

if ( renderer ) start().catch( ( e ) => {
	console.error( e );
	root.classList.add( 'no-3d' );
} );

async function start() {

	renderer.outputColorSpace = SRGBColorSpace;
	renderer.setClearColor( new Color( '#8C8AA3' ), 1 ); // until the sky (sky.js) is up

	const scene = new Scene();
	const camera = new OrthographicCamera( - 1, 1, 1, - 1, 0.1, 400 );

	renderer.localClippingEnabled = true; // the train and cars vanish at the edges of the board
	const post = createPost( renderer, { samples: smallLight ? 2 : 4 } );
	initSurfaces( renderer );
	const deviceSize = new Vector2();
	const sky = createSky( scene );
	const lives = [];

	// Load a station's board, put it in its place along the line, and bring it to life.
	async function addBoard( name ) {
		const mod = await import( `../models/${ name }.model.js` );
		const [ model, lightMap ] = await Promise.all( [ loadModel( mod ), loadLightMap( mod ) ] );
		lightMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
		const tintable = [];
		model.scene.traverse( ( o ) => {
			if ( ! o.isMesh ) return;
			const mesh = o.name || o.parent.name;
			if ( mesh.startsWith( 'mv_' ) ) return; // movers: life.js gives them their materials
			if ( mesh.endsWith( '-glow' ) ) {
				o.material = new MeshBasicMaterial( { vertexColors: true, color: new Color( 1.5, 1.5, 1.5 ) } );
				markGlow( o.material );
			} else if ( mesh.includes( '-detail' ) ) {
				o.material = new MeshBasicMaterial( { vertexColors: true } );
				tintable.push( o.material );
			} else {
				// MeshBasicMaterial divides the light map by pi; the bake's intensity is for a plain multiply.
				o.material = new MeshBasicMaterial( { vertexColors: true, lightMap, lightMapIntensity: lightMap.userData.intensity * Math.PI } );
				tintable.push( o.material );
			}
			const kind = surfaceOf( mesh );
			if ( kind ) applySurface( o.material, kind );
		} );
		const offset = new Vector3( BOARDS[ name ], 0, 0 );
		model.scene.position.copy( offset );
		// Get it ready before it joins the scene, so its first frame doesn't stall the ride: upload the light map and
		// compile its shaders (in parallel where the browser can).
		renderer.initTexture( lightMap );
		model.scene.updateMatrixWorld( true );
		const life = createLife( model, mod.meta.movers || {}, scene, offset );
		for ( const [ name, info ] of Object.entries( mod.meta.movers || {} ) ) { // lamps that switch: traffic lights, bulbs
			if ( info.kind !== 'blink' && info.kind !== 'signal' ) continue;
			const node = model.scene.getObjectByName( 'mv_' + name );
			if ( node?.material ) markGlow( node.material );
		}
		try {
			await post.prepare( model.scene, camera, scene );
		} catch ( e ) { /* compiled on first draw instead */ }
		scene.add( model.scene );
		lives.push( { life, x: offset.x } );
		const train = model.scene.getObjectByName( 'mv_train' );
		return {
			tintable: [ ...tintable, ...life.tintable ], puddles: life.puddles, x: offset.x,
			light: sky.hours[ Object.keys( BOARDS ).indexOf( name ) ].light,
			train, trainLength: mod.meta.movers?.train?.length,
		};
	}

	const first = await addBoard( 'singapore' );
	const weather = createWeather( scene, { tintable: first.tintable, puddles: first.puddles, boards: [ first.x ], light: first.light } );
	const link = createLink( scene, Object.values( BOARDS ) );
	if ( first.train ) link.setTrain( first.train, first.trainLength );
	weather.add( { tintable: link.tintable, puddles: [], light: sky.hours[ 1 ].light } );

	// ---- pins over each place (decorative: the same names are in the cards and the stop list)
	const pins = [];
	sections.forEach( ( s, i ) => {
		const v = views[ i ];
		const marks = v.pin ? [ [ v.pin, v.label ] ] : [ ...v.landmarks ]; // a stop's own pin, or a station's landmarks
		if ( v.me ) marks.push( [ v.me, 'Me', true ] );
		for ( const [ at, label, me ] of marks ) {
			const el = document.createElement( 'span' );
			el.className = me ? 'pin pin-me' : 'pin';
			el.textContent = label;
			pinLayer.appendChild( el );
			pins.push( { el, at: fromBlender( at ), index: i, station: s.dataset.station, own: !! v.pin && ! me, me: !! me, w: 0, h: 0, css: '', away: null, on: null } );
		}
	} );

	// ---- camera state: where scroll says to be, and where we are now (eased towards it)
	const now = { target: fromBlender( views[ 0 ].target ), scale: views[ 0 ].scale };
	let width = 0, height = 0, raf = 0, active = - 1, last = 0, clock = 0;

	// Resolution follows how the device copes: start at the screen's density (at most 2), step down while the ride
	// runs below 60 fps, and back up a step if it stays quick. A steady 30 fps is a capped display (a battery saver),
	// not a struggling one, and is left alone.
	const maxRatio = Math.min( window.devicePixelRatio || 1, 2 );
	const base = 1000 / 60;
	let ratio = maxRatio, slowFor = 0, quickFor = 0, raised = 0;
	const intervals = [];
	function adapt( ms ) {
		if ( ms <= 0 || ms > 250 ) return; // a hidden tab or a one-off hitch, not the device's pace
		intervals.push( ms );
		if ( intervals.length < 30 ) return;
		const sorted = intervals.slice().sort( ( a, b ) => a - b );
		intervals.length = 0;
		const median = sorted[ 15 ];
		const capped = Math.abs( sorted[ 3 ] - 33.3 ) < 3 && Math.abs( sorted[ 26 ] - 33.3 ) < 3;
		if ( capped ) return;
		if ( median > base * 1.45 ) {
			quickFor = 0;
			if ( ++ slowFor >= 2 && post.lens ) {
				post.lens = false; // the soft edges go first, then resolution
				slowFor = 0;
			} else if ( slowFor >= 2 && ratio > 1 ) {
				ratio = Math.max( 1, Math.round( ( ratio - 0.25 ) * 4 ) / 4 );
				slowFor = 0;
				resize();
			}
		} else if ( median < base * 1.1 ) {
			slowFor = 0;
			if ( ++ quickFor >= 10 && ratio < maxRatio && raised < 2 ) {
				ratio = Math.min( maxRatio, ratio + 0.25 );
				quickFor = 0;
				raised ++;
				resize();
			}
		} else {
			slowFor = 0;
			quickFor = 0;
		}
	}

	function resize() {
		width = window.innerWidth;
		height = window.innerHeight;
		renderer.setPixelRatio( ratio );
		renderer.setSize( width, height, false );
		renderer.getDrawingBufferSize( deviceSize );
		post.setSize( deviceSize.x, deviceSize.y );
	}

	function scrollPosition() {
		// 0 at the first section, 1 at the second, and so on (every section is one screen tall).
		const y = window.scrollY;
		let i = 0;
		while ( i < sections.length - 1 && sections[ i + 1 ].offsetTop <= y ) i ++;
		const top = sections[ i ].offsetTop;
		const next = i < sections.length - 1 ? sections[ i + 1 ].offsetTop : top + 1;
		return Math.min( sections.length - 1, i + Math.max( 0, Math.min( 1, ( y - top ) / ( next - top ) ) ) );
	}

	const smooth = ( t ) => t * t * ( 3 - 2 * t );

	function goal() {
		const p = scrollPosition();
		if ( reduceMotion.matches ) {
			const v = views[ Math.round( p ) ];
			return { target: fromBlender( v.target ), scale: v.scale, p };
		}
		const i = Math.min( Math.floor( p ), views.length - 2 );
		// Rest on each stop for the middle of its section; travel between stops in between.
		const t = smooth( Math.max( 0, Math.min( 1, ( p - i - 0.3 ) / 0.4 ) ) );
		const a = views[ i ], b = views[ i + 1 ];
		return {
			target: fromBlender( a.target ).lerp( fromBlender( b.target ), t ),
			scale: a.scale + ( b.scale - a.scale ) * t,
			p,
		};
	}

	// The hour follows the ride: it holds in each city and turns on the way to the next.
	function hourAt( x ) {
		const b = Object.values( BOARDS );
		for ( let i = 0; i < b.length - 1; i ++ ) if ( x < b[ i + 1 ] ) return i + smooth( Math.max( 0, Math.min( 1, ( x - b[ i ] - 18 ) / ( b[ i + 1 ] - b[ i ] - 32 ) ) ) );
		return b.length - 1;
	}

	function placeCamera() {
		const wide = width >= 960;
		const aspect = width / height;
		let halfW, halfH;
		if ( aspect >= 1 ) {
			halfW = now.scale / 2;
			halfH = halfW / aspect;
		} else {
			halfW = now.scale * 0.33;
			halfH = halfW / aspect;
		}
		// Leave room for the card: on wide screens the subject sits right of centre, on narrow ones above it.
		const sx = wide ? - 0.22 * halfW : 0;
		const sy = wide ? 0 : - 0.28 * halfH;
		camera.left = - halfW + sx;
		camera.right = halfW + sx;
		camera.top = halfH + sy;
		camera.bottom = - halfH + sy;
		camera.position.copy( now.target ).addScaledVector( back, 80 );
		camera.lookAt( now.target );
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	}

	// Sizes are read once (and after a resize), never inside the frame, so drawing a frame forces no layout.
	const lineMap = document.querySelector( '.line-map' );
	let mapBox = null, cardBoxes = [];
	const measurePins = () => {
		for ( const pin of pins ) {
			pin.w = pin.el.offsetWidth;
			pin.h = pin.el.offsetHeight;
		}
		const m = lineMap?.getBoundingClientRect();
		mapBox = m && [ m.left, m.top, m.right, m.bottom ];
		cardBoxes = sections.map( ( s ) => {
			const c = s.querySelector( '.card' )?.getBoundingClientRect();
			return c && [ c.left, c.top + window.scrollY, c.right, c.bottom + window.scrollY ];
		} );
	};
	const v3 = new Vector3();
	const taken = [];
	const hits = ( x0, y0, x1, y1, b, gap ) => b && x0 < b[ 2 ] + gap && x1 > b[ 0 ] - gap && y0 < b[ 3 ] + gap && y1 > b[ 1 ] - gap;
	// At a place, only its own label shows. Over a whole city its places are named, then its landmarks, and a label that
	// would cover another, the card or the line map stays away.
	function placePins( stop ) {
		const close = !! views[ stop ].pin, station = sections[ stop ].dataset.station;
		const cardBox = cardBoxes[ stop ], scroll = window.scrollY;
		taken.length = 0;
		for ( const pin of pins ) {
			const wanted = pin.index === stop || ( ! close && pin.own && pin.station === station );
			let away = true;
			if ( wanted ) {
				v3.copy( pin.at ).project( camera );
				const rawX = ( v3.x * 0.5 + 0.5 ) * width, rawY = ( - v3.y * 0.5 + 0.5 ) * height;
				away = rawX < - 20 || rawX > width + 20 || rawY < - 20 || rawY > height + 20;
				// one near an edge keeps its whole label on screen, below the top bar
				const half = pin.w / 2 + 8;
				const x = Math.min( width - half, Math.max( half, rawX ) );
				const y = Math.max( 64 + pin.h + 14, rawY );
				if ( ( ! close || pin.me ) && ! away && pin.w ) {
					const x0 = x - pin.w / 2, x1 = x + pin.w / 2, y1 = y - 10, y0 = y1 - pin.h;
					away = hits( x0, y0, x1, y1, mapBox, 6 )
						|| ( cardBox && hits( x0, y0 + scroll, x1, y1 + scroll, cardBox, 6 ) )
						|| taken.some( ( b ) => hits( x0, y0, x1, y1, b, 5 ) );
					if ( ! away ) taken.push( [ x0, y0, x1, y1 ] );
				}
				const css = `translate(${ Math.round( x ) }px, ${ Math.round( y ) }px) translate(-50%, calc(-100% - .6rem))`;
				if ( css !== pin.css ) pin.el.style.transform = pin.css = css;
			}
			if ( away !== pin.away ) pin.el.classList.toggle( 'is-away', pin.away = away );
			const on = pin.index === stop;
			if ( on !== pin.on ) {
				pin.el.classList.toggle( 'is-active', pin.on = on );
				pin.w = pin.el.offsetWidth; // on phones a label has no size until its stop comes up
				pin.h = pin.el.offsetHeight;
			}
		}
	}

	function markStop( stop ) {
		if ( stop === active ) return;
		active = stop;
		const id = sections[ stop ].id;
		navLinks.forEach( ( a ) => {
			if ( a.hash === '#' + id || ( id === 'next' && a.hash === '#rotman' ) || ( id === 'hello' && a.hash === '#singapore' ) ) a.setAttribute( 'aria-current', 'step' );
			else a.removeAttribute( 'aria-current' );
		} );
		// list only this station's stops; the other stations show just their first stop
		const station = sections[ stop ].dataset.station;
		navItems.forEach( ( li ) => {
			const head = li.classList.contains( 'head' ), here = li.dataset.station === station;
			li.classList.toggle( 'is-other', ! here && ! head );
			li.classList.toggle( 'is-here', here && head ); // the city you are in, even while at one of its places
		} );
	}

	// ---- weather: a shower every so often, unless the visitor has taken charge with the Rain button
	let manual = false, nextChange = 25;
	function autoWeather( dt ) {
		if ( manual || reduceMotion.matches ) return;
		nextChange -= dt;
		if ( nextChange > 0 ) return;
		const raining = weather.state.target === 0;
		setRain( raining );
		nextChange = raining ? 16 + Math.random() * 6 : 40 + Math.random() * 20;
	}
	function setRain( raining ) {
		weather.set( raining );
		if ( rainButton ) rainButton.setAttribute( 'aria-pressed', String( raining ) );
	}
	if ( rainButton ) {
		rainButton.hidden = false;
		rainButton.addEventListener( 'click', () => {
			manual = true;
			setRain( weather.state.target === 0 );
			kick();
		} );
	}

	// When the camera has settled and nobody is scrolling, the board only needs its slow life (people, traffic, rain),
	// so it redraws at 30 fps on phones and 60 elsewhere: less heat, so no thermal slowdown later in the ride.
	const idleStep = smallLight ? 1000 / 30 : 1000 / 60;
	let lastScroll = 0, lastDraw = 0;

	function frame( time = performance.now() ) {
		raf = 0;
		const still = reduceMotion.matches;
		const g = goal();
		const settled = now.target.distanceTo( g.target ) < 0.01 && Math.abs( now.scale - g.scale ) < 0.01 && time - lastScroll > 400;
		if ( ! still && settled && time - lastDraw < idleStep - 2 ) {
			raf = requestAnimationFrame( frame );
			return;
		}
		if ( ! settled ) adapt( time - lastDraw );
		lastDraw = time;
		// Ease by elapsed time, so a slow or throttled frame catches up instead of lagging behind.
		const dt = Math.min( 0.1, Math.max( 0, ( time - last ) / 1000 ) );
		last = time;
		const k = still ? 1 : 1 - Math.exp( - 9 * dt );
		now.target.lerp( g.target, k );
		now.scale += ( g.scale - now.scale ) * k;
		placeCamera();
		if ( ! still ) clock += dt;
		autoWeather( dt );
		const hour = hourAt( now.target.x );
		weather.update( dt, still, now, Math.max( 0, 1 - hour * 0.75 ) );
		sky.update( hour, weather.state.rain, still ? 0 : clock, now.target.x, width, height );
		link.update( now.target.x );
		// only the cities in view need to live; the others pick up where the clock is when you arrive
		const reach = now.scale * 0.75 + 24;
		for ( const { life, x } of lives ) if ( Math.abs( x - now.target.x ) < reach ) life.update( still ? 0 : clock, still ? 0 : dt, weather.state );
		post.render( scene, camera, width >= 960 ? 0.5 : 0.62, 0.85 );
		const stop = Math.round( g.p );
		placePins( stop );
		markStop( stop );
		// With motion, the board is always alive; without, draw only when something changes.
		if ( ! still ) raf = requestAnimationFrame( frame );
	}

	const kick = () => {
		if ( raf ) return;
		last = performance.now();
		raf = requestAnimationFrame( frame );
	};

	resize();
	measurePins();
	const start = goal();
	now.target.copy( start.target );
	now.scale = start.scale;
	frame();
	root.classList.add( 'has-3d' );

	// The other stations: on a big screen they load one after another once the first is showing; on a phone (or with
	// data saver) each loads only as the ride nears it, so a visitor who stops at Singapore never downloads the rest.
	// Jump ahead with the line map and the station you jumped to loads first.
	const pending = [ 'sydney', 'toronto' ];
	const startOf = ( name ) => sections.findIndex( ( s ) => s.dataset.station === name );
	const loadingNote = document.querySelector( '.loading' );
	let fetching = false, pauseTimer = 0;
	function loadNear() {
		if ( fetching || ! pending.length ) return;
		const p = scrollPosition();
		const reached = pending.filter( ( n ) => p >= startOf( n ) - 4 ).sort( ( a, b ) => startOf( b ) - startOf( a ) );
		const name = reached[ 0 ] || ( smallLight || ! headStart ? null : pending[ 0 ] );
		if ( ! name ) return;
		// On a phone, a station that is near but not yet reached starts in a pause between scrolls.
		if ( smallLight && p < startOf( name ) - 0.5 && performance.now() - lastScroll < 600 ) {
			clearTimeout( pauseTimer );
			pauseTimer = setTimeout( loadNear, 650 );
			return;
		}
		pending.splice( pending.indexOf( name ), 1 );
		fetching = true;
		if ( loadingNote ) loadingNote.textContent = 'Loading ' + name[ 0 ].toUpperCase() + name.slice( 1 );
		root.classList.add( 'is-fetching' );
		addBoard( name ).then( ( more ) => {
			weather.add( more );
			kick();
		} ).catch( ( e ) => console.error( e ) ).finally( () => {
			fetching = false;
			root.classList.remove( 'is-fetching' );
			loadNear();
		} );
	}
	// Unpacking a station runs on the main thread, so the head start waits until the first board has faded in.
	let headStart = false;
	setTimeout( () => {
		headStart = true;
		loadNear();
	}, 3000 );
	loadNear();

	window.addEventListener( 'scroll', () => {
		lastScroll = performance.now();
		kick();
		loadNear();
	}, { passive: true } );
	window.addEventListener( 'resize', () => {
		resize();
		measurePins();
		kick();
	} );
	reduceMotion.addEventListener( 'change', kick );

}

const draco = new WorkerDracoLoader().preload();

function loadModel( { glb } ) {
	const loader = new GLTFLoader();
	loader.setDRACOLoader( draco );
	let bytes = Uint8Array.fromBase64?.( glb ); // quick where the browser has it
	if ( ! bytes ) {
		const bin = atob( glb );
		bytes = new Uint8Array( bin.length );
		for ( let i = 0; i < bin.length; i ++ ) bytes[ i ] = bin.charCodeAt( i );
	}
	return loader.parseAsync( bytes.buffer, '' );
}

// The light map is decoded off the main thread (createImageBitmap) before it reaches the GPU, so uploading it is a
// plain copy, not a decode in the middle of the ride. An <img> loads it (fetch is blocked by the CSP).
async function loadLightMap( { meta } ) {
	const url = smallLight ? meta.lightMap.replace( '-light.webp', '-light-2k.webp' ) : meta.lightMap;
	let tex = null;
	if ( typeof createImageBitmap === 'function' ) {
		try {
			const img = new Image();
			img.decoding = 'async';
			img.src = url;
			await img.decode();
			const bitmap = await createImageBitmap( img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } );
			tex = new Texture( bitmap );
			tex.needsUpdate = true;
		} catch ( e ) {
			tex = null; // an older browser: the plain loader below
		}
	}
	if ( ! tex ) tex = await new TextureLoader().loadAsync( url );
	tex.flipY = false; // glTF UVs (an ImageBitmap is never flipped)
	tex.colorSpace = SRGBColorSpace;
	tex.channel = 0; // the lightmap UVs are the model's only UVs
	tex.userData.intensity = meta.lightMapIntensity;
	return tex;
}
