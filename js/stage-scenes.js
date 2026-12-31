/* The scenes. Each is built from code: lights (people, flows, sparks), solid pieces (floors, tables, beams) and soft glows. */
const AM=[1,.6,.2], CH=[1,.84,.6], CO=[1,.34,.24], TE=[.2,.85,.78], BL=[.3,.52,1], GR=[.35,1,.5], VI=[.66,.46,1], RE=[1,.13,.09], WH=[1,.95,.88];
const NAVY=[.055,.085,.16], SLATE=[.1,.14,.24], WOOD=[.3,.17,.09], CLOTH=[.62,.56,.48], INKY=[.03,.045,.09];
const TAU=Math.PI*2, GA=2.399963;
function rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const mul=(c,k)=>c.map(x=>x*k), lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);

class Set3 {
  constructor(seed,Q){ this.r=rng(seed); this.Q=Q; this.p=[]; this.s=[]; this.g=[]; this.f=[]; this.h=[]; this.o=[]; this.deep=0; this.spin=[0,0,0,0]; }
  // everything pushed by f is one object standing at (x,y,z); kind is how it moves (see MOVE in stage-lights.js), amp how much
  as(x,y,z,kind,amp,f){ if(this.deep) return f(); const a=this.s.length/14; this.deep++; f(); this.deep--; this.o.push([a,this.s.length/14,x,y,z,kind+amp]); }
  // an object that travels from where f draws it to where g would draw it
  morph(x,y,z,kind,f,g){ this.as(x,y,z,kind,0,()=>{ const a=this.s.length; f(); const b=this.s.length; g(); const t=this.s.splice(b); for(let i=0;i<Math.min(t.length,b-a);i+=14) for(let k=0;k<3;k++) this.s[a+i+10+k]=t[i+k]-this.s[a+i+k]; }); }
  n(c){ return Math.max(1,Math.round(c*this.Q)); }
  dot(a,col,size=.03,b=null,speed=0,phase=null){ b=b||a; this.p.push(a[0],a[1],a[2],phase??this.r(),b[0],b[1],b[2],speed,col[0],col[1],col[2],size); }
  j(s){ return (this.r()+this.r()+this.r()-1.5)*s*.8; }
  // A person: a lit outline (see VS_FIG) with a few loose lights around it. v: 0 suit, 1 gown, 2 seated. Give `to` to make them walk; `loop` keeps them whole at both ends.
  person(x,y,z,col,{h=.36,to=null,speed=0,phase=0,seated=false,n=90,b=1,v=null,loop=0,via=null,to2=false,lift=0}={}){
    const s=this.r(), H=h*(.94+s*.12), e=to||[x,y,z]; this.f.push(x,y,z,phase, e[0],e[1],e[2],to?speed:0, ...col,H, v??(seated?2:s<.45?1:0),this.r(),b,loop, ...(via?[...via,to2?3:1]:[0,lift,0,0]));
    const c=this.n(n*.16), d=to?[e[0]-x,e[1]-y,e[2]-z]:null; for(let i=0;i<c;i++){ const t=this.r(), a=this.r()*TAU, R=h*.13, q=[x+R*Math.cos(a),y+H*(.1+.85*t)*(seated?.8:1),z+R*Math.sin(a)]; this.dot(q,mul(col,b*.5),h*.022,d?[q[0]+d[0],q[1]+d[1],q[2]+d[2]]:null,speed,phase); } }
  // people walking a route, one after another
  walk(path,count,col,v=.55,o={}){ const L=[]; let sum=0; for(let i=1;i<path.length;i++){const l=Math.hypot(...path[i].map((x,k)=>x-path[i-1][k]));L.push(l);sum+=l;}
    for(let i=0;i<L.length;i++){ const n=Math.max(1,Math.round(count*L[i]/sum)); for(let k=0;k<n;k++){ const w=(o.w??.1), dx=this.j(w), dz=this.j(w), a=path[i], b=path[i+1];
      this.person(a[0]+dx,a[1],a[2]+dz,col,{...o,to:[b[0]+dx,b[1],b[2]+dz],speed:v/L[i],phase:(k+.3*this.r())/n}); } } }
  // a stream of plain light along a route
  stream(path,count,col,size=.03,v=1,w=.03){ const L=[]; let sum=0; for(let i=1;i<path.length;i++){const l=Math.hypot(...path[i].map((x,k)=>x-path[i-1][k]));L.push(l);sum+=l;}
    for(let i=0;i<L.length;i++){ const n=this.n(count*L[i]/sum); for(let k=0;k<n;k++){ const d=[this.j(w),this.j(w),this.j(w)]; this.dot(path[i].map((x,q)=>x+d[q]),mul(col,.5+this.r()*.8),size*(.6+this.r()*.8),path[i+1].map((x,q)=>x+d[q]),v/L[i]); } } }
  line(a,b,count,col,size=.018,w=0){ const n=this.n(count); for(let i=0;i<n;i++){ const t=(i+this.r())/n; this.dot([0,1,2].map(k=>a[k]+(b[k]-a[k])*t+this.j(w)),col,size); } }
  ring(c,R,count,col,size=.02,w=0){ const n=this.n(count); for(let i=0;i<n;i++){ const a=(i+this.r()*.6)/n*TAU; this.dot([c[0]+R*Math.cos(a)+this.j(w),c[1]+this.j(w),c[2]+R*Math.sin(a)+this.j(w)],col,size); } }
  dust(count,box,col=CH,size=.02,b=.5){ const n=this.n(count); for(let i=0;i<n;i++){ const p=[(this.r()-.5)*box[0],this.r()*box[1],(this.r()-.5)*box[2]]; this.dot(p,mul(col,b*(.3+this.r())),size*(.5+this.r()),[p[0]+this.j(1.6),p[1]+.6+this.r(),p[2]+this.j(1.6)],-(.03+this.r()*.06)); } }
  rise(c,R,count,col,size,h,b=.5){ const n=this.n(count); for(let i=0;i<n;i++){ const a=this.r()*TAU, q=R*Math.sqrt(this.r()), p=[c[0]+q*Math.cos(a),c[1],c[2]+q*Math.sin(a)]; this.dot(p,mul(col,b*(.4+this.r())),size,[p[0]+this.j(h*.4),p[1]+h*(.6+this.r()*.6),p[2]+this.j(h*.4)],-(.14+this.r()*.2)); } }
  tri(a,b,c,n,col,e=0){ for(const p of [a,b,c]) this.s.push(...p,...n,...col,e,...this.spin); }
  quad(a,b,c,d,col,e=0){ const u=b.map((x,i)=>x-a[i]), v=d.map((x,i)=>x-a[i]); const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], l=Math.hypot(...n)||1; const m=n.map(x=>x/l); this.tri(a,b,c,m,col,e); this.tri(a,c,d,m,col,e); }
  box(x,y,z,w,h,d,col,e=0,ry=0){ if(!this.deep) return this.as(x,y,z,1,0,()=>this.box(x,y,z,w,h,d,col,e,ry)); const c=Math.cos(ry), s=Math.sin(ry), P=(i,j,k)=>{const X=i*w/2,Z=k*d/2;return [x+X*c+Z*s,y+j*h,z-X*s+Z*c];};
    const f=[[[-1,0,1],[1,0,1],[1,1,1],[-1,1,1]],[[1,0,-1],[-1,0,-1],[-1,1,-1],[1,1,-1]],[[1,0,1],[1,0,-1],[1,1,-1],[1,1,1]],[[-1,0,-1],[-1,0,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]]];
    for(const q of f) this.quad(...q.map(v=>P(...v)),col,e); }
  disc(x,y,z,R,h,col,e=0,n=36){ if(!this.deep) return this.as(x,y,z,1,0,()=>this.disc(x,y,z,R,h,col,e,n)); for(let i=0;i<n;i++){ const a=i/n*TAU, b=(i+1)/n*TAU, A=[Math.cos(a),0,Math.sin(a)], B=[Math.cos(b),0,Math.sin(b)];
      const t=q=>[x+q[0]*R,y+h,z+q[2]*R], o=q=>[x+q[0]*R,y,z+q[2]*R]; this.tri([x,y+h,z],t(A),t(B),[0,1,0],col,e);
      for(const [p,m] of [[t(A),A],[o(A),A],[o(B),B],[t(A),A],[o(B),B],[t(B),B]]) this.s.push(...p,...m,...col,e,...this.spin); } }
  beam(a,b,w,col,e=0,n=6){ if(!this.deep) return this.as(...a,1,0,()=>this.beam(a,b,w,col,e,n)); const d=b.map((x,i)=>x-a[i]), l=Math.hypot(...d), f=d.map(x=>x/l), up=Math.abs(f[1])>.9?[1,0,0]:[0,1,0]; let u=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]]; const ul=Math.hypot(...u); u=u.map(x=>x/ul); const v=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]];
    const o=i=>{const t=i/n*TAU;return u.map((x,k)=>x*Math.cos(t)+v[k]*Math.sin(t));};
    for(let i=0;i<n;i++){ const A=o(i),B=o(i+1), P=(c,m)=>c.map((x,k)=>x+m[k]*w); for(const [p,m] of [[P(a,A),A],[P(b,A),A],[P(b,B),B],[P(a,A),A],[P(b,B),B],[P(a,B),B]]) this.s.push(...p,...m,...col,e,...this.spin); } }
  // glows
  pool(x,y,z,R,col,k=.6,n=40){ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; this.g.push(x,y,z,...col,k, x+R*Math.cos(a),y,z+R*Math.sin(a),...col,0, x+R*Math.cos(b),y,z+R*Math.sin(b),...col,0); } }
  // a soft shaft of light from a lamp (r wide) down to a circle (R wide)
  cone(top,bot,R,col,k=.4,r=.06){ this.h.push(...top,r,...bot,R,...col,k*1.35); }
  // a clean glowing edge; use dots only for things that move
  wire(a,b,w,col,e=1.4){ this.beam(a,b,w,col,e,4); }
}

const S={};
// How each scene is sized to sit on the table (see fit below).
const FIT={};

// The kit: the same base, room, window, chair, dining table, tree and lamp post in every scene, so they look like one set.
const F=.1; // the top of every model's base: stand everything on y=F
const M={ ivory:[.34,.285,.215], cream:[.42,.35,.265], wall:[.20,.105,.072], dado:[.026,.036,.066], navy:[.014,.024,.052], walnut:[.062,.028,.015], oak:[.175,.088,.040], brass:[.38,.21,.055], brick:[.15,.048,.030], slate:[.045,.062,.095], stone:[.16,.135,.11], paving:[.115,.098,.085], grass:[.052,.088,.030], leaf:[.045,.095,.036], leaf2:[.085,.13,.040], blossom:[.46,.19,.20], red:[.42,.030,.020], rug:[.15,.020,.016], paper:[.50,.455,.385], ink:[.014,.018,.034], glass:[.03,.05,.11] };
Object.assign(Set3.prototype,{
  // every model stands on this round base; col is its surface (floor, grass, paving)
  board(col=M.oak,R=3.12){ this.as(0,0,0,0,0,()=>{ this.disc(0,0,0,R,F-.025,M.navy,0,72); this.disc(0,F-.025,0,R-.05,.025,col,col===M.oak?7.7:0,72); }); },
  // a point on a wall that faces the front ('back' wall) or the right ('left' wall): u along, v up, d out from it
  on(face,x,y,z){ return face==='left'?(u,v,d=0)=>[x+d,y+v,z-u]:(u,v,d=0)=>[x+u,y+v,z+d]; },
  // an arched window with a frame, bars and a sill. lit: 'dusk' (blue), 'warm' (amber) or 'dark'
  window(face,x,y,z,w=.52,h=1.15,lit='dusk',arch=true){ const P=this.on(face,x,y,z), N=face==='left'?[1,0,0]:[0,0,1], g=lit==='warm'?[[1,.62,.22],.95]:lit==='dusk'?[[.11,.15,.40],.34]:[M.glass,.06], r=w/2, y1=arch?h-r:h, n=arch?14:1, O=q=>{ const L=[[-r-q,-q]]; if(arch) for(let i=0;i<=n;i++){ const a=Math.PI-i/n*Math.PI; L.push([Math.cos(a)*(r+q),y1+Math.sin(a)*(r+q)]); } else L.push([-r-q,h+q],[r+q,h+q]); L.push([r+q,-q]); return L; }, A=O(0), B=O(.045), c=M.cream;
    this.as(x,y,z,0,0,()=>{ for(let i=1;i<A.length-1;i++) this.tri(P(...A[0],.012),P(...A[i+1],.012),P(...A[i],.012),N,g[0].map(v=>v*.5),g[1]);
      for(let i=0;i<A.length;i++){ const j=(i+1)%A.length; this.quad(P(...B[i],.05),P(...B[j],.05),P(...A[j],.05),P(...A[i],.05),c); this.quad(P(...A[i],.05),P(...A[j],.05),P(...A[j],0),P(...A[i],0),mul(c,.7)); this.quad(P(...B[j],.05),P(...B[i],.05),P(...B[i],0),P(...B[j],0),c); }
      const bar=(u0,v0,u1,v1)=>this.quad(P(u0,v0,.03),P(u1,v0,.03),P(u1,v1,.03),P(u0,v1,.03),c); bar(-.011,0,.011,h-.01); for(let k=1;k<=(arch?2:1);k++) bar(-r,y1*k/2-.011,r,y1*k/2+.011);
      const s=P(0,-.075,.05); this.box(s[0],s[1],s[2],face==='left'?.13:w+.16,.045,face==='left'?w+.16:.13,c); }); },
  // an open room on the base: back wall and left wall, panelled below, cream cap on top. wins: how many windows on the back wall
  room({wins=4,lit='dusk',side=1,wall=M.wall,floor=M.oak,H=2.3}={}){ const X0=-2.42,X1=2.42,Z0=-1.62,Z1=1.35,T=.1; this.board(floor);
    this.as(0,0,0,0,0,()=>{ this.box(0,F,Z0-T/2,X1-X0+2*T,H,T,wall); this.box(X0-T/2,F,(Z0+Z1)/2,T,H,Z1-Z0,wall); this.box(0,F,Z0+.02,X1-X0,.62,.04,M.dado); this.box(X0+.02,F,(Z0+Z1)/2,.04,.62,Z1-Z0,M.dado); this.box(0,F+.62,Z0+.03,X1-X0,.035,.06,M.cream); this.box(X0+.03,F+.62,(Z0+Z1)/2,.06,.035,Z1-Z0,M.cream);
      this.box(0,F+H,Z0-T/2,X1-X0+2*T+.06,.055,T+.06,M.cream); this.box(X0-T/2,F+H,(Z0+Z1)/2+.03,T+.06,.055,Z1-Z0,M.cream); this.box(0,F,Z0+.045,X1-X0,.06,.05,M.walnut); this.box(X0+.045,F,(Z0+Z1)/2,.05,.06,Z1-Z0,M.walnut);
      for(let i=0;i<13;i++) this.box(X0+(i+.5)*(X1-X0)/13,F+.12,Z0+.045,.27,.4,.02,mul(M.dado,1.35)); for(let i=0;i<8;i++) this.box(X0+.045,F+.12,Z0+(i+.5)*(Z1-Z0)/8,.02,.4,.27,mul(M.dado,1.35)); });
    for(let i=0;i<wins;i++) this.window('back',X0+(i+.5)*(X1-X0)/wins,F+.8,Z0,.52,1.2,lit); for(let i=0;i<side;i++) this.window('left',X0,F+.8,Z0+(i+.5)*(Z1-Z0)/side,.52,1.2,lit);
    return {X0,X1,Z0,Z1,H}; },
  // a dining chair facing the direction ry (0: towards the front)
  chair(x,y,z,ry=0,col=M.oak,seat=M.rug){ const c=Math.cos(ry), s=Math.sin(ry), P=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c]; this.as(x,y,z,1,0,()=>{ const p=P(0,.2,0); this.box(p[0],p[1],p[2],.2,.03,.19,seat,0,ry); for(const [a,b] of [[-1,1],[1,1]]) this.beam(P(a*.085,0,b*.08),P(a*.085,.2,b*.08),.012,col,0,4); for(const a of [-1,1]) this.beam(P(a*.085,0,-.085),P(a*.085,.46,-.11),.012,col,0,4); this.beam(P(-.085,.45,-.11),P(.085,.45,-.11),.014,col,0,4); this.beam(P(-.085,.34,-.1),P(.085,.34,-.1),.01,col,0,4); }); },
  // a round dining table with a cloth to the floor (top at y+.36)
  cloth(x,y,z,R=.36,col=M.cream,h=.36){ this.as(x,y,z,1,0,()=>{ const n=72, w=(a,t)=>R*(1+.02*t)+t*(.045*Math.cos(a*12)+.02*Math.cos(a*5+x*9)), p=(a,t)=>[x+Math.cos(a)*w(a,t),y+h*(1-t),z+Math.sin(a)*w(a,t)], q=(a,t)=>{ const e=.02,A=p(a-e,t),B=p(a+e,t),u=[B[0]-A[0],0,B[2]-A[2]],l=Math.hypot(u[0],u[2]); return [u[2]/l,.12,-u[0]/l]; };
    for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; this.tri([x,y+h,z],p(b,0),p(a,0),[0,1,0],col); for(const [k,m] of [[0,.4],[.4,1]]) for(const [c,t] of [[a,k],[a,m],[b,m],[a,k],[b,m],[b,k]]) this.s.push(...p(c,t),...q(c,t),...col,0,...this.spin); } }); },
  // a clump of leaves, hedge or bush: a faceted ball
  clump(x,y,z,R,col=M.leaf,sq=.85){ const t=(1+Math.sqrt(5))/2, V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]], I=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1], u=v=>{ const l=Math.hypot(...v), k=1+.1*Math.sin(v[0]/l*7+x*9)*Math.cos(v[2]/l*6+z*7); return [x+v[0]/l*R*k,y+v[1]/l*R*k*sq,z+v[2]/l*R*k]; }, mid=(a,b)=>a.map((q,i)=>(q+b[i])/2);
    for(let i=0;i<60;i+=3){ const [a,b,c]=[V[I[i]],V[I[i+1]],V[I[i+2]]], d=mid(a,b),e=mid(b,c),f=mid(c,a); const n0=v=>{const l=Math.hypot(...v);return v.map(q=>q/l*1.9);}; for(const T of [[a,d,f],[d,b,e],[f,e,c],[d,e,f]]){ const [p,q,r]=T.map(v=>u(n0(v))); this.quad3(p,q,r,mul(col,.88+.24*this.r())); } } },
  quad3(a,b,c,col,e=0){ const u=b.map((x,i)=>x-a[i]), v=c.map((x,i)=>x-a[i]), n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], l=Math.hypot(...n)||1; this.tri(a,b,c,n.map(q=>q/l),col,e); },
  // a round tree, h tall, that sways a little
  tree(x,y,z,h=1,col=M.leaf){ this.as(x,y,z,2,.012,()=>{ this.beam([x,y,z],[x,y+h*.55,z],h*.035,M.walnut,0,6); const R=h*.24; for(const [a,b,c,k] of [[0,.72,0,1.15],[.62,.6,.25,.8],[-.6,.62,.2,.82],[.1,.6,-.6,.8],[-.1,.98,.05,.72]]) this.clump(x+a*R,y+h*b,z+c*R,R*k,col); }); },
  // a street or room lamp on a post, with its glow
  post(x,y,z,h=.8){ this.as(x,y,z,1,0,()=>{ this.beam([x,y,z],[x,y+h,z],.014,M.ink,0,6); this.disc(x,y,z,.045,.03,M.ink,0,12); this.box(x,y+h,z,.075,.1,.075,[1,.7,.32],1.6); this.box(x,y+h+.1,z,.1,.018,.1,M.ink); }); this.pool(x,y+.012,z,.42,AM,.16,24); },
  // a chandelier that hangs from nothing (a thin cord going up)
  chandelier(x,y,z,R=.3){ this.as(x,y,z,4,.01,()=>{ this.beam([x,y,z],[x,y+R*1.5,z],.008,M.brass,0,4); for(const [q,v,n] of [[R,0,10],[R*.55,R*.38,6]]){ for(let i=0;i<24;i++){ const a=i/24*TAU,b=(i+1)/24*TAU; this.beam([x+Math.cos(a)*q,y+v,z+Math.sin(a)*q],[x+Math.cos(b)*q,y+v,z+Math.sin(b)*q],.011,M.brass,0,4); } for(let i=0;i<n;i++){ const a=i/n*TAU, X=x+Math.cos(a)*q, Z=z+Math.sin(a)*q; this.beam([X,y+v,Z],[X,y+v+.05,Z],.009,M.cream,0,4); this.beam([X,y+v+.05,Z],[X,y+v+.09,Z],.008,[1,.72,.32],3,4); this.beam([X,y+v,Z],[x,y+R*.9,z],.004,M.brass,0,3); } } }); },
});
// The one camera: same lens and height for every close view. turn: degrees round (18 is the main view), up: degrees above (10 to 24)
const shot=(at,dist,turn=18,up=16,more={})=>{ const a=turn/57.2958, b=up/57.2958; return {eye:[at[0]+dist*Math.sin(a)*Math.cos(b),at[1]+dist*Math.sin(b),at[2]+dist*Math.cos(a)*Math.cos(b)],at,fov:30,ap:.02,far:1.7,x:.31,...more}; };

// The empty table, with sparks in the air, before anything is built on it.
S.dark=(o)=>{ const n=o.n(5200); for(let i=0;i<n;i++){ const a=o.r()*TAU, q=.4+Math.pow(o.r(),.7)*3.6; o.dot([Math.cos(a)*q,.05+Math.pow(o.r(),1.6)*3.6,Math.sin(a)*q],mul(lerp(AM,CH,o.r()),.2+o.r()*.5),.02); }
  return {mood:-.75,cams:{}}; };

