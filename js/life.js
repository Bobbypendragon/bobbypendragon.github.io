// Life on the board: the train, the traffic and its lights, people walking, the cat's tail, birds, butterflies,
// laundry, fans, balloons and clouds. Every moving part is its own mesh in the model (mv_<name>), and its route
// comes from the Blender script that built it (meta.movers), so the model and its motion are written in one place.

import {
	CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, Plane, Sprite, SpriteMaterial, Vector3,
} from './vendor/three/three.module.js';

const TAU = Math.PI * 2;
const clamp01 = ( v ) => Math.max( 0, Math.min( 1, v ) );
const smooth = ( t ) => t * t * ( 3 - 2 * t );

// Blender (x, y, z), z up, is (x, z, -y) here.
export const fromBlender = ( x, y, z ) => new Vector3( x, z, - y );

// The traffic lights' cycle, in seconds: green, amber, then red while people cross.
const GREEN = 16, AMBER = 18;

// A soft round shadow for things that move (their real shadows can't be baked).
function blobTexture() {
	const c = document.createElement( 'canvas' );
	c.width = c.height = 64;
	const g = c.getContext( '2d' );
	const grad = g.createRadialGradient( 32, 32, 2, 32, 32, 31 );
	grad.addColorStop( 0, 'rgba(19,35,61,0.34)' );
	grad.addColorStop( 0.6, 'rgba(19,35,61,0.16)' );
	grad.addColorStop( 1, 'rgba(19,35,61,0)' );
	g.fillStyle = grad;
	g.fillRect( 0, 0, 64, 64 );
	return new CanvasTexture( c );
}

function puffTexture() {
	const c = document.createElement( 'canvas' );
	c.width = c.height = 64;
	const g = c.getContext( '2d' );
	const grad = g.createRadialGradient( 32, 32, 1, 32, 32, 31 );
	grad.addColorStop( 0, 'rgba(255,255,255,0.95)' );
	grad.addColorStop( 0.5, 'rgba(255,255,255,0.5)' );
	grad.addColorStop( 1, 'rgba(255,255,255,0)' );
	g.fillStyle = grad;
	g.fillRect( 0, 0, 64, 64 );
	return new CanvasTexture( c );
}

