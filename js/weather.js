// Weather: a tropical shower now and then. Clouds roll in, the light dims, rain falls with little splashes,
// puddles form, umbrellas go up (life.js), and when it clears a rainbow shows for a while before the puddles dry.

import {
	BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4,
	Mesh, MeshBasicMaterial, Object3D, Quaternion, RingGeometry, SRGBColorSpace, TorusGeometry, Vector3,
} from './vendor/three/three.module.js';

const DROPS = 1400;
const SPLASHES = 90;
// the sky behind the boards: a dusk gradient (top, middle, bottom), the same as the renders, greyed in the rain
const DUSK = [ '#2E3C5A', '#8C8AA3', '#E8BC93' ].map( ( c ) => new Color( c ) );
const DUSK_RAIN = [ '#3B4556', '#7D8492', '#AEAAAA' ].map( ( c ) => new Color( c ) );
const TINT_RAIN = new Color( 0.74, 0.79, 0.88 );
const WHITE = new Color( 1, 1, 1 );
const clamp01 = ( v ) => Math.max( 0, Math.min( 1, v ) );
const approach = ( v, target, rate, dt ) => v + ( target - v ) * ( 1 - Math.exp( - rate * dt ) );

// boards: the x of each board's centre, so the rainbow shows behind whichever is in view. More boards (and their
// tintable materials and puddles) can join later with add().
export function createWeather( scene, { tintable, puddles, boards = [ 0 ] } ) {

	const state = { rain: 0, target: 0, wet: 0, rainbow: 0, sinceRain: Infinity };

	// ---- the sky: a tall thin canvas drawn as the scene's background, repainted only when the rain changes it
	const skyCanvas = document.createElement( 'canvas' );
	skyCanvas.width = 4;
	skyCanvas.height = 256;
	const skyPaint = skyCanvas.getContext( '2d' );
	const sky = new CanvasTexture( skyCanvas );
	sky.colorSpace = SRGBColorSpace;
	scene.background = sky;
	let skyRain = - 1;
	function paintSky( r ) {
		if ( Math.abs( r - skyRain ) < 0.01 ) return;
		skyRain = r;
		const g = skyPaint.createLinearGradient( 0, 0, 0, skyCanvas.height );
		[ 0, 0.55, 1 ].forEach( ( at, i ) => g.addColorStop( at, '#' + DUSK[ i ].clone().lerp( DUSK_RAIN[ i ], r ).getHexString() ) );
		skyPaint.fillStyle = g;
		skyPaint.fillRect( 0, 0, skyCanvas.width, skyCanvas.height );
		sky.needsUpdate = true;
	}
	paintSky( 0 );

	// ---- rain: short slanted streaks that fall through a box around wherever the camera looks
	const pos = new Float32Array( DROPS * 6 );
	const drops = new Float32Array( DROPS * 3 ); // x, y, z of each drop's head
	const geo = new BufferGeometry();
	geo.setAttribute( 'position', new BufferAttribute( pos, 3 ) );
	const rainMat = new LineBasicMaterial( { color: new Color( '#6D86A4' ), transparent: true, opacity: 0.6, depthWrite: false } );
	const rain = new LineSegments( geo, rainMat );
	rain.frustumCulled = false;
	rain.renderOrder = 4;
	scene.add( rain );
	let seeded = false;

	// ---- splashes: little rings that spread where drops land
	const ringMat = new MeshBasicMaterial( { color: new Color( '#E8F1FB' ), transparent: true, opacity: 0.7, depthWrite: false } );
	const ring = new RingGeometry( 0.7, 1, 18 );
	ring.rotateX( - Math.PI / 2 );
	const splash = new InstancedMesh( ring, ringMat, SPLASHES );
	splash.frustumCulled = false;
	splash.renderOrder = 3;
	scene.add( splash );
	const splashState = Array.from( { length: SPLASHES }, () => ( { x: 0, z: 0, age: 1 } ) );
	let nextSplash = 0;
	const m4 = new Matrix4(), q = new Quaternion(), v3 = new Vector3(), sc = new Vector3();

	// ---- puddles: flat pools that fill during the shower and dry slowly afterwards
	const puddleMeshes = [];
	const makePuddle = ( p ) => {
		const mesh = new Mesh( new CircleGeometry( 1, 28 ), new MeshBasicMaterial( {
			color: new Color( '#9DB9D6' ), transparent: true, opacity: 0, depthWrite: false,
			polygonOffset: true, polygonOffsetFactor: - 4,
		} ) );
		mesh.rotation.x = - Math.PI / 2;
		mesh.rotation.z = Math.random() * Math.PI;
		mesh.position.copy( p.at );
		mesh.position.y += 0.006;
		mesh.scale.set( p.info.r * 1.35, p.info.r, 1 );
		mesh.renderOrder = 1;
		mesh.visible = false;
		scene.add( mesh );
		puddleMeshes.push( mesh );
	};
	puddles.forEach( makePuddle );

	// ---- a rainbow behind the board, turned to face the camera
	const bow = new Object3D();
	const bands = [ '#E8605A', '#F0954A', '#F2C14E', '#6CC08A', '#6FB4F2', '#8F7BD0' ];
	const bowMats = bands.map( ( c, i ) => {
		const m = new MeshBasicMaterial( { color: new Color( c ), transparent: true, opacity: 0, depthWrite: false } );
		bow.add( new Mesh( new TorusGeometry( 21 - i * 0.55, 0.3, 4, 96, Math.PI ), m ) );
		return m;
	} );
	// Blender (0, 19, -4): standing behind the far edge of the board, square to it, feet below the ground
	bow.position.set( 0, - 4, - 19 );
	bow.visible = false;
	scene.add( bow );

	function seed( c, half, top ) {
		for ( let i = 0; i < DROPS; i ++ ) {
			drops[ i * 3 ] = c.x + ( Math.random() * 2 - 1 ) * half;
			drops[ i * 3 + 1 ] = Math.random() * top;
			drops[ i * 3 + 2 ] = c.z + ( Math.random() * 2 - 1 ) * half;
		}
		seeded = true;
	}

	function update( dt, still, view, renderer ) {
		state.rain = still ? state.target : approach( state.rain, state.target, state.target > state.rain ? 0.7 : 0.45, dt );
		const r = state.rain;
		if ( r > 0.5 ) state.sinceRain = 0; else state.sinceRain += dt;
		state.wet = still ? state.target : clamp01( state.wet + ( r > 0.3 ? 0.12 : - 0.03 ) * dt );
		// the rainbow comes out a few seconds after the shower passes, then fades
		const bowWant = state.sinceRain > 2 && state.sinceRain < 22 ? 1 : 0;
		state.rainbow = still ? 0 : approach( state.rainbow, bowWant, 0.6, dt );

		// light and sky
		for ( const m of tintable ) m.color.copy( WHITE ).lerp( TINT_RAIN, r );
		paintSky( r );

		// rain streaks, kept in a box around the view and wrapped as the camera moves
		const half = view.scale * 0.75, top = view.target.y + view.scale * 0.7;
		const len = Math.min( 0.6, Math.max( 0.22, view.scale / 40 ) );
		const count = Math.round( DROPS * clamp01( r * 1.25 - 0.1 ) );
		rain.visible = count > 0;
		if ( rain.visible ) {
			if ( ! seeded ) seed( view.target, half, top );
			const fall = still ? 0 : 15 * dt, drift = fall * 0.12;
			for ( let i = 0; i < count; i ++ ) {
				const j = i * 3;
				let x = drops[ j ] + drift, y = drops[ j + 1 ] - fall, z = drops[ j + 2 ];
				if ( y < 0 ) { // landed: maybe splash, then start again at the top
					if ( i % 3 === 0 ) {
						const s = splashState[ nextSplash ];
						s.x = x; s.z = z; s.age = 0;
						nextSplash = ( nextSplash + 1 ) % SPLASHES;
					}
					y += top;
				}
				// wrap around the box centred on the view
				const span = half * 2;
				x = view.target.x + ( ( ( x - view.target.x + half ) % span + span ) % span ) - half;
				z = view.target.z + ( ( ( z - view.target.z + half ) % span + span ) % span ) - half;
				drops[ j ] = x; drops[ j + 1 ] = y; drops[ j + 2 ] = z;
				const k = i * 6;
				pos[ k ] = x; pos[ k + 1 ] = y; pos[ k + 2 ] = z;
				pos[ k + 3 ] = x - len * 0.12; pos[ k + 4 ] = y + len; pos[ k + 5 ] = z;
			}
			geo.setDrawRange( 0, count * 2 );
			geo.attributes.position.needsUpdate = true;
			rainMat.opacity = 0.6 * clamp01( r * 1.5 );
		}

		let any = false;
		for ( let i = 0; i < SPLASHES; i ++ ) {
			const s = splashState[ i ];
			if ( ! still ) s.age += dt * 2.6;
			const live = s.age < 1 && r > 0.05;
			any ||= live;
			const size = live ? 0.04 + s.age * 0.16 : 0;
			v3.set( s.x, 0.05, s.z );
			sc.set( size, 1, size );
			splash.setMatrixAt( i, m4.compose( v3, q, sc ) );
		}
		splash.visible = any;
		splash.instanceMatrix.needsUpdate = true;
		ringMat.opacity = 0.7 * clamp01( r * 1.5 );

		for ( const p of puddleMeshes ) {
			p.material.opacity = 0.62 * state.wet;
			p.visible = state.wet > 0.01;
		}

		bow.visible = state.rainbow > 0.01;
		let near = boards[ 0 ];
		for ( const b of boards ) if ( Math.abs( b - view.target.x ) < Math.abs( near - view.target.x ) ) near = b;
		bow.position.x = near;
		for ( const m of bowMats ) m.opacity = 0.42 * state.rainbow;
	}

	return {
		state,
		update,
		set( raining ) {
			state.target = raining ? 1 : 0;
		},
		add( more ) {
			tintable.push( ...more.tintable );
			more.puddles.forEach( makePuddle );
			boards.push( more.x );
		},
	};

}
