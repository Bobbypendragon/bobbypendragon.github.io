/* The scenes. Each is built from code: lights (people, flows, sparks), solid pieces (floors, tables, beams) and soft glows. */
const AM=[1,.6,.2], CH=[1,.84,.6], CO=[1,.34,.24], TE=[.2,.85,.78], BL=[.3,.52,1], GR=[.35,1,.5], VI=[.66,.46,1], RE=[1,.13,.09], WH=[1,.95,.88];
const NAVY=[.055,.085,.16], SLATE=[.1,.14,.24], WOOD=[.3,.17,.09], CLOTH=[.62,.56,.48], INKY=[.03,.045,.09];
const TAU=Math.PI*2, GA=2.399963;
function rng(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const mul=(c,k)=>c.map(x=>x*k), lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);

class Set3 {
  constructor(seed,Q){ this.r=rng(seed); this.Q=Q; this.p=[]; this.s=[]; this.g=[]; }
  n(c){ return Math.max(1,Math.round(c*this.Q)); }
  dot(a,col,size=.03,b=null,speed=0,phase=null){ b=b||a; this.p.push(a[0],a[1],a[2],phase??this.r(),b[0],b[1],b[2],speed,col[0],col[1],col[2],size); }
  j(s){ return (this.r()+this.r()+this.r()-1.5)*s*.8; }
  // a person made of light; give `to` to make them walk
  person(x,y,z,col,{h=.36,to=null,speed=0,phase=0,seated=false,n=90,b=1}={}){
    const c=this.n(n), H=seated?h*.8:h; const d=to?[to[0]-x,to[1]-y,to[2]-z]:null;
    for(let i=0;i<c;i++){ let q; const u=this.r(), a=this.r()*TAU, head=i<c*.27;
      if(head){ const v=Math.acos(2*this.r()-1), R=h*.082; q=[x+R*Math.sin(v)*Math.cos(a),y+H*.91+R*1.15*Math.cos(v),z+R*Math.sin(v)*Math.sin(a)]; }
      else { const t=Math.pow(u,.8), R=h*(t>.9?.125*Math.sqrt(Math.max(0,1-Math.pow((t-.9)/.1,2))):.052+.073*Math.pow(t/.9,1.5)); q=[x+R*Math.cos(a),y+H*.785*t,z+R*Math.sin(a)*.72]; }
      const k=b*(head?1.25:.4+.7*u); this.dot(q,mul(col,k),h*.032,d?[q[0]+d[0],q[1]+d[1],q[2]+d[2]]:null,speed,phase); } }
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
  word(t,at,dx,dy,h,count,col,size){ const c=document.createElement('canvas'), k=60; c.width=900; c.height=90; const x=c.getContext('2d',{willReadFrequently:true}); x.font='800 '+k+'px Inter, system-ui, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#fff'; x.fillText(t,450,47);
    const d=x.getImageData(0,0,900,90).data, P=[]; for(let j=0;j<90;j++) for(let i=0;i<900;i++) if(d[(j*900+i)*4+3]>128) P.push([i-450,45-j]); if(!P.length) return; const n=this.n(count), q=h/k;
    for(let i=0;i<n;i++){ const p=P[Math.floor(this.r()*P.length)]; this.dot([0,1,2].map(m=>at[m]+dx[m]*p[0]*q+dy[m]*p[1]*q),col,size); } }
  // solids
  tri(a,b,c,n,col,e=0){ for(const p of [a,b,c]) this.s.push(...p,...n,...col,e); }
  quad(a,b,c,d,col,e=0){ const u=b.map((x,i)=>x-a[i]), v=d.map((x,i)=>x-a[i]); const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], l=Math.hypot(...n)||1; const m=n.map(x=>x/l); this.tri(a,b,c,m,col,e); this.tri(a,c,d,m,col,e); }
  box(x,y,z,w,h,d,col,e=0,ry=0){ const c=Math.cos(ry), s=Math.sin(ry), P=(i,j,k)=>{const X=i*w/2,Z=k*d/2;return [x+X*c+Z*s,y+j*h,z-X*s+Z*c];};
    const f=[[[-1,0,1],[1,0,1],[1,1,1],[-1,1,1]],[[1,0,-1],[-1,0,-1],[-1,1,-1],[1,1,-1]],[[1,0,1],[1,0,-1],[1,1,-1],[1,1,1]],[[-1,0,-1],[-1,0,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]]];
    for(const q of f) this.quad(...q.map(v=>P(...v)),col,e); }
  disc(x,y,z,R,h,col,e=0,n=36){ for(let i=0;i<n;i++){ const a=i/n*TAU, b=(i+1)/n*TAU, A=[Math.cos(a),0,Math.sin(a)], B=[Math.cos(b),0,Math.sin(b)];
      const t=q=>[x+q[0]*R,y+h,z+q[2]*R], o=q=>[x+q[0]*R,y,z+q[2]*R]; this.tri([x,y+h,z],t(A),t(B),[0,1,0],col,e);
      for(const [p,m] of [[t(A),A],[o(A),A],[o(B),B],[t(A),A],[o(B),B],[t(B),B]]) this.s.push(...p,...m,...col,e); } }
  beam(a,b,w,col,e=0,n=6){ const d=b.map((x,i)=>x-a[i]), l=Math.hypot(...d), f=d.map(x=>x/l), up=Math.abs(f[1])>.9?[1,0,0]:[0,1,0]; let u=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]]; const ul=Math.hypot(...u); u=u.map(x=>x/ul); const v=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]];
    const o=i=>{const t=i/n*TAU;return u.map((x,k)=>x*Math.cos(t)+v[k]*Math.sin(t));};
    for(let i=0;i<n;i++){ const A=o(i),B=o(i+1), P=(c,m)=>c.map((x,k)=>x+m[k]*w); for(const [p,m] of [[P(a,A),A],[P(b,A),A],[P(b,B),B],[P(a,A),A],[P(b,B),B],[P(a,B),B]]) this.s.push(...p,...m,...col,e); } }
  // glows
  pool(x,y,z,R,col,k=.6,n=40){ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; this.g.push(x,y,z,...col,k, x+R*Math.cos(a),y,z+R*Math.sin(a),...col,0, x+R*Math.cos(b),y,z+R*Math.sin(b),...col,0); } }
  cone(top,bot,R,col,k=.4,n=26){ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; this.g.push(...top,...col,k, bot[0]+R*Math.cos(a),bot[1],bot[2]+R*Math.sin(a),...col,0, bot[0]+R*Math.cos(b),bot[1],bot[2]+R*Math.sin(b),...col,0); } }
}

