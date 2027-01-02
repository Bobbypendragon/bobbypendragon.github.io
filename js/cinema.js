// The picture house (Projects). Scroll walks one camera from the square to a seat and back; each real demo plays on the
// screen, lights the audience in its own colours, and then comes out into the square. The model and the numbers it shares
// with this file are in journey/blender/cinema.py. Runs under the site's strict CSP: no fetch, no inline code.
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CustomBlending, DoubleSide, Float32BufferAttribute, LinearFilter, Mesh, MeshBasicMaterial, OneFactor, PerspectiveCamera, Plane, PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, Scene, ShaderMaterial, Texture, Vector2, Vector3, VideoTexture, WebGLRenderer, ZeroFactor } from './vendor/three/three.module.js';
import { openModel } from './open-model.js?v=841abbe6';
import { picture } from './picture.js?v=841abbe6';
import { createLife } from './life.js?v=841abbe6';
import { createSky } from './sky.js?v=841abbe6';
import { createPost, markGlow } from './post.js?v=841abbe6';
import { B, crowd, light, relight, spills } from './cinema-cast.js?v=841abbe6';
import { applySurface, initSurfaces, surfaceOf } from './surfaces.js?v=841abbe6';

const root = document.documentElement, canvas = document.querySelector( '.scene' ), pinLayer = document.querySelector( '.pins' );
const acts = [ ...document.querySelectorAll( '.act' ) ], links = [ ...document.querySelectorAll( '.player a' ) ], player = document.querySelector( '.player' ), hush = player.querySelector( '.hush' ), full = player.querySelector( '.full' );
const calm = matchMedia( '(prefers-reduced-motion: reduce)' ), tall = matchMedia( '(max-width: 56em) and (max-aspect-ratio: 1/1)' );
const small = matchMedia( '(max-width: 900px), (max-height: 600px)' ).matches || navigator.connection?.saveData === true;
const clamp = ( v, a = 0, b = 1 ) => Math.max( a, Math.min( b, v ) ), mix = ( a, b, t ) => a + ( b - a ) * t, smooth = ( t ) => t * t * ( 3 - 2 * t );
const RAD = Math.PI / 180;

