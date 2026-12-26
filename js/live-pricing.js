// Pricing: why "volume matters more than price". A higher price loses some learners, so near the best price the result
// hardly moves; reaching a few more learners lifts all of it. Every number here is made up: the real workbook stays internal.
import { C, alpha, clamp, dice, lerp } from './live-kit.js?v=077244c4';

const PULL = 1.35, COST = 0.25, FIXED = 9, SEATS = 30; // how strongly price puts people off, cost per learner, cost of running it
const learners = ( price, reach ) => Math.max( 0, reach * ( 1 - PULL * ( price - 1 ) ) );
const left = ( price, reach ) => ( price - COST ) * learners( price, reach ) - FIXED;

export default ( ui ) => {
	let price = 1, reach = 15, p = 1, r = 15, intro = 0, mine = false;
	const pct = ( v ) => v === 100 ? 'as planned' : `${ v > 100 ? '+' : '\u2212' }${ Math.abs( v - 100 ) }%`;
	const slideP = ui.range( 'Price', { min: 80, max: 120, step: 1, value: 100, show: pct }, ( v ) => { price = v / 100; tell(); } );
	const slideR = ui.range( 'Learners you reach', { min: 10, max: 22, step: 1, value: 15, show: ( v ) => v === 15 ? '15, as planned' : String( v ) }, ( v ) => { reach = v; tell(); } );
	ui.onTouch = () => { mine = true; };
	const rnd = dice( 3 ), coats = Array.from( { length: SEATS }, () => [ '#E9776B', '#F0B132', '#7CC4FF', '#B79BEB', '#7AD9B0' ][ Math.floor( rnd() * 5 ) ] );
	function tell() {
		const now = left( price, reach ), was = left( 1, 15 ), times = now / was;
		ui.say( now < 0 ? 'Below the line: it costs more than it brings in.' : Math.abs( times - 1 ) < 0.18 ? 'Hardly a change. The price was already close to the best one.' : times > 1 ? `${ times.toFixed( 1 ) } times as much left over. That came from ${ Math.abs( reach - 15 ) > 0 ? 'more learners' : 'the price' }.` : 'Less left over than planned.', mine );
	}
	ui.say( 'Drag each slider and see which one matters.', false );
	return {
		frame( dt ) {
			if ( ! mine && ! ui.calm ) { // first it shows you: price up and down, then five more learners
				intro += dt;
				const t = intro, a = t < 1 ? 0 : t < 5 ? Math.sin( ( t - 1 ) / 4 * Math.PI * 2 ) : 0;
				price = 1 + 0.2 * a;
				reach = t < 5.6 ? 15 : lerp( 15, 20, clamp( ( t - 5.6 ) / 1.6 ) );
				slideP.set( Math.round( price * 100 ) );
				slideR.set( Math.round( reach ) );
				ui.say( t < 1 ? 'What\u2019s left after costs?' : t < 5.4 ? 'Price up, price down: hardly a change.' : 'Five more learners: a big one. Now you try.', false );
				if ( t > 8 ) mine = true;
			}
			const k = ui.calm ? 1 : 1 - Math.exp( - dt * 10 );
			p = lerp( p, price, k );
			r = lerp( r, reach, k );
			const { w, h, tall, ctx } = ui, x0 = tall ? 18 : 40, x1 = tall ? w - 18 : w * 0.6, y0 = tall ? 56 : 78, y1 = tall ? Math.min( h * 0.53, h - 130 ) : h - 52, top = 7.9;
			const X = ( v ) => lerp( x0, x1, ( v - 0.8 ) / 0.4 ), Y = ( v ) => lerp( y1, y0, ( v + 1.8 ) / ( top + 1.8 ) );
			ui.text( 'What\u2019s left after costs', x0, tall ? 28 : 40, tall ? 17 : 22, C.white, 800 );
			// even: the line it has to stay above
			ui.line( [ [ x0, Y( 0 ) ], [ x1, Y( 0 ) ] ], alpha( C.red, 0.8 ), 1.5, [ 6, 6 ] );
			ui.text( 'Breaks even', x1, Y( 0 ) + 18, 12.5, C.red, 700, 'right' );
			const curve = ( q ) => Array.from( { length: 61 }, ( _, i ) => { const v = 0.8 + i / 150; return [ X( v ), Y( left( v, q ) ) ]; } );
			ui.line( curve( 15 ), alpha( C.soft, 0.55 ), 2, [ 3, 6 ] );
			const c = curve( r ), g = ctx.createLinearGradient( 0, y0, 0, Y( 0 ) );
			g.addColorStop( 0, alpha( C.mint, 0.42 ) );
			g.addColorStop( 1, alpha( C.mint, 0.04 ) );
			ui.poly( [ [ x0, Y( 0 ) ], ...c.map( ( q ) => [ q[ 0 ], Math.min( q[ 1 ], Y( 0 ) ) ] ), [ x1, Y( 0 ) ] ], g );
			ui.line( c, C.mint, 4 );
			const bx = X( p ), v = left( p, r ), by = Y( v );
			ui.line( [ [ bx, Y( 0 ) ], [ bx, by ] ], alpha( C.white, 0.6 ), 2 );
			ui.glow( bx, by, 34, C.amber, 0.6 );
			ui.disc( bx, by, 12, C.amber, C.night, 3 );
			ui.text( 'Lower price', x0, y1 + 22, 12.5, C.soft, 700 );
			ui.text( 'Higher price', x1, y1 + 22, 12.5, C.soft, 700, 'right' );
			if ( Math.abs( r - 15 ) > 0.6 ) ui.text( 'as planned', X( 0.82 ), Y( left( 0.82, 15 ) ) + ( r > 15 ? 18 : - 10 ), 12.5, C.soft, 700 );
			// the classroom: who signs up at this price
			const n = learners( p, r ), rx = tall ? 18 : w * 0.66, rw = tall ? w - 36 : w * 0.34 - 40, ry = tall ? Math.max( h * 0.7, Math.min( h * 0.53, h - 130 ) + 54 ) : 78, rh = tall ? h - ry - 14 : h - ry - 52, cols = tall ? 10 : 6, rows = SEATS / cols;
			ui.text( `${ Math.round( n ) } learners sign up`, rx, ry - ( tall ? 14 : 38 ), tall ? 15 : 17, C.white, 800 );
			ui.box( rx, ry, rw, rh, C.slab );
			for ( let i = 0; i < SEATS; i ++ ) {
				const sx = rx + rw * ( ( i % cols ) + 0.5 ) / cols, sy = ry + rh * ( Math.floor( i / cols ) + 0.78 ) / rows, on = clamp( n - i ), q = Math.min( rw / cols, rh / rows ) * 0.22;
				ui.box( sx - q * 1.1, sy - q * 0.2, q * 2.2, q * 0.7, '#33457F' );
				if ( on > 0.03 ) { ctx.globalAlpha = on; ui.person( sx, sy - ( 1 - on ) * 16, q, coats[ i ] ); ctx.globalAlpha = 1; }
			}
			return ! mine || Math.abs( p - price ) > 0.0005 || Math.abs( r - reach ) > 0.01;
		},
	};
};