{
// The opening picture: the closing room (sign.js) with the dinner in full swing. Same walls, tables, rug and chandelier; one planner in amber watches it all.
S.gala=o=>{ const y=F, H=.46, cos=Math.cos, sin=Math.sin; o.room({wins:4,side:1}); o.chandelier(.1,2.0,-.35,.36);
  // ---- helpers: a bead, a flat cut-out with thickness, a person with a chosen look
  const bead=(x,h,z,r,col,e=0)=>{ const V=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]], P=n=>o.s.push(x+n[0]*r,h+n[1]*r,z+n[2]*r,...n,...col,e,...o.spin); for(let i=0;i<4;i++) for(const u of [[0,1.25,0],[0,-1.25,0]]){ P(V[i]); P(V[(i+1)%4]); P(u); } };
  const cut=(L,c,u,v,n,d,col)=>{ const P=(q,k)=>[0,1,2].map(i=>c[i]+u[i]*q[0]+v[i]*q[1]+n[i]*k), m=L.length; for(let i=0;i<m;i++){ const a=L[i], b=L[(i+1)%m]; o.tri(P([0,0],d),P(a,d),P(b,d),n,col); o.quad(P(a,0),P(b,0),P(b,d),P(a,d),mul(col,.7)); } };
  const coat=s=>(s*7.9)%1, back=s=>(s*3.7)%1>=.5, who=(x,h,z,test,p={})=>{ o.person(x,h,z,p.col||CH,{h:H,n:1,b:.6,...p}); let s, k=0; do s=o.r(); while(!test(s)&&++k<400); o.f[o.f.length-7]=s; return s; };
  // coats take turns, so neighbours never match: navy, cream, green, red, blue (amber is kept for the planner)
  const BIN=[[.23,.41],[.57,.71],[.87,.99],[.43,.55],[.73,.85]]; let turn=0; const dressed=(bk,red=true)=>{ if(!red&&turn%5===3) turn++; const [a,b]=BIN[turn++%5]; return s=>coat(s)>a&&coat(s)<b&&back(s)===bk; };
  const guest=(x,z,bk,v)=>who(x,y,z,dressed(bk),{v});
  // ---- a laid table: cloth, plates, glasses, flowers, candles, guests
  const candle=(x,t,z,h)=>{ o.as(x,t,z,1,0,()=>{ o.disc(x,t,z,.03,.012,M.brass,0,12); o.beam([x,t,z],[x,t+h,z],.011,M.paper,0,6); }); o.as(x,t+h,z,7,.3,()=>o.beam([x,t+h+.004,z],[x,t+h+.045,z],.010,[1,.66,.25],4,5)); };
  const flowers=(x,t,z,k)=>o.as(x,t,z,1,0,()=>{ o.disc(x,t,z,.045*k,.035*k,M.brass,0,14); for(let i=0;i<4;i++){ const a=i/4*TAU+.4; o.clump(x+cos(a)*.052*k,t+.045*k,z+sin(a)*.052*k,.034*k,M.leaf2,.6); } for(let i=0;i<5;i++){ const a=i/5*TAU; o.clump(x+cos(a)*.045*k,t+.075*k,z+sin(a)*.045*k,.03*k,i%2?M.blossom:M.paper); } o.clump(x,t+.105*k,z,.034*k,M.blossom); });
  const laid=(x,z,a,R,t)=>{ const c=cos(a), s=sin(a), px=x+c*R, pz=z+s*R; o.as(px,t,pz,1,0,()=>{ o.disc(px,t,pz,.066,.007,M.paper,0,18); o.disc(px,t+.007,pz,.042,.004,M.ivory,0,14); bead(px,t+.018,pz,.017,M.leaf2); bead(px+.015,t+.017,pz+.012,.014,M.brick);
    const gx=x+c*(R-.1)-s*.055, gz=z+s*(R-.1)+c*.055; o.beam([gx,t,gz],[gx,t+.03,gz],.004,M.brass,0,4); o.beam([gx,t+.03,gz],[gx,t+.07,gz],.012,[.5,.29,.08],.35,6); }); };
  const seat=(x,z,a,d,lift=0)=>{ const px=x+cos(a)*d, pz=z+sin(a)*d; o.chair(px,y+lift,pz,-a-Math.PI/2); who(px-cos(a)*.03,y+lift+.12,pz-sin(a)*.03,dressed(sin(a)>.3,!lift),{seated:true}); };
  const T=[[-1.55,-.95],[0,-1.05],[1.55,-.95],[-1.65,.35],[1.85,.3]];
  for(const [x,z] of T){ o.cloth(x,y,z,.32,mul(M.cream,.75)); const t=y+.36; for(let i=0;i<4;i++){ const a=i/4*TAU+.5+x; seat(x,z,a,.5); laid(x,z,a,.235,t); } flowers(x,t,z,.95); candle(x+.09,t,z+.07,.12); candle(x-.09,t,z+.04,.09); o.pool(x,t+.004,z,.3,AM,.3,24); }
  // ---- the front table, on its rug
  o.as(.1,y,.75,0,0,()=>{ o.disc(.1,y,.75,1.02,.012,M.rug,0,48); o.disc(.1,y+.004,.75,.93,.0095,mul(M.brass,.6),0,48); o.disc(.1,y+.004,.75,.905,.011,M.rug,0,48); });
  o.cloth(.1,y+.012,.75,.46); const t=y+.372; for(let i=0;i<6;i++){ const a=i/6*TAU+2.45; laid(.1,.75,a,.35,t); if(i<5) seat(.1,.75,a,.68,.012); }
  for(const [x,z,h] of [[-.05,.70,.2],[.1,.58,.27],[.25,.72,.16]]) candle(x,t,z,h); flowers(.1,t,.76,1.35); o.pool(.1,t+.004,.75,.46,AM,.45);
  // the secret: a cat has crept out from under the front table
  o.as(-.06,y+.015,1.3,8,.3,()=>{ const c=[.30,.15,.055], d=[.16,.07,.025], x=-.06, z=1.3, f=y+.015; o.clump(x,f+.05,z,.075,c,.72); o.clump(x+.085,f+.085,z+.045,.048,c,.9); for(const u of [-1,1]) cut([[-.018,0],[.018,0],[0,.042]],[x+.085+u*.026,f+.115,z+.05],[1,0,0],[0,1,0],[0,0,1],.012,d); bead(x+.092,f+.074,z+.092,.012,M.paper); for(const u of [-.018,.026]) bead(x+.09+u,f+.094,z+.088,.006,M.ink); for(const u of [.03,.1]) bead(x+u,f+.014,z+.085,.018,M.paper);
    let p=[x-.06,f+.03,z+.02]; for(const q of [[x-.12,f+.02,z+.07],[x-.11,f+.02,z+.13],[x-.05,f+.02,z+.15]]){ o.beam(p,q,.014,c,0,6); p=q; } });
  // ---- a string trio on a low stage
  const sx=-1.85, sz=1.6, st=y+.1; o.as(sx,y,sz,1,0,()=>{ o.disc(sx,y,sz,.56,.03,M.brass,0,40); o.disc(sx,y+.03,sz,.545,.07,M.walnut,0,40); o.disc(sx,y+.1,sz,.5,.004,M.navy,0,40); });
  const D=[.36,0,.93], U=[.93,0,-.36], at=(x,h,z,u,v,d)=>[x+U[0]*u+D[0]*d,h+v,z+U[2]*u+D[2]*d], fig8=k=>{ const L=[]; for(let i=0;i<22;i++){ const a=i/22*TAU, r=(.72+.28*cos(2*a)*1+(sin(a)<0?.12:0))*k; L.push([cos(a)*r*.62*(1-.22*Math.abs(cos(a))*0),sin(a)*r]); } return L; };
  const tilt=(g)=>[[U[0]*cos(g),sin(g),U[2]*cos(g)],[-U[0]*sin(g),cos(g),-U[2]*sin(g)]], fiddle=(c,g,k)=>{ const [u,v]=tilt(g), P=q=>[0,1,2].map(i=>c[i]+v[i]*q+D[i]*.012); cut(fig8(k),c,u,v,D,.022,[.30,.12,.035]); o.beam(P(0),P(k*2.1),k*.085,M.ink,0,4); o.beam(P(k*2.05),P(k*2.3),k*.13,M.walnut,0,5); };
  const suit={col:[.10,.15,.30],b:1.5}, front=s=>!back(s);
  who(sx-.33,st,sz-.08,front,{...suit,v:0}); who(sx+.29,st,sz-.24,front,{col:[.92,.84,.68],b:1.5,v:1}); o.chair(sx+.02,st,sz+.17,.37); who(sx+.02,st+.12,sz+.19,front,{...suit,seated:true});
  o.as(sx-.33,st,sz-.08,2,.012,()=>fiddle(at(sx-.33,st,sz-.08,.055,.325,.05),-1.15,.05)); o.as(sx+.29,st,sz-.24,2,.012,()=>fiddle(at(sx+.29,st,sz-.24,.055,.325,.05),-1.15,.05)); o.as(sx+.03,st,sz+.27,2,.02,()=>{ fiddle(at(sx,st,sz+.17,.03,.17,.12),.16,.1); o.beam(at(sx,st,sz+.17,.03,.0,.12),at(sx,st,sz+.17,.03,.09,.12),.005,M.brass,0,4); });
  const bow=(x,h,z,a,b)=>{ const p=at(x,h,z,...a), q=at(x,h,z,...b); o.as(...p,4,.16,()=>o.beam(p,q,.005,M.cream,0,4)); }; bow(sx-.33,st,sz-.08,[.075,.33,.09],[.01,.45,.09]); bow(sx+.29,st,sz-.24,[.075,.33,.09],[.01,.45,.09]); bow(sx,st,sz+.17,[.05,.2,.16],[-.14,.17,.16]);
  // ---- a cake on its own little table, and two potted trees
  const cx=2.3, cz=1.58, ct=y+.3; o.cloth(cx,y,cz,.2,M.cream,.3); o.as(cx,ct,cz,1,0,()=>{ o.disc(cx,ct,cz,.15,.014,M.brass,0,24); let h=ct+.014; for(const [r,k] of [[.125,.085],[.09,.075],[.055,.065]]){ o.disc(cx,h,cz,r,k,M.paper,0,28); for(let i=0,n=Math.round(r*110);i<n;i++){ const a=i/n*TAU; bead(cx+cos(a)*r,h+.008,cz+sin(a)*r,.011,M.blossom); } h+=k; } o.clump(cx,h+.02,cz,.028,M.blossom); });
  for(const [x,z,h] of [[2.56,-1.0,.98],[-2.1,-1.36,.8]]){ o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.1,.13,M.brick,0,16); o.disc(x,y+.13,z,.115,.025,M.brick,0,16); }); o.tree(x,y+.12,z,h,M.leaf); }
  // ---- bunting and warm bulbs along the walls (close to them, so their shadows stay small)
  const swag=(a,b,sag,n,flags,bulbs)=>{ const P=t=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*t-(i===1?sag*4*t*(1-t):0)), C=[M.cream,M.brass,M.leaf2,M.blossom,M.slate]; o.as(...P(.5),0,0,()=>{ for(let i=0;i<n;i++) o.beam(P(i/n),P((i+1)/n),.005,M.walnut,0,3); for(let i=0;i<flags;i++){ const e=.32/flags, m=(i+.5)/flags, p=P(m-e), q=P(m+e), d=P(m); d[1]-=.115; o.quad3(p,d,q,C[i%5]); } for(let i=0;i<bulbs;i++){ const p=P((i+.5)/bulbs); o.beam(p,[p[0],p[1]-.02,p[2]],.006,M.ink,0,4); bead(p[0],p[1]-.042,p[2],.024,[1,.66,.28],2.8); } }); };
  for(let i=0;i<4;i++){ const a=-2.42+i*1.21; swag([a,2.37,-1.56],[a+1.21,2.37,-1.56],.12,8,8,0); swag([a,2.37,-1.54],[a+1.21,2.37,-1.54],.27,8,0,7); }
  for(let i=0;i<2;i++){ const a=1.3-i*1.43; swag([-2.36,2.37,a],[-2.36,2.37,a-1.43],.12,8,9,0); swag([-2.34,2.37,a],[-2.34,2.37,a-1.43],.27,8,0,8); }
  // ---- on their feet: friends chatting, two dancing, a waiter offering glasses, two more crossing the room
  for(const [x,z,b,v] of [[-.78,-.62,false,1],[-.62,-.5,true,0],[.82,-.72,false,0],[.98,-.6,true,1],[2.62,-.42,false,1],[-.98,1.0,false,0],[-.62,2.2,false,1],[-.48,2.3,true,0]]) guest(x,z,b,v);
  const IV={col:[1,.95,.85],b:1.5,v:0}, legs=s=>(s*2.9)%1<.5, tray=(x,z)=>{ const p=at(x,y,z,.07,.25,.07); o.as(...p,1,0,()=>{ o.disc(p[0],p[1],p[2],.075,.008,M.brass,0,18); for(const [u,w] of [[0,-.035],[.035,.02],[-.035,.02]]) o.beam([p[0]+u,p[1]+.008,p[2]+w],[p[0]+u,p[1]+.055,p[2]+w],.010,[.5,.29,.08],.4,6); }); };
  who(-1.12,y,1.12,s=>s>.5&&front(s)&&legs(s),IV); tray(-1.12,1.12);
  const A=[-.95,-.24], B=[2.5,-.3], ws=who(A[0],y,A[1],s=>s>.5&&front(s)&&legs(s),{...IV,to:[B[0],y,B[1]],speed:.07,phase:.2,loop:1}); who(B[0],y,B[1]-.1,()=>true,{...IV,to:[A[0],y,A[1]-.1],speed:.07,phase:.2,loop:1}); const k=o.f.length; o.f[k-7]=ws; o.f[k-9]=o.f[k-29];
  for(const [a,b,d] of [[A,B,0],[B,A,-.1]]) for(const u of [-.03,0,.03]) o.dot([a[0]+.07+u,y+.29,a[1]+d+.07],AM,.028,[b[0]+.07+u,y+.29,b[1]+d+.07],.07,.2);
  // ---- the planner, in amber, with a clipboard
  const X=1.4, Z=1.9, d=[.23,0,.973], u=[.973,0,-.23]; let best=0, bs=.6; for(let s=.501;s<1;s+=.0007){ if(coat(s)>.2||back(s)) continue; const r=(s*13.7)%1, q=sin((5*(.8+r*.5)+s*60)*.37+r*9); if(q>best){ best=q; bs=s; } }
  who(X,y,Z,()=>true,{v:0}); o.f[o.f.length-7]=bs; o.f[o.f.length-9]=H; o.pool(X,y+.006,Z,.42,AM,.3,28);
  o.as(X,y,Z,1,0,()=>{ const c=[X-u[0]*.075+d[0]*.05,y+.17,Z-u[2]*.075+d[2]*.05], g=Math.atan2(d[0],d[2]), n=k=>[c[0]+d[0]*k,c[2]+d[2]*k]; o.box(c[0],c[1],c[2],.105,.135,.01,M.walnut,0,g); let q=n(.007); o.box(q[0],c[1]+.01,q[1],.085,.108,.006,M.paper,.15,g); for(let i=0;i<4;i++){ q=n(.011); o.box(q[0],c[1]+.03+i*.02,q[1],.06,.005,.002,M.ink,0,g); } q=n(.01); o.box(q[0],c[1]+.115,q[1],.04,.022,.014,M.brass,0,g); });
  o.dust(260,[4.6,2.6,3],CH,.012,.3);
  return {mood:.9,lamp:{p:[.1,t+.36,.8],c:[2.8,1.5,.62],r:1.5},cams:{wide:shot([.1,.95,.1],8,30,20),close:shot([.2,.62,.8],5.5,14,17)}}; };
}
{
// The planner: a doll's-house venue, five levels, open at the front. Before: everyone waits for one lift, out into the forecourt. After: a brass second stair deals itself out, step by step, and everybody walks up to lunch.
const PS=.83; // final size of one unit here
function venue(o,fixed){
  const Y=[.22,1.48,2.18,2.88,3.58], TOP=4.96, X0=-3.2, X1=3.2, Z0=-1.3, Z1=1.35, SL=.075, PH=.566, ZM=.5, SIT=.13, H=[...Y,TOP];
  const seg=(a,b,c,d,nu,nv,col,e=0)=>{ const q=(u,v)=>[0,1,2].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(d[i]*(1-u)+c[i]*u)*v); for(let i=0;i<nu;i++) for(let j=0;j<nv;j++) o.quad(q(i/nu,j/nv),q((i+1)/nu,j/nv),q((i+1)/nu,(j+1)/nv),q(i/nu,(j+1)/nv),typeof col==='function'?col(i,j):col,e); };
  const set=f=>o.as(0,0,0,0,0,f);
  // a floor: finished top, plaster below, a cream edge with a brass line
  const slab=(x0,x1,z0,z1,y,top,e=0,edge=true)=>set(()=>{ const nx=Math.max(1,Math.round((x1-x0)/.27)), nz=Math.max(1,Math.round((z1-z0)/.27));
    if(e) seg([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],1,1,top,e); else seg([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],nx,nz,top);
    seg([x0,y-SL,z0],[x1,y-SL,z0],[x1,y-SL,z1],[x0,y-SL,z1],Math.ceil(nx/2),Math.ceil(nz/2),mul(M.cream,.5));
    seg([x0,y-SL,z1],[x1,y-SL,z1],[x1,y,z1],[x0,y,z1],nx,1,M.cream); o.quad([x1,y-SL,z1],[x1,y-SL,z0],[x1,y,z0],[x1,y,z1],M.cream); o.quad([x0,y-SL,z0],[x0,y-SL,z1],[x0,y,z1],[x0,y,z0],M.cream);
    if(edge) o.box((x0+x1)/2,y-.012,z1+.012,x1-x0,.022,.024,M.brass); });
  const marble=(i,j)=>(i+j)%2?mul(M.ivory,.75):mul(M.slate,.9), carpet=(i,j)=>j===0?M.oak:mul(M.dado,1.5);
  const rail=(a,b,n,h=.21)=>set(()=>{ o.beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.013,M.brass,0,5); for(let i=0;i<=n;i++){ const p=lerp(a,b,i/n); o.beam(p,[p[0],p[1]+h,p[2]],.007,M.brass,0,3); } });

  o.dust(300,[6,4.5,5],CH,.012,.3); const air=o.p.length;
  // the base, the two front steps, the ground floor
  o.board(M.paving,3.12/PS);
  set(()=>{ o.box(0,F,.13,6.62,.06,3.1,M.stone); o.box(0,F+.06,.05,6.5,.055,2.86,mul(M.stone,1.25)); });
  slab(X0,X1,Z0,Z1,Y[0],marble);
  set(()=>{ for(let j=0;j<7;j++) for(let i=0;i<14;i++){ const x=-3.4+i*.52+(j%2)*.26, z=1.86+j*.29; if(Math.hypot(Math.abs(x)+.25,z+.13)<3.62) o.box(x,F,z,.5,.008,.27,mul(M.stone,.72+.32*((i*5+j*3)%7)/7)); } });
  // two solid walls with a cream cap; the front, the right and the top are open
  set(()=>{ const h=TOP-Y[0]+.1, y=Y[0]-.1; o.box(-.05,y,Z0-.06,X1-X0+.1,h,.1,M.wall); o.box(X0-.06,y,(Z0+Z1)/2-.03,.1,h,Z1-Z0+.08,M.wall);
    o.box(-.05,TOP,Z0-.05,X1-X0+.2,.06,.19,M.cream); o.box(X0-.05,TOP,(Z0+Z1)/2,.19,.06,Z1-Z0+.12,M.cream);
    for(let f=0;f<5;f++){ const tall=f===0||f===4, y0=Y[f], y1=H[f+1]-(f<4?SL:0), d=tall?.36:.17, m=y0+d;
      seg([X0,m,Z0],[X1,m,Z0],[X1,y1,Z0],[X0,y1,Z0],24,tall?5:3,M.wall); seg([X0,m,Z1],[X0,m,Z0],[X0,y1,Z0],[X0,y1,Z1],10,tall?5:3,M.wall);
      seg([X0,y0,Z0+.015],[X1,y0,Z0+.015],[X1,m,Z0+.015],[X0,m,Z0+.015],24,2,M.dado); seg([X0+.015,y0,Z1],[X0+.015,y0,Z0],[X0+.015,m,Z0],[X0+.015,m,Z1],10,2,M.dado);
      o.box(0,m,Z0+.02,X1-X0,.026,.05,M.cream); o.box(X0+.02,m,(Z0+Z1)/2,.05,.026,Z1-Z0,M.cream);
      if(tall){ for(let i=0;i<18;i++) o.box(X0+(i+.5)*(X1-X0)/18,y0+.07,Z0+.02,.27,.23,.02,mul(M.dado,1.5)); for(let i=0;i<8;i++) o.box(X0+.02,y0+.07,Z0+(i+.5)*(Z1-Z0)/8,.02,.23,.24,mul(M.dado,1.5)); }
      if(f<4) o.box(0,y1-.045,Z0+.025,X1-X0,.045,.05,M.cream); } });
  // tall windows with curtains below and above, small ones between
  const curtain=(x,y,h,w)=>set(()=>{ for(const s of [-1,1]) for(const k of [0,1,2]) o.beam([x+s*(w/2+.075+k*.032),y-.03,Z0+.05],[x+s*(w/2+.07+k*.03),y+h,Z0+.05],.02,mul(M.dado,1.7+.5*(k%2)),0,6); o.beam([x-w/2-.18,y+h+.01,Z0+.06],[x+w/2+.18,y+h+.01,Z0+.06],.012,M.brass,0,5); });
  for(const x of [-2.6,-1.65,-.7,.35]){ o.window('back',x,Y[4]+.47,Z0,.46,.82); curtain(x,Y[4]+.47,.86,.46); o.window('back',x,Y[0]+.45,Z0,.42,.66); } o.window('back',2.65,Y[4]+.47,Z0,.46,.82); curtain(2.65,Y[4]+.47,.86,.46);
  for(const z of [-.62,.68]){ o.window('left',X0,Y[4]+.47,z,.46,.82); o.window('left',X0,Y[0]+.45,z,.42,.66); }
  for(let f=1;f<4;f++) for(let i=0;i<7;i++){ const x=-2.85+i*.6, w=(i*5+f*3)%4; if(w===0) set(()=>{ o.box(x,Y[f],Z0+.02,.28,.5,.03,M.cream); o.box(x,Y[f],Z0+.04,.22,.46,.02,M.walnut); o.box(x+.07,Y[f]+.22,Z0+.055,.025,.025,.02,M.brass); }); else o.window('back',x,Y[f]+.24,Z0,.27,.27,'dusk',false); }
  // the middle floors: a gallery along the back, rooms to the right; the left side stays open for the stair
  for(let f=1;f<4;f++){ slab(X0,-.35,Z0,-.55,Y[f],carpet); slab(-.35,X1,Z0,ZM,Y[f],carpet); rail([f===1?-2.5:X0,Y[f],-.55],[-.35,Y[f],-.55],14); rail([-.35,Y[f],ZM-.03],[X1,Y[f],ZM-.03],24); rail([-.35,Y[f],-.55],[-.35,Y[f],ZM-.03],6); }
  set(()=>{ for(const [x,z] of [[-.35,ZM+.05],[1.42,ZM+.05],[X1-.06,ZM+.05],[X1-.06,Z1-.07]]){ o.beam([x,Y[0],z],[x,Y[4]-SL,z],.042,M.cream,0,10); o.box(x,Y[0],z,.13,.07,.13,M.cream); o.box(x,Y[4]-SL-.06,z,.13,.06,.13,M.cream); } });
  slab(X0,-2.5,-.55,Z1,Y[1],carpet); rail([X0,Y[1],Z1-.03],[-2.5,Y[1],Z1-.03],5);
  // the lunch floor, open where the stair comes up
  slab(X0,X1,Z0,-.16,Y[4],M.oak,7.7,false); slab(X0,-1.3,-.16,.56,Y[4],M.oak,7.7,false); slab(-.35,X1,-.16,.56,Y[4],M.oak,7.7,false); slab(X0,X1,.56,Z1,Y[4],M.oak,7.7);
  rail([-1.3,Y[4],-.16],[-.35,Y[4],-.16],6); rail([-1.3,Y[4],.56],[-.35,Y[4],.56],6); rail([-1.3,Y[4],-.16],[-1.3,Y[4],.56],5);
  // the first stair: narrow, behind the lift
  const N=[[2.3,Y[0]],[3.0,(Y[0]+Y[1])/2],[2.3,Y[1]],[3.0,Y[2]],[2.3,Y[3]],[3.0,Y[4]]];
  set(()=>{ for(let i=0;i<5;i++){ const z=i%2?-.75:-.35, [ax,ay]=N[i], [bx,by]=N[i+1], n=8, dx=(bx-ax)/n, dy=(by-ay)/n; for(let k=0;k<n;k++) o.box(ax+dx*(k+.5),ay+dy*k-.02,z,Math.abs(dx)+.012,dy+.02,.3,M.oak);
    for(const s of [-1,1]){ const zz=z+s*.16; o.quad([ax,ay-.1,zz],[bx,by-.12,zz],[bx,by+.03,zz],[ax,ay+.05,zz],M.cream); o.beam([ax,ay+.24,zz],[bx,by+.24,zz],.01,M.brass,0,4); for(let k=0;k<=5;k++){ const p=lerp([ax,ay,zz],[bx,by,zz],k/5); o.beam(p,[p[0],p[1]+.24,zz],.006,M.brass,0,3); } } } });

  // the lift: a brass frame with thin glass, and its warm little car
  const lx=1.62, lz=-.72, lw=.62, car=Y[0]+.01, up=(Y[4]-Y[0])/4, foot=[-.4,Y[0],.98], head=[-.35,Y[4],.2], LT=TOP+.1;
  set(()=>{ for(const a of [-1,1]) for(const b of [-1,1]) o.box(lx+a*lw/2,Y[0],lz+b*lw/2,.045,LT-Y[0],.045,M.brass);
    for(const y of [...Y.slice(1).map(v=>v-SL),LT-.05]){ for(const s of [-1,1]){ o.box(lx,y,lz+s*lw/2,lw,.06,.05,M.brass); o.box(lx+s*lw/2,y,lz,.05,.06,lw,M.brass); } } o.box(lx,Y[0]+.7,lz+lw/2+.02,lw+.08,.1,.07,M.cream); o.box(lx,LT,lz,lw+.14,.04,lw+.14,M.cream); o.box(lx,LT+.04,lz,lw*.6,.06,lw*.6,M.brass); });
  const pane=(a,b,c,d,k)=>{ for(const p of [a,b,c,a,c,d]) o.g.push(...p,.55,.7,1,k); }, gz=lz+lw/2, gx=lx+lw/2; pane([lx-lw/2,Y[0],gz],[gx,Y[0],gz],[gx,LT,gz],[lx-lw/2,LT,gz],.13); pane([gx,Y[0],gz],[gx,Y[0],lz-lw/2],[gx,LT,lz-lw/2],[gx,LT,gz],.16);
  o.as(lx,car,lz,5,up,()=>{ const q=lw-.1; o.box(lx,car,lz,q,.03,q,M.oak); o.box(lx,car+.63,lz,q,.04,q,M.brass); o.box(lx,car+.615,lz,q*.6,.015,q*.6,[1,.78,.45],1.5); o.box(lx,car+.03,lz-q/2+.02,q,.6,.02,M.cream,.45); for(const a of [-1,1]) for(const b of [-1,1]) o.box(lx+a*q/2,car,lz+b*q/2,.022,.65,.022,M.brass); });
  for(let i=0;i<3;i++) o.person(lx-.15+i*.15,car+.03,lz+.03+(i%2)*.09,CH,{h:PH,n:0,b:.7,loop:3,lift:up*4});
  // lamps
  o.chandelier(-.1,TOP-.62,.3,.44);
  for(const x of [.4,2.6]) set(()=>{ const y=Y[1]-SL; o.beam([x,y,.5],[x,y-.16,.5],.007,M.brass,0,4); o.disc(x,y-.2,.5,.1,.045,M.brass,0,14); o.disc(x,y-.25,.5,.07,.05,[1,.68,.32],1.4,12); });

  // the lunch: laid tables
  const tb=[[-2.55,.7],[-2.15,-.74],[-1.0,-.74],[.2,-.7],[.42,.74],[1.5,.74],[2.55,.74]], y4=Y[4], seats=[];
  tb.forEach(([x,z],t)=>{ o.cloth(x,y4,z,.28,mul(M.cream,.85),.34); const top=y4+.345;
    o.as(x,top,z,1,0,()=>{ o.disc(x,top,z,.03,.012,M.brass,0,10); o.beam([x,top,z],[x,top+.13,z],.012,M.paper,0,6); for(let i=0;i<6;i++){ const a=i/6*TAU+t*.7; o.disc(x+Math.cos(a)*.2,top,z+Math.sin(a)*.2,.05,.008,M.paper,0,10); } });
    o.as(x,top+.13,z,7,.3,()=>o.beam([x,top+.135,z],[x,top+.18,z],.011,[1,.66,.25],4,5));
    for(let i=0;i<6;i++){ const a=i/6*TAU+t*.7, px=x+Math.cos(a)*.46, pz=z+Math.sin(a)*.46; o.chair(px,y4,pz,-a-Math.PI/2,M.oak,mul(M.dado,1.6)); seats.push([px,y4,pz,(t*3+i*5)%6]); } });
  // outside: a tree, hedges, two lamps
  o.tree(-2.72,F,2.0,1.0); for(const [x,z,r] of [[-3.1,1.62,.16],[-2.35,2.42,.17],[-2.08,2.62,.13],[3.02,1.95,.15],[2.78,2.2,.17],[2.52,2.46,.13]]) o.clump(x,F+r*.6,z,r,M.leaf2);
  o.post(-1.7,F,2.86,.78); o.post(3.12,F,1.72,.78);
  // people who are there in both pictures
  for(const [x,f,z] of [[.35,1,.25],[.58,1,.3],[2.5,2,.25],[-.05,3,.28],[.95,3,.2],[1.15,3,.3],[-1.5,2,-.75],[-2.6,1,-.75]]) o.person(x,Y[f],z,CH,{h:PH,n:0,b:.5});
  for(const [x,y,z,q] of seats) if(q===0) o.person(x,y+SIT,z,CH,{h:PH,seated:true,n:0,b:.5});
  const flow=(path,gap,rate,{w=0,via=null}={})=>{ for(let i=1;i<path.length;i++){ const p=path[i-1], q=path[i], L=Math.hypot(...q.map((v,k)=>v-p[k])), n=Math.max(1,Math.round(L/gap)); for(let k=0;k<n;k++) o.person(p[0],p[1],p[2]+w,CH,{h:PH,to:[q[0],q[1],q[2]+w],speed:rate/n,phase:k/n,loop:1,n:0,b:1,via}); } };
  flow([[...N[0],-.35],[...N[1],-.35],[3.0,N[1][1],-.75],[...N[2],-.75],[...N[2],-.35],[...N[3],-.35],[...N[3],-.75],[...N[4],-.75],[...N[4],-.35],[...N[5],-.35]],.5,.4);
  // the cat: asleep on the steps nobody uses; later on the doorstep
  const cat=(x,y,z)=>o.as(x,y,z,8,.03,()=>{ const c=mul(M.brass,.8); o.clump(x,y+.055,z,.1,c,.62); o.clump(x+.1,y+.06,z+.03,.055,c,.9); for(const s of [-1,1]) o.box(x+.1+s*.025,y+.1,z+.03,.018,.03,.014,c); for(let i=0;i<7;i++){ const a=2.6-i*.33,b=a-.36; o.beam([x+Math.cos(a)*.12,y+.02,z+Math.sin(a)*.1],[x+Math.cos(b)*.12,y+.02,z+Math.sin(b)*.1],.017,c,0,5); } });

  const stack=[-1.75,F,2.15];
  if(fixed){
    // the brass stair unfolds: the lower flight slides out of the landing down to the guests, then the upper steps drop into place one by one, up to lunch.
    // calm() picks an anchor close to z whose own random number (hs in stage-lights.js) is near the middle, so that no step spins or comes out of turn
    const fr=v=>v-Math.floor(v), calm=(x,y,z)=>{ let best=z, d=9; for(let k=-8;k<=8;k++){ const c=z+k*.05/PS, p=[x,y,c].map(v=>fr(Math.floor(v*PS*20)*.05*.3183+.17)*19), e=Math.abs(fr(p[0]*p[1]*p[2]*(p[0]+p[1]+p[2]))-.5)+Math.abs(k)*.004; if(e<d){ d=e; best=c; } } return [x,y,best]; };
    const A0=[-.45,Y[0],.98], A1=[-2.5,Y[1],.98], B0=[-2.5,Y[1],.2], B1=[-.35,Y[4],.2], nA=13, nB=19; let k=0;
    for(const [a,b,w,n] of [[A0,A1,.74,nA],[B0,B1,.62,nB]]){ const dx=(b[0]-a[0])/n, dy=(b[1]-a[1])/n; for(let i=0;i<n;i++,k++){ const x0=a[0]+dx*i, x1=x0+dx, y0=a[1]+dy*i, y1=y0+dy, x=(x0+x1)/2, z=a[2];
      o.as(...calm(k<nA?(-2.05-1.1*k/nA)/PS:x+.2,k<nA?Y[1]-.09:y0,z),1,0,()=>{ o.box(x,y1-.035,z,Math.abs(dx)+.03,.035,w,mul(M.brass,1.15),.06); o.box(x1-dx*.1,y0-.02,z,.02,dy,w,mul(M.brass,.5));
        for(const s of [-1,1]){ const zi=z+s*w/2, zo=zi+s*.035, lo=-.13, hi=.05, c=mul(M.brass,.85); for(const zz of [zi,zo]) o.quad([x0,y0+lo,zz],[x1,y1+lo,zz],[x1,y1+hi,zz],[x0,y0+hi,zz],c,.04); o.quad([x0,y0+hi,zo],[x1,y1+hi,zo],[x1,y1+hi,zi],[x0,y0+hi,zi],mul(M.brass,1.2),.05); o.quad([x0,y0+lo,zi],[x1,y1+lo,zi],[x1,y1+lo,zo],[x0,y0+lo,zo],mul(c,.5));
          const zm=(zi+zo)/2; o.beam([x0,y0+.29,zm],[x1,y1+.29,zm],.017,mul(M.brass,1.2),.08,5); o.beam([x,y1-dy/2,zm],[x,y1-dy/2+.29,zm],.008,M.brass,0,4); } }); } }
    for(const s of [-1,1]) o.as(...calm(-2/PS,Y[1]-.09,.98+s*.1),1,0,()=>{ const z=.98+s*.39; o.box(-.42,Y[0],z,.07,.36,.07,M.brass); o.disc(-.42,Y[0]+.36,z,.05,.05,mul(M.brass,1.3),.1,10); });
    cat(-1.95,F+.06,1.56);
    for(const [x,y,z,q] of seats) if(q>0&&q!==5) o.person(x,y+SIT,z,CH,{h:PH,seated:true,n:0,b:.85,via:head});
    for(const [x,z] of [[-1.75,.95],[-1.55,1.12],[-.35,1.12],[-.12,1.0],[.98,1.15],[2.03,1.14],[-1.6,-.1],[.75,-.05],[.98,.06],[2.2,.0],[2.4,.12]]) o.person(x,y4,z,CH,{h:PH,n:0,b:.85,via:head});
    flow([[2.1,Y[0],-.05],[-.4,Y[0],.98],[-2.5,Y[1],.98],[-2.82,Y[1],.6],[-2.5,Y[1],.2],[-.35,Y[4],.2],[.75,Y[4],.1]],.42,.75,{w:-.14,via:foot});
    flow([[1.3,F,2.3],[.95,Y[0],1.25],[-.4,Y[0],.98],[-2.5,Y[1],.98],[-2.82,Y[1],.6],[-2.5,Y[1],.2],[-.35,Y[4],.2],[.6,Y[4],.05]],.45,.8,{w:.14,via:foot});
    for(const [x,y,z] of [[1.55,Y[0],-.12],[1.78,Y[0],-.02],[-1.7,Y[0],-.5],[-1.5,Y[0],-.6],[2.62,Y[0],.98],[2.84,Y[0],.88],[-.75,F,2.5],[-.53,F,2.6],[2.0,F,2.35],[2.2,F,2.25],[.35,F,3.0],[.75,F,1.95]]) o.person(x,y,z,CH,{h:PH,n:0,b:.6}); }
  else {
    // one line on one red carpet: from the lift, folded through the lobby, out of the door
    const Q=[[1.62,Y[0],-.3],[1.62,Y[0],.1],[-2.75,Y[0],.1],[-2.75,Y[0],.88],[2.68,Y[0],.88],[2.68,Y[0],1.3],[2.68,F,1.95],[-.95,F,1.95]], cw=.21; let L=0; const cum=[0]; for(let i=1;i<Q.length;i++) cum.push(L+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][2]-Q[i-1][2]));
    for(let i=1;i<Q.length;i++){ const a=Q[i-1], b=Q[i], l=cum[i]-cum[i-1], n=Math.max(1,Math.round(l/.5)), al=Math.abs(b[0]-a[0])>.01; for(let k=0;k<n;k++){ let p=lerp(a,b,k/n), q=lerp(a,b,(k+1)/n); if(p[0]>q[0]||p[2]>q[2]) [p,q]=[q,p]; const x0=p[0]-(al?0:cw), x1=q[0]+(al?0:cw), z0=p[2]-(al?cw:0), z1=q[2]+(al?cw:0);
        if(i===6){ if(k===0) o.as(2.68,F,1.6,1,0,()=>{ o.box(2.68,Y[0]-.045,1.52,cw*2,.055,.36,M.red); o.box(2.68,F,1.82,cw*2,.012,.3,M.red); }); continue; }
        o.as((x0+x1)/2,p[1],(z0+z1)/2,1,0,()=>o.box((x0+x1)/2,p[1],(z0+z1)/2,x1-x0,.012,z1-z0,M.red)); } if(i<Q.length-1&&i!==5) o.box(b[0],b[1],b[2],cw*2,.013,cw*2,M.red); }
    for(let d=.05;d<L;d+=.185){ let i=1; while(cum[i]<d) i++; const t=(d-cum[i-1])/(cum[i]-cum[i-1]), a=Q[i-1], b=Q[i], y=i===6?(t<.55?Y[0]:F):a[1]; o.person(a[0]+(b[0]-a[0])*t+o.j(.05),y,a[2]+(b[2]-a[2])*t+o.j(.06),CH,{h:PH,n:0,b:.8,via:foot}); }
    // brass posts and a navy rope between the folds
    for(let x=-2.3;x<=2.1;x+=.88){ const z=.47, y=Y[0]; o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.05,.018,M.brass,0,12); o.beam([x,y,z],[x,y+.3,z],.012,M.brass,0,6); o.disc(x,y+.3,z,.022,.02,M.brass,0,8); if(x<1.9) for(let k=0;k<6;k++){ const f=t=>[x+.88*t,y+.27-.08*Math.sin(t*Math.PI),z]; o.beam(f(k/6),f((k+1)/6),.012,M.navy,0,5); } }); }
    // the small red light over the lift door
    o.as(lx,Y[0]+.8,lz+lw/2+.04,1,0,()=>o.disc(lx,Y[0]+.8,lz+lw/2+.04,.055,.075,[1,.07,.035],2.2,14));
    // the stairwell is closed, and the steps of the second stair lie outside, tied up; a cat likes them
    for(const z of [-.12,.52]) o.as(-.35,y4,z,1,0,()=>o.beam([-.35,y4,z],[-.35,y4+.3,z],.014,M.brass,0,6)); o.as(-.35,y4,.2,1,0,()=>{ for(let k=0;k<6;k++){ const f=t=>[-.35,y4+.27-.07*Math.sin(t*Math.PI),-.12+.64*t]; o.beam(f(k/6),f((k+1)/6),.013,M.navy,0,5); } });
    for(let i=0;i<5;i++) o.box(stack[0]+(i%2)*.02,F+i*.048,stack[2]+(i%3-1)*.015,.72,.036,.3,mul(M.brass,.8+.1*(i%3)),0,.06*(i%3-1));
    o.as(stack[0],F,stack[2],1,0,()=>{ for(const s of [-.2,.2]) o.box(stack[0]+s,F,stack[2],.03,.24,.335,M.navy); }); cat(stack[0]-.03,F+.24,stack[2]); }
  o.p.length=air; // only the dust, the same in both, so nothing swirls when the picture changes

  // each room's own lamplight, laid on its walls and floors
  const LM=[], add=(x,y,z,c,k,r,f)=>LM.push([x,y,z,c[0]*k,c[1]*k,c[2]*k,r*r,Y[f]-.02,H[f+1]-SL+.02]), warm=[1,.72,.44], W=fixed?.8:.42;
  for(const x of [-2.2,0,2.2]){ add(x,Y[0]+1.0,.2,warm,W,1.7,0); add(x,y4+.9,.3,warm,W*.45,1.6,4); } for(let f=1;f<4;f++) for(const x of [-1.8,.2,1.4,2.7]) add(x,Y[f]+.5,.2,warm,W*.8,1.1,f);
  const s=o.s; for(let i=0;i<s.length;i+=14){ if(s[i+9]>.4) continue; const x=s[i],y=s[i+1],z=s[i+2],nx=s[i+3],ny=s[i+4],nz=s[i+5], yy=y+ny*.03; if(x<X0-.02||z<Z0-.01||z>Z1+.04||y<Y[0]-.05) continue; let r=0,g=0,b=0;
    for(const l of LM){ if(yy<l[7]||yy>l[8]) continue; const dx=l[0]-x,dy=l[1]-y,dz=l[2]-z, q=dx*dx+dy*dy+dz*dz, k=(Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.sqrt(q+.01))*.8+.22)/(1+q/l[6]*2.6); r+=l[3]*k; g+=l[4]*k; b+=l[5]*k; }
    const m=Math.max(r,g,b,.001); s[i+6]*=.6+.4*r/m; s[i+7]*=.6+.4*g/m; s[i+8]*=.6+.4*b/m; s[i+9]+=m; }
  return {mood:fixed?1:-.35, edge:[.12,.08,.04], lamp:fixed?{p:[-1.3,2.4,1.5],c:[2.4,1.5,.65],r:1.5}:{p:[1.62,1.15,.1],c:[2.2,.32,.2],r:.7},
    cams:{open:shot([-1.1,.95,.4],6.3/PS,32,11,{far:1.8}),queue:shot([-.35,.95,.3],6.3/PS,20,16,{far:2}),top:shot([-.25,3.9,.1],7.2/PS,20,20,{far:1.75})}};
}
S.planner=o=>venue(o,false); S.plannerFix=o=>venue(o,true);
FIT.planner={s:PS,man:1};
}
{
// The Clarke Prize Environmental Design Challenge: three student teams at their tables in a card model of an imagined valley, dry and then green. An illustration.
let LAY=null;
function valley(o,green){
  const R=3.02, SOIL=[.085,.042,.024], G=.36, WATER=[.030,.072,.185], AMB=[1,.62,.22];
  const riv=z=>.35+.2*z+.22*Math.sin(z*1.5+.3), wid=z=>.19+.03*(z+3)/3;
  const S4=(p,n,c,e=0)=>o.s.push(...p,...n,...c,e,...o.spin);
  // a round tapering thing: tower, chimney, tree trunk
  const taper=(x,y,z,r0,r1,h,col,n=14)=>{ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU, P=(t,r,v)=>[x+Math.cos(t)*r,y+v,z+Math.sin(t)*r], N=t=>[Math.cos(t),.05,Math.sin(t)]; for(const [t,r,v] of [[a,r0,0],[a,r1,h],[b,r1,h],[a,r0,0],[b,r1,h],[b,r0,0]]) S4(P(t,r,v),N(t),col); o.tri([x,y+h,z],P(b,r1,h),P(a,r1,h),[0,1,0],col); } };
  o.board(SOIL);
  // ---- the ground: three sheets, the upper two cut open by the river
  const zs=[]; for(let i=0;i<=72;i++) zs.push(-R*Math.cos(i/72*Math.PI));
  const X=z=>Math.sqrt(Math.max(0,R*R-z*z)), FLAT=green?mul(M.grass,1.15):[.36,.225,.105], BED=green?mul(M.navy,1.5):[.15,.085,.045];
  const sheet=(y0,y1,gap,top,edge)=>{ for(let i=0;i<72;i++){ const a=zs[i], b=zs[i+1], A=X(a), B=X(b), cut=(z,s)=>{ const q=riv(z)+s*(wid(z)+gap), e=X(z); return Math.max(-e,Math.min(e,q)); };
      for(const [l0,l1,r0,r1,s] of gap<0?[[-A,-B,A,B,0]]:[[-A,-B,cut(a,-1),cut(b,-1),-1],[cut(a,1),cut(b,1),A,B,1]]){
        if(r0-l0>1e-4||r1-l1>1e-4){ for(const T of [[[l0,a],[l1,b],[r1,b]],[[l0,a],[r1,b],[r0,a]]]) o.tri(...T.map(p=>[p[0],y1,p[1]]),[0,1,0],top); }
        const wall=(x0,x1,n0,n1,c)=>{ for(const [x,z,y,n] of [[x0,a,y0,n0],[x1,b,y0,n1],[x1,b,y1,n1],[x0,a,y0,n0],[x1,b,y1,n1],[x0,a,y1,n0]]) S4([x,y,z],n,c); };
        const rim=(x,z)=>[x/R,0,z/R];
        if(s<=0) wall(l0,l1,rim(l0,a),rim(l1,b),edge); if(s>=0) wall(r0,r1,rim(r0,a),rim(r1,b),edge);
        if(s<0) wall(r0,r1,Math.abs(r0)>A-1e-4?rim(r0,a):[1,0,0],Math.abs(r1)>B-1e-4?rim(r1,b):[1,0,0],edge); if(s>0) wall(l0,l1,Math.abs(l0)>A-1e-4?rim(l0,a):[-1,0,0],Math.abs(l1)>B-1e-4?rim(l1,b):[-1,0,0],edge); } } };
  o.as(0,0,0,0,0,()=>{ sheet(F,.2,-1,BED,mul(SOIL,.75)); sheet(.2,.28,0,green?M.leaf2:mul(M.stone,.9),mul(SOIL,1.7)); sheet(.28,G,.12,FLAT,green?mul(M.leaf,1.1):mul(M.stone,1.05)); });
  // ---- two hills of stacked card
  const HILL=[{x:-1.45,z:-1.3,n:14,R:1.72,f:.78,s:1.3,d:0,px:-.3},{x:1.7,z:-1.4,n:11,R:1.6,f:.84,s:4.1,d:.012,px:.22}], ST=.116, lay=LAY||[];
  if(!LAY) for(const h of HILL) for(let i=0;i<h.n;i++){ const t=i/h.n, k=(1-t)*.62+.26*Math.pow(1-t,3)+.13, cx=h.x+h.px*t, cz=h.z-.34*t, L=[]; for(let j=0;j<72;j++){ const a=j/72*TAU, c=Math.cos(a), s=Math.sin(a);
      let r=h.R*k*(1+.17*Math.cos(a*2+.3*t)+.12*Math.sin(a*3+h.s*2-t*1.6)+.055*Math.sin(a*5+h.s+t*2.5)+.02*Math.sin(a*9+t*5+h.s))*(s>0?1-(1-h.f)*s:1);
      for(let q=.1;q<r;q+=.05){ const x=cx+c*q, z=cz+s*q; if(Math.hypot(x,z)>R-.015||Math.abs(x-riv(z))<wid(z)+.17+.03*i){ r=q; if(Math.hypot(x,z)>R-.015){ const B=cx*c+cz*s; r=-B+Math.sqrt(Math.max(0,B*B-cx*cx-cz*cz+(R-.015)**2)); } break; } } L.push(r); }
    lay.push({cx,cz,L,y:G+h.d+i*ST,i,t}); }
  LAY=lay; const ht=(x,z)=>{ let y=G; for(const l of lay){ const dx=x-l.cx, dz=z-l.cz, j=Math.round((Math.atan2(dz,dx)/TAU+1)*72)%72; if(Math.hypot(dx,dz)<l.L[j]-.02) y=Math.max(y,l.y+ST); } return y; };
  o.as(0,0,0,0,0,()=>{ for(const l of lay){ const c=green?mul(lerp(M.grass,M.leaf2,l.t),l.i%2?1.2:1.02):l.i%3===1?[.24,.15,.078]:mul([.40,.262,.135],l.i%3?1:1.18), e=mul(c,green?.7:.6), P=(j,v)=>{ const a=j/72*TAU, r=l.L[j%72]; return [l.cx+Math.cos(a)*r,l.y+v,l.cz+Math.sin(a)*r]; }, N=j=>{ const p=P((j+71)%72,0), q=P((j+1)%72,0), n=[q[2]-p[2],0,p[0]-q[0]], d=Math.hypot(...n)||1; return n.map(v=>v/d); };
      for(let j=0;j<72;j++){ o.tri([l.cx,l.y+ST,l.cz],P(j,ST),P(j+1,ST),[0,1,0],c); const n=N(j), m=N((j+1)%72); for(const [p,q] of [[P(j,0),n],[P(j+1,0),m],[P(j+1,ST),m],[P(j,0),n],[P(j+1,ST),m],[P(j,ST),n]]) S4(p,q,e); } } });
  // ---- the town
  const homes=[[-.78,.02,.12,.44,.36,.3,M.cream,M.brick],[-.2,-.3,-.1,.36,.34,.36,M.ivory,M.slate],[1.13,.0,-.12,.4,.34,.34,M.cream,M.slate],[1.72,.1,.1,.44,.36,.28,M.ivory,M.brick],[2.36,.02,.3,.38,.34,.32,M.cream,M.walnut],[1.38,-.56,.05,.38,.32,.32,M.ivory,M.brick]], roofs=[];
  homes.forEach(([x,z,ry,w,d,h,wall,roof],n)=>{ const y=ht(x,z), c=Math.cos(ry), s=Math.sin(ry), P=(u,v,q)=>[x+u*c+q*s,y+v,z-u*s+q*c], rh=.2, ov=.05, W=w/2, D=d/2; roofs.push([P,W,D,h,rh]);
    const lit=green?[[.95,.44,.09],1.5]:[M.glass,.05], face=(u0,v0,u1,v1,q,col,e=0)=>o.quad(P(u0,v0,q),P(u1,v0,q),P(u1,v1,q),P(u0,v1,q),col,e), side=(q0,v0,q1,v1,u,col,e=0)=>o.quad(P(u,v0,q0),P(u,v0,q1),P(u,v1,q1),P(u,v1,q0),col,e);
    o.as(x,y,z,1,0,()=>{ const b=(u,v,q,a,k,g,col)=>{ const p=P(u,v,q); o.box(p[0],p[1],p[2],a,k,g,col,0,ry); };
      b(0,-.03,0,w+.05,.06,d+.05,M.stone); b(0,.03,0,w,h-.03,d,wall); for(const u of [-W,W]) o.tri(P(u,h,D),P(u,h,-D),P(u,h+rh*.93,0),[u>0?c:-c,0,u>0?-s:s],wall);
      for(const q of [1,-1]) for(let k=0;k<4;k++){ const t0=k/4, t1=(k+1)/4, a=q*(D+ov)*(1-t0), g=q*(D+ov)*(1-t1), v0=h-.045+(rh+.045)*t0, v1=h-.045+(rh+.045)*t1, U=W+ov, col=mul(roof,k%2?1.25:1.05); o.quad(P(-U,v0+.035,a),P(U,v0+.035,a),P(U,v1+.022,g),P(-U,v1+.022,g),col); o.quad(P(-U,v0,a),P(U,v0,a),P(U,v0+.035,a),P(-U,v0+.035,a),mul(roof,.7)); for(const u of [-U,U]) o.quad(P(u,v0,a),P(u,v0+.035,a),P(u,v1+.022,g),P(u,v1-.01,g),mul(M.cream,.8)); }
      b(0,h+rh+.005,0,w+ov*2+.02,.03,.04,mul(roof,.8)); if(n%2) b(-W*.5,h+.08,-D*.35,.07,.2,.07,M.brick);
      b(-W*.42,.03,D,.115,.2,.02,M.cream); b(-W*.42,.03,D+.008,.085,.18,.02,n%2?M.navy:M.walnut); b(-W*.42,.0,D+.05,.14,.03,.09,M.stone);
      for(const [u,k] of [[W*.42,.13]]){ b(u,k-.015,D,.15,.135,.02,M.cream); face(u-.058,k,u+.058,k+.105,D+.0125,...lit); b(u,k,D+.01,.012,.105,.012,M.cream); b(u,k+.045,D+.01,.116,.012,.012,M.cream); }
      for(const q of [-.45,.45]){ b(W,.115,q*D,.02,.135,.12,M.cream); side(q*D+.045,.13,q*D-.045,.235,W+.0125,...lit); b(W+.01,.13,q*D,.012,.105,.01,M.cream); } }); });
  // the bridge, and a cat asleep on it
  { const z=.62, x=riv(z), n=10, A=t=>G+.015+.1*Math.sin(t*Math.PI), L=.42; o.as(x,G,z,1,0,()=>{ for(let i=0;i<n;i++){ const t=i/n, u=(i+1)/n, x0=x-L+2*L*t, x1=x-L+2*L*u, a=A(t), b=A(u); o.quad([x0,a,z+.12],[x1,b,z+.12],[x1,b,z-.12],[x0,a,z-.12],mul(M.oak,i%2?1.15:.95)); for(const q of [.12,-.12]) o.quad([x0,a-.045,z+q],[x1,b-.045,z+q],[x1,b,z+q],[x0,a,z+q],M.walnut); for(const q of [.115,-.115]){ o.beam([x0,a+.1,z+q],[x1,b+.1,z+q],.01,M.oak,0,4); if(i%2===0) o.beam([x0,a,z+q],[x0,a+.1,z+q],.008,M.oak,0,4); } } });
    o.as(x-.02,A(.5),z+.02,8,.06,()=>{ o.clump(x-.02,A(.5)+.03,z+.02,.05,M.ink,.65); o.clump(x+.035,A(.5)+.045,z+.035,.028,M.ink); for(const q of [-.013,.013]) o.beam([x+.035+q,A(.5)+.06,z+.035],[x+.035+q*1.3,A(.5)+.085,z+.035],.006,M.ink,0,3); }); }
  { const way=[[-1.35,.98],[-1.05,.93],[-.75,.86],[-.45,.78],[-.18,.7],[1.2,.66],[1.4,.8],[-.5,1.2],[-.42,1.0]]; way.forEach(([x,z],i)=>o.disc(x,G,z,.085+.015*Math.sin(i*3),.012,mul(M.paving,1.7),0,9)); }
  // ---- the teams at their tables, one of each goes out to plant
  const T=[[-1.95,.98],[-.5,1.82],[1.92,1.3]], PLANT=[[-1.2,.52],[.22,1.28],[1.5,2.02]], TH=.21, CO5=[M.brass,M.cream,mul(M.slate,3),M.oak,mul(M.leaf2,2)];
  T.forEach(([x,z],t)=>{ o.cloth(x,G,z,.27,t===1?M.ivory:M.cream,TH); const y=G+TH+.004;
    o.as(x,y,z,1,0,()=>{ o.box(x-.02,y,z+.06,.27,.006,.19,mul(M.slate,1.1),0,.25+t); for(let k=0;k<3;k++) o.box(x-.02+(k-1)*.055,y+.006,z+.06-(k%2)*.03,.04,.003,.07,M.paper,0,.25+t); });
    for(const [dx,dz,ry] of [[-.12,-.12,.5+t],[.04,-.17,.15+t]]){ const q=[Math.cos(ry)*.1,0,-Math.sin(ry)*.1]; o.beam([x+dx-q[0],y+.024,z+dz-q[2]],[x+dx+q[0],y+.024,z+dz+q[2]],.022,M.paper,0,9); o.beam([x+dx-q[0]*.12,y+.024,z+dz-q[2]*.12],[x+dx+q[0]*.12,y+.024,z+dz+q[2]*.12],.024,M.brass,0,9); }
    // the little idea on each table: a hill with a tree, a turbine, a house
    const mx=x+.14, mz=z-.02; o.as(mx,y,mz,1,0,()=>{ o.disc(mx,y,mz,.085,.014,M.oak,0,18); o.disc(mx,y+.014,mz,.07,.014,M.leaf2,0,18); o.disc(mx-.01,y+.028,mz-.01,.05,.014,M.leaf,0,16);
      if(t===0){ o.beam([mx,y+.04,mz],[mx,y+.09,mz],.007,M.walnut,0,5); o.clump(mx,y+.12,mz,.045,M.leaf2); } else if(t===1){ o.beam([mx,y+.04,mz],[mx,y+.18,mz],.007,M.cream,0,6); for(let k=0;k<3;k++){ const a=k/3*TAU+.5; o.beam([mx,y+.18,mz+.01],[mx+Math.cos(a)*.075,y+.18+Math.sin(a)*.075,mz+.01],.006,M.cream,0,4); } } else { o.box(mx,y+.04,mz,.06,.045,.05,M.cream); for(const q of [1,-1]) o.quad([mx-.037,y+.08,mz+q*.033],[mx+.037,y+.08,mz+q*.033],[mx+.037,y+.115,mz],[mx-.037,y+.115,mz],M.brick); } });
    for(let i=0;i<5;i++){ const a=[.05,-.75,-1.57,-2.4,3.05][i]-.15+t*.06, px=x+Math.cos(a)*.47, pz=z+Math.sin(a)*.43, go=i===(t===0?0:t===1?0:4), col=CO5[(i+t*2)%5];
      if(go){ const p=PLANT[t]; const q=[p[0]-.2,ht(p[0]-.2,p[1]),p[1]]; o.person(...(green?q:[px,G,pz]),col,{h:.46,n:10,via:green?[px,G,pz]:q,to2:true}); }
      else o.person(px,G,pz,col,{h:.46,n:10}); } });
  // ---- everything below differs
  const CH3=[[-1.95,-.8,.78,1],[-.92,-1.0,.92,1.1],[2.2,-.98,.8,1]], TUR=[[-1.75,-1.72,1.5,1],[-.1,-2.35,1.75,.92],[1.62,-1.85,1.42,.95]];
  const chimney=([x,z,h,s])=>{ const y=ht(x,z); o.as(x,y,z,1,0,()=>{ o.box(x,y-.3,z,.31*s,.42,.31*s,mul(M.brick,.8)); o.box(x,y+.1,z,.35*s,.03,.35*s,M.stone); taper(x,y+.1,z,.125*s,.088*s,h,M.brick,18); for(let k=1;k<7;k++){ const t=k/7; o.disc(x,y+.1+h*t,z,(.125-.037*t)*s+.004,.014,mul(M.brick,.62),0,18); } o.disc(x,y+.1+h-.03,z,.115*s,.05,M.stone,0,18); o.disc(x,y+.12+h,z,.075*s,.004,M.ink,0,14); }); return y+.12+h; };
  if(!green){
    CH3.forEach((c,i)=>{ const top=chimney(c), [x,z]=c; [[.02,.12,.12],[.13,.34,.17],[.32,.58,.22],[.6,.8,.26],[.95,.96,.2]].forEach(([dx,dy,r],k)=>{ const a=x+dx*(i===2?.45:1), b=top+dy, d=z+.05*Math.sin(k*2+i); o.as(a,b,d,6,.02+.022*k,()=>{ o.clump(a,b,d,r,mul(M.stone,.95+.08*k),.8); o.clump(a+r*.75,b-r*.2,d+.05,r*.62,mul(M.stone,.85+.08*k),.8); }); }); });
    const z=2.2, x=riv(z); o.as(x,.2,z,1,0,()=>{ o.beam([x,.2,z],[x,.52,z],.014,M.walnut,0,6); o.box(x,.44,z+.018,.24,.15,.022,M.red); o.box(x,.505,z+.031,.17,.022,.006,M.cream); });
    for(let i=0;i<13;i++){ const q=-2.3+i*.41, a=riv(q)+.1*Math.sin(i*4.1); o.as(a,.2,q,1,0,()=>o.clump(a,.205,q,.035+.02*Math.abs(Math.sin(i*2.3)),mul(M.stone,1.1),.6)); }
    for(const [x,z,h] of [[-2.55,-.2,.62],[-1.35,-.35,.55],[.98,-1.0,.5],[2.62,-.55,.6],[-2.72,.75,.5],[.95,.75,.42]]){ const y=ht(x,z), C=mul(M.walnut,1.5); o.as(x,y,z,2,.01,()=>{ taper(x,y,z,.032,.014,h*.7,C,7); for(let k=0;k<6;k++){ const a=k*2.4+x*5, v=h*(.32+k*.075), r=h*(.3-.025*k), p=[x+Math.cos(a)*r,y+v+h*.26,z+Math.sin(a)*r], m=lerp([x,y+v,z],p,.55); o.beam([x,y+v,z],p,.0105,C,0,5); o.beam(m,[m[0]+Math.cos(a+1)*r*.4,m[1]+h*.17,m[2]+Math.sin(a+1)*r*.4],.007,C,0,4); } }); }
    o.dust(300,[5,3,3],CH,.012,.3);
    }
  else {
    // the river: one satin ribbon, a little proud of its bed
    o.as(0,0,0,0,0,()=>{ const N=90, P=(i,u)=>{ const z=-2.99+5.95*i/N, w=wid(z)+.004; return [riv(z)+u*w,.252+.006*Math.sin(z*9+u*2),z]; }, n=(i,u)=>{ const v=[.16*Math.sin(i*.55+u*2.2)-.12*u,1,.22*Math.cos(i*.8+u*1.7)], l=Math.hypot(...v); return v.map(q=>q/l); }, ok=p=>Math.hypot(p[0],p[2])<R+.01;
      for(let i=0;i<N;i++) for(let k=0;k<6;k++){ const u=-1+k/3, v=u+1/3, q=[[i,u],[i+1,u],[i+1,v],[i,u],[i+1,v],[i,v]].map(a=>[P(...a),n(...a)]); if(!q.every(a=>ok(a[0]))) continue; for(const [p,m] of q) S4(p,m,mul(WATER,.9+.22*Math.sin(p[2]*5+p[0]*6)),.1); }
      for(let i=0;i<34;i++){ const z0=-2.25+i*.145, f=.62*Math.sin(i*2.4), l=.05+.05*Math.abs(Math.sin(i*1.7)), y=.262, at=(t,d)=>{ const z=z0+t*l; return [riv(z)+wid(z)*(f+t*.16)+d*.0055*(1-t*t),y,z]; }; for(let k=0;k<6;k++){ const t=-1+k/3, u=t+1/3; o.tri(at(t,-1),at(u,-1),at(u,1),[0,1,0],[.16,.22,.42],.1); o.tri(at(t,-1),at(u,1),at(t,1),[0,1,0],[.16,.22,.42],.1); } } });
    // one chimney stays, grown over; turbines stand on the hills
    { const c=CH3[0], top=chimney(c), [x,z]=c, y=ht(x,z); for(let k=0;k<11;k++){ const a=k*1.25+.6, v=y+.08+k*.075, X1=x+Math.cos(a)*.1, Z1=z+Math.sin(a)*.1; o.as(X1,v,Z1,2,.01,()=>o.clump(X1,v,Z1,.085-.002*k,k%2?M.leaf:M.leaf2)); } o.tree(x,top-.04,z,.42,M.leaf2); }
    TUR.forEach(([x,z,H,s],i)=>{ const y=ht(x,z), hy=y+H, hz=z+.12, C=M.cream, L=.62*s; o.as(x,y,z,1,0,()=>{ o.disc(x,y-.01,z,.1,.04,M.stone,0,16); taper(x,y,z,.048*s,.026*s,H,C,14); o.box(x,hy-.04,z+.01,.085,.085,.2,C); 
        o.spin=[x,hy,0,-(.7+.12*i)]; for(let k=0;k<3;k++){ const a=k/3*TAU+i*.7, c=Math.cos(a), q=Math.sin(a), B=(r,w,d)=>[x+c*r-q*w,hy+q*r+c*w,hz+d], pr=[[.02,-.018,.022],[.16,-.02,.062],[.62,-.012,.03],[1,-.004,.008]]; for(let j=0;j<3;j++){ const [r0,a0,b0]=pr[j], [r1,a1,b1]=pr[j+1]; o.quad(B(r0*L,a0,.014),B(r1*L,a1,.01),B(r1*L,b1,0),B(r0*L,b0,0),mul(C,1.1)); o.quad(B(r0*L,b0,0),B(r1*L,b1,0),B(r1*L,a1,-.012),B(r0*L,a0,-.014),mul(C,.8)); o.quad(B(r0*L,a0,.014),B(r1*L,a1,.01),B(r1*L,a1,-.012),B(r0*L,a0,-.014),mul(C,.9)); } }
        for(let k=0;k<12;k++){ const a=k/12*TAU,b=(k+1)/12*TAU,r=.045; o.tri([x,hy,hz+.05],[x+Math.cos(a)*r,hy+Math.sin(a)*r,hz],[x+Math.cos(b)*r,hy+Math.sin(b)*r,hz],[Math.cos(a)*.6,Math.sin(a)*.6,.6],M.brass); } o.spin=[0,0,0,0]; }); });
    // solar panels on the front of the roofs
    roofs.forEach(([P,W,D,h,rh],i)=>{ if(i===1) return; const at=(u,t,k)=>P(u,h-.045+(rh+.045)*t+.05+k*.8,(D+.05)*(1-t)+k*.6), a=at(0,.5,0); o.as(...a,1,0,()=>{ const U=W*.86; o.quad(at(-U,.14,.012),at(U,.14,.012),at(U,.9,.012),at(-U,.9,.012),mul(M.cream,.9)); o.quad(at(-U,.14,-.02),at(U,.14,-.02),at(U,.14,.012),at(-U,.14,.012),M.cream); for(let c=0;c<4;c++) for(let r=0;r<2;r++){ const u0=-U+.012+c*(2*U-.012)/4, u1=u0+(2*U-.012)/4-.012, t0=.17+r*.36, t1=t0+.33; o.quad(at(u0,t0,.017),at(u1,t0,.017),at(u1,t1,.017),at(u0,t1,.017),mul(M.glass,1.3+.3*((c+r)%2)),.1); } }); });
    // trees: over the hills, never in front of the teams
    const put=[], free=(x,z,d)=>Math.hypot(x,z)<R-.22&&Math.abs(x-riv(z))>wid(z)+.26&&homes.every(h=>Math.hypot(h[0]-x,h[1]+.12-z)>.42)&&T.every(h=>Math.hypot(h[0]-x,h[1]-z)>.8)&&TUR.every(h=>Math.hypot(h[0]-x,h[1]-z)>.26)&&Math.hypot(CH3[0][0]-x,CH3[0][1]-z)>.36&&put.every(p=>Math.hypot(p[0]-x,p[1]-z)>d);
    for(let t=0;t<900&&put.length<25;t++){ const x=(o.r()-.5)*5.8, z=-2.7+o.r()*3; if(free(x,z,.36)) put.push([x,z,.4+.32*o.r()]); }
    PLANT.forEach(p=>put.push([...p,.36]));
    put.forEach(([x,z,h],i)=>o.tree(x,ht(x,z)-.01,z,h,i%9===4&&i<25?mul(M.blossom,.8):i%3?M.leaf:M.leaf2));
    // bushes along the water and the rim
    for(let i=0;i<16;i++){ const z=-.9+i*.24, s=i%2?1:-1, x=riv(z)+s*(wid(z)+.2+.04*Math.sin(i*3)); if(Math.abs(z-.62)<.25||Math.hypot(x,z)>2.85) continue; o.as(x,G,z,2,.01,()=>{ o.clump(x,G+.03,z,.075+.02*Math.sin(i*1.9),i%3?M.leaf2:M.leaf,.8); }); }
    for(let i=0;i<15;i++){ const a=(.12+i*.071)*Math.PI+.03*Math.sin(i*5), q=2.82, x=Math.cos(a)*q, z=Math.sin(a)*q; if(Math.abs(x-riv(z))<.42||i%5===2) continue; o.as(x,G,z,2,.01,()=>o.clump(x,G+.025,z,.07+.03*Math.abs(Math.sin(i*2.1)),i%4===1?mul(M.blossom,.75):i%2?M.leaf2:M.leaf,.8)); }
    for(let r=0;r<3;r++){ const z=1.66+r*.15, x0=-1.72+r*.1; o.as(x0,G,z,1,0,()=>{ o.box(x0,G,z,.62,.028,.085,mul(SOIL,.9)); for(let k=0;k<5;k++) o.clump(x0-.24+k*.12,G+.05,z,.038,r%2?M.leaf2:M.leaf); }); }
    o.dust(260,[5,3,3],CH,.012,.3);
  }
  return {mood:green?1:-.35,...(green?{lamp:{p:[1.5,.75,.55],c:[2.2,1.2,.45],r:.9}}:{}),cams:{open:shot([.02,1.05,.8],6.0,4,10,{far:1.9}),close:shot([-1.0,1.0,1.4],5.7,-4,11,{far:1.75}),teams:shot([-.05,.85,1.0],8,16,18)}};
}
S.clarke=o=>valley(o,false); S.clarkeFix=o=>valley(o,true);
}
{
// Virtual Office: a small open office. Before: the same paperwork all year, in towers taller than the people. After: one tidy stream of first drafts, and one person who checks and stamps each. An illustration.
function office(o,fix){
  const {X0,Z0}=o.room({wins:3,side:1}), y=F, DH=.25, AX=.85, AZ=1.42; // AX, AZ: the checking desk
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], unit=a=>{ const l=Math.hypot(...a)||1; return a.map(v=>v/l); }, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const ball=(c,r,col,n=12,e=0)=>{ const P=(i,j)=>{ const a=i/n*TAU, b=j/(n/2)*Math.PI; return [Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)]; }; for(let j=0;j<n/2;j++) for(let i=0;i<n;i++) for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const q=P(a,b); o.s.push(c[0]+q[0]*r[0],c[1]+q[1]*r[1],c[2]+q[2]*r[2],...unit([q[0]/r[0],q[1]/r[1],q[2]/r[2]]),...col,e,...o.spin); } };
  // a round thing facing the front, d thick
  const puck=(x,yy,z,R,d,col,n=24,e=0)=>{ o.beam([x,yy,z],[x,yy,z+d],R,col,e,n); for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; o.tri([x,yy,z+d],[x+Math.cos(a)*R,yy+Math.sin(a)*R,z+d],[x+Math.cos(b)*R,yy+Math.sin(b)*R,z+d],[0,0,1],col,e); } };
  // a turned shape: rings [radius, height]
  const lathe=(x,yy,z,pr,col,n=18)=>{ for(let k=0;k<pr.length-1;k++){ const [r0,h0]=pr[k],[r1,h1]=pr[k+1], s=unit([h1-h0,r0-r1,0]); for(let i=0;i<n;i++) for(const [a,t] of [[i,0],[i,1],[i+1,1],[i,0],[i+1,1],[i+1,0]]){ const g=a/n*TAU, r=t?r1:r0; o.s.push(x+Math.cos(g)*r,yy+(t?h1:h0),z+Math.sin(g)*r,Math.cos(g)*s[0],s[1],Math.sin(g)*s[0],...col,0,...o.spin); } } };
  // one sheet of paper: c the middle, u along its width, v along its height, both unit; printed lines on its face; mark: the stamp
  const sheet=(c,u,v,w=.2,h=.26,curl=0,mark=false,col=M.paper)=>{ const n=unit(cross(u,v)), P=(a,b,d=0)=>add(add(add(c,u,a*w),v,b*h),n,d+curl*(4*a*a-.5)), K=curl?4:1, T=.005;
    for(let i=0;i<K;i++){ const a=i/K-.5,b=(i+1)/K-.5; o.quad(P(a,-.5,T),P(b,-.5,T),P(b,.5,T),P(a,.5,T),col); o.quad(P(a,.5),P(b,.5),P(b,-.5),P(a,-.5),mul(col,.85)); o.quad(P(a,-.5),P(b,-.5),P(b,-.5,T),P(a,-.5,T),mul(col,.8)); }
    for(let k=0;k<5;k++){ const q=.34-k*.14, e=[.12,.36,.3,.36,.05][k]; if(mark&&k>2) continue; o.quad(P(-.36,q-.022,T+.002),P(e,q-.022,T+.002),P(e,q+.022,T+.002),P(-.36,q+.022,T+.002),mul(M.slate,k?1.5:.7)); }
    if(mark){ const m=[.1,-.22], C=14; for(let i=0;i<C;i++){ const a=i/C*TAU,b=(i+1)/C*TAU, R=.062; o.tri(P(m[0],m[1],T+.003),P(m[0]+Math.cos(a)*R/w,m[1]+Math.sin(a)*R/h,T+.003),P(m[0]+Math.cos(b)*R/w,m[1]+Math.sin(b)*R/h,T+.003),n,mul(M.brass,1.1)); } const L=(a,b)=>{ const d=unit([b[0]-a[0],b[1]-a[1],0]), t=.009, q=[-d[1]*t,d[0]*t], W=(p,s)=>P(m[0]+(p[0]+q[0]*s)/w,m[1]+(p[1]+q[1]*s)/h,T+.006); o.quad(W(a,-1),W(b,-1),W(b,1),W(a,1),M.navy); }; L([-.034,.002],[-.008,-.026]); L([-.01,-.026],[.036,.03]); } };
  // a stack of real sheets from yy up, h high; it leans a little. Every bundle is its own object, so a tower comes apart when it goes.
  const stack=(x,yy,z,h,lean=1,kind=3,w=.25,d=.3,seed=0)=>{ const T=.0145, n=Math.round(h/T), B=14; let ry=Math.sin(seed*9.1)*.3, X=x, Z=z; const lx=Math.sin(seed*5.3)*.00095*lean, lz=Math.cos(seed*3.7)*.0006*lean;
    for(let i=0;i<n;i+=B){ const y0=yy+i*T; o.as(X,y0+B*T/2,Z,kind,0,()=>{ const m=Math.min(B,n-i); for(let k=0;k<m;k++){ const q=Math.sin((i+k)*12.99+seed*7)*43.7, f=q-Math.floor(q), g=((i+k)*.618+seed)%1, tab=(i+k)%23===11; X+=lx; Z+=lz; o.box(X+(f-.5)*.02*lean,y0+k*T,Z+(g-.5)*.02*lean,w,T*.86,d,mul(tab?M.brass:M.paper,.66+.34*f),0,ry+(g-.5)*.16*lean); }
      if(i+B>=n) sheet([X,y0+m*T,Z],[Math.cos(ry),0,-Math.sin(ry)],[-Math.sin(ry),0,-Math.cos(ry)],w,d); }); ry+=Math.sin(i+seed*3)*.12*lean; X+=Math.sin(i*1.7+seed)*.012*lean; } return [X,yy+n*T,Z]; };
  // a green banker's lamp
  const lamp=(x,yy,z,col=M.leaf)=>o.as(x,yy,z,1,0,()=>{ o.disc(x,yy,z,.05,.014,M.brass,0,16); o.beam([x,yy,z],[x,yy+.17,z],.009,M.brass,0,6); const L=.085, n=8, Q=(i,s)=>{ const a=-.25+i/n*(Math.PI+.5); return [x+s*L,yy+.165+Math.sin(a)*.05,z+Math.cos(a)*.062]; }; for(let i=0;i<n;i++) o.quad(Q(i,-1),Q(i,1),Q(i+1,1),Q(i+1,-1),mul(col,1.5)); for(const s of [-1,1]) for(let i=1;i<n;i++) o.tri(Q(0,s),Q(i,s),Q(i+1,s),[s,0,0],mul(col,1.2)); o.beam([x-.06,yy+.165,z],[x+.06,yy+.165,z],.014,[1,.72,.36],fix?2.4:1,6); o.box(x,yy+.212,z,.03,.012,.03,M.brass); });
  const mug=(x,yy,z,col=M.cream)=>o.as(x,yy,z,1,0,()=>{ o.disc(x,yy,z,.024,.045,col,0,12); o.disc(x,yy+.0455,z,.018,.001,M.walnut,0,10); o.beam([x+.024,yy+.034,z],[x+.04,yy+.028,z],.005,col,0,4); o.beam([x+.04,yy+.028,z],[x+.026,yy+.01,z],.005,col,0,4); });
  // an oak desk, its front to us: a top with an edge, two drawer units, brass knobs
  const desk=(x,z,w=.84,d=.42,M_=M.oak)=>o.as(x,y,z,1,0,()=>{ o.box(x,y+DH-.03,z,w,.03,d,mul(M_,1.55)); o.box(x,y+DH-.045,z,w-.05,.015,d-.05,M.walnut); for(const s of [-1,1]){ const X=x+s*(w/2-.14); o.box(X,y,z,.21,DH-.045,d-.08,M_); for(let k=0;k<2;k++){ o.box(X,y+.025+k*.09,z+d/2-.04,.17,.075,.014,mul(M_,1.5)); o.box(X,y+.056+k*.09,z+d/2-.03,.045,.012,.014,M.brass); } } o.box(x,y+.07,z+.02,w-.4,DH-.12,.02,mul(M_,.8)); });
  const pot=(x,z,R,h)=>o.as(x,y,z,1,0,()=>lathe(x,y,z,[[R*.7,0],[R,h*.85],[R*1.12,h*.85],[R*1.12,h],[R*.9,h],[0,h*.9]],M.cream));
  // a person with a chosen face, hair and side (f), so nobody turns their back by chance
  const man=(x,yy,z,col,f,q={})=>{ const r=o.r; let k=0; o.r=()=>[.5,f][k++]??r(); o.person(x,yy,z,col,{h:.46,n:0,b:1.5,...q}); o.r=r; };

  // ---- the same in both pictures: the room and its furniture
  const RZ=.86; o.as(AX,y,RZ,0,0,()=>{ [[1.24,.008,M.brass],[1.2,.011,mul(M.navy,1.7)],[1.08,.013,mul(M.brass,.7)],[1.06,.015,mul(M.navy,1.7)]].forEach(([R,h,c])=>o.disc(AX,y,RZ,R,h,c,0,64)); });
  o.as(AX,y,AZ-.34,0,0,()=>{ o.box(AX,y,AZ-.36,.78,.09,.3,M.walnut); o.box(AX,y+.09,AZ-.36,.82,.014,.33,mul(M.oak,1.5)); });
  for(const [x,z] of [[AX+.1,.95],[-1.0,-.1]]) o.as(x,y+2.75,z,4,.012,()=>{ o.beam([x,y+2.75,z],[x,y+2.08,z],.007,M.brass,0,5); lathe(x,y+1.9,z,[[.2,0],[.17,.06],[.07,.14],[.03,.2]],mul(M.leaf,1.4),24); lathe(x,y+1.9,z,[[.205,-.012],[.205,.004]],M.brass,24); ball([x,y+1.9,z],[.05,.05,.05],[1,.74,.4],10,fix?2.2:.9); });
  const D=[[-1.15,-.78],[.15,-.8],[1.62,-.62]]; for(const [x,z] of D){ desk(x,z); o.chair(x,y,z-.36,0,M.oak,mul(M.slate,.9)); lamp(x-.3,y+DH,z+.02); } desk(AX,AZ,1.1,.44,mul(M.walnut,1.5)); lamp(AX+.44,y+DH,AZ-.08);
  // shelves with binders
  const BX=-.806, BW=.86; o.as(BX,y,Z0+.16,0,0,()=>{ const z=Z0+.19; for(const s of [-1,1]) o.box(BX+s*BW/2,y,z,.035,1.5,.24,M.oak); o.box(BX,y,z-.11,BW,1.5,.02,M.walnut); o.box(BX,y+1.5,z,BW+.1,.035,.28,mul(M.oak,1.4));
    for(let k=0;k<4;k++){ const Y=y+.05+k*.365; o.box(BX,Y-.025,z,BW,.025,.23,mul(M.oak,1.3)); let x=BX-BW/2+.03; while(x<BX+BW/2-.08){ const w=.052+o.r()*.022, h=.235+o.r()*.055, c=[M.slate,M.cream,M.leaf,M.oak,M.navy][Math.floor(o.r()*5)], gap=o.r()<.1; if(!gap){ o.box(x+w/2,Y,z+.01,w*.92,h,.18,mul(c,1.25)); o.box(x+w/2,Y+h*.52,z+.102,w*.58,h*.28,.003,M.paper); o.box(x+w/2,Y+h*.16,z+.102,w*.3,.016,.004,M.brass); } x+=w; } } });
  // a noticeboard with task cards, and a clock above it
  o.as(.806,y+1.1,Z0,0,0,()=>{ o.box(.806,y+.86,Z0+.025,.86,.62,.05,mul(M.oak,1.3)); o.box(.806,y+.9,Z0+.04,.78,.54,.03,mul(M.brass,.42)); for(let i=0;i<12;i++){ const x=.52+(i%4)*.19+o.r()*.02, Y=y+.94+Math.floor(i/4)*.165; o.box(x,Y,Z0+.06,.13,.12,.006,[M.paper,M.cream,mul(M.blossom,.0).map((v,k)=>M.leaf2[k]*1.5),mul(M.brass,1.2)][[0,1,3,0,2,0,1,0,3,0,0,2][i]]); o.box(x,Y+.1,Z0+.068,.016,.016,.008,M.walnut); } });
  o.as(.806,y+1.86,Z0,0,0,()=>{ puck(.806,y+1.84,Z0,.2,.05,M.brass,30); puck(.806,y+1.84,Z0+.012,.172,.045,M.paper,30); for(let i=0;i<12;i++){ const a=i/12*TAU; o.box(.806+Math.sin(a)*.143,y+1.833+Math.cos(a)*.143,Z0+.058,i%3?.01:.018,i%3?.01:.018,.003,M.ink); } puck(.806,y+1.84,Z0+.058,.014,.012,M.brass,10); });
  // the door
  o.as(2.13,y,Z0,0,0,()=>{ const x=2.13; o.box(x,y,Z0+.05,.42,1.12,.03,mul(M.walnut,1.7)); for(const s of [-1,1]) o.box(x+s*.225,y,Z0+.06,.05,1.17,.07,M.cream); o.box(x,y+1.12,Z0+.065,.54,.06,.09,M.cream); for(const [v,h] of [[.1,.36],[.54,.48]]) o.box(x,y+v,Z0+.068,.29,h,.012,mul(M.walnut,2.5)); ball([x-.155,y+.5,Z0+.095],[.022,.022,.022],M.brass,8); });
  // plants
  pot(-2.1,-1.3,.12,.2); o.tree(-2.1,y+.15,-1.3,.95,M.leaf); pot(-2.12,1.72,.13,.2); o.tree(-2.12,y+.15,1.72,.72,M.leaf2);
  o.as(BX+.24,y+1.535,Z0+.19,1,0,()=>{ lathe(BX+.24,y+1.535,Z0+.19,[[.04,0],[.06,.08],[.05,.08],[0,.07]],M.cream,12); o.clump(BX+.24,y+1.67,Z0+.19,.095,M.leaf2); });
  // the last stack: the cat is asleep on it, so it never moves
  const KX=2.32, KZ=1.28, [cx,ky,cz]=stack(KX,y,KZ,.3,.8,0,.3,.36,2.4), G=mul(M.ink,1.7);
  o.as(cx,ky,cz,8,.35,()=>{ ball([cx,ky+.062,cz],[.145,.075,.115],G,14); ball([cx-.095,ky+.06,cz+.085],[.058,.05,.052],G,12); for(const s of [-1,1]) o.quad3([cx-.095+s*.045-.02,ky+.092,cz+.085],[cx-.095+s*.045+.02,ky+.092,cz+.09],[cx-.095+s*.05,ky+.145,cz+.085],G); ball([cx-.095,ky+.045,cz+.13],[.024,.018,.016],M.cream,8); let p=null; for(let i=0;i<=9;i++){ const a=.1+i/9*2.1, q=[cx+Math.cos(a)*.155,ky+.028,cz+Math.sin(a)*.135]; if(p) o.beam(p,q,.022-.0008*i,i>7?M.cream:G,0,7); p=q; } });
  // people who keep their desks
  const AMB=[1,.56,.10], C1=[.80,.72,.58], C2=[.34,.48,.62], C3=[.36,.48,.28], C4=[.12,.19,.42], C5=[.62,.42,.26];
  man(D[0][0],y+.07,D[0][1]-.27,C2,.62,{seated:true}); man(D[1][0],y+.07,D[1][1]-.27,C1,.02,{seated:true}); man(AX-.07,y+.1,AZ-.26,AMB,.13);

  // ---- what changes. The machine stands where the biggest towers stood.
  const MX=-1.36, MZ=1.0;
  const W=[[[D[2][0],y+.07,D[2][1]-.27],[1.98,y,.12],C3,.08,1],[[-.7,y,1.72],[-2.1,y,1.12],C5,.35,0],[[2.2,y,-.75],[1.05,y,-1.22],C4,.17,0],[[-.02,y,1.3],[1.6,y,.16],C2,.54,0]];
  for(const [a,b,c,f,s] of W) man(...(fix?b:a),c,f,{seated:!!s&&!fix,v:s&&!fix?null:0,via:fix?a:b,to2:true});
  const hands=(h,m)=>o.as(.806,y+1.84,Z0+.06,1,0,()=>{ for(const [a,l,w] of [[h,.085,.011],[m,.125,.007]]) o.beam([.806,y+1.84,Z0+.064],[.806+Math.sin(a)*l,y+1.84+Math.cos(a)*l,Z0+.064],w,M.ink,0,5); });
  if(!fix){ hands(4.55,.9);
    const t=y+DH; let i=1; for(const [x,yy,z,h] of [
      [D[0][0]+.3,t,D[0][1],.9],[D[0][0]-.3,t,D[0][1]-.05,.5],[D[1][0]-.3,t,D[1][1]-.04,1.15],[D[1][0]+.3,t,D[1][1],.7],[D[2][0]+.3,t,D[2][1],.95],[D[2][0]-.05,t,D[2][1]+.06,.09],
      [AX-.36,t,AZ-.02,1.3],[AX+.27,t,AZ+.02,.44],[AX-.06,t,AZ+.05,.05],
      [-1.95,y,.55,1.45],[-1.5,y,.3,1.6],[-1.25,y,.95,1.15],[-1.8,y,1.05,.7],[-1.0,y,.45,.95],[-.32,y,.35,.95],[-.05,y,.62,1.3],[-.4,y,1.5,.35],[1.22,y,.15,1.1],[1.62,y,.5,.5],[-2.05,y,-.15,.9],[.8,y,-.1,.55]]) stack(x,yy,z,h,1,3,.25,.3,i++*1.37); stack(-.7,y+.2,1.8,.17,.8,1,.17,.21,4);
    // overdue: the one red thing
    o.as(AX-.1,t,AZ+.1,1,0,()=>{ const x=AX+.27,z=AZ+.03,Y=t+.452; o.box(x,Y,z,.27,.012,.29,M.red); for(const s of [-1,1]) o.box(x+s*.13,Y,z,.012,.06,.29,M.red); o.box(x,Y,z+.14,.27,.045,.012,M.red); o.box(x,Y,z-.14,.27,.06,.012,M.red); o.box(x,Y+.012,z,.22,.03,.25,M.paper); });
    for(let k=0;k<20;k++){ const a=k*GA+.4, q=.5+1.75*Math.sqrt((k+.5)/20), c=[Math.cos(a)*q,1.15+((k*.618)%1)*1.75,Math.sin(a)*q*.62+.15], g=o.r()*TAU, u=unit([Math.cos(g),(o.r()-.5)*.9,Math.sin(g)]), v=unit(cross(unit([o.r()-.5,1.1,.7+o.r()*.5]),u)); o.as(...c,3,.05+o.r()*.07,()=>sheet(c,u,v,.2,.26,.03)); }
  } else { hands(5.2,1.6);
    // the machine: cream and brass, like a small printing press
    const H=.62, B=mul(M.cream,1.05); o.as(MX,y,MZ,1,0,()=>{ o.box(MX,y,MZ,.74,.07,.52,M.walnut); o.box(MX,y+.07,MZ,.66,H-.07,.44,B); for(const Y of [.07,H-.03]) o.box(MX,y+Y,MZ,.69,.03,.47,M.brass); for(const s of [-1,1]) for(const q of [-1,1]) o.beam([MX+s*.33,y+.07,MZ+q*.22],[MX+s*.33,y+H,MZ+q*.22],.022,M.brass,0,8);
      // a barrel top, with the drum the paper runs over
      const n=12; for(let i=0;i<n;i++){ const a=i/n*Math.PI,b=(i+1)/n*Math.PI, P=(t,x)=>[MX+x,y+H+Math.sin(t)*.17,MZ+Math.cos(t)*.21]; for(const [t,x] of [[a,-.29],[a,.29],[b,.29],[a,-.29],[b,.29],[b,-.29]]) o.s.push(...P(t,x),0,Math.sin(t),Math.cos(t),...B,0,...o.spin); for(const s of [-1,1]) o.tri([MX+s*.29,y+H,MZ],P(a,s*.29),P(b,s*.29),[s,0,0],mul(B,.9)); for(const x of [-.29,0,.29]) o.beam(P(a,x),P(b,x),.012,M.brass,0,5); }
      // a warm little window with a sheet inside, and a drawer
      o.box(MX-.13,y+.24,MZ+.22,.29,.26,.02,M.brass); o.box(MX-.13,y+.262,MZ+.226,.246,.216,.02,[1,.66,.28],.75); sheet([MX-.13,y+.36,MZ+.25],[1,0,0],[0,1,0],.13,.16); o.box(MX-.13,y+.12,MZ+.22,.29,.075,.018,mul(M.oak,1.5)); o.box(MX-.13,y+.15,MZ+.235,.07,.014,.014,M.brass);
      // the tray where a task goes in
      lathe(MX-.12,y+H+.16,MZ,[[.05,0],[.06,.05],[.13,.14],[.14,.14],[.14,.155],[.12,.155],[.05,.06]],M.brass,20); });
    const wx=MX+.17, wy=y+.36; o.as(wx,wy,MZ+.24,1,0,()=>{ o.spin=[wx,wy,0,-1.3]; const R=.115, z=MZ+.265; for(let i=0;i<24;i++){ const a=i/24*TAU,b=(i+1)/24*TAU; o.beam([wx+Math.cos(a)*R,wy+Math.sin(a)*R,z],[wx+Math.cos(b)*R,wy+Math.sin(b)*R,z],.016,M.brass,0,6); } for(let i=0;i<5;i++){ const a=i/5*TAU; o.beam([wx,wy,z],[wx+Math.cos(a)*R,wy+Math.sin(a)*R,z],.009,M.brass,0,5); } puck(wx,wy,MZ+.22,.028,.07,M.walnut,12); o.spin=[0,0,0,0]; });
    // two brass rails: every draft glides down them to the checking desk
    const t=y+DH, E=[AX-.2,t+.012,AZ+.07], A=[MX+.36,y+.66,MZ+.02], N=10, at=s=>[A[0]+(E[0]-A[0])*s,A[1]+(E[1]-A[1])*s*s*(3-2*s)*.35+(E[1]-A[1])*s*.65+Math.sin(Math.min(1,s*1.02)*Math.PI)*.42*(1-.35*s),A[2]+(E[2]-A[2])*s], fr=s=>{ const u=unit(add(at(Math.min(1,s+.02)),at(Math.max(0,s-.02)),-1)), k=.75*Math.sin(Math.PI*Math.min(1,Math.max(0,s*.9+.1))), v=unit([0,Math.sin(k),-Math.cos(k)]); return [u,v]; };
    const rail=(s,q)=>{ const [u,v]=fr(s); return add(add(at(s),v,q*.085),unit(cross(u,v)),-.014); };
    o.as(...at(.5),1,0,()=>{ for(const q of [-1,1]) for(let i=0;i<30;i++) o.beam(rail(i/30*.95,q),rail((i+1)/30*.95,q),.011,M.brass,0,6); for(let i=1;i<14;i++) o.beam(rail(i/14*.95,-1),rail(i/14*.95,1),.007,M.brass,0,5); for(const s of [.3,.66]){ const p=rail(s,-1),q=rail(s,1), m=[(p[0]+q[0])/2,0,(p[2]+q[2])/2]; o.beam([m[0],y,m[2]],[m[0],(p[1]+q[1])/2-.05,m[2]],.013,M.brass,0,8); o.disc(m[0],y,m[2],.07,.02,M.brass,0,18); for(const e of [p,q]) o.beam([m[0],(p[1]+q[1])/2-.055,m[2]],e,.009,M.brass,0,5); } });
    const draw=i=>()=>{ const s=i/N; if(i<N) sheet(at(s),...fr(s),.17,.24); else sheet(E,[1,0,0],[0,0,-1],.17,.24); }, ST=[AX+.25,t+.1,AZ+.07];
    for(let i=0;i<N;i++) o.morph(...at(i/N),10,draw(i),draw(i+1));
    o.morph(...E,10,()=>sheet(E,[1,0,0],[0,0,-1],.17,.24,0,true),()=>sheet([ST[0],ST[1]+.004,ST[2]],[1,0,0],[0,0,-1],.17,.24,0,true));
    // the stamp: down as a sheet leaves, up while the next one comes
    const sx=E[0]+.02, sz=E[2]-.0; o.as(sx,t,sz,10,0,()=>{ o.spin=[0,.07,0,0]; const Y=t+.02; o.disc(sx,Y,sz,.046,.022,M.brass,0,16); lathe(sx,Y+.02,sz,[[.03,0],[.014,.022],[.012,.06],[.027,.085],[.029,.105],[.018,.124],[0,.13]],mul(M.walnut,1.6),14); o.spin=[0,0,0,0]; });
    stack(ST[0],t,ST[2],.087,.12,1,.17,.24,1); o.as(...ST,1,0,()=>sheet(ST,[1,0,0],[0,0,-1],.17,.24,0,true)); 
    mug(AX+.43,t,AZ+.13); mug(D[1][0]+.24,t,D[1][1]+.08,M.cream); mug(D[0][0]+.22,t,D[0][1]+.06,M.slate); o.as(D[0][0],t,D[0][1]+.06,1,0,()=>sheet([D[0][0],t+.002,D[0][1]+.06],[1,0,0],[0,0,-1],.18,.22)); o.as(D[2][0],t,D[2][1]+.06,1,0,()=>sheet([D[2][0]+.05,t+.002,D[2][1]+.06],[1,0,0],[0,0,-1],.18,.22));
    mug(1.98+.075,y+.27,.17); o.as(-2.02,y+.3,1.18,1,0,()=>sheet([-2.02,y+.31,1.19],[1,0,.1],[0,1,-.3],.09,.11,0,false,mul(M.brass,1.25)));
    for(const [x,z] of [[AX+.43,AZ+.02],...D.map(d=>[d[0]-.3,d[1]+.06])]) o.pool(x,t+.004,z,.17,AM,.4,20);
  }
  o.dust(300,[5,3,3],CH,.012,.3);
  return {mood:fix?1:-.35,gather:[MX+.1,y+.85,MZ],lamp:{p:[AX+.36,y+DH+.32,AZ+.2],c:fix?[2.6,1.5,.62]:[.8,.52,.3],r:fix?1.2:.8},cams:{open:shot([-.32,.7,1.0],5.6,32,11,{far:1.95}),close:shot([-.1,.6,1.1],5.7,16,17,{far:1.95})}};
}
S.office=o=>office(o,false); S.officeFix=o=>office(o,true);
}
{
// The Relationship Desk: a blossom tree in a small courtyard. Every branch reaches to a group of partners; one has gone bare.
function desk(o,back){
  const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k), unit=a=>{ const l=Math.hypot(...a)||1; return a.map(x=>x/l); }, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const v=(p,n,c)=>o.s.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],0,0,0,0,0), at=(a,R,y=F)=>[Math.cos(a)*R,y,Math.sin(a)*R];
  const WOOD=lerp(M.walnut,M.oak,.5), GREY=mul(M.stone,1.25), PINK=back?[.40,.198,.182]:[.55,.275,.185], DEEP=mul(PINK,.66), CREAM=lerp(M.cream,PINK,.2);
  // a smooth branch through the points of a cubic curve, thick at the start
  const curve=(p,t)=>{ const s=1-t; return [0,1,2].map(k=>s*s*s*p[0][k]+3*s*s*t*p[1][k]+3*s*t*t*p[2][k]+t*t*t*p[3][k]); };
  const limb=(p,r0,r1,col,n=9,m=8,pw=.8)=>{ let u=null, last=null; for(let i=0;i<=n;i++){ const t=i/n, c=curve(p,t), d=unit(add(curve(p,Math.min(1,t+.02)),curve(p,Math.max(0,t-.02)),-1)); u=unit(u?add(u,d,-(u[0]*d[0]+u[1]*d[1]+u[2]*d[2])):cross(d,Math.abs(d[1])>.8?[1,0,0]:[0,1,0])); const w=cross(d,u), r=r1+(r0-r1)*Math.pow(1-t,pw), ring=[];
      for(let j=0;j<=m;j++){ const a=j/m*TAU, q=u.map((x,k)=>x*Math.cos(a)+w[k]*Math.sin(a)); ring.push([add(c,q,r),q]); }
      if(last) for(let j=0;j<m;j++) for(const [P,N] of [last[j],last[j+1],ring[j+1],last[j],ring[j+1],ring[j]]) v(P,N,col); last=ring; } };
  // a solid arc (bench seat, kerb): from angle a0 to a1, between radii r0 and r1
  const arc=(a0,a1,r0,r1,y,h,col,n=14)=>{ for(let i=0;i<n;i++){ const a=a0+(a1-a0)*i/n, b=a0+(a1-a0)*(i+1)/n, y1=y+h; o.quad(at(b,r0,y1),at(b,r1,y1),at(a,r1,y1),at(a,r0,y1),col); o.quad(at(a,r1,y),at(a,r1,y1),at(b,r1,y1),at(b,r1,y),mul(col,.9)); o.quad(at(b,r0,y),at(b,r0,y1),at(a,r0,y1),at(a,r0,y),mul(col,.9)); }
    if(a1-a0<6.2) for(const a of [a0,a1]) o.quad(at(a,r0,y),at(a,r1,y),at(a,r1,y+h),at(a,r0,y+h),mul(col,.8)); };
  // one five-petal flower, a little cupped, facing n
  const flower=(c,n,r,col,m=5)=>{ const u=unit(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])), w=cross(n,u), f=o.r()*TAU, P=(a,q,l)=>c.map((x,k)=>x+(u[k]*Math.cos(a)+w[k]*Math.sin(a))*q+n[k]*l), dk=mul(col,.6), N=(a,k)=>unit(n.map((x,i)=>x+(u[i]*Math.cos(a)+w[i]*Math.sin(a))*k));
    for(let i=0;i<m;i++){ const a=f+i/m*TAU, A=P(a-.52,r*.72,r*.16), B=P(a+.52,r*.72,r*.16), T=P(a,r,r*.34), n1=N(a-.5,.35), n2=N(a+.5,.35), n3=N(a,.5); v(c,n,dk); v(A,n1,col); v(T,n3,col); v(c,n,dk); v(T,n3,col); v(B,n2,col); } };
  // a big soft clump of blossom: a round heart, covered all over with flowers. It grows from (g) on the branch
  const puff=(c,R,mix,g=c,sq=.8)=>o.as(g[0],g[1],g[2],2,.03,()=>{ o.clump(c[0],c[1],c[2],R*.9,mul(PINK,.62),sq); const n=Math.round(285*R*R+12), f=o.r()*TAU;
    for(let i=0;i<n;i++){ const y=1-2*(i+.5)/n, q=Math.sqrt(1-y*y), a=f+i*GA, d=[Math.cos(a)*q,y,Math.sin(a)*q], k=R*(.93+.12*o.r()+.06*Math.sin(d[0]*5+f)*Math.cos(d[2]*5)), N=unit([d[0]+o.j(.5),d[1]/sq+o.j(.4),d[2]+o.j(.5)]);
      const t=o.r()<mix+.12+.25*y?CREAM:lerp(DEEP,PINK,Math.min(1,.75+.4*y)); flower([c[0]+d[0]*k,c[1]+d[1]*k*sq,c[2]+d[2]*k],N,.088+.03*o.r(),mul(t,.88+.24*o.r())); } });
  const petal=(x,y,z,r,col,ry,tip=.3)=>{ const c=Math.cos(ry), s=Math.sin(ry), P=(a,b,h)=>[x+a*c+b*s,y+h,z-a*s+b*c], A=P(-r,0,r*tip), B=P(r,0,r*tip), C=P(0,-r*.62,0), D=P(0,r*.62,0); o.quad3(A,D,C,col); o.quad3(B,C,D,mul(col,.9)); };
  // a paper tag on a thread; the sheet faces the front
  const tag=(p,len,w,h,col,edge)=>o.as(p[0],p[1],p[2],4,.07,()=>{ const y=p[1]-len, c=.95, s=.3, d=.016, Q=(a,b,e)=>[p[0]+a*c+e*s,y+b,p[2]-a*s+e*c], L=[[-w/2,-h],[w/2,-h],[w/2,-w*.32],[w*.2,0],[-w*.2,0],[-w/2,-w*.32]], n=[s,0,c]; o.beam(p,[p[0],y-.03,p[2]],.0075,M.cream,0,4);
    for(let i=1;i<5;i++){ o.tri(Q(...L[0],d),Q(...L[i],d),Q(...L[i+1],d),n,col); o.tri(Q(...L[0],-d),Q(...L[i+1],-d),Q(...L[i],-d),mul(n,-1),col); } for(let i=0;i<6;i++){ const a=L[i], b=L[(i+1)%6]; o.quad(Q(...a,-d),Q(...b,-d),Q(...b,d),Q(...a,d),edge); }
    for(const [k,l] of [[.42,.6],[.6,.6],[.78,.36]]) o.quad(Q(-w*.3,-h*k-.008,d+.003),Q(-w*.3+w*l,-h*k-.008,d+.003),Q(-w*.3+w*l,-h*k+.008,d+.003),Q(-w*.3,-h*k+.008,d+.003),edge); });
  // a person whose face, coat and pose are chosen, not drawn by lot. r picks hair, skin and whether they look at us
  const who=(x,z,col,r,q={},y=F)=>{ o.person(x,y,z,col,{h:.46,n:12,b:1.5,v:0,...q}); o.f[o.f.length-7]=r; };

  // the courtyard: rings of flagstones, a rim of grass with a low hedge, a round planter with brass edges
  o.board(mul(M.paving,.55));
  o.as(0,0,0,0,0,()=>{ [.72,1.08,1.46,1.86,2.27,2.68].forEach((r,k,A)=>{ if(k===5) return; const n=16+k*6; for(let i=0;i<n;i++){ const a=(i+k*.37)/n*TAU, b=a+TAU/n-.022/r, q=r+.022, e=A[k+1], c=mul(lerp(M.paving,M.stone,o.r()*.75),.92+.22*o.r()), m=(a+b)/2; for(const [s,t] of [[a,m],[m,b]]) o.quad(at(t,q,F+.014),at(t,e,F+.014),at(s,e,F+.014),at(s,q,F+.014),c); } });
    arc(0,TAU,2.69,2.75,F,.045,M.stone,60); arc(0,TAU,2.75,3.03,F,.025,M.grass,60);
    arc(0,TAU,.5,.66,F,.3,M.stone,40); arc(0,TAU,.655,.685,F+.255,.05,M.brass,40); arc(0,TAU,.655,.68,F,.035,M.brass,40); arc(0,TAU,.46,.7,F+.3,.03,mul(M.stone,1.25),40); o.disc(0,F,0,.5,.27,M.grass,0,30); });
  for(let i=0;i<9;i++){ const a=i/9*TAU+.4, p=at(a,.33+.07*o.r(),F+.3); o.clump(...p,.085+.03*o.r(),i%3?M.leaf:M.leaf2); }
  for(const [a0,a1,n] of [[3.02,4.35,12],[4.75,5.95,11],[1.95,2.4,4]]) o.as(...at((a0+a1)/2,2.88),1,0,()=>{ for(let i=0;i<n;i++) o.clump(...at(a0+(a1-a0)*i/(n-1),2.87,F+.15),.185,i%2?M.leaf:lerp(M.leaf,M.leaf2,.45),1); });
  // two curved oak benches
  const bench=(a0,a1,R)=>o.as(...at((a0+a1)/2,R),1,0,()=>{ for(const k of [0,1,2]) arc(a0,a1,R-.13+k*.09,R-.05+k*.09,F+.17,.032,mul(M.oak,1.15-k*.08)); arc(a0,a1,R+.155,R+.18,F+.3,.07,M.oak); arc(a0,a1,R+.16,R+.185,F+.4,.06,mul(M.oak,1.1)); for(let i=0;i<4;i++){ const a=a0+.05+(a1-a0-.1)*i/3; arc(a-.02,a+.02,R-.1,R+.11,F,.17,M.walnut,1); arc(a-.014,a+.014,R+.14,R+.165,F,.46,M.walnut,1); } });
  bench(2.72,3.62,2.2); bench(4.82,5.9,2.22);
  for(const a of [2.55,4.55,6.13]) o.post(...at(a,2.58),.95);

  // the tree
  o.as(0,F+.27,0,0,0,()=>{ limb([[0,F+.24,0],[.02,.62,.02],[-.1,.95,.0],[.02,1.5,0]],.25,.17,WOOD,10,12,2.2); limb([[.02,1.42,0],[.06,1.8,0],[-.08,2.3,-.05],[.0,3.15,-.05]],.17,.04,WOOD,8,9); });
  const B=[[.06,2.3,2.5,1],[1.3,1.78,2.5,0],[2.25,1.98,2.3,0],[3.12,2.15,2.4,0],[4.05,1.95,2.6,0],[4.95,1.9,2.62,0]].map(([a,R,y,bare],i)=>{ const d=[Math.cos(a),0,Math.sin(a)], e=[-d[2],0,d[0]], b=i%2?.16:-.14, y0=1.02+(i*.37%1)*.3, P=(q,h,s)=>[d[0]*q+e[0]*s,h,d[2]*q+e[2]*s];
    return {a,d,e,bare,p:[P(.02,y0,0),P(.5,y0+.42,b),P(R*.62,y+.28,b*1.3),P(R,y-.12,0)]}; });
  for(const b of B) o.as(...b.p[0],0,0,()=>{ const c=b.bare&&!back?GREY:WOOD, tw=(t,s,up,l,r)=>{ const p=curve(b.p,t), q=add(add(b.d.map(x=>x*l*.62),b.e,s*l),[0,up*l,0]), e=add(p,q), m=add(add(p,q,.5),[0,-.1*l,0]); limb([p,add(p,q,.25),m,e],r,.008,c,5,6); return [p,m,e]; };
    limb(b.p,.125,.022,c,12,9,.85); if(b.bare) for(const [t,s,up,l,r] of [[.42,.55,.9,.62,.045],[.55,-.75,.65,.62,.04],[.68,.6,.75,.55,.034],[.8,-.6,.6,.46,.027],[.9,.5,.45,.36,.02]]){ const [p,m,e]=tw(t,s,up,l,r); limb([m,add(m,[.03,.1,.02]),add(m,[.08,.16,s*.1]),add(m,[.1,.27,-s*.2])],.016,.006,c,3,5); limb([m,add(m,[.08,.02,.0]),add(m,[.15,.05,s*.12]),add(m,[.24,.05,s*.24])],.015,.006,c,3,5); }
    else for(const [t,s,l] of [[.5,.7,.5],[.66,-.7,.5]]) tw(t,s,.5,l,.045); });
  // the canopy: big soft clumps, branch by branch, and the crown
  const crown=(b,k)=>{ const T=(t,s,u,R,m)=>{ const p=curve(b.p,t); puff(add(add(p,b.e,s),[0,u,0]),R,m,p); }; T(.97,0,.12,.46,k); T(.74,.3,.3,.44,k+.1); T(.72,-.34,.24,.42,k-.05); T(.5,0,.42,.42,k+.05); };
  B.forEach((b,i)=>{ if(i) crown(b,[0,.3,.18,.34,.22,.3][i]); });
  for(const [x,y,z,R,m] of [[-.05,3.45,-.05,.6,.45],[-.55,3.14,.2,.54,.3],[.3,3.16,-.42,.5,.35],[-.4,3.08,-.55,.5,.35],[.28,3.1,.36,.48,.4]]) puff([x,y,z],R,m);
  // tags: one for every group, red where it has gone quiet
  B.forEach((b,i)=>{ const p=curve(b.p,i?.86:.8); i?tag(p,[0,.72,.62,.66,.7,1.3][i],.17,.24,M.paper,mul(M.oak,1.2)):tag(p,.5,.23,.32,back?mul(M.brass,1.25):M.red,back?M.walnut:mul(M.red,.55)); });

  // the partners, a small group under every branch
  const C={blue:[.30,.48,.68],navy:[.13,.20,.42],cream:[.95,.84,.66],green:[.34,.46,.27],rust:[.62,.30,.17],oak:[.62,.42,.24],rose:[.80,.50,.46],amber:[1,.62,.10]};
  who(.42,1.78,C.green,.03); who(.72,1.92,C.cream,.33,{v:1}); who(.98,1.7,C.blue,.60);
  who(-1.22,1.42,C.rust,.38); who(-.92,1.56,C.navy,.56,{v:1});
  who(...[0,2].map(k=>at(3.02,2.12)[k]),C.cream,.09,{seated:true,v:2}); who(...[0,2].map(k=>at(3.24,2.12)[k]),C.blue,.64,{seated:true,v:2}); who(-1.62,.42,C.oak,.86);
  who(-1.6,-1.32,C.rose,.30,{v:1}); who(-1.32,-1.46,C.navy,.91);
  who(...[0,2].map(k=>at(4.95,2.14)[k]),C.rust,.36,{seated:true,v:2}); who(...[0,2].map(k=>at(5.14,2.14)[k]),C.cream,.58,{seated:true,v:2});
  // the secret: a cat asleep on the rim of the planter
  { const [x,,z]=at(1.66,2.5), y=F+.015, c=mul(M.oak,1.9); o.as(x,y,z,8,.05,()=>{ o.clump(x,y+.045,z,.085,c,.62); o.clump(x+.085,y+.045,z+.025,.045,c,.9); for(const k of [-.02,.022]) o.quad3([x+.07+k,y+.075,z+.04],[x+.1+k,y+.075,z+.03],[x+.087+k,y+.112,z+.03],c); limb([[x-.07,y+.03,z+.03],[x-.05,y+.02,z+.1],[x+.02,y+.02,z+.11],[x+.07,y+.02,z+.09]],.018,.01,mul(c,.8),5,5); }); }
  // petals that fell long ago, everywhere a few
  o.as(0,0,0,0,0,()=>{ for(let i=0;i<46;i++){ const a=1+o.r()*4.6, q=.8+o.r()*1.8; petal(Math.cos(a)*q,F+.02,Math.sin(a)*q,.035,mul(lerp(PINK,CREAM,o.r()),.85),o.r()*6); } });

  // the quiet partner, alone under the bare branch; then someone comes and stands with them
  const L0=[2.08,.72], L1=[2.0,.76], G=curve(B[0].p,.8);
  if(back){ who(...L1,C.navy,.018,{to2:true,via:[L0[0],F,L0[1]]}); who(1.7,.9,C.amber,.58,{via:[1.75,F,2.75]});
    const b=B[0], T=(t,s,u,R,m)=>{ const p=curve(b.p,t); puff(add(add(p,b.e,s),[0,u,0]),R,m,p); }; T(.97,0,.12,.46,.3); T(.76,.32,.3,.44,.35); T(.74,-.34,.26,.42,.2); T(.52,0,.4,.44,.35);
    for(const [x,y,z] of [[1.4,1.5,.9],[2.45,1.2,.5],[1.9,1.0,1.1],[2.6,1.75,.2],[1.2,.8,1.3],[-.4,1.2,1.7],[-1.9,1.3,.9]]) o.as(x,y,z,3,.09,()=>petal(x,y,z,.045,lerp(PINK,CREAM,o.r()),o.r()*6,.3)); }
  else { who(...L0,C.navy,.185,{to2:true,b:.3,via:[L1[0],F,L1[1]]});
    for(let i=0;i<13;i++){ const a=o.r()*TAU, q=.2+o.r()*.55, x=1.95+Math.cos(a)*q, z=.6+Math.sin(a)*q*.8; o.as(x,F+.02,z,3,0,()=>petal(x,F+.02,z,.055,mul(PINK,.8),o.r()*6)); } }
  o.dust(300,[5,3,3],CH,.012,.3);
  return {mood:back?1:-.35,gather:G,lamp:{p:[2.35,.85,1.15],c:back?[2.2,1.4,.7]:[3,2.4,1.7],r:back?1.1:1},cams:{open:shot([.3,1.08,.7],6.3,24,10,{far:2}),quiet:shot([.6,.8,1.0],6.9,16,14,{far:1.8})}};
}
S.desk=o=>desk(o,false); S.deskFix=o=>desk(o,true);
}
{
// Atlas: an imaginary little campus, and one brass way through it, from a visitor with a suitcase to an open door.
S.atlas=(o)=>{
  o.board(mul(M.paving,.62));
  const un=v=>{ const l=Math.hypot(...v)||1; return v.map(x=>x/l); }, sh=(c,k=.12)=>mul(c,1-k+2*k*o.r());
  // a flat piece whose normal looks towards n
  const flat=(pts,n,col,e=0)=>{ for(let i=1;i<pts.length-1;i++) o.tri(pts[0],pts[i],pts[i+1],n,col,e); };
  // ---- the way, as one smooth curve
  const K=[[-1.3,2.12],[-.45,2.2],[.2,1.75],[.3,1.05],[.42,.35],[1.0,-.02],[1.12,-.42],[.72,-.72],[.6,-1.0]], way=[];
  const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  const curve=(K,n)=>{ const w=[]; for(let i=0;i<K.length-1;i++) for(let k=0;k<n;k++) w.push([0,1].map(j=>cr(K[Math.max(0,i-1)][j],K[i][j],K[i+1][j],K[Math.min(K.length-1,i+2)][j],k/n))); w.push(K[K.length-1]); return w; };
  way.push(...curve(K,8));
  const strip=(w,a,b,y,h,col,e=0,gap=0)=>{ const N=w.length, sd=w.map((p,i)=>{ const A=w[Math.max(0,i-1)],B=w[Math.min(N-1,i+1)],d=un([B[0]-A[0],B[1]-A[1]]); return [-d[1],d[0]]; }), P=(i,s,Y)=>[w[i][0]+sd[i][0]*s,Y,w[i][1]+sd[i][1]*s];
    for(let i=0;i<N-1;i++){ const q=(j,s,Y)=>gap&&(gap>.05||(j===i)===(i%2===0))?lerp(P(j,s,Y),P(j===i?i+1:i,s,Y),gap):P(j,s,Y), c=typeof col==='function'?col(i):col; const T=[q(i,a,y+h),q(i,b,y+h),q(i+1,b,y+h),q(i+1,a,y+h)]; flat(T,[0,1,0],c,e);
      for(const s of [a,b]){ const n=un([sd[i][0]*(s===b?1:-1),0,sd[i][1]*(s===b?1:-1)]); flat([q(i,s,y),q(i+1,s,y),q(i+1,s,y+h),q(i,s,y+h)],n,mul(c,.8),e); } } };
  // ---- paving
  o.as(0,F,0,0,0,()=>{ const g=.27; for(let k=-12;k<12;k++) for(let i=-12;i<13;i++){ const x=(i+.5+(k%2?.25:-.25))*g, z=(k+.5)*g, w=g/2-.008; if(Math.hypot(x,z)>3.04) continue; flat([[x-w,z+w],[x+w,z+w],[x+w,z-w],[x-w,z-w]].map(([X,Z])=>{ const k=Math.min(1,3.03/Math.hypot(X,Z)); return [X*k,F+.006,Z*k]; }),[0,1,0],sh(M.paving,.16)); } });
  // lawns with a stone kerb
  const lawn=(x,z,rx,rz)=>o.as(x,F,z,0,0,()=>{ const m=36, P=(a,t,y)=>[x+Math.cos(a)*rx*t,y,z+Math.sin(a)*rz*t], k=1+.05/rx; for(let i=0;i<m;i++){ const a=i/m*TAU,b=(i+1)/m*TAU,n=[Math.cos(a),0,Math.sin(a)]; flat([P(a,k,F),P(b,k,F),P(b,k,F+.04),P(a,k,F+.04)],n,M.stone); flat([P(a,k,F+.04),P(b,k,F+.04),P(b,1,F+.04),P(a,1,F+.04)],[0,1,0],mul(M.stone,1.25));
      flat([[x,F+.055,z],P(a,.5,F+.055),P(b,.5,F+.055)],[0,1,0],mul(M.grass,1.08)); flat([P(a,.5,F+.055),P(a,1,F+.042),P(b,1,F+.042),P(b,.5,F+.055)],[0,1,0],mul(M.grass,i%2?.98:1.06)); }
    for(let i=0;i<34;i++){ const a=o.r()*TAU,t=Math.sqrt(o.r())*.9,p=P(a,t,F+.045); for(const d of [-.018,0,.018]) o.tri([p[0]+d-.008,p[1],p[2]],[p[0]+d+.008,p[1],p[2]],[p[0]+d*1.8,p[1]+.05,p[2]],[0,.8,.6],mul(M.leaf2,.8)); } });
  lawn(-.75,1.12,.72,.68); lawn(1.42,1.0,.82,.6);
  // the pale side paths that lead nowhere
  const lost=(K)=>o.as(K[0][0],F,K[0][1],0,0,()=>strip(curve(K,5),-.085,.085,F+.004,.012,i=>mul(M.stone,i%2?1.5:1.32),0,.06));
  lost([[.3,.95],[.0,.22],[-.65,.1],[-1.3,.18]]); lost([[.2,1.75],[.9,1.95],[1.65,1.9],[2.2,1.62]]); lost([[1.12,-.42],[1.5,-.2],[1.72,.15]]); lost([[-.45,.12],[-.62,-.45],[-.62,-1.0]]);
  // the brass way: a dark bed, then solid brass plates
  o.as(.3,F,.9,0,0,()=>{ strip(way,-.13,.13,F+.006,.007,mul(M.walnut,.55)); strip(way,-.092,.092,F+.008,.013,i=>mul(M.brass,(i>>1)%2?1.2:1.1),.36,.045); });
  { const q=(i,s,k)=>{ const A=way[Math.max(0,i-1)],B=way[Math.min(way.length-1,i+1)],d=un([B[0]-A[0],B[1]-A[1]]); return [way[i][0]-d[1]*s,F+.045,way[i][1]+d[0]*s,...AM,k]; }; for(let i=0;i<way.length-1;i++) for(const s of [-1,1]) o.g.push(...q(i,.06*s,.2),...q(i,.32*s,0),...q(i+1,.32*s,0),...q(i,.06*s,.2),...q(i+1,.32*s,0),...q(i+1,.06*s,.2)); }

  // ---- buildings. A pitched roof of real slates; the ridge runs along x ('x') or along z ('z')
  const roof=(x,z,w,d,y,rh,ax,rows=7)=>{ const L=ax==='x'?w:d, D=(ax==='x'?d:w)/2, ov=.075, P=(u,Y,v)=>ax==='x'?[x+u,Y,z+v]:[x+v,Y,z-u], run=D+ov, sl=rh/D, y0=y-ov*sl, top=y+rh, H=L/2+ov;
    for(const s of [-1,1]){ const n=un(P(0,D,s*rh).map((v,i)=>i===1?v:v-(i?z:x))), up=t=>[y0+(top-y0)*t,s*run*(1-t)]; const A=up(0),B=up(1); flat([P(-H,A[0],A[1]),P(H,A[0],A[1]),P(H,B[0],B[1]),P(-H,B[0],B[1])],n,mul(M.slate,.6));
      const m=Math.round(L/.13); for(let r=0;r<rows;r++){ const a=up(r/rows),b=up(Math.min(1,(r+1.12)/rows)), lift=.03, off=r%2?.5:0; for(let i=0;i<m+(r%2);i++){ const u0=Math.max(-H,-H+(i-off)*2*H/m+.004),u1=Math.min(H,-H+(i+1-off)*2*H/m-.004), c=mul(M.slate,.85+.6*o.r()), l0=a[0]+lift, l1=b[0]+.008; flat([P(u0,l0,a[1]),P(u1,l0,a[1]),P(u1,l1,b[1]),P(u0,l1,b[1])],n,c); flat([P(u0,l0-lift,a[1]),P(u1,l0-lift,a[1]),P(u1,l0,a[1]),P(u0,l0,a[1])],P(0,0,s).map((v,i)=>i===1?0:v-(i?z:x)),mul(c,.6)); } }
      for(const e of [-1,1]) o.beam(P(e*H,A[0]-.01,A[1]),P(e*H,top+.02,0),.032,M.cream,0,6); o.beam(P(-H,A[0]-.01,A[1]),P(H,A[0]-.01,A[1]),.024,M.cream,0,6); }
    o.beam(P(-H,top+.035,0),P(H,top+.035,0),.03,mul(M.slate,.7),0,6); };
  // the walls: corner stones, a plinth, a string course, loose bricks picked out
  const walls=(x,z,w,d,h,rh,ax,col,brick,band,hole)=>{ const run=(y,W,H,D,c)=>{ if(!hole) return o.box(x,y,z,W,H,D,c); const [a,b]=hole; o.box((x-W/2+a)/2,y,z,a-x+W/2,H,D,c); o.box((x+W/2+b)/2,y,z,x+W/2-b,H,D,c); }; run(F,w,h,d,col); if(hole) o.box((hole[0]+hole[1])/2,F+1.12,z,hole[1]-hole[0],h-1.12,d,col); const f=z+d/2, r=x+w/2;
    for(const s of [-1,1]){ if(ax==='x') flat([[x+s*w/2,F+h,z+d/2],[x+s*w/2,F+h,z-d/2],[x+s*w/2,F+h+rh,z]],[s,0,0],col); else flat([[x-w/2,F+h,z+s*d/2],[x+w/2,F+h,z+s*d/2],[x,F+h+rh,z+s*d/2]],[0,0,s],col); }
    run(F,w+.08,.11,d+.08,mul(M.stone,.8)); if(band) run(F+band,w+.05,.035,d+.05,M.cream);
    const c=()=>mul(col,brick?.6+.9*o.r():.75+.55*o.r()), bw=brick?.085:.15, bh=brick?.034:.07; for(let i=0;i<(w+d)*h*(brick?34:15);i++){ const v=F+.14+Math.floor(o.r()*(h-.2)/(bh+.01))*(bh+.01), side=o.r()<d/(w+d), L=side?d:w, u=(Math.floor(o.r()*(L-bw)/bw)+.5)*bw-L/2+.02, C=c(); if(hole&&!side&&x+u+bw>hole[0]&&x+u<hole[1]) continue; side?flat([[r+.005,v,z-u],[r+.005,v,z-u-bw+.012],[r+.005,v+bh,z-u-bw+.012],[r+.005,v+bh,z-u]],[1,0,0],C):flat([[x+u,v,f+.005],[x+u+bw-.012,v,f+.005],[x+u+bw-.012,v+bh,f+.005],[x+u,v+bh,f+.005]],[0,0,1],C); }
    for(const [cx,cz] of [[x-w/2,f],[r,f],[r,z-d/2]]) for(let k=0,y=F+.11;y<F+h-.1;k++,y+=.105) o.box(cx,y,cz,k%2?.17:.11,.095,k%2?.11:.17,mul(M.stone,1.15+.3*(k%2))); };
  const chimney=(x,y,z,h)=>{ o.box(x,y,z,.15,h,.15,M.brick); o.box(x,y+h,z,.2,.035,.2,M.stone); for(const s of [-1,1]) o.beam([x+s*.035,y+h+.03,z],[x+s*.035,y+h+.12,z],.024,mul(M.brick,1.4),0,8); };
  const door=(face,x,y,z,w=.24,h=.44)=>{ const R=face==='right', B=(u,v,q,W,H,D,c,e=0)=>R?o.box(x+q,y+v,z-u,D,H,W,c,e):o.box(x+u,y+v,z+q,W,H,D,c,e); B(0,0,0,w+.09,h+.045,.05,M.cream); B(0,0,.022,w,h,.03,M.walnut); for(const s of [-1,1]) for(const v of [.06,.25]) B(s*w*.23,v,.04,w*.33,.13,.012,mul(M.oak,.7)); B(w*.33,h*.45,.05,.02,.02,.02,M.brass); B(0,h+.05,.05,w+.16,.03,.14,M.slate); B(0,0,.09,w+.12,.035,.13,M.stone); };

  // the hall, brick, with the great open door in its own gable
  const HX=.6, HZ=-1.8, HW=2.25, HD=1.0, hh=1.42, FZ=HZ+HD/2, px=.6, pz=-1.06;
  o.as(HX,F,HZ,0,0,()=>{ walls(HX,HZ,HW,HD,hh,.72,'x',M.brick,1,.74,[.2,1.0]); roof(HX,HZ,HW,HD,F+hh,.72,'x',8); chimney(1.42,F+hh+.35,HZ-.12,.6); 
    for(const u of [-.86,.82]){ o.window('back',HX+u,F+.24,FZ,.22,.4,'warm'); o.window('back',HX+u,F+.88,FZ,.22,.4,u<0?'dark':'warm'); } for(const v of [-.24,.24]){ o.window('left',HX+HW/2,F+.24,HZ+v,.2,.4,v<0?'dark':'warm'); o.window('left',HX+HW/2,F+.88,HZ+v,.2,.4,'warm'); } o.window('left',HX+HW/2,F+hh+.12,HZ,.16,.28,'warm'); });
  const pw=.56, ph=1.5, pt=2.42, dw=.3, dh=.74, zi=pz-.62, wl=mul(M.stone,1.12);
  o.as(px,F,pz,0,0,()=>{ const V=(x,y,z=pz)=>[x,F+y,z], N=[0,0,1], n=16, arc=(t,r=1)=>[px+Math.cos(t)*dw*r,dh+Math.sin(t)*dw*1.12*r];
    for(const s of [-1,1]){ flat([V(px+s*dw,0),V(px+s*pw,0),V(px+s*pw,dh),V(px+s*dw,dh)],N,wl); flat([V(px+s*dw,dh),V(px+s*pw,dh),V(px+s*pw,ph)],N,wl); flat([V(px+s*pw,0),V(px+s*pw,0,FZ-.1),V(px+s*pw,ph,FZ-.1),V(px+s*pw,ph)],[s,0,0],wl); }
    for(let i=0;i<n;i++){ const a=Math.PI*(1-i/n),b=Math.PI*(1-(i+1)/n),A=arc(a),B=arc(b),x0=px-pw+2*pw*i/n,x1=px-pw+2*pw*(i+1)/n; flat([V(...A),V(...B),V(x1,ph),V(x0,ph)],N,wl);
      // the reveal, and the arch stones
      flat([V(...A),V(...B),V(...B,zi),V(...A,zi)],un([-Math.cos((a+b)/2),-Math.sin((a+b)/2),0]),[.5,.26,.09],.5);
      const r0=.99,r1=1.24,C=arc(a-.012,r0),D=arc(b+.012,r0),E=arc(b+.012,r1),G=arc(a-.012,r1), c=mul(M.cream,i%2?.9:1.1), q=pz+.055; flat([V(...C,q),V(...D,q),V(...E,q),V(...G,q)],N,c); flat([V(...G,q),V(...E,q),V(...E),V(...G)],[Math.cos(a),Math.sin(a),0],mul(c,.8)); flat([V(...C,q),V(...D,q),V(...D),V(...C)],[-Math.cos(a),-Math.sin(a),0],mul(c,.7)); }
    // inside: a warm hall with arches going back
    const wi=dw*1.5, back=(x,y)=>[...V(x,y,zi),0,0,1,1,.56-.16*Math.min(1,y),.17-.07*Math.min(1,y),1.15-.55*Math.min(1,y),0,0,0,0]; for(let k=0;k<5;k++){ const y0=k*.25,y1=y0+.25; o.s.push(...back(px-wi,y0),...back(px+wi,y0),...back(px+wi,y1),...back(px-wi,y0),...back(px+wi,y1),...back(px-wi,y1)); }
    flat([V(px-dw,.1),V(px+dw,.1),V(px+dw,.1,zi),V(px-dw,.1,zi)],[0,1,0],M.oak,.5); o.box(px,F+.1,(pz+zi)/2,.22,.008,.6,M.rug,.4);
    for(const s of [-1,1]) flat([V(px+s*dw,0),V(px+s*dw,0,zi),V(px+s*dw,dh,zi),V(px+s*dw,dh)],[-s,0,0],[.5,.26,.09],.5);
    for(const r of [.8,.56]){ const q=zi+.02; for(let i=0;i<10;i++){ const a=i/10*Math.PI,b=(i+1)/10*Math.PI,g=t=>V(px+Math.cos(t)*dw*r,dh*r+.08+Math.sin(t)*dw*r,q); o.beam(g(a),g(b),.016*r,[.42,.17,.05],.45,4); } for(const s of [-1,1]) o.beam(V(px+s*dw*r,.1,q),V(px+s*dw*r,dh*r+.08,q),.016*r,[.42,.17,.05],.45,4); }
    // jamb stones, the two open leaves, steps, lamps
    for(const s of [-1,1]){ for(let k=0;k<7;k++) o.box(px+s*dw*1.115,F+k*dh/7,pz+.025,dw*.25,dh/7-.008,.06,mul(M.cream,k%2?.9:1.1)); 
      const a=[px+s*(dw+.02),pz+.06], b=[px+s*(dw+.17),pz+.32], t=un([b[0]-a[0],0,b[1]-a[1]]), m=un([-s*t[2],0,s*t[0]]), Q=(u,v,q)=>[a[0]+(b[0]-a[0])*u+m[0]*q,F+.07+v,a[1]+(b[1]-a[1])*u+m[2]*q], top=u=>dh-.05+.33*Math.sqrt(1-u*u*.98);
      for(let i=0;i<5;i++){ const u=i/5,w=(i+1)/5-.02; for(const q of [-.018,.018]) flat([Q(u,0,q),Q(w,0,q),Q(w,top(1-w),q),Q(u,top(1-u),q)].map((p,j)=>p),m.map(v=>v*Math.sign(q)),mul(M.oak,i%2?1.0:1.25)); flat([Q(w,0,-.018),Q(w,0,.018),Q(w,top(1-w),.018),Q(w,top(1-w),-.018)],t,mul(M.oak,.8)); } for(const v of [.16,.56]) for(const q of [-.024,.024]) o.beam(Q(.04,v,q),Q(.86,v,q),.014,M.brass,0,5);
      o.box(px+s*pw,F,pz+.02,.17,ph*.8,.2,mul(wl,1.15)); o.box(px+s*pw,F+ph*.8,pz+.01,.13,.09,.15,M.cream); o.box(px+s*pw,F,pz+.02,.21,.12,.25,mul(M.stone,.8));
      o.box(px+s*.46,F+.86,pz+.09,.07,.12,.07,[1,.7,.32],1.7); o.box(px+s*.46,F+.98,pz+.09,.1,.02,.1,M.ink); o.box(px+s*.46,F+.84,pz+.09,.09,.02,.09,M.ink); o.box(px+s*.46,F+.99,pz+.05,.02,.02,.1,M.ink); }
    for(let i=0;i<2;i++) o.box(px,F,pz+.13-.05*i,dw*2+.34-i*.12,.05*(i+1),.22,mul(M.stone,1.25));
    // the pointed gable with its round window, and its roof
    flat([V(px-pw,ph),V(px+pw,ph),V(px,pt)],N,wl); { const zb=HZ, h2=.07, ov=.1; for(const s of [-1,1]){ const sl=(pt-ph)/pw, e=[px+s*(pw+ov),ph-ov*sl], q=[px,pt], nn=un([s*(pt-ph),pw,0]), m=8; for(let r=0;r<m;r++) for(let k=0;k<6;k++){ const A=lerp(e,q,r/m),B=lerp(e,q,Math.min(1,(r+1.1)/m)),z0=pz+ov-k*(pz+ov-zb)/6,z1=z0-(pz+ov-zb)/6+.006,c=mul(M.slate,.85+.6*o.r()); flat([V(A[0],A[1]+.075,z0),V(A[0],A[1]+.075,z1),V(B[0],B[1]+.05,z1),V(B[0],B[1]+.05,z0)],nn,c); flat([V(A[0],A[1]+.04,z0),V(A[0],A[1]+.04,z1),V(A[0],A[1]+.075,z1),V(A[0],A[1]+.075,z0)],[s,0,0],mul(c,.6)); }
        o.beam(V(e[0],e[1]+.02,pz+ov),V(px,pt+.03,pz+ov),.042,M.cream,0,6); flat([V(e[0],e[1]+.02,pz+ov),V(e[0],e[1]+.02,zb),V(px,pt+.03,zb),V(px,pt+.03,pz+ov)],nn.map(v=>-v),mul(M.slate,.5)); } o.beam(V(px,pt+.07,pz+ov),V(px,pt+.07,zb),.03,mul(M.slate,.7),0,6); o.beam(V(px,pt,pz+ov),V(px,pt+.26,pz+ov),.016,M.brass,0,6); lathe(px,F+pt+.24,pz+ov,.04); }
    const c=V(px,ph+.2,pz+.02), q=(t,r,z)=>[c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r,c[2]+z]; for(let i=0;i<20;i++){ const a=i/20*TAU,b=(i+1)/20*TAU; o.tri(c,q(a,.16,0),q(b,.16,0),N,[.5,.31,.11],.95); o.beam(q(a,.18,.015),q(b,.18,.015),.032,M.cream,0,5); if(i%5===0) { o.beam(q(a,.05,.01),q(a,.16,.01),.009,M.cream,0,4); } o.beam(q(a,.055,.01),q(b,.055,.01),.009,M.cream,0,4); } });
  function lathe(x,y,z,R,col=M.brass,e=0){ const n=10,m=6,P=(i,k)=>{ const a=i/n*TAU,b=k/m*Math.PI,v=[Math.cos(a)*Math.sin(b),-Math.cos(b),Math.sin(a)*Math.sin(b)]; return [x+v[0]*R,y+v[1]*R,z+v[2]*R,...v,...col,e,...o.spin]; }; for(let i=0;i<n;i++) for(let k=0;k<m;k++) o.s.push(...P(i,k),...P(i,k+1),...P(i+1,k+1),...P(i,k),...P(i+1,k+1),...P(i+1,k)); }

  // the clock tower, stone, to the left of the hall
  const tx=-.92, tz=-1.62, tw=.7, th=2.55;
  o.as(tx,F,tz,0,0,()=>{ walls(tx,tz,tw,tw,th,0,'x',M.stone,0,0); for(const y of [.95,1.72,th-.04]) o.box(tx,F+y,tz,tw+.12,.06,tw+.12,M.cream);
    const h=.36, y1=F+th+.02; o.box(tx,y1,tz,tw*.62,h,tw*.62,mul(M.walnut,.6)); o.box(tx,y1+.04,tz,.2,.2,.2,[1,.6,.22],.8); for(const a of [-1,1]) for(const b of [-1,1]) o.box(tx+a*tw*.42,y1,tz+b*tw*.42,.13,h,.13,mul(M.stone,1.3)); for(const a of [-1,1]){ o.box(tx+a*tw*.42,y1,tz,.05,.12,tw*.7,M.cream); o.box(tx,y1,tz+a*tw*.42,tw*.7,.12,.05,M.cream); } o.box(tx,y1+h,tz,tw+.14,.05,tw+.14,M.cream);
    const s=tw/2+.09, y2=y1+h+.05, top=F+3.62, C=[[-s,s],[s,s],[s,-s],[-s,-s]], m=7; for(let i=0;i<4;i++){ const p=C[i],q=C[(i+1)%4],nn=un([p[0]+q[0],.8,p[1]+q[1]]); for(let r=0;r<m;r++){ const k0=(1-r/m)**1.12,k1=(1-(r+1)/m)**1.12,Y=t=>y2+(top-y2)*t, g=Math.max(1,6-r); for(let u=0;u<g;u++){ const a=lerp(p,q,u/g),b=lerp(p,q,(u+1)/g),c=mul(M.slate,.85+.6*o.r()),G=(v,k,y)=>[tx+v[0]*k,y,tz+v[1]*k]; flat([G(a,k0+.03,Y(r/m)+.012),G(b,k0+.03,Y(r/m)+.012),G(b,k1,Y((r+1)/m)+.012),G(a,k1,Y((r+1)/m)+.012)],nn,c); flat([G(a,k0+.03,Y(r/m)-.02),G(b,k0+.03,Y(r/m)-.02),G(b,k0+.03,Y(r/m)+.012),G(a,k0+.03,Y(r/m)+.012)],[nn[0],0,nn[2]],mul(c,.6)); } } }
    o.beam([tx,top-.05,tz],[tx,top+.24,tz],.016,M.brass,0,6); lathe(tx,top+.06,tz,.045); lathe(tx,top+.25,tz,.028);
    for(const [dx,dz] of [[0,1],[1,0]]){ const c=[tx+dx*(tw/2+.02),F+2.13,tz+dz*(tw/2+.02)], q=(t,r,k=0)=>[c[0]+dz*Math.sin(t)*r+dx*k,c[1]+Math.cos(t)*r,c[2]-dx*Math.sin(t)*r+dz*k]; for(let i=0;i<24;i++){ const a=i/24*TAU,b=(i+1)/24*TAU; o.tri(c,q(a,.25),q(b,.25),[dx,0,dz],[.5,.39,.23],.85); o.beam(q(a,.265,.015),q(b,.265,.015),.032,M.brass,0,5); if(i%2===0) o.beam(q(a,i%6?.205:.18,.008),q(a,.232,.008),.009,M.ink,0,4); } o.beam(q(0,0,.02),q(-1.0,.13,.02),.014,M.ink,0,4); o.beam(q(0,0,.024),q(1.05,.2,.024),.01,M.ink,0,4); }
    o.window('back',tx,F+1.12,tz+tw/2,.2,.44,'warm'); o.window('left',tx+tw/2,F+1.12,tz,.2,.44,'warm'); o.window('back',tx,F+.32,tz+tw/2,.2,.44,'dark'); });

  // three smaller neighbours round the square
  o.as(-2.05,F,-.62,0,0,()=>{ const x=-2.05,z=-.62,w=.95,d=1.2,h=1.12; walls(x,z,w,d,h,.62,'z',M.brick,1,.545); roof(x,z,w,d,F+h,.62,'z',7); chimney(x-.2,F+h+.3,z-.25,.5); for(const u of [-.24,.24]) o.window('back',x+u,F+.63,z+d/2,.18,.34,u<0?'warm':'dark'); o.window('back',x-.24,F+.15,z+d/2,.18,.32,'warm'); door('front',x+.2,F,z+d/2+.01); o.window('back',x,F+h+.1,z+d/2,.14,.26,'warm'); for(const v of [-.36,0,.36]){ o.window('left',x+w/2,F+.63,z+v,.15,.34,v?'warm':'dark'); o.window('left',x+w/2,F+.15,z+v,.15,.32,v>0?'dark':'warm'); } });
  o.as(2.2,F,-.42,0,0,()=>{ const x=2.2,z=-.42,w=.85,d=1.0,h=.86; walls(x,z,w,d,h,.56,'z',mul(M.ivory,.72),0,0); roof(x,z,w,d,F+h,.56,'z',6); chimney(x-.15,F+h+.25,z-.2,.46); door('front',x-.17,F,z+d/2+.01); o.window('back',x+.2,F+.24,z+d/2,.19,.4,'warm'); o.window('back',x,F+h+.06,z+d/2,.14,.26,'warm'); for(const v of [-.25,.2]) o.window('left',x+w/2,F+.24,z+v,.19,.42,v<0?'dark':'warm'); });
  o.as(-2.3,F,.95,0,0,()=>{ const x=-2.28,z=.95,w=.72,d=.72,h=.7; walls(x,z,w,d,h,.48,'x',mul(M.stone,1.1),0,0); roof(x,z,w,d,F+h,.48,'x',6); chimney(x-.18,F+h+.22,z-.1,.4); o.window('back',x-.17,F+.2,z+d/2,.18,.36,'warm'); door('front',x+.15,F,z+d/2+.01,.2,.42); o.window('left',x+w/2,F+.2,z,.18,.38,'warm'); });

  // ---- green things: trees, and the hedges that close the wrong paths
  o.tree(-1.02,F+.04,.95,1.0); o.tree(1.85,F+.04,.95,.8); o.tree(-1.5,F,-1.95,1.45); o.tree(2.05,F,-1.45,1.35);
  const hedge=(x,z,a,n)=>o.as(x,F,z,1,0,()=>{ for(let i=0;i<n;i++){ const u=(i-(n-1)/2)*.15; o.clump(x+Math.cos(a)*u,F+.09,z+Math.sin(a)*u,.125,M.leaf,1.0); } });
  hedge(-1.36,.2,1.5,3); hedge(2.36,1.55,1.9,4); hedge(-.92,-.98,0,3); hedge(1.33,-1.15,0,3); hedge(1.72,.28,.1,2); hedge(-2.5,1.5,.25,2);
  // ---- brass flags at the turns
  for(const [x,z] of [[-.38,2.44],[.52,1.72],[.18,.38],[1.36,-.12]]) o.as(x,F,z,2,.006,()=>{ const h=.56; o.disc(x,F,z,.045,.03,M.brass,0,12); o.beam([x,F,z],[x,F+h,z],.013,M.brass,0,6); lathe(x,F+h+.015,z,.024); for(const q of [-.007,.007]) flat([[x+.01,F+h-.01,z+q],[x+.01,F+h-.17,z+q],[x+.23,F+h-.09,z+q+.03]],un([-.1,0,Math.sign(q)]),mul(M.brass,1.3),.3); });
  // ---- lamps and benches
  for(const [x,z] of [[-1.72,1.72],[-.02,1.2],[1.42,-.86],[.02,-.72],[2.45,.75]]) o.post(x,F,z,.72);
  const bench=(x,z,a)=>o.as(x,F,z,1,0,()=>{ const c=Math.cos(a),s=Math.sin(a),B=(u,v,q,w,h,d,k)=>o.box(x+u*c+q*s,F+v,z-u*s+q*c,w,h,d,k,0,a); for(const q of [-.055,0,.055]) B(0,.15,q,.52,.022,.045,M.oak); for(const v of [.22,.29]) B(0,v,-.095,.52,.045,.02,M.oak); for(const u of [-.21,.21]){ B(u,0,.05,.025,.15,.025,M.ink); B(u,0,-.09,.025,.34,.025,M.ink); B(u,.13,-.02,.025,.02,.16,M.ink); } });
  bench(.85,2.45,.12); bench(-.62,.78,0);
  // the secret: a cat asleep on the bench
  o.as(.92,F+.17,2.46,8,.012,()=>{ const x=.95,y=F+.172,z=2.45,c=mul(M.cream,.9); const e=(X,Y,Z,rx,ry,rz,col)=>{ const a=o.s.length; lathe(0,0,0,1,col); for(let i=a;i<o.s.length;i+=14){ o.s[i]=X+o.s[i]*rx; o.s[i+1]=Y+o.s[i+1]*ry; o.s[i+2]=Z+o.s[i+2]*rz; } }; e(x,y+.052,z,.115,.058,.07,c); e(x-.03,y+.066,z,.05,.052,.068,mul(M.oak,1.5)); e(x+.115,y+.065,z+.035,.05,.046,.046,c); for(const s of [-1,1]) o.tri([x+.115+s*.036-.017,y+.096,z+.035],[x+.115+s*.036+.017,y+.096,z+.035],[x+.115+s*.04,y+.143,z+.03],[0,.3,1],mul(M.oak,1.5)); for(const s of [-1,1]) o.beam([x+.115+s*.02-.008,y+.066,z+.082],[x+.115+s*.02+.008,y+.066,z+.082],.0035,M.ink,0,4); o.tri([x+.107,y+.058,z+.084],[x+.115,y+.05,z+.084],[x+.123,y+.058,z+.084],[0,0,1],M.walnut); for(let i=0;i<7;i++){ const a=2.6-i*.3,b=a-.3; o.beam([x+Math.cos(a)*.125,y+.02,z+Math.sin(a)*.085],[x+Math.cos(b)*.125,y+.02,z+Math.sin(b)*.085],.016,mul(M.oak,1.5),0,6); } });

  // ---- people: the visitor at the start with a suitcase and a map
  const vx=-1.25, vz=2.16, H={h:.46,n:0}; o.person(vx,F+.03,vz,[1,.72,.3],{...H,v:0});
  o.as(vx-.2,F,vz+.1,1,0,()=>{ const x=vx-.21,z=vz+.1; o.box(x,F+.02,z,.19,.2,.085,mul(M.oak,.8)); for(const s of [-1,1]) o.box(x+s*.055,F+.018,z,.018,.206,.092,M.brass); for(const s of [-1,1]) o.beam([x+s*.035,F+.22,z],[x+s*.035,F+.255,z],.008,M.walnut,0,4); o.beam([x-.035,F+.255,z],[x+.035,F+.255,z],.009,M.walnut,0,4); });
  o.as(vx+.1,F+.3,vz+.1,1,0,()=>{ const X=vx+.09,Y=F+.23,Z=vz+.09; for(let i=0;i<4;i++){ const a=[X-.0+i*.045,Z+(i%2)*.03],b=[X+(i+1)*.045,Z+((i+1)%2)*.03],n=un([-(b[1]-a[1]),.25,b[0]-a[0]]); flat([[a[0],Y,a[1]],[b[0],Y,b[1]],[b[0],Y+.14,b[1]-.03],[a[0],Y+.14,a[1]-.03]],n,mul(M.paper,i%2?.85:1.05)); } o.beam([X+.02,Y+.03,Z+.035],[X+.075,Y+.08,Z+.03],.007,M.brass,.3,4); o.beam([X+.075,Y+.08,Z+.03],[X+.15,Y+.1,Z+.015],.007,M.brass,.3,4); });
  // two who keep walking along the way, a few who are simply about
  const go=(a,b,col,v,phase)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]); o.person(a[0],F+.036,a[1],col,{...H,v,to:[b[0],F+.036,b[1]],speed:.15/l,phase}); };
  go([.22,1.62],[.36,.55],[.35,.6,1],0,.45); go([.55,.24],[1.06,-.12],[1,.95,.85],1,.3);
  o.person(px+.13,F+.1,pz+.2,[1,.72,.3],{...H,v:1}); o.person(-1.05,F,-.55,[.4,.75,.45],{...H,v:0}); o.person(-.86,F,-.5,[1,.95,.85],{...H,v:1}); o.person(2.0,F,1.98,[.35,.6,1],{...H,v:1});
  // the light that spills out of the door
  { const q=(x,z,k)=>[x,F+.11*(1-Math.min(1,(z-pz)/.3))+.04,z,...AM,k]; for(let i=0;i<16;i++){ const a=i/8-1,b=(i+1)/8-1,ka=.7*(1-a*a),kb=.7*(1-b*b); o.g.push(...q(px+a*dw,pz+.03,ka),...q(px+b*dw,pz+.03,kb),...q(px+b*.75,pz+1.05,0),...q(px+a*dw,pz+.03,ka),...q(px+b*.75,pz+1.05,0),...q(px+a*.75,pz+1.05,0)); } }
  o.dust(300,[5,3,3],CH,.012,.3);
  return {mood:.8,lamp:{p:[px,F+.6,pz+.35],c:[2.6,1.45,.5],r:1.3},cams:{open:shot([-.5,.8,.8],6.0,-11,11,{far:1.8}),street:shot([-1.0,.72,1.3],6.1,8,16,{far:1.85}),door:shot([.5,.8,-.9],5.8,16,14)}};
};
}
{
// Pricing: a balloon with twenty panels, one for each learner, on a village meadow. Fifteen are filled and it hangs under the ribbon (break-even); five more get in and it clears. An illustration.
function balloon(o,full){
  const G=20, DARK=5, R=.9, L=1.74, D=F+.13, LOW=.33, HIGH=1.93, y0=full?HIGH:LOW, START=-.2, C0=.62, sm=(a,b,x)=>{ x=Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
  const same=(seed,f)=>{ const r=o.r; o.r=rng(seed); f(); o.r=r; }; // the same person in both pictures, whatever was drawn before
  const who=(seed,x,y,z,col,q={})=>same(seed,()=>o.person(x,y,z,col||CH,{h:.46,n:6,v:0,b:col?1.5:.7,...q}));
  const turn=(x,y,z,ry)=>{ const c=Math.cos(ry), s=Math.sin(ry); return (u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c]; }, AMBER=[.62,.33,.065];

  /* the meadow */
  o.board(M.grass);
  o.as(0,0,0,0,0,()=>{ for(let i=0;i<30;i++){ const t=i/29, z=1.36+t*1.55, x=-.52-.25*Math.sin(t*2)+(i%3-1)*.2+o.j(.05), n=7, r=.085+o.r()*.03, a0=o.r()*3, c=mul(M.paving,.85+o.r()*.5), y=F+.012; if(Math.hypot(x,z)>2.93) continue; for(let k=0;k<n;k++){ const P=(k,h,q=1)=>{ const a=a0+k/n*TAU; return [x+Math.cos(a)*r*q*1.15,h,z+Math.sin(a)*r*q*.8]; }; o.tri([x,y,z],P(k,y,.9),P(k+1,y,.9),[0,1,0],c); o.quad(P(k,F),P(k+1,F),P(k+1,y,.9),P(k,y,.9),mul(c,.8)); } }
    for(let i=0;i<150;i++){ const a=o.r()*TAU, q=1.55+o.r()*1.42, x=Math.cos(a)*q, z=Math.sin(a)*q; if(Math.abs(x+.6)<.42&&z>0) continue; const h=.05+o.r()*.05, c=mul(M.leaf2,.7+o.r()*.6); for(let k=0;k<3;k++){ const b=o.r()*TAU, dx=Math.cos(b)*.014, dz=Math.sin(b)*.014, ex=o.j(.05); o.quad3([x-dx,F,z-dz],[x+dx,F,z+dz],[x+ex,F+h,z+o.j(.05)],c); }
      if(i%5===0){ const c=i%2?M.ivory:M.brass; for(let k=0;k<5;k++){ const b=k/5*TAU; o.quad3([x,F+h,z],[x+Math.cos(b)*.024,F+h+.012,z+Math.sin(b)*.024],[x+Math.cos(b+.9)*.024,F+h+.012,z+Math.sin(b+.9)*.024],c); } } } });
  for(const [a,q,h,c] of [[3.42,2.62,1.25,0],[3.8,2.6,1.7,1],[4.2,2.62,1.35,0],[4.62,2.68,1.85,0],[5.02,2.6,1.4,1],[5.4,2.66,1.65,0]]) o.tree(Math.cos(a)*q,F,Math.sin(a)*q,h,c?mul(M.leaf2,.8):M.leaf);
  for(const [x,z,r] of [[-2.0,-1.55,.17],[-.75,-2.25,.2],[.6,-2.3,.16],[1.45,-1.95,.2],[2.72,.3,.13],[-2.75,.45,.14]]) o.as(x,F,z,1,0,()=>o.clump(x,F+r*.5,z,r,M.leaf));

  /* the round oak deck with its brass edge, steps, stakes and sandbags */
  o.as(0,F,0,0,0,()=>{ o.disc(0,F,0,1.16,.05,M.walnut,0,64); o.disc(0,F+.05,0,1.1,D-F-.05,M.oak,7.7,64); for(let i=0;i<64;i++){ const a=i/64*TAU,b=(i+1)/64*TAU; o.beam([Math.cos(a)*1.1,D-.004,Math.sin(a)*1.1],[Math.cos(b)*1.1,D-.004,Math.sin(b)*1.1],.017,M.brass,0,5); } });
  const GA0=1.98, gx=Math.cos(GA0), gz=Math.sin(GA0), gy=Math.PI/2-GA0; o.box(gx*1.2,F,gz*1.2,.5,.085,.24,M.oak,0,gy); o.box(gx*1.34,F,gz*1.34,.5,.042,.2,M.walnut,0,gy);
  const ST=[.35,2.75,3.95,5.5].map(a=>[Math.cos(a)*.9,D,Math.sin(a)*.9]);
  for(const [x,y,z] of ST) o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.045,.02,M.brass,0,14); o.beam([x,y,z],[x,y+.11,z],.017,M.brass,0,8); o.disc(x,y+.1,z,.032,.022,M.brass,0,12); for(let k=0;k<2;k++) for(let i=0;i<14;i++){ const a=i/14*TAU,b=(i+1)/14*TAU, r=.085-k*.018; o.beam([x+Math.cos(a)*r,y+.012+k*.02,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+.012+k*.02,z+Math.sin(b)*r],.011,mul(M.cream,.75),0,4); } });
  const bag=(x,y,z,ry,c=mul(M.oak,1.25))=>{ const P=turn(x,y,z,ry), n=10, m=6, at=(i,j)=>{ const a=i/n*TAU, t=j/m*Math.PI, r=Math.pow(Math.sin(t),.55); return [[-Math.cos(t)*.105,.05+Math.sin(a)*r*.05,Math.cos(a)*r*.068],[-Math.cos(t)*.5,Math.sin(a)*r,Math.cos(a)*r]]; }, cs=Math.cos(ry), sn=Math.sin(ry); for(let j=0;j<m;j++) for(let i=0;i<n;i++) for(const [p,q] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const [v,w]=at(p,q); o.s.push(...P(...v),w[0]*cs+w[2]*sn,w[1],-w[0]*sn+w[2]*cs,...c,0,...o.spin); } const a=P(.1,.05,0), b=P(.135,.075,0); o.beam(a,b,.014,M.cream,0,5); };
  for(const [x,z,ry] of [[.86,.5,.7]]) o.as(x,D,z,1,0,()=>{ bag(x,D,z,ry); bag(x-.14,D,z+.14,ry+.3); bag(x-.07,D+.085,z+.07,ry+.1,mul(M.oak,1.45)); });

  /* a low white fence with the gate where the learners wait */
  o.as(0,F,0,0,0,()=>{ const q=1.52, seg=(a0,a1)=>{ const n=Math.round((a1-a0)*q/.115); for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n, x=Math.cos(a)*q, z=Math.sin(a)*q, ry=Math.PI/2-a, P=turn(x,F,z,ry); o.box(x,F,z,.05,.17,.018,M.cream,0,ry); o.quad3(P(-.025,.17,.009),P(.025,.17,.009),P(0,.21,0),M.cream); if(i<n){ const b=a0+(a1-a0)*(i+1)/n; for(const h of [.06,.135]) o.beam([x*.99,F+h,z*.99],[Math.cos(b)*q*.99,F+h,Math.sin(b)*q*.99],.01,mul(M.cream,.85),0,4); } } }; seg(.55,GA0-.23); seg(GA0+.23,2.85); });
  o.as(gx*1.52,F,gz*1.52,1,0,()=>{ for(const s of [-1,1]){ const a=GA0+s*.2, x=Math.cos(a)*1.52, z=Math.sin(a)*1.52; o.box(x,F,z,.065,.36,.065,M.walnut,0,gy); o.box(x,F+.36,z,.09,.025,.09,M.brass,0,gy); o.disc(x,F+.385,z,.026,.04,M.brass,0,10); } });

  /* break-even: two poles and one ribbon */
  const PX=1.95, PZ=1.04;
  for(const s of [-1,1]) o.as(s*PX,F,PZ,1,0,()=>{ const x=s*PX; o.disc(x,F,PZ,.13,.05,M.walnut,0,20); o.disc(x,F+.05,PZ,.09,.035,M.brass,0,20); o.beam([x,F,PZ],[x,L+.22,PZ],.034,mul(M.oak,1.15),0,12); for(const y of [L-.075,L+.06]) o.disc(x,y,PZ,.045,.02,M.brass,0,14); o.disc(x,L+.21,PZ,.05,.03,M.brass,0,14); const N=8; for(let j=0;j<N;j++) for(let i=0;i<12;i++) for(const [p,q] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const a=p/12*TAU,t=q/N*Math.PI, n=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)]; o.s.push(x+n[0]*.055,L+.29+n[1]*.06,PZ+n[2]*.055,...n,...M.brass,0,...o.spin); } });
  o.as(0,L,PZ,0,0,()=>{ const N=56, c=full?AMBER:M.red, e=full?.4:.45, H=.03, P=(i,s)=>{ const t=i/N, u=t*2-1; return [u*PX,L-.055*(1-u*u)+s*H,PZ+.035+.018*Math.sin(t*23)*(1-u*u)+s*.008*Math.sin(t*31)]; };
    for(let i=0;i<N;i++){ const k=.88+.16*Math.cos(i/N*23); o.quad(P(i,-1),P(i+1,-1),P(i+1,1),P(i,1),mul(c,k),e); const b=v=>[v[0],v[1],v[2]-.014]; o.quad(P(i,1),P(i+1,1),b(P(i+1,1)),b(P(i,1)),c,e); o.quad(b(P(i,-1)),b(P(i+1,-1)),P(i+1,-1),P(i,-1),mul(c,.6),e); }
    for(const s of [-1,1]){ const x=s*PX, z=PZ+.05; o.box(x,L-.05,PZ,.09,.1,.1,c,e); for(const [d,l] of [[-.03,.36],[.035,.27]]){ const p=(t,q)=>[x+d*(1+t*1.6)+q*.03,L-.02-t*l,z+.012*Math.sin(t*6+d*50)]; for(let i=0;i<5;i++) o.quad(p((i+1)/5,-1),p((i+1)/5,1),p(i/5,1),p(i/5,-1),mul(c,.8),e); } } });

  /* the ticket booth */
  { const X=2.12, Z=-.62, ry=.16, P=turn(X,F,Z,ry), W=.4, E=.3, B=(u,v,w,a,h,d,c,e=0)=>{ const p=P(u,v,w); o.box(p[0],p[1],p[2],a,h,d,c,e,ry); }, stripe=i=>i%2?M.walnut:M.cream;
    o.as(X,F,Z,1,0,()=>{ B(0,0,0,W*2+.1,.05,E*2+.1,M.walnut); for(let i=0;i<9;i++) B((i-4)*W*2/9,.05,E,W*2/9-.004,.4,.035,stripe(i)); for(let i=0;i<7;i++) for(const s of [-1,1]) B(s*W,.05,(i-3)*E*2/7,.035,.4,E*2/7-.004,stripe(i)); B(0,.05,-E,W*2,.95,.035,M.walnut); B(0,.45,E+.03,W*2+.12,.035,.17,M.oak); B(0,.45,0,W*2,.02,E*2,M.oak);
      for(const a of [-1,1]) for(const b of [-1,1]) B(a*W,.05,b*E,.055,.98,.055,M.cream); B(0,.94,E,W*2,.06,.04,M.walnut); B(0,.55,-E+.025,.62,.34,.01,[1,.62,.22],.5); B(-.2,.485,E+.03,.12,.07,.08,M.brass); B(.2,.485,E+.03,.15,.016,.1,M.paper); B(.2,.501,E+.03,.12,.012,.08,M.brass);
      const a=W+.1, b=E+.12, y=1.0, top=P(0,1.42,0), S=(p,q,n)=>{ for(let i=0;i<n;i++){ const t=i/n, u=(i+1)/n, m=(t+u)/2, at=(t,v)=>P(p[0]+(q[0]-p[0])*t,v,p[1]+(q[1]-p[1])*t), c=stripe(i); o.quad3(at(t,y),at(u,y),top,c); o.quad3(at(t,y),at(u,y),at(u,y-.07),c); o.quad3(at(t,y),at(u,y-.07),at(t,y-.07),c); const A=at(t,y-.07), B=at(u,y-.07), C=at(m,y-.07); for(let k=0;k<4;k++){ const g=j=>{ const h=Math.PI*j/4; return A.map((v,z)=>v+(B[z]-v)*(.5-.5*Math.cos(h))-(z===1?.04*Math.sin(h):0)); }; o.tri(C,g(k),g(k+1),[Math.sin(ry),0,Math.cos(ry)],c); } } };
      S([-a,b],[a,b],9); S([a,b],[a,-b],7); S([a,-b],[-a,-b],9); S([-a,-b],[-a,b],7); B(0,1.38,0,.07,.05,.07,M.brass); o.beam(P(0,1.4,0),P(0,1.66,0),.01,M.brass,0,6); o.quad3(P(.008,1.655,0),P(.008,1.53,0),P(.2,1.59,.02),M.navy); });
    const k=P(0,.03,-.02); who(12,k[0],k[1]+.2,k[2],[.35,.5,.8]); }

  /* the picnic table, a bench, a cat asleep */
  { const X=-2.12, Z=-.42, ry=.5, P=turn(X,F,Z,ry), B=(u,v,w,a,h,d,c)=>{ const p=P(u,v,w); o.box(p[0],p[1],p[2],a,h,d,c,0,ry); };
    o.as(X,F,Z,1,0,()=>{ for(let i=0;i<4;i++) B(0,.255,(i-1.5)*.085,.82,.025,.078,mul(M.oak,1+.12*(i%2))); for(const s of [-1,1]){ for(let i=0;i<2;i++) B(0,.14,s*(.27+i*.07),.82,.022,.062,M.oak); B(s*.28,.115,0,.045,.026,.66,M.walnut); for(const t of [-1,1]) o.beam(P(s*.28,0,t*.24),P(s*.28,.25,t*.09),.02,M.walnut,0,5); } B(0,.28,0,.4,.006,.33,M.cream); B(0,.2801,0,.13,.007,.335,M.slate);
      const b=P(-.24,.28,0); o.box(b[0],b[1],b[2],.15,.075,.11,mul(M.oak,1.5),0,ry); o.box(b[0],b[1]+.075,b[2],.16,.015,.12,M.walnut,0,ry); const c=P(.05,.286,.03); o.disc(c[0],c[1],c[2],.06,.01,M.ivory,0,18); o.disc(c[0],c[1]+.01,c[2],.042,.03,M.brass,0,14); for(const [u,w] of [[.2,.08],[.17,-.09]]){ const q=P(u,.286,w); o.disc(q[0],q[1],q[2],.018,.045,M.ivory,0,10); } });
    for(const [i,u,w] of [[0,-.18,-.32],[1,.2,-.32]]){ const q=P(u,-.05,w); who(31+i,q[0],q[1]+.05,q[2],null,{v:2}); } }
  { const X=1.62, Z=1.98, ry=-.35, P=turn(X,F,Z,ry), B=(u,v,w,a,h,d,c)=>{ const p=P(u,v,w); o.box(p[0],p[1],p[2],a,h,d,c,0,ry); };
    o.as(X,F,Z,1,0,()=>{ for(let i=0;i<3;i++) B(0,.15,(i-1)*.065,.72,.024,.058,mul(M.oak,1.05)); for(let i=0;i<2;i++) B(0,.24+i*.085,-.12,.72,.062,.02,mul(M.oak,1.05)); for(const s of [-1,1]){ B(s*.3,0,.07,.035,.15,.035,M.walnut); B(s*.3,0,-.115,.035,.38,.035,M.walnut); } });
    const c=P(.17,.174,0); o.as(c[0],c[1],c[2],8,.05,()=>{ const f=M.slate; o.clump(c[0],c[1]+.045,c[2],.082,f,.62); const h=P(.09,.215,.04); o.clump(h[0],h[1],h[2],.043,f,.85); for(const s of [-1,1]) o.quad3([h[0]+s*.03-.014,h[1]+.025,h[2]],[h[0]+s*.03+.014,h[1]+.025,h[2]],[h[0]+s*.032,h[1]+.08,h[2]],f); for(let i=0;i<7;i++){ const t=j=>{ const a=.4+j*.32; return [c[0]+Math.cos(a)*.1,c[1]+.02,c[2]+Math.sin(a)*.085]; }; o.beam(t(i),t(i+1),.014,M.ivory.map((v,k)=>i>4?v:f[k]),0,5); } }); }

  /* bunting at the back */
  const pole=(x,z,h)=>o.as(x,F,z,1,0,()=>{ o.beam([x,F,z],[x,F+h,z],.02,M.oak,0,8); o.disc(x,F+h,z,.032,.035,M.brass,0,10); }), PO=[[-2.86,.25,1.05],[-1.62,-1.75,1.3],[1.35,-1.55,1.3]]; for(const p of PO) pole(...p);
  const flags=(a,b,n)=>o.as((a[0]+b[0])/2,a[1],(a[2]+b[2])/2,0,0,()=>{ const p=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-.2*Math.sin(Math.PI*t),a[2]+(b[2]-a[2])*t]; for(let i=0;i<n;i++){ const A=p(i/n),B=p((i+1)/n), m=p((i+.5)/n); o.beam(A,B,.006,M.cream,0,4); const q=p((i+.12)/n), r=p((i+.88)/n); o.quad3(q,r,[m[0],m[1]-.15,m[2]+.015],[M.cream,M.slate,M.brass,mul(M.leaf2,1.3)][i%4]); } });
  flags([-2.86,F+1.04,.25],[-1.62,F+1.28,-1.75],13); flags([-1.62,F+1.28,-1.75],[1.35,F+1.28,-1.55],17); flags([1.35,F+1.28,-1.55],[2.08,F+1.36,-.72],7);

  /* the people who stay on the ground */
  const STAY=[[.42,F,1.86],[2.45,F,.55],[-1.72,F,1.5],[.86,F,2.12]]; STAY.forEach((p,i)=>who(50+i*3,...p,[[.45,.75,.6],[.95,.85,.68],[.9,.8,.66],[.35,.5,.8]][i])); who(71,1.46,F,1.97,null,{v:2}); who(80,-.86,D,.3,[.35,.5,.8]);

  /* the balloon: round on top, then straight sides down to the mouth */
  const TH=2.24, sT=Math.sin(TH), cT=Math.cos(TH), LEN=.9, prof=t=>{ const k=t*(TH+LEN); if(k<TH) return [Math.sin(k),.9*Math.cos(k)]; const q=k-TH; return [sT+cT*q,.9*cT-.9*sT*q]; }, low=prof(1), MY=C0, top=MY-low[1]*R, mouth=low[0]*R;
  const skin=(i,u,t)=>{ const f=START+(i+u)/G*TAU, [r,y]=prof(t), puff=Math.pow(Math.sin(Math.PI*u),.8), w=Math.min(1,r*1.1); let q=r*R, yy=top+y*R;
    if(!full&&i<DARK){ const sl=Math.pow(Math.sin(Math.PI*(i+u)/DARK),.7)*sm(0,.25,t)*(1-.6*sm(.8,1,t)); q*=1-.13*sl; q-=R*w*puff*(.05+.016*Math.sin(t*31+i*2.1+u*5)+.012*Math.sin(t*17-u*9+i)); yy-=.05*sl; } else q+=R*.062*w*puff*(1-.5*sm(.85,1,t));
    return [Math.cos(f)*q,y0+yy,Math.sin(f)*q]; };
  o.spin=[0,0,1,0]; // everything from here rides up between the two pictures
  { const one=[], U=[0,.035,.1,.26,.5,.74,.9,.965,1], nu=8, nt=28, d=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]], vert=(j,u,t)=>{ const e=.004, p=skin(j,u,t), A=d(skin(j,Math.min(1,u+e),t),skin(j,Math.max(0,u-e),t)), B=d(skin(j,u,Math.min(1,t+e)),skin(j,u,Math.max(.001,t-e))), n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]], g=(n[0]*p[0]+n[2]*p[2]+n[1]*(p[1]-y0-top)*(t<.7?1:0)<0?-1:1)/(Math.hypot(...n)||1); return [p,n.map(x=>x*g)]; };
    { const q=DARK/G*TAU, c=Math.cos(q), z=Math.sin(q), un=v=>[v[0]*c+v[2]*z,v[1],v[2]*c-v[0]*z]; for(let b=0;b<=nt;b++) for(let a=0;a<=nu;a++){ const u=U[a], t=.004+.996*b/nt, [p,n]=vert(DARK,u,t); one.push([un(p),un(n)]); } }
    for(let i=0;i<G;i++){ const five=i<DARK, dark=five&&!full, V=[], tc=Math.cos(i/G*TAU), ts=Math.sin(i/G*TAU);
      for(let b=0;b<=nt;b++) for(let a=0;a<=nu;a++){ const u=U[a], t=.004+.996*b/nt, w=v=>[v[0]*tc-v[2]*ts,v[1],v[0]*ts+v[2]*tc], [p,n]=dark?vert(i,u,t):one[b*(nu+1)+a].map(w);
        const edge=Math.min(u,1-u), seam=edge<.01?.35:.72+.28*sm(.02,.3,edge), heat=Math.pow(t,1.5), belt=t>.6&&t<.655; let c=dark?mul(M.stone,i%2?1.25:1.7):five?(i%2?[.50,.23,.035]:[.70,.38,.07]):i%2?M.cream:[.46,.20,.032]; if(belt&&!dark) c=mul(M.walnut,1.6); V.push([p,n,mul(c,seam),dark?0:(full?.16:.05)+(full?.75:.3)*heat+(five?.16:0)]); }
      for(let b=0;b<nt;b++) for(let a=0;a<nu;a++){ const m=b*(nu+1)+a; for(const q of [m,m+nu+1,m+nu+2,m,m+nu+2,m+1]){ const v=V[q]; o.s.push(...v[0],...v[1],...v[2],v[3],...o.spin); } } } }
  // mouth, ropes, burner
  const at=(a,r,y)=>[Math.cos(a)*r,y0+y,Math.sin(a)*r], BW=.43, BD=.29, BH=.25, rim=a=>{ const c=Math.cos(a), s=Math.sin(a), k=Math.pow(Math.pow(Math.abs(c),4)+Math.pow(Math.abs(s),4),-.25); return [c*k*BW,s*k*BD]; };
  o.disc(0,y0+top+.9*R-.01,0,.07,.025,M.brass,0,16);
  for(let i=0;i<20;i++) o.beam(at(i/20*TAU,mouth,MY),at((i+1)/20*TAU,mouth,MY),.012,M.brass,0,5);
  for(let i=0;i<12;i++){ const a=(i+.5)/12*TAU, q=rim(a); o.beam(at(a,mouth,MY),[q[0],y0+BH,q[1]],.005,mul(M.cream,.7),0,4); }
  for(const a of [.7,2.44,3.84,5.58]){ const q=rim(a); o.beam([q[0],y0+BH,q[1]],[q[0]*.3,y0+.53,q[1]*.4],.01,M.walnut,0,5); } o.disc(0,y0+.51,0,.075,.03,M.brass,0,16);
  // wicker: over and under, row by row
  const m=72, N=13; for(let j=0;j<N;j++) for(let i=0;i<m;i++){ const a=i/m*TAU,b=(i+1)/m*TAU, y1=y0+BH*j/N, y2=y0+BH*(j+1)/N, on=(i+j)%2, g=j=>.88+.12*j/N, k=on?1.02:.99, p=rim(a), q=rim(b); o.quad([p[0]*g(j)*k,y1,p[1]*g(j)*k],[q[0]*g(j)*k,y1,q[1]*g(j)*k],[q[0]*g(j+1)*k,y2,q[1]*g(j+1)*k],[p[0]*g(j+1)*k,y2,p[1]*g(j+1)*k],on?mul(M.oak,1.5):mul(M.oak,.75)); }
  for(const [y,w,c] of [[BH,.021,M.walnut],[.01,.015,M.walnut]]) for(let i=0;i<32;i++){ const p=rim(i/32*TAU), q=rim((i+1)/32*TAU), g=y>.1?1:.89; o.beam([p[0]*g,y0+y,p[1]*g],[q[0]*g,y0+y,q[1]*g],w,c,0,6); }
  o.as(0,y0,0,1,0,()=>o.box(0,y0+.01,0,.68,.02,.44,M.walnut));
  [[-.25,-.12],[.08,-.13],[.28,-.1]].forEach(([x,z],i)=>who(101+i*7,x,y0+.02,z,[[.3,.45,.75],[.95,.85,.68],[.45,.62,.38]][i],{loop:2}));
  // the flame
  const puff=(x,y,z,rx,ry,col,k,n=18)=>{ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; o.g.push(x,y,z,...col,k, x+rx*Math.cos(a),y+ry*Math.sin(a),z,...col,0, x+rx*Math.cos(b),y+ry*Math.sin(b),z,...col,0); } }, fl=full?1:.6;
  puff(0,y0+.64,.02,.034,.13*fl,[1,.8,.45],1.5); puff(0,y0+.62,.03,.32,.32,AM,full?.5:.25);
  for(let i=0;i<o.n(120);i++) o.dot([o.j(.03),y0+.54,o.j(.03)],mul(lerp(AM,CH,o.r()),.7),.016,[o.j(.05),y0+.54+(.13+o.r()*.18)*fl,o.j(.05)],-(.9+o.r()));

  /* what changes */
  const FIVE=[[-.62,1.7],[-.3,1.78],[-.95,1.76],[-.72,2.02],[-.34,2.1]], IN=[[-.31,.12],[-.1,.14],[.11,.14],[.31,.12],[-.09,-.1]], PACK=[M.navy,M.leaf2,M.slate,mul(M.oak,1.2),M.leaf], gold=[1,.6,.17];
  // they reach the basket just as it leaves the deck: later ones step a little higher
  const boards=(x,z,X)=>{ X*=.8; const d=Math.min(1,Math.hypot(X-x,.5,.4-z)/5), w=.21+.72*d; return [X,LOW+4*w*w*w*(HIGH-LOW)*.9,.4]; };
  const pack=(x,y,z,ry,c)=>{ const P=turn(x,y,z,ry), B=(u,v,w,a,h,d,q)=>{ const p=P(u,v,w); o.box(p[0],p[1],p[2],a,h,d,q,0,ry); }; B(0,0,0,.115,.12,.075,c); B(0,.12,-.005,.1,.025,.062,mul(c,1.25)); B(0,.015,.045,.08,.055,.025,mul(c,1.5)); B(0,.05,.06,.02,.014,.008,M.brass); o.beam(P(-.025,.14,-.02),P(0,.175,-.02),.007,M.cream,0,4); o.beam(P(0,.175,-.02),P(.025,.14,-.02),.007,M.cream,0,4); };
  if(full){ FIVE.forEach((_,i)=>{ who(200+i*5,IN[i][0],y0+.02,IN[i][1],gold,{loop:2}); const x=(i-2)*.155, z=BD+.055; o.as(x,y0+.05,z,1,0,()=>pack(x,y0+.05,z,0,PACK[i])); });
    for(const [x,z] of [[-.4,.2],[.4,.2]]) o.beam([x,y0+.05,z],[x*1.06,y0-.2,z+.02],.009,mul(M.cream,.75),0,5);
    o.spin=[0,0,0,0]; STAY.forEach(([x,y,z],i)=>{ const X=x+.09; o.as(X,y+.22,z,4,.22,()=>{ o.beam([X,y+.2,z+.01],[X,y+.66,z+.01],.008,M.oak,0,5); o.quad3([X,y+.655,z+.01],[X,y+.5,z+.01],[X+.21,y+.58,z+.03],AMBER); }); }); }
  else { o.spin=[0,0,0,0]; FIVE.forEach(([x,z],i)=>{ who(200+i*5,x,F,z,gold,{via:boards(x,z,IN[i][0])}); const X=x-.145, Z=z+.05; o.as(X,F,Z,3,0,()=>pack(X,F,Z,.25*(i%3-1),PACK[i])); });
    for(const [x,y,z] of ST){ const s=Math.sign(x), t=Math.sign(z); o.as(x,y,z,1,0,()=>o.beam([x,y+.09,z],[s*.4,y0+.22,t*.22],.011,mul(M.cream,.8),0,5)); } }
  o.dust(300,[5,3,3],CH,.012,.3);
  return {ride:y0,mood:full?1:-.35,gather:[0,LOW+.35,.3],lamp:{p:[0,y0+.66,.3],c:full?[2.8,1.45,.5]:[1.1,.55,.22],r:full?1.1:.8},cams:{open:full?shot([0,1.85,.4],6.6,16,9,{far:1.85}):shot([0,1.05,.6],6.6,16,10,{far:1.85}),peak:full?shot([0,2.6,0],8.4,18,12):shot([0,1.32,0],8,18,13),crowd:full?shot([.05,1.3,.8],7.6,12,14):shot([-.1,.8,.9],6.4,10,16)}};
}
S.pricing=o=>balloon(o,false); S.pricingFix=o=>balloon(o,true);
}
{
// How I work with Claude: a small timber hall going up, read from left to right. The plan on the table, the team passing panels along, the check on the bench (one red panel set aside), the finished end with its lights on.
S.method=o=>{
  const OAK=mul(M.oak,1.25), PALE=[.27,.155,.075], DK=mul(M.walnut,1.3), CR=M.cream, SL=mul(M.slate,1.15), ROPE=[.30,.22,.12];
  const v=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k), mid=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const man=(x,y,z,col,r,m={})=>{ o.person(x,y,z,col,{h:.46,v:0,n:0,b:1.6,...m}); o.f[o.f.length-7]=r; };
  // a plank or panel with thickness: q = 4 outer corners (a,b along the bottom, c,d the top), n = the way it faces
  const slab=(q,t,col,side=mul(col,.6))=>{ const u=v(q[1],q[0],-1), w=v(q[3],q[0],-1), n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]], l=Math.hypot(...n), i=q.map(p=>v(p,n,-t/l)); o.quad(...q,col); o.quad(i[1],i[0],i[3],i[2],side); for(let k=0;k<4;k++){ const j=(k+1)%4; o.quad(i[k],i[j],q[j],q[k],side); } };

  // ground: grass, with one paved way that runs from the plan to the open hall
  o.board(M.grass);
  o.as(0,0,0,0,0,()=>{ for(let i=0;i<13;i++) for(let j=0;j<4;j++){ const x=-2.42+i*.385+(j%2)*.13, z=.92+j*.3+Math.sin(i*.5)*.05; if(Math.hypot(x,z)>2.72) continue; o.box(x,F,z,.355,.014+((i*3+j*5)%4)*.003,.27,mul(M.paving,.92+((i*7+j*3)%5)*.07)); } });

  // the hall: 7 oak ribs, 6 bays
  const X=i=>-1.38+i*.6, ZC=-.85, D=.98, EY=1.42, TOP=1.62, A1=1.36, FL=F+.09, c1=Math.cos(A1), K=6;
  const prof=(u,g=0)=>{ const a=u*A1, z=D*(Math.cos(a)-c1)/(1-c1), y=EY+TOP*Math.sin(a)/Math.sin(A1), nz=Math.cos(a)*TOP/D, ny=Math.sin(a), l=Math.hypot(nz,ny); return [z+nz/l*g,y+ny/l*g]; }, at=(x,u,s,g=0)=>{ const [z,y]=prof(u,g); return [x,y,ZC+s*z]; };
  o.as(0,0,0,0,0,()=>{ o.box((X(0)+X(6))/2,F,ZC,X(6)-X(0)+.3,.06,2*D+.34,M.stone); for(let i=0;i<9;i++) o.box((X(0)+X(6))/2,F+.06,ZC-D+(i+.5)*2*D/9,X(6)-X(0)+.2,.03,2*D/9-.012,mul(OAK,.85+(i*5%4)*.09)); o.box(1.32,F,.36,.95,.05,.3,M.stone); });
  for(let i=0;i<=K;i++) o.as(X(i),F,ZC,1,0,()=>{ const x=X(i), w=.045, d=.1, c=i<2?PALE:mul(PALE,.86);
    for(const s of [1,-1]){ o.box(x,FL,ZC+s*(D-d/2),w*2,EY-FL,d,c); const n=12; for(let k=0;k<n;k++){ const a=k/n, b=(k+1)/n, q=(e,t,g)=>at(x+e*w,t,s,g); for(const g of [0,-d]) o.quad(q(-1,a,g),q(1,a,g),q(1,b,g),q(-1,b,g),mul(c,g?.8:1)); for(const e of [-1,1]) o.quad(q(e,a,0),q(e,a,-d),q(e,b,-d),q(e,b,0),mul(c,.9)); } }
    o.box(x,2.36,ZC,.05,.07,1.36,mul(c,.9)); });
  // long timbers between the ribs
  for(const s of [1,-1]) for(const [u,w] of [[.0,.034],[.34,.022],[.67,.022]]) for(let i=0;i<K;i++) o.beam(at(X(i),u,s,-.04),at(X(i+1),u,s,-.04),w,mul(PALE,.8),0,5);
  for(let i=0;i<K;i++) o.beam([X(i),EY+TOP-.03,ZC],[X(i+1),EY+TOP-.03,ZC],.04,PALE,0,6);
  // roof panels, laid from the right: three bays done, the next one half way
  const N=6, plate=(i,k,s)=>{ const x0=X(i)+.012, x1=X(i+1)-.012, a=k/N, b=(k+1)/N, q=[at(x0,a,s,.085),at(x1,a,s,.085),at(x1,b,s,.05),at(x0,b,s,.05)]; if(k===0) for(const j of [0,1]) q[j]=v(q[j],[0,-.06,s*.05]); return s>0?q:[q[1],q[0],q[3],q[2]]; };
  const tone=(i,k)=>k%2?mul(CR,.82+((i*3+k)%3)*.05):mul(SL,.95+((i*5+k)%3)*.12);
  for(const s of [1,-1]) for(let i=2;i<K;i++) for(let k=0;k<N;k++){ if(i===2&&k>(s>0?1:2)) continue; const q=plate(i,k,s), c=mid(q[0],q[2],.5); o.as(...c,1,0,()=>{ for(let j=0;j<4;j++){ const e=j/4+.006, f=(j+1)/4-.006; slab([mid(q[0],q[1],e),mid(q[0],q[1],f),mid(q[3],q[2],f),mid(q[3],q[2],e)],.035,mul(tone(i,k),.9+((i*3+k*5+j*7)%4)*.06)); } }); }
  o.box((X(3)+X(6))/2,EY+TOP+.03,ZC,X(6)-X(3)+.14,.05,.17,CR);
  // the finished end: oak back wall with lit windows, a gable with a tall window, light and two guests
  const xm=(X(3)+X(6))/2; o.as(xm,F,ZC-D,1,0,()=>{ const n=12; for(let i=0;i<n;i++) o.box(X(3)+(i+.5)*1.8/n,FL,ZC-D+.05,1.8/n-.008,EY-FL,.05,mul(OAK,.85+(i*7%4)*.08)); });
  for(let i=3;i<6;i++) o.window('back',(X(i)+X(i+1))/2,FL+.3,ZC-D+.08,.3,.78,'warm');
  o.as(X(6),F,ZC,1,0,()=>{ const x=X(6)+.05, n=20; for(let i=0;i<n;i++){ const f=t=>D*(1-2*t), h=z=>{ let u=0; while(u<1&&prof(u)[0]>Math.abs(z)) u+=.01; return prof(Math.min(1,u))[1]; }, z0=f(i/n)-.004, z1=f((i+1)/n)+.004, c=mul(CR,.80+(i*7%4)*.05); const p=[[x,FL,ZC+z0],[x,FL,ZC+z1],[x,h(z1),ZC+z1],[x,h(z0),ZC+z0]]; o.quad(...p,c); o.quad(...p.map(q=>[x-.04,q[1],q[2]]),mul(OAK,.9)); }
    for(let k=0;k<12;k++) for(const s of [1,-1]) o.beam(at(x+.02,k/12,s,.03),at(x+.02,(k+1)/12,s,.03),.035,PALE,0,5); for(const s of [1,-1]) o.box(x+.02,FL,ZC+s*D,.07,EY-FL,.07,PALE); });
  o.window('left',X(6)+.06,FL+.32,ZC+.42,.4,1.15,'warm'); o.window('left',X(6)+.06,FL+.32,ZC-.42,.4,1.15,'warm'); o.window('left',X(6)+.06,2.05,ZC,.34,.5,'warm');
  for(let i=3;i<6;i++) o.as(X(i),EY,ZC+D,1,0,()=>{ for(const e of [0,1]){ const x=X(i+e), s=e?-1:1; o.beam([x+s*.03,EY-.3,ZC+D-.05],[x+s*.27,EY-.03,ZC+D-.05],.018,PALE,0,4); } });
  o.chandelier(xm+.02,.98,ZC+.35,.19);
  man(1.02,FL,-.32,[.86,.80,.68],.86); man(1.36,FL,-.42,[.10,.22,.50],.31,{v:1}); o.pool(xm,FL+.012,ZC+.3,.95,AM,.5); o.pool(1.32,F+.075,.62,.75,AM,.32);
  // its small flag: done
  o.as(X(6)-.04,3.1,ZC,2,.05,()=>{ const x=X(6)-.04; o.beam([x,3.08,ZC],[x,3.62,ZC],.014,M.brass,0,6); slab([[x+.01,3.36,ZC],[x+.34,3.45,ZC],[x+.34,3.49,ZC],[x+.01,3.58,ZC]],.012,mul(M.brass,1.2)); });

  // the open end: scaffold with a deck, and someone fixing the frame
  const sx=[-1.62,-.98,-.34], sz=[.3,.66]; o.as(-.98,F,.48,1,0,()=>{ for(const x of sx) for(const z of sz) o.beam([x,F,z],[x,F+1.62,z],.017,ROPE,0,5); for(const y of [.95,1.52]) for(const z of sz) o.beam([sx[0]-.08,y,z],[sx[2]+.08,y,z],.013,ROPE,0,4); for(const x of sx) o.beam([x,.95,.22],[x,.95,.74],.013,ROPE,0,4); for(let i=0;i<3;i++) o.box(-.98,.965,.36+i*.115,1.46,.022,.1,mul(OAK,1+i*.12)); });
  man(-.92,.99,.46,[.30,.42,.24],.72);
  // the ladder at the bay that is being closed
  const ladder=(a,b,w)=>o.as(...a,1,0,()=>{ for(const s of [-1,1]) o.beam(v(a,[s*w,0,0]),v(b,[s*w,0,0]),.014,PALE,0,5); for(let i=1;i<11;i++){ const p=mid(a,b,i/11); o.beam(v(p,[-w,0,0]),v(p,[w,0,0]),.01,PALE,0,4); } });
  ladder([.12,F,.74],[.12,1.78,.2],.085); man(.12,.78,.56,[.34,.44,.56],.2);

  // the crane: mast, arm, and a panel swinging over its place
  const mx=-2.2, mz=-.12, jy=3.62, hx=.12; o.as(mx,F,mz,1,0,()=>{ o.box(mx,F,mz,.62,.08,.5,DK); for(const [a,b] of [[-1,0],[1,0],[0,1],[0,-1]]) o.beam([mx+a*.27,F+.08,mz+b*.21],[mx,F+.8,mz],.024,OAK,0,5); o.box(mx,F+.08,mz,.11,jy-F+.2,.11,OAK); o.box((mx-.62+hx+.14)/2,jy,mz,hx+.14-mx+.62,.09,.09,PALE); o.beam([mx,2.75,mz],[mx+.8,jy,mz],.028,OAK,0,5); o.beam([mx,jy+.3,mz],[hx,jy+.09,mz],.009,ROPE,0,4); o.beam([mx,jy+.3,mz],[mx-.58,jy+.09,mz],.009,ROPE,0,4); o.box(mx-.5,jy-.26,mz,.24,.26,.24,M.stone); o.box(mx,jy+.2,mz,.16,.05,.16,DK); });
  o.as(hx,jy,mz,4,.055,()=>{ const y=2.62, z=mz; o.beam([hx,jy,z],[hx,y+.36,z],.009,ROPE,0,4); o.disc(hx,jy-.07,z,.05,.05,M.brass,0,12); for(const s of [-1,1]) o.beam([hx,y+.36,z],[hx+s*.24,y+.1,z],.007,ROPE,0,4); for(let j=0;j<4;j++){ const a=hx-.28+j*.141, b=a+.135; slab([[a,y-.17,z+.12],[b,y-.17,z+.12],[b,y+.12,z-.04],[a,y+.12,z-.04]],.04,mul(tone(2,3),.92+(j*3%4)*.05)); } });

  // its winch, always turning a little
  { const y=1.16, z=mz+.1, sp=o.spin; o.beam([mx,y,mz],[mx,y,z+.05],.03,M.brass,0,8); o.as(mx,y,z,1,0,()=>{ o.spin=[mx,y,0,.45]; const n=20,R=.2, q=(a,R)=>[mx+Math.cos(a)*R,y+Math.sin(a)*R,z]; for(let i=0;i<n;i++) o.beam(q(i/n*TAU,R),q((i+1)/n*TAU,R),.018,PALE,0,5); for(let i=0;i<6;i++) o.beam(q(i/6*TAU,.02),q(i/6*TAU,R+.055),.011,PALE,0,4); o.spin=sp; }); }

  // 1 and 2: the drawing table. The plan of this very hall, the person who sets the goal, and a cat on the paper
  const tx=-1.7, tz=1.68, T=(a,b,h=0)=>[tx+a,F+.29-b*.42+h*.92,tz+b*.91+h*.39]; // a across, b down the sheet
  o.as(tx,F,tz,1,0,()=>{ slab([T(-.62,.36),T(.62,.36),T(.62,-.36),T(-.62,-.36)],.045,OAK); for(const a of [-.55,.55]) for(const b of [-.3,.3]){ const p=T(a,b,-.04); o.beam([p[0],F,p[2]],p,.022,DK,0,5); } });
  o.as(tx,F+.3,tz,1,.0,()=>{ const pg=[T(-.54,.31,.012),T(.5,.31,.012),T(.5,-.32,.012),T(-.54,-.32,.012)]; o.quad(...pg,mul(M.paper,1.05)); for(const e of [-.55,.51]) o.beam(T(e,.315,.03),T(e,-.325,.03),.028,mul(M.paper,.9),0,10);
    const ln=(a,b,c,d,w=.009)=>{ const l=Math.hypot(c-a,d-b), x=-(d-b)/l*w/2, y=(c-a)/l*w/2; o.quad(T(a+x,b+y,.018),T(a-x,b-y,.018),T(c-x,d-y,.018),T(c+x,d+y,.018),M.navy); };
    const ar=(cx,w,h)=>{ let p=null; for(let i=0;i<=14;i++){ const t=i/14*Math.PI, q=[cx-Math.cos(t)*w,.12-Math.sin(t)*h]; if(p) ln(...p,...q,.012); p=q; } ln(cx-w,.12,cx-w,.22,.012); ln(cx+w,.12,cx+w,.22,.012); }; for(let i=0;i<4;i++) ar(-.24+i*.09,.17,.31); ln(-.46,.22,.24,.22,.012); ln(-.46,.265,.24,.265,.006); });
  o.as(...T(.34,.17,.02),1,0,()=>{ const p=T(.34,.2,.02), n=16; for(const [R,h,c] of [[.062,0,M.brass],[.042,.008,mul(M.brass,1.45)]]) for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU, q=t=>T(.34+Math.cos(t)*R,.2+Math.sin(t)*R,.024+h); o.quad3(T(.34,.2,.024+h),q(b),q(a),c); } });
  { const G=[.30,.135,.045], c=T(.3,-.14,.05); o.as(c[0],c[1]-.03,c[2],8,.12,()=>{ o.clump(c[0],c[1]+.02,c[2],.105,G,.62); o.clump(c[0]-.1,c[1]+.045,c[2]+.035,.055,mul(G,1.12),.9); for(const s of [-1,1]){ const e=[c[0]-.1+s*.03,c[1]+.085,c[2]+.04]; o.quad3(v(e,[-.02,0,0]),v(e,[.02,0,0]),v(e,[s*.008,.042,0]),G); } let p=null; for(let i=0;i<=8;i++){ const a=-.5+i*.32, q=[c[0]+Math.cos(a)*.12,c[1]-.012,c[2]+Math.sin(a)*.1]; if(p) o.beam(p,q,.016,mul(G,.8),0,5); p=q; } }); }
  const rx=-.93, rz=1.72; o.pool(rx-.1,F+.03,rz+.05,.62,AM,.5); o.box(rx,F,rz,.3,.12,.26,OAK); man(rx,F+.12,rz,[1,.56,.10],.36); { const h=[rx-.035,F+.12+.28,rz+.06]; o.as(...h,8,.05,()=>o.beam(h,T(.2,.03,.03),.0085,M.brass,0,5)); }

  // 3: the team. Panels go from the stack from hand to hand, one place at a time, to the bench
  const px=k=>-.42+k*.47, pz=1.5, py=k=>k===0?F+.235:k===4?F+.27:F+.25, pan=(k,m=1,c=CR)=>{ for(let j=0;j<4;j++) o.box(px(k)+(j-1.5)*.086*m,py(k),pz+.1,.08*m,.03*m,.25*m,mul(c,.92+(j*3%4)*.05)); };
  o.as(px(0),F,pz+.1,1,0,()=>{ for(let i=0;i<2;i++) o.box(px(0)-.12+i*.24,F,pz+.1,.05,.035,.3,DK); for(let k=0;k<5;k++) o.box(px(0)+(k%2)*.012,F+.035+k*.04,pz+.1,.35,.034,.26,k%2?CR:SL); pan(0,.97); });
  for(let k=0;k<4;k++) o.morph(px(k),py(k),pz+.1,10,()=>pan(k),()=>pan(k+1));
  [[.10,.20,.46,.37],[.72,.66,.56,.63],[.30,.42,.24,.08]].forEach(([r,g,b,s],i)=>man(px(i+1),F,pz-.04,[r,g,b],s));
  // 4: the bench, a measuring stick, and the one panel that did not pass
  const bx=px(4); o.as(bx,F,pz+.1,1,0,()=>{ o.box(bx,F+.225,pz+.1,.62,.04,.36,OAK); for(const s of [-1,1]) for(const e of [-1,1]) o.beam([bx+s*.25,F+.23,pz+.1+e*.08],[bx+s*.28,F,pz+.1+e*.17],.017,DK,0,4); pan(4,.97); });
  man(bx+.06,F,pz-.14,[.12,.22,.46],.6); o.as(bx,F+.31,pz+.14,8,.12,()=>{ const y=F+.32, z=pz+.14; o.box(bx+.02,y,z,.66,.016,.035,mul(M.brass,1.3)); for(let i=0;i<9;i++) o.box(bx-.28+i*.075,y+.014,z+.006,.008,.004,i%2?.014:.026,M.ink); });
  o.as(2.12,F,1.62,1,0,()=>{ const x=2.12, z=1.62; for(const s of [-1,1]){ o.beam([x+s*.15,F,z+.12],[x+s*.15,F+.4,z-.08],.014,DK,0,4); o.beam([x+s*.15,F+.36,z-.06],[x+s*.15,F,z-.2],.014,DK,0,4); } for(let j=0;j<4;j++){ const a=x-.17+j*.086, b=a+.08, t=[1,1,.62,1][j], y=F+.05+.26*t, k=z+.15-.15*t; slab([[a,F+.05,z+.15],[b,F+.05,z+.15],[b,y+(j===2?.03:0),k],[a,y,k]],.03,mul(M.red,.3+(j%2)*.06)); } o.beam([x-.17,F+.12,z+.075],[x+.17,F+.12,z+.075],.012,DK,0,4);; });

  // around: timber, toolbox, wheelbarrow, lamps, a tree
  o.as(.52,F,2.48,1,0,()=>{ for(let r=0;r<3;r++) for(let i=0;i<4-r;i++) o.box(.52,F+.03+r*.075,2.36+r*.045+i*.09,.86,.068,.08,mul(PALE,.8+((r*3+i*5)%4)*.1)); for(const s of [-.35,.35]) o.box(.52+s,F,2.49,.05,.03,.42,DK); });
  o.as(1.4,F,2.3,1,0,()=>{ const x=1.4,z=2.3; o.box(x,F,z,.27,.11,.15,mul(M.navy,2.2)); o.box(x,F+.11,z,.28,.016,.16,mul(M.navy,3)); for(const s of [-1,1]) o.beam([x+s*.1,F+.12,z],[x+s*.1,F+.19,z],.009,M.brass,0,4); o.beam([x-.11,F+.19,z],[x+.11,F+.19,z],.012,M.brass,0,5); });
  o.as(-.56,F,2.44,1,0,()=>{ const x=-.56, z=2.44, c=mul(M.slate,1.6), A=[[x-.15,F+.12,z+.12],[x+.13,F+.12,z+.12],[x+.13,F+.12,z-.12],[x-.15,F+.12,z-.12]], B=[[x-.2,F+.27,z+.17],[x+.25,F+.27,z+.17],[x+.25,F+.27,z-.17],[x-.2,F+.27,z-.17]]; o.quad(...A,c); for(let k=0;k<4;k++){ const n=(k+1)%4; slab([A[k],A[n],B[n],B[k]],.014,mul(c,k%2?.85:1)); } o.quad(...B.map(q=>[q[0],q[1]-.035,q[2]]),mul(M.oak,.7)); for(let k=0;k<5;k++) o.box(x-.1+k*.065,F+.235,z+((k*3)%4-1.5)*.05,.09,.06,.07,M.stone);
    for(const e of [-1,1]){ o.beam([x+.36,F+.09,z+e*.03],[x-.5,F+.25,z+e*.15],.014,PALE,0,5); o.beam([x-.12,F+.15,z+e*.12],[x-.17,F,z+e*.13],.012,DK,0,4); } const R=.085, q=(a,e)=>[x+.33+Math.cos(a)*R,F+.09+Math.sin(a)*R,z+e*.02]; for(let i=0;i<16;i++){ const a=i/16*TAU,b=(i+1)/16*TAU; o.quad(q(a,1),q(b,1),q(b,-1),q(a,-1),M.ink); for(const e of [-1,1]) o.quad3([x+.33,F+.09,z+e*.02],q(a,e),q(b,e),mul(M.oak,.8)); } });
  o.tree(-2.2,F,-1.4,1.75,M.leaf); o.post(-2.62,F,.72,.85); o.post(2.6,F,.85,.85);
  // two people on their rounds, each with a lantern
  const walk=(a,b,col,speed,phase,r)=>{ man(...a,col,r,{to:b,speed,phase}); const d=[r>.5?.075:-.075,.17,.06]; o.dot(v(a,d),[1.5,.8,.28],.045,v(b,d),speed,phase); };
  walk([2.42,F,.78],[.42,F,.78],[.62,.52,.36],.055,.45,.3); walk([-1.3,FL,-1.0],[.55,FL,-1.0],[.74,.62,.42],.06,.3,.6);
  o.dust(300,[5,3,3],CH,.012,.3);
  return {mood:.8,lamp:{p:[xm,1.05,-.4],c:[5.5,2.9,1.1],r:1.6},cams:{}};
};
}
{
// The end: the same ballroom after the guests have left. One table is still laid, and one chair is pulled out for you.
S.sign=o=>{ const R=o.room({wins:4,side:1}), y=F; o.chandelier(.1,2.0,-.35,.36);
  const T=[[-1.55,-.95],[0,-1.05],[1.55,-.95],[-1.65,.35],[1.85,.3]]; for(const [x,z] of T){ o.cloth(x,y,z,.32,mul(M.cream,.75)); for(let i=0;i<4;i++){ const a=i/4*TAU+.5+x; o.chair(x+Math.cos(a)*.5,y,z+Math.sin(a)*.5,-a-Math.PI/2); } }
  o.as(.1,y,.75,0,0,()=>o.disc(.1,y,.75,1.02,.012,M.rug,0,48)); o.cloth(.1,y+.012,.75,.46); const t=y+.372;
  for(let i=0;i<5;i++){ const a=i/6*TAU+2.45, out=i===4?.98:.68; o.chair(.1+Math.cos(a)*.66,y+.012,.75+Math.sin(a)*.66,-a-Math.PI/2); } o.chair(1.02,y+.012,1.28,-2.35);
  for(let i=0;i<6;i++){ const a=i/6*TAU+2.45; o.disc(.1+Math.cos(a)*.33,t,.75+Math.sin(a)*.33,.075,.008,M.paper,0,20); }
  for(const [x,z,h] of [[-.04,.72,.2],[.1,.62,.27],[.2,.76,.16]]){ o.as(x,t,z,1,0,()=>{ o.disc(x,t,z,.035,.012,M.brass,0,14); o.beam([x,t,z],[x,t+h,z],.013,M.paper,0,8); }); o.as(x,t+h,z,7,.3,()=>o.beam([x,t+h+.005,z],[x,t+h+.05,z],.011,[1,.66,.25],4,6)); }
  o.dust(500,[5,2.4,3],CH,.012,.35);
  return {mood:.55,lamp:{p:[.08,t+.32,.72],c:[2.4,1.3,.55],r:1.1},cams:{}}; };
}
{
// Who did what: a small workshop in three steps, left to right. The press drafts, a person decides at the signpost, a checker goes over it with a glass and a list. An illustration.
S.team=o=>{
  o.board(M.oak); const y=F, AMB=[1,.56,.10];
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], unit=a=>{ const l=Math.hypot(...a)||1; return a.map(v=>v/l); }, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const ball=(c,r,col,n=12,e=0)=>{ const P=(i,j)=>{ const a=i/n*TAU, b=j/(n/2)*Math.PI; return [Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)]; }; for(let j=0;j<n/2;j++) for(let i=0;i<n;i++) for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const q=P(a,b); o.s.push(c[0]+q[0]*r[0],c[1]+q[1]*r[1],c[2]+q[2]*r[2],...unit([q[0]/r[0],q[1]/r[1],q[2]/r[2]]),...col,e,...o.spin); } };
  // a round thing with axis n (default: towards the front), d thick
  const puck=(c,R,d,col,n=[0,0,1],N=28,e=0)=>{ const u=unit(cross(Math.abs(n[1])>.9?[1,0,0]:[0,1,0],n)), v=cross(n,u), t=add(c,n,d), P=i=>{ const a=i/N*TAU; return add(add(t,u,Math.cos(a)*R),v,Math.sin(a)*R); }; o.beam(c,t,R,col,e,N); for(let i=0;i<N;i++) o.tri(t,P(i),P(i+1),n,col,e); };
  const lathe=(x,yy,z,pr,col,n=18)=>{ for(let k=0;k<pr.length-1;k++){ const [r0,h0]=pr[k],[r1,h1]=pr[k+1], s=unit([h1-h0,r0-r1,0]); for(let i=0;i<n;i++) for(const [a,t] of [[i,0],[i,1],[i+1,1],[i,0],[i+1,1],[i+1,0]]){ const g=a/n*TAU, r=t?r1:r0; o.s.push(x+Math.cos(g)*r,yy+(t?h1:h0),z+Math.sin(g)*r,Math.cos(g)*s[0],s[1],Math.sin(g)*s[0],...col,0,...o.spin); } } };
  // a flat solid of any outline (points a,b along u and v), d thick towards n, lit edges
  const plate=(c,u,v,pts,d,col,e=0)=>{ const n=unit(cross(u,v)), P=(q,k)=>add(add(add(c,u,q[0]),v,q[1]),n,k), m=pts.length, g=pts.reduce((a,q)=>[a[0]+q[0]/m,a[1]+q[1]/m],[0,0]); for(let i=0;i<m;i++){ const a=pts[i],b=pts[(i+1)%m]; o.tri(P(g,d),P(a,d),P(b,d),n,col,e); o.tri(P(g,0),P(b,0),P(a,0),n.map(q=>-q),mul(col,.8),e); o.quad(P(a,0),P(b,0),P(b,d),P(a,d),mul(col,.86),e); } };
  const X_=[1,0,0], Y_=[0,1,0], rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
  // a solid tick, s wide
  const tick=(c,u,v,s,col,d=.02)=>{ const n=unit(cross(u,v)), P=(a,b)=>add(add(c,u,a*s),v,b*s), bar=(a,b,k)=>{ const A=P(...a),B=P(...b),D=add(B,A,-1),l=Math.hypot(...D),U=unit(D),V=cross(n,U); plate(A.map((q,i)=>(q+B[i])/2),U,V,rect(l+k*.9,k),d,col); }; bar([-.42,.02],[-.12,-.3],s*.26); bar([-.12,-.3],[.44,.36],s*.26); };
  const sheet=(c,u,v,w=.24,h=.31,mark=false,col=M.paper)=>{ const n=unit(cross(u,v)), P=(a,b,d=0)=>add(add(add(c,u,a*w),v,b*h),n,d), T=.007; plate(c,u,v,rect(w,h),T,col);
    for(let k=0;k<(mark?2:4);k++){ const q=.32-k*.18, e=[.12,.34,.28,.34][k]; o.quad(P(-.34,q-.035,T+.002),P(e,q-.035,T+.002),P(e,q+.035,T+.002),P(-.34,q+.035,T+.002),mul(M.slate,k?1.5:.7)); }
    if(mark){ const m=add(add(c,u,.12*w),v,-.2*h); puck(add(m,n,T),w*.29,.004,mul(M.brass,1.15),n,14); } };
  const pile=(x,yy,z,n,w=.24,d=.31,seed=1)=>{ for(let k=0;k<n;k++){ const f=Math.abs(Math.sin(k*12.99+seed*7)*43.7)%1; o.box(x+(f-.5)*.02,yy+k*.016,z+(f*7%1-.5)*.02,w,.014,d,mul(M.paper,.66+.34*f),0,(f-.5)*.12); } };
  // a smooth ring
  const ring=(c,u,v,n,R,r,col,N=44,K=10)=>{ const Q=(i,j)=>{ const a=i/N*TAU,b=j/K*TAU, d=u.map((q,k)=>q*Math.cos(a)+v[k]*Math.sin(a)), m=d.map((q,k)=>q*Math.cos(b)+n[k]*Math.sin(b)); return [add(add(c,d,R),m,r),m]; }; for(let i=0;i<N;i++) for(let j=0;j<K;j++) for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const [p,m]=Q(a,b); o.s.push(...p,...m,...col,0,...o.spin); } };
  // draw f, then make it k times as big about (x,yy,z)
  const big=(x,yy,z,k,f)=>{ const a=o.s.length, c=[x,yy,z]; f(); for(let i=a;i<o.s.length;i+=14){ for(let q=0;q<3;q++) o.s[i+q]=c[q]+(o.s[i+q]-c[q])*k; if(o.s[i+13]) for(let q=0;q<2;q++) o.s[i+10+q]=c[q]+(o.s[i+10+q]-c[q])*k; } };
  const man=(x,yy,z,col,f,q={})=>{ const r=o.r; let k=0; o.r=()=>[.5,f][k++]??r(); o.person(x,yy,z,col,{h:.46,n:0,b:1.5,v:0,...q}); o.r=r; };

  // ---- the back of the workshop: a timber front in three bays, the middle one with a gable
  const Z=-1.5, L=-2.5, R=2.5, A=-1.16, B=.56, C=(A+B)/2, H=2.2, HC=2.45, RG=3.42, TB=mul(M.oak,1.15), zf=Z+.05;
  o.as(0,0,0,0,0,()=>{
    o.box((L+A)/2,y,Z,A-L,H,.1,M.wall); o.box((B+R)/2,y,Z,R-B,H,.1,M.wall); o.box(C,y,Z,B-A,HC,.1,M.wall); plate([C,y+HC,Z-.05],X_,Y_,[[-(B-A)/2,0],[(B-A)/2,0],[0,RG-HC]],.1,M.wall);
    o.box(0,y,zf+.015,R-L,.6,.04,M.dado); o.box(0,y+.6,zf+.02,R-L,.035,.06,M.cream); o.box(0,y,zf+.03,R-L,.06,.05,M.walnut); for(let i=0;i<13;i++) o.box(L+(i+.5)*(R-L)/13,y+.12,zf+.035,.28,.38,.02,mul(M.dado,1.35));
    for(const [a,b] of [[L,A],[B,R]]) o.box((a+b)/2,y+H,Z+.02,b-a+.06,.055,.2,M.cream);
    for(const [x,h] of [[L+.05,H],[A,HC],[B,HC],[R-.05,H]]) o.box(x,y,zf+.04,.12,h,.12,TB);
    for(const [a,b] of [[L,A],[B,R]]) o.box((a+b)/2,y+H-.12,zf+.035,b-a,.12,.1,TB); o.box(C,y+HC-.1,zf+.045,B-A+.1,.13,.13,TB);
    // the roof over the middle bay: two slopes of slate and cream boards
    const hw=1.06, ry=RG-.02, ey=HC-.1, sl=Math.hypot(hw,ry-ey); for(const s of [-1,1]){ const U=unit([s*hw,ey-ry,0]), V=[0,0,1], N=[-U[1]*s,U[0]*s,0].map((v,i)=>i===1?Math.abs(v):v), K=6; for(let k=0;k<K;k++) for(let j=0;j<4;j++){ const c=add([C,y+ry,Z+.2],U,(k+.5)*sl/K), w=.6/4; const q=[c[0],c[1],Z+.13+(j-1.5)*w], T=(a,b,d)=>add(add([q[0],q[1],q[2]+b],U,a),N,d), col=mul(k%2?M.cream:M.slate,(k%2?.8:1.5)+.2*o.r()), a=sl/K*.56,b=w*.48; const e0=.05+(.03),e1=.05; o.quad(T(-a,-b,e1),T(a,-b,e0),T(a,b,e0),T(-a,b,e1),col); o.quad(T(a,-b,0),T(a,b,0),T(a,b,e0),T(a,-b,e0),mul(col,.7)); o.quad(T(-a,b,0),T(a,b,0),T(a,b,e0),T(-a,b,e1),mul(col,.8)); }
      o.beam([C,y+ry-.02,Z+.4],[C+s*hw,y+ey-.02,Z+.4],.045,TB,0,4); o.beam([C+s*(B-A)/2,y+HC-.5,zf+.05],[C+s*(B-A)/2,y+HC-.06,Z+.4],.03,TB,0,4); }
    o.beam([C,y+ry+.05,Z-.22],[C,y+ry+.05,Z+.45],.045,M.cream,0,8);
    puck([C,y+2.76,zf],.17,.035,M.cream); puck([C,y+2.76,zf+.03],.125,.012,[1,.62,.22],[0,0,1],24,.8); o.box(C,y+2.63,zf+.045,.018,.26,.01,M.cream); o.box(C,y+2.751,zf+.045,.26,.018,.01,M.cream);
  });
  o.window('back',C,y+.85,zf,.78,1.4,'dusk'); o.window('back',-1.5,y+.85,zf,.4,1.1,'dusk'); o.window('back',2.08,y+.85,zf,.46,1.1,'dusk');
  // shelves with binders
  const shelf=(x,w,n,y0=0)=>o.as(x,y,Z+.16,0,0,()=>{ const z=zf+.15, h=n*.36+.06; for(const s of [-1,1]) o.box(x+s*w/2,y+y0,z,.04,h,.24,M.oak); o.box(x,y+y0,z-.11,w,h,.02,M.walnut); o.box(x,y+y0+h,z,w+.1,.04,.28,mul(M.oak,1.5)); for(let k=0;k<n;k++){ const Y=y+y0+.05+k*.36; o.box(x,Y-.03,z,w,.03,.23,mul(M.oak,1.4)); let q=x-w/2+.03; while(q<x+w/2-.09){ const b=.065+o.r()*.025, t=.22+o.r()*.06, c=[M.slate,M.cream,M.leaf,M.oak,M.navy][Math.floor(o.r()*5)]; if(o.r()>.1){ o.box(q+b/2,Y,z+.01,b*.92,t,.18,mul(c,1.3)); o.box(q+b/2,Y+t*.5,z+.102,b*.6,t*.3,.004,M.paper); } q+=b; } } });
  shelf(-2.08,.62,4); shelf(1.2,.86,4);

  const S0=o.s.length, O0=o.o.length, F0=o.f.length, G0=o.g.length;
  // ---- three round plinths
  const P1=[-1.86,.3], P2=[.1,.86], P3=[2.02,.22], Y1=y+.08, Y2=y+.2, Y3=y+.08;
  const plinth=([x,z],R,h,top)=>o.as(x,y,z,0,0,()=>{ o.disc(x,y,z,R,h-.03,M.walnut,0,64); o.disc(x,y+h-.03,z,R+.012,.018,M.brass,0,64); o.disc(x,y+h-.012,z,R-.03,.012,top,0,64); o.disc(x,y+h,z,R-.13,.003,mul(M.brass,.8),0,64); o.disc(x,y+h+.001,z,R-.155,.004,top,0,64); });
  plinth(P1,.95,.08,mul(M.navy,1.7)); plinth(P3,.95,.08,mul(M.navy,1.7)); o.as(P2[0],y,P2[1],0,0,()=>{ o.disc(P2[0],y,P2[1],1.13,.09,mul(M.oak,1.5),0,64); }); plinth(P2,1,.2,M.ivory);

  // ---- 1: the press from the Virtual Office, the same machine, larger
  const MX=-1.98, MZ=.16, K1=1.5, H1=.62;
  o.as(MX,Y1,MZ,1,0,()=>big(MX,Y1,MZ,K1,()=>{ const y=Y1, H=H1, B=mul(M.cream,1.05); o.box(MX,y,MZ,.74,.07,.52,M.walnut); o.box(MX,y+.07,MZ,.66,H-.07,.44,B); for(const Y of [.07,H-.03]) o.box(MX,y+Y,MZ,.69,.03,.47,M.brass); for(const s of [-1,1]) for(const q of [-1,1]) o.beam([MX+s*.33,y+.07,MZ+q*.22],[MX+s*.33,y+H,MZ+q*.22],.022,M.brass,0,8);
    const n=12; for(let i=0;i<n;i++){ const a=i/n*Math.PI,b=(i+1)/n*Math.PI, P=(t,x)=>[MX+x,y+H+Math.sin(t)*.17,MZ+Math.cos(t)*.21]; for(const [t,x] of [[a,-.29],[a,.29],[b,.29],[a,-.29],[b,.29],[b,-.29]]) o.s.push(...P(t,x),0,Math.sin(t),Math.cos(t),...B,0,...o.spin); for(const s of [-1,1]) o.tri([MX+s*.29,y+H,MZ],P(a,s*.29),P(b,s*.29),[s,0,0],mul(B,.9)); for(const x of [-.29,0,.29]) o.beam(P(a,x),P(b,x),.012,M.brass,0,5); }
    o.box(MX-.13,y+.24,MZ+.22,.29,.26,.02,M.brass); o.box(MX-.13,y+.262,MZ+.226,.246,.216,.02,[1,.66,.28],.75); sheet([MX-.13,y+.37,MZ+.247],X_,Y_,.13,.165); o.box(MX-.13,y+.12,MZ+.22,.29,.075,.018,mul(M.oak,1.5)); o.box(MX-.13,y+.15,MZ+.235,.07,.014,.014,M.brass);
    lathe(MX-.12,y+H+.16,MZ,[[.05,0],[.06,.05],[.13,.14],[.14,.14],[.14,.155],[.12,.155],[.05,.06]],M.brass,20);
    o.box(MX+.34,y+.47,MZ,.06,.13,.3,M.brass); o.box(MX+.366,y+.5,MZ,.012,.07,.24,M.ink); }));
  o.as(MX+.25,Y1+.54,MZ+.36,1,0,()=>big(MX,Y1,MZ,K1,()=>{ const wx=MX+.17, wy=Y1+.36, R=.115, z=MZ+.265; o.spin=[wx,wy,0,-1.3]; for(let i=0;i<24;i++){ const a=i/24*TAU,b=(i+1)/24*TAU; o.beam([wx+Math.cos(a)*R,wy+Math.sin(a)*R,z],[wx+Math.cos(b)*R,wy+Math.sin(b)*R,z],.016,M.brass,0,6); } for(let i=0;i<5;i++){ const a=i/5*TAU; o.beam([wx,wy,z],[wx+Math.cos(a)*R,wy+Math.sin(a)*R,z],.009,M.brass,0,5); } puck([wx,wy,MZ+.22],.028,.07,M.walnut,[0,0,1],12); o.spin=[0,0,0,0]; }));

  // ---- the way of the paper: two brass tracks and one chain of sheets, each moving into the next one's place
  const DH=.27, DX=.1, DZ=1.06, T=Y2+DH, E1=[DX-.36,T+.006,DZ+.02], S1=[DX+.44,T+.006,DZ+.02], TX=1.68, TZ=.72, TT=Y3+.3, E2=[TX-.02,TT+.006,TZ], flat=[X_,[0,0,-1]];
  const track=(A,E,N,arch,legs)=>{ const at=s=>[A[0]+(E[0]-A[0])*s,A[1]+(E[1]-A[1])*(s*s*(3-2*s)*.35+s*.65)+Math.sin(Math.min(1,s*1.02)*Math.PI)*arch*(1-.35*s),A[2]+(E[2]-A[2])*s], fr=s=>{ const u=unit(add(at(Math.min(1,s+.02)),at(Math.max(0,s-.02)),-1)), k=.8*Math.sin(Math.PI*Math.min(1,Math.max(0,s*.9+.1))); let v=[0,Math.sin(k),-Math.cos(k)]; const d=v[0]*u[0]+v[1]*u[1]+v[2]*u[2]; v=unit(add(v,u,-d)); return [u,v]; };
    const rail=(s,q)=>{ const [u,v]=fr(s); return add(add(at(s),v,q*.115),cross(u,v),-.016); }, e=.94;
    o.as(...at(.5),1,0,()=>{ for(const q of [-1,1]) for(let i=0;i<26;i++) o.beam(rail(i/26*e,q),rail((i+1)/26*e,q),.015,M.brass,0,6); for(let i=1;i<12;i++) o.beam(rail(i/12*e,-1),rail(i/12*e,1),.009,M.brass,0,5); for(const [s,g] of legs){ const p=rail(s,-1),q=rail(s,1), m=[(p[0]+q[0])/2,(p[1]+q[1])/2-.06,(p[2]+q[2])/2]; o.beam([m[0],g,m[2]],m,.018,M.brass,0,8); o.disc(m[0],g,m[2],.085,.025,M.brass,0,18); for(const e of [p,q]) o.beam(m,e,.012,M.brass,0,5); } });
    return i=>()=>sheet(at(i/N),...fr(i/N),.22,.3); };
  const N1=6, N2=5, D1=track([MX+.55,Y1+.8,MZ],E1,N1,.5,[[.42,y]]), D2=track([S1[0]+.12,S1[1],S1[2]],E2,N2,.42,[[.62,y]]);
  const on=(c,m,k=.24)=>()=>sheet(c,...flat,k,.31,m);
  for(let i=0;i<N1;i++) o.morph(MX+.6+i*.2,Y1+1,MZ+i*.12,10,D1(i),i===N1-1?on(E1):D1(i+1));
  o.morph(...E1,10,on(E1),on(S1,true)); for(let i=0;i<N2;i++) o.morph(S1[0]+i*.24,S1[1]+.2,S1[2],10,i?D2(i):on(S1,true),i===N2-1?on(E2):D2(i+1));

  // ---- 2: the person who decides, at an oak desk, under a signpost with two arms
  o.as(DX,Y2,DZ,1,0,()=>{ const w=1.28,d=.44,y=Y2, q=mul(M.oak,1.1); o.box(DX,y+DH-.04,DZ,w,.04,d,mul(M.oak,1.8)); o.box(DX,y+DH-.055,DZ,w-.05,.015,d-.05,M.walnut); for(const s of [-1,1]){ const X=DX+s*(w/2-.18); o.box(X,y,DZ,.28,DH-.055,d-.08,q); for(let k=0;k<2;k++){ o.box(X,y+.025+k*.095,DZ+d/2-.04,.24,.08,.014,mul(M.oak,1.7)); o.box(X,y+.058+k*.095,DZ+d/2-.03,.07,.016,.016,M.brass); } } o.box(DX,y+.04,DZ+.04,w-.5,DH-.1,.02,mul(M.oak,.8)); });
  o.as(DX,Y2,.68,0,0,()=>{ o.box(DX-.1,Y2,.68,.62,.17,.3,M.walnut); o.box(DX-.1,Y2+.17,.68,.66,.016,.33,mul(M.oak,1.6)); });
  man(DX-.2,Y2+.186,.74,AMB,.13);
  // the signpost: the brass arm points on to the check, the slate arm back
  const SX=.14, SZ=.28; o.as(SX,Y2,SZ,1,0,()=>{ const G=[Math.cos(.31),0,-Math.sin(.31)], n=cross(G,Y_), at=(a,b,d=0)=>add([SX+G[0]*a,Y2+b,SZ+G[2]*a],n,d); lathe(SX,Y2,SZ,[[.17,0],[.17,.05],[.1,.09],[.055,.13]],M.walnut,20); o.beam([SX,Y2,SZ],[SX,Y2+2.12,SZ],.045,mul(M.oak,1.3),0,10); ball([SX,Y2+2.17,SZ],[.085,.085,.085],mul(M.brass,1.1),14);
    const arm=(b,s,l,h,c,c2)=>{ const O=[[-.2*s,-h/2],[l*s,-h/2],[(l+h*.72)*s,0],[l*s,h/2],[-.2*s,h/2]], f=k=>{ const m=[(l*.5)*s,0], q=O.map(p=>[m[0]+(p[0]-m[0])*(k===1?1:.9),p[1]*(k===1?1:.76)]); return s>0?q:q.reverse(); }; plate(at(0,b,.05),G,Y_,f(1),.05,c); plate(at(0,b,.1),G,Y_,f(0),.012,c2); };
    arm(1.78,1,.72,.4,mul(M.brass,1.4),mul(M.brass,.8)); tick(at(.32,1.78,.112),G,Y_,.31,mul(M.paper,1.25),.025);
    arm(1.32,-1,.62,.32,M.cream,mul(M.slate,1.3)); plate(at(-.28,1.32,.112),G,Y_,rect(.34,.06),.015,M.cream); });
  // the set-aside box
  const QX=DX-.52, QZ=1.52; o.as(QX,Y2,QZ,1,0,()=>{ const w=.34,d=.26,h=.17,c=mul(M.slate,1.2); o.box(QX,Y2,QZ,w,.02,d,c); for(const s of [-1,1]){ o.box(QX+s*w/2,Y2,QZ,.02,h,d+.02,c); o.box(QX,Y2,QZ+s*d/2,w,h,.02,c); } for(let i=0;i<4;i++) sheet([QX-.08+i*.05,Y2+.17+(i%2)*.02,QZ-.07+i*.03],unit([1,.1*(i-1),.1]),unit([0,1,-.2]),.24,.26,false,mul(M.paper,.75)); });
  o.morph(...E1,10,on(add(E1,[0,.006,0]),false),()=>sheet([QX,Y2+.2,QZ-.02],X_,unit([0,1,-.25]),.24,.28,false,mul(M.paper,.8)));
  // the stamp press: a brass arm holds it; it comes down on the sheet that may go on
  { const [x,,z]=S1, bz=z-.19, br=mul(M.brass,1.15); o.as(x,T,bz,1,0,()=>{ o.box(x,T,bz+.02,.2,.035,.12,M.walnut); o.beam([x,T+.03,bz],[x,T+.5,bz],.034,br,0,12); let p=[x,T+.5,bz]; for(let i=1;i<=8;i++){ const a=i/8*Math.PI/2, q=[x,T+.5+Math.sin(a)*.09,bz+(1-Math.cos(a))*.09]; o.beam(p,q,.034,br,0,12); p=q; } o.beam(p,[x,T+.59,z+.03],.034,br,0,12); ball([x,T+.59,z+.04],[.04,.04,.04],br,10); puck([x-.035,T+.59,z],.062,.07,mul(M.brass,.9),[1,0,0],18); });
    o.as(...S1,10,0,()=>{ o.spin=[0,.14,0,0]; const Y=T+.016; o.disc(x,Y,z,.095,.045,br,0,22); lathe(x,Y+.045,z,[[.07,0],[.05,.05],[.028,.08],[.028,.36]],mul(M.walnut,2.2),16); o.spin=[0,0,0,0]; }); }
  // ---- 3: the check: a glass on a stand over the sheet, and a list with ticks
  o.as(TX,Y3,TZ,1,0,()=>{ o.disc(TX,Y3+.26,TZ,.3,.04,mul(M.oak,1.7),0,32); o.beam([TX,Y3,TZ],[TX,Y3+.27,TZ],.045,M.walnut,0,10); o.disc(TX,Y3,TZ,.17,.03,M.walnut,0,24); });
  const LX=1.54, LZ=.26, LR=.42, LC=[LX,Y3+1.12,LZ], nv=unit([.32,.16,.94]), lu=unit(cross(Y_,nv)), lv=cross(nv,lu);
  o.as(LX,Y3,LZ,1,0,()=>{ const P=(a,r,d=0)=>add(add(add(LC,lu,Math.cos(a)*r),lv,Math.sin(a)*r),nv,d); lathe(LX,Y3,LZ,[[.22,0],[.22,.04],[.12,.08],[.05,.13]],mul(M.brass,.8),24); const neck=P(-Math.PI/2,LR); o.beam([LX,Y3+.06,LZ],add(neck,lv,-.1),.034,mul(M.walnut,1.8),0,10); o.beam(add(neck,lv,-.16),neck,.05,M.brass,0,12);
    ring(LC,lu,lv,nv,LR,.052,mul(M.brass,1.15));
    // what the glass shows: the same sheet, large
    puck(add(LC,nv,-.02),LR,.02,mul(M.slate,1.7),nv,48,.12); const c=add(LC,nv,.004); plate(c,lu,lv,Array.from({length:24},(_,i)=>{ const a=i/24*TAU, x=Math.cos(a)*(LR-.05), z=Math.sin(a)*(LR-.05); return [Math.max(-.25,Math.min(.25,x)),z]; }),.012,M.paper);
    for(const [b,w] of [[.2,.3],[.1,.38],[0,.34]]) plate(add(add(c,lv,b),nv,.012),lu,lv,rect(w,.036),.004,mul(M.slate,1.2)); tick(add(add(add(c,lv,-.17),lu,.05),nv,.012),lu,lv,.2,mul(M.leaf,2)); });
  const BX=2.42, BZ=-.36; o.as(BX,Y3,BZ,1,0,()=>{ const u=[Math.cos(.2),0,-Math.sin(.2)], v=unit([0,1,-.1]), n=cross(u,v), c=[BX,Y3+1.2,BZ], at=(a,b,d=0)=>add(add(add(c,u,a),v,b),n,d), w=.78,h=1.36; for(const s of [-1,1]) o.beam(at(s*.3,.2,-.03),[BX+s*.36,Y3,BZ+.08],.03,mul(M.oak,1.3),0,6); o.beam(at(0,.5,-.03),[BX,Y3,BZ-.4],.03,M.oak,0,6);
    plate(at(0,0),u,v,rect(w,h),.05,mul(M.oak,1.6)); plate(at(0,-.02,.05),u,v,rect(w-.09,h-.12),.012,M.cream); plate(at(0,h/2-.02,.05),u,v,rect(.3,.1),.04,M.brass);
    for(let k=0;k<4;k++){ const b=.42-k*.29; plate(at(-.2,b,.062),u,v,rect(.22,.22),.01,mul(M.paper,1.1)); tick(at(-.19,b,.072),u,v,.24,mul(M.leaf,2),.022); plate(at(.13,b+.035,.062),u,v,rect(.3,.045),.01,mul(M.slate,1.3)); plate(at(.09,b-.045,.062),u,v,rect(.22,.035),.01,mul(M.slate,2)); } });
  man(2.18,Y3,.62,[.80,.72,.58],.62);
  // a small test model on a stool
  o.as(2.56,Y3,.42,1,0,()=>{ const x=2.56,z=.42; o.disc(x,Y3+.2,z,.17,.03,mul(M.oak,1.7),0,20); for(let i=0;i<3;i++){ const a=i/3*TAU+.4; o.beam([x+Math.cos(a)*.06,Y3+.2,z+Math.sin(a)*.06],[x+Math.cos(a)*.14,Y3,z+Math.sin(a)*.14],.015,M.oak,0,5); } o.box(x,Y3+.23,z,.19,.12,.15,M.cream); plate([x,Y3+.35,z-.09],X_,Y_,[[-.12,0],[.12,0],[0,.11]],.18,M.brick); o.box(x,Y3+.23,z+.076,.045,.08,.006,[1,.62,.22],.8); });

  // ---- helpers, lamps, plants, the cat
  man(-2.62,Y1,.72,[.34,.48,.62],.62,{b:.5}); o.as(-2.6,Y1+.3,.8,1,0,()=>sheet([-2.6,Y1+.27,.8],X_,unit([0,1,-.2]),.15,.18));
  // everything on the plinths stands a little further to the front
  const DZF=.27; for(let i=S0;i<o.s.length;i+=14) o.s[i+2]+=DZF; for(let i=O0;i<o.o.length;i++) o.o[i][4]+=DZF; for(let i=F0;i<o.f.length;i+=20){ o.f[i+2]+=DZF; o.f[i+6]+=DZF; }
  const carry=(x,z,col,f)=>{ man(x,y,z,col,f,{b:.5+1}); o.as(x,y+.2,z+.1,1,0,()=>pile(x,y+.19,z+.1,7,.17,.18)); };
  carry(1.0,-.5,[.36,.48,.28],.35); carry(-1.12,1.95,[.34,.48,.62],.02);
  o.post(-2.95,y,-.02,.95); o.post(2.88,y,-.62,.95);
  const pot=(x,z,R,h)=>o.as(x,y,z,1,0,()=>lathe(x,y,z,[[R*.7,0],[R,h*.85],[R*1.12,h*.85],[R*1.12,h],[R*.9,h],[0,h*.9]],M.cream)); pot(-1.08,-1.0,.12,.2); o.tree(-1.08,y+.15,-1.0,1.05,M.leaf); pot(1.72,2.0,.12,.18); o.clump(1.72,y+.31,2.0,.19,M.leaf2);
  // two archive boxes, and a brass trolley with the finished papers
  o.as(-1.62,y,1.72,1,0,()=>{ for(const [x,Y,z,g] of [[-1.62,0,1.72,.25],[-1.6,.2,1.72,-.1]]){ o.box(x,y+Y,z,.36,.15,.27,mul(M.oak,1.3),0,g); o.box(x,y+Y+.145,z,.385,.05,.295,mul(M.cream,1),0,g); } });
  o.as(.98,y,2.25,1,0,()=>{ const x=.98,z=2.25; for(const Y of [.07,.24]) { o.box(x,y+Y,z,.52,.022,.3,mul(M.oak,1.7)); } for(const a of [-1,1]) for(const b of [-1,1]){ o.beam([x+a*.24,y+.05,z+b*.13],[x+a*.24,y+(a>0?.36:.26),z+b*.13],.012,M.brass,0,6); puck([x+a*.24,y+.035,z+b*.13-.01],.035,.02,M.ink,[0,0,1],12); } o.beam([x+.24,y+.36,z-.13],[x+.24,y+.36,z+.13],.014,M.brass,0,6); pile(x-.1,y+.262,z,8,.2,.24,3); pile(x+.12,y+.092,z,6,.2,.24,5); pile(x-.12,y+.092,z,4,.2,.24,6); });
  man(1.42,y,2.2,[.80,.72,.58],.13);
  const cx=-.02, cz=1.8, ky=Y2, G=mul(M.ink,1.7); o.as(cx,ky,cz,8,.35,()=>{ ball([cx,ky+.062,cz],[.145,.075,.115],G,14); ball([cx-.095,ky+.06,cz+.085],[.058,.05,.052],G,12); for(const s of [-1,1]) o.quad3([cx-.095+s*.045-.02,ky+.092,cz+.085],[cx-.095+s*.045+.02,ky+.092,cz+.09],[cx-.095+s*.05,ky+.145,cz+.085],G); ball([cx-.095,ky+.045,cz+.13],[.024,.018,.016],M.cream,8); let p=null; for(let i=0;i<=9;i++){ const a=.1+i/9*2.1, q=[cx+Math.cos(a)*.155,ky+.028,cz+Math.sin(a)*.135]; if(p) o.beam(p,q,.022-.0008*i,i>7?M.cream:G,0,7); p=q; } });
  o.pool(DX,T+.004,DZ+DZF,.4,AM,.3,24); o.dust(300,[5,3,3],CH,.012,.3);
  return {mood:.8,gather:[MX,Y1+1,MZ],lamp:{p:[DX+.1,Y2+.95,1.7],c:[2.6,1.5,.62],r:1.3},cams:{}};
};
}
{
// The screening room. The page lays the real demo exactly over this rectangle (see screen, W, H): never put anything in front of it.
const SC=[0,1.72,-.9], SW=3.6, SH=2.25, ST=8/57.2958, SN=[0,Math.sin(ST),Math.cos(ST)], SU=[0,Math.cos(ST),-Math.sin(ST)];
const onS=(u,v,d=0)=>[SC[0]+u+SN[0]*d,SC[1]+SU[1]*v+SN[1]*d,SC[2]+SU[2]*v+SN[2]*d];
S.screen=o=>{ const y=F, cos=Math.cos, sin=Math.sin, PI=Math.PI, VEL=[.21,.017,.014], GOLD=mul(M.brass,1.1), Z0=-1.34, G=y+.2;
  o.board(M.oak); o.as(0,0,0,0,0,()=>o.quad(onS(-SW/2,-SH/2),onS(SW/2,-SH/2),onS(SW/2,SH/2),onS(-SW/2,SH/2),[.028,.036,.072],.7));
  // ---- helpers: a smooth surface from f(u,v), u and v 0 to 1; a body of revolution; a little frame of reference turned by ry
  const sheet=(f,n,m,col)=>{ const N=(u,v)=>{ const e=.004, a=f(u-e,v), b=f(u+e,v), c=f(u,v-e), d=f(u,v+e), p=b.map((x,i)=>x-a[i]), q=d.map((x,i)=>x-c[i]), k=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]], l=Math.hypot(...k)||1; return k.map(x=>x/l); }, g=[];
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) g.push([f(i/n,j/m),N(i/n,j/m)]); const C=typeof col==='function'?col:()=>col; for(let j=0;j<m;j++) for(let i=0;i<n;i++) for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){ const [p,q]=g[(j+b)*(n+1)+i+a]; o.s.push(...p,...q,...C((i+a)/n,(j+b)/m),0,...o.spin); } };
  const frame=(x,Y,z,ry)=>{ const c=cos(ry), s=sin(ry), P=(u,v,w)=>[x+u*c+w*s,Y+v,z-u*s+w*c]; return {P,box:(u,v,w,a,b,d,col,e=0)=>{ const p=P(u,v,w); o.box(...p,a,b,d,col,e,ry); },bar:(a,b,r,col,e=0,n=6)=>o.beam(P(...a),P(...b),r,col,e,n),
    wheel:(u,v,w,R,r,col,k=8)=>{ const q=a=>P(u,v+sin(a)*R,w+cos(a)*R); for(let i=0;i<20;i++) o.beam(q(i/20*TAU),q((i+1)/20*TAU),r,col,0,5); for(let i=0;i<k;i++) o.beam(P(u,v,w),q(i/k*TAU),r*.55,col,0,4); } }; };
  // a drum lying along local x
  const drum=(Q,u,v,w,R,t,col,n=22)=>{ const A=Q.P(1,0,0).map((x,i)=>x-Q.P(0,0,0)[i]); for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU, p=(s,g)=>Q.P(u+s*t/2,v+sin(g)*R,w+cos(g)*R), q=g=>{ const c=Q.P(0,0,0); return Q.P(0,sin(g),cos(g)).map((x,k)=>x-c[k]); }; for(const s of [-1,1]) o.tri(Q.P(u+s*t/2,v,w),p(s,a),p(s,b),A.map(x=>x*s),col); for(const [s,g] of [[-1,a],[1,a],[1,b],[-1,a],[1,b],[-1,b]]) o.s.push(...p(s,g),...q(g),...col,0,...o.spin); } };
  const bead=(x,h,z,r,col,e=0)=>{ const V=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]], P=n=>o.s.push(x+n[0]*r,h+n[1]*r,z+n[2]*r,...n,...col,e,...o.spin); for(let i=0;i<4;i++) for(const u of [[0,1.1,0],[0,-1.1,0]]){ P(V[i]); P(V[(i+1)%4]); P(u); } };
  // ---- the back wall: navy panels, a walnut skirting, a cream cornice with a low arched crest
  o.as(0,0,0,0,0,()=>{ const W=2.62, T=3.24; o.box(0,y,Z0-.05,W*2,T-y,.1,M.dado); for(const [h0,h1] of [[.42,1.0],[1.1,3.0]]) for(const s of [-1,1]) o.box(s*2.3,h0,Z0+.005,.5,h1-h0,.02,mul(M.dado,1.4)); for(const s of [-1,1]) o.box(s*(W+.0),y,Z0-.03,.07,T-y,.17,M.cream);
    o.box(0,T,Z0+.06,W*2+.12,.05,.36,M.cream); o.box(0,T+.05,Z0+.08,W*2+.18,.022,.42,GOLD); o.box(0,T+.072,Z0+.06,W*2+.1,.04,.34,M.cream);
    const n=20, w=.62, h=.2, b=T+.112, z=Z0+.2, a=(k,q=0)=>{ const t=(k/n)*PI; return [-cos(t)*(w+q),b+sin(t)*(h+q)]; }; for(let i=0;i<n;i++){ const A=a(i),B=a(i+1); o.tri([0,b,z],[...A,z],[...B,z],[0,0,1],M.cream); o.tri([0,b,z-.12],[...A,z-.12],[...B,z-.12],[0,0,-1],M.cream); o.quad([...A,z],[...B,z],[...B,z-.12],[...A,z-.12],M.cream); o.beam([...A,z],[...B,z],.016,GOLD,0,6); }
    for(let i=0;i<7;i++){ const t=(i+.5)/7*PI; o.beam([-cos(t)*.09,b+.012+sin(t)*.05,z+.006],[-cos(t)*w*.78,b+.012+sin(t)*h*.76,z+.006],.012,GOLD,0,5); } o.disc(0,b,z,.05,.05,GOLD,0,14); });
  // ---- low panelled wings that hold the room together
  for(const s of [-1,1]) o.as(s*2.9,y,-.5,0,0,()=>{ const R=2.95, a0=2.05, a1=1.47, n=10, h=.52, P=(a,r,v)=>[s*sin(a)*r,y+v,cos(a)*r]; for(let i=0;i<n;i++){ const a=a0+(a1-a0)*i/n, b=a0+(a1-a0)*(i+1)/n; for(const r of [R-.07,R]) o.quad(P(a,r,0),P(b,r,0),P(b,r,h),P(a,r,h),M.dado); const e=.013; for(const [r,q] of [[R+.008,1],[R-.078,-1]]) o.quad(P(a-e,r,.13),P(b+e,r,.13),P(b+e,r,h-.09),P(a-e,r,h-.09),mul(M.dado,1.5)); for(const [r0,r1,v0,v1,c] of [[R-.1,R+.03,h,h+.04,M.cream],[R-.085,R+.015,0,.06,M.walnut]]){ o.quad(P(a,r0,v1),P(b,r0,v1),P(b,r1,v1),P(a,r1,v1),c); for(const r of [r0,r1]) o.quad(P(a,r,v0),P(b,r,v0),P(b,r,v1),P(a,r,v1),c); } } const E=P(a1,R-.035,0); o.box(E[0],y,E[2],.13,h+.07,.13,M.dado); o.box(E[0],y+h+.07,E[2],.17,.03,.17,M.cream); });
  // ---- the stage: oak boards, a walnut front, a brass edge and footlights
  const edge=(t,k=0)=>{ const c=cos(t), s=sin(t), g=.55; return [(2.52+k)*Math.sign(c)*Math.abs(c)**g,Z0+(.98+k)*s**g]; };
  o.as(0,y,-.8,0,0,()=>{ const n=48; for(let i=0;i<n;i++){ const f=k=>PI*(k/n-(.045*sin(TAU*2*k/n))*0), A=edge(f(i)), B=edge(f(i+1)), L=(a,b)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; return [(b[1]-a[1])/l,0,-(b[0]-a[0])/l]; }; o.tri([0,G,Z0],[A[0],G,A[1]],[B[0],G,B[1]],[0,1,0],mul(M.oak,1.05),7.7); o.quad([A[0],y,A[1]],[B[0],y,B[1]],[B[0],G,B[1]],[A[0],G,A[1]],M.walnut); o.beam([A[0],G-.004,A[1]],[B[0],G-.004,B[1]],.02,GOLD,0,6); const C=edge(f(i),.012), D=edge(f(i+1),.012); o.beam([C[0],y+.02,C[1]],[D[0],y+.02,D[1]],.018,M.walnut,0,4); } });
  for(let i=0;i<9;i++){ const x=-1.6+i*.4, c=(Math.abs(x)/2.52)**(1/.55), z=Z0+.98*Math.sqrt(1-c*c)**.55-.075; o.as(x,G,z,1,0,()=>{ o.box(x,G,z+.012,.13,.02,.07,GOLD); for(let k=0;k<6;k++){ const a=k/6*PI,b=(k+1)/6*PI; o.quad([x+cos(a)*.062,G,z+sin(a)*.045],[x+cos(b)*.062,G,z+sin(b)*.045],[x+cos(b)*.05,G+.02+.05*sin(b),z+sin(b)*.03],[x+cos(a)*.05,G+.02+.05*sin(a),z+sin(a)*.03],GOLD); } bead(x,G+.04,z-.012,.026,[1,.72,.36],3); }); o.pool(x,G+.006,z-.1,.24,AM,.22,18); }
  // ---- the frame, in the tilt of the screen: brass bead, cream moulding, brass outer edge, a small moulded top
  o.as(0,1.72,-.9,0,0,()=>{ const bar=(u0,v0,u1,v1,d0,d1,c)=>{ const q=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]; o.quad(...q.map(p=>onS(...p,d1)),c); for(let i=0;i<4;i++){ const a=q[i],b=q[(i+1)%4]; o.quad(onS(...a,d0),onS(...b,d0),onS(...b,d1),onS(...a,d1),c); } };
    const a=SW/2, b=SH/2, ring=(p,q,d,c)=>{ bar(-a-q,-b-q,-a-p,b+q,-.06,d,c); bar(a+p,-b-q,a+q,b+q,-.06,d,c); bar(-a-p,b+p,a+p,b+q,-.06,d,c); bar(-a-p,-b-q,a+p,-b-p,-.06,d,c); }; ring(0,.03,.03,GOLD); ring(.03,.12,.055,M.cream); ring(.12,.145,.035,GOLD);
    bar(-a-.18,b+.12,a+.18,b+.16,-.06,.085,M.cream); bar(-a-.2,b+.16,a+.2,b+.178,-.06,.1,GOLD); for(const s of [-1,1]) for(const t of [-1,1]) bar(s*(a+.075)-.055,t*(b+.075)-.055,s*(a+.075)+.055,t*(b+.075)+.055,0,.066,GOLD);
    bar(-a-.03,-b-.29,a+.03,-b-.145,-.1,.0,M.walnut); });
  // ---- velvet: two curtains drawn aside and tied, and a swagged valance above
  for(const s of [-1,1]){ const top=3.12, foot=G+.008, H=top-foot, tie=.62, x0=1.965, x1=2.53, C=[s*2.40,top-H*tie,-.86];
    const f=(u,v)=>{ const k=v<tie?1-(v/tie)**2.6:1-(1-(v-tie)/(1-tie))**1.8, q=v<tie?k:k*.8, a=2.30+(x0-2.30)*q, b=2.50+(x1-2.50)*q, g=.016+.034*q, w=u*TAU*6.5; return [s*(a+(b-a)*u+.012*cos(w)*q),top-H*v,-.93+g*sin(w)+.03*(1-q)*sin(u*PI)+.012*sin(w*.37+v*5)*q]; };
    o.as(s*2.3,top,-.93,0,0,()=>{ sheet(f,78,16,VEL); const m=40; for(let i=0;i<m;i++){ const A=f(i/m,1), B=f((i+1)/m,1); o.beam([A[0],A[1]+.012,A[2]+.004],[B[0],B[1]+.012,B[2]+.004],.011,GOLD,0,4); }
      let p=null; for(let i=0;i<=16;i++){ const t=i/16*PI, q=[C[0]-cos(t)*.125*s,C[1]+.035*cos(t)*-1,-.93+.105*sin(t)]; if(p) o.beam(p,q,.024,GOLD,0,6); p=q; } const X=s*2.36; o.beam([X,C[1]-.02,-.80],[X,C[1]-.09,-.79],.018,GOLD,0,8); o.beam([X,C[1]-.09,-.79],[X,C[1]-.21,-.79],.03,GOLD,0,8); bead(X,C[1]-.085,-.79,.036,GOLD); }); }
  o.as(0,3.2,-1,0,0,()=>{ o.box(0,3.19,-1.06,5.14,.06,.4,M.walnut); const n=7, w=5.08/n; for(let k=0;k<n;k++){ const xa=-2.54+k*w, f=(u,v)=>[xa+u*w,3.215-v*(.095+.075*sin(PI*Math.min(1,Math.max(0,u)))**.8),-.845+.022*sin(v*9+u*0)*sin(PI*Math.min(1,Math.max(0,u)))+.02*v]; sheet(f,14,7,VEL); for(let i=0;i<14;i++) o.beam(f(i/14,1),f((i+1)/14,1),.011,GOLD,0,4); } for(let k=1;k<n;k++){ const x=-2.54+k*w; o.beam([x,3.2,-.835],[x,3.07,-.83],.022,VEL,0,7); bead(x,3.065,-.83,.03,GOLD); } });
  // ---- carpet up the aisle, a raised step for the back row
  const CX=[0,-1.9], ring=(a,r,s=1)=>[s*sin(a)*r,CX[1]+cos(a)*r];
  o.as(0,y,1,0,0,()=>{ o.box(0,y,1.17,.40,.008,3.06,mul(M.brass,.7)); o.box(0,y,1.17,.36,.011,3.06,M.rug); });
  const L1=.09, L2=.29, riser=(r0,r1,a1,L,n)=>{ for(const s of [-1,1]) o.as(s*.9,y,ring(.3,r0)[1],0,0,()=>{ const A=(i,r)=>{ const lo=.215/r; return lo+(a1-lo)*i/n; }, P=(i,r,v)=>{ const p=ring(A(i,r),r,s); return [p[0],y+v,p[1]]; }; for(let i=0;i<n;i++){ o.quad(P(i,r0,L),P(i+1,r0,L),P(i+1,r1,L),P(i,r1,L),mul(M.oak,.9),7.7); for(const r of [r0,r1]){ o.quad(P(i,r,0),P(i+1,r,0),P(i+1,r,L),P(i,r,L),M.walnut); o.beam(P(i,r,L),P(i+1,r,L),.012,GOLD,0,5); } if(L>.2&&i%2===0) o.quad(P(i+.14,r1+.006,.05),P(i+1.86,r1+.006,.05),P(i+1.86,r1+.006,L-.05),P(i+.14,r1+.006,L-.05),mul(M.oak,.62)); } for(const i of [0,n]){ o.quad(P(i,r0,0),P(i,r1,0),P(i,r1,L),P(i,r0,L),M.walnut); o.beam(P(i,r0,L),P(i,r1,L),.012,GOLD,0,5); } }); };
  riser(1.98,2.56,.60,L1,10); riser(2.58,3.25,.59,L2,10);
  // ---- red chairs and the audience, seen from behind
  const RED=[.30,.022,.016], COAT=[[.16,.24,.48],[.95,.84,.66],[.38,.54,.30],[.30,.48,.62],[.70,.17,.11],[.95,.84,.66],[.16,.24,.48],[.38,.54,.30],[.70,.17,.11],[.30,.48,.62]]; let turn=0;
  const seat=(a,R,lift,who)=>{ const [x,z]=ring(Math.abs(a),R,Math.sign(a)), Y=y+lift, ry=a+PI; const Q=frame(x,Y,z,ry); o.as(x,Y,z,1,0,()=>{ for(const u of [-1,1]) for(const w of [-.07,.07]) Q.bar([u*.085,0,w],[u*.085,.1,w],.012,GOLD,0,5); Q.box(0,.09,0,.2,.055,.2,RED); Q.box(0,.09,-.105,.22,.2,.045,RED); Q.bar([-.088,.29,-.105],[.088,.29,-.105],.0225,RED,0,10); for(const u of [-1,1]){ Q.box(u*.108,.06,-.01,.02,.15,.2,M.walnut); Q.box(u*.108,.21,-.005,.028,.014,.2,GOLD); } Q.box(0,.13,-.13,.14,.11,.006,mul(RED,.6)); }); if(who){ const p=Q.P(0,.12,.035); o.person(...p,COAT[turn++],{h:.46,n:1,b:.3,seated:true}); } };
  [-.49,-.305,-.14,.14,.305,.49].forEach((a,i)=>seat(a,2.24,L1,[1,1,0,0,1,1][i])); [-.495,-.375,-.255,-.135,.135,.255,.375,.495].forEach((a,i)=>seat(a,2.96,L2,[1,0,1,1,1,0,1,0][i]));
  // ---- the host in the amber coat
  { const x=1.7, z=.06; o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.2,.03,GOLD,0,28); o.disc(x,y+.03,z,.19,.11,M.walnut,0,28); o.disc(x,y+.14,z,.165,.004,M.navy,0,28); }); o.person(x,y+.144,z,[1,.66,.16],{h:.46,n:1,b:1.5,v:0}); o.f[o.f.length-7]=.62; o.pool(x,y+.15,z,.19,AM,.3,28); }
  // ---- the projector on its stand
  { const x=-1.98, z=1.5, d=[0-x,-.9-z], ry=Math.atan2(d[0],d[1]), Q=frame(x,y,z,ry), t=.62; o.as(x,y,z,1,0,()=>{ for(let i=0;i<3;i++){ const a=i/3*TAU+.5; Q.bar([0,t-.06,0],[sin(a)*.2,0,cos(a)*.2],.016,M.walnut,0,6); } Q.box(0,t-.06,0,.2,.035,.28,M.walnut); Q.box(0,t-.025,0,.15,.2,.3,GOLD); Q.box(0,t+.0,0,.162,.03,.31,M.ink); Q.box(0,t+.14,0,.162,.012,.31,M.ink); Q.bar([0,t+.09,.15],[0,t+.09,.25],.045,M.ink,0,14); Q.bar([0,t+.09,.245],[0,t+.09,.27],.055,GOLD,0,14); Q.bar([0,t+.09,.268],[0,t+.09,.274],.036,[1,.86,.6],2.2,12);
      for(const [w,v,R] of [[.14,.36,.15],[-.15,.33,.15]]){ for(const s of [-1,1]) Q.wheel(.0+s*.022,t+v,w,R,.011,GOLD,5); drum(Q,0,t+v,w,R*.72,.03,M.ink); drum(Q,0,t+v,w,.03,.08,GOLD,12); Q.bar([0,t+.17,w*.6],[0,t+v,w],.016,M.ink,0,6); } drum(Q,.09,t+.06,-.06,.035,.03,M.walnut,12); });
    const l=Q.P(0,t+.09,.29), D=SC.map((v,i)=>v-l[i]); o.cone(l,l.map((v,i)=>v+D[i]*.17),.13,CH,.55,.035);
    o.as(x+.36,y,z+.5,1,0,()=>{ for(let i=0;i<3;i++) o.disc(x+.36+i*.008,y+i*.04,z+.5,.1,.036,i%2?M.cream:GOLD,0,22); }); }
  // ---- the popcorn cart
  { const x=1.78, z=2.0, Q=frame(x,y,z,.16), W=.42, D=.28; o.as(x,y,z,1,0,()=>{ for(let i=0;i<7;i++) Q.box((i-3)*W/7,.13,0,W/7,.22,D,i%2?M.cream:RED); for(const s of [-1,1]) Q.box(s*(W/2+.003),.13,0,.006,.22,D,RED); Q.box(0,.115,0,W+.03,.025,D+.03,GOLD); Q.box(0,.35,0,W+.04,.025,D+.04,GOLD);
      for(const s of [-1,1]) for(const q of [-1,1]) Q.bar([s*W*.46,.37,q*D*.44],[s*W*.46,.62,q*D*.44],.012,GOLD,0,6); Q.box(0,.375,0,W*.88,.23,D*.05,[1,.66,.28],.5);
      for(let i=0;i<80;i++){ const a=o.r()*TAU, r=Math.sqrt(o.r()), h=(1-r*r)*.15; const p=Q.P(cos(a)*r*W*.42,.385+h*o.r()+.01,sin(a)*r*D*.4); bead(...p,.02+.008*o.r(),[.62,.48,.26],.45); }
      const n=8, T=.62; for(let i=0;i<n;i++){ const u0=(i/n-.5)*(W+.12), u1=((i+1)/n-.5)*(W+.12), c=i%2?M.cream:RED, k=.5; for(const s of [-1,1]){ o.quad(Q.P(u0,T,s*(D/2+.06)),Q.P(u1,T,s*(D/2+.06)),Q.P(u1*k,T+.13,0),Q.P(u0*k,T+.13,0),c); o.quad(Q.P(u0,T-.05,s*(D/2+.06)),Q.P(u1,T-.05,s*(D/2+.06)),Q.P(u1,T,s*(D/2+.06)),Q.P(u0,T,s*(D/2+.06)),c); } } for(const s of [-1,1]){ const e=s*(W+.12)/2; o.quad3(Q.P(e,T,-D/2-.06),Q.P(e,T,D/2+.06),Q.P(e*.5,T+.13,0),RED); o.quad(Q.P(e,T-.05,-D/2-.06),Q.P(e,T-.05,D/2+.06),Q.P(e,T,D/2+.06),Q.P(e,T,-D/2-.06),RED); } Q.bar([-.13,T+.13,0],[.13,T+.13,0],.014,GOLD); bead(...Q.P(0,T+.165,0),.032,GOLD);
      const wh=(u,w)=>{ const c=Q.P(u,.115,w), R=.112, q=a=>{ const p=Q.P(u+cos(a)*R,.115+sin(a)*R,w); return p; }; for(let i=0;i<20;i++) o.beam(q(i/20*TAU),q((i+1)/20*TAU),.013,M.ink,0,5); for(let i=0;i<8;i++) o.beam(c,q(i/8*TAU),.007,GOLD,0,4); bead(...c,.024,GOLD); }; for(const w of [-D/2-.03,D/2+.03]) wh(-.12,w); Q.box(.17,0,.1,.025,.12,.025,M.walnut); Q.box(.17,0,-.1,.025,.12,.025,M.walnut); }); }
  o.person(2.12,y,1.86,[1,.92,.78],{h:.46,n:1,b:1.5,v:0}); o.f[o.f.length-7]=.36; o.person(1.44,y,2.36,COAT[3],{h:.46,n:1,b:.3,v:1});
  // ---- brass posts and velvet ropes at the way in
  for(const s of [-1,1]){ const A=[s*.36,2.3], B=[s*.98,2.12]; for(const [x,z] of [A,B]) o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.062,.018,GOLD,0,18); o.beam([x,y,z],[x,y+.3,z],.013,GOLD,0,8); bead(x,y+.325,z,.03,GOLD); }); o.as((A[0]+B[0])/2,y+.28,2.2,1,0,()=>{ let p=null; for(let i=0;i<=12;i++){ const t=i/12, q=[A[0]+(B[0]-A[0])*t,y+.27-.36*t*(1-t),A[1]+(B[1]-A[1])*t]; if(p) o.beam(p,q,.018,VEL,0,7); p=q; } }); }
  // ---- lamps and two small trees
  for(const s of [-1,1]){ o.post(s*2.66,y,.62,.82); const x=s*2.42, z=-.2; o.as(x,y,z,1,0,()=>{ o.disc(x,y,z,.1,.13,M.cream,0,18); o.disc(x,y+.13,z,.112,.022,M.cream,0,18); }); o.tree(x,y+.13,z,.62,M.leaf); }
  // ---- the secret: a cat sits in the aisle, watching too
  { const x=.02, z=1.62, f=y+.012, c=[.40,.33,.24], d=[.30,.15,.055]; o.as(x,f,z,8,.25,()=>{ const turn=(Y,Z,L)=>{ const n=18, N=i=>{ const a=L[Math.max(0,i-1)], b=L[Math.min(L.length-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[1]-a[1])/l,-(b[0]-a[0])/l]; }; for(let i=0;i<L.length-1;i++) for(let k=0;k<n;k++) for(const [p,q] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){ const [R,v]=L[i+p], m=N(i+p), a=(k+q)/n*TAU; o.s.push(x+cos(a)*R,Y+v,Z+sin(a)*R,cos(a)*m[0],m[1],sin(a)*m[0],...c,0,...o.spin); } }; turn(f,z,[[.05,0],[.078,.02],[.08,.05],[.066,.09],[.048,.13],[.034,.165],[0,.175]]); turn(f+.145,z-.012,[[0,0],[.034,.01],[.052,.035],[.054,.055],[.044,.08],[.024,.095],[0,.1]]); for(const s of [-1,1]){ o.tri([x+s*.045,f+.205,z-.022],[x+s*.008,f+.232,z-.022],[x+s*.034,f+.272,z-.026],[0,0,1],d); o.tri([x+s*.045,f+.205,z-.034],[x+s*.008,f+.232,z-.034],[x+s*.034,f+.272,z-.03],[0,0,-1],d); } for(const [v,R] of [[.045,.0795],[.085,.067],[.125,.0495]]) for(let i=-3;i<3;i++){ const q=k=>[x+sin(k*.2)*R*1.02,f+v+.01*cos(k*.2),z+cos(k*.2)*R*1.02]; o.beam(q(i),q(i+1),.0065,d,0,4); } let p=null; const K=11; for(let i=0;i<=K;i++){ const t=i/K, a=PI*(.62-1.02*t), q=[x+.06+.085*cos(a)+.03*t,f+.02+.03*t*t,z+.02+.075*sin(a)]; if(p) o.beam(p,q,.016,i>K-3?d:c,0,7); p=q; } bead(...p,.02,d); }); }
  o.dust(260,[4.6,3,3],CH,.012,.25);
  return {mood:.42,lamp:{p:[0,1.15,-1.1],c:[5,4,2.7],r:2.2},screen:{at:SC,u:[1,0,0],v:SU,w:SW,h:SH},cams:{watch:{eye:SC.map((x,i)=>x+SN[i]*6.9),at:SC,fov:30,ap:.02,far:1.86,x:.31,hold:1}}}; };
}