// look: what the camera looks at (Blender metres). tilt and turn: where it stands (58 and 32 is Journey's view). dist: how far.
// w and h: metres that must fit on a wide screen; t: across a phone. dim: how far the house lights are down. rise: the picture is
// lifted by this share of the height, to leave the subtitles their place.
const SHOTS = {
	open: { look: [ 0.4, 0.8, 2.6 ], tilt: 62, turn: 26, dist: 60, w: 35, h: 22, t: 23, dim: 0, rise: 0.05 },
	house: { look: [ 0, - 0.4, 1.2 ], tilt: 56, turn: 28, dist: 48, w: 29, h: 18, t: 21, dim: 0.3, rise: 0.035 },
	watch: { look: [ 0, 7, 3.3 ], tilt: 84, turn: 0, dist: 17, w: 9.6, h: 6.35, t: 6.9, dim: 0.86, rise: 0.055 },
	planner: { look: [ 0, 0.8, 1.2 ], tilt: 57, turn: 12, dist: 34, w: 21, h: 13, t: 13, dim: 0.62, rise: 0.015 },
	office: { look: [ 0, 6.2, 2.5 ], tilt: 80, turn: - 8, dist: 16, w: 10.6, h: 6.8, t: 8, dim: 0.72, rise: 0.04 },
	atlas: { look: [ - 1.8, 0.6, 1 ], tilt: 54, turn: 22, dist: 36, w: 24, h: 14.5, t: 15, dim: 0.62, rise: 0.015 },
	desk: { look: [ 0, 2.2, 1.9 ], tilt: 66, turn: - 16, dist: 26, w: 16, h: 10, t: 10.5, dim: 0.78, rise: 0.015 },
	clarke: { look: [ 0, 1.4, 1.6 ], tilt: 60, turn: 14, dist: 34, w: 21, h: 13, t: 13.5, dim: 0.42, rise: 0.015 },
	end: { look: [ 0.4, 1.4, 3 ], tilt: 64, turn: 26, dist: 62, w: 38, h: 24, t: 26, dim: 0.5, rise: 0.05 },
	stars: { look: [ 0.4, 1.4, 27 ], tilt: 78, turn: 26, dist: 62, w: 38, h: 24, t: 26, dim: 0.7, rise: 0 },
};
const FILMS = [ 'clarke-prize', 'event-planner', 'virtual-office', 'atlas', 'relationship-desk' ];
const SPILL = { planner: 0, office: 1, atlas: 2, desk: 3, clarke: 4 };
const PINS = [ // where, words, the shots it belongs to
	[ [ 2.7, - 2.5, 1.55 ], 'Me', [ 'open', 'house', 'end' ], true ],
	[ [ 1.9, - 3.75, 0.35 ], 'Demo lift queue: 47', [ 'planner' ], false, 'line' ],
	[ [ - 4.72, 1.2, 1.1 ], 'Another way up', [ 'planner' ], false, 'other' ],
	[ [ 0.62, 0.06, 2.7 ], 'Arrived', [ 'atlas' ], false, 'door' ],
	[ [ - 4.72, 1.1, 1.75 ], 'The theme: environmental design', [ 'clarke' ] ],
	[ [ 8.8, - 1.6, 2.7 ], 'Check-in', [ 'house' ] ], [ [ - 8.6, 0.4, 3.6 ], 'Catering', [ 'house' ] ], [ [ 5, 1.2, 2.7 ], 'A/V', [ 'house' ] ],
	[ [ - 2.2, 2.6, 1.6 ], 'Seating', [ 'house' ] ], [ [ - 0.6, - 5.2, 0.7 ], 'Guest flow', [ 'house' ] ],
	[ [ - 3.42, 0.37, 1.7 ], 'Gone quiet', [ 'desk' ], false, 'quiet' ], [ [ - 3.42, 0.37, 1.7 ], 'Time to call', [ 'desk' ], false, 'call' ], [ [ - 1.25, - 1.2, 1.75 ], 'Worth meeting', [ 'desk' ], false, 'fresh' ],
];

let renderer;
try { renderer = new WebGLRenderer( { canvas, antialias: false, powerPreference: 'high-performance' } ); } catch ( e ) { root.classList.add( 'no-3d' ); }
if ( renderer ) start().catch( ( e ) => { console.error( e ); root.classList.remove( 'live' ); root.classList.add( 'no-3d' ); } );

