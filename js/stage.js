/* Ties the page to the lights: the section in view picks the scene, buttons change it. */
import {lights} from './stage-lights.js?v=c17414c9'; import {build} from './stage-scenes.js?v=c17414c9';
const canvas=document.querySelector('.stage'), root=document.documentElement, calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const parts=[...document.querySelectorAll('[data-scene]')], rail=[...document.querySelectorAll('.rail a')];
let L=null, cur=null, dwell=0;
const still=()=>{ root.classList.add('is-still'); const show=()=>{ const s=pick(); if(s===cur) return; cur=s; canvas.hidden=true; let i=document.querySelector('.stage-still'); if(!i){ i=new Image(); i.className='stage-still'; i.alt=''; canvas.after(i); } i.src=new URL('../img/still-'+s.dataset.scene+(innerWidth<innerHeight?'-tall':'')+'.webp',import.meta.url).href; mark(s); }; addEventListener('scroll',show,{passive:true}); show(); };
function pick(){ const mid=innerHeight*.5; let best=parts[0], d=1e9; for(const s of parts){ const r=s.getBoundingClientRect(); const e=r.top<=mid&&r.bottom>=mid?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid)); if(e<d){d=e;best=s;} } return best; }
const copies=[...document.querySelectorAll('.scene:not(.finale) .copy')];
function fadeCopy(){ if(calm||pinned) return; const h=innerHeight; for(const c of copies){ const t=Math.abs(c.getBoundingClientRect().top)/h; if(t<1.1) c.style.opacity=c.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')?1:Math.max(0,Math.min(1,1.25-t*2.6)).toFixed(2); } }
function mark(s){ root.classList.toggle('is-open',s.classList.contains('open')); for(const a of rail){ if(a.hash==='#'+s.id) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current'); } }
function set(s){ if(!L||pinned) return; cur=s; mark(s); const d=s.dataset, o={}; if(d.x) o.x=+d.x; if(d.py) o.py=+d.py;
  L.go(s.on?d.alt:d.scene, (s.on&&d.altCam)||d.cam||'main', o); if(calm) L.once(4);
  clearTimeout(dwell); if(!calm&&d.alt&&!s.touched) dwell=setTimeout(()=>{ if(cur===s&&!s.touched) flip(s,true); },5200); }
function flip(s,on){ s.on=on; const b=s.querySelector('.act'), t=s.querySelector('.after'); if(b){ b.setAttribute('aria-pressed',on); b.textContent=on?b.dataset.off:b.dataset.on; } if(t) t.textContent=on?t.dataset.say:t.dataset.before; if(pinned) refresh(s); else if(cur===s) set(s); }
/* Pinned: the words stay put and change in place, and the scroll itself carries the lights from one scene to the next.
   pos is where we are (2.4 = 40% of the way from scene 2 to scene 3). Stop part way and it finishes on its own. */
let pinned=false, stops=[], pos=0, aim=0, jump=null, raf=0, then=0, quiet=0, upright=false, bar=null, lifted=0, wide=innerWidth;
const words=parts.map(s=>s.querySelector('.copy')), veil=document.querySelector('.veil'), clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const scene=i=>{ const s=parts[i], d=s.dataset, o={...stops[i].o}; if(d.x) o.x=+d.x; if(d.py) o.py=+d.py; return [s.on?d.alt:d.scene,(s.on&&d.altCam)||d.cam||'main',o]; };
function unpin(){ if(!pinned) return; pinned=false; root.classList.remove('is-pinned'); cancelAnimationFrame(raf); raf=0; for(const c of words){ c.style.opacity=''; c.inert=false; c.style.removeProperty('--p'); } veil.style.opacity=''; }
function pin(){ root.classList.add('is-pinned'); pinned=true; const H=innerHeight; upright=innerWidth/H<.8;
  const fits=c=>c.firstElementChild.offsetTop>=48&&[...c.children].every(e=>e.offsetTop+e.offsetHeight<=c.clientHeight+4); // offsets, because words part way through a move would look too tall
  if(!words.every(fits)) return unpin(); // larger text than fits: let the page scroll as usual
  if(!bar){ bar=document.createElement('div'); bar.className='bar'; bar.setAttribute('aria-hidden','true'); document.querySelector('.top').append(bar); }
  stops=parts.map((s,i)=>{ const cut=words[i].firstElementChild.offsetTop, room=cut-64, o=upright?{py:1-(64+cut)/H,far:clamp(H*.42/Math.max(room,1),.92,1.5)}:{}; return {y:s.getBoundingClientRect().top+scrollY,cut,o}; });
  const h=words[0].clientHeight; stops.forEach((s,i)=>{ const b=stops[i-1]; if(!b) return; const panel=s.y-b.y-parts[i-1].offsetHeight; // a solid panel in between: change scenes behind it
    s.end=s.y-h*(panel>h*.9?1:panel>9?.55:.1); s.from=Math.max(b.y+h*.35,s.end-h*(panel>h*.9?.5:.8)); }); }
function goal(){ const y=scrollY; let i=0; while(i<stops.length-1&&y>=stops[i+1].end) i++;
  if(i===stops.length-1) return i; const n=stops[i+1]; return i+clamp((y-n.from)/(n.end-n.from)); }
function lift(){ const k=Math.max(0,scrollY-stops[stops.length-1].y); if(k===lifted) return; lifted=k; words[words.length-1].style.setProperty('--lift',-k+'px'); veil.style.setProperty('--lift',-k+'px'); } // the footer pushes the last words up
function show(a,b,m){ words.forEach((c,i)=>{ const d=i===a?m:i===b?1-m:1, on=clamp(1.12-d*3.4); c.style.opacity=on.toFixed(3); c.classList.toggle('is-off',on<.35); c.style.setProperty('--p',(i===a?m:i===b?m-1:0).toFixed(3)); });
  const e=m*m*(3-2*m), cut=stops[a].cut+(stops[b].cut-stops[a].cut)*e; if(upright) veil.style.setProperty('--cut',cut.toFixed(0)+'px'); veil.style.opacity=(1-.75*Math.sin(m*Math.PI)).toFixed(3);
  bar.style.transform='scaleX('+((a+(b-a)*m)/Math.max(1,parts.length-1)).toFixed(4)+')'; }
function near(i){ const s=parts[i]; if(cur===s) return; cur=s; mark(s); }
function wait(s){ clearTimeout(dwell); if(s.dataset.alt&&!s.touched&&!s.on) dwell=setTimeout(()=>{ if(L&&pinned&&cur===s&&!s.touched&&!jump&&Math.abs(pos-parts.indexOf(s))<.01) flip(s,true); },3600); }
function refresh(s){ const i=parts.indexOf(s); if(jump||Math.abs(pos-i)>.02) return; clearTimeout(dwell); pin(); if(!pinned){ cur=null; return set(s); } show(i,i,0); jump={from:i,to:i}; L.go(...scene(i)); run(); } // the new words may be taller: frame the picture again
function begin(intro){ aim=goal(); pos=Math.round(aim); const i=pos; near(i); root.style.setProperty('--n',parts.length);
  if(intro){ L.go('dark'); words.forEach(c=>c.style.opacity=0); show(i,i,0); setTimeout(()=>{ if(L&&pinned){ L.go(...scene(i)); jump={from:i,to:i}; run(); } },60); } else { jump=null; L.scrub(scene(i),scene(i),0); show(i,i,0); wait(parts[i]); run(); } }
function follow(){ lift(); aim=goal(); quiet=performance.now(); run(); }
function run(){ if(!raf){ then=performance.now(); raf=requestAnimationFrame(step); } }
function step(now){ raf=0; if(!L||!pinned) return; const dt=Math.min(.05,(now-then)/1000); then=now;
  const rest=now-quiet>170, t=rest?Math.round(aim):aim; let busy=true;
  if(jump){ const m=L.at(); if(jump.to!==jump.from) show(jump.from,jump.to,m); if(Math.abs(t-jump.to)>.06) L.hurry(); if(m>=1){ pos=jump.to; jump=null; show(pos,pos,0); near(pos); wait(parts[pos]); } }
  else if(Math.abs(t-pos)>1.7){ const to=Math.round(t), from=Math.round(pos); clearTimeout(dwell); jump={from,to}; near(to); L.go(...scene(to)); }
  else { const old=pos; pos+=(t-pos)*(1-Math.exp(-dt*(rest?5:11))); if(Math.abs(t-pos)<.004) pos=t;
    if(pos!==old){ const a=Math.min(parts.length-2,Math.floor(pos)), m=pos-a; if(a>=0){ L.scrub(scene(a),scene(a+1),m); show(a,a+1,m); } near(Math.round(pos)); if(pos===Math.round(pos)) wait(parts[pos]); else clearTimeout(dwell); }
    else if(rest) busy=false; }
  L.turn(.34*(clamp(aim%1)-.5)*(aim%1?-1:1)*(aim%1?1:.4)); if(busy) run(); }
document.addEventListener('focusin',e=>{ if(!pinned||!e.target.matches(':focus-visible')) return; const c=e.target.closest('.copy'); if(!c) return; const i=words.indexOf(c); if(i>=0&&Math.round(goal())!==i) scrollTo({top:stops[i].y,behavior:'instant'}); });
let settle=0, want=null;
function tick(){ if(!L) return; if(pinned) return follow(); const s=pick(); fadeCopy(); if(s===cur){ clearTimeout(settle); want=null; } else if(!cur) set(s); else if(s!==want){ want=s; clearTimeout(settle); settle=setTimeout(()=>{ want=null; if(L&&pick()===s) set(s); },110); } const r=s.getBoundingClientRect(); L.turn(((innerHeight/2-r.top)/Math.max(1,r.height)-.5)*.5); if(calm) L.once(4); }
async function open(){
  try { await Promise.race([document.fonts.load('800 100px Inter'),new Promise(r=>setTimeout(r,900))]); L=lights(canvas,build,{still:calm,tooSlow:()=>{unpin();cur=null;L=null;clearTimeout(dwell);root.classList.remove('is-live');still();}}); } catch(e){ console.warn(e); L=null; }
  if(!L) return still();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();L.stop();unpin();L=null;cur=null;still();});
  root.classList.add('is-live');
  const lit=()=>root.dataset.mode==='light'; L.house(lit(),true); // the lamp turns the house lights up and down
  new MutationObserver(()=>{ if(L){ L.house(lit()); if(calm) L.once(4); } }).observe(root,{attributes:true,attributeFilter:['data-mode']});
  for(const b of document.querySelectorAll('.act')){ b.hidden=false; b.addEventListener('click',()=>{ const s=b.closest('[data-scene]'); s.touched=true; if(!L) return; flip(s,!s.on); }); }
  const s=pick(); if(!calm) pin(); if(pinned){ begin(s===parts[0]&&scrollY<40&&document.body.dataset.intro); L.start(); } else if(!calm&&s===parts[0]&&scrollY<40&&document.body.dataset.intro) { L.go('dark'); L.start(); setTimeout(()=>{ cur=null; tick(); },60); } else { set(s); if(!calm) L.start(); }
  let q=0; const ask=()=>{ if(!q) q=requestAnimationFrame(()=>{q=0;tick();}); };
  addEventListener('scroll',ask,{passive:true}); addEventListener('resize',()=>{ if(!L) return; if(!calm){ const turned=innerWidth!==wide, s=cur, was=pinned; wide=innerWidth; if(turned||!pinned) pin(); else { pin(); if(pinned) return follow(); } if(pinned){ if(was&&s) scrollTo({top:stops[parts.indexOf(s)].y,behavior:'instant'}); return begin(); } } if(cur) set(cur); ask(); });
  if(!calm){ const at=e=>[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2];
    addEventListener('pointermove',e=>{ if(e.pointerType==='mouse') L.point(...at(e),true); },{passive:true}); document.addEventListener('pointerleave',()=>L.point(0,0,false));
    addEventListener('pointerdown',e=>{ if(!e.target.closest('a,button,summary,video,input')) L.ripple(...at(e)); },{passive:true}); }
  canvas.lights=L; // for the tests in _tools
  const names=[...new Set(parts.flatMap(p=>[p.dataset.scene,p.dataset.alt]).filter(Boolean))]; const idle=window.requestIdleCallback||(f=>setTimeout(f,200));
  const next=()=>{ const n=names.shift(); if(n) idle(()=>{ L.get(n); setTimeout(next,60); }); }; setTimeout(next,2800);
}
if(location.hash==='#workshop') location.replace('#how-i-work'); // an old address
open();