const S={};
// Up to about 130 guests: thirteen tables of ten.
S.gala=(o)=>{
  const spots=[[0,0]]; for(let i=0;i<5;i++) spots.push([Math.cos(i/5*TAU+.3)*2.15,Math.sin(i/5*TAU+.3)*2.15]); for(let i=0;i<7;i++) spots.push([Math.cos(i/7*TAU+.1)*4.2,Math.sin(i/7*TAU+.1)*4.0]);
  spots.forEach(([x,z],t)=>{ o.disc(x,.36,z,.66,.03,mul(CLOTH,.5),.02); o.disc(x,0,z,.6,.36,mul(CLOTH,.2),0); o.pool(x,.4,z,.66,AM,.75);
    for(let i=0;i<10;i++){ const a=i/10*TAU+t; o.person(x+Math.cos(a)*.88,0,z+Math.sin(a)*.88,lerp(AM,i%3?CH:CO,.25+o.r()*.5),{h:.62,seated:true,n:115,b:.62});
      o.ring([x+Math.cos(a)*.5,.41,z+Math.sin(a)*.5],.075,9,mul(WH,.7),.012); }
    o.rise([x,.42,z],.05,46,AM,.03,.5,1.3); for(let i=0;i<o.n(40);i++) o.dot([x+o.j(.12),.44+o.r()*.2,z+o.j(.12)],mul(AM,1.6),.022); });
  o.walk([[5.6,0,5.4],[1.6,0,3.0],[1.15,0,1.1]],9,CH,.5,{h:.66,b:.8}); o.walk([[-6.2,0,2.6],[-3.0,0,1.15],[-1.2,0,.9]],8,CO,.45,{h:.66,b:.8});
  // chandeliers and strings of lamps
  for(const [cx,cz,R] of [[0,0,1.25],[-3,-1.6,.8],[3,-1.4,.8]]) for(let k=0;k<5;k++){ const r=R*(1-k*.2), y=3.72-Math.pow(k/4,.7)*.62; o.ring([cx,y,cz],r,150-k*24,mul(CH,1.5),.022,.012); const m=Math.round(30-k*5); for(let i=0;i<m;i++){ const a=i/m*TAU, q=[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]; o.dot(q,mul(AM,2.4),.055); o.line(q,[q[0],4.3,q[2]],9,mul(AM,.5),.01); } }
  for(let i=0;i<14;i++){ const a=i/14*TAU, p=[Math.cos(a)*6.4,3.0,Math.sin(a)*6.2]; for(let k=0;k<o.n(64);k++){ const t=(k+.5)/o.n(64), s=Math.sin(t*Math.PI)*.62; o.dot([p[0]*t,3.95-t*.95-s,p[2]*t],mul(AM,k%4?.55:1.9),k%4?.014:.042); } }
  for(const x of [-4,0,4]) o.cone([x*.4,5.6,-5.6],[x,0,-1.2],1.7,lerp(CH,AM,.4),.22);
  o.pool(0,.005,0,7.5,AM,.4); o.dust(2600,[13,4.6,13],AM,.026,.8);
  return {gain:1.5,tint:[.95,.42,.16],key:[1.15,.86,.6],cams:{main:{eye:[4.6,3.1,9.3],at:[0,1.35,0],fov:36,ap:.026,far:1.9},wide:{eye:[-6.6,5.6,8.4],at:[0,.7,0],fov:36,ap:.04},close:{eye:[1.9,1.05,3.9],at:[-.4,.62,0],fov:38,ap:.12}}};
};
// Lights scattered in the dark, before anything forms.
S.dark=(o)=>{ const n=o.n(5200); for(let i=0;i<n;i++){ const a=o.r()*TAU, q=1+Math.pow(o.r(),.6)*8; o.dot([Math.cos(a)*q,.05+Math.pow(o.r(),2.2)*5,Math.sin(a)*q],mul(lerp(AM,CH,o.r()),.25+o.r()*.7),.024); } o.pool(0,.005,0,7,AM,.12);
  return {tint:[.4,.25,.16],key:[1,.8,.6],cams:{main:{eye:[6.5,4.6,11],at:[0,1.1,0],fov:36,ap:.09}}}; };

