// Between the cities: a slim viaduct that carries the track from one board to the next, its piers fading into the
// mist, lamps along the parapet, and a train that crosses as you scroll, so you ride the line instead of watching it.
// Everything but the train is one mesh, plus one for the lamps.

import {
	BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, Plane, Vector3,
} from './vendor/three/three.module.js';
import { markGlow } from './post.js?v=f916ff1c';

const EDGE = 18.6; // the board's edge; its own track runs a little further
const Z = 8.3; // the track, on every board

// Boxes with their light painted in, to sit with the baked boards: warm tops, lit fronts, cool right-hand sides.
function builder() {
	const pos = [], col = [];
	const c = new Color();
	return {
		box( x, y, z, w, h, d, hex, fade = 0 ) {
			const g = new BoxGeometry( w, h, d ).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal;
			for ( let i = 0; i < p.count; i ++ ) {
				const light = n.getY( i ) > 0.5 ? 1 : n.getZ( i ) > 0.5 ? 0.78 : n.getX( i ) > 0.5 ? 0.5 : 0.4;
				c.set( hex ).multiplyScalar( light );
				pos.push( p.getX( i ) + x, p.getY( i ) + y, p.getZ( i ) + z );
				col.push( c.r, c.g, c.b, fade && p.getY( i ) < 0 ? 0 : 1 );
			}
		},
		mesh( material ) {
			const g = new BufferGeometry();
			g.setAttribute( 'position', new BufferAttribute( new Float32Array( pos ), 3 ) );
			g.setAttribute( 'color', new BufferAttribute( new Float32Array( col ), 4 ) );
			return new Mesh( g, material );
		},
	};
}

export function createLink( scene, xs ) {
	const solid = builder(), lamps = builder(), piers = builder();
	const spans = [];
	for ( let k = 0; k < xs.length - 1; k ++ ) {
		const from = xs[ k ] + EDGE, to = xs[ k + 1 ] - EDGE, mid = ( from + to ) / 2, len = to - from;
		spans.push( [ xs[ k ], xs[ k + 1 ], from, to ] );
		solid.box( mid, - 0.24, Z, len, 0.34, 2.7, '#CFC4B4' ); // the deck
		solid.box( mid, - 0.5, Z, len, 0.2, 2.1, '#8E8A94' ); // its beam
		solid.box( mid, - 0.045, Z, len, 0.06, 1.9, '#7C7684' ); // ballast
		for ( const s of [ - 1, 1 ] ) {
			solid.box( mid, 0.08, Z + s * 1.27, len, 0.32, 0.14, '#DDD2C1' ); // parapets
			solid.box( mid, 0.13, Z + s * 0.42, len, 0.07, 0.07, '#B9BEC9' ); // rails
		}
		for ( let x = from + 0.3; x < to; x += 0.55 ) solid.box( x, 0.02, Z, 0.2, 0.09, 1.4, '#6B5148' );
		const bays = Math.round( len / 6.7 );
		for ( let i = 0; i < bays; i ++ ) {
			const x = from + len * ( i + 0.5 ) / bays;
			solid.box( x, - 0.72, Z, 1.5, 0.28, 2.3, '#B8AFA6' );
			piers.box( x, - 4.86, Z, 0.8, 8, 1.4, '#B8AFA6', 1 );
		}
		for ( let i = 0; i <= bays; i ++ ) {
			const x = from + 0.8 + ( len - 1.6 ) * i / bays;
			solid.box( x, 0.95, Z - 1.27, 0.07, 1.6, 0.07, '#22304F' );
			solid.box( x, 1.78, Z - 1.1, 0.12, 0.07, 0.5, '#22304F' );
			lamps.box( x, 1.7, Z - 0.98, 0.17, 0.09, 0.26, '#FFD98A' );
		}
	}
	const material = new MeshBasicMaterial( { vertexColors: true } );
	const fading = new MeshBasicMaterial( { vertexColors: true, transparent: true, depthWrite: false } );
	const lit = new MeshBasicMaterial( { vertexColors: true, color: new Color( 2.6, 2.4, 2.1 ) } );
	markGlow( lit );
	const legs = piers.mesh( fading );
	legs.renderOrder = - 1;
	scene.add( solid.mesh( material ), legs, lamps.mesh( lit ) );

	// The crossing train is the Singapore train again (same geometry), shown only over the viaduct.
	let train = null, planes = null;
	return {
		tintable: [ material, fading ],
		setTrain( node, length ) {
			planes = [ new Plane( new Vector3( 1, 0, 0 ), 0 ), new Plane( new Vector3( - 1, 0, 0 ), 0 ) ];
			train = new Mesh( node.geometry, new MeshBasicMaterial( { vertexColors: true, clippingPlanes: planes, side: DoubleSide } ) );
			train.scale.copy( node.scale );
			train.quaternion.copy( node.quaternion );
			train.position.copy( node.position );
			train.userData.length = length;
			train.visible = false;
			train.frustumCulled = false;
			scene.add( train );
			this.tintable.push( train.material );
			return train.material;
		},
		// x: where the camera looks. The train is out of sight at either end of the crossing.
		update( x ) {
			if ( ! train ) return;
			train.visible = false;
			for ( const [ a, b, from, to ] of spans ) {
				const u = ( x - a - 17 ) / ( b - a - 19 );
				if ( u <= 0 || u >= 1 ) continue;
				const half = train.userData.length / 2 + 0.4;
				planes[ 0 ].constant = - from + 0.05;
				planes[ 1 ].constant = to - 0.05;
				train.position.x = from - half + ( to - from + 2 * half ) * u;
				train.visible = true;
			}
		},
	};
}
