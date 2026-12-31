/* Three things move on this page, each only when someone asks: the room, the lunch line and the file check.
   Without this file the page still works: the room and the line swap between two still pictures. */
import { openRoom, place } from "./projects-room.js?v=18c04d5d";
import { PLAN, COUNT, chairs, state, spot, waits } from "./projects-lunch.js?v=18c04d5d";
const calm = matchMedia("(prefers-reduced-motion: reduce)"), upright = matchMedia("(max-width: 899px)");

/* ---- the room ---- */
{
  const hero = document.querySelector(".hero"), room = hero.querySelector(".room"), card = hero.querySelector(".card"), ai = document.getElementById("v-ai"), hush = room.querySelector(".hush"), pins = [...room.querySelectorAll(".pins .tag")], still = new URLSearchParams(location.search).get("still");
  const AI = ["ai-tools", "event-planner", "virtual-office", "atlas", "relationship-desk", "check"], sent = () => AI.includes(location.hash.slice(1)); if (sent()) ai.checked = true;   // a link to the AI tools opens the room as a plan
  const MARK = { wide: { me: [2.18, -1.55, 1.86], table: [1.42, -1.38, 0], food: [2.12, 2.95, .55], route: [1.3, -2.17, .02] }, tall: { me: [2.18, -1.55, 1.86], table: [1.42, -1.38, 0], food: [.93, 3, 1.02], route: [.3, -2.06, .02] } };
  let R = null, kind = "", W = 0, H = 0, T = 0, V = ai.checked ? 1 : 0, from = V, since = 1e9, last = 0, seen = true, paused = false, frame = 0, scale = 1, slow = 0, eye = [0, 0], aim = [0, 0], amp = 0, turn = 0;
  const LONG = 1.9, focus = () => upright.matches ? .56 : .5;
  function pinsAt() { const edge = kind === "wide" ? card.offsetLeft + card.offsetWidth : 0; for (const p of pins) { const [x, y] = place(kind, MARK[kind][p.dataset.at], W, H, focus(), eye), half = p.offsetWidth / 2 + 8; p.style.setProperty("--x", Math.min(W - half, Math.max(edge + half, x)).toFixed(1) + "px"); p.style.setProperty("--y", y.toFixed(1) + "px"); } }
  function measure() { W = room.clientWidth; H = room.clientHeight; const k = upright.matches ? "tall" : "wide", fresh = k !== kind; kind = k; if (fresh) start(); else if (R) { R.size(W, H, scale); paint(); } pinsAt(); }
  function paint() {   // the change runs through the room from front to back, and back again
    const t = Math.min(1, since / LONG), e = t * t * (3 - 2 * t), to = ai.checked ? 1 : 0; V = from + (to - from) * e;
    R.draw(T, V, to > from ? -.1 + 1.35 * e : to < from ? 1.25 - 1.35 * e : to ? 1.25 : -.1, eye);
  }
  function tick(now) {
    frame = 0; if (!R || !seen || document.hidden) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const moving = since < LONG; if (moving) since += dt; if (!paused) { T += dt; amp = Math.min(1, amp + dt * .4); }
    const drift = [Math.sin(T * .23) * .010, Math.sin(T * .17 + 1) * .004]; for (const i of [0, 1]) { const goal = paused ? eye[i] : (aim[i] + drift[i]) * amp; eye[i] += (goal - eye[i]) * Math.min(1, dt * 3.5); }
    paint(); pinsAt();
    if (dt > .024) slow++; else slow = Math.max(0, slow - .25); if (slow > 24 && scale > .6) { slow = 0; scale *= .8; R.size(W, H, scale); }
    if (!paused || moving) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame && R) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  async function start() {
    const my = ++turn; R?.close(); R = null; hero.classList.remove("live"); hush.hidden = true; if (still === null && (calm.matches || navigator.connection?.saveData)) return;
    let c = room.querySelector("canvas"); if (my > 1) { const fresh = document.createElement("canvas"); fresh.setAttribute("aria-hidden", "true"); c.replaceWith(fresh); c = fresh; }
    try {
      const r = await openRoom(c, kind, focus(), () => my === turn); if (!r || my !== turn) return; R = r; scale = Math.min(devicePixelRatio || 1, upright.matches ? 2 : 1.5); scale = Math.min(scale, Math.sqrt(2.4e6 / (W * H))); if (still !== null) scale = devicePixelRatio; R.size(W, H, scale); from = V = ai.checked ? 1 : 0; since = 1e9; T = 0; eye = [0, 0]; amp = 0; paint();
      c.addEventListener("webglcontextlost", () => { if (my === turn) { R = null; hero.classList.remove("live"); hush.hidden = true; } });
      if (still !== null) { hero.classList.add("live"); document.documentElement.dataset.ready = "1"; return; }
      requestAnimationFrame(() => { hero.classList.add("live"); hush.hidden = false; wake(); });
    } catch (err) { console.warn(err.message); }
  }
  const turnTo = () => { from = V; since = paused || !R ? 1e9 : 0; if (from === (ai.checked ? 1 : 0)) since = 1e9; if (paused && R) paint(); wake(); };
  hero.querySelector(".switch").addEventListener("change", turnTo);
  addEventListener("hashchange", () => { if (sent() && !ai.checked) { ai.checked = true; turnTo(); } });
  hush.addEventListener("click", () => { paused = !paused; hush.setAttribute("aria-pressed", paused); hush.textContent = paused ? "Play" : "Pause"; wake(); });
  if (matchMedia("(hover: hover)").matches) hero.addEventListener("pointermove", e => { aim = [(e.clientX / innerWidth - .5) * .075, (e.clientY / innerHeight - .5) * .03]; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(room);
  document.addEventListener("visibilitychange", wake); calm.addEventListener("change", start);
  new ResizeObserver(measure).observe(room);
}

/* ---- the lunch line: the still drawing for one side is walked into the still drawing for both ---- */
{
  const box = document.getElementById("lunch"), both = document.getElementById("s-both"), told = box.querySelector('[role="status"]'), NS = box.querySelector("svg").namespaceURI;
  let run = 0;
  const say = () => { told.textContent = `${(both.checked ? COUNT.both : COUNT.one).line} in line.`; };
  function play() {
    const my = ++run, svg = box.querySelector(upright.matches ? ".tall" : ".wide"), P = PLAN[svg.dataset.kind], seat = chairs(P), to = both.checked ? 1 : 0; svg.querySelector(".act")?.remove(); svg.classList.remove("acting"); say(); if (calm.matches) return;
    const act = svg.querySelector(to ? ".one" : ".both").cloneNode(true); act.setAttribute("class", "act"); svg.append(act); svg.classList.add("acting");          // a copy of the picture we are leaving
    const A = state(P, !to), B = state(P, !!to), folk = [...act.querySelectorAll("circle")], food = act.querySelector(".food"), text = act.querySelector("text"), t0 = performance.now(), ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    const full = 30, cap = s => Math.min(s, full);
    const step = now => {
      if (my !== run) return; const t = (now - t0) / 1000, pull = ease(Math.min(1, t / .8)), p = to ? pull : 1 - pull, u = Math.min(1, Math.max(0, (t - .35) / 2.6)); food.setAttribute("transform", `translate(${P.food.shut + (P.food.open - P.food.shut) * p})`);
      let red = 0; folk.forEach((c, g) => { const lag = (to ? g : COUNT.guests - g) / COUNT.guests * .3, e = ease(Math.min(1, Math.max(0, (u - lag) / .7))), s = cap(A[g]) + (cap(B[g]) - cap(A[g])) * e, [x, y] = spot(P, seat, g, s, p); c.setAttribute("cx", x); c.setAttribute("cy", y); const w = s < 0 && (waits(!to, g) || waits(!!to, g)); c.classList.toggle("w", w); red += w; });
      text.textContent = `${red} in line`;
      if (u < 1) requestAnimationFrame(step); else { act.remove(); svg.classList.remove("acting"); }
    };
    requestAnimationFrame(step);
  }
  box.querySelector(".switch").addEventListener("change", play);
}

/* ---- is this file safe to give Claude? a replay: it really reads each row, but there is no AI in it ---- */
{
  const box = document.getElementById("check"), rows = [...box.querySelectorAll("tbody tr")], words = box.querySelector(".words"), say = box.querySelector(".verdict"), go = box.querySelector("button"), FAKE = "ID 000 000 000", hold = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));
  const looksLikeId = t => /(?:^|\D)\d{3}[ -]?\d{3}[ -]?\d{3}(?!\d)/.test(t); let state = "ready", at = 0, busy = false;   // nine digits in a row, however they are spaced
  const next = (s, line, button) => { state = s; say.textContent = line; go.textContent = button; };
  function begin() { at = 0; rows.forEach(r => { r.className = ""; }); rows[2].cells[1].textContent = FAKE; words.textContent = "Waiting."; next("ready", "One row hides an ID.", "Check the file"); }
  async function read() {
    for (; at < rows.length; at++) { await hold(300); if (looksLikeId(rows[at].cells[1].textContent)) { rows[at].className = "hit"; return next("stopped", "Stopped. That’s an ID number.", "Remove it"); } rows[at].className = "ok"; }
    const names = rows.map(r => r.cells[0].textContent), text = `Please print nametags for ${names.slice(0, -1).join(", ")} and ${names.at(-1)}.`.split(" "); words.textContent = "";
    for (const w of text) { words.textContent += (words.textContent ? " " : "") + w; await hold(55); } next("drafted", "Clean. Now a person decides.", "Approve");
  }
  go.addEventListener("click", async () => { if (busy) return; busy = true; go.setAttribute("aria-disabled", "true");
    if (state === "ready") await read(); else if (state === "stopped") { rows[at].cells[1].textContent = "ID removed"; rows[at].className = ""; await read(); } else if (state === "drafted") next("approved", "Approved by you.", "Start again"); else begin();
    busy = false; go.removeAttribute("aria-disabled"); });
  go.hidden = false; begin();
}