// Puts a scene on the table: scale, turn, move (before anything is matched or packed).
function fit(o,m,{s=1,t=[0,0,0],yaw=0,man=1}){ const c=Math.cos(yaw), n=Math.sin(yaw), R=(x,z)=>[x*c+z*n,z*c-x*n], P=(a,i,mv=1)=>{ const [x,z]=R(a[i],a[i+2]); a[i]=x*s+t[0]*mv; a[i+1]=a[i+1]*s+t[1]*mv; a[i+2]=z*s+t[2]*mv; }, kind=new Uint8Array(o.s.length/14);
  for(const g of o.o){ const k=Math.floor(g[5]), a=g[5]-k; for(let i=g[0];i<g[1];i++) kind[i]=k; P(g,2); g[5]=k+Math.min(.99,k===2?a/s:[3,5,6,9].includes(k)?a*s:a); }
  for(let i=0;i<o.s.length;i+=14){ P(o.s,i); const [x,z]=R(o.s[i+3],o.s[i+5]); o.s[i+3]=x; o.s[i+5]=z; if(kind[i/14]>=10) P(o.s,i+10,0); else if(o.s[i+13]){ o.s[i+10]=o.s[i+10]*s+t[0]; o.s[i+11]=o.s[i+11]*s+t[1]; } }
  for(let i=0;i<o.p.length;i+=12){ P(o.p,i); const b=[o.p[i+4],o.p[i+5],o.p[i+6]]; P(b,0); o.p[i+4]=b[0]; o.p[i+5]=b[1]; o.p[i+6]=b[2]; o.p[i+11]*=s; }
  for(let i=0;i<o.f.length;i+=20){ P(o.f,i); P(o.f,i+4); o.f[i+11]*=s*man; if(o.f[i+19]) P(o.f,i+16); else o.f[i+17]*=s; }
  for(let i=0;i<o.g.length;i+=7) P(o.g,i); for(let i=0;i<o.h.length;i+=12){ P(o.h,i); P(o.h,i+4); o.h[i+3]*=s; o.h[i+7]*=s; }
  if(m.lamp){ m.lamp.p=[...m.lamp.p]; P(m.lamp.p,0); m.lamp.r*=s; } if(m.gather){ m.gather=[...m.gather]; P(m.gather,0); } if(m.wind) m.wind=[m.wind[0]/s,m.wind[1]*s+t[1],0]; if(m.ride!=null) m.ride=m.ride*s+t[1]; for(const k in m.cams) for(const q of ['eye','at']){ m.cams[k][q]=[...m.cams[k][q]]; P(m.cams[k][q],0); } o.big=3.4*s; }
