// The Rehearsal's chart and the labels on the model (Dec 2026). The numbers come from js/rehearsal-sim.js.
import { RULES, clock } from './rehearsal-sim.js?v=9e7334ef';

const SVG = document.querySelector( 'svg' ).namespaceURI; // from the lamp in the header
const svg = ( tag, props = {}, ...kids ) => {
	const n = document.createElementNS( SVG, tag );
	for ( const [ k, v ] of Object.entries( props ) ) n.setAttribute( k, v );
	n.append( ...kids );
	return n;
};
// guests at lunch, minute by minute. past: [ { name, at, curve } ] drawn thin behind; end: the last minute shown.
// W and H are its real size in pixels, so its words are never smaller than they say.
export function createChart( past = [], end = 15, W = 340, H = 134 ) {
	const L = 4, R = W - 4, TOP = 24, BASE = H - 22;
	const x = ( t ) => L + ( R - L ) * Math.min( 1, t / ( end * 60 ) ), y = ( n ) => BASE - ( BASE - TOP ) * n / RULES.guests;
	const points = ( curve ) => curve.map( ( [ t, n ] ) => `${ x( t ).toFixed( 1 ) },${ y( n ).toFixed( 1 ) }` ).join( ' ' );
	const text = ( s, px, py, anchor = 'start', cls = '' ) => svg( 'text', { x: px, y: py, 'text-anchor': anchor, class: cls }, s );
	const goal = x( RULES.target ), area = svg( 'polygon', { class: 'reh-area' } ), line = svg( 'polyline', { class: 'reh-line' } ), dot = svg( 'circle', { class: 'reh-dot', r: 5, cx: - 20, cy: 0 } ), tip = text( '', 0, 14, 'middle', 'reh-tip' );
	const first = past[ 0 ];
	const el = svg( 'svg', { class: 'reh-chart', viewBox: `0 0 ${ W } ${ H }`, role: 'img', 'aria-label': 'Guests at lunch, minute by minute' },
		svg( 'rect', { class: 'reh-late', x: goal, y: TOP, width: R - goal, height: BASE - TOP } ),
		svg( 'line', { class: 'reh-rule', x1: L, x2: R, y1: TOP, y2: TOP } ), svg( 'line', { class: 'reh-axis', x1: L, x2: R, y1: BASE, y2: BASE } ),
		...past.map( ( p ) => svg( 'polyline', { class: 'reh-past', points: points( p.curve ) } ) ),
		svg( 'line', { class: 'reh-goal', x1: goal, x2: goal, y1: TOP - 6, y2: BASE } ),
		area, line, dot, tip,
		text( 'Noon', L, H - 5 ), text( `Goal ${ clock( RULES.target ) }`, goal, H - 5, 'middle', 'reh-goal-name' ), text( clock( end * 60 ), R, H - 5, 'end' ), text( 'All 200', L, 14 ),
		...( first ? [ text( `${ first.name } ${ first.at }`, R, 14, 'end' ) ] : [] ) );
	return {
		el,
		set( curve, tone = '' ) {
			const [ t, n ] = curve.at( - 1 );
			line.setAttribute( 'points', points( curve ) );
			area.setAttribute( 'points', `${ L },${ BASE } ${ points( curve ) } ${ x( t ).toFixed( 1 ) },${ BASE }` );
			dot.setAttribute( 'cx', x( t ).toFixed( 1 ) );
			dot.setAttribute( 'cy', y( n ).toFixed( 1 ) );
			el.setAttribute( 'class', 'reh-chart' + ( tone ? ' is-' + tone : '' ) );
			if ( ! tone ) return;
			tip.textContent = clock( t );
			tip.setAttribute( 'x', Math.max( 70, Math.min( first ? W - 26 - 6.7 * `${ first.name } ${ first.at }`.length : W - 24, x( t ) ) ).toFixed( 1 ) );
			el.setAttribute( 'aria-label', `Guests at lunch, minute by minute: ${ n } of ${ RULES.guests } by ${ clock( t ) }. The goal is ${ clock( RULES.target ) }.` );
		},
	};
}

// words pinned to places in the model: { key: { at: [ x, y, z ] or a function, text, tone } }
export function createTags( root ) {
	const layer = document.createElement( 'div' ), live = new Map();
	layer.className = 'night-tags is-on';
	layer.setAttribute( 'aria-hidden', 'true' );
	root.querySelector( '.night-card' ).before( layer );
	const drop = ( k ) => { live.get( k ).n.remove(); live.delete( k ); };
	return {
		set( tags = {} ) {
			for ( const k of [ ...live.keys() ] ) if ( ! tags[ k ] ) drop( k );
			for ( const [ k, tag ] of Object.entries( tags ) ) {
				let had = live.get( k );
				if ( ! had ) { had = { n: document.createElement( 'span' ), at: tag.at }; layer.append( had.n ); live.set( k, had ); }
				had.at = tag.at;
				const cls = 'night-tag' + ( tag.tone ? ' is-' + tag.tone : '' );
				if ( had.n.className !== cls ) had.n.className = cls;
				if ( had.n.textContent !== tag.text ) { had.n.textContent = tag.text; had.w = 0; }
			}
		},
		// free: the part of the picture the card leaves open; a tag stays inside it, and hides when its place is out of sight
		place( room, free ) {
			for ( const had of live.values() ) {
				const [ px, py ] = room.spot( typeof had.at === 'function' ? had.at() : had.at );
				had.w ||= had.n.offsetWidth;
				const half = had.w / 2 + 6, gone = px < free.x || px > free.x + free.w || py < free.y - 10 || py > free.y + free.h + 40;
				had.x = Math.max( free.x + half, Math.min( free.x + free.w - half, px ) );
				had.y = Math.max( free.y + 32, Math.min( free.y + free.h, py ) );
				const sx = Math.round( had.x * 2 ) / 2, sy = Math.round( had.y * 2 ) / 2;
				if ( sx !== had.sx || sy !== had.sy ) had.n.style.transform = `translate(${ had.sx = sx }px, ${ had.sy = sy }px) translate(-50%, -100%)`;
				if ( gone !== had.gone ) had.n.classList.toggle( 'is-gone', had.gone = gone );
			}
		},
		nearest( x, y, reach = 90 ) { // the tag closest to a tap
			let best = null;
			for ( const [ k, had ] of live ) { const d = Math.hypot( had.x - x, had.y - 12 - y ); if ( ! had.gone && d < reach ) { reach = d; best = k; } }
			return best;
		},
	};
}