// The planner: 200 guests move from the lobby to the top hall.
function tower(o,fixed){
  const Y=[0,.96,1.92,2.88,3.84], W=6.2, D=3.3;
  Y.forEach((y,f)=>{ o.box(0,y-.075,0,W,.07,D,[.05,.075,.15],.12); const c=mul(f===4?AM:BL,1.9);
    const e=[[-W/2,y,-D/2],[W/2,y,-D/2],[W/2,y,D/2],[-W/2,y,D/2]]; for(let i=0;i<4;i++) o.line(e[i],e[(i+1)%4],i%2?230:420,c,.016);
    for(let i=0;i<3;i++) if(f) o.box(-1.75+i*1.5,y,-.95,1.36,.36,.05,[.05,.085,.2],.3); });
  for(const [x,z] of [[-W/2,-D/2],[W/2,-D/2],[-W/2,D/2],[W/2,D/2]]) o.beam([x,-.05,z],[x,4.75,z],.028,SLATE,.3);
  // lift shaft, right; two stairs, far right and left
  const lx=2.35, lz=-.55; for(const [a,b] of [[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]) o.line([lx+a,0,lz+b],[lx+a,4.7,lz+b],150,mul(BL,1.1),.014);
  for(const [y,ph] of [[.2,0],[2.2,.5]]){ o.box(lx,y,lz,.5,.62,.5,[.16,.24,.4],.45); o.pool(lx,y+.02,lz,.5,BL,.7); }
  const stair=(x,z,s,on)=>{ const P=[]; for(let f=0;f<4;f++){ const a=[x,Y[f],z+s*.62], b=[x,Y[f+1],z-s*.62]; const q=f%2?[[a[0],a[1],z-s*.62],[b[0],b[1],z+s*.62]]:[a,b]; P.push(q[0],q[1]);
      for(let k=0;k<11;k++){ const t=(k+.5)/11; o.box(q[0][0],q[0][1]+(q[1][1]-q[0][1])*t-.03,q[0][2]+(q[1][2]-q[0][2])*t,.44,.03,.115,on?[.4,.27,.13]:SLATE,on?.22:.03); } } return P; };
  const s1=stair(2.86,.72,1,true), s2=stair(-2.75,.35,1,fixed);
  const hall=(n,c)=>{ for(let i=0;i<n;i++){ const x=-1.9+(i%14)*.27+o.j(.05), z=-.35+Math.floor(i/14)*.3+o.j(.05); o.person(x,Y[4],z,c,{h:.36,n:80,b:.8}); } };
  o.pool(-.2,Y[4]+.02,.5,2.6,AM,fixed?.85:.35); o.pool(0,.01,.3,3,BL,.3);
  if(fixed){ hall(84,CH); o.walk([[-1.2,0,1.1],...s2,[-1.5,Y[4],.7]],46,lerp(AM,GR,.45),.62,{h:.36,n:80}); o.walk([[1.2,0,1.1],...s1,[1.7,Y[4],.9]],44,CH,.62,{h:.36,n:80});
    for(let i=0;i<8;i++) o.person(1.45+(i%4)*.24,0,-.75+Math.floor(i/4)*.3,CH,{h:.36,n:80,b:.7}); }
  else { hall(28,CH); for(let i=0;i<66;i++){ const r=.34+Math.sqrt(i)*.17, a=2.0+(i*GA%2.9); o.person(lx-.32+Math.cos(a)*r*.95,0,lz+.25+Math.sin(a)*r*.62,RE,{h:.37,n:95,b:1.25}); }
    o.pool(lx-.95,.015,.15,1.5,RE,.62); o.walk([[1.2,0,1.25],...s1,[1.7,Y[4],.9]],26,CH,.42,{h:.36,n:80}); for(let i=0;i<46;i++) o.person(-2.4+(i%12)*.27+o.j(.06),0,.45+Math.floor(i/12)*.27+o.j(.05),lerp(CH,BL,.35),{h:.36,n:75,b:.6}); }
  o.stream([[lx,.1,lz],[lx,4.5,lz]],fixed?520:160,mul(BL,1.3),.022,1.1,.12); o.dust(1500,[9,5,7],BL,.024,.5);
  return {solidMirror:false,gain:1.6,tint:fixed?[.42,.46,.5]:[.62,.18,.24],key:[.85,.95,1.2],cams:{main:{eye:[4.9,4.5,11.4],at:[.1,2.15,0],fov:33,ap:.018,far:1.95},queue:{eye:[4.6,1.35,4.6],at:[1.5,.62,-.1],fov:33,ap:.03,far:1.25},top:{eye:[-4.2,5.9,6.0],at:[-.2,3.75,.2],fov:33,ap:.028,far:1.3}}};
}
S.planner=o=>tower(o,false); S.plannerFix=o=>tower(o,true);

// The Clarke Prize: a bridge of light, teams around it.
S.clarke=(o)=>{
  const L=3.5, n=8, hw=.55, top=t=>1.35+Math.sin(t*Math.PI)*1.5, base=.95, P=[], w=[.46,.3,.15];
  for(let i=0;i<=n;i++){ const t=i/n, x=-L+2*L*t; P.push({x,y:top(t)}); }
  const joint=(p)=>{ for(let k=0;k<o.n(22);k++) o.dot([p[0]+o.j(.06),p[1]+o.j(.06),p[2]+o.j(.06)],mul(AM,1.9),.03); };
  const rod=(a,b,r=.034)=>{ o.beam(a,b,r,w,.1); o.stream([a,b],78,mul(AM,1.2),.018,.35,.035); };
  for(const z of [-hw,hw]){ for(let i=0;i<=n;i++){ const p=P[i]; joint([p.x,base,z]); joint([p.x,p.y,z]); rod([p.x,base,z],[p.x,p.y,z],.026); if(i<n){ const q=P[i+1]; rod([p.x,base,z],[q.x,base,z],.045); rod([p.x,p.y,z],[q.x,q.y,z],.05); i%2?rod([p.x,p.y,z],[q.x,base,z],.022):rod([p.x,base,z],[q.x,q.y,z],.022); } } }
  for(let i=0;i<=n;i++){ rod([P[i].x,base,-hw],[P[i].x,base,hw],.022); if(i%2===0) rod([P[i].x,P[i].y,-hw],[P[i].x,P[i].y,hw],.02); }
  o.box(0,base-.03,0,2*L,.03,2*hw,[.24,.15,.08],.12);
  for(const x of [-L-.1,L+.1]) o.box(x,0,0,.7,base,1.6,SLATE,.06);
  o.walk([[-L,base,0],[L,base,0]],26,WH,.4,{h:.34,n:100,b:1.15});
  for(let t=0;t<14;t++){ const a=t/14*TAU, x=Math.cos(a)*5.1, z=Math.sin(a)*3.5+.2; o.disc(x,.34,z,.42,.03,mul(CLOTH,.36),.02,24); o.beam([x,0,z],[x,.34,z],.05,SLATE); o.pool(x,.38,z,.6,t%3?BL:AM,.6);
    for(let i=0;i<6;i++){ const b=i/6*TAU+t; o.person(x+Math.cos(b)*.62,0,z+Math.sin(b)*.62,lerp(BL,CH,.35+o.r()*.55),{h:.5,n:90,b:.75}); }
    for(let k=0;k<o.n(26);k++) o.dot([x+o.j(.2),.4+o.r()*.26,z+o.j(.2)],mul(AM,1.2),.018); }
  for(let i=0;i<o.n(1500);i++){ const p=[o.j(9),2.5+o.r()*3.4,o.j(6)], c=[AM,CO,BL,CH,TE][i%5]; o.dot(p,mul(c,.95),.032,[p[0]+o.j(.9),p[1]-3.4,p[2]+o.j(.9)],-(.06+o.r()*.07)); }
  o.cone([-4.6,6.2,-3],[-.8,.9,0],1.9,BL,.34); o.cone([4.6,6.2,-3],[.8,.9,0],1.9,AM,.34); o.pool(0,.01,0,6,BL,.38); o.dust(900,[12,5,10],CH,.024,.4);
  return {gain:1.35,tint:[.32,.45,1],key:[1.1,.95,.85],cams:{main:{eye:[4.6,3.4,11.6],at:[0,1.3,0],fov:35,ap:.022,far:1.78},close:{eye:[-3.4,1.7,3.7],at:[.4,1.45,0],fov:36,ap:.035},teams:{eye:[6.8,1.5,6.4],at:[2.2,.75,1.4],fov:33,ap:.04}}};
};

// 210 meals for 35 guests: 35 spokes, 6 plates each.
S.meals=(o)=>{
  const food=[[GR,CO],[AM,RE],[CO,CH],[GR,AM],[CH,GR],[VI,CO]]; let k=0;
  for(let i=0;i<35;i++) for(let m=0;m<6;m++){ const a=i/35*TAU+m*.09, R=1.5+m*.66, y=.62+Math.sin(m*.9)*.05-m*.045+m*m*.022, x=Math.cos(a)*R, z=Math.sin(a)*R, r=.115+m*.021, f=food[(i*3+m)%6];
    o.disc(x,y,z,r,.014,[.16,.12,.11],.04,20); o.ring([x,y+.02,z],r*.97,60,mul(CH,1.5),.012);
    for(let q=0;q<o.n(64);q++){ const s=Math.sqrt(o.r())*r*.62, b=o.r()*TAU; o.dot([x+s*Math.cos(b),y+.025+o.r()*.055,z+s*Math.sin(b)],mul(f[o.r()<.6?0:1],1.7),.017); }
    if((i+m)%3===0) o.rise([x,y+.05,z],r*.4,20,CH,.03,.62,.5); k++; }
  o.disc(0,.0,0,.95,.6,mul(CLOTH,.2),.02,48); o.disc(0,.6,0,1.0,.03,mul(CLOTH,.4),.05,48); o.pool(0,.65,0,1.5,AM,.8);
  // the label at the centre: a folded card
  const c=[.07,.085,.14]; o.quad([-.46,.63,.26],[.46,.63,.26],[.46,1.2,0],[-.46,1.2,0],c,.35); o.quad([.46,.63,-.26],[-.46,.63,-.26],[-.46,1.2,0],[.46,1.2,0],c,.1);
  { const up=[0,.57,-.26], l=Math.hypot(...up), dy=up.map(x=>x/l), at=t=>[0,.63+.57*t,.26*(1-t)+.02];
    o.word('Vegan',at(.6),[1,0,0],dy,.25,5200,[.1,1.1,.42],.0075);
    for(const [t,w] of [[.34,.5],[.2,.34]]){ const p=at(t); o.quad([-w/2,p[1]-.014,p[2]-.008],[w/2,p[1]-.014,p[2]-.008],[w/2,p[1]+.014,p[2]-.02],[-w/2,p[1]+.014,p[2]-.02],[.3,.33,.42],.2); } }
  for(let i=0;i<35;i++){ const a=i/35*TAU+.6, R=5.75; o.person(Math.cos(a)*R,0,Math.sin(a)*R,lerp(CH,CO,.3*o.r()),{h:.82,n:70,b:.62}); }
  o.cone([0,6,0],[0,.6,0],2.3,CH,.34); o.pool(0,.005,0,6.4,CO,.34); o.dust(1300,[12,4.4,12],AM,.026,.5);
  return {gain:1.2,tint:[1,.36,.2],key:[1.2,.95,.75],cams:{main:{eye:[3.4,5.6,9.2],at:[0,.5,0],fov:36,ap:.017,far:1.35},card:{eye:[.85,1.35,2.35],at:[0,.92,0],fov:34,ap:.03,far:1.35},guests:{eye:[8.6,3.1,6.4],at:[2.2,.55,0],fov:34,ap:.024}}};
};

// Paperwork: a storm of pages, then sixteen tidy drafts, each with a person's tick.
function papers(o,tidy){
  const page=(c,ax,ay,w,h,rows,bright)=>{ const P=(u,v,l=0)=>c.map((x,i)=>x+ax[i]*u*w/2+ay[i]*v*h/2+N[i]*l), N=[ax[1]*ay[2]-ax[2]*ay[1],ax[2]*ay[0]-ax[0]*ay[2],ax[0]*ay[1]-ax[1]*ay[0]];
    o.quad(P(-1,-1),P(1,-1),P(1,1),P(-1,1),[.62,.6,.57],bright*.8); for(let r=0;r<rows;r++){ const v=.72-r*1.3/rows, L=r?-.75+1.5*(.55+.45*o.r()):.1; for(const l of [.006,-.006]) o.quad(P(-.75,v-.045,l),P(L,v-.045,l),P(L,v+.045,l),P(-.75,v+.045,l),r?[.1,.13,.22]:AM,r?0:.5); }
    return P; };
  if(tidy){ for(let i=0;i<16;i++){ const cI=i%8, rI=i<8?1:0, a=(cI-3.5)*.27, R=4.3, c=[Math.sin(a)*R,.95+rI*1.35,-Math.cos(a)*R+2.6], ax=[Math.cos(a),0,Math.sin(a)], P=page(c,ax,[0,1,0],.86,1.12,6,.34);
      const t=[P(.32,-.72,.02),P(.48,-.9,.02),P(.82,-.5,.02)]; o.line(t[0],t[1],26,mul(GR,1.9),.026,.006); o.line(t[1],t[2],44,mul(GR,1.9),.026,.006); for(const [u,v,p,q] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]) o.line(P(u,v),P(p,q),40,mul(CH,.9),.013); }
    for(let i=0;i<10;i++){ const a=(i-4.5)*.2; o.person(Math.sin(a)*2.5,0,1.9-Math.cos(a)*1.0,lerp(CH,TE,.25),{h:.8,n:260,b:.8}); }
    o.pool(0,.01,.8,3.6,TE,.55); }
  else { for(let i=0;i<120;i++){ const t=i/120, a=t*TAU*4.3, R=.55+t*2.7+o.j(.5), y=.15+t*4+o.j(.4), c=[Math.cos(a)*R,y,Math.sin(a)*R]; let ax=[o.j(2),o.j(2),o.j(2)], l=Math.hypot(...ax)||1; ax=ax.map(x=>x/l); let q=[o.j(2),1,o.j(2)], d=ax[0]*q[0]+ax[1]*q[1]+ax[2]*q[2]; q=q.map((x,k)=>x-ax[k]*d); l=Math.hypot(...q); q=q.map(x=>x/l); page(c,ax,q,.44,.58,4,.16); }
    for(let i=0;i<o.n(9000);i++){ const t=o.r(), a=t*TAU*4.3+o.j(1.1), R=.4+t*2.9+o.j(.55), y=.1+t*4.2, b=a+.5; o.dot([Math.cos(a)*R,y,Math.sin(a)*R],mul(lerp(TE,CH,o.r()*.8),.35+o.r()*.7),.019,[Math.cos(b)*R,y+.12,Math.sin(b)*R],-(.18+o.r()*.2)); }
    o.person(0,0,0,CO,{h:.92,n:300,b:1.1}); o.pool(0,.01,0,3,TE,.4); }
  o.cone([0,6,1],[0,.2,.4],2.1,tidy?CH:TE,.2); o.dust(1300,[10,5,8],TE,.024,.5);
  return {tint:tidy?[.3,.72,.6]:[.12,.55,.6],key:[.95,1.05,1.05],cams:{main:tidy?{eye:[2.4,2.5,12.6],at:[0,1.45,-.4],fov:35,ap:.03,far:1.3,x:.33}:{eye:[2.4,2.6,10.0],at:[0,2.05,0],fov:35,ap:.045,far:1.45},close:{eye:[-3.1,1.9,4.6],at:[-2.1,1.5,-1.2],fov:34,ap:.03,far:1.75,x:.46}}};
}
S.office=o=>papers(o,false); S.officeFix=o=>papers(o,true);

