// Event operations: the 210 meals of a three-day workshop, one plate each, and the seven changes made on the evening the
// dietary needs arrived. The changes are the real ones; which guest gets which plate, and the colours, are made up.
import { C, alpha, clamp, dice, ease, pop } from './live-kit.js?v=f916ff1c';

const TRAYS = [ 'Day 1 breakfast', 'Day 1 lunch', 'Day 2 breakfast', 'Day 2 lunch', 'Day 3 breakfast', 'Day 3 lunch' ];
const CHANGES = [
	'The plan before the dietary needs arrived: 210 meals.', 'No eggs anywhere, and one gluten-free guest.', 'Mexican twice on day 1? Fixed.', 'Boxes or a buffet? Either way, hot food stays hot.',
	'Nuts and halal, marked on every plate that needs it.', 'Vegan meals, packed on their own.', 'One dish can\u2019t be made gluten-free. Dropped.', 'And coffee.',
];
const FOOD = [ '#C9552F', '#C9552F', '#D9A441', '#7FA85A', '#C98A52', '#B7607A' ], SWAP = { 0: '#D9A441', 5: '#4F9AA5' };

export default ( ui ) => {
	const rnd = dice( 9 ), GF = 17, pick = ( n, not ) => { const s = new Set(); while ( s.size < n ) { const i = Math.floor( rnd() * 35 ); if ( ! not.has( i ) ) s.add( i ); } return s; };
	const vegan = pick( 4, new Set( [ GF ] ) ), marked = pick( 6, new Set( [ GF, ...vegan ] ) );
	let at = 0, since = 9, auto = true;
	const show = ( k ) => { at = k; since = 0; ui.say( CHANGES[ k ], ! auto ); prev.disabled = k === 0; more.textContent = k === 7 ? 'Start again' : 'Next change'; ui.wake(); };
	const prev = ui.button( 'Back', () => { auto = false; show( Math.max( 0, at - 1 ) ); } );
	const more = ui.button( 'Next change', () => { auto = false; show( ( at + 1 ) % 8 ); }, { main: true } );
	show( 0 );
	since = 0;
	return {
		frame( dt ) {
			since += dt;
			if ( ui.calm ) { since = 9; auto = false; }
			if ( auto && since > ( at ? 2.6 : 2.2 ) ) { if ( at < 7 ) show( at + 1 ); else auto = false; }
			const { w, h, tall, ctx } = ui, cols = tall ? 2 : 3, rows = 6 / cols, pad = tall ? 12 : 26, top = tall ? 58 : 70, gap = tall ? 12 : 20;
			const tw = ( w - pad * 2 - gap * ( cols - 1 ) ) / cols, th = ( h - top - pad - gap * ( rows - 1 ) ) / rows, head = tall ? 20 : 24;
			// how far a plate has turned over since the last change: a wave across the table
			const turn = ( n ) => clamp( since * 2.4 - n * 0.006 - ( n % 35 ) * 0.022 );
			TRAYS.forEach( ( name, t ) => {
				const x = pad + ( t % cols ) * ( tw + gap ), y = top + Math.floor( t / cols ) * ( th + gap );
				ui.box( x, y, tw, th, '#4A2A1C' );
				ui.box( x, y, tw, head, '#5C3725' );
				ui.text( name, x + 9, y + head - ( tall ? 6 : 7 ), 12.5, '#F6E3CC', 700 );
				const n = 7, m = 5, r = Math.min( ( tw - 12 ) / n, ( th - head - 8 ) / m ) / 2, x0 = x + tw / 2 - r * n + r, y0 = y + head + ( th - head ) / 2 - r * m + r;
				const hot = t % 2 === 1 && at >= 3;
				if ( hot ) ui.glow( x + tw / 2, y + th * 0.6, tw * 0.55, '#FF9A3D', 0.16 + 0.05 * Math.sin( ui.t * 4 + t ) );
				for ( let i = 0; i < 35; i ++ ) {
					const k = turn( t * 35 + i ), seen = k < 0.5 ? Math.max( 0, at - 1 ) : at, squash = Math.abs( Math.cos( k * Math.PI ) ), changes = affects( at, t, i );
					const px = x0 + ( i % n ) * r * 2, py = y0 + Math.floor( i / n ) * r * 2, sx = changes && k < 1 ? Math.max( 0.08, squash ) : 1;
					ctx.save();
					ctx.translate( px, py );
					ctx.scale( sx, 1 );
					plate( r * 0.86, t, i, seen );
					ctx.restore();
				}
				if ( at === 7 ) { const c = pop( clamp( since * 2 - t * 0.12 ) ), cx = x + tw - 17, cy = y + head / 2; ctx.save(); ctx.translate( cx, cy ); ctx.scale( c, c ); ui.box( - 8, - 6, 14, 12, C.white, null, 1, 3 ); ui.disc( 8, 0, 4, null, C.white, 2.4 ); ui.box( - 6, - 4, 10, 3, '#5A3A28' ); ctx.restore(); }
			} );
			ui.text( at === 7 ? '210 meals, within budget' : at ? `Change ${ at } of 7` : '210 meals for 35 guests', pad, tall ? 25 : 34, tall ? 18 : 24, C.white, 800 );
			for ( let i = 0; i < 7; i ++ ) ui.box( pad + i * ( tall ? 26 : 34 ), tall ? 36 : 47, tall ? 21 : 28, 5, i < at ? C.amber : C.edge );
			return auto || since < 2.5;
		},
	};
	function affects( k, t, i ) {
		return k === 1 ? t % 2 === 0 || i === GF : k === 2 ? t === 0 : k === 3 ? false : k === 4 ? marked.has( i ) : k === 5 ? vegan.has( i ) : k === 6 ? t === 5 : false;
	}
	function plate( r, t, i, k ) {
		const own = k >= 5 && vegan.has( i ), food = t === 0 && k >= 2 ? SWAP[ 0 ] : t === 5 && k >= 6 ? SWAP[ 5 ] : FOOD[ t ];
		if ( own ) ui.box( - r, - r, r * 2, r * 2, '#2E7D4F', null, 1, r * 0.25 ); else ui.disc( 0, 0, r, '#FBF6EA' );
		ui.disc( 0, 0, r * 0.7, own ? '#8CCB74' : food );
		ui.disc( - r * 0.25, r * 0.22, r * 0.24, own ? '#D9F0C4' : alpha( '#FFFFFF', 0.28 ) );
		if ( t % 2 === 0 && ! own ) { if ( k < 1 ) { ui.disc( r * 0.14, - r * 0.14, r * 0.4, C.white ); ui.disc( r * 0.14, - r * 0.14, r * 0.2, '#F5B417' ); } else { ui.disc( r * 0.2, - r * 0.16, r * 0.22, '#D8436B' ); ui.disc( - r * 0.16, - r * 0.26, r * 0.18, '#6C4FA3' ); } }
		if ( k >= 1 && i === GF ) ui.disc( 0, 0, r * 0.9, null, '#2478E0', Math.max( 2.4, r * 0.3 ) );
		if ( k >= 4 && marked.has( i ) ) ui.poly( [ [ r * 0.2, - r ], [ r * 1.02, - r * 0.72 ], [ r * 0.2, - r * 0.42 ] ], i % 2 ? C.amber : C.red );
	}
};
