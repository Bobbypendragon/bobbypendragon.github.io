// Virtual Office: one job's trip through the office. A note goes past Rex, who blacks out what no AI should see, to the cat
// who does that work, and comes back as a draft that waits for a person. A made-up example each time; no live AI.
import { C, alpha, clamp, ease, lerp, pop } from './live-kit.js?v=f3514b8a';

const JOBS = {
	cards: { chip: 'Food cards', cat: 'Coco', note: [ 'Lunch for 35', 'Menu attached' ], secret: 'Guest ID numbers', out: 'Food cards', lines: [ 'Cheese: vegetarian', 'BBQ chicken: meat', 'Garden: vegetarian' ], fur: '#FBF3E6', patch: '#E8822E', dark: '#4A342A', hat: C.red },
	receipts: { chip: 'Lunch receipts', cat: 'Nickel', note: [ '3 lunch receipts', 'Please claim' ], secret: 'Card number', out: 'Expense claim', lines: [ 'Receipts: 3 of 3', 'Tax: checked', 'Total: added up' ], fur: '#9AA6BA', patch: '#76839B', dark: '#76839B', hat: '#1F8A8A' },
	notes: { chip: 'Meeting notes', cat: 'Mimi', note: [ 'Notes from today', 'Who does what?' ], secret: 'A health detail', out: 'To-do list', lines: [ 'Book the room', 'Send the invite', 'Order lunch' ], fur: '#4A4458', patch: '#5C5570', dark: '#37324A', hat: C.amber },
};
const T = { rex: 1.1, scan: 2.6, cat: 3.7, typed: 6.2, back: 7.3 };