// Atlas: an imaginary campus, and one lit way through it.
S.atlas=(o)=>{
  const G=[]; const way=[[-4.9,2.53],[-2.32,2.53],[-2.32,-.57],[.78,-.57],[.78,-2.12],[3.1,-2.12]].map(([x,z])=>[x,.05,z]);
  for(let i=-3;i<=2;i++) for(let k=-3;k<=2;k++){ const x=(i+.5)*1.55+.0+.78, z=(k+.5)*1.55+.98; if(o.r()<.09) continue; const h=.22+Math.pow(o.r(),2)*.95, w=.86+o.r()*.12, d=.86+o.r()*.12; const near=way.some((a,n)=>{ const b=way[n+1]; if(!b) return false; const u=b[0]-a[0], v=b[2]-a[2], t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[2])*v)/(u*u+v*v))); return Math.hypot(x-a[0]-u*t,z-a[2]-v*t)<1.0; }); G.push([x,z,near?Math.min(h,.2+o.r()*.08):h,w,d]); }
  for(const [x,z,h,w,d] of G){ o.box(x,0,z,w,h,d,lerp([.05,.08,.17],[.03,.045,.1],o.r()),.1); if(h>.75) o.box(x+o.j(.2),h,z+o.j(.2),w*.45,.16,d*.45,[.05,.08,.17],.1);
    const e=[[x-w/2,h,z-d/2],[x+w/2,h,z-d/2],[x+w/2,h,z+d/2],[x-w/2,h,z+d/2]]; for(let i=0;i<4;i++) o.line(e[i],e[(i+1)%4],70,mul(BL,1.5),.012);
    for(let y=.1;y<h-.05;y+=.11) for(let u=-.42;u<=.43;u+=.14) for(const s of [0,1,2,3]) if(o.r()<.42){ const f=u*(s%2?d:w), q=.505; const p=s===0?[x+f,y,z+d*q]:s===1?[x+w*q,y,z+f]:s===2?[x+f,y,z-d*q]:[x-w*q,y,z+f]; o.dot(p,mul(lerp(AM,CH,o.r()),.55+o.r()*.7),.024); } }
  o.stream(way,4600,mul(AM,1.9),.03,1.05,.05); for(let i=1;i<way.length;i++) o.beam(way[i-1].map((v,k)=>k===1?.012:v),way[i].map((v,k)=>k===1?.012:v),.045,AM,2.6);
  o.walk(way,9,WH,.42,{h:.4,n:110,b:1.6,w:.02});
  const end=way[way.length-1]; o.cone([end[0],4.6,end[2]],[end[0],0,end[2]],.55,AM,.95); for(let r=0;r<4;r++) o.ring([end[0],.06,end[2]],.2+r*.15,80,mul(AM,1.6-r*.3),.022); o.rise(end,.22,420,AM,.03,2.6,1.4);
  for(let i=0;i<o.n(700);i++){ const a=o.r()*TAU, q=5.4+o.r()*3; o.dot([Math.cos(a)*q,.03,Math.sin(a)*q],mul(BL,.4),.018); }
  o.pool(0,.004,0,7,BL,.32); o.dust(900,[11,3.6,11],CH,.022,.45);
  return {gain:1.3,tint:[.26,.34,.85],key:[.75,.88,1.25],cams:{main:{eye:[2.6,10.2,7.4],at:[-.1,.1,.1],fov:35,ap:.02,far:1.35},street:{eye:[-5.6,2.5,5.8],at:[-2.2,.2,1.1],fov:38,ap:.035,far:1.2},door:{eye:[5.6,2.7,1.9],at:[2.6,.75,-2.0],fov:36,ap:.045,far:1.25}}};
};

