// The Relationship Desk: a small team's partners and donors as stars. Months pass, and a star fades when nobody has been in
// touch for longer than usual. The desk's rule picks who to call next; the visitor makes the call. Everyone here is invented.
import { C, alpha, clamp, dice, ease, lerp } from './live-kit.js?v=077244c4';

const WHO = [ // name, kind, where (angle in turns, distance), usual months between talks, months since the last one
	[ 'Northshore Trust', 'Donor', 0.03, 0.8, 6, 3 ], [ 'Harbourline Transit', 'Partner', 0.14, 0.86, 3, 2 ], [ 'Urban Water Lab', 'Program', 0.25, 0.8, 4, 0 ],
	[ 'Marlow Instruments', 'Partner', 0.36, 0.86, 6, 1 ], [ 'Elm City Works', 'Partner', 0.47, 0.8, 8, 6 ], [ 'Lakeside Alumni', 'Donor', 0.6, 0.86, 4, 2 ],
	[ 'Greywater Analytics', 'Partner', 0.73, 0.82, 5, 0 ], [ 'Coastal Planning', 'Program', 0.88, 0.86, 8, 3 ],
];
const YEAR = 12, MONTH = 3; // seconds a month

export default ( ui ) => {
	let stars = [], month = 0, over = false, calls = 0, quietest = null;
	const rnd = dice( 5 ), sky = Array.from( { length: 150 }, () => [ rnd(), rnd(), 0.4 + rnd() * 1.1, rnd() * 7 ] );
	const pins = document.createElement( 'div' );
	pins.className = 'live-pins';
	ui.stage.append( pins );
	const main = ui.button( 'Call them', () => { if ( over ) reset(); else if ( quietest ) call( quietest ); }, { main: true } );
	const step = ui.button( 'Next month', () => { month = Math.min( YEAR, Math.floor( month + 1 ) ); } );
	const tips = WHO.map( ( w ) => ui.button( w[ 0 ], () => call( stars.find( ( s ) => s.name === w[ 0 ] ) ), { parent: pins } ) );
	const late = ( s ) => ( month - s.last ) / s.every; // 1 is on time
	function reset() {
		stars = WHO.map( ( [ name, kind, a, r, every, since ] ) => ( { name, kind, a, r, every, last: - since, shown: 1, spark: 9 } ) );
		month = calls = 0;
		over = false;
		main.textContent = 'Call them';
		ui.say( 'A year is passing. Stars fade when nobody calls.', false );
		ui.wake();
	}
	function call( s ) {
		if ( over ) return;
		s.last = month;
		s.spark = 0;
		calls ++;
		ui.wake();
	}
	reset();
	const place = ( s ) => { const a = ( s.a - 0.25 ) * Math.PI * 2, cx = ui.w / 2, cy = ui.h * 0.52; return [ cx + Math.cos( a ) * s.r * ( ui.w / 2 - ( ui.tall ? 34 : 90 ) ), cy + Math.sin( a ) * s.r * ( ui.h / 2 - ( ui.tall ? 34 : 40 ) ) ]; };
	const star = ( x, y, r, colour ) => { const { ctx } = ui; ctx.beginPath(); for ( let i = 0; i < 8; i ++ ) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.3 : r; ctx.lineTo( x + Math.cos( a ) * q, y + Math.sin( a ) * q ); } ctx.closePath(); ctx.fillStyle = colour; ctx.fill(); };
	return {
		layout() { stars.forEach( ( s, i ) => { const [ x, y ] = place( s ); tips[ i ].style.transform = `translate(${ x.toFixed( 1 ) }px, ${ y.toFixed( 1 ) }px) translate(-50%, -22px)`; } ); },
		frame( dt ) {
			step.hidden = ! ui.calm;
			if ( ! over && ! ui.calm ) month = Math.min( YEAR, month + dt / MONTH );
			const { w, h } = ui, cx = w / 2, cy = h * 0.52;
			for ( const [ x, y, r, p ] of sky ) ui.disc( x * w, y * h, r, alpha( C.pale, 0.25 + 0.2 * Math.sin( ui.t * 1.3 + p ) ) );
			quietest = stars.reduce( ( a, s ) => late( s ) > late( a ) ? s : a );
			let bright = 0;
			for ( const s of stars ) {
				const l = late( s ), to = clamp( 1.55 - l * 0.55, 0.12, 1 ), quiet = l > 1.6;
				s.shown = ui.calm ? to : lerp( s.shown, to, 1 - Math.exp( - dt * 4 ) );
				s.spark += dt * 1.8;
				if ( ! quiet ) bright ++;
				const [ x, y ] = place( s ), k = s.shown;
				ui.line( [ [ cx, cy ], [ x, y ] ], alpha( quiet ? C.red : C.sky, 0.12 + 0.6 * k ), 1 + 1.4 * k, quiet ? [ 4, 6 ] : [] );
				if ( s.spark < 1 ) { const e = ease( s.spark ); ui.glow( lerp( cx, x, e ), lerp( cy, y, e ), 22, C.amber, 0.9 ); }
				ui.glow( x, y, 34 * k + 6, s.kind === 'Donor' ? C.amber : C.sky, 0.55 * k );
				star( x, y, 7 + 10 * k + ( s.spark > 1 && s.spark < 1.6 ? 6 : 0 ), alpha( s.kind === 'Donor' ? '#FFD983' : s.kind === 'Program' ? '#A9E5C5' : '#CFE8FF', 0.25 + 0.75 * k ) );
				if ( s === quietest && l > 1 && ! over ) ui.disc( x, y, 23 + 2.5 * Math.sin( ui.t * 5 ), null, quiet ? C.red : C.amber, 2.5 );
				const below = y < cy + 10 ? - 1 : 1, ty = below < 0 && y > 54 ? y - 27 : y + 38;
				ui.text( s.name, clamp( x, ui.tall ? 62 : 80, w - ( ui.tall ? 62 : 80 ) ), ty, ui.tall ? 12 : 13, alpha( quiet ? C.red : C.pale, 0.55 + 0.45 * k ), 700, 'center' );
			}
			ui.glow( cx, cy, 60, C.amber, 0.5 );
			star( cx, cy, 21, C.amber );
			ui.text( 'Your team', cx, cy + 40, 13, C.white, 700, 'center' );
			ui.text( month < 1 ? 'This month' : `Month ${ Math.min( YEAR, Math.floor( month ) ) }`, 16, 30, ui.tall ? 18 : 22, C.white, 800 );
			ui.text( `${ bright } of ${ stars.length } in touch`, 16, 50, 13, bright > 5 ? C.mint : C.red, 700 );
			if ( ! over ) {
				const gap = Math.floor( month - quietest.last );
				main.disabled = late( quietest ) <= 1;
				if ( late( quietest ) > 1 ) ui.say( `Call ${ quietest.name }: quiet for ${ gap } ${ gap === 1 ? 'month' : 'months' }, usually every ${ quietest.every }.`, false );
				if ( month >= YEAR ) {
					over = true;
					main.disabled = false;
					main.textContent = 'Start the year again';
					ui.say( calls ? `A year later, ${ bright } of ${ stars.length } are still in touch. The desk kept count; you made the calls.` : 'Nobody called, so the sky went dark. The desk is there to notice first.' );
				}
			}
			return ! over || stars.some( ( s ) => s.spark < 2 );
		},
	};
};