// Packs the solids for the graphics card (56 bytes a corner) and marks what is the same before and after.
const seen={}, keyOf=(o,g)=>{ const e=g[1]*14-14, q=v=>Math.round(v*40); return [g[1]-g[0],q(g[2]),q(g[3]),q(g[4]),q(o.s[e]),q(o.s[e+1]),q(o.s[e+2]),Math.floor(g[5])].join(); };
const who=f=>[f[0],f[1],f[2],f[4],f[5],f[6]].map(v=>Math.round(v*30)).join();
function make(name,Q){ let h=7; for(const ch of name.replace('Fix','')) h=h*31+ch.charCodeAt(0)|0; const o=new Set3(h,Q), meta=S[name](o), k=new Set(), ft=FIT[name.replace('Fix','')]; if(ft) fit(o,meta,ft); for(const g of o.o) k.add(keyOf(o,g)); for(let i=0;i<o.f.length;i+=20) k.add('p'+who(o.f.slice(i,i+7))); seen[name]=k; return [o,meta]; }
function pack(o,twin){ const s=o.s, n=s.length/14, A=new Float32Array(n*14), U=new Uint16Array(A.buffer), I=new Int8Array(A.buffer), u=v=>Math.max(0,Math.min(65535,Math.round(v*8191.875)));
  for(let i=0;i<n;i++){ const a=i*14; for(let k=0;k<3;k++){ A[a+k]=s[a+k]; I[a*4+12+k]=Math.round(Math.max(-1,Math.min(1,s[a+3+k]))*127); } for(let k=0;k<4;k++){ U[a*2+8+k]=u(s[a+6+k]); A[a+6+k]=s[a+10+k]; } }
  for(const g of o.o){ let lo=[9e9,9e9,9e9], hi=[-9e9,-9e9,-9e9]; for(let i=g[0];i<g[1];i++) for(let k=0;k<3;k++){ const v=s[i*14+k]; if(v<lo[k]) lo[k]=v; if(v>hi[k]) hi[k]=v; } if(g[5]===1&&Math.max(hi[0]-lo[0],hi[2]-lo[2])>(o.big||3.4)) continue; // too big to be a thing: part of the set
    const w=g[5]+(twin&&twin.has(keyOf(o,g))?100:0); for(let i=g[0];i<g[1];i++){ const a=i*14+10; A[a]=g[2]; A[a+1]=g[3]; A[a+2]=g[4]; A[a+3]=w; } }
  if(twin) for(let i=0;i<o.f.length;i+=20) if(!o.f[i+19]&&twin.has('p'+who(o.f.slice(i,i+7)))) o.f[i+19]=2;
  return A; }