// The Relationship Desk: a tree in blossom growing from a desk, a person under every branch. One branch has gone bare.
function desk(o,back){
  const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k), unit=a=>{ const l=Math.hypot(...a)||1; return a.map(x=>x/l); }, WD=[.15,.082,.07], big=o.Q<.5?1.4:1, PINK=[1,.4,.46], CREAM=[1,.8,.66], top=.62;
  // grow the wood first, so both versions share the same tree
  const LIMBS=9, tips=[], wood=[], spine=[];
  const grow=(p,d,l,w,k,limb)=>{ const n=k>2?4:3; let q=p; for(let i=0;i<n;i++){ const e=add(q,d,l/n), w2=w*(1-.42*(i+1)/n); wood.push([q,e,w*(1-.42*i/n),limb]); if(k<3) tips.push([e,limb,k]); if(k===3&&limb===0) spine.push(e);
        if(k>0&&(i||k<3)) for(let m=0;m<(k===3?2:1);m++){ const t=unit(add(d,[o.j(1.7),o.j(1.0)+.22,o.j(1.7)],.85)); grow(e,t,l*(.5+o.r()*.16),w2*.58,k-1,limb); }
        q=e; d=unit(add(d,[o.j(.42),o.j(.3)+(k===3?.03:.05),o.j(.42)])); } };
  const trunk=[[0,top,0],[.07,1.0,.03],[-.03,1.42,-.02],[.03,1.8,0]]; for(let i=1;i<4;i++) wood.push([trunk[i-1],trunk[i],.2-.03*i,-1]);
  for(let i=0;i<7;i++){ const a=i/7*TAU+.3, m=[Math.cos(a)*.27,top+.1,Math.sin(a)*.2]; wood.push([[Math.cos(a)*.06,top+.36,Math.sin(a)*.06],m,.06,-1],[m,[Math.cos(a)*(.6+o.r()*.3),top+.01,Math.sin(a)*.42],.036,-1]); } // roots
  const az=i=>i?1.5+(i-1)/(LIMBS-2)*(TAU-2.55):.3; for(let i=0;i<LIMBS;i++){ const a=az(i), up=i===0?.3:.3+(i%3)*.3; grow(trunk[i%2?3:2],unit([Math.cos(a),up,Math.sin(a)*.9]),i===0?2.2:1.75+o.r()*.25,.07,3,i); } grow(trunk[3],[-.12,1,.05],1.75,.075,3,LIMBS); grow(trunk[3],[.3,1,-.35],1.5,.06,3,LIMBS);
  for(const [a,b,w,l] of wood){ const bare=l===0&&!back; o.beam(a,b,w,bare?[.3,.32,.42]:WD,l===0&&back?.5:.14,w>.05?8:5); }
  // blossom: small petals gathered along the twigs, never round balls
  const lit=tips.filter(t=>t[1]), mine=tips.filter(t=>!t[1]);
  const bloom=(list,count,a,b,k)=>{ const n=o.n(count); for(let i=0;i<n;i++){ const t=list[Math.floor(o.r()*list.length)], s=t[2]?.17:.27, u=Math.pow(o.r(),1.6); o.dot([t[0][0]+o.j(s*1.5),t[0][1]+o.j(s*.8)+.02,t[0][2]+o.j(s*1.5)],mul(lerp(a,b,u),k*(.3+o.r()*.8)),.018*big+o.r()*.022*big); } };
  bloom(lit,35000,PINK,CREAM,.7);
  if(back){ bloom(mine,7600,AM,CREAM,1.15); o.stream([[0,top,0],...trunk.slice(1,3),...spine],1500,mul(AM,1.8),.024,.9,.05); }
  else for(let i=0;i<o.n(130);i++){ const t=mine[Math.floor(o.r()*mine.length)][0], x=t[0]+o.j(.4), z=t[2]+o.j(.4); o.dot([x,t[1],z],mul(PINK,.7),.022,[x+o.j(.6),.03,z+o.j(.6)],-(.05+o.r()*.05)); } // its last petals
  for(let i=0;i<o.n(1100);i++){ const t=lit[Math.floor(o.r()*lit.length)][0]; o.dot(t,mul(lerp(PINK,CREAM,o.r()),.9),.022,[t[0]+o.j(1.6),.03,t[2]+o.j(1.6)],-(.04+o.r()*.06)); }
  for(let i=0;i<o.n(2600);i++){ const a=o.r()*TAU, q=.8+Math.sqrt(o.r())*2.9; if(!back&&Math.cos(a-.12)>.8) continue; o.dot([Math.cos(a)*q,.015,Math.sin(a)*q],mul(lerp(PINK,CREAM,o.r()),.4+o.r()*.35),.022); }
  // the desk
  const dw=[.36,.2,.11]; o.box(0,top-.08,0,2.1,.08,1.05,dw,.16); for(const x of [-.78,.78]) o.box(x,0,0,.42,top-.08,.9,mul(dw,.6),.08); for(const y of [.1,.27,.42]) for(const x of [-.78,.78]) o.box(x,y,.455,.34,.1,.02,dw,.12);
  o.pool(0,top+.012,0,.95,AM,.7);
  // a person for every branch, and the people they came with
  for(let i=0;i<LIMBS;i++){ const a=az(i), R=2.15+(i%2)*.35, x=Math.cos(a)*R, z=Math.sin(a)*R*.95; if(!i||Math.abs(x)<1.45&&z>0) continue; const c=lerp(CH,i%2?CO:AM,.3); o.person(x,0,z,c,{h:.86,n:460,b:.8}); if(i%2) o.person(x-Math.sin(a)*.36,0,z+Math.cos(a)*.36,lerp(CH,PINK,.4),{h:.8,n:420,b:.7}); o.pool(x,.012,z,.75,AM,.5); }
  const px=back?1.95:2.75, pz=back?.5:.95; o.person(px,0,pz,back?AM:[.42,.55,1],{h:.88,n:back?620:430,b:back?1.3:.6}); o.pool(px,.012,pz,back?1.1:.6,back?AM:BL,back?.9:.4);
  if(back){ o.person(1.55,0,.85,CH,{h:.88,n:420,b:.95}); o.rise([px,.1,pz],.5,260,AM,.026,1.9,1.1); }
  o.pool(0,.008,0,4.4,PINK,.34); o.cone([-.5,6.8,-1],[0,.6,0],2.6,CREAM,.2); o.dust(1100,[11,5,8],CREAM,.022,.4);
  return {gain:1.15,tint:back?[.8,.42,.3]:[.5,.27,.42],key:[1.2,.95,.85],cams:{main:{eye:[1.8,2.2,11.0],at:[.1,1.98,0],fov:35,ap:.014,far:1.52},quiet:{eye:[5.2,1.6,7.4],at:[1.55,1.6,.2],fov:35,ap:.026,far:1.3,x:.5}}};
}
S.desk=o=>desk(o,false); S.deskFix=o=>desk(o,true);

