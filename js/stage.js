/* Ties the page to the lights: the section in view picks the scene, buttons change it. */
import {lights} from './stage-lights.js?v=12ec0d5c'; import {build} from './stage-scenes.js?v=12ec0d5c';
const canvas=document.querySelector('.stage'), root=document.documentElement, calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const parts=[...document.querySelectorAll('[data-scene]')], rail=[...document.querySelectorAll('.rail a')];
let L=null, cur=null, dwell=0;
const still=()=>{ root.classList.add('is-still'); const show=()=>{ const s=pick(); if(s===cur) return; cur=s; canvas.hidden=true; let i=document.querySelector('.stage-still'); if(!i){ i=new Image(); i.className='stage-still'; i.alt=''; canvas.after(i); } i.src=new URL('../img/still-'+s.dataset.scene+(innerWidth<innerHeight?'-tall':'')+'.webp',import.meta.url).href; mark(s); }; addEventListener('scroll',show,{passive:true}); show(); };
function pick(){ const mid=innerHeight*.5; let best=parts[0], d=1e9; for(const s of parts){ const r=s.getBoundingClientRect(); const e=r.top<=mid&&r.bottom>=mid?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid)); if(e<d){d=e;best=s;} } return best; }
const copies=[...document.querySelectorAll('.scene:not(.finale) .copy')];
function fadeCopy(){ if(calm) return; const h=innerHeight; for(const c of copies){ const t=Math.abs(c.getBoundingClientRect().top)/h; if(t<1.1) c.style.opacity=c.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')?1:Math.max(0,Math.min(1,1.25-t*2.6)).toFixed(2); } }
function mark(s){ root.classList.toggle('is-open',s.classList.contains('open')); for(const a of rail){ if(a.hash==='#'+s.id) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current'); } }
function set(s){ if(!L) return; cur=s; mark(s); const d=s.dataset, o={}; if(d.x) o.x=+d.x; if(d.py) o.py=+d.py;
  L.go(s.on?d.alt:d.scene, (s.on&&d.altCam)||d.cam||'main', o); if(calm) L.once(4);
  clearTimeout(dwell); if(!calm&&d.alt&&!s.touched) dwell=setTimeout(()=>{ if(cur===s&&!s.touched) flip(s,true); },5200); }
function flip(s,on){ s.on=on; const b=s.querySelector('.act'), t=s.querySelector('.after'); if(b){ b.setAttribute('aria-pressed',on); b.textContent=on?b.dataset.off:b.dataset.on; } if(t) t.textContent=on?t.dataset.say:t.dataset.before; if(cur===s) set(s); }
let settle=0, want=null;
function tick(){ if(!L) return; const s=pick(); fadeCopy(); if(s===cur){ clearTimeout(settle); want=null; } else if(!cur) set(s); else if(s!==want){ want=s; clearTimeout(settle); settle=setTimeout(()=>{ want=null; if(L&&pick()===s) set(s); },110); } const r=s.getBoundingClientRect(); L.turn(((innerHeight/2-r.top)/Math.max(1,r.height)-.5)*.5); if(calm) L.once(4); }
async function open(){
  try { await Promise.race([document.fonts.load('800 100px Inter'),new Promise(r=>setTimeout(r,900))]); L=lights(canvas,build,{still:calm,tooSlow:()=>{cur=null;L=null;clearTimeout(dwell);root.classList.remove('is-live');still();}}); } catch(e){ console.warn(e); L=null; }
  if(!L) return still();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();L.stop();cur=null;still();});
  root.classList.add('is-live');
  const lit=()=>root.dataset.mode==='light'; L.house(lit(),true); // the lamp turns the house lights up and down
  new MutationObserver(()=>{ if(L){ L.house(lit()); if(calm) L.once(4); } }).observe(root,{attributes:true,attributeFilter:['data-mode']});
  for(const b of document.querySelectorAll('.act')){ b.hidden=false; b.addEventListener('click',()=>{ const s=b.closest('[data-scene]'); s.touched=true; if(!L) return; flip(s,!s.on); }); }
  const s=pick(); if(!calm&&s===parts[0]&&scrollY<40&&document.body.dataset.intro) { L.go('dark'); L.start(); setTimeout(()=>{ cur=null; tick(); },60); } else { set(s); if(!calm) L.start(); }
  let q=0; const ask=()=>{ if(!q) q=requestAnimationFrame(()=>{q=0;tick();}); };
  addEventListener('scroll',ask,{passive:true}); addEventListener('resize',()=>{ if(cur) set(cur); ask(); });
  if(!calm){ const at=e=>[e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2];
    addEventListener('pointermove',e=>{ if(e.pointerType==='mouse') L.point(...at(e),true); },{passive:true}); document.addEventListener('pointerleave',()=>L.point(0,0,false));
    addEventListener('pointerdown',e=>{ if(!e.target.closest('a,button,summary,video,input')) L.ripple(...at(e)); },{passive:true}); }
  canvas.lights=L; // for the tests in _tools
  const names=[...new Set(parts.flatMap(p=>[p.dataset.scene,p.dataset.alt]).filter(Boolean))]; const idle=window.requestIdleCallback||(f=>setTimeout(f,200));
  const next=()=>{ const n=names.shift(); if(n) idle(()=>{ L.get(n); setTimeout(next,60); }); }; setTimeout(next,2800);
}
if(location.hash==='#workshop') location.replace('#how-i-work'); // an old address
open();