// offset: where this board sits in the world (the model's own coordinates are centred on the board).
export function createLife( model, movers, scene, offset = new Vector3() ) {

	const plain = new MeshBasicMaterial( { vertexColors: true } );
	// keep what lies within x of the board's centre (clipping planes work in world coordinates)
	const clipTo = ( x ) => new MeshBasicMaterial( {
		vertexColors: true,
		clippingPlanes: [ new Plane( new Vector3( 1, 0, 0 ), x - offset.x ), new Plane( new Vector3( - 1, 0, 0 ), x + offset.x ) ],
	} );
	const clipped = {}; // one material per clip width, shared
	const tintable = [ plain ]; // materials the weather may darken
	const blob = blobTexture();

	const parts = {};
	const byKind = {};
	const children = [];

	for ( const [ name, info ] of Object.entries( movers ) ) {
		if ( info.marker ) {
			( byKind[ info.kind ] ||= [] ).push( { name, info, at: fromBlender( ...info.pivot ).add( offset ) } );
			continue;
		}
		const node = model.scene.getObjectByName( 'mv_' + name );
		if ( ! node ) continue;
		const part = { name, info, node, kind: info.kind || ( name.startsWith( 'cattail' ) ? 'swish' : 'still' ) };
		if ( info.clip ) {
			const key = String( info.clip );
			if ( ! clipped[ key ] ) tintable.push( clipped[ key ] = clipTo( info.clip ) );
			node.material = clipped[ key ];
		} else if ( part.kind === 'signal' || part.kind === 'blink' ) {
			node.material = new MeshBasicMaterial( { vertexColors: true } );
		} else if ( part.kind === 'cloud' ) {
			node.material = new MeshBasicMaterial( { vertexColors: true, transparent: true, depthWrite: false } );
			node.renderOrder = 2;
			const c = node.geometry.attributes.color; // evening clouds: softer and a little rosy, not noon white
			for ( let i = 0; i < c.count; i ++ ) c.setXYZ( i, Math.min( 0.8, c.getX( i ) ) * 0.92, Math.min( 0.72, c.getY( i ) ) * 0.88, Math.min( 0.74, c.getZ( i ) ) * 0.98 );
			tintable.push( node.material );
		} else {
			node.material = plain;
		}
		parts[ name ] = part;
		if ( name.includes( '__' ) ) children.push( part );
		else ( byKind[ part.kind ] ||= [] ).push( part );
	}

	// Wings, umbrellas: attach to their owner, keeping where they are, so they ride along and turn on their own pivot.
	for ( const child of children ) {
		const owner = parts[ child.name.split( '__' )[ 0 ] ];
		if ( ! owner ) continue;
		owner.node.attach( child.node );
		( owner.children ||= [] ).push( child );
	}
	for ( const part of Object.values( parts ) ) {
		part.base = part.node.position.clone();
		const h = part.info.heading;
		if ( h != null ) { // the figure's own left and forward axes, as built (Blender heading h, 0 faces -y)
			part.lateral = new Vector3( Math.cos( h ), 0, - Math.sin( h ) );
			part.forward = new Vector3( Math.sin( h ), 0, Math.cos( h ) );
		}
		part.seed = ( part.base.x * 12.9898 + part.base.z * 78.233 ) % TAU;
	}

	// Soft shadows under things on the ground; the sun is behind and to the left, so they lean back-left.
	const shadow = ( part, w, d, h, lift = 0.012, lean = true ) => {
		const m = new Mesh( new PlaneGeometry( w, d ), new MeshBasicMaterial( {
			map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 2,
			clippingPlanes: part.node.material.clippingPlanes || null,
		} ) );
		m.rotation.x = - Math.PI / 2;
		if ( lean ) m.position.set( - 0.25 * h, lift, - 0.35 * h ); // only for things that never turn around
		else m.position.y = lift;
		m.renderOrder = 1;
		part.node.add( m );
	};
	for ( const p of byKind.car || [] ) shadow( p, p.info.length + 0.5, 1.15, 0.8, 0.04 );
	for ( const p of byKind.train || [] ) shadow( p, p.info.length + 0.4, 1.9, 1.6, 0.12 );
	for ( const p of [ ...( byKind.walk || [] ), ...( byKind.cross || [] ), ...( byKind.track || [] ), ...( byKind.idle || [] ) ] ) shadow( p, 0.5, 0.5, 0, 0.012, false );

	// ---- traffic: each lane is a loop; cars keep their distance and stop for red lights and bus stops
	const SPAN = 40, HALF = 20;
	const cars = ( byKind.car || [] ).map( ( p ) => ( {
		p, dir: p.info.dir, len: p.info.length, cruise: p.info.speed, v: p.info.speed,
		s: p.base.x * p.info.dir, lane: Math.round( p.base.z * 10 ),
		stopS: p.info.stopAt != null ? p.info.stopAt * p.info.dir : null, dwell: 0, served: false,
	} ) );
	for ( const c of cars ) { // the bus starts at its stop, with its doors open
		if ( c.stopS != null && Math.abs( c.stopS - c.s ) < 0.1 ) {
			c.v = 0;
			c.dwell = c.p.info.dwell;
		}
	}
	const stopLine = - ( ( byKind.signal || [] )[ 0 ]?.info.stopLine ?? 1.3 );

	function drive( dt, t ) {
		const phase = t % 24;
		const stopping = phase >= GREEN; // amber and red
		for ( const c of cars ) {
			let gap = Infinity;
			for ( const o of cars ) {
				if ( o === c || o.lane !== c.lane ) continue;
				let d = o.s - c.s;
				if ( d <= 0 ) d += SPAN;
				gap = Math.min( gap, d - ( o.len + c.len ) / 2 );
			}
			let target = Math.min( c.cruise, Math.max( 0, gap - 0.7 ) * 1.6 );
			const front = c.s + c.len / 2;
			const toLine = stopLine - front;
			// On amber, cars already close to the line carry on; everyone else stops at it.
			if ( stopping && toLine > - 0.05 && ! ( phase < AMBER && toLine < 0.9 ) ) {
				target = Math.min( target, Math.max( 0, toLine - 0.05 ) * 1.4 );
			}
			if ( c.stopS != null ) {
				const toStop = c.stopS - c.s;
				if ( c.dwell > 0 ) {
					c.dwell -= dt;
					target = 0;
					if ( c.dwell <= 0 ) c.served = true;
				} else if ( ! c.served && toStop > - 0.05 && toStop < 8 ) {
					target = Math.min( target, Math.max( 0, toStop ) * 1.2 );
					if ( toStop < 0.08 && c.v < 0.15 ) c.dwell = c.p.info.dwell;
				}
			}
			c.v = target < c.v ? Math.max( target, c.v - 5 * dt ) : Math.min( target, c.v + 1.6 * dt );
			c.s += c.v * dt;
			if ( c.s > HALF ) {
				c.s -= SPAN;
				c.served = false;
			}
			c.p.node.position.x = c.s * c.dir;
		}
		return phase;
	}

	// ---- the train: rolls in from the left, waits at the platform, rolls out to the right, and again
	const train = ( byKind.train || [] )[ 0 ];
	const TRAIN_V = 6, TRAIN_D = train ? train.info.clip + train.info.length / 2 + 1 : 0;
	const TRAIN_IN = 2 * TRAIN_D / TRAIN_V, TRAIN_WAIT = 8, TRAIN_GONE = 6;
	const TRAIN_CYCLE = 2 * TRAIN_IN + TRAIN_WAIT + TRAIN_GONE;
	const TRAIN_A = TRAIN_V * TRAIN_V / ( 2 * TRAIN_D );
	function trainAt( t ) {
		const k = ( t + TRAIN_IN + 1 ) % TRAIN_CYCLE; // the page opens with the train at the platform
		if ( k < TRAIN_IN ) return - TRAIN_D + TRAIN_V * k - 0.5 * TRAIN_A * k * k;
		if ( k < TRAIN_IN + TRAIN_WAIT ) return 0;
		const u = k - TRAIN_IN - TRAIN_WAIT;
		if ( u < TRAIN_IN ) return 0.5 * TRAIN_A * u * u;
		return TRAIN_D;
	}

	// ---- smoke from the satay grill and steam from the soup pots
	const puff = puffTexture();
	const puffs = [];
	for ( const m of [ ...( byKind.smoke || [] ), ...( byKind.steam || [] ) ] ) {
		const big = m.info.kind === 'smoke';
		for ( let i = 0; i < ( big ? 9 : 5 ); i ++ ) {
			const s = new Sprite( new SpriteMaterial( { map: puff, transparent: true, depthWrite: false, opacity: 0 } ) );
			s.renderOrder = 3;
			scene.add( s );
			puffs.push( { s, at: m.at, big, offset: i / ( big ? 9 : 5 ), seed: Math.random() * TAU } );
		}
	}

	const yawOf = ( dx, dy ) => Math.atan2( dy, dx ); // Blender heading of a direction; equals three's rotation.y
	const axisB = new Vector3();

	function update( t, dt, weather ) {
		const rain = weather.rain, wind = 1 + weather.rain * 0.8;
		const phase = drive( dt, t );
		const red = phase >= AMBER;

		if ( train ) train.node.position.x = trainAt( t );

		for ( const p of byKind.signal || [] ) {
			const c = p.info.colour;
			const on = c === 'red' ? red : c === 'yellow' ? ( phase >= GREEN && phase < AMBER ) : phase < GREEN;
			p.node.material.color.setScalar( on ? 1.5 : 0.22 );
		}

		for ( const p of byKind.walk || [] ) {
			// back and forth along the path, pausing at each end to turn round
			const { x0, x1, speed, phase: ph } = p.info;
			const L = x1 - x0, T = L / speed, P = 1.6, C = 2 * T + 2 * P;
			const clockT = ph * T + t, laps = Math.floor( clockT / C ), k = clockT - laps * C;
			let x, yaw, dist, go;
			if ( k < T ) {
				x = x0 + speed * k; yaw = 0; dist = laps * 2 * L + speed * k; go = ramp( k, T );
			} else if ( k < T + P ) {
				x = x1; yaw = Math.PI * smooth( clamp01( ( k - T - 0.3 ) / ( P - 0.6 ) ) ); dist = laps * 2 * L + L; go = 0;
			} else if ( k < 2 * T + P ) {
				const u = k - T - P;
				x = x1 - speed * u; yaw = Math.PI; dist = laps * 2 * L + L + speed * u; go = ramp( u, T );
			} else {
				x = x0; yaw = Math.PI * ( 1 + smooth( clamp01( ( k - 2 * T - P - 0.3 ) / ( P - 0.6 ) ) ) ); dist = ( laps + 1 ) * 2 * L; go = 0;
			}
			p.node.position.x = x;
			p.node.rotation.y = yaw;
			const umbrella = brolly( p, rain );
			gait( p, t, dist, go, { hold: umbrella, idle: 1 - go } );
		}

		// People cross on each red light, one way then back the next time; they turn round once over.
		const crossing = Math.floor( t / 24 );
		const inRed = phase - AMBER - 0.4;
		for ( const p of byKind.cross || [] ) {
			const { y0, y1, speed } = p.info;
			const back = crossing % 2 === 1;
			const from = back ? y1 : y0, to = back ? y0 : y1;
			const span = Math.abs( to - from ), dur = span / speed;
			const e = inRed > 0 ? inRed : 0;
			const k = clamp01( e / dur );
			p.node.position.z = - ( from + ( to - from ) * k );
			const turn = smooth( clamp01( ( e - dur - 0.4 ) / 0.9 ) ); // after arriving, face the road again
			p.node.rotation.y = Math.PI * ( ( back ? 1 : 0 ) + turn );
			const go = k > 0 && k < 1 ? ramp( e, dur ) : 0;
			const umbrella = brolly( p, rain );
			gait( p, t, ( crossing * span ) + k * span, go, { hold: umbrella, idle: 1 - go } );
		}

		for ( const p of byKind.track || [] ) {
			const { cx, cy, half, r, speed } = p.info;
			const straight = 2 * half, arc = Math.PI * r, P = 2 * straight + 2 * arc;
			const dist = t * speed;
			let s = dist % P;
			let x, y, dx, dy;
			if ( s < straight ) {
				x = cx - half + s; y = cy - r; dx = 1; dy = 0;
			} else if ( ( s -= straight ) < arc ) {
				const a = - Math.PI / 2 + s / r;
				x = cx + half + r * Math.cos( a ); y = cy + r * Math.sin( a ); dx = - Math.sin( a ); dy = Math.cos( a );
			} else if ( ( s -= arc ) < straight ) {
				x = cx + half - s; y = cy + r; dx = - 1; dy = 0;
			} else {
				const a = Math.PI / 2 + ( s - straight ) / r;
				x = cx - half + r * Math.cos( a ); y = cy + r * Math.sin( a ); dx = - Math.sin( a ); dy = Math.cos( a );
			}
			p.node.position.set( x, p.base.y, - y );
			p.node.rotation.y = yawOf( dx, dy );
			gait( p, t, dist, 1, { run: true } );
		}

		for ( const p of byKind.idle || [] ) {
			idle( p, t );
		}

		for ( const p of byKind.pass || [] ) { // the football, back and forth between two friends
			const { ax, ay, bx, by } = p.info;
			const k = t % 3.2;
			let u, there;
			if ( k < 1.2 ) { u = k / 1.2; there = true; } else if ( k < 1.6 ) { u = 1; there = true; } else if ( k < 2.8 ) {
				u = ( k - 1.6 ) / 1.2; there = false;
			} else { u = 1; there = false; }
			const e = smooth( u );
			const fx = there ? ax + ( bx - ax ) * e : bx + ( ax - bx ) * e;
			const fy = there ? ay + ( by - ay ) * e : by + ( ay - by ) * e;
			p.node.position.set( fx, p.base.y + Math.abs( Math.sin( u * Math.PI * 2 ) ) * 0.12 * ( u < 1 ? 1 : 0 ), - fy );
			p.node.rotation.z = - t * 6;
		}

		for ( const p of byKind.spin || [] ) p.node.rotation.y = t * p.info.rate;

		for ( const p of byKind.lift || [] ) { // a lift up the tower: up, wait at the top, down, wait at the bottom
			const u = ( t / p.info.period ) % 1;
			const e = u < 0.4 ? u / 0.4 : u < 0.5 ? 1 : u < 0.9 ? 1 - ( u - 0.5 ) / 0.4 : 0;
			p.node.position.y = p.base.y + p.info.height * ( 0.5 - 0.5 * Math.cos( Math.PI * e ) );
		}

		for ( const p of byKind.sway || [] ) {
			const a = p.info.amp * wind * ( Math.sin( t * p.info.rate * 2 ) * 0.75 + Math.sin( t * p.info.rate * 4.3 ) * 0.25 );
			if ( p.info.axis === 'z' ) p.node.rotation.y = a; else p.node.rotation.x = a;
		}

		for ( const p of byKind.swish || [] ) p.node.rotation.y = 0.45 * Math.sin( t * 2.1 ) + 0.2 * Math.sin( t * 5.3 );

		for ( const p of byKind.peck || [] ) { // pigeons dip their heads now and then
			const k = ( t * p.info.rate + p.base.x ) % 2.2;
			const dip = k < 0.6 ? Math.sin( k / 0.6 * Math.PI ) * 0.6 : 0;
			const h = p.info.heading ?? 0;
			axisB.set( - Math.sin( h ), 0, - Math.cos( h ) );
			p.node.quaternion.setFromAxisAngle( axisB, dip );
		}

		for ( const p of byKind.bob || [] ) {
			p.node.rotation.x = 0.07 * Math.sin( t * 1.3 ) * wind;
			p.node.rotation.z = 0.06 * Math.sin( t * 0.9 + 1 ) * wind;
		}

		for ( const p of byKind.blink || [] ) {
			const on = ( Math.floor( t * 2.5 ) % 2 === 0 ) === p.name.endsWith( '_a' );
			p.node.material.color.setScalar( on ? 1.6 : 0.5 );
		}

		for ( const p of byKind.fly || [] ) {
			const { cx, cy, cz, r, rate, phase: ph } = p.info;
			const a = ph + t * rate;
			const s = Math.sign( rate );
			p.node.position.set( cx + r * Math.cos( a ), cz + 0.3 * Math.sin( t * 0.9 + ph ), - ( cy + r * Math.sin( a ) ) );
			p.node.rotation.y = yawOf( - Math.sin( a ) * s, Math.cos( a ) * s );
			const glide = ( Math.sin( t * 0.7 + ph ) > 0.4 ) ? 0.15 : 1; // flap, glide, flap
			flap( p, Math.sin( t * 13 + ph ) * 0.7 * glide + 0.1 );
		}

		for ( const p of byKind.swim || [] ) { // ducks paddling round the lake, bobbing a little
			const { cx, cy, r, rate, phase: ph } = p.info;
			const a = ph + t * rate, s = Math.sign( rate );
			p.node.position.set( cx + r * Math.cos( a ), p.base.y + 0.008 * Math.sin( t * 3 + ph ), - ( cy + r * Math.sin( a ) ) );
			p.node.rotation.y = yawOf( - Math.sin( a ) * s, Math.cos( a ) * s );
		}

		for ( const p of byKind.toss || [] ) { // a mortarboard thrown up, spinning, and caught again
			const { height, period } = p.info;
			const u = ( t % period ) / period;
			const k = u < 0.75 ? u / 0.75 : 0; // in the air, then a moment in the hand
			p.node.position.y = p.base.y + height * 4 * k * ( 1 - k );
			p.node.rotation.set( 0.3 * Math.sin( k * TAU ), k * TAU * 1.5, 0 );
		}

		for ( const p of byKind.rise || [] ) { // likes floating up from the phone, popping in and out
			const { height, period, phase: ph } = p.info;
			const u = ( t / period + ph ) % 1;
			p.node.position.set( p.base.x + 0.08 * Math.sin( u * TAU + ph * 9 ), p.base.y + height * u, p.base.z );
			p.node.scale.setScalar( Math.max( 0.001, Math.min( 1, Math.sin( u * Math.PI ) * 2.2 ) ) );
		}

		for ( const p of byKind.flutter || [] ) {
			const { cx, cy, cz, phase: ph } = p.info;
			const x = cx + 0.45 * Math.sin( 0.7 * t + ph ), y = cy + 0.32 * Math.sin( 1.1 * t + 2 * ph );
			const dx = 0.45 * 0.7 * Math.cos( 0.7 * t + ph ), dy = 0.32 * 1.1 * Math.cos( 1.1 * t + 2 * ph );
			p.node.position.set( x, cz + 0.12 * Math.sin( 2.3 * t + ph ) + 0.06 * Math.sin( 9 * t ), - y );
			p.node.rotation.y = yawOf( dx, dy );
			flap( p, 0.25 + Math.abs( Math.sin( t * 17 + ph ) ) * 0.95 );
		}

		for ( const p of byKind.cloud || [] ) {
			const span = 50;
			let x = ( ( p.base.x + 25 + t * p.info.rate ) % span + span ) % span - 25;
			p.node.position.x = x;
			const edge = clamp01( ( 25 - Math.abs( x ) ) / 4 );
			const want = p.info.rain ? rain : 1;
			p.node.material.opacity = 0.92 * edge * want;
			p.node.visible = p.node.material.opacity > 0.01;
		}

		for ( const f of puffs ) {
			const life = f.big ? 2.6 : 2.0;
			const k = ( ( t / life + f.offset ) % 1 );
			const rise = f.big ? 1.3 : 0.7;
			f.s.position.set( f.at.x + Math.sin( k * 3 + f.seed ) * 0.12 + k * 0.25 * wind, f.at.y + k * rise, f.at.z - k * 0.1 );
			const size = ( f.big ? 0.2 : 0.12 ) + k * ( f.big ? 0.55 : 0.3 );
			f.s.scale.set( size, size, 1 );
			f.s.material.opacity = ( f.big ? 0.55 : 0.4 ) * Math.sin( k * Math.PI ) * ( 1 - rain * 0.4 );
		}
	}

	// Returns how far the umbrella is up (0 to 1), so the arm can hold it.
	function brolly( p, rain ) {
		let up = 0;
		for ( const c of p.children || [] ) {
			if ( ! c.name.endsWith( '__brolly' ) ) continue;
			// opens with a little overshoot, so it pops
			const k = clamp01( rain * 1.6 - 0.2 );
			const s = k <= 0 ? 0 : k < 1 ? smooth( k ) * ( 1 + 0.25 * Math.sin( k * Math.PI ) ) : 1;
			c.node.visible = s > 0.01;
			c.node.scale.setScalar( Math.max( s, 0.001 ) );
			up = Math.max( up, clamp01( k * 2 ) );
		}
		return up;
	}

	const ramp = ( u, T ) => smooth( clamp01( Math.min( u, T - u ) / 0.35 ) ); // ease into and out of a walk

	// Turn a limb about the figure's own left axis: positive swings it forward.
	const swingLimb = ( c, a ) => c.node.quaternion.setFromAxisAngle( c.lateral, - a );

	// A walk (or run) cycle tied to the distance covered, so feet don't slide: one cycle per stride.
	function gait( p, t, dist, go, { hold = 0, idle: still = 0, run = false } = {} ) {
		const stride = p.info.stride || 0.62;
		const ph = dist / stride * TAU;
		const legA = ( run ? 0.62 : 0.42 ) * go, armA = ( run ? 0.75 : 0.36 ) * go;
		const bob = ( run ? 0.06 : 0.028 ) * go;
		p.node.position.y = p.base.y + bob * ( 0.5 + 0.5 * Math.cos( 2 * ph ) );
		for ( const c of p.children || [] ) {
			const limb = c.info.limb;
			if ( ! limb ) continue;
			const side = c.info.side;
			const w = Math.sin( ph + ( side > 0 ? 0 : Math.PI ) );
			if ( limb === 'leg' ) swingLimb( c, legA * w );
			else if ( limb === 'arm' ) {
				let a = - armA * w;
				if ( side < 0 && hold > 0 ) a = a * ( 1 - hold ) + 1.0 * hold; // right hand up, holding the umbrella
				a += still * 0.03 * Math.sin( t * 1.3 + p.seed + side ); // standing: a little sway
				swingLimb( c, a );
			} else if ( limb === 'head' ) {
				// a glance about now and then, more while standing
				const look = Math.pow( Math.sin( t * 0.45 + p.seed ), 5 ) * ( 0.35 + 0.4 * still );
				c.node.rotation.set( 0, look, 0 );
			}
		}
	}

	// Standing about: weight shifts side to side, the head looks around, a gesture if they have one.
	function idle( p, t ) {
		const sd = p.seed;
		p.node.quaternion.setFromAxisAngle( p.forward, 0.022 * Math.sin( t * 0.7 + sd ) + 0.01 * Math.sin( t * 1.9 + sd ) );
		for ( const c of p.children || [] ) {
			if ( c.info.limb === 'head' ) {
				const look = p.info.look * ( Math.sin( t * 0.31 + sd ) * 0.6 + Math.pow( Math.sin( t * 0.77 + 2 * sd ), 3 ) * 0.5 );
				c.node.rotation.set( 0, look, 0 );
			} else if ( c.info.limb === 'arm' ) {
				const g = p.info.gesture;
				if ( g === 'wave' ) c.node.quaternion.setFromAxisAngle( c.forward, 0.38 * Math.sin( t * 7 ) );
				else if ( g === 'fan' ) swingLimb( c, 0.28 * Math.sin( t * 13 ) );
				else if ( g === 'scoop' ) swingLimb( c, - 0.45 * Math.pow( Math.max( 0, Math.sin( t * 1.6 + sd ) ), 2 ) );
				else if ( g === 'strum' ) swingLimb( c, 0.16 * Math.sin( t * 10 ) * ( 0.6 + 0.4 * Math.sin( t * 0.9 ) ) );
			}
		}
	}

	function flap( p, angle ) {
		for ( const c of p.children || [] ) {
			if ( c.info.side ) c.node.rotation.x = angle * c.info.side;
		}
	}

	return {
		update,
		tintable,
		puddles: byKind.puddle || [],
		material: plain,
	};

}