// Pricing: learners lift the platform past one line, break-even. A made-up picture of a real finding.
function price(o,more){
  const y=more?2.62:.7, line=1.72, R=2.35, c=more?AM:VI;
  o.disc(0,y-.12,0,R,.12,[.07,.06,.09],.1,64); for(let k=0;k<3;k++) o.ring([0,y-.06*k+.01,0],R+.01,620,mul(more?AM:VI,1.6),.022); o.pool(0,y+.02,0,R,c,.6);
  const n=more?20:15; for(let i=0;i<n;i++){ const q=i<7?0:i<15?1:2, m=q===0?i:q===1?i-7:i-15, k=q===0?7:q===1?8:5; const x=q===2?-.96+m*.48:(m-(k-1)/2)*.5, z=q===0?-.55:q===1?.2:.98; o.person(x,y,z,q===2?GR:CH,{h:.86,n:420,b:q===2?1.15:.85}); }
  for(let i=0;i<o.n(more?5200:2600);i++){ const a=o.r()*TAU, q=R*(.35+.63*Math.sqrt(o.r())); o.dot([Math.cos(a)*q,.03,Math.sin(a)*q],mul(lerp(c,CH,o.r()*.4),.5+o.r()*.6),.024,[Math.cos(a)*q,y-.14,Math.sin(a)*q],-(.16+o.r()*.22)); }
  for(let k=0;k<3;k++) o.ring([0,line,0],R+.5+k*.05,1100,mul(RE,1.5),.022); for(let i=0;i<o.n(1500);i++){ const a=o.r()*TAU, q=R+.55+o.r()*1.5; o.dot([Math.cos(a)*q,line,Math.sin(a)*q],mul(RE,.75*(1-(q-R-.55)/1.6)),.02); }
  o.word('break-even',more?[0,line-.42,R+.55]:[0,line+.42,-R-.5],[1,0,0],[0,1,0],.46,4200,mul(RE,more?1.3:.62),more?.013:.011);
  if(more) o.rise([0,y+.1,0],R*.95,1500,AM,.032,2.2,1.5);
  o.pool(0,.01,0,4.6,c,.55); o.cone([0,6.4,0],[0,y,0],2.2,more?AM:VI,.3); o.dust(1500,[10,5,8],c,.024,.55);
  return {gain:1.25,tint:more?[1,.58,.2]:[.5,.22,.62],key:[1.15,.95,.85],cams:{main:{eye:[1.7,4.6,9.6],at:[0,1.7,0],fov:35,ap:.02,far:1.75},peak:{eye:[-1.9,4.2,8.0],at:[0,1.7,0],fov:35,ap:.022,far:1.95},crowd:{eye:[1.7,3.7,5.2],at:[0,2.85,.3],fov:35,ap:.028,far:1.6}}};
}
S.pricing=o=>price(o,false); S.pricingFix=o=>price(o,true);

