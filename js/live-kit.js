// Colours, small sums and the drawing helpers shared by the live pictures (js/live-*.js).
export const FONT = '"Inter", system-ui, "Segoe UI", sans-serif';
export const C = {
	night: '#0B1430', deep: '#070D22', slab: '#1A2750', edge: '#3B4F86', soft: '#9FB0DA', pale: '#D6DEF5', white: '#FFFFFF', paper: '#FBF6EA',
	amber: '#F0B132', red: '#FF7F70', mint: '#74DFAE', sky: '#83C9FF', ink: '#13233D', wood: '#A9643A',
};
export const clamp = ( v, a = 0, b = 1 ) => Math.max( a, Math.min( b, v ) );
export const lerp = ( a, b, k ) => a + ( b - a ) * k;
export const ease = ( k ) => { k = clamp( k ); return k * k * ( 3 - 2 * k ); };
export const pop = ( k ) => { k = clamp( k ); return k === 1 ? 1 : 1 + 2.2 * ( k - 1 ) ** 3 + 1.2 * ( k - 1 ) ** 2; };
export const dice = ( s ) => () => { s = ( s * 1664525 + 1013904223 ) >>> 0; return s / 4294967296; };
const hex = ( c ) => [ 1, 3, 5 ].map( ( i ) => parseInt( c.slice( i, i + 2 ), 16 ) );
export const blend = ( a, b, k ) => { const p = hex( a ), q = hex( b ); return `rgb(${ p.map( ( v, i ) => Math.round( lerp( v, q[ i ], clamp( k ) ) ) ).join( ',' ) })`; };
export const alpha = ( c, a ) => `rgba(${ hex( c ).join( ',' ) },${ clamp( a ) })`;


// drawing helpers bound to one canvas
export function pen( ctx ) {
	return {
		text( s, x, y, size = 14, colour = C.white, weight = 600, align = 'left' ) {
			ctx.font = `${ weight } ${ size }px ${ FONT }`;
			ctx.textAlign = align;
			ctx.textBaseline = 'alphabetic';
			ctx.fillStyle = colour;
			ctx.fillText( s, x, y );
			return ctx.measureText( s ).width;
		},
		poly( pts, fill, stroke, width = 1 ) {
			ctx.beginPath();
			pts.forEach( ( p, i ) => i ? ctx.lineTo( p[ 0 ], p[ 1 ] ) : ctx.moveTo( p[ 0 ], p[ 1 ] ) );
			ctx.closePath();
			if ( fill ) { ctx.fillStyle = fill; ctx.fill(); }
			if ( stroke ) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
		},
		line( pts, colour, width = 1, dash = [] ) {
			ctx.beginPath();
			pts.forEach( ( p, i ) => i ? ctx.lineTo( p[ 0 ], p[ 1 ] ) : ctx.moveTo( p[ 0 ], p[ 1 ] ) );
			ctx.setLineDash( dash );
			ctx.strokeStyle = colour;
			ctx.lineWidth = width;
			ctx.stroke();
			ctx.setLineDash( [] );
		},
		disc( x, y, r, fill, stroke, width = 1 ) {
			ctx.beginPath();
			ctx.arc( x, y, Math.max( 0, r ), 0, 7 );
			if ( fill ) { ctx.fillStyle = fill; ctx.fill(); }
			if ( stroke ) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
		},
		box( x, y, w, h, fill, stroke, width = 1, r = 0 ) {
			ctx.beginPath();
			if ( r ) ctx.roundRect( x, y, w, h, r ); else ctx.rect( x, y, w, h );
			if ( fill ) { ctx.fillStyle = fill; ctx.fill(); }
			if ( stroke ) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
		},
		glow( x, y, r, colour, a = 0.5 ) {
			const g = ctx.createRadialGradient( x, y, 0, x, y, r );
			g.addColorStop( 0, alpha( colour, a ) );
			g.addColorStop( 1, alpha( colour, 0 ) );
			ctx.fillStyle = g;
			ctx.fillRect( x - r, y - r, r * 2, r * 2 );
		},
		// a small standing person seen from a little above: a shadow, a coat and a head
		person( x, y, r, coat, head = '#F3D2B3' ) {
			ctx.fillStyle = 'rgba(0,0,0,.28)';
			ctx.beginPath(); ctx.ellipse( x + r * 0.35, y + r * 0.1, r * 1.05, r * 0.45, 0, 0, 7 ); ctx.fill();
			ctx.fillStyle = coat;
			ctx.beginPath(); ctx.roundRect( x - r * 0.72, y - r * 2.1, r * 1.44, r * 2.15, r * 0.7 ); ctx.fill();
			ctx.fillStyle = head;
			ctx.beginPath(); ctx.arc( x, y - r * 2.45, r * 0.66, 0, 7 ); ctx.fill();
		},
		// the same person from straight above: shoulders and a head
		above( x, y, r, coat, head = 'rgba(38,24,40,.5)' ) {
			ctx.fillStyle = coat;
			ctx.beginPath(); ctx.arc( x, y, r, 0, 7 ); ctx.fill();
			if ( r < 3.6 ) return; // too small for a head: a plain dot reads better
			ctx.fillStyle = head;
			ctx.beginPath(); ctx.arc( x, y, r * 0.46, 0, 7 ); ctx.fill();
		},
	};
}