// within each handful of lights, top goes to top and left to left, so one picture turns into the next instead of into a cloud
  function tidy(p){ const G=512, out=new Float32Array(p.length), n=p.length/12; for(let g=0;g<n;g+=G){ const c=Math.min(G,n-g), k=new Float64Array(c); for(let i=0;i<c;i++){ const o=(g+i)*12; k[i]=(Math.round(Math.max(0,Math.min(7,p[o+1]))*1.6)*200+Math.max(0,Math.min(199,Math.round((p[o]+10)*10))))*G+i; } k.sort(); for(let i=0;i<c;i++){ const o=(g+k[i]%G)*12; out.set(p.subarray(o,o+12),(g+i)*12); } } return out; }
export function build(name,N,Q){
  const [o,meta]=make(name,Q), pal=name.endsWith('Fix')?name.slice(0,-3):name+'Fix'; if(S[pal]&&!seen[pal]) make(pal,Q);
  const r=rng(99), n=o.p.length/12, out=new Float32Array(N*12), gain=Math.pow(Math.min(1,n/N),.62)*(meta.gain||1), idx=new Uint32Array(n); for(let i=0;i<n;i++) idx[i]=i;
  for(let i=n-1;i>0;i--){ const j=Math.floor(r()*(i+1)), t=idx[i]; idx[i]=idx[j]; idx[j]=t; }
  for(let i=0;i<N;i++){ const s=idx[i%n]*12; for(let k=0;k<12;k++) out[i*12+k]=o.p[s+k]*(k>7&&k<11?gain:1); if(i>=n){ const w=o.p[s+11]*.45, a=(r()-.5)*w,b=(r()-.5)*w,c=(r()-.5)*w; out[i*12]+=a;out[i*12+1]+=b;out[i*12+2]+=c;out[i*12+4]+=a;out[i*12+5]+=b;out[i*12+6]+=c; out[i*12+11]*=.8; } }
  return {pts:tidy(out),solid:pack(o,S[pal]&&seen[pal]),fig:new Float32Array(o.f),sha:new Float32Array(o.h),glow:new Float32Array(o.g),made:n,...meta};
}
export const names=Object.keys(S);