// One piece of work, five steps: a rough idea, a plan, split into parts, one flaw caught, then a person's decision.
S.method=(o)=>{
  const X=i=>-3.3+i*1.65, y=1.25, H=.46, C=[BL,TE,VI,GR,AM];
  const edge=(c,h,col,count,size=.014)=>{ const q=[-1,1]; for(const a of q) for(const b of q){ o.line([c[0]-h,c[1]+a*h,c[2]+b*h],[c[0]+h,c[1]+a*h,c[2]+b*h],count,col,size); o.line([c[0]+a*h,c[1]-h,c[2]+b*h],[c[0]+a*h,c[1]+h,c[2]+b*h],count,col,size); o.line([c[0]+a*h,c[1]+b*h,c[2]-h],[c[0]+a*h,c[1]+b*h,c[2]+h],count,col,size); } };
  for(let i=0;i<o.n(2600);i++) o.dot([X(0)+o.j(1.0),y+o.j(1.0),o.j(1.0)],mul(lerp(BL,WH,o.r()*.4),.5+o.r()*.6),.018);
  edge([X(1),y,0],H,mul(TE,1.4),150); for(const t of [-.33,.33]) for(const f of [-1,1]){ o.line([X(1)-H,y+t*H*1.02,f*H],[X(1)+H,y+t*H*1.02,f*H],60,mul(TE,.6),.01); o.line([X(1)+t*H,y-H,f*H],[X(1)+t*H,y+H,f*H],60,mul(TE,.6),.01); }
  const cubes=(i,gap,h,fn)=>{ let k=0; for(const a of [-1,1]) for(const b of [-1,1]) for(const d of [-1,1]){ const c=[X(i)+a*gap,y+b*gap,d*gap], col=fn(k++,a,b,d); o.box(c[0],c[1]-h,c[2],h*2,h*2,h*2,mul(col,.13),.3); edge(c,h,mul(col,1.3),44,.013); } };
  cubes(2,.36,.2,k=>[BL,TE,VI,CO,GR,AM,CH,VI][k]);
  cubes(3,.235,.215,(k,a,b,d)=>a>0&&b>0&&d>0?RE:GR); for(let r=0;r<3;r++) o.ring([X(3),y-.42+r*.42,0],.86,300,mul(r===2?RE:GR,1.1),.013);
  o.box(X(4),y-H,0,H*2,H*2,H*2,[.5,.27,.06],.5); edge([X(4),y,0],H+.012,mul(AM,2.2),220,.018); o.rise([X(4),y+H,0],H,520,AM,.026,1.3,1.4); o.person(X(4)+.35,0,1.35,WH,{h:1.0,n:900,b:1.1}); o.cone([X(4),5.4,0],[X(4),.1,0],.95,AM,.5);
  C.forEach((c,i)=>{ o.pool(X(i),.01,0,1.0,c,i===4?1:.7); if(i<4) o.stream([[X(i)+.72,y,0],[X(i+1)-.72,y,0]],520,mul(CH,1.1),.018,.5,.05); });
  o.dust(1500,[12,3.8,8],AM,.024,.5);
  return {gain:1.2,tint:[.6,.5,.42],key:[1,.95,.9],cams:{main:{eye:[1.0,2.9,14.6],at:[0,1.25,0],fov:35,ap:.014,far:1.8,x:.36}}};
};
// The end: the lights settle into initials.
S.sign=(o)=>{
  const c=document.createElement('canvas'); c.width=420; c.height=210; const x=c.getContext('2d',{willReadFrequently:true}); x.font='800 190px Inter, system-ui, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#fff'; x.fillText('RN',210,112);
  const d=x.getImageData(0,0,420,210).data, pts=[]; for(let j=0;j<210;j+=2) for(let i=0;i<420;i+=2) if(d[(j*420+i)*4+3]>128){ const e=[[4,0],[-4,0],[0,4],[0,-4]].some(([a,b])=>!(d[((j+b)*420+i+a)*4+3]>128)); pts.push([i,j,e]); }
  const n=o.n(30000); for(let k=0;k<n;k++){ const [i,j,e]=pts[Math.floor(o.r()*pts.length)]; if(!e&&o.r()<.35) continue; const z=(o.r()-.5)*.55; o.dot([(i-210)/62+o.j(.02),2.0-(j-105)/62+o.j(.02),e?z:(o.r()<.5?.28:-.28)],mul(e?CH:AM,e?1.05:.5),e?.02:.018); }
  o.pool(0,.01,.4,4.4,AM,.6); o.dust(3000,[12,5,8],AM,.028,.6);
  return {tint:[1,.55,.2],key:[1,.9,.7],cams:{main:{eye:[1.9,1.9,8.4],at:[0,1.75,0],fov:36,ap:.05,far:1.75}}};
};

