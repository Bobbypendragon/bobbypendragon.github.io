/* The made-up lunch, in metres: where the tables are, and the way each guest walks from the back of the line to a chair.
   No drawing in here, so the page and the still drawing (src/make.mjs) share one plan. */
export const COUNT = { guests: 96, one: { seated: 26, serving: 6, line: 63 }, both: { seated: 54, serving: 12, line: 27 } };   // from src/lunch-sim.mjs, each at its busiest minute
const grid = (xs, ys) => ys.flatMap(y => xs.map(x => [x, y]));
export const PLAN = {
  wide: { box: [-.08, -.08, 24.76, 13.1], hall: [24.6, 10], end: 12.8, door: [.5, 2.3], ring: 1.2, gap: 1.6, aisle: .75, tag: [18.6, 11.45], me: [20.2, 1.2],
    tables: grid([2.4, 5.6, 8.8, 12, 15.2, 18.4], [2.9, 6.5]), food: { w: .9, y0: 2.6, y1: 8, shut: 23.7, open: 22 }, far: 23.75,
    line: [[0, 8.7], [-.5, 9.2], [1.9, 9.2, 1], [1.4, 9.7, 1], [1.4, 11, 1], [1.9, 11.5, 1], [40, 11.5, 1]] },
  tall: { box: [-.08, -.08, 15.66, 13.75], hall: [15.5, 10.5], end: 13.4, door: [.5, 2.3], ring: 1.13, gap: 1.4, aisle: .6, tag: [3, 12.5], me: [12.4, 1.1],
    tables: grid([1.7, 4.5, 7.3, 10.1], [2.3, 5, 7.7]), food: { w: .85, y0: 2.6, y1: 8, shut: 14.65, open: 13.15 }, far: 14.75,
    line: [[0, 8.6], [0, 9.4], [-.45, 9.85], [1.9, 9.85, 1], [1.4, 10.35, 1], [1.4, 11, 1], [1.9, 11.5, 1], [14.3, 11.5, 1], [14.8, 12, 1], [14.3, 12.55, 1], [-9, 12.55, 1]] } };
const GAP = .56;
/* chairs in the order they fill: the tables nearest the food first, a little mixed */
export function chairs(P) { const all = P.tables.flatMap(([x, y], t) => [...Array(8).keys()].map(k => { const a = (k + .5) / 8 * Math.PI * 2; return { x: x + Math.cos(a) * P.ring, y: y + Math.sin(a) * P.ring, a, tx: x, d: Math.sin(t * 7.3 + k * 12.9) * .5 + .5 }; })); return all.sort((a, b) => a.d - b.d); }
/* the state of the lunch: for every guest, how far past the head of the line (minus means still waiting) */
export function state(P, both) {
  const C = both ? COUNT.both : COUNT.one, lane = P.food.y1 - P.food.y0, n = both ? 2 : 1, out = [];
  for (let g = 0; g < COUNT.guests; g++) {
    if (g < C.seated) out.push(1e3);
    else if (g < C.seated + C.serving) { const slot = Math.floor((C.seated + C.serving - 1 - g) / n); out.push(.7 + slot * (lane / (C.serving / n))); }
    else { const k = g - C.seated - C.serving; out.push(k < C.line ? -.1 - k * GAP : -.1 - C.line * GAP - (k - C.line + 1) * 1.25); } }
  return out;
}
export const waits = (both, g) => { const C = both ? COUNT.both : COUNT.one, k = g - C.seated - C.serving; return k >= 0 && k < C.line; };
/* where guest g stands when s metres past the head of the line; pull is how far the food table is off the wall, 0 to 1 */
export function spot(P, seat, g, s, pull) {
  const F = P.food, near = F.shut + (F.open - F.shut) * pull - .55, back = g >= 32 && g % 2, x = back ? near + (P.far - near) * pull : near, line = P.line.map(p => p[2] ? p : [near + p[0], p[1]]);
  const walk = (pts, d) => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay); if (d <= l) return [ax + (bx - ax) * d / l, ay + (by - ay) * d / l]; d -= l; } return pts[pts.length - 1].slice(0, 2); };
  if (s <= 0) return walk(line, -s);
  const c = seat[g], gap = c.tx + (Math.cos(c.a) > 0 ? P.gap : -P.gap); return walk([line[0], [x, F.y1 + .3], [x, F.y0 - .4], [x, P.aisle], [gap, P.aisle], [gap, c.y], [c.x, c.y]], s);
}