export default ( ui ) => {
	let job = 'cards', t = 0, state = 'run', since = 0;
	const pick = ui.choice( 'Give the office a job', Object.entries( JOBS ).map( ( [ k, j ] ) => [ k, j.chip ] ), job, ( k ) => { job = k; again(); } );
	const yes = ui.button( 'Approve it', () => { if ( state === 'sent' ) again(); else { state = 'sent'; since = 0; ui.say( 'Sent, by you. Claude drafts, and a person decides.' ); } }, { main: true } );
	function again() { t = 0; state = 'run'; ui.say( 'Your note is on its way.', false ); ui.wake(); }
	again();

	// everyone in the picture can be clicked: the job goes straight to them
	let places = [];
	const near = ( e ) => { const r = ui.stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return places.findIndex( ( [ a, b, s ] ) => Math.abs( x - a ) < s && Math.abs( y - b ) < s * 1.25 ); };
	const canvas = ui.ctx.canvas;
	canvas.addEventListener( 'pointermove', ( e ) => { canvas.style.cursor = near( e ) < 0 ? '' : 'pointer'; } );
	canvas.addEventListener( 'click', ( e ) => {
		const i = near( e );
		if ( i < 0 ) return;
		ui.touch();
		state = 'run';
		t = [ 0, T.rex, T.scan + 0.6, T.typed + 0.6 ][ i ];
		ui.say( [ 'Your note is on its way.', 'Rex blacks out what no AI should see.', `${ JOBS[ job ].cat } does this kind of work.`, 'It comes back to you as a draft.' ][ i ], false );
	} );

	const { ctx } = ui, path = ( d ) => new Path2D( d );
	const EAR = path( 'M-46 -52 L-40 -98 L-8 -74 Z M46 -52 L40 -98 L8 -74 Z' ), IN = path( 'M-37 -66 L-34 -86 L-19 -74 Z M37 -66 L34 -86 L19 -74 Z' ), BODY = path( 'M-52 60 C-52 -30 52 -30 52 60 Z' ), MOUTH = path( 'M0 -16 C-1 -9 -9 -9 -10 -13 M0 -16 C1 -9 9 -9 10 -13' ), NOSE = path( 'M-5 -22 H5 L0 -16 Z' );
	function cat( x, y, s, j, busy ) {
		ctx.save();
		ctx.translate( x, y + ( busy ? Math.sin( ui.t * 16 ) * 0.8 : 0 ) );
		ctx.scale( s, s );
		ctx.fillStyle = j.patch; ctx.fill( BODY );
		ctx.fillStyle = j.dark; ctx.fill( EAR );
		ctx.fillStyle = '#F2B8B0'; ctx.fill( IN );
		ctx.fillStyle = j.fur; ctx.beginPath(); ctx.ellipse( 0, - 36, 57, 47, 0, 0, 7 ); ctx.fill();
		ctx.save(); ctx.clip(); ctx.fillStyle = j.patch; ctx.beginPath(); ctx.ellipse( 44, - 74, 40, 36, 0, 0, 7 ); ctx.fill(); ctx.fillStyle = j.dark; ctx.beginPath(); ctx.ellipse( - 46, - 78, 38, 32, 0, 0, 7 ); ctx.fill(); ctx.restore();
		const blink = ( ui.t + s ) % 3.7 < 0.12 ? 0.12 : 1, look = busy ? 3 : 0;
		for ( const e of [ - 21, 21 ] ) {
			ctx.fillStyle = '#13233D'; ctx.beginPath(); ctx.ellipse( e, - 31 + look, 8.5, 10.5 * blink, 0, 0, 7 ); ctx.fill();
			if ( blink === 1 ) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc( e + 3, - 35 + look, 3, 0, 7 ); ctx.fill(); }
			ctx.fillStyle = 'rgba(240,120,110,.4)'; ctx.beginPath(); ctx.ellipse( e * 1.75, - 15, 8, 5, 0, 0, 7 ); ctx.fill();
		}
		ctx.fillStyle = '#E58C84'; ctx.fill( NOSE );
		ctx.strokeStyle = '#13233D'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.stroke( MOUTH );
		if ( j === JOBS.cards ) { ctx.fillStyle = j.hat; ctx.beginPath(); ctx.moveTo( - 18, - 80 ); ctx.lineTo( 0, - 128 ); ctx.lineTo( 18, - 80 ); ctx.fill(); ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc( 0, - 128, 6, 0, 7 ); ctx.fill(); }
		else { ctx.fillStyle = j.hat; ctx.beginPath(); ctx.ellipse( 0, - 66, 50, 12, 0, Math.PI, 0 ); ctx.lineTo( 50, - 58 ); ctx.quadraticCurveTo( 0, - 78, - 50, - 58 ); ctx.fill(); }
		ctx.restore();
	}
	function rex( x, y, s, stop ) {
		ctx.save();
		ctx.translate( x, y );
		ctx.scale( s, s );
		const puff = ( px, py, r, c = '#FFFDF8' ) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc( px, py, r, 0, 7 ); ctx.fill(); };
		puff( 0, 26, 46, '#EFE9DE' ); puff( - 26, 8, 24, '#F7F2E9' ); puff( 26, 8, 24, '#F7F2E9' );
		ctx.fillStyle = '#F7F2E9';
		for ( const d of [ - 1, 1 ] ) { ctx.beginPath(); ctx.moveTo( d * 14, - 66 ); ctx.lineTo( d * 40, - 98 - ( stop ? 6 : 0 ) ); ctx.lineTo( d * 48, - 50 ); ctx.fill(); }
		for ( const [ a, b, r ] of [ [ 0, - 38, 44 ], [ - 34, - 26, 20 ], [ 34, - 26, 20 ], [ 0, - 70, 22 ] ] ) puff( a, b, r );
		const blink = ui.t % 4.3 < 0.12 ? 0.12 : 1;
		for ( const e of [ - 17, 17 ] ) { ctx.fillStyle = '#13233D'; ctx.beginPath(); ctx.ellipse( e, - 42, 7, 8.5 * blink, 0, 0, 7 ); ctx.fill(); puff( e + 2.5, - 45, 2.4, '#fff' ); }
		ctx.fillStyle = '#13233D'; ctx.beginPath(); ctx.ellipse( 0, - 27, 7, 5, 0, 0, 7 ); ctx.fill();
		ctx.strokeStyle = '#13233D'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo( 0, - 22 ); ctx.quadraticCurveTo( - 1, - 13, - 10, - 15 ); ctx.moveTo( 0, - 22 ); ctx.quadraticCurveTo( 1, - 13, 10, - 15 ); ctx.stroke();
		ctx.fillStyle = C.amber; ctx.beginPath(); for ( let i = 0; i < 10; i ++ ) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 6 : 14; ctx.lineTo( Math.cos( a ) * r, 26 + Math.sin( a ) * r ); } ctx.fill();
		ctx.restore();
	}
	function you( x, y, s, hand ) { // a visitor, seen from behind the desk: nobody in particular
		ctx.save();
		ctx.translate( x, y );
		ctx.scale( s, s );
		ctx.fillStyle = C.sky; ctx.fill( path( 'M-54 74 C-58 6 -34 -6 0 -6 C34 -6 58 6 54 74 Z' ) );
		ctx.fillStyle = '#E3B78E'; ctx.fillRect( - 11, - 20, 22, 22 );
		ctx.beginPath(); ctx.ellipse( 0, - 44, 27, 31, 0, 0, 7 ); ctx.fill();
		ctx.fillStyle = '#2E2430'; ctx.fill( path( 'M-30 -42 C-36 -86 34 -90 31 -42 C24 -60 6 -62 -8 -60 C-20 -58 -26 -52 -30 -42 Z' ) );
		const blink = ( ui.t + 1.3 ) % 4.1 < 0.12 ? 0.12 : 1;
		for ( const e of [ - 10, 10 ] ) { ctx.fillStyle = '#13233D'; ctx.beginPath(); ctx.ellipse( e, - 42, 3.4, 4.4 * blink, 0, 0, 7 ); ctx.fill(); }
		ctx.strokeStyle = '#13233D'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.stroke( path( 'M-7 -29 Q0 -23 7 -29' ) );
		ctx.strokeStyle = C.sky; ctx.lineWidth = 17; ctx.stroke( path( hand ? 'M42 22 Q66 26 70 2' : 'M42 22 Q58 44 44 66' ) );
		ctx.fillStyle = '#E3B78E'; ctx.beginPath(); ctx.arc( hand ? 71 : 43, hand ? - 6 : 72, 10, 0, 7 ); ctx.fill();
		ctx.restore();
	}
	function sheet( x, y, w, h, tilt, fill, draw ) {
		ctx.save();
		ctx.translate( x, y );
		ctx.rotate( tilt );
		ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect( - w / 2 + 4, - h / 2 + 6, w, h );
		ctx.fillStyle = fill; ctx.fillRect( - w / 2, - h / 2, w, h );
		draw( - w / 2, - h / 2 );
		ctx.restore();
	}
	return {
		frame( dt ) {
			if ( ui.calm ) t = Math.max( t, T.back + 1 );
			t += dt;
			since += dt;
			const j = JOBS[ job ], { w, h, tall } = ui, k = tall ? Math.min( 1.08, w / 372 ) : Math.min( 1.5, w / 860, h / 372 );
			// the four places the job visits
			const P = tall ? { you: [ w * 0.24, h * 0.21 ], rex: [ w * 0.72, h * 0.305 ], cat: [ w * 0.28, h * 0.655 ], back: [ w * 0.72, h * 0.72 ] }
				: { you: [ w * 0.115, h * 0.5 ], rex: [ w * 0.355, h * 0.53 ], cat: [ w * 0.61, h * 0.54 ], back: [ w * 0.865, h * 0.46 ] };
			places = [ P.you, P.rex, P.cat, P.back ].map( ( [ x, y ] ) => [ x, y, tall ? w * 0.2 : w * 0.11 ] );
			// the floor and the way between them
			if ( ! tall ) ui.box( 0, h * 0.74, w, h * 0.26, '#111D46' );
			you( P.you[ 0 ], P.you[ 1 ] + ( tall ? 6 : 14 ), ( tall ? 0.72 : 1 ) * k, t < 0.6 );
			ui.text( t < T.rex ? 'You ask' : 'You', P.you[ 0 ], P.you[ 1 ] + ( tall ? 74 : 118 ) * k, 13, C.white, 700, 'center' );
			const way = [ P.you, P.rex, P.cat, P.back ], low = tall ? 0 : h * 0.12;
			for ( let i = 0; i < 3; i ++ ) {
				const on = t > [ 0, T.scan, T.typed ][ i ], a = way[ i ], b = way[ i + 1 ], n = 14;
				for ( let q = 2; q < n - 1; q ++ ) { const f = q / n, m = Math.sin( f * Math.PI ) * ( tall ? 0 : 26 ); ui.disc( lerp( a[ 0 ], b[ 0 ], f ), lerp( a[ 1 ], b[ 1 ], f ) + low + m, 2.2, alpha( on ? C.amber : C.edge, on ? 0.4 + 0.6 * clamp( Math.sin( f * 9 - ui.t * 7 ) ) : 0.6 ) ); }
			}
			const stop = t > T.rex && t < T.scan;
			const rs = tall ? 0.78 * k : 1.02 * k, cs = tall ? 0.82 * k : 1.05 * k, rx = P.rex, ct = P.cat;
			rex( rx[ 0 ], rx[ 1 ] + ( tall ? 0 : 14 ), rs, stop );
			const said = t > T.rex + 0.9 && t < T.scan + 0.3;
			if ( ! ( tall && said ) ) ui.text( 'Rex checks it', rx[ 0 ], rx[ 1 ] + ( tall ? 84 : 118 ) * k, 13, t > T.rex ? C.white : C.soft, 700, 'center' );
			const busy = t > T.cat && t < T.typed;
			cat( ct[ 0 ], ct[ 1 ], cs, j, busy );
			// the desk hides the cat's lap; the screen shows it working
			const dw = 190 * cs, dy = ct[ 1 ] + 26 * cs;
			ui.box( ct[ 0 ] - dw / 2, dy, dw, 15 * cs, '#B9754A' );
			ui.box( ct[ 0 ] - dw / 2 + 9 * cs, dy + 15 * cs, dw - 18 * cs, 48 * cs, '#8D4F2B' );
			for ( const d of [ - 1, 1 ] ) { ctx.fillStyle = j.fur; ctx.beginPath(); ctx.ellipse( ct[ 0 ] + d * 22 * cs, dy - 1 + ( busy ? Math.sin( ui.t * 22 + d ) * 3 : 0 ), 11 * cs, 8 * cs, 0, 0, 7 ); ctx.fill(); }
			ui.text( `${ j.cat } drafts it`, ct[ 0 ], dy + ( tall ? 82 : 92 ) * cs, 13, t > T.cat ? C.white : C.soft, 700, 'center' );
			if ( busy ) { const b = [ ct[ 0 ] + 74 * cs, ct[ 1 ] - 92 * cs ]; ui.box( b[ 0 ] - 26, b[ 1 ] - 15, 60, 28, C.white, null, 1, 14 ); for ( let q = 0; q < 3; q ++ ) ui.disc( b[ 0 ] - 9 + q * 13, b[ 1 ] - 1 - 3 * Math.max( 0, Math.sin( ui.t * 9 - q ) ), 3.4, '#24356F' ); }
			// the note, travelling
			const nw = ( tall ? 138 : 168 ) * k, nh = ( tall ? 92 : 108 ) * k, f1 = ease( ( t - 0.25 ) / ( T.rex - 0.25 ) ), f2 = ease( ( t - T.scan ) / ( T.cat - T.scan ) );
			if ( t < T.cat + 0.1 ) {
				const above = - ( tall ? 6 : 30 ) * k, stopAt = [ rx[ 0 ], rx[ 1 ] + ( tall ? 22 : 40 ) * k ];
				const p = t < T.scan ? [ lerp( P.you[ 0 ], stopAt[ 0 ], f1 ), lerp( P.you[ 1 ], stopAt[ 1 ], f1 ) + above * Math.sin( f1 * Math.PI ) * 3 ] : [ lerp( stopAt[ 0 ], ct[ 0 ], f2 ), lerp( stopAt[ 1 ], dy, f2 ) + above * Math.sin( f2 * Math.PI ) * 3 ];
				const s = 1 - 0.45 * f2, scan = clamp( ( t - T.rex - 0.2 ) / 0.9 );
				ctx.globalAlpha = 1 - clamp( ( t - T.cat + 0.15 ) * 6 );
				sheet( p[ 0 ], p[ 1 ], nw * s, nh * s, 0.05 * Math.sin( t * 3 ), '#FFF0B8', ( x, y ) => {
					const q = 13.5 * k * s, g = 23 * k * s;
					ui.text( j.note[ 0 ], x + 12 * s, y + g * 1.05, q * 1.08, C.ink, 800 );
					ui.text( j.note[ 1 ], x + 12 * s, y + g * 2.05, q, C.ink, 600 );
					ui.text( j.secret, x + 12 * s, y + g * 3.3, q, '#A8332A', 700 );
					if ( scan > 0 ) ctx.fillStyle = C.ink, ctx.fillRect( x + 9 * s, y + g * 2.62, ( nw * s - 18 * s ) * ease( scan ), g );
				} );
				ctx.globalAlpha = 1;
				if ( stop && scan > 0 && scan < 1 ) ui.box( p[ 0 ] - nw / 2, p[ 1 ] - nh / 2 + nh * scan, nw, 3, C.sky );
				if ( said ) { const b = pop( ( t - T.rex - 0.9 ) * 4 ), by = rx[ 1 ] + ( tall ? 78 : - 128 ) * k; ui.box( rx[ 0 ] - 74 * b, by, 148 * b, 30, C.amber ); if ( b > 0.9 ) ui.text( 'AI never sees that', rx[ 0 ], by + 20, 13, C.ink, 700, 'center' ); }
			}
			// the draft
			const f3 = ease( ( t - T.typed ) / ( T.back - T.typed ) );
			if ( f3 > 0 ) {
				const bw = ( tall ? 166 : 190 ) * k, bh = ( tall ? 176 : 214 ) * k, up = state === 'sent' ? ease( since / 0.9 - 0.7 ) * 30 : 0, s = 0.5 + 0.5 * f3;
				sheet( lerp( ct[ 0 ], P.back[ 0 ], f3 ), lerp( dy, P.back[ 1 ], f3 ) - up - 20 * Math.sin( f3 * Math.PI ), bw * s, bh * s, 0.02, C.white, ( x, y ) => {
					const g = 25 * k * s;
					ui.text( state === 'sent' ? 'Sent' : 'Draft', x + 13 * s, y + g, 13 * k * s, state === 'sent' ? '#1E7A45' : '#875400', 800 );
					ui.text( j.out, x + 13 * s, y + g * 1.95, 17 * k * s, C.ink, 800 );
					j.lines.forEach( ( l, i ) => { ctx.globalAlpha = clamp( ( t - T.back + 0.4 ) * 3 - i * 0.6 ); ui.text( l, x + 13 * s, y + g * ( 3.05 + i * 0.95 ), 13 * k * s, C.ink, 600 ); ctx.globalAlpha = 1; } );
					if ( state === 'sent' ) { const b = pop( since * 3.4 ); ctx.save(); ctx.translate( x + bw * 0.62, y + bh * 0.83 ); ctx.rotate( - 0.14 ); ctx.scale( b, b ); ui.box( - 62 * k, - 17 * k, 124 * k, 34 * k, '#1E7A45' ); ui.text( 'You approved', 0, 5 * k, 14 * k, C.white, 800, 'center' ); ctx.restore(); }
				} );
				if ( f3 >= 1 && state === 'run' ) { state = 'wait'; ui.say( `${ j.cat }\u2019s draft is ready. Nothing goes out until you say so.` ); }
				ui.text( state === 'sent' ? 'Done' : 'You decide', P.back[ 0 ], P.back[ 1 ] + ( tall ? 112 : 140 ) * k, 13, C.white, 700, 'center' );
			}
			yes.disabled = state === 'run';
			yes.textContent = state === 'sent' ? 'Send it round again' : 'Approve it';
			return true;
		},
	};
};