export function build(name,N,Q){
  let h=7; for(const ch of name.replace('Fix','')) h=h*31+ch.charCodeAt(0)|0;
  const o=new Set3(h,Q), meta=S[name](o), r=rng(99), n=o.p.length/12, out=new Float32Array(N*12), gain=Math.pow(Math.min(1,n/N),.62)*(meta.gain||1), idx=new Uint32Array(n); for(let i=0;i<n;i++) idx[i]=i;
  for(let i=n-1;i>0;i--){ const j=Math.floor(r()*(i+1)), t=idx[i]; idx[i]=idx[j]; idx[j]=t; }
  for(let i=0;i<N;i++){ const s=idx[i%n]*12; for(let k=0;k<12;k++) out[i*12+k]=o.p[s+k]*(k>7&&k<11?gain:1); if(i>=n){ const w=o.p[s+11]*.45, a=(r()-.5)*w,b=(r()-.5)*w,c=(r()-.5)*w; out[i*12]+=a;out[i*12+1]+=b;out[i*12+2]+=c;out[i*12+4]+=a;out[i*12+5]+=b;out[i*12+6]+=c; out[i*12+11]*=.8; } }
  return {pts:out,solid:new Float32Array(o.s),glow:new Float32Array(o.g),made:n,...meta};
}
export const names=Object.keys(S);