async function start() {
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.localClippingEnabled = true;
	const scene = new Scene(), camera = new PerspectiveCamera( 30, 1, 1, 260 ), post = createPost( renderer, { samples: small ? 2 : 4 } ), sky = createSky( scene );
	initSurfaces( renderer ); sky.moonAt( 0.83, 0.86 );

	// ---- the model
	const mod = await import( '../models/cinema.model.js?v=6fcebc75' );
	const [ model, bitmap ] = await Promise.all( [ openModel( mod ), picture( mod.meta.lightMap.replace( '-light.webp', `-light${ small ? '-1k' : '-2k' }.webp` ) ) ] );
	const lightMap = new Texture( bitmap );
	Object.assign( lightMap, { flipY: false, colorSpace: SRGBColorSpace, channel: 0, needsUpdate: true, anisotropy: renderer.capabilities.getMaxAnisotropy() } );
	model.scene.traverse( ( o ) => {
		if ( ! o.isMesh ) return;
		const name = o.name || o.parent.name;
		if ( name.startsWith( 'mv_' ) ) return;
		if ( name.endsWith( '-glow' ) ) { o.material = new MeshBasicMaterial( { vertexColors: true, color: new Color( 1.5, 1.5, 1.5 ) } ); markGlow( o.material ); return; }
		o.material = name.includes( '-detail' ) ? new MeshBasicMaterial( { vertexColors: true } ) : new MeshBasicMaterial( { vertexColors: true, lightMap, lightMapIntensity: mod.meta.lightMapIntensity * Math.PI } );
		const kind = surfaceOf( name );
		if ( kind ) applySurface( o.material, kind );
		relight( o.material );
	} );
	model.scene.updateMatrixWorld( true );
	const life = createLife( model, mod.meta.movers || {}, scene );
	model.scene.traverse( ( o ) => { if ( o.isMesh && ( o.name || o.parent.name ).startsWith( 'mv_' ) ) relight( o.material ); } );
	scene.add( model.scene );
	const part = ( n ) => model.scene.getObjectByName( 'mv_' + n );
	const tram = part( 'tram' );
	if ( tram ) { tram.material = new MeshBasicMaterial( { vertexColors: true, clippingPlanes: [ new Plane( new Vector3( 1, 0, 0 ), 13.3 ), new Plane( new Vector3( - 1, 0, 0 ), 13.3 ) ] } ); relight( tram.material ); }

	// the little copy of the film that lights the square
	const show = document.createElement( 'canvas' ).getContext( '2d' ); show.canvas.width = 32; show.canvas.height = 20; show.imageSmoothingQuality = 'high';
	const showing32 = new CanvasTexture( show.canvas ); showing32.colorSpace = SRGBColorSpace; showing32.generateMipmaps = false; showing32.minFilter = LinearFilter; light.uShow.value = showing32;

	// ---- the screen: the film that is on, and the one it replaces
	const glowing = ( color, more = {} ) => { const m = new MeshBasicMaterial( { color, ...more } ); markGlow( m ); return m; };
	const face = ( z ) => { const m = new Mesh( new PlaneGeometry( 6.4, 4 ), new MeshBasicMaterial( { transparent: true, opacity: 0 } ) ); m.position.copy( B( 0, 7.03 - z, 3.55 ) ); m.renderOrder = 3 + z * 10; m.visible = false; scene.add( m ); return m; };
	const faces = [ face( 0 ), face( 0.012 ) ];
	const title = ( big, line ) => { // a card painted for the screen between films
		const c = document.createElement( 'canvas' ), g = c.getContext( '2d' ); c.width = 1152; c.height = 720;
		g.fillStyle = '#16233F'; g.fillRect( 0, 0, 1152, 720 ); g.strokeStyle = '#F2B134'; g.lineWidth = 5; g.strokeRect( 44, 44, 1064, 632 );
		g.textAlign = 'center'; g.fillStyle = '#FBF4E4'; g.font = '800 118px Inter, sans-serif'; g.fillText( big, 576, 372 ); g.fillStyle = '#F2B134'; g.font = '600 46px Inter, sans-serif'; g.fillText( line, 576, 462 );
		const t = new CanvasTexture( c ); t.colorSpace = SRGBColorSpace; return { t, still: c, tone: new Color( 0.5, 0.42, 0.32 ) };
	};
	try { await document.fonts.load( '800 40px Inter' ); } catch ( e ) { /* the system font will do */ }
	const cards = { open: title( 'Robert Nguyen', 'presents' ), house: title( 'The events', 'one evening, many jobs' ), end: title( 'The end', 'stay for the credits' ) };
	const films = {};
	for ( const name of FILMS ) {
		const act = document.getElementById( name ), video = act.querySelector( 'video' );
		films[ name ] = { video, t: null, tone: new Color( 0.7, 0.7, 0.72 ), live: false };
	}
	const probe = document.createElement( 'canvas' ).getContext( '2d', { willReadFrequently: true } );
	const toneOf = ( source, into ) => { try { probe.drawImage( source, 0, 0, 8, 5 ); const d = probe.getImageData( 0, 0, 8, 5 ).data; let r = 0, g = 0, b = 0; for ( let i = 0; i < d.length; i += 4 ) { r += d[ i ]; g += d[ i + 1 ]; b += d[ i + 2 ]; } into.setRGB( r / 40 / 255, g / 40 / 255, b / 40 / 255, SRGBColorSpace ); } catch ( e ) { /* keep the last colour */ } };
	function ready( name ) { // the still first, then the film itself once it plays
		const f = films[ name ];
		if ( ! f || f.asked ) return f;
		f.asked = true;
		const img = new Image(); img.onload = () => { if ( f.live ) return; f.t = new Texture( img ); f.t.colorSpace = SRGBColorSpace; f.t.needsUpdate = true; f.still = img; toneOf( img, f.tone ); if ( showing === name ) put( name, true ); }; img.src = f.video.poster;
		f.video.addEventListener( 'playing', () => { if ( f.live ) return; f.live = true; f.t = new VideoTexture( f.video ); f.t.colorSpace = SRGBColorSpace; f.t.minFilter = LinearFilter; if ( showing === name ) put( name, true ); } );
		return f;
	}
	let showing = '', top = 0;
	function put( name, now = false ) {
		const item = cards[ name ] || films[ name ];
		showing = name;
		if ( ! item?.t ) return;
		const next = now && faces[ top ].userData.name === name ? faces[ top ] : faces[ top = 1 - top ];
		next.material.map = item.t; next.material.needsUpdate = true; next.userData.name = name; next.visible = true;
		next.renderOrder = 5; faces[ 1 - top ].renderOrder = 4; next.position.z = - 7.012; faces[ 1 - top ].position.z = - 7.03;
	}
	let quiet = calm.matches, want = '';
	const plays = () => { for ( const [ n, f ] of Object.entries( films ) ) { if ( n === want && ! quiet && ! document.hidden ) { f.video.preload = 'auto'; f.video.play().catch( () => {} ); } else if ( ! f.video.paused && ! document.fullscreenElement && ! root.classList.contains( 'film-big' ) ) f.video.pause(); } };

	// ---- the projector's beam
	const lens = B( 4.63, 1.77, 1.46 );
	const beamShape = new BufferGeometry(), ring = 48, bp = [], bn = [], bk = [];
	const rim = ( i ) => { const a = i / ring * Math.PI * 2, c = Math.cos( a ), s = Math.sin( a ), e = 0.35, x = Math.sign( c ) * Math.pow( Math.abs( c ), e ) * 3.15, z = 3.55 + Math.sign( s ) * Math.pow( Math.abs( s ), e ) * 1.95; return B( x, 6.95, z ); };
	for ( let i = 0; i < ring; i ++ ) { const a = rim( i ), b = rim( i + 1 ), n = a.clone().sub( lens ).cross( b.clone().sub( lens ) ).normalize(); for ( const [ p, k ] of [ [ lens, 0 ], [ a, 1 ], [ b, 1 ] ] ) { bp.push( ...p.toArray() ); bn.push( ...n.toArray() ); bk.push( k ); } }
	beamShape.setAttribute( 'position', new Float32BufferAttribute( bp, 3 ) ); beamShape.setAttribute( 'normal', new Float32BufferAttribute( bn, 3 ) ); beamShape.setAttribute( 'along', new Float32BufferAttribute( bk, 1 ) );
	const beam = new Mesh( beamShape, new ShaderMaterial( { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, uniforms: { color: { value: new Color() }, power: { value: 0 } },
		vertexShader: 'attribute float along; varying float k; varying vec3 n; varying vec3 e; void main() { k = along; vec4 p = modelMatrix * vec4( position, 1.0 ); n = normal; e = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
		fragmentShader: 'uniform vec3 color; uniform float power; varying float k; varying vec3 n; varying vec3 e; void main() { float soft = pow( abs( dot( normalize( n ), normalize( e ) ) ), 1.6 ); gl_FragColor = vec4( color * power * soft * mix( 1.0, 0.16, smoothstep( 0.0, 0.85, k ) ) * smoothstep( 1.0, 0.8, k ), 0.0 ); }' } ) ); beam.renderOrder = 8; scene.add( beam );
	const dust = []; for ( let i = 0; i < 150; i ++ ) { const k = 0.15 + 0.8 * Math.random(), p = lens.clone().lerp( B( ( Math.random() - 0.5 ) * 6, 6.9, 1.6 + Math.random() * 3.9 ), k ); dust.push( ...p.toArray() ); }
	const dustShape = new BufferGeometry(); dustShape.setAttribute( 'position', new Float32BufferAttribute( dust, 3 ) );
	const motes = new Points( dustShape, new PointsMaterial( { color: '#FFE9C4', size: 0.035, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false } ) ); motes.renderOrder = 9; scene.add( motes );

	const many = crowd( scene, part, mod.meta.notes, small );
	const outs = spills( scene, part, many );

	// ---- pins
	const pins = PINS.map( ( [ at, words, shots, me, id ] ) => { const el = document.createElement( 'span' ); el.className = me ? 'pin me' : 'pin'; el.textContent = words; pinLayer.append( el ); return { el, at: B( ...at ), shots, id, words, w: 0, h: 0 }; } );

	// ---- where the scroll is
	let keys = [], W = 1, H = 1, ratio = Math.min( devicePixelRatio || 1, small ? 2 : 1.75 );
	const size = new Vector2();
	function measure() {
		W = innerWidth; H = innerHeight; keys = [];
		acts.forEach( ( a, i ) => { const y = a.offsetTop, [ one, two ] = a.dataset.shots.split( ' ' );
			keys.push( { y: y - H * 0.02, shot: one, act: i } );
			if ( two ) keys.push( { y: y + H * ( i === acts.length - 1 ? 0.2 : 0.5 ), shot: one, act: i }, { y: y + H * 0.8, shot: two, act: i }, { y: y + Math.max( H, a.offsetHeight - H * 0.42 ), shot: two, act: i } );
			else keys.push( { y: y + Math.max( H * 0.05, a.offsetHeight - H * ( i ? 0.7 : 1.15 ) ), shot: one, act: i } );
		} );
		renderer.setPixelRatio( ratio ); renderer.setSize( W, H, false ); renderer.getDrawingBufferSize( size ); post.setSize( size.x, size.y );
		for ( const p of pins ) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; }
	}
	const goal = {}, now = {};
	function aim() {
		const y = scrollY; let i = 0; while ( i < keys.length - 2 && keys[ i + 1 ].y <= y ) i ++;
		const a = keys[ i ], b = keys[ i + 1 ] || a, raw = b.y > a.y ? clamp( ( y - a.y ) / ( b.y - a.y ) ) : 0, k = calm.matches ? Math.round( raw ) : smooth( raw );
		const p = SHOTS[ a.shot ], n = SHOTS[ b.shot ], up = tall.matches;
		goal.x = mix( p.look[ 0 ], n.look[ 0 ], k ); goal.y = mix( p.look[ 1 ], n.look[ 1 ], k ); goal.z = mix( p.look[ 2 ], n.look[ 2 ], k ) * ( up && b.shot === 'stars' ? 1 + 0.9 * ( a.shot === 'stars' ? 1 : k ) : 1 );
		goal.tilt = mix( p.tilt, n.tilt, k ); goal.turn = mix( p.turn, n.turn, k ); goal.dist = Math.log( p.dist ) * ( 1 - k ) + Math.log( n.dist ) * k;
		goal.w = Math.log( up ? p.t : p.w ) * ( 1 - k ) + Math.log( up ? n.t : n.w ) * k; goal.h = mix( p.h || 0, n.h || 0, k ); goal.dim = mix( p.dim, n.dim, k ); goal.rise = mix( p.rise, n.rise, k );
		const near = raw < 0.5 ? a : b; goal.shot = near.shot; goal.act = near.act; goal.part = raw < 0.5 ? a.shot : b.shot;
		goal.hour = 0.25 + 1.75 * clamp( y / Math.max( 1, root.scrollHeight - H ) );
	}
	const NUM = [ 'x', 'y', 'z', 'tilt', 'turn', 'dist', 'w', 'h', 'dim', 'hour', 'rise' ];

	let act = - 1, shot = '', spot = '';
	function follow() {
		if ( goal.act !== act ) {
			act = goal.act; acts.forEach( ( a, i ) => a.classList.toggle( 'is-now', i === act ) );
			const id = acts[ act ].id; root.classList.toggle( 'in-film', FILMS.includes( id ) );
			links.forEach( ( l ) => { if ( l.hash === '#' + id ) l.setAttribute( 'aria-current', 'step' ); else l.removeAttribute( 'aria-current' ); } );
			want = FILMS.includes( id ) ? id : ''; if ( want ) { ready( want ); const nx = FILMS[ FILMS.indexOf( want ) + 1 ]; if ( nx ) ready( nx ); } else if ( act === 0 ) ready( FILMS[ 0 ] );
			put( want || ( id === 'events' ? 'house' : id === 'credits' ? 'end' : 'open' ) ); root.classList.toggle( 'in-credits', id === 'credits' ); plays();
		}
		if ( goal.shot + goal.act !== spot ) { spot = goal.shot + goal.act; shot = goal.shot; root.classList.toggle( 'seat', shot === 'watch' ); root.classList.toggle( 'in-stars', shot === 'stars' ); const beat2 = acts[ act ].dataset.shots.split( ' ' )[ 1 ] === shot; acts[ act ].classList.toggle( 'beat-2', beat2 ); acts[ act ].classList.toggle( 'beat-1', ! beat2 ); for ( const p of pins ) p.el.classList.toggle( 'on', p.shots.includes( shot ) ); }
	}

	const chapters = links.map( ( l ) => document.querySelector( l.hash ) ); let at0 = - 1;
	function progress() { const y = scrollY; if ( y === at0 ) return; at0 = y; links.forEach( ( l, i ) => { const a = chapters[ i ], end = i === links.length - 1 ? root.scrollHeight - H : a.offsetTop + a.offsetHeight; l.style.setProperty( '--k', clamp( ( y - a.offsetTop ) / Math.max( 1, end - a.offsetTop ) ).toFixed( 3 ) ); } ); }

	const v = new Vector3(), at = new Vector3(), tone = new Color(), DAY = new Color( 0.98, 0.95, 1 ), NIGHT = new Color( 0.2, 0.235, 0.42 );
	let clock = 0, last = 0, tick = 0, tramX = calm.matches ? - 6.6 : - 30, box = null, slow = 0, count = 0, spent = 0;
	function frame( ms ) {
		requestAnimationFrame( frame );
		if ( document.hidden ) { last = ms; return; }
		const dt = Math.min( 0.05, ( ms - last ) / 1000 || 0.016 ); last = ms; if ( ! quiet ) clock += dt;
		aim(); follow(); progress();
		const e = calm.matches ? 1 : 1 - Math.exp( - dt * 4.6 ); for ( const n of NUM ) now[ n ] = now[ n ] === undefined ? goal[ n ] : mix( now[ n ], goal[ n ], e );

		// the camera
		const dist = Math.exp( now.dist ), up = tall.matches, aspect = W / H, w = Math.max( Math.exp( now.w ), up ? 0 : now.h * aspect ), sway = quiet ? 0 : 1;
		const ti = ( now.tilt + Math.sin( clock * 0.31 ) * 0.35 * sway ) * RAD, tu = ( now.turn + Math.sin( clock * 0.23 ) * 0.6 * sway ) * RAD;
		at.copy( B( now.x, now.y, now.z ) ); camera.position.copy( at ).add( B( Math.sin( tu ) * Math.sin( ti ), - Math.cos( tu ) * Math.sin( ti ), Math.cos( ti ) ).multiplyScalar( dist ) );
		camera.lookAt( at ); camera.aspect = aspect; camera.fov = 2 * Math.atan( w / aspect / 2 / dist ) / RAD; camera.near = Math.max( 0.5, dist * 0.12 ); camera.far = dist + 90;
		camera.setViewOffset( W, H, 0, ( up ? 0.135 : 0 ) * H + now.rise * H * ( up ? 0.3 : 1 ), W, H ); camera.updateProjectionMatrix();

		// the light
		tick = ( tick + 1 ) % 12;
		if ( tick === 0 && want && films[ want ].live && ! quiet ) toneOf( films[ want ].video, films[ want ].tone );
		if ( tick % 4 === 1 && now.dim > 0.02 ) { const it = cards[ showing ] || films[ showing ], from = it?.live ? it.video : it?.still; if ( from ) { show.globalAlpha = quiet ? 1 : 0.4; show.drawImage( from, 0, 0, 32, 20 ); showing32.needsUpdate = true; } }
		light.uTime.value = clock; light.uLit.value = 0.25 + 0.75 * now.dim; many.step( clock, quiet, now.dim, H * ratio );
		const src = cards[ showing ] || films[ showing ]; tone.lerp( src?.tone || DAY, 0.06 );
		light.uTint.value.copy( DAY ).lerp( NIGHT, now.dim ); light.uFilm.value.copy( tone ).multiplyScalar( 0.35 + 1.5 * now.dim ); light.uHouse.value = 0.35 + 0.75 * Math.sin( Math.PI * clamp( now.dim, 0, 1 ) );
		for ( let i = 0; i < 2; i ++ ) { const f = faces[ i ], to = i === top ? 1 : 0; f.material.opacity = to ? Math.min( 1, f.material.opacity + dt * 2.4 ) : ( faces[ top ].material.opacity >= 1 ? 0 : f.material.opacity ); f.visible = f.material.opacity > 0.01 && !! f.material.map; f.material.color.setScalar( mix( 0.86, 0.97, now.dim ) ); }
		beam.material.uniforms.power.value = now.dim * ( 0.42 + ( quiet ? 0 : 0.03 * Math.sin( clock * 23 ) * Math.sin( clock * 7.1 ) ) ); beam.material.uniforms.color.value.copy( tone ); motes.material.opacity = 0.5 * now.dim; motes.position.y = quiet ? 0 : Math.sin( clock * 0.2 ) * 0.12; beam.visible = motes.visible = now.dim > 0.02;

		// what comes out of each film
		for ( const [ k, i ] of Object.entries( SPILL ) ) outs[ i ].step( calm.matches ? ( goal.shot === k ? 1 : 0 ) : goal.shot === k ? 1 : 0, dt, clock, quiet );
		const said = { line: `Demo lift queue: ${ Math.round( 47 - 18 * outs[ 0 ].k ) }` };
		for ( const p of pins ) { if ( said[ p.id ] && p.words !== said[ p.id ] ) { p.el.textContent = p.words = said[ p.id ]; p.w = p.el.offsetWidth; } if ( p.id === 'other' ) p.el.classList.toggle( 'on', shot === 'planner' && outs[ 0 ].k > 0.5 ); if ( p.id === 'quiet' ) p.el.classList.toggle( 'on', shot === 'desk' && ! outs[ 3 ].call ); if ( p.id === 'call' ) p.el.classList.toggle( 'on', shot === 'desk' && outs[ 3 ].call ); if ( p.id === 'fresh' ) p.el.classList.toggle( 'on', shot === 'desk' && outs[ 3 ].fresh ); if ( p.id === 'door' ) p.el.classList.toggle( 'on', shot === 'atlas' && outs[ 2 ].k > 0.95 ); }
		const stay = act === 0 || acts[ act ].id === 'events' ? - 6.6 : acts[ act ].id === 'credits' ? 30 : 30; if ( tram ) { if ( calm.matches ) tramX = act === 0 ? - 6.6 : 30; else { if ( stay < 0 && tramX > 26 ) tramX = - 30; tramX += clamp( ( stay - tramX ) * 0.9, - 9, 9 ) * dt * ( quiet ? 0 : 1 ); } tram.position.x = tramX; tram.visible = Math.abs( tramX ) < 19; }

		life.update( clock, quiet ? 0 : dt, { rain: 0, wet: 0, target: 0 } );
		sky.update( now.hour, 0, clock, now.x, W, H );
		post.render( scene, camera, up ? 0.66 : 0.52, 0.8 * ( 1 - clamp( now.dim * 1.6 ) ) );

		// pins
		if ( tick % 4 === 0 ) box = acts[ act ]?.querySelector( '.sub' )?.getBoundingClientRect();
		for ( const p of pins ) { if ( ! p.shots.includes( shot ) ) continue; v.copy( p.at ).project( camera ); const at = ( v.x * 0.5 + 0.5 ) * W, y = ( 0.5 - v.y * 0.5 ) * H - p.h - 6; let x = at - p.w / 2; if ( p.id && at > 0 && at < W ) x = Math.max( 8, Math.min( W - p.w - 8, x ) ); const hid = y < 62 || x < 4 || x + p.w > W - 4 || ( box && x + p.w > box.left - 6 && x < box.right + 6 && y + p.h > box.top - 6 ); p.el.style.transform = `translate(${ x.toFixed( 1 ) }px,${ y.toFixed( 1 ) }px)`; p.el.style.visibility = hid ? 'hidden' : 'visible'; }

		// keep it smooth: less sharp rather than slow
		if ( dt < 0.05 ) { spent += dt; if ( ++ count === 60 ) { const mean = spent / 60; count = spent = 0; if ( mean > 0.0235 && Math.abs( mean - 0.0333 ) > 0.002 ) { if ( ++ slow >= 2 ) { slow = 0; if ( post.lens ) post.lens = false; else if ( ratio > 1 ) { ratio = Math.max( 1, ratio - 0.25 ); measure(); } } } else slow = 0; } }
	}

	for ( const f of Object.values( films ) ) f.video.controls = false; root.classList.add( 'live' ); if ( location.hash.length > 1 ) document.getElementById( location.hash.slice( 1 ) )?.scrollIntoView( { behavior: 'instant' } ); measure(); aim(); follow();
	renderer.initTexture( lightMap );
	try { await post.prepare( scene, camera ); } catch ( e ) { /* compiled on the first frame instead */ }
	addEventListener( 'resize', () => { const h = innerHeight, same = innerWidth === W && Math.abs( h - H ) < 130 && tall.matches; if ( ! same ) measure(); else { H = h; measure(); } } );
	document.addEventListener( 'visibilitychange', plays );
	player.hidden = false; const word = () => { hush.setAttribute( 'aria-label', quiet ? 'Play' : 'Pause' ); hush.classList.toggle( 'is-still', quiet ); }; word(); hush.addEventListener( 'click', () => { quiet = ! quiet; word(); plays(); } );
	full.addEventListener( 'click', () => { const el = films[ want ]?.video; if ( ! el ) return; el.controls = true; el.play().catch( () => {} ); if ( el.requestFullscreen ) el.requestFullscreen().catch( () => big( el, full ) ); else if ( el.webkitEnterFullscreen ) try { el.webkitEnterFullscreen(); } catch ( e ) { big( el, full ); } else big( el, full ); } );
	// where the browser refuses full screen: the film fills the page, with a Close button
	function big( el, from ) {
		const shut = document.createElement( 'button' ), esc = ( e ) => { if ( e.key === 'Escape' ) close(); };
		const close = () => { root.classList.remove( 'film-big' ); shut.remove(); removeEventListener( 'keydown', esc ); removeEventListener( 'scroll', close ); el.controls = false; plays(); from.focus( { preventScroll: true } ); };
		shut.type = 'button'; shut.className = 'btn shut'; shut.textContent = 'Close'; shut.addEventListener( 'click', close ); addEventListener( 'keydown', esc ); addEventListener( 'scroll', close );
		document.body.append( shut ); root.classList.add( 'film-big' ); shut.focus( { preventScroll: true } );
	}
	document.addEventListener( 'fullscreenchange', () => { if ( ! document.fullscreenElement ) { for ( const f of Object.values( films ) ) f.video.controls = false; plays(); } } );
	for ( const a of acts ) a.addEventListener( 'focusin', () => { if ( ! a.classList.contains( 'is-now' ) && ! a.classList.contains( 'last' ) ) a.scrollIntoView( { behavior: 'instant', block: 'start' } ); } );
	requestAnimationFrame( ( t ) => { last = t; frame( t ); requestAnimationFrame( () => root.classList.add( 'ready' ) ); } );
	window.__cinema = { goal, now, renderer };
}
