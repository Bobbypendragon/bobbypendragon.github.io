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
// Lights scattered in the dark, before anything forms.
S.dark=(o)=>{ const n=o.n(5200); for(let i=0;i<n;i++){ const a=o.r()*TAU, q=1+Math.pow(o.r(),.6)*8; o.dot([Math.cos(a)*q,.05+Math.pow(o.r(),2.2)*5,Math.sin(a)*q],mul(lerp(AM,CH,o.r()),.25+o.r()*.7),.024); } o.pool(0,.005,0,7,AM,.12);
  return {tint:[.4,.25,.16],key:[1,.8,.6],cams:{main:{eye:[6.5,4.6,11],at:[0,1.1,0],fov:36,ap:.09}}}; };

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
  const px=back?1.95:2.75, pz=back?.5:.95; o.person(px,0,pz,back?AM:[.42,.55,1],{h:.88,n:back?620:430,b:back?1.3:.6,v:0,to2:true,via:back?[2.75,0,.95]:[1.95,0,.5]}); o.pool(px,.012,pz,back?1.1:.6,back?AM:BL,back?.9:.4);
  if(back){ o.person(1.55,0,.85,CH,{h:.88,n:420,b:.95,via:[.75,0,.75]}); o.rise([px,.1,pz],.5,260,AM,.026,1.9,1.1); }
  o.pool(0,.008,0,4.4,PINK,.34); o.cone([-.5,6.8,-1],[0,.6,0],2.6,CREAM,.2); o.dust(1100,[11,5,8],CREAM,.022,.4);
  return {wind:[.004,1.1,0],gain:1.15,tint:back?[.8,.42,.3]:[.5,.27,.42],key:[1.2,.95,.85],cams:{main:{eye:[1.8,2.2,11.0],at:[.1,1.98,0],fov:35,ap:.014,far:1.52},quiet:{eye:[5.2,1.6,7.4],at:[1.55,1.6,.2],fov:35,ap:.026,far:1.3,x:.5}}};
}
S.desk=o=>desk(o,false); S.deskFix=o=>desk(o,true);

{
// Two places: a candlelit ballroom (the opening shot) and an imaginary campus at night with one lit way through it.
const unit3=v=>{ const l=Math.hypot(...v)||1; return v.map(x=>x/l); };
// a turned shape: profile is [radius, height] pairs; smooth normals; f(angle, i) may shape the radius and the shade
function lathe(o,x,y,z,pr,n,col,e=0,f=null){
  const m=pr.length, P=[], K=[]; for(let i=0;i<n;i++){ const a=i/n*TAU, c=Math.cos(a), s=Math.sin(a); for(let k=0;k<m;k++){ const q=f?f(a,k):null, r=pr[k][0]*(q?q[0]:1); P.push(c*r,pr[k][1],s*r); K.push(q?q[1]:1); } }
  const G=new Array(n*m), at=(i,k)=>{ const h=i*m+k; if(G[h]) return G[h]; const u=((i+1)%n*m+k)*3, v=((i+n-1)%n*m+k)*3, p=(i*m+Math.min(m-1,k+1))*3, q=(i*m+Math.max(0,k-1))*3, w=h*3, A=P[u]-P[v],B=P[u+1]-P[v+1],C=P[u+2]-P[v+2],D=P[p]-P[q],E=P[p+1]-P[q+1],F=P[p+2]-P[q+2];
    let a=C*E-B*F,b=A*F-C*D,c=B*D-A*E; const l=Math.hypot(a,b,c)||1; const g=K[h]; return G[h]=[x+P[w],y+P[w+1],z+P[w+2],a/l,b/l,c/l,col[0]*g,col[1]*g,col[2]*g,e.length?e[k]:e,0,0,0,0]; };
  for(let i=0;i<n;i++){ const j=(i+1)%n; for(let k=0;k<m-1;k++){ const a=at(i,k),b=at(i,k+1),c=at(j,k+1),d=at(j,k); o.s.push(...a,...b,...c,...a,...c,...d); } } }
// make a thing once at the origin, then set copies of it down (turned by a, scaled by k)
const cast=(o,f)=>{ const s=o.s; o.s=[]; o.deep++; f(); o.deep--; const t=o.s; o.s=s; return t; };
const put=(o,t,x,y,z,a=0,k=1,kind=1,amp=0)=>{ if(!o.deep) return o.as(x,y,z,kind,amp,()=>put(o,t,x,y,z,a,k)); const c=Math.cos(a), s=Math.sin(a), q=o.s; for(let i=0;i<t.length;i+=14) q.push(x+(t[i]*c-t[i+2]*s)*k,y+t[i+1]*k,z+(t[i]*s+t[i+2]*c)*k,t[i+3]*c-t[i+5]*s,t[i+4],t[i+3]*s+t[i+5]*c,t[i+6],t[i+7],t[i+8],t[i+9],0,0,0,0); };
// a small flame on a candle
const flame=(o,x,y,z,h)=>{ o.fl||=cast(o,()=>lathe(o,0,0,0,[[.001,0],[.2,.26],[.13,.62],[.001,1]],6,[1,.56,.2],[1.2,3.4,3,1.6])); put(o,o.fl,x,y,z,0,h,7); o.dot([x,y+h*.4,z],mul(AM,.75),h*2.4); };

S.gala=(o)=>{
  const IV=[.37,.29,.215], GILT=[.2,.125,.05], TOP=.44, R=.62, EYE=[1.05,1.34,4.55], big=o.Q<.5?1.35:1, PINK=[1,.42,.42], CREAM=[1,.8,.62];
  // ---- tables
  const cloth=(x,z,k,n,rows)=>{ const pr=[], ph=o.r()*6; for(let i=0;i<=rows;i++){ const t=i/rows; pr.push([R+.012+.17*Math.pow(t,1.5),TOP-(TOP-.004)*t]); }
    lathe(o,x,0,z,pr,n,IV,.05,(a,i)=>{ const t=i/rows, w=Math.cos(a*k+ph+Math.sin(a*3+ph)*.7); return [1+.062*Math.pow(t,.7)*w, (.36+.5*(w*.5+.5))*(1-.45*t)+(i?0:.25)]; });
    const rg=[0,.16,.34,.5,R+.012], m=n>100?48:26, g=r=>.12+.5*Math.exp(-r*r*8); for(let i=0;i<m;i++){ const a=i/m*TAU,b=(i+1)/m*TAU, P=(q,r)=>[x+Math.cos(q)*r,TOP+.001,z+Math.sin(q)*r,0,1,0,...IV,g(r),0,0,0,0]; for(let j=0;j<4;j++) o.s.push(...P(a,rg[j]),...P(a,rg[j+1]),...P(b,rg[j+1]),...P(a,rg[j]),...P(b,rg[j+1]),...P(b,rg[j])); } };
  const chair=(cx,cz,a,fine)=>{ const f=[Math.cos(a),Math.sin(a)], s=[-f[1],f[0]], w=.105, P=(u,y,v)=>[cx+s[0]*u+f[0]*v,y,cz+s[1]*u+f[1]*v], c=GILT, t=fine?.0075:.009, n=fine?5:3; // f points away from the table
    o.box(cx,.255,cz,.21,.018,.2,mul(c,.8),.02,-a); o.box(cx,.272,cz,.19,.022,.18,[.17,.12,.09],.03,-a);
    for(const u of [-w,w]){ o.beam(P(u,0,-.09),P(u*.95,.26,-.09),t,c,.03,n); o.beam(P(u,0,.12),P(u*.95,.27,.09),t,c,.03,n); o.beam(P(u*.95,.27,.09),P(u*.9,.6,.13),t,c,.05,n); }
    o.beam(P(-w*.95,.6,.13),P(w*.95,.6,.13),t*1.15,c,.08,n); if(fine){ o.beam(P(-w*.9,.52,.12),P(w*.9,.52,.12),t*.7,c,.05,5); o.beam(P(-w*.9,.34,.1),P(w*.9,.34,.1),t*.7,c,.05,5); for(const u of [-.066,-.033,0,.033,.066]) o.beam(P(u,.34,.1),P(u,.6,.13),.0042,c,.05,4); for(const u of [-w,w]) o.beam(P(u,.12,-.09),P(u,.12,.11),.005,c,.03,4); }
    else { o.beam(P(-w*.9,.5,.12),P(w*.9,.5,.12),t*.7,c,.05,3); for(const u of [-.045,.045]) o.beam(P(u,.27,.09),P(u,.6,.13),.006,c,.05,3); } };
  const CH1=cast(o,()=>chair(0,0,0,true)), CH0=cast(o,()=>chair(0,0,0,false));
  // clear glass: only its edges and two streaks show
  const glass=(x,z,h,r,wine)=>{ const v=unit3([EYE[0]-x,0,EYE[2]-z]), va=Math.atan2(v[2],v[0]), y=TOP+.002, pr=[[r*.62,h*.46],[r,h*.6],[r*.98,h*.76],[r*.78,h]], K=[.34,.42,.4,.62], n=12, V=(i,k)=>{ const a=i/n*TAU, d=Math.cos(a-va), ed=Math.pow(1-Math.abs(d),2.2), st=Math.pow(Math.max(0,Math.cos(a-va-.75)),30)*1.1; return [x+Math.cos(a)*pr[k][0],y+pr[k][1],z+Math.sin(a)*pr[k][0],1,.86,.66,K[k]*(.32+ed*.95+st)]; };
    let A=[0,1,2,3].map(k=>V(0,k)); for(let i=0;i<n;i++){ const B=[0,1,2,3].map(k=>V(i+1,k)); for(let k=0;k<3;k++) o.g.push(...A[k],...A[k+1],...B[k+1],...A[k],...B[k+1],...B[k]); A=B; }
    if(wine) lathe(o,x,y,z,[[.001,h*.47],[r*.6,h*.48],[r*.93,h*.62],[.001,h*.62]],10,wine,.35); o.beam([x,y,z],[x,y+h*.46,z],.0032,[.5,.42,.32],.25,3); if(wine!==undefined) o.disc(x,y,z,r*.75,.003,[.3,.25,.2],.2,12);
    o.dot([x+Math.cos(va+.7)*r*.8,y+h*.97,z+Math.sin(va+.7)*r*.8],mul(WH,1.5),.011); o.dot([x+Math.cos(va-.5)*r,y+h*.62,z+Math.sin(va-.5)*r],mul(CH,.9),.008); };
  // one blossom: five cupped petals
  const bloom=(p,d,s,c)=>{ d=unit3(d); const u=unit3(Math.abs(d[1])>.9?[1,0,0]:[-d[2],0,d[0]]), v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]], q=o.r()*TAU, A=(a,r,h)=>p.map((x,k)=>x+(u[k]*Math.cos(a)+v[k]*Math.sin(a))*r+d[k]*h);
    for(let i=0;i<5;i++){ const a=q+i/5*TAU, w=.58, cc=mul(c,.8+o.r()*.4), n=unit3(A(a,-.5,1).map((x,k)=>x-p[k])), a0=A(a,s*.08,0), a1=A(a-w,s*.68,s*.2), a2=A(a,s*1.05,s*.36), a3=A(a+w,s*.68,s*.2); o.s.push(...a0,...n,...mul(cc,.5),.1,0,0,0,0,...a1,...n,...cc,.16,0,0,0,0,...a2,...n,...cc,.2,0,0,0,0,...a0,...n,...mul(cc,.5),.1,0,0,0,0,...a2,...n,...cc,.2,0,0,0,0,...a3,...n,...cc,.16,0,0,0,0); } o.dot(A(0,0,s*.16),mul(AM,.7),s*.34); };
  // ---- the hero table
  const hx=0, hz=0; cloth(hx,hz,22,154,8);
  for(let i=0;i<10;i++){ const a=i/10*TAU+.16, f=[Math.cos(a),Math.sin(a)], s=[-f[1],f[0]], P=(u,v)=>[hx+f[0]*v+s[0]*u,hz+f[1]*v+s[1]*u];
    const [px,pz]=P(0,.485); lathe(o,px,TOP+.002,pz,[[.001,.004],[.05,.004],[.062,.007],[.088,.013],[.09,.011],[.06,.001]],22,[.5,.44,.37],[.1,.1,.1,.34,.3,.05]);
    const [nx,nz]=P(0,.485); o.box(nx,TOP+.012,nz,.034,.007,.1,[.3,.15,.13],.16,-a+.12); o.box(nx,TOP+.018,nz,.05,.006,.022,[.5,.33,.13],.2,-a+.12); for(const [u,l] of [[-.108,.11],[.106,.12],[.12,.1]]){ const p=P(u,.485); o.box(p[0],TOP+.003,p[1],l,.003,.006,[.7,.56,.36],.25,-a); }
    glass(...P(.1,.365),.15,.03,i%3===0?[.2,.02,.03]:null); glass(...P(.045,.33),.17,.02,i%3===1?[.75,.45,.13]:null);
    put(o,CH1,hx+f[0],0,hz+f[1],a); }
  // centrepiece: a low bowl, arching blossom branches, candles among them
  lathe(o,hx,TOP,hz,[[.05,0],[.03,.02],[.03,.05],[.1,.09],[.115,.13],[.1,.13]],18,[.32,.2,.08],.12);
  const petals=[[.62,.26,.27],[.72,.5,.42],[.7,.36,.34],[.8,.64,.52]];
  for(let i=0;i<64;i++){ const a=i*GA, q=Math.sqrt((i+.5)/64), d=[Math.cos(a)*q,1.05-q*.75,Math.sin(a)*q]; bloom([hx+d[0]*.17,TOP+.11+d[1]*.12,hz+d[2]*.17],d,.036+o.r()*.018,petals[i%4]); }
  for(let i=0;i<30;i++){ const a=i*GA, q=.13+o.r()*.09, t=[hx+Math.cos(a)*q,TOP+.09+o.r()*.09,hz+Math.sin(a)*q], w=[-Math.sin(a)*.018,0,Math.cos(a)*.018], e=[t[0]+Math.cos(a)*.08,t[1]+.02-o.r()*.05,t[2]+Math.sin(a)*.08]; o.tri(add(t,w,-1),e,add(t,w,1),unit3([Math.cos(a)*.4,.9,Math.sin(a)*.4]),[.05,.085,.045],.1); }
  for(let i=0;i<9;i++){ const a=i/9*TAU+.5; let p=[hx+Math.cos(a)*.05,TOP+.14,hz+Math.sin(a)*.05], d=[Math.cos(a)*.42,1,Math.sin(a)*.42]; const L=.075+o.r()*.03; for(let k=0;k<6;k++){ d=unit3([d[0]+Math.cos(a)*.17+o.j(.3),d[1]-.13,d[2]+Math.sin(a)*.17+o.j(.3)]); const q=add(p,d,L); o.beam(p,q,.0055-.0007*k,[.09,.05,.035],.08,4); p=q; if(k>0) for(let m=0;m<2;m++) bloom([p[0]+o.j(.035),p[1]+o.j(.03),p[2]+o.j(.035)],[o.j(1),.4+o.r(),o.j(1)],.02+o.r()*.013,petals[(i+k+m)%4]); } }
  for(let i=0;i<6;i++){ const a=i/6*TAU+.3, x=hx+Math.cos(a)*.255, z=hz+Math.sin(a)*.255, h=.13+(i%2)*.075; lathe(o,x,TOP,z,[[.03,0],[.03,.006],[.007,.014],[.007,.05],[.015,.06]],8,[.42,.27,.1],.12); o.beam([x,TOP+.05,z],[x,TOP+.05+h,z],.0085,[.62,.48,.33],.3,8); flame(o,x,TOP+.055+h,z,.042); }
  for(let i=0;i<8;i++){ const a=i/8*TAU+.1, x=hx+Math.cos(a)*.345, z=hz+Math.sin(a)*.345; lathe(o,x,TOP+.002,z,[[.016,0],[.02,.028]],8,[.9,.42,.12],.8); o.dot([x,TOP+.02,z],mul(AM,.7),.05); }
  for(let i=0;i<o.n(90);i++){ const a=o.r()*TAU, q=.12+o.r()*.4; o.dot([hx+Math.cos(a)*q,TOP+.006,hz+Math.sin(a)*q],mul(lerp(PINK,CREAM,o.r()),.5),.011); }
  o.pool(hx,TOP+.006,hz,.6,AM,.4);
  // seated at it: the near chairs are still free
  const RIM=()=>lerp([1,.5,.24],[1,.74,.5],o.r()); let guests=0; const sit=(x,z,a,Rr,h,col,b)=>{ o.person(x+Math.cos(a)*Rr,0,z+Math.sin(a)*Rr,col,{h,seated:true,n:14,b}); guests++; }, stand=(x,z,v,h=1,col=CH,b=.8)=>{ o.person(x,0,z,col,{h,v,n:16,b}); guests++; };
  for(const i of [0,4,5,6,7,8,9]) sit(hx,hz,i/10*TAU+.16,.98,1,RIM(),.5);
  // ---- twelve more, with less and less detail
  const spots=[[-2.05,-2.3],[2.0,-2.5],[-4.3,-3.9],[-.35,-4.7],[3.5,-5.0],[-2.8,-6.4],[1.5,-7.1],[-5.4,-7.0],[4.5,-7.7],[-.9,-9.0],[-3.9,-9.3],[2.7,-9.7]];
  spots.forEach(([x,z],t)=>{ const nr=t<5; cloth(x,z,nr?18:13,nr?80:46,nr?5:3); o.pool(x,TOP+.006,z,.62,AM,.62); const q0=o.r()*TAU;
    for(let i=0;i<10;i++){ const a=i/10*TAU+q0; put(o,CH0,x+Math.cos(a),0,z+Math.sin(a),a); if((i*7+t*3)%10<(t%3?8:7)) sit(x,z,a,.98,1,RIM(),.42);
      o.disc(x+Math.cos(a)*.48,TOP+.002,z+Math.sin(a)*.48,.08,.006,[.5,.42,.33],.28,nr?10:6); for(const u of [-.05,.06]){ const gx=x+Math.cos(a+u*2.4)*.36, gz=z+Math.sin(a+u*2.4)*.36; if(nr) glass(gx,gz,.15,.025); else o.dot([gx,TOP+.12,gz],mul(CH,.9),.014); } }
    lathe(o,x,TOP,z,[[.05,0],[.03,.05],[.1,.11],[.001,.14]],8,[.3,.19,.08],.12);
    for(let i=0;i<(nr?34:16);i++){ const a=i*GA, m=nr?34:16, q=Math.sqrt((i+.5)/m), d=[Math.cos(a)*q,1.05-q*.7,Math.sin(a)*q]; bloom([x+d[0]*.17,TOP+.12+d[1]*.15,z+d[2]*.17],d,nr?.055:.075,petals[(i+t)%4]); }
    for(let i=0;i<o.n(110);i++){ const a=o.r()*TAU, q=o.r()*.26; o.dot([x+Math.cos(a)*q,TOP+.2+o.r()*.3*(1-q),z+Math.sin(a)*q],mul(lerp(PINK,CREAM,o.r()),.4),.013); }
    for(let i=0;i<(nr?5:4);i++){ const a=i/(nr?5:4)*TAU+t, cx=x+Math.cos(a)*.25, cz=z+Math.sin(a)*.25, h=.17+(i%2)*.07; o.beam([cx,TOP,cz],[cx,TOP+h,cz],.01,[.62,.48,.33],.3,4); flame(o,cx,TOP+h,cz,.05); } });
  // ---- guests on their feet, in twos and threes, and a few on their way across
  for(const [x,z,v] of [[1.22,-1.15,1],[1.5,-1.4,0], [-1.72,.1,0],[-2.08,-.1,1],[-1.86,-.45,0], [.42,-2.55,1],[.1,-2.8,0], [-3.5,-1.9,0],[-3.85,-1.65,1], [3.6,-2.9,1],[3.95,-3.1,0],[3.7,-3.35,0], [-2.0,-4.5,0],[-2.3,-4.7,1], [1.5,-4.9,0],[1.8,-5.15,1],[1.35,-5.3,0], [-.6,-6.7,1],[-.95,-6.9,0], [.7,-8.8,0],[1.0,-9.0,1]]) stand(x,z,v,v===1?.95:1.02,RIM(),v===1?.62:.46);
  o.walk([[-1.1,0,-1.3],[.55,0,-3.6],[.35,0,-6.0]],2,[1,.6,.36],.3,{h:1,n:16,b:.5,w:.05}); o.walk([[5.2,0,-1.2],[3.4,0,-1.25],[1.1,0,-1.45]],2,[1,.6,.36],.28,{h:1,n:16,b:.5,w:.05}); guests+=4;
  // ---- chandeliers: brass rings, curved arms, and swags of cut glass
  const B=[.42,.26,.09], ringAt=(r,y,m,f)=>{ for(let i=0;i<m;i++) f(i/m*TAU,(i+1)/m*TAU); };
  const METAL=cast(o,()=>{ lathe(o,0,.12,0,[[.02,0],[.06,.1],[.025,.24],[.05,.5],[.025,.7],[.09,1.08]],8,B,.2); for(const [r,yy,c] of [[.66,.42,14],[.4,.86,8]]){ ringAt(r,yy,22,(a,b)=>o.beam([Math.cos(a)*r,yy,Math.sin(a)*r],[Math.cos(b)*r,yy,Math.sin(b)*r],.011,B,.4,3));
    for(let i=0;i<c;i++){ const a=i/c*TAU, p=[Math.cos(a)*r,yy,Math.sin(a)*r]; o.beam(p,[p[0],yy+.1,p[2]],.011,[.8,.62,.4],.6,4); let q=[0,yy-.08,0]; for(let j=1;j<=4;j++){ const t=j/4, e=[Math.cos(a)*r*t,yy-.08-Math.sin(t*Math.PI)*.1+.08*t,Math.sin(a)*r*t]; o.beam(q,e,.007,B,.18,3); q=e; } } } });
  const chand=(x,y,z,s,k)=>{ const rT=.1*s, r1=.66*s, r2=.4*s, y1=y+.42*s, y2=y+.86*s, yT=y+1.22*s, nn=big*.0125*s+.003; o.beam([x,yT,z],[x,7,z],.012*s,B,.05,5); put(o,METAL,x,y,z,0,s);
    for(const [r,yy,c] of [[r1,y1,14],[r2,y2,8]]) for(let i=0;i<c;i++){ const a=i/c*TAU, px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r; flame(o,px,yy+.1*s,pz,.06*s); for(let j=0,m=o.n(5*k);j<m;j++) o.dot([px,yy-.03*s-j/m*.13*s,pz],mul(WH,1.1),nn); }
    const strand=(a0,ra,ya,a1,rb,yb,sag,m)=>{ m=o.n(m*k); for(let i=0;i<m;i++){ const t=(i+.5)/m, a=a0+(a1-a0)*t, r=ra+(rb-ra)*t-Math.sin(t*Math.PI)*sag*.6; o.dot([x+Math.cos(a)*r,ya+(yb-ya)*t-Math.sin(t*Math.PI)*sag,z+Math.sin(a)*r],mul(lerp([1,.86,.66],AM,o.r()*.8),(o.r()<.1?2:.24+o.r()*.36)),nn*(o.r()<.12?1.5:.95)); } };
    for(let i=0;i<34;i++){ const a=i/34*TAU; strand(a,rT,yT,a,r2,y2+.02,.09*s,16); strand(a,r2,y2,a,r1,y1+.02,.13*s,17); strand(a,r1,y1,a,.05*s,y,.05*s,24); }
    for(let i=0;i<14;i++) strand(i/14*TAU,r1,y1,(i+1)/14*TAU,r1,y1,.1*s,12); for(let i=0;i<o.n(30*k);i++) o.dot([x+o.j(.05*s),y-.02*s-o.r()*.09*s,z+o.j(.05*s)],mul(WH,1.3),nn); };
  chand(.5,1.82,-3.0,.95,1.4); chand(-2.6,2.02,-5.0,1.05,1.1); chand(2.9,2.2,-6.2,1.05,1); chand(-.3,2.3,-8.4,1.05,.8);
  // ---- the room: tall night windows, drapes, columns
  const WL=[.075,.05,.042], STONE=[.17,.125,.095], zb=-11.6, ww=.78, top=4.2;
  o.quad([-13,0,zb],[13,0,zb],[13,7,zb],[-13,7,zb],WL,.05); o.box(0,0,zb+.05,26,.55,.1,mul(WL,1.3),.04); for(const [y,h,d] of [[5.45,.1,.2],[5.55,.12,.34],[5.67,.08,.46]]) o.box(0,y,zb+d/2,26,h,d,STONE,.06);
  o.quad([-13,7,zb],[13,7,zb],[13,7,9],[-13,7,9],mul(WL,.8),.03); for(const x of [-9.2,8.4]) o.quad([x,0,zb],[x,0,9],[x,7,9],[x,7,zb],WL,.04); for(let i=0;i<6;i++) o.box(0,6.7,zb+1+i*2.6,26,.3,.3,STONE,.02);
  const arch=(x,z,w,y0,y1,f)=>{ const m=12; let a=null; for(let i=0;i<=m;i++){ const t=Math.PI*(1-i/m), p=[x+Math.cos(t)*w,y1+Math.sin(t)*w]; if(a) f(a,p); a=p; } };
  for(let i=-4;i<=4;i++){ const x=i*2.75+.55, z=zb+.02;
    const face=(w,dz,c,e0,e1)=>{ const V=(px,py)=>[px,py,z+dz,0,0,1,...c,e0+(e1-e0)*Math.min(1,py/(top+w)),0,0,0,0]; o.s.push(...V(x-w,.6),...V(x+w,.6),...V(x+w,top),...V(x-w,.6),...V(x+w,top),...V(x-w,top)); arch(x,z,w,.6,top,(a,b)=>o.s.push(...V(x,top),...V(...a),...V(...b))); };
    face(ww+.13,.02,STONE,.05,.05); face(ww,.04,[.045,.11,.24],.8,.16);
    for(const u of [-.39,0,.39]) o.box(x+u,.6,z+.06,.03,top-.6+Math.sqrt(ww*ww-u*u),.03,[.05,.035,.03],0); for(const y of [1.5,2.4,3.3,4.2]) o.box(x,y,z+.06,ww*2,.03,.03,[.05,.035,.03],0);
    // drapes, gathered at the waist
    for(const s of [-1,1]){ const n=16, W=(y)=>y>1.7?.24+.42*Math.pow((y-1.7)/3.3,1.3):.24+.1*(1.7-y), P=(u,y)=>{ const w=W(y), q=x+s*(ww+.3)-s*w*u, f=Math.cos(u*21+i)*.045; return [q,y,z+.24+f]; }; const ys=[.02,.9,1.6,1.8,2.6,3.6,4.9];
      for(let k=0;k<n;k++) for(let j=0;j<ys.length-1;j++){ const u=k/n,v=(k+1)/n, V=(a,y)=>{ const nx=Math.sin(a*21+i)*.045*21/W(y)*-s, l=Math.hypot(nx,1); return [...P(a,y),-nx/l,0,1/l,...mul([.2,.035,.045],.3+.7*(.5+.5*Math.cos(a*21+i))),.1,0,0,0,0]; }; o.s.push(...V(u,ys[j]),...V(v,ys[j]),...V(v,ys[j+1]),...V(u,ys[j]),...V(v,ys[j+1]),...V(u,ys[j+1])); }
      o.beam([x+s*(ww+.32),1.68,z+.3],[x+s*(ww+.04),1.72,z+.32],.025,[.5,.3,.1],.3,5); }
    o.box(x,4.9,z+.3,(ww+.4)*2,.16,.1,[.16,.03,.04],.1); }
  const COL=cast(o,()=>lathe(o,0,0,0,[[.3,0],[.3,.16],[.26,.2],[.27,.26],[.21,.32],[.215,.4],[.18,4.9],[.22,4.96],[.2,5.02],[.31,5.25],[.31,5.4]],14,STONE,.05,(a,i)=>[1,.75+.25*Math.cos(a*7)])), column=(x,z)=>{ put(o,COL,x,0,z); o.beam([x,2.15,z+.22],[x,2.4,z+.3],.012,[.5,.3,.1],.3,5); for(const u of [-.09,.09]) flame(o,x+u,2.42,z+.3,.06); };
  for(const z of [-10.4,-7.6,-4.8,-2.0]) for(const x of [-6.6,6.1]) column(x,z); for(let i=-4;i<4;i++) column(i*2.75+.55+1.375,zb+.35);
  for(const y of [5.4]) for(const x of [-6.6,6.1]) o.box(x,y,-6,.7,.3,12,STONE,.05);
  // moonlight through the tall windows, warm light under the chandeliers, dust in both
  for(const i of [-2,-1,0,1]){ const x=i*2.75+.55; o.cone([x-.2,5.35,zb+.3],[x+1.3,0,zb+5.4],1.25,[.4,.58,1],.56,.55); o.pool(x+1.3,.006,zb+5.4,1.3,[.3,.48,1],.4); }
  o.cone([.75,3.2,-2.9],[.2,.3,-.6],1.9,lerp(AM,CH,.5),.42,.3); o.pool(0,.005,-3,9,[1,.4,.17],.36); o.pool(0,.007,0,1.9,[1,.45,.18],.34);
  for(let i=0;i<o.n(1500);i++){ const x=(o.r()-.55)*10, z=2.5-o.r()*12, y=o.r()*3.4; o.dot([x,y,z],mul(lerp(AM,CH,o.r()),.2+o.r()*.4),.007+o.r()*.006,[x+o.j(.8),y+.3+o.r()*.4,z+o.j(.8)],-(.03+o.r()*.05)); }
  return {gain:1.5,tint:[.62,.32,.16],key:[1.0,.72,.5],lamp:{p:[hx,1.02,hz+.1],c:[2.3,1.32,.58],r:2.7},guests,cams:{main:{eye:EYE,at:[.05,.92,0],fov:36,ap:.012,far:1.72},wide:{eye:[-3.4,2.7,6.2],at:[.1,.95,-1.6],fov:38,ap:.012,far:1.35},close:{eye:[1.15,.95,2.35],at:[-.05,.6,0],fov:36,ap:.02,far:1.7}}};
};
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k);

// Atlas: an imaginary campus, and one lit way through it to an open door.
S.atlas=(o)=>{
  const ST=[.115,.12,.15], TRIM=[.2,.2,.225], SLT=[.036,.052,.084], GLASS=[.05,.09,.2], GOLD=[1,.6,.2], LAWN=[.018,.045,.042], big=o.Q<.5?1.3:1, DZ=-2.6;
  // a building: walls, a pitched roof with eaves, gables, arched windows. Local x runs along the ridge.
  const frame=(x,z,ry)=>{ const c=Math.cos(ry), s=Math.sin(ry); return (X,Y,Z)=>[x+X*c+Z*s,Y,z-X*s+Z*c]; };
  const win=(P,w,h,col,e,seg=6)=>{ // P(u,v,out) on a wall
    const face=(W,H0,H1,q,c,ee)=>{ const f=(a,b,d)=>{ const A=P(...a),B=P(...b),C=P(...d); const u=B.map((v,i)=>v-A[i]),t=C.map((v,i)=>v-A[i]); o.tri(A,B,C,unit3([u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]]),c,ee); }; f([-W,H0,q],[W,H0,q],[W,H1,q]); f([-W,H0,q],[W,H1,q],[-W,H1,q]); for(let i=0;i<seg;i++){ const a=i/seg*Math.PI,b=(i+1)/seg*Math.PI; f([0,H1,q],[Math.cos(a)*W,H1+Math.sin(a)*W*1.25,q],[Math.cos(b)*W,H1+Math.sin(b)*W*1.25,q]); } };
    face(w+.022,-.03,h,.008,TRIM,.05); face(w,0,h,.014,col,e); const b=(u0,v0,u1,v1)=>o.quad(P(u0,v0,.02),P(u1,v0,.02),P(u1,v1,.02),P(u0,v1,.02),[.05,.05,.06],0); b(-.005,0,.005,h+w*1.2); b(-w,h*.5-.004,w,h*.5+.004); b(-w,h-.004,w,h+.004); };
  const house=(x,z,w,d,h,rh,ry,{skip=0,rows=2,lit=.16,front=true,gab=true,dorm=0,chim=1}={})=>{ const F=frame(x,z,ry), W=w/2, D=d/2, ov=.07;
    const wall=(a,b,c,e)=>{ const A=F(...a),B=F(...b),C=F(...c),E=F(...e), n=unit3([-(B[2]-A[2]),0,B[0]-A[0]]), lo=[...n,...mul(ST,.42),.03,0,0,0,0], hi=[...n,...mul(ST,1.05),.05,0,0,0,0]; o.s.push(...A,...lo,...B,...lo,...C,...hi,...A,...lo,...C,...hi,...E,...hi); };
    wall([-W,0,D],[W,0,D],[W,h,D],[-W,h,D]); wall([W,0,-D],[-W,0,-D],[-W,h,-D],[W,h,-D]);
    for(const s of [-1,1]){ wall([s*W,0,D*s],[s*W,0,-D*s],[s*W,h,-D*s],[s*W,h,D*s]); const a=F(s*W,h,D),b=F(s*W,h,-D),c=F(s*W,h+rh,0); o.tri(a,b,c,unit3([F(s,0,0)[0]-x,0,F(s,0,0)[2]-z]),ST,.05);
      const y0=h-ov*rh/D; o.quad(F(-W-ov,y0,s*(D+ov)),F(W+ov,y0,s*(D+ov)),F(W+ov,h+rh+.015,0),F(-W-ov,h+rh+.015,0),SLT,.06); for(let k=1;k<7;k++){ const t=k/7, yy=y0+(h+rh+.015-y0)*t+.004, zz=s*(D+ov)*(1-t); o.beam(F(-W-ov,yy,zz),F(W+ov,yy,zz),.004,mul(SLT,.55),0,3); }
      o.beam(F(-W-ov,y0,s*(D+ov)),F(W+ov,y0,s*(D+ov)),.016,TRIM,.05,4); for(const e of [-1,1]) o.beam(F(e*(W+ov),y0,s*(D+ov)),F(e*(W+ov),h+rh+.02,0),.02,TRIM,.06,4); }
    o.beam(F(-W-ov,h+rh+.02,0),F(W+ov,h+rh+.02,0),.018,mul(TRIM,.8),.05,4);
    for(const s of [-1,1]){ const p=F(0,0,s*D); o.box(p[0],0,p[2],w+.05,.1,.05,TRIM,.03,ry); const q=F(0,h*.5,s*D); if(rows>1) o.box(q[0],h*.5-.015,q[2],w+.02,.025,.03,TRIM,.03,ry); const g=F(s*W,0,0); o.box(g[0],0,g[2],.05,.1,d+.05,TRIM,.03,ry); }
    const lt=()=>{ const l=o.r()<lit; return l?[lerp([1,.52,.18],[1,.68,.34],o.r()),.75+o.r()*.5]:[GLASS,.22+o.r()*.2]; }, rowh=(h-.14)/rows, ww=.075, m=Math.max(2,Math.round(w/.34));
    for(const s of [-1,1]) for(let r=0;r<rows;r++){ if(!front&&s>0) continue; for(let i=0;i<m;i++){ const u=(i+.5)/m*w-W; if(s>0&&Math.abs(u-skip+0)<.78&&skip) continue; const [c,e]=lt(); win((a,b,q)=>F(u+a*s,.17+r*rowh+b,s*(D+q)),ww,rowh*.5,c,e); if(i&&r===0&&!(skip&&s>0&&Math.abs(i/m*w-W-skip)<.72)){ const p=F(i/m*w-W,0,s*(D+.025)); o.box(p[0],0,p[2],.045,h*.93,.05,mul(ST,1.25),.04,ry); } } }
    if(gab) for(const s of [-1,1]){ const k=Math.max(1,Math.round(d/.42)); for(let r=0;r<rows;r++) for(let i=0;i<k;i++){ const u=(i+.5)/k*d-D, [c,e]=lt(); win((a,b,q)=>F(s*(W+q),.17+r*rowh+b,u-a*s),ww,rowh*.5,c,e); } const [c,e]=lt(); win((a,b,q)=>F(s*(W+q),h+rh*.18+b,-a*s),.055,rh*.24,c,e); }
    for(let i=0;i<dorm;i++) for(const s of [-1,1]){ const u=(i+.5)/dorm*w-W, zz=s*D*.72, y=h+rh*.2, p=F(u,0,zz); o.box(p[0],y,p[2],.17,.17,.22,ST,.05,ry); const A=F(u-.11,y+.16,s*(D*.72+.13)),B=F(u+.11,y+.16,s*(D*.72+.13)),C=F(u,y+.3,s*(D*.72+.13)),A2=F(u-.11,y+.16,s*D*.2),B2=F(u+.11,y+.16,s*D*.2),C2=F(u,y+.3,s*D*.2); o.quad(A,C,C2,A2,SLT,.08); o.quad(C,B,B2,C2,SLT,.08); o.tri(A,B,C,[0,0,1],ST,.05); const [c,e]=lt(); win((a,b,q)=>F(u+a*s,y+.03+b,s*(D*.72+.11+q)),.045,.07,c,e,5); }
    for(let i=0;i<chim;i++){ const p=F((i?-.32:.3)*w,0,-.12*d); o.box(p[0],h+rh*.4,p[2],.12,rh*.95,.12,mul(ST,1.1),.04,ry); o.box(p[0],h+rh*1.35,p[2],.15,.03,.15,TRIM,.04,ry); } };
  // the hall at the end of the way, its door open
  const hallW=2.5, hh=1.45, HZ=DZ-1.05;
  house(-.35,HZ,3.7,1.5,hh,.85,0,{rows:2,skip:.35,lit:.3,chim:2});
  // its porch: a tall gable with the doorway in it
  const px=0, pw=.62, ph=1.62, pz=DZ+.12, dw=.27, dh=.92, zi=pz-.36;
  { const t=[px,ph+.78,pz]; const L=[px-pw,0,pz], RR=[px+pw,0,pz];
    // wall around the opening
    const V=(x,y)=>[x,y,pz], seg=14, wl=mul(ST,1.15); o.quad(V(px-pw,0),V(px-dw,0),V(px-dw,dh),V(px-pw,dh),wl,.05); o.quad(V(px+dw,0),V(px+pw,0),V(px+pw,dh),V(px+dw,dh),wl,.05);
    for(let i=0;i<seg;i++){ const a=Math.PI*(1-i/seg), b=Math.PI*(1-(i+1)/seg), A=[px+Math.cos(a)*dw,dh+Math.sin(a)*dw*1.35], B=[px+Math.cos(b)*dw,dh+Math.sin(b)*dw*1.35], x0=px-pw+2*pw*i/seg, x1=px-pw+2*pw*(i+1)/seg; o.quad(V(...A),V(...B),V(x1,ph),V(x0,ph),wl,.05);
      for(const [r,q,c] of [[1.0,.03,TRIM],[1.17,.06,mul(TRIM,1.2)]]) o.beam([px+Math.cos(a)*dw*r,dh+Math.sin(a)*dw*1.35*r,pz+q],[px+Math.cos(b)*dw*r,dh+Math.sin(b)*dw*1.35*r,pz+q],.022,c,.1,5);
      // the light inside
      const wi=dw*1.6, I=(x,y)=>{ const h=Math.min(1,y/(dh+.4)), q=Math.min(1,Math.abs(x-px)/wi); return [x,y,zi,0,0,1,1,.54-.12*h-.08*q,.18-.08*h,1.9-1.1*h-.5*q,0,0,0,0]; }, X=t=>px-wi+2*wi*t/seg, Y=t=>dh+Math.sin(Math.PI*t/seg)*wi, y0=[0,.35,.75]; 
      for(let k=0;k<3;k++){ const l=y=>k<2?y0[k+1]:y; o.s.push(...I(X(i),y0[k]),...I(X(i+1),y0[k]),...I(X(i+1),l(Y(i+1))),...I(X(i),y0[k]),...I(X(i+1),l(Y(i+1))),...I(X(i),l(Y(i)))); }
      // arches receding down the hall inside
      for(const [r,q] of [[.8,.0],[.6,.004],[.44,.008]]) o.beam([px+Math.cos(a)*dw*r,.1+dh*r*.92+Math.sin(a)*dw*1.2*r,zi+.02+q],[px+Math.cos(b)*dw*r,.1+dh*r*.92+Math.sin(b)*dw*1.2*r,zi+.02+q],.009*r+.002,[.75,.3,.08],.75,4); }
    for(const s of [-1,1]) for(const r of [.8,.6,.44]) o.beam([px+s*dw*r,.09,zi+.02],[px+s*dw*r,.1+dh*r*.92,zi+.02],.009*r+.002,[.75,.3,.08],.75,4);
    for(const s of [-1,1]) o.tri(V(px+s*dw,dh),V(px+s*pw,dh),V(px+s*pw,ph),[0,0,1],wl,.05);
    for(const s of [-1,1]) { const L=[px+s*.47,.72,pz+.09]; o.box(L[0],.66,L[2],.05,.1,.05,[1,.66,.3],2); o.box(L[0],.76,L[2],.07,.02,.07,[.05,.05,.06]); o.box(L[0],.64,L[2],.06,.02,.06,[.05,.05,.06]); o.dot(L,mul(AM,.7),.13); }
    for(const s of [-1,1]){ for(const r of [1,1.17]) o.beam([px+s*dw*r,0,pz+(r>1?.06:.03)],[px+s*dw*r,dh,pz+(r>1?.06:.03)],.022,r>1?mul(TRIM,1.2):TRIM,.1,5); o.quad([px+s*dw,0,pz],[px+s*dw*1.5,0,pz-.36],[px+s*dw*1.5,dh,pz-.36],[px+s*dw,dh,pz],[1,.55,.2],.8);
      // the open leaves
      o.quad([px+s*dw,.01,pz+.04],[px+s*(dw+.17),.01,pz+.27],[px+s*(dw+.17),dh+.05,pz+.27],[px+s*dw,dh+.2,pz+.04],[.07,.035,.02],.08); for(let k=1;k<4;k++) o.beam([px+s*(dw+.17*k/4),.05,pz+.045+.23*k/4],[px+s*(dw+.17*k/4),dh,pz+.045+.23*k/4],.006,[.06,.03,.015],0,3);
      o.box(px+s*pw,0,pz+.03,.15,ph*.86,.2,mul(ST,1.3),.05); o.tri([px+s*pw-.075,ph*.86,pz+.13],[px+s*pw+.075,ph*.86,pz+.13],[px+s*pw,ph*1.02,pz+.0],[0,.5,.85],TRIM,.05); o.quad([px+s*pw,0,pz],[px+s*pw,0,pz-.6],[px+s*pw,ph,pz-.6],[px+s*pw,ph,pz],ST,.05);
      o.quad([px+s*(pw+.08),ph-.1,pz+.09],t.map((v,i)=>v+[0,.02,.09][i]),[px,ph+.8,pz-1.2],[px+s*(pw+.08),ph-.1,pz-1.2],SLT,.06); o.beam([px+s*(pw+.08),ph-.1,pz+.09],[px,ph+.81,pz+.09],.026,mul(TRIM,1.15),.08,5); }
    o.tri(V(px-pw,ph),V(px+pw,ph),[px,ph+.78,pz],[0,0,1],wl,.05);
    // a round window above
    for(let i=0;i<20;i++){ const a=i/20*TAU,b=(i+1)/20*TAU, c=[px,ph+.14,pz+.02], q=(t,r,z)=>[c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r,c[2]+z]; o.tri(c,q(a,.15,0),q(b,.15,0),[0,0,1],[1,.6,.26],.85); o.beam(q(a,.16,.01),q(b,.16,.01),.017,TRIM,.08,4); if(i%5===0||i%5===2) o.beam(c,q(a,.15,.01),.006,[.06,.06,.07],0,3); if(i%2===0) o.beam(q(a,.06,.01),q(a+TAU/10,.06,.01),.006,[.06,.06,.07],0,3); }
    for(let i=0;i<3;i++) o.box(px,0,pz+.12+.1*(2-i),dw*2+.5-i*.1,.028*(i+1),.12,mul(TRIM,.9),.05); }
  // the clock tower, beside the hall
  const tx=1.72, tz=DZ-.7, tw=.62, th=2.85; o.box(tx,0,tz,tw,th,tw,ST,.05); for(const y of [.0,1.0,1.98,2.75]) o.box(tx,y,tz,tw+.1,.07,tw+.1,TRIM,.05); for(const a of [-1,1]) for(const b of [-1,1]){ o.box(tx+a*tw/2,0,tz+b*tw/2,.13,th+.22,.13,mul(ST,1.25),.05); const c=[tx+a*tw/2,th+.5,tz+b*tw/2]; for(let k=0;k<4;k++){ const q=k*TAU/4+TAU/8,r=(k+1)*TAU/4+TAU/8; o.tri([c[0]+Math.cos(q)*.1,th+.22,c[2]+Math.sin(q)*.1],[c[0]+Math.cos(r)*.1,th+.22,c[2]+Math.sin(r)*.1],c,unit3([Math.cos((q+r)/2),.3,Math.sin((q+r)/2)]),TRIM,.05); } }
  { const s=tw/2+.05, a=[tx,th+1.5,tz], C=[[-s,-s],[s,-s],[s,s],[-s,s]]; for(let i=0;i<4;i++){ const p=C[i],q=C[(i+1)%4]; o.quad([tx+p[0],th,tz+p[1]],[tx+p[0]*.72,th+.3,tz+p[1]*.72],[tx+q[0]*.72,th+.3,tz+q[1]*.72],[tx+q[0],th,tz+q[1]],[.045,.1,.105],.07); o.tri([tx+p[0]*.72,th+.3,tz+p[1]*.72],a,[tx+q[0]*.72,th+.3,tz+q[1]*.72],unit3([(p[0]+q[0]),.2,(p[1]+q[1])]),[.045,.1,.105],.07); } o.beam(a,add(a,[0,.28,0]),.012,[.5,.34,.12],.3,5); o.dot(add(a,[0,.29,0]),mul(AM,1.2),.05);
    for(const [dx,dz] of [[0,1],[-1,0],[1,0]]){ const c=[tx+dx*(tw/2+.012),2.37,tz+dz*(tw/2+.012)], u=[dz||0,0,-dx], q=(t,r,k=0)=>[c[0]+u[0]*Math.sin(t)*r+dx*k,c[1]+Math.cos(t)*r,c[2]+u[2]*Math.sin(t)*r+dz*k]; for(let i=0;i<24;i++){ const a0=i/24*TAU,b0=(i+1)/24*TAU; o.tri(c,q(a0,.21),q(b0,.21),[dx,0,dz],[1,.8,.52],.95); o.beam(q(a0,.225,.01),q(b0,.225,.01),.02,TRIM,.1,4); if(i%2===0) o.beam(q(a0,.165,.006),q(a0,.195,.006),i%6===0?.009:.005,[.03,.03,.04],0,3); } o.beam(q(0,0,.012),q(-.95,.11,.012),.009,[.02,.02,.03],0,4); o.beam(q(0,0,.014),q(1.05,.17,.014),.006,[.02,.02,.03],0,4); }
    for(const y of [.2,1.2]) for(const [dx,dz] of [[0,1],[-1,0],[1,0]]) win((a,b,q)=>[tx+dx*(tw/2+q)+dz*a,y+b,tz+dz*(tw/2+q)-dx*a],.09,.42,y>1?[1,.6,.26]:GLASS,y>1?.8:.3); }
  // the other buildings, standing back around the courtyard
  house(-3.15,-.35,3.1,1.35,1.2,.8,Math.PI/2-.06,{dorm:3,lit:.2,chim:2}); house(3.75,.35,3.0,1.35,1.15,.78,Math.PI/2+.1,{dorm:3,lit:.2,chim:2});
  house(-4.4,-4.4,2.6,1.4,1.7,.95,.1,{rows:3,lit:.14}); house(4.6,-3.8,2.8,1.4,1.5,.9,-.12,{rows:2,lit:.16}); house(-4.3,3.5,2.3,1.3,1.0,.75,.35,{rows:1,lit:.3}); house(5.0,4.0,2.2,1.3,1.0,.75,-.3,{rows:1,lit:.3});
  for(const [x,z,w,h,r] of [[-7.4,-7.5,3,1.7,1],[-3.6,-8.4,3.4,2.0,1.1],[.6,-8.8,3.2,1.8,1.3],[4.4,-8.2,3,2.2,1],[8,-6.6,3,1.7,1.1]]) house(x,z,w,1.6,h,r,o.j(.3),{rows:3,lit:.12,gab:false,chim:1});
  // ---- the way: one smooth curve
  const K=[[1.5,8.2],[.95,5.1],[-.35,3.75],[-.85,2.35],[-.35,1.0],[.62,-.1],[.6,-1.2],[.05,-1.95],[0,DZ+.2]], way=[]; const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<K.length-1;i++) for(let k=0;k<10;k++) way.push([0,1].map(j=>cr(K[Math.max(0,i-1)][j],K[i][j],K[i+1][j],K[Math.min(K.length-1,i+2)][j],k/10))); way.push(K[K.length-1]);
  const N=way.length, side=way.map((p,i)=>{ const a=way[Math.max(0,i-1)],b=way[Math.min(N-1,i+1)],d=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...d); return [-d[1]/l,d[0]/l]; }), W3=(i,w,y)=>[way[i][0]+side[i][0]*w,y,way[i][1]+side[i][1]*w];
  const dist=(x,z)=>{ let m=9; for(const p of way) m=Math.min(m,Math.hypot(p[0]-x,p[1]-z)); return m; };
  for(let i=0;i<N-1;i++){ const g=.62+.5*i/N; o.quad(W3(i,-.13,.012),W3(i,.13,.012),W3(i+1,.13,.012),W3(i+1,-.13,.012),mul([1,.52,.15],i%2?.5:.42),g); for(const s of [-1,1]){ o.beam(W3(i,s*.145,.014),W3(i+1,s*.145,.014),.011,[1,.7,.34],1.5,4); for(const [w,k] of [[.62,.5]]){ const q=(j,ww,kk)=>[...W3(j,s*ww,.02),...GOLD,kk]; o.g.push(...q(i,.14,k),...q(i,w,0),...q(i+1,w,0),...q(i,.14,k),...q(i+1,w,0),...q(i+1,.14,k)); } } }
  o.stream(way.filter((_,i)=>i%2===0).map(([x,z])=>[x,.045,z]),1500,mul(AM,1.1),.013,.55,.1);
  // lawns: matte ground between the wet paving
  const lawn=(x,z,rx,rz)=>{ const m=30, P=(a,t)=>[x+Math.cos(a)*rx*t,.006,z+Math.sin(a)*rz*t]; for(let i=0;i<m;i++){ const a=i/m*TAU,b=(i+1)/m*TAU; o.tri([x,.006,z],P(a,1),P(b,1),[0,1,0],LAWN,.12); o.beam(P(a,1),P(b,1),.012,TRIM,.03,3); } for(let i=0;i<o.n(520*rx*rz);i++){ const q=P(o.r()*TAU,Math.sqrt(o.r())); o.dot([q[0],.02+o.r()*.02,q[2]],mul(lerp([.1,.6,.5],[.3,.8,.55],o.r()),.1+o.r()*.18),.009); } };
  lawn(-1.75,.25,.72,1.15); lawn(1.72,1.35,.95,1.3); lawn(-1.35,4.6,.8,.75);
  // paving: worn slabs, with a few puddles left open to the reflection
  { const g=.34; for(let i=-24;i<24;i++) for(let k=-31;k<24;k++){ const x=(i+.5+(k%2?.25:-.25))*g, z=(k+.5)*g, n=Math.sin(x*1.3+z*.7+2)*Math.sin(z*1.1-x*.5)+.35*Math.sin(x*4.1+z*3.3), v=o.r(); if(n>.62) continue; const w=g/2-.007, c=mul([.026,.03,.04],.6+v*.8); o.quad([x-w,.003,z+w],[x+w,.003,z+w],[x+w,.003,z-w],[x-w,.003,z-w],c,.05); } }
  // ---- trees: dark wood, leaves of light
  const tree=(x,z,h,n)=>{ const tips=[]; const grow=(p,d,l,w,k)=>{ const q=add(p,d,l); o.beam(p,q,w,[.075,.062,.06],.08,k>1?6:4); if(k<2) tips.push(q); if(!k) return; const m=k===3?5:3, a0=o.r()*TAU; for(let i=0;i<m;i++){ const a=a0+i/m*TAU+o.j(.5); grow(q,unit3([d[0]*.6+Math.cos(a)*.75,d[1]*.55+.32+o.r()*.2,d[2]*.6+Math.sin(a)*.75]),l*(k===3?.62:.68),w*.58,k-1); } }; grow([x,0,z],unit3([o.j(.1),1,o.j(.1)]),h*.36,h*.026,3);
    const c1=[.04,.42,.4], c2=[.36,.95,.66], c3=[.1,.42,.7]; for(let i=0;i<o.n(n);i++){ const t=tips[Math.floor(o.r()*tips.length)], s=h*.17, y=t[1]+o.j(s*1.25)+h*.02, lift=Math.min(1,Math.max(0,(y/h-.5)*1.7)); o.dot([t[0]+o.j(s*1.7),y,t[2]+o.j(s*1.7)],mul(lerp(lerp(c1,c3,o.r()*.5),c2,lift*o.r()),.09+Math.pow(o.r(),2.6)*.8),(.011+o.r()*.012)*big*h/1.3); }
    for(let i=0;i<o.n(n*.05);i++){ const a=o.r()*TAU,q=Math.sqrt(o.r())*h*.42; o.dot([x+Math.cos(a)*q,.022,z+Math.sin(a)*q],mul(c2,.35),.012); } for(let i=0;i<o.n(26);i++){ const t=tips[Math.floor(o.r()*tips.length)]; o.dot(t,mul(c2,.8),.014,[t[0]+o.j(.5),.03,t[2]+o.j(.5)],-(.04+o.r()*.05)); } };
  tree(-1.85,-.25,1.35,7279); tree(1.95,1.0,1.5,8119); tree(-1.75,1.0,1.0,4480); tree(1.55,2.1,1.05,4760); tree(-1.5,4.65,1.25,6440); tree(2.75,-1.75,1.1,4200); tree(-2.0,-2.0,.95,3639); tree(3.2,3.6,1.4,5040); tree(-3.3,2.5,1.2,3639);
  // ---- lamps along the way
  for(const [i,s] of [[5,-1],[16,-1],[28,1],[40,-1],[52,1]]){ const p=W3(i,s*.45,0); lathe(o,p[0],0,p[2],[[.035,0],[.03,.05],[.011,.08],[.009,.52],[.022,.55]],7,[.06,.06,.075],.05); lathe(o,p[0],.55,p[2],[[.02,0],[.034,.06],[.034,.075]],6,[1,.66,.3],2.2); lathe(o,p[0],.625,p[2],[[.045,0],[.001,.045]],6,[.05,.05,.06],.05); o.dot([p[0],.59,p[2]],mul(AM,.8),.15); o.pool(p[0],.016,p[2],.6,AM,.5); o.cone([p[0],.57,p[2]],[p[0],.02,p[2]],.34,AM,.3,.04); }
  // two visitors on the way, one at the door
  const path=[]; for(let i=0;i<N;i+=4) path.push([way[i][0],.015,way[i][1]]); const L=path.length; for(const [at,v] of [[7,0],[13,1]]){ const a=path[at],b=path[at+1]; o.person(a[0],.015,a[2],[1,.72,.4],{h:.44,to:b,speed:.22,phase:.35,v,n:20,b:1.4}); o.person(a[0]+.13,.015,a[2]+.03,[1,.72,.4],{h:.41,to:[b[0]+.13,.015,b[2]+.03],speed:.22,phase:.3,v:1-v,n:20,b:1.3}); }
  o.person(px-.1,.085,pz+.12,[1,.7,.36],{h:.46,v:0,n:10,b:.8});
  // the light that spills out of the door
  const spill=(w0,w1,l,k)=>{ const q=(x,z,kk)=>[x,.1*(1-Math.min(1,(z-pz)/.4))+.018,z,...GOLD,kk]; for(let i=0;i<20;i++){ const a=i/20*2-1,b=(i+1)/20*2-1, ka=k*(1-a*a)**1.5, kb=k*(1-b*b)**1.5; o.g.push(...q(px+a*w0,pz+.02,ka),...q(px+b*w0,pz+.02,kb),...q(px+b*w1,pz+l,0),...q(px+a*w0,pz+.02,ka),...q(px+b*w1,pz+l,0),...q(px+a*w1,pz+l,0)); } }; spill(dw,1.1,2.3,1.15);
  o.cone([px,.75,pz-.1],[px,.1,pz+1.7],.75,GOLD,.36,.24); o.dot([px,.6,pz+.03],mul(GOLD,.5),1.0); o.rise([px,.1,pz+.25],.3,90,AM,.012,1.0,.9);
  // night air: stars, a low mist, far treetops
  for(let i=0;i<o.n(520);i++){ const a=-Math.PI*o.r(), y=3+o.r()*9; o.dot([Math.cos(a)*22,y,Math.sin(a)*18-4],mul(lerp([.6,.75,1],WH,o.r()),.25+Math.pow(o.r(),4)*1.4),.03+o.r()*.03); }
  o.pool(0,.004,0,8,[.14,.3,.62],.4); o.dust(500,[9,2.4,10],[.6,.8,1],.01,.4);
  return {edge:[.4,1,1.4],gain:1.35,tint:[.08,.17,.3],key:[.5,.7,1.12],lamp:{p:[.05,.75,DZ+.95],c:[3.2,1.75,.65],r:2.3},cams:{main:{eye:[1.6,3.0,7.9],at:[.3,1.22,-1.2],fov:35,ap:.008,far:1.45},street:{eye:[1.75,1.2,6.7],at:[.15,.75,.6],fov:38,ap:.012,far:1.3},door:{eye:[-.6,.95,1.25],at:[.03,.85,-2.4],fov:36,ap:.012,far:1.14}}};
};
}
{
// The planner: a doll's-house venue, five levels. Before: everyone waits for one lift. After: the wide second stair is open. An illustration.
function venue(o,fixed){
  const Y=[.16,1.72,2.32,2.92,3.52], TOP=5.12, X0=-3.2, X1=3.2, Z0=-1.3, Z1=1.35, SL=.075, PH=.57, ZM=.5;
  const PLASTER=[.135,.098,.072], PANEL=[.1,.05,.028], OAK=[.13,.07,.035], BRASS=[.34,.2,.075], STONE=[.17,.145,.12], DARK=[.03,.026,.03], GOLD=[1,.66,.24], CREAM=[.3,.25,.19];
  const seg=(a,b,c,d,nu,nv,col)=>{ const q=(u,v)=>[0,1,2].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(d[i]*(1-u)+c[i]*u)*v); for(let i=0;i<nu;i++) for(let j=0;j<nv;j++) o.quad(q(i/nu,j/nv),q((i+1)/nu,j/nv),q((i+1)/nu,(j+1)/nv),q(i/nu,(j+1)/nv),typeof col==='function'?col(i,j):col); };
  // a floor plate: finished top, plaster below, a pale cut edge with a brass line
  const slab=(x0,x1,z0,z1,y,top,edge=true)=>{ const nx=Math.max(1,Math.round((x1-x0)/(y===Y[0]?.2:.27))), nz=Math.max(1,Math.round((z1-z0)/(y===Y[0]?.2:.27)));
    seg([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],nx,nz,top); seg([x0,y-SL,z0],[x1,y-SL,z0],[x1,y-SL,z1],[x0,y-SL,z1],Math.ceil(nx/2),Math.ceil(nz/2),PLASTER);
    seg([x0,y-SL,z1],[x1,y-SL,z1],[x1,y,z1],[x0,y,z1],nx,1,CREAM); o.quad([x1,y-SL,z1],[x1,y-SL,z0],[x1,y,z0],[x1,y,z1],CREAM); o.quad([x0,y-SL,z0],[x0,y-SL,z1],[x0,y,z1],[x0,y,z0],CREAM);
    if(edge) o.box((x0+x1)/2,y-.012,z1+.012,x1-x0,.018,.02,BRASS,.12); };
  const marble=(i,j)=>(i+j)%2?[.12,.1,.085]:[.035,.028,.03], parquet=(i,j)=>mul(OAK,.75+.5*((i*7+j*13)%5)/5), carpet=()=>[.085,.028,.03];
  const rail=(a,b,n,col=BRASS,h=.2,e=.05)=>{ o.beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.011,col,e,5); for(let i=0;i<=n;i++){ const p=lerp(a,b,i/n); o.beam(p,[p[0],p[1]+h,p[2]],.0065,col,e,3); } };
  // the shell: plinth, back wall, left wall, roof
  o.box(0,0,.02,6.9,.085,3.1,[.05,.045,.05],.02); o.box(0,.085,.02,6.66,.055,2.86,[.075,.065,.062],.02);
  slab(X0,X1,Z0,Z1,Y[0],marble);
  const H=[...Y,TOP];
  for(let f=0;f<5;f++){ const tall=f===0||f===4, y0=Y[f], y1=H[f+1], wall=(i,j)=>j===0?PANEL:PLASTER;
    seg([X0,y0,Z0],[X1,y0,Z0],[X1,y1,Z0],[X0,y1,Z0],24,tall?6:3,wall); seg([X0,y0,Z1],[X0,y0,Z0],[X0,y1,Z0],[X0,y1,Z1],10,tall?6:3,wall);
    o.box(0,y0+(tall?.27:.17),Z0+.015,X1-X0,.018,.03,BRASS,.03); o.box(0,y1-(f===4?0:SL)-.05,Z0+.025,X1-X0,.05,.05,CREAM,.02); }
  o.box(X0-.075,Y[0],.02,.1,TOP-Y[0],2.75,[.1,.085,.075],.03); o.box(0,Y[0],Z0-.075,6.5,TOP-Y[0],.1,[.06,.05,.05],.0);
  slab(X0-.1,X1+.05,Z0-.1,Z1+.05,TOP+SL,()=>[.05,.045,.05]); o.box(-.02,TOP+SL,.02,6.7,.05,2.9,CREAM,.02);
  // tall arched windows in the lobby and the hall, small lit windows between
  const glass=fixed?[.5,.27,.1]:[.2,.105,.062], ge=1.05, dark=mul(glass,.3);
  const lite=(x0,x1,y0,y1,z,k=1)=>{ const at=t=>mul(lerp(glass,dark,t),k), P=(x,y,t)=>o.s.push(x,y,z,0,0,1,...at(t),ge,0,0,0,0); P(x0,y0,0);P(x1,y0,0);P(x1,y1,1);P(x0,y0,0);P(x1,y1,1);P(x0,y1,1); };
  const arch=(x,y,w,h)=>{ const z=Z0+.012, r=w/2, c=y+h-r; lite(x-r,x+r,y,c,z); for(let k=0;k<10;k++){ const a=k/10*Math.PI,b=(k+1)/10*Math.PI; o.tri([x,c,z],[x+r*Math.cos(a),c+r*Math.sin(a),z],[x+r*Math.cos(b),c+r*Math.sin(b),z],[0,0,1],dark,ge); o.beam([x+r*Math.cos(a),c+r*Math.sin(a),z+.02],[x+r*Math.cos(b),c+r*Math.sin(b),z+.02],.022,CREAM,.05,4); }
    for(const s of [-1,1]) o.beam([x+s*r,y,z+.02],[x+s*r,c,z+.02],.022,CREAM,.05,4); o.beam([x,y,z+.015],[x,y+h,z+.015],.009,DARK,0,4); for(const q of [.36,.7]) o.beam([x-r,y+h*q,z+.015],[x+r,y+h*q,z+.015],.008,DARK,0,4); o.box(x,y-.03,z+.03,w+.1,.03,.07,CREAM,.03);
    for(const s of [-1,1]) o.box(x+s*(r+.06),y,z+.03,.09,h*.93,.05,[.13,.022,.025],.03); };
  for(const x of [-2.55,-1.6,-.65,.3]) { arch(x,Y[4]+.32,.5,1.05); arch(x,Y[0]+.34,.46,.98); } arch(2.72,Y[4]+.32,.5,1.05);
  for(let f=1;f<4;f++) for(let i=0;i<7;i++){ const x=-2.85+i*.6, w=(i*5+f*3)%4; if(w===0){ o.box(x,Y[f],Z0+.02,.24,.42,.03,[.09,.04,.02],.04); o.beam([x+.08,Y[f]+.2,Z0+.05],[x+.08,Y[f]+.23,Z0+.05],.01,BRASS,.4,4); } else { lite(x-.17,x+.17,Y[f]+.15,Y[f]+.43,Z0+.02,1.25); o.box(x,Y[f]+.15,Z0+.035,.012,.28,.012,DARK); o.box(x,Y[f]+.125,Z0+.03,.4,.025,.05,CREAM,.03); } }
  // the middle floors: a gallery along the back, rooms to the right; the left side stays open for the stair
  for(let f=1;f<4;f++){ slab(X0,-.35,Z0,-.55,Y[f],carpet); slab(-.35,X1,Z0,ZM,Y[f],carpet); rail([f===1?-2.5:X0,Y[f],-.55],[-.35,Y[f],-.55],14); rail([-.35,Y[f],ZM-.03],[X1,Y[f],ZM-.03],24); rail([-.35,Y[f],-.55],[-.35,Y[f],ZM-.03],6); }
  for(const [x,z] of [[-.35,ZM+.05],[1.42,ZM+.05],[X1-.06,ZM+.05],[X1-.06,Z1-.07]]){ o.beam([x,Y[0],z],[x,Y[4]-SL,z],.042,CREAM,.02,10); o.box(x,Y[0],z,.13,.07,.13,CREAM,.02); o.box(x,Y[4]-SL-.06,z,.13,.06,.13,CREAM,.02); }
  // framed panels on the side wall
  for(const f of [0,4]) for(const zc of [-.7,.05,.8]){ const x=X0+.012, a=Y[f]+.42, b=Y[f]+1.22; for(const [p,q] of [[[x,a,zc-.26],[x,a,zc+.26]],[[x,b,zc-.26],[x,b,zc+.26]],[[x,a,zc-.26],[x,b,zc-.26]],[[x,a,zc+.26],[x,b,zc+.26]]]) o.beam(p,q,.013,CREAM,.02,4); o.box(x+.03,(a+b)/2,zc,.04,.13,.04,[1,.7,.38],fixed?1.3:.5); }
  slab(X0,-2.5,-.55,Z1,Y[1],carpet); rail([X0,Y[1],Z1-.03],[-2.5,Y[1],Z1-.03],5);
  // the hall floor, open where the stair comes up
  slab(X0,X1,Z0,-.16,Y[4],parquet,false); slab(X0,-1.3,-.16,.56,Y[4],parquet,false); slab(-.35,X1,-.16,.56,Y[4],parquet,false); slab(X0,X1,.56,Z1,Y[4],parquet);
  rail([-1.3,Y[4],-.16],[-.35,Y[4],-.16],6); rail([-1.3,Y[4],.56],[-.35,Y[4],.56],6); rail([-1.3,Y[4],-.16],[-1.3,Y[4],.56],5);
  // stairs: treads, sides, rails
  const flight=(a,b,w,n,on)=>{ const dx=(b[0]-a[0])/n, dy=(b[1]-a[1])/n, T=on===2?[.42,.25,.09]:on?OAK:[.05,.048,.058], R=on===2?GOLD:on?BRASS:[.07,.066,.08], z=a[2];
    for(let i=0;i<n;i++){ const x=a[0]+dx*(i+.5), y=a[1]+dy*(i+1); o.box(x,y-dy-.02,z,Math.abs(dx)+.012,dy+.02,w,T,on===2?.2:.02); if(on===2) o.box(x-dx/2,y-.016,z,.016,.018,w,GOLD,1.5); }
    for(const s of [-1,1]){ const zz=z+s*(w/2+.012), p=[a[0],a[1],zz], q=[b[0],b[1],zz], S=on===2?[.5,.3,.11]:on?CREAM:[.075,.07,.085]; for(const k of [0]) o.quad([p[0],p[1]-.1,zz],[q[0],q[1]-.12,zz],[q[0],q[1]+.03,zz],[p[0],p[1]+.05,zz],S,on===2?.12:.03);
      rail(p,q,Math.round(n*.6),R,.24,on===2?.55:.06); if(on===2) o.wire([p[0],p[1]-.0,zz+s*.01],[q[0],q[1]-.0,zz+s*.01],.012,GOLD,.95); } };
  const on=fixed?2:0, A0=[-.45,Y[0],.98], A1=[-2.5,Y[1],.98], B0=[-2.5,Y[1],.2], B1=[-.35,Y[4],.2]; flight(A0,A1,.74,13,on); flight(B0,B1,.62,15,on);
  // the first stair: narrow, behind the lift
  const N=[[2.3,Y[0],-.35],[3.0,(Y[0]+Y[1])/2,-.35],[2.3,Y[1],-.75],[3.0,Y[2],-.35],[2.3,Y[3],-.75],[3.0,Y[4],-.35]];
  for(let i=0;i<5;i++){ const z=i%2?-.75:-.35; flight([N[i][0],N[i][1],z],[N[i+1][0],N[i+1][1],z],.3,8,1); }
  // the lift: a glowing glass shaft and its car
  const lx=1.62, lz=-.72, lw=.62, ICE=[.55,.78,1], car=Y[0], up=fixed?(Y[4]-Y[0])/4:.12, foot=[-.4,Y[0],.98], head=[-.35,Y[4],.2];
  for(const a of [-1,1]) for(const b of [-1,1]) o.beam([lx+a*lw/2,Y[0],lz+b*lw/2],[lx+a*lw/2,TOP,lz+b*lw/2],.016,[.3,.36,.42],.35,5);
  o.box(lx,Y[0],lz-lw/2+.02,lw,TOP-Y[0]-.02,.02,[.018,.034,.06],.6);
  for(let y=Y[0]+.52;y<TOP;y+=.52) for(const [a,b,c,d] of [[-1,1,1,1],[1,1,1,-1],[-1,1,-1,-1]]) o.wire([lx+a*lw/2,y,lz+b*lw/2],[lx+c*lw/2,y,lz+d*lw/2],.007,ICE,.45);
  const pane=(a,b,c,d,k)=>{ for(const p of [a,b,c,a,c,d]) o.g.push(...p,...ICE,k); }, z=lz+lw/2; pane([lx-lw/2,Y[0],z],[lx+lw/2,Y[0],z],[lx+lw/2,TOP,z],[lx-lw/2,TOP,z],.17); pane([lx+lw/2,Y[0],z],[lx+lw/2,Y[0],lz-lw/2],[lx+lw/2,TOP,lz-lw/2],[lx+lw/2,TOP,z],.2);
  o.as(lx,car,lz,5,Math.min(.99,up),()=>{ o.box(lx,car,lz,lw-.08,.03,lw-.08,[.3,.3,.3],.2); o.box(lx,car+.66,lz,lw-.08,.03,lw-.08,[.9,.95,1],1.6); o.box(lx,car+.03,lz-.22,lw-.1,.62,.02,[.75,.88,1],.8); }); o.beam([lx,TOP-.02,lz],[lx,TOP,lz],.008,DARK,0,4);
  for(let i=0;i<3;i++) o.person(lx-.16+i*.16,car+.03,lz+.05+(i%2)*.08,CH,{h:PH*.94,n:0,b:.7,loop:3,lift:Math.min(.99,up)*4});
  // chandelier, hanging lamps
  const cx=-.1, cz=.35, cy=TOP-.62; o.beam([cx,TOP,cz],[cx,cy+.2,cz],.01,BRASS,.2,4); const lit=fixed?2.6:.45;
  for(const [R,y,n] of [[.52,cy,16],[.32,cy+.15,10]]){ for(let k=0;k<24;k++){ const a=k/24*TAU,b=(k+1)/24*TAU; o.beam([cx+R*Math.cos(a),y,cz+R*Math.sin(a)],[cx+R*Math.cos(b),y,cz+R*Math.sin(b)],.014,BRASS,fixed?.6:.2,4); } for(let k=0;k<n;k++){ const a=k/n*TAU, p=[cx+R*Math.cos(a),y,cz+R*Math.sin(a)]; o.box(p[0],p[1]+.01,p[2],.022,.07,.022,[1,.78,.46],lit); if(k%2===0) o.beam(p,[cx,cy+.28,cz],.005,BRASS,.3,4); for(let q=0;q<o.n(fixed?16:7);q++) o.dot([p[0]+o.j(.03),y-.02-o.r()*.16*(1-q/20),p[2]+o.j(.03)],mul(CH,fixed?1:.4),.014); } }
  for(const x of [.4,2.6]){ o.beam([x,Y[1],.5],[x,1.42,.5],.006,BRASS,.1,4); o.disc(x,1.34,.5,.1,.08,[1,.72,.4],fixed?1.3:.45,14); }
  // the hall: round tables, chairs, guests
  const tb=[[-2.55,.62],[-2.1,-.72],[-1.0,-.74],[.2,-.68],[.38,.68],[1.5,.66],[2.6,.62]], y4=Y[4];
  tb.forEach(([x,z],t)=>{ o.disc(x,y4,z,.29,.235,mul(CLOTH,.24),0,20); o.disc(x,y4+.235,z,.32,.014,mul(CLOTH,.5),.05,24); o.box(x,y4+.25,z,.02,.08,.02,[1,.75,.4],fixed?2:.6); o.pool(x,y4+.255,z,.34,AM,fixed?.7:.3); if(fixed) o.rise([x,y4+.33,z],.02,14,AM,.02,.2,1);
    for(let i=0;i<7;i++){ const a=i/7*TAU+t*.7, px=x+Math.cos(a)*.44, pz=z+Math.sin(a)*.44; o.box(px,y4+.13,pz,.13,.02,.13,PANEL,.02,-a); o.box(x+Math.cos(a)*.51,y4,z+Math.sin(a)*.51,.02,.32,.13,PANEL,.03,-a); const here=(t*3+i*5)%7, g=lerp(CH,AM,o.r()); if(fixed?here!==6:here<2) o.person(px,y4,pz,g,{h:PH,seated:true,n:fixed?26:12,b:fixed?.85:.4,via:fixed&&here>=2?head:null}); } });
  if(fixed) for(const [x,z] of [[-1.75,.95],[-1.55,1.1],[-.35,1.12],[-.18,1.0],[.95,1.15],[1.1,1.02],[2.05,1.12],[2.2,.98],[-1.55,-.3],[.95,-.2],[1.1,-.1],[2.15,.05]]) o.person(x,y4,z,CH,{h:PH,n:26,b:.85,via:head});
  // people upstairs
  for(const [x,f,z] of [[.35,1,.8],[.52,1,.9],[2.5,2,.7],[-.05,3,.75],[1.2,3,.9],[1.35,3,.8]]) o.person(x,Y[f],z,CH,{h:.46,n:12,b:.5});
  // walking in step: every stretch hands over as the next one begins
  const flow=(path,gap,rate,cols,h,b,w=0,g0=gap)=>{ for(let i=1;i<path.length;i++){ const p=path[i-1], q=path[i], L=Math.hypot(...q.map((v,k)=>v-p[k])), n=Math.max(1,Math.round(L/(i===1?g0:gap))); for(let k=0;k<n;k++) o.person(p[0],p[1],p[2]+w,cols[(k+i)%cols.length],{h,to:[q[0],q[1],q[2]+w],speed:rate/n,phase:k/n,loop:1,n:20,b}); } };
  flow([[2.0,Y[0],.1],[...N[0].slice(0,2),-.35],[...N[1].slice(0,2),-.35],[3.0,N[1][1],-.75],[2.3,Y[1],-.75],[2.3,Y[1],-.35],[3.0,Y[2],-.35],[3.0,Y[2],-.75],[2.3,Y[3],-.75],[2.3,Y[3],-.35],[3.0,Y[4],-.35]],.42,.5,[CH],PH*.9,.5);
  if(fixed){ const G=[lerp(GOLD,CH,.3),CH,GOLD]; for(const [w,ph] of [[-.17,0],[.17,1]]) flow([ph?[1.75,Y[0],.95]:[2.1,Y[0],-.1],[-.4,Y[0],.98],[-2.5,Y[1],.98],[-2.82,Y[1],.6],[-2.5,Y[1],.2],[-.35,Y[4],.2],[.95-ph*.3,Y[4],.0]],.4+ph*.03,.75+ph*.05,G,PH,1.15,w*.85,.62);
    for(const [x,z] of [[1.5,-.2],[1.72,-.12],[-1.7,-.5],[-1.5,-.62],[2.62,.98],[2.8,.88]]) o.person(x,Y[0],z,CH,{h:PH,n:20,b:.6});
    o.pool(-1.5,Y[0]+.01,.5,1.7,GOLD,.5); o.pool(0,y4+.012,.4,2.6,AM,.55); o.cone([cx,cy,cz],[cx,y4,cz],1.5,CH,.36,.35); o.stream([[...A0],[...A1]].map(p=>[p[0],p[1]+.03,p[2]]),220,GOLD,.02,.5,.5); o.stream([B0,B1],220,GOLD,.02,.5,.4); }
  else { // one line, folded across the lobby
    const Q=[[1.62,-.2],[1.62,-.02],[-1.55,-.02],[-1.55,.5],[2.75,.5],[2.75,1.08],[-.1,1.08]]; let L=0; const cum=[0]; for(let i=1;i<Q.length;i++) cum.push(L+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));
    for(let i=1;i<Q.length;i++){ const [a,b]=[Q[i-1],Q[i]], w=.15, x0=Math.min(a[0],b[0])-w,x1=Math.max(a[0],b[0])+w,z0=Math.min(a[1],b[1])-w,z1=Math.max(a[1],b[1])+w, y=Y[0]+.004; seg([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],Math.ceil((x1-x0)/.5),1,[.5,.022,.016]); }
    for(let d=0;d<L;d+=.175){ let i=1; while(cum[i]<d) i++; const t=(d-cum[i-1])/(cum[i]-cum[i-1]), a=Q[i-1], b=Q[i]; o.person(a[0]+(b[0]-a[0])*t+o.j(.05),Y[0],a[1]+(b[1]-a[1])*t+o.j(.06),RE,{h:PH,n:22,b:1.7,via:foot}); }
    o.pool(.8,Y[0]+.012,.5,2.3,RE,.6);
    for(const [z,a,b] of [[.24,-1.2,2.3],[.8,.25,3.0]]) for(let x=a;x<=b;x+=.7){ o.disc(x,Y[0],z,.045,.015,BRASS,.05,10); o.beam([x,Y[0],z],[x,Y[0]+.28,z],.011,BRASS,.15,5); if(x+.7<=b) o.beam([x,Y[0]+.25,z],[x+.7,Y[0]+.25,z],.009,[.35,.03,.025],.3,4); }
    // the second stair is roped off
    for(const s of [-.36,.36]){ o.disc(-.33,Y[0],.98+s,.06,.02,BRASS,.05,12); o.beam([-.33,Y[0],.98+s],[-.33,Y[0]+.3,.98+s],.014,BRASS,.1,6); } for(let k=0;k<6;k++){ const f=t=>[-.33,Y[0]+.27-.09*Math.sin(t*Math.PI),.62+.72*t]; o.beam(f(k/6),f((k+1)/6),.013,[.4,.03,.03],.5,5); } }
  o.dust(700,[8,5.4,5],fixed?AM:RE,.016,.35);
  // bake the lamps of each room into the walls, floors and furniture (they do not shine through a floor)
  const W=fixed?1:.42, LM=[]; const add=(x,y,z,c,k,r,f,g=f)=>LM.push([x,y,z,c[0]*k,c[1]*k,c[2]*k,r*r,Y[f]-.02,H[g+1]-SL+.02]), warm=[1,.62,.32];
  for(const x of [-2.2,0,2.2]){ add(x,Y[0]+1.2,.1,fixed?warm:[1,.4,.25],fixed?.95:.3,1.7,0); add(x,y4+1.25,.2,warm,(fixed?.85:.36),1.8,4); } for(let f=1;f<4;f++) for(const x of [.2,1.4,2.7]) add(x,Y[f]+.42,.1,warm,.8*(fixed?1:.55),1.1,f); add(-1.8,2.6,.2,fixed?GOLD:[.3,.32,.5],fixed?1.3:.22,2,0,3);
  if(!fixed){ add(.6,Y[0]+.9,.6,RE,2.3,1.5,0); }
  add(lx,Y[0]+1,lz+.7,ICE,.35,1,0,4);
  const s=o.s; for(let i=0;i<s.length;i+=14){ if(s[i+3]>.9&&s[i]>X1-.01){ s[i+3]=0; s[i+5]=1; } if(s[i+9]>.45) continue; const x=s[i],y=s[i+1],z=s[i+2],nx=s[i+3],ny=s[i+4],nz=s[i+5], yy=y+ny*.03; let r=0,g=0,b=0;
    if(x>X0-.02&&z>Z0-.01&&z<Z1+.04) for(const l of LM){ if(yy<l[7]||yy>l[8]) continue; const dx=l[0]-x,dy=l[1]-y,dz=l[2]-z, q=dx*dx+dy*dy+dz*dz, k=(Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.sqrt(q+.01))*.85+.18)/(1+q/l[6]*2.6); r+=l[3]*k; g+=l[4]*k; b+=l[5]*k; }
    const m=Math.max(r,g,b,.001), e=s[i+9]; s[i+6]*=.25+.75*r/m; s[i+7]*=.25+.75*g/m; s[i+8]*=.25+.75*b/m; s[i+9]=e+m*1.5; }
  // light spilling out over the ground
  o.pool(-.3,.004,1.9,4.6,fixed?GOLD:RE,fixed?.34:.36);
  return {mirror:false,gain:1.2,tint:fixed?[.42,.27,.13]:[.42,.1,.1],key:fixed?[.75,.6,.45]:[.36,.32,.4],lamp:fixed?{p:[-1.3,3.0,2.6],c:[2.6,1.65,.75],r:3.4}:{p:[.9,1.5,2.4],c:[2.6,.5,.34],r:2.0},
    cams:{main:{eye:[3.5,4.3,12.7],at:[-.12,2.22,0],fov:33,ap:.012,far:1.96},queue:{eye:[3.0,2.6,7.4],at:[.55,1.1,.3],fov:35,ap:.02,far:1.78},top:{eye:[2.4,4.8,6.8],at:[.5,4.0,0],fov:35,ap:.02,far:1.7}}};
}
S.planner=o=>venue(o,false); S.plannerFix=o=>venue(o,true);
}
{
// The Clarke Prize Environmental Design Challenge: teams on the shore, and the valley their ideas are for. An illustration.
function valley(o,green){
  const G1=[.022,.062,.034], G2=[.05,.105,.036], ROCK=[.075,.085,.115], SNOW=[.3,.36,.44], DRY=[.075,.062,.055], DUST=[.125,.1,.082], LEAF=[.3,1,.42], LIME=[.75,1,.35], SEA=[.2,.62,1], up=(p,y)=>[p[0],p[1]+y,p[2]];
  const rim=a=>1+.07*Math.sin(a*3+.6)+.045*Math.sin(a*5+1.9)+.03*Math.sin(a*9), river=z=>.15+.85*Math.sin(z*1.15+.5)*(1-Math.max(0,z)*.12), hill=(x,z,a,b,h,w)=>h*Math.exp(-((x-a)**2+(z-b)**2)/w);
  const near=(x,z)=>z<-2.1?9:Math.abs(x-river(z));
  const ht=(x,z)=>.5+hill(x,z,-2.3,-1.5,1.25,1.7)+hill(x,z,1.7,-1.9,1.95,1.25)+hill(x,z,.1,-2.4,1.3,.9)+hill(x,z,3.6,-.4,.6,1)+.05*Math.sin(x*2.3+z)*Math.cos(z*2.1)-.3*Math.exp(-((near(x,z)/.3)**2))*Math.min(1,Math.max(0,(z+2.1)*2));
  const P=(a,t)=>{ const R=rim(a)*t, x=Math.cos(a)*R*4.7, z=Math.sin(a)*R*3.15; return [x,ht(x,z),z]; }, A=84, T=30;
  const shade=(p)=>{ const n=.5+.5*Math.sin(p[0]*7.1)*Math.cos(p[2]*6.3), wet=near(p[0],p[2]); if(wet<.2) return green?[.05,.22,.4]:[.13,.1,.085]; if(p[1]>1.9) return green?lerp(ROCK,SNOW,Math.min(1,(p[1]-1.9)*2)):lerp(DRY,ROCK,.5); if(p[1]>1.35) return green?lerp(G1,ROCK,.55):DRY; return green?lerp(G1,G2,n):lerp(DRY,DUST,n); };
  const nrm=(x,z)=>{ const e=.05, n=[ht(x-e,z)-ht(x+e,z),2*e,ht(x,z-e)-ht(x,z+e)], l=Math.hypot(...n); return n.map(v=>v/l); };
  for(let k=0;k<T;k++) for(let i=0;i<A;i++){ const a=i/A*TAU,b=(i+1)/A*TAU, u=k/T, v=(k+1)/T; for(const p of [P(a,u),P(a,v),P(b,v),P(a,u),P(b,v),P(b,u)]) o.s.push(...p,...nrm(p[0],p[2]),...shade(p),near(p[0],p[2])<.2&&green?.8:.03,0,0,0,0); }
  for(let i=0;i<A;i++){ const a=i/A*TAU,b=(i+1)/A*TAU, p=P(a,1),q=P(b,1), f=(m,s,y)=>[m[0]*s,y,m[2]*s], j=.93+.04*Math.sin(i*2.7), l=.93+.04*Math.sin((i+1)*2.7), w=[.045,.04,.046]; o.quad(p,f(p,j,p[1]*.5),f(q,l,q[1]*.5),q,mul(w,1.3),.02); o.quad(f(p,j,p[1]*.5),f(p,.97,0),f(q,.97,0),f(q,l,q[1]*.5),w,.0); }
  // water: from the hills to a fall at the front edge
  let zf=0; for(let z=3.4;z>0;z-=.02){ const x=river(z), a=Math.atan2(z/3.15,x/4.7); if(Math.hypot(x/4.7,z/3.15)<rim(a)){ zf=z; break; } }
  const way=[]; for(let i=0;i<=16;i++){ const z=-2.05+(zf+2.05)*i/16; way.push([river(z),ht(river(z),z)+.05,z]); } const lip=way[16];
  if(green){ o.stream(way,6200,mul(SEA,1.15),.026,.85,.24); o.stream(way,1200,mul(WH,.8),.016,1.15,.2); for(let i=0;i<o.n(1100);i++){ const x=lip[0]+(o.r()-.5)*.36; o.dot([x,lip[1],lip[2]+.03],mul(lerp(SEA,WH,o.r()*.5),.42),.014,[x+o.j(.05),.02,lip[2]+.16+o.r()*.06],.7+o.r()*.3); } o.rise([lip[0],.02,lip[2]+.25],.3,160,lerp(SEA,WH,.4),.035,.22,.22); }
  else o.line(way[2],way[6],60,mul(SEA,.3),.014,.05);
  // trees: dark cones with light on their edges, or bare trunks
  const spots=[]; for(let t=0;t<1500&&spots.length<(green?170:60);t++){ const a=o.r()*TAU, q=P(a,.12+.82*Math.sqrt(o.r())); if(near(q[0],q[2])<.42||q[1]>1.75||q[2]>.75&&Math.abs(q[0])<3.7||spots.some(s=>Math.hypot(s[0]-q[0],s[2]-q[2])<.21)) continue; spots.push(q); }
  spots.forEach((p,i)=>{ const h=.42+o.r()*.36;
    if(green){ const w=h*.3, c=i%13===0?AM:lerp(LEAF,LIME,o.r()*.8); o.as(...p,2,.14,()=>{ for(const [y,s] of [[.1,1],[.38,.74],[.64,.48]]) for(let k=0;k<7;k++){ const a=k/7*TAU,b=(k+1)/7*TAU,m=(a+b)/2; o.tri(up(p,h*(y+.42)),[p[0]+Math.cos(b)*w*s,p[1]+h*y,p[2]+Math.sin(b)*w*s],[p[0]+Math.cos(a)*w*s,p[1]+h*y,p[2]+Math.sin(a)*w*s],[Math.cos(m)*.85,.5,Math.sin(m)*.85],[.012,.045,.026],.05); } });
      for(let k=0;k<o.n(190);k++){ const l=Math.floor(o.r()*3), y=[.1,.38,.64][l], s=[1,.74,.48][l], t=Math.pow(o.r(),1.5), a=o.r()*TAU; o.dot([p[0]+Math.cos(a)*w*s*(1-t)*1.04,p[1]+h*(y+.42*t),p[2]+Math.sin(a)*w*s*(1-t)*1.04],mul(c,.16+Math.pow(o.r(),3)*1.1),.0135); } }
    else o.as(...p,2,.05,()=>{ o.beam(p,up(p,h*.9),.014,[.13,.11,.1],.12,5); for(let k=0;k<4;k++){ const a=k*2.2+i, y=h*(.4+k*.13); o.beam(up(p,y),[p[0]+Math.cos(a)*h*.24,p[1]+y+h*.2,p[2]+Math.sin(a)*h*.24],.007,[.13,.11,.1],.12,4); } }); });
  // on the ridge: wind turbines, or chimneys
  for(const [x,z,s] of [[-3.0,-1.5,1],[-1.75,-1.75,1.2],[2.5,-1.55,1.1],[3.6,-.55,.85]]){ const y=ht(x,z);
    if(green){ const H=1.35*s, h=[x,y+H,z+.08], R=.62*s; o.as(x,y,z,1,0,()=>{ o.beam([x,y-.05,z],[x,y+H,z],.026*s,[.42,.46,.52],.1,8); o.box(x,y+H-.035,z+.02,.09,.07,.16,[.7,.73,.78],.3);
      o.spin=[h[0],h[1],0,-.9/s]; for(let k=0;k<3;k++){ const a=k/3*TAU+s*5, t=[h[0]+Math.cos(a)*R,h[1]+Math.sin(a)*R,h[2]], n=[-Math.sin(a)*.045*s,Math.cos(a)*.045*s,0]; o.quad(h,add3(h,t,.25,n),t,add3(h,t,.25,mul(n,-.4)),[.55,.6,.66],.2); } o.spin=[0,0,0,0]; }); o.dot([h[0],h[1],h[2]+.05],mul(CO,1.6),.05); }
    else { o.disc(x,y-.1,z,.13*s,1.15*s,[.075,.06,.058],.02,14); o.disc(x,y+.9*s,z,.135*s,.07,[.6,.1,.06],.9,14); for(let i=0;i<o.n(900);i++){ const b=[x+o.j(.12),y+1.05*s,z+o.j(.12)]; o.dot(b,mul(lerp([1,.55,.35],[.55,.5,.5],o.r()),.2+o.r()*.18),.075,[b[0]+1.1+o.j(1.1),b[1]+1.1+o.r()*.9,b[2]+o.j(.9)],-(.05+o.r()*.06)); } } }
  // the teams, at tables on the shore
  const tables=[[-3.1,1.25],[-2.25,1.95],[-1.6,1.05],[1.75,1.3],[2.55,1.95],[3.2,1.0],[-3.7,.35]];
  tables.forEach(([x,z],t)=>{ const y=ht(x,z)+.02; o.disc(x,y,z,.03,.17,[.05,.05,.055],0,10); o.disc(x,y+.17,z,.25,.022,mul(CLOTH,.5),.05,26); o.pool(x,y+.2,z,.5,green?LIME:AM,.75);
    for(let i=0;i<5;i++){ const a=i/5*TAU+t; const px=x+Math.cos(a)*.4, pz=z+Math.sin(a)*.4; o.person(px,ht(px,pz),pz,lerp(CH,green?LIME:AM,.15+o.r()*.35),{h:.5,n:120,b:.95}); }
    if(!green) o.rise([x,y+.2,z],.12,60,AM,.02,.4,1.3);
    else { const g=spots[(t*23+7)%spots.length], m=[(x+g[0])/2,Math.max(y,g[1])+1.15,(z+g[2])/2], arc=[]; for(let k=0;k<=9;k++){ const s=k/9; arc.push([0,1,2].map(j=>(1-s)*(1-s)*[x,y+.22,z][j]+2*s*(1-s)*m[j]+s*s*g[j])); } o.stream(arc,330,mul(lerp(AM,LIME,.35),1.3),.02,.8,.025); } });
  // the air
  if(green){ const s=[-.55,2.0,-3.6]; for(const [R,k,c] of [[4.6,.16,AM],[2.1,.3,CH],[.8,.7,CH]]) for(let i=0;i<48;i++){ const a=i/48*TAU,b=(i+1)/48*TAU; o.g.push(...s,...c,k, s[0]+R*Math.cos(a),s[1]+R*.72*Math.sin(a),s[2],...c,0, s[0]+R*Math.cos(b),s[1]+R*.72*Math.sin(b),s[2],...c,0); }
    for(let i=0;i<o.n(5200);i++){ const p=P(o.r()*TAU,Math.sqrt(o.r())*.97); if(near(p[0],p[2])>.3&&p[1]<1.7) o.dot(up(p,.02+o.r()*.03),mul(i%14?lerp(LEAF,LIME,o.r()):i%28?CO:CH,.22+o.r()*.35),.015); }
    for(let i=0;i<9;i++){ const b=[-2.2+i*.42+o.j(.3),2.9+Math.abs(i-4)*-.1+o.r()*.5,-.6+o.j(1)]; for(let k=0;k<o.n(16);k++){ const w=(o.r()-.5)*.24; o.dot([b[0]+w,b[1]+Math.abs(w)*.5,b[2]],mul(WH,.9),.014,[b[0]+w+3.2,b[1]+Math.abs(w)*.5+.4,b[2]-.5],.05,i*.07); } }
    o.dust(900,[11,3.6,8],LIME,.022,.5); }
  else { for(let i=0;i<o.n(4200);i++){ const a=o.r()*TAU,q=Math.sqrt(o.r())*5, x=Math.cos(a)*q, z=-1.2-Math.abs(Math.sin(a))*q*.5; o.dot([x,.7+o.r()*2.2,z],mul(lerp([.9,.55,.36],[.5,.46,.48],o.r()),.03+o.r()*.045),.2,[x+.8,1.2+o.r()*1.6,z],-(.03+o.r()*.03)); } o.dust(900,[11,4,8],AM,.02,.3); }
  o.pool(0,.006,0,6.4,green?[.16,.7,.62]:[.6,.34,.2],.4);
  return {edge:green?[.45,1.9,.7]:[1.2,1,.85],gain:1.2,tint:green?[.2,.42,.42]:[.42,.3,.24],key:green?[1.7,1.5,1.15]:[2.1,1.65,1.35],lamp:green?{p:[-1.4,3.2,-2.4],c:[3.4,2.2,1.05],r:4.6}:{p:[-1.2,2.4,3.4],c:[2.6,1.15,.5],r:4.2},cams:{main:{eye:[2.8,4.1,11.4],at:[.1,1.05,0],fov:34,ap:.016,far:1.62},close:{eye:[-4.6,1.9,5.4],at:[-1.7,.85,.6],fov:35,ap:.028,far:1.35},teams:{eye:[4.9,1.75,5.8],at:[1.6,.95,.4],fov:34,ap:.03,far:1.35}}};
}
const add3=(h,t,k,n)=>h.map((x,i)=>x+(t[i]-x)*k+n[i]);
S.clarke=o=>valley(o,false); S.clarkeFix=o=>valley(o,true);
}
{
// Virtual Office: one desk at night. Before: paperwork pours down on one person. After: drafts arrive in order, and the person checks and ticks each one. An illustration.
const v3={ add:(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], x:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], n:a=>{ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; } };
const sst=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
function office(o,fix){
  const {add,sub,dot,x:cross,n:unit}=v3, S=o.s, D0=1, PX=.12;
  const vt=(p,n,c,e)=>{ const q=o.spin; S.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],e,q[0],q[1],q[2],q[3]); };
  // a smooth surface from f(u,v); round = joined around u
  const surf=(nu,nv,f,col,e=0,round=false)=>{ const P=[],N=[],C=[],W=nu+1; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const p=f(i/nu,j/nv); P.push(p); C.push(typeof col==='function'?col(i/nu,j/nv,p):col); }
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const a=round?(i+1)%nu:Math.min(nu,i+1), b=round?(i-1+nu)%nu:Math.max(0,i-1); N.push(unit(cross(sub(P[j*W+a],P[j*W+b]),sub(P[Math.min(nv,j+1)*W+i],P[Math.max(0,j-1)*W+i])))); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) for(const k of [j*W+i,j*W+i+1,(j+1)*W+i+1,j*W+i,(j+1)*W+i+1,(j+1)*W+i]) vt(P[k],N[k],C[k],e); };
  const tube=(pts,rad,col,{n=10,sub:m=5,flat=1,e=0,wr=0}={})=>{ const R=[], K=pts.length-1, cr=(q,t)=>{ const i=Math.min(K-1,Math.floor(t)), f=t-i, g=k=>q[Math.max(0,Math.min(K,k))], h=(a,b,c,d)=>.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f); return q[0].length?[0,1,2].map(k=>h(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k])):h(g(i-1),g(i),g(i+1),g(i+2)); };
    for(let s=0;s<=K*m;s++) R.push([cr(pts,s/m),cr(rad,s/m)]); const t0=unit(sub(R[1][0],R[0][0])), z=R.length-1, t1=unit(sub(R[z][0],R[z-1][0])), [a,ra]=R[0], [b,rb]=R[z];
    R.unshift([add(a,t0,-ra),ra*.05],[add(a,t0,-ra*.75),ra*.66]); R.push([add(b,t1,rb*.75),rb*.66],[add(b,t1,rb),rb*.05]);
    surf(n,R.length-1,(u,w)=>{ const i=Math.round(w*(R.length-1)), t=unit(sub(R[Math.min(R.length-1,i+1)][0],R[Math.max(0,i-1)][0])), s=unit(cross(t,Math.abs(t[1])>.92?[0,0,1]:[0,1,0])), q=cross(s,t), g=u*TAU, rr=R[i][1]*(1+wr*Math.sin(i*1.15+Math.sin(g)*2.2)+wr*.7*Math.sin(i*.6-g*2)); return add(add(R[i][0],s,Math.cos(g)*rr),q,Math.sin(g)*rr*flat); },col,e,true); };
  const lathe=(c,prof,col,n=24,e=0,ax=[0,1,0])=>{ const s=unit(cross(ax,Math.abs(ax[1])>.95?[1,0,0]:[0,1,0])), q=cross(s,ax); for(let i=0;i<prof.length-1;i++) surf(n,1,(u,w)=>{ const [r,h]=prof[i+(w>.5?1:0)]; return add(add(add(c,ax,h),s,Math.cos(u*TAU)*r),q,Math.sin(u*TAU)*r); },col,e,true); };
  const ball=(c,r,col,n=12,e=0)=>surf(n,n*.7|0,(u,w)=>[c[0]+Math.cos(u*TAU)*Math.sin(w*Math.PI)*r[0],c[1]+Math.cos(w*Math.PI)*r[1],c[2]+Math.sin(u*TAU)*Math.sin(w*Math.PI)*r[2]],col,e,true);
  const cam={eye:[-2.4,2.45,4.35],at:[.12,1.62,0],fov:34,ap:.02,far:1.48};

  // the lamp, and the shadows it throws (worked out per corner)
  const LB=[1.06,D0,-.3], LH=[.8,D0+.82,-.2], LD=unit([-.42,-1,.12]), LP=add(LH,LD,.1);
  const block=[[[PX,1.67,-.56],.15],[[PX,1.25,-.74],.24],[[PX,1.0,-.78],.26],[[PX-.3,1.14,-.5],.07],[[PX+.32,1.14,-.5],.06]];
  if(fix) block.push([[-.82,1.05,.08],.17]); else for(const [x,z,h] of [[-.93,.04,.42],[-.47,.26,.27],[1.08,.3,.3],[.52,.38,.14],[-.95,-.4,.3]]) for(let k=.08;k<h;k+=.12) block.push([[x,D0+k,z],.17]);
  const shade=(p,lo=.22)=>{ let s=1; for(const [c,r] of block){ const d=sub(p,LP), t=dot(sub(c,LP),d)/dot(d,d); if(t<=.02||t>=1) continue; const q=add(LP,d,t), l=Math.hypot(q[0]-c[0],q[1]-c[1],q[2]-c[2]); s=Math.min(s,lo+(1-lo)*sst(r*.7,r*1.45,l)); } return s; };

  // the room: wall with a window, the city outside, a shelf, a rug
  const WZ=-2.3, W0=.52, W1=2.8, H0=1.32, H1=3.25, wall=(u,v,p)=>mul([.075,.082,.1],(.35+.65*Math.exp(-((p[0]-.4)**2)/9))*shade(p,.3)*(p[1]>4?.6:1));
  for(const [a,b,c,d,n,m] of [[-9,-2.6,0,6.5,6,8],[-2.6,W0,0,6.5,34,60],[W0,W1,0,H0,16,10],[W0,W1,H1,6.5,8,8],[W1,9,0,6.5,8,12]]) surf(n,m,(u,v)=>[a+(b-a)*u,c+(d-c)*v,WZ],wall);
  o.box(0,0,WZ+.02,18,.16,.05,[.035,.035,.045]);
  const FR=[.05,.045,.045]; for(const x of [W0,(W0*2+W1)/3,(W0+W1*2)/3,W1]) o.box(x,H0,WZ+.01,x===W0||x===W1?.09:.045,H1-H0,.1,FR); for(const y of [H0-.04,H1-.03,H1-.62]) o.box((W0+W1)/2,y,WZ+(y<H0?.07:.01),W1-W0+.09+(y<H0?.12:0),y===H1-.62?.04:.07,y<H0?.24:.1,FR);
  const sky=fix?[[.012,.018,.05],[.1,.07,.095]]:[[.006,.024,.04],[.018,.085,.105]]; surf(1,6,(u,v)=>[-6+22*u,-1+9*v,-12],(u,v)=>lerp(sky[1],sky[0],Math.min(1,Math.max(0,v*9-2)/3.2)),1.6);
  for(let i=0;i<34;i++){ const L=2-Math.floor(i/12), z=-6-L*1.8, x=.2+(i%12)*(.62+L*.12)+o.j(.2), w=.34+o.r()*.34, h=[1.5,2.3,3.0][L]+o.r()*1.1-(i%4===1?.6:0), k=L*.012, c=fix?[.014+k,.015+k,.032+k]:[.006+k*.5,.018+k,.028+k]; o.quad([x-w/2,-2,z],[x+w/2,-2,z],[x+w/2,h,z],[x-w/2,h,z],c,1); if(i%5===2) o.box(x,h,z,.02,.3,.02,c,1);
    const nx=Math.max(3,Math.round(w/.085)), ny=20; for(let a=0;a<nx;a++) for(let b=0;b<ny;b++) if(o.r()<(fix?.3:.17)){ const X=x+(a+.5-nx/2)*w*.9/nx, Y=h-.12-b*.13, q=lerp([1,.62,.28],[1,.85,.62],o.r()), m=.35+o.r()*.65; o.quad([X-.02,Y,z+.02],[X+.02,Y,z+.02],[X+.02,Y+.055,z+.02],[X-.02,Y+.055,z+.02],mul(o.r()<.85?q:[.5,.85,1],m),fix?.95:.6); if(o.r()<.12) o.dot([X,Y,z+.06],mul(q,.9),.05); } }
  o.box(-1.35,2.32,WZ+.17,1.75,.045,.32,[.13,.075,.042]); let bx=-2.12; for(let i=0;i<15;i++){ const w=.055+o.r()*.055, h=.3+o.r()*.16; if(i===6){ bx+=.32; continue; } o.box(bx+w/2,2.365,WZ+.16,w*.93,h,.2,[[.11,.035,.03],[.04,.065,.085],[.13,.11,.085],[.035,.06,.045],[.12,.075,.03]][Math.floor(o.r()*5)]); bx+=w; }
  lathe([-1.33,2.365,WZ+.18],[[.05,0],[.075,.12],[.06,.12]],[.17,.09,.06],14); for(let i=0;i<11;i++){ const a=i*GA, l=.1+o.r()*.12, b=[-1.33,2.48,WZ+.18]; tube([b,add(b,[Math.cos(a)*l*.5,.13,Math.sin(a)*l*.4]),add(b,[Math.cos(a)*l,.08+o.r()*.1,Math.sin(a)*l*.7])],[.008,.022,.004],[.03,.075,.04],{n:5,sub:3,flat:.3}); }
  surf(48,5,(u,v)=>[Math.cos(u*TAU)*v*2.75+.1,.012,Math.sin(u*TAU)*v*1.9-.1],(u,v,p)=>mul(v>.85?[.12,.09,.07]:[.075,.035,.035],Math.abs(p[0])<1.5&&Math.abs(p[2])<.7?.25:1),0,true);

  // the desk
  const grain=(x,z)=>{ const w=Math.sin(z*46+Math.sin(x*2.1+z*3)*2.6)*.5+Math.sin(z*121+Math.sin(x*3.7)*1.9)*.3, k=Math.floor((z+.62)/.31); return .82+.13*w+.1*Math.sin(k*4.1)-(Math.abs((z+.62)/.31-k)<.035?.25:0); }, OAK=[.235,.118,.056];
  surf(56,60,(u,v)=>[-1.2+2.5*u,D0,-.62+1.24*v],(u,v,p)=>mul(OAK,grain(p[0],p[2])*shade(p)));
  o.box(.05,D0-.06,0,2.54,.056,1.28,mul(OAK,.8)); for(const x of [-.86,.96]){ o.box(x,.05,0,.56,.89,1.12,mul(OAK,.55)); o.box(x,0,0,.5,.06,1.0,[.02,.014,.01]); }
  o.box(.05,.3,.3,1.28,.64,.04,mul(OAK,.42)); for(const x of [-.86,.96]) o.box(x,.14,.555,.45,.7,.016,mul(OAK,.72)); o.box(.05,.38,.325,1.1,.48,.014,mul(OAK,.56));
  // the desk lamp
  const BR=[.24,.15,.06], EN=[.03,.085,.07], J=[1.2,D0+.5,-.4]; lathe(LB,[[.15,0],[.15,.02],[.12,.035],[.02,.045]],BR,28); o.beam(add(LB,[0,.04,0]),J,.013,BR,0,8); o.beam(J,add(LH,LD,-.16),.013,BR,0,8); ball(J,[.026,.026,.026],BR,10); 
  lathe(LH,[[.02,-.19],[.05,-.18],[.065,-.12],[.1,-.07],[.165,.06]],EN,28,.05,LD); lathe(LH,[[.165,.06],[.158,.06]],[1,.7,.35],28,1.1,LD); lathe(LH,[[.158,.058],[.094,-.066],[.0,-.07]],[1,.78,.46],28,fix?1.5:.9,LD); ball(add(LH,LD,.03),[.05,.05,.05],[1,.86,.62],12,fix?4.5:2.6);
  o.cone(add(LH,LD,.05),add(LH,LD,.86),.62,[1,.68,.34],fix?.62:.36,.15);
  // a mug
  const MG=[-.36,D0,-.3]; lathe(MG,[[.001,.004],[.052,.004],[.058,.02],[.058,.13],[.05,.13],[.05,.1]],[.2,.21,.2],20); lathe(add(MG,[0,.098,0]),[[.001,0],[.05,0]],[.03,.014,.008],20); tube([[-.415,1.1,-.29],[-.465,1.09,-.28],[-.46,1.045,-.28],[-.412,1.035,-.29]],[.009,.009,.009,.009],[.2,.21,.2],{n:6,sub:3});
  if(fix) o.rise(add(MG,[0,.11,0]),.025,70,CH,.017,.3,.07);

  // the person: chair, body, head, arms
  const CL=[.055,.085,.125], SK=[.4,.245,.17], HA=[.035,.02,.014], ch=[.03,.028,.032];
  surf(20,8,(u,v)=>{ const a=(u-.5)*1.5; return [PX+Math.sin(a)*.33,.72+v*.62,-.93-Math.cos(a)*.13+.06]; },ch,.02); o.box(PX,.52,-.78,.6,.08,.52,ch); o.beam([PX,.05,-.8],[PX,.52,-.8],.03,ch,0,8); for(let i=0;i<5;i++) o.beam([PX,.07,-.8],[PX+Math.cos(i*TAU/5)*.32,.03,-.8+Math.sin(i*TAU/5)*.32],.02,ch,0,6);
  const T=[[.58,-.82,.2,.15],[.75,-.82,.19,.14],[.95,-.805,.195,.135],[1.12,-.78,.225,.14],[1.25,-.755,.265,.142],[1.335,-.735,.278,.13],[1.39,-.72,.245,.112],[1.43,-.705,.17,.095],[1.465,-.688,.105,.085],[1.485,-.675,.078,.075]];
  const TT=t=>{ const x=t*(T.length-1), i=Math.min(T.length-2,Math.floor(x)); return T[i].map((q,k)=>q+(T[i+1][k]-q)*(x-i)); };
  o.as(PX,.55,-.75,8,.022,()=>{ surf(28,22,(u,v)=>{ const [y,z,w,d]=TT(v), a=u*TAU, c=Math.cos(a), s=Math.sin(a), q=Math.pow(Math.abs(c)**2.5+Math.abs(s)**2.5,-1/2.5); return [PX+c*q*w,y+.02*Math.abs(c)*(v>.5&&v<.7?-1:0),z+s*q*d]; },(u,v)=>mul(CL,.92+.12*Math.sin(v*70)),0,true);
  tube([[PX-.07,1.49,-.68],[PX-.058,1.475,-.62],[PX,1.455,-.592],[PX+.058,1.475,-.62],[PX+.07,1.49,-.68]],[.015,.018,.018,.018,.015],[.36,.35,.33],{n:8});
  });
  const HC=fix?[PX+.015,1.67,-.575]:[PX+.03,1.635,-.54], pit=fix?.42:.62, yaw=fix?.06:.22, rot=p=>{ let [x,y,z]=p; const c=Math.cos(pit),s=Math.sin(pit),a=Math.cos(yaw),b=Math.sin(yaw); [y,z]=[y*c-z*s,y*s+z*c]; [x,z]=[x*a+z*b,-x*b+z*a]; return add(HC,[x,y,z],1.13); };
  o.as(PX,.55,-.75,8,.022,()=>{ tube([[PX,1.42,-.7],[PX,1.5,-.655],rot([0,-.07,-.035])],[.066,.056,.06],mul(SK,.85),{n:12});
  const g=(a,b,s,w=1)=>Math.exp(-(a*a*w+b*b)/(s*s)), face=(u,v)=>{ const t=(u-.5)*TAU, th=t-.6*Math.sin(t), q=(v-.5)*Math.PI*2, ph=(q-.28*Math.sin(q))/2, sy=Math.sin(ph), c=Math.cos(ph), sx=Math.sin(th)*c, sz=Math.cos(th)*c, A=Math.abs(th);
    let thr=.6+(-.12-.6)*sst(.7,1.2,A); thr+=(-.62+.12)*sst(1.45,2.05,A); const hair=sst(thr-.05,thr+.07,sy+.05*Math.sin(th*3+.6)*(sz>0?1:0)); let x=sx*.108, y=sy*.152, z=sz*(sz>0?.122:.14);
    if(sy<0){ x*=1-.3*sy*sy; z*=sz>0?1-.06*sy*sy:1-.42*sy*sy; y*=1.06; } const fr=sz>0?1:0;
    z+=fr*(.036*g(sx,sy+.2,.13,1.5)+.02*g(sx,sy-.02,.12,2.4)+.008*g(sx,sy-.22,.2,.25)-.012*(g(sx-.34,sy-.03,.15)+g(sx+.34,sy-.03,.15))+.01*g(sx,sy+.52,.12,.4)+.014*g(sx,sy+.86,.2)); const k=1+hair*(.1+.025*Math.sin(th*9+sy*7)+.05*sst(.3,1,sy));
    const eye=g(Math.abs(sx)-.35,sy-.01,.045,.16), brow=g(Math.abs(sx)-.35,sy-.2,.045,.09), lip=g(sx,sy+.53,.05,.12); return {p:rot([x*k,y*k,z*k]),c:lerp(lerp(lerp(SK,HA,fr*Math.min(1,eye*.85+brow*.8)),[.3,.11,.09],fr*lip*.8),HA,hair)}; };
  surf(56,44,(u,v)=>face(u,v).p,(u,v)=>face(u,v).c,0,true); for(const s of [-1,1]) ball(rot([s*.11,-.012,-.008]),[.014,.034,.022],SK,10);
  for(const s of [-1,1]){ const c=[s*.044,.004,.128], R=.034, L=[]; for(let i=0;i<=14;i++) L.push(rot([c[0]+Math.cos(i/14*TAU)*R,c[1]+Math.sin(i/14*TAU)*R*.82,c[2]-Math.abs(s*Math.cos(i/14*TAU)*.2+.2)*.02])); for(let i=0;i<14;i++) o.beam(L[i],L[i+1],.003,[.09,.06,.03],.05,4); o.beam(rot([s*.077,.01,.118]),rot([s*.113,.012,.0]),.003,[.09,.06,.03],.05,4); } o.beam(rot([-.012,.008,.133]),rot([.012,.008,.133]),.003,[.09,.06,.03],.05,4); });
  const arm=(s,el,wr)=>{ tube([[PX+s*.17,1.345,-.735],[PX+s*.262,1.285,-.71],lerp([PX+s*.262,1.285,-.71],el,.55),el,lerp(el,wr,.5),wr],[.062,.071,.064,.052,.045,.035],CL,{n:14,sub:7,wr:.035}); const d=unit(sub(wr,el)); tube([add(wr,d,.02),add(wr,d,.036)],[.037,.037],[.36,.35,.33],{n:12,sub:1}); return d; };
  const hand=(w,d,up,tips,th)=>{ const s=unit(cross(d,up)), k=add(w,d,.1); tube([add(w,d,.03),add(w,d,.07),k],[.026,.036,.036],SK,{n:10,sub:3,flat:.6}); tips.forEach((t,i)=>{ const b=add(k,s,(i-1.5)*.018), m=add(lerp(b,t,.5),up,.016); tube([b,m,t],[.0115,.011,.008],SK,{n:7,sub:3}); }); tube([add(add(w,d,.05),s,-.03),add(lerp(add(w,d,.05),th,.5),s,-.02),th],[.014,.013,.009],SK,{n:7,sub:3}); };
  const PG=[PX+.02,D0+.006,-.2], tip=[PG[0]+.03,PG[1]+.004,PG[2]+.055];
  if(fix){ o.as(PX-.13,1.045,-.29,9,.012,()=>{ const w=[PX-.13,1.045,-.29], e=[PX-.37,1.05,-.49], d=arm(-1,e,w), a=add(tip,[-.02,.045,-.018]); hand(w,d,[0,1,0],[add(a,[.012,-.004,0]),add(a,[-.012,-.022,.006]),add(a,[-.03,-.034,.008]),add(a,[-.046,-.036,.004])],add(a,[-.006,-.006,-.022])); o.beam(tip,add(tip,[-.075,.17,-.085]),.0065,[.02,.02,.03],0,8); o.beam(tip,add(tip,[-.009,.02,-.01]),.004,[.6,.42,.16],.1,6); });
    const w2=[PX+.27,1.04,-.3], d2=arm(1,[PX+.4,1.05,-.52],w2); hand(w2,d2,[0,1,0],[0,1,2,3].map(i=>[PG[0]+.2-i*.012,1.018,-.165+i*.024-.03]),[PG[0]+.17,1.018,-.25]); }
  else { const w=[PX+.235,1.52,-.42], d=arm(1,[PX+.36,1.06,-.33],w); hand(w,unit([-.45,.85,-.1]),unit([.5,.2,.6]),[0,1,2,3].map(i=>rot([.085-i*.022,.09+i*.012,.1+i*.006])),rot([.125,-.02,.05]));
    const w2=[PX-.12,1.05,-.25], d2=arm(-1,[PX-.36,1.05,-.46],w2); hand(w2,d2,[0,1,0],[0,1,2,3].map(i=>[PG[0]-.02+i*.012,1.02,-.17+i*.024-.04]),[PG[0]+.0,1.02,-.28]); }

  // a sheet: bent along its width or length, text on the faces that show
  const INK=[.05,.06,.09], WARM=[.44,.415,.37], COLD=[.33,.42,.45];
  const sheet=(c,ax,ay,{w=.31,h=.42,bend=0,tall=false,col=WARM,e=.02,back=null,gk=.75,both=false,rows=6,strips=6,tick=0}={})=>{ if(tall) [ax,ay]=[ay,ax.map(x=>-x)]; const N=cross(ax,ay), A=(tall?h:w)/2, B=(tall?w:h)/2, k=bend||1e-4;
    const at=(u,v,l)=>{ const t=k*u, n=add(mul(N,Math.cos(t)),ax,-Math.sin(t)); return [add(add(add(add(c,ax,Math.sin(t)/k*A),N,(1-Math.cos(t))/k*A),ay,v*B),n,l),n]; };
    const glow=n=>back?e+gk*Math.pow(Math.abs(dot(n,back)),2):e, q=(u0,v0,u1,v1,l,cc,ee)=>{ const P=[at(u0,v0,l),at(u1,v0,l),at(u1,v1,l),at(u0,v1,l)]; for(const i of [0,1,2,0,2,3]) vt(P[i][0],P[i][1],cc,ee??glow(P[i][1])); };
    for(let i=0;i<strips;i++) q(-1+i*2/strips,-1,-1+(i+1)*2/strips,1,0,col);
    // (s,t): across and up the page as you read it
    const bar=(s0,s1,t0,t1,cc,ee,l)=>{ const n=tall?1:Math.max(1,Math.ceil((s1-s0)/2*strips)); for(let i=0;i<n;i++){ const a=s0+(s1-s0)*i/n, b=s0+(s1-s0)*(i+1)/n; tall?q(t0,-b,t1,-a,l,cc,ee):q(a,t0,b,t1,l,cc,ee); } };
    for(const l of both?[.004,-.004]:[.003]){ bar(-.74,-.05,.7,.8,mul(INK,.7),0,l); for(let r=0;r<rows;r++){ const t=.5-r*1.12/rows; bar(-.74,-.74+1.48*(r%3===2?.45+.3*o.r():.86+.14*o.r()),t-.028,t+.028,INK,0,l); } }
    if(tick){ const P=(s,t)=>at(s,t,.006)[0]; const a=P(.3,-.68),b=P(.46,-.84),d=P(.8,-.44); o.beam(a,b,.0105,[.025,.36,.1],.55,6); o.beam(b,tick<1?lerp(b,d,tick):d,.0105,[.025,.36,.1],.55,6); } };
  const lie=(x,y,z,a,q={})=>sheet([x,y,z],[Math.cos(a),0,-Math.sin(a)],[-Math.sin(a),0,-Math.cos(a)],{strips:3,...q});
  const pile=(x,y,z,n,lean,col=WARM)=>{ const a0=o.r()*6, th=.0098; let X=x,Z=z; for(let i=0;i<n;i++){ const j=lean?o.j(.12):0, a=(lean?o.j(.5)+Math.sin(i*.22+a0)*.12:0), c=mul(col,(i%2?.62:.85)+(lean?o.r()*.15:0)); X+=lean*.0036*Math.cos(a0)*(1+i*.05); Z+=lean*.003*Math.sin(a0); o.box(X+j*.2,y+i*th,Z+o.j(lean*.02),.31,th*.86,.42,c,0,a); if(i===n-1) lie(X+j*.2,y+n*th+.003,Z,a,{col}); } return y+n*th; };

  if(fix){
    // drafts come in on one curve and land in one stack
    const top=pile(-.82,D0,.08,16,0), K=[[3.2,2.7,-1.7],[2.1,2.95,-1.3],[.9,2.9,-.8],[-.2,2.6,-.35],[-.88,2.1,.0],[-1.08,1.58,.1],[-.82,top+.07,.08]];
    const path=t=>{ const x=t*(K.length-1), i=Math.min(K.length-2,Math.floor(x)), f=x-i, G=k=>K[Math.max(0,Math.min(K.length-1,k))]; return [0,1,2].map(k=>{ const a=G(i-1)[k],b=G(i)[k],c=G(i+1)[k],d=G(i+2)[k]; return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f); }); };
    const draft=i=>()=>{ const t=.02+i/11*.97, p=path(t), d=unit(sub(path(t+.01),path(t-.01))), l=sst(.7,.97,t), see=unit(add(unit(sub(cam.eye,p)),[.1*Math.sin(i*2.1),.75,.1*Math.cos(i*1.7)])); const nn=unit(lerp(see,[0,1,0],l)), h=unit(lerp(mul(d,-1),[0,0,-1],l)), up=unit(sub(h,mul(nn,dot(h,nn)))), ax=cross(up,nn); sheet(p,ax,up,{bend:(.75+.2*Math.sin(i*1.3))*(1-l)+.1,tall:true,both:true,e:.05+.14*(1-l),rows:5}); }; for(let i=0;i<12;i++) o.morph(...path(.02+i/11*.97),10,draft(i),draft(Math.min(11,i+1)));
    const L=[]; for(let i=0;i<=22;i++) L.push(path(i/22)); o.stream(L,420,mul(CH,.4),.007,.4,.2); 
    // the page being checked, and the ones already ticked
    lie(PG[0],PG[1],PG[2],Math.PI,{rows:6}); { const a=[tip[0]+.075,tip[1],tip[2]-.03], b=[tip[0]+.04,tip[1],tip[2]+.03]; o.beam(a,b,.006,[.025,.36,.1],.55,6); o.beam(b,tip,.006,[.025,.36,.1],.55,6); }
    for(let i=0;i<5;i++){ const a=(2-i)*.27, R=.62; lie(.74-Math.sin(a)*R,D0+.006+i*.006,.88-Math.cos(a)*R,a,{tick:1,bend:.06}); }
  } else {
    for(const [x,z,n] of [[-.93,.04,44],[-.47,.26,28],[1.08,.3,32],[.52,.38,14],[-.95,-.4,30]]) pile(x,D0,z,n,1); for(const [x,z,n] of [[-1.6,.5,50],[-1.15,1.05,24],[.9,1.0,30],[1.75,.2,58],[.1,.95,12]]) pile(x,.012,z,n,1.2,COLD);
    lie(PG[0],PG[1],PG[2],Math.PI+.1); for(let i=0;i<16;i++) lie(-1.2+o.r()*2.3,D0+.004+i*.0012,.05+o.r()*.45,o.r()*6,{bend:.25,e:.01}); for(let i=0;i<16;i++) lie(-2.2+o.r()*4.4,.02+i*.001,.75+o.r()*.9,o.r()*6,{bend:.3,col:COLD});
    // the funnel
    const E=cam.eye, clear=[[PX,1.66,-.55,.36],[PX,1.3,-.6,.36],[LH[0],LH[1],LH[2],.3]], blocked=p=>clear.some(([x,y,z,r])=>{ const d=sub([x,y,z],E), l=Math.hypot(...d), f=mul(d,1/l), t=dot(sub(p,E),f), q=add(E,f,t); return t<l+.12&&Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<r; }), up=unit([.3,.55,-.8]);
    for(let i=0,k=0;k<138&&i<600;i++){ const t=(i*.61803)%1, a=t*TAU*3.1+(i%2)*Math.PI+o.j(.42), R=.07+1.75*Math.pow(t,1.12)+o.j(.05+t*.2)+(i%11===0?.5*t+.15:0), p=[-.68+t*.95+Math.cos(a)*R,1.45+t*2.25+o.j(.2),.06-t*.5+Math.sin(a)*R*.75]; if(blocked(p)||p[2]<WZ+.3) continue; k++;
      const near=sst(-.7,1.1,p[2]+Math.sin(a)*.3), W=.24+o.r()*.08; const tan=[-Math.sin(a),-.35,Math.cos(a)], ax=unit(add(tan,[o.j(1.5),o.j(1.5),o.j(1.5)])); let ay=[o.j(1.6),1,o.j(1.6)]; ay=unit(sub(ay,mul(ax,dot(ax,ay)))); o.spin=[p[0]+o.j(.12),p[1]+o.j(.12),0,(o.r()<.5?-1:1)*(.35+o.r()*.6)]; const opt={w:W,h:W*1.36,bend:.5+o.r()*1.1,tall:o.r()<.5,col:mul(lerp(COLD,WARM,o.r()*.35*(1-t)),1-.62*near),e:.02,gk:1.05-.9*near,back:up,both:true,rows:4}; o.as(...p,3,.05+.05*o.r(),()=>sheet(p,ax,ay,opt)); }
    o.spin=[0,0,0,0];
    for(let i=0;i<o.n(5200);i++){ const t=o.r(), a=t*TAU*3.2+o.j(2), R=.1+1.85*Math.pow(t,1.12)+o.j(.4), q=u=>[-.66+t*.95+Math.cos(u)*R,1.2+t*2.5,.06-t*.5+Math.sin(u)*R*.75]; const A=q(a), B=q(a+.5); B[1]-=.25; if(blocked(A)||blocked(B)) continue; o.dot(A,mul(lerp(TE,WH,o.r()*.7),.12+o.r()*.3),.012,B,-(.15+o.r()*.2)); }
    o.cone([.5,5.4,-1.2],[-.55,1.05,.1],1.0,[.25,.8,.85],.36,1.5);
    // three pages close to the lens, out of focus: soft edges, blurred text
    const f=unit(sub(cam.at,E)), r=unit(cross(f,[0,1,0])), u=cross(r,f);
    for(const [d,x,y,s,a,b] of [[2.0,.82,.5,.34,.5,.4],[1.7,.2,-.47,.3,-.35,.5],[2.3,1.0,-.52,.36,.9,.36]]){ const c=add(add(add(E,f,d),r,x),u,y), X=add(mul(r,Math.cos(a)),u,Math.sin(a)), Y=add(mul(u,Math.cos(a)*.8),add(mul(r,-Math.sin(a)*.8),f,.5)), hx=s*.36, hy=s*.5, sf=.055, P=(i,j)=>add(add(add(c,X,i),Y,j),f,-.12*i*i/hx), col=(i,j)=>{ let k=.75+.25*j/hy; const m=j/hy; for(let q=0;q<5;q++) k*=1-.5*Math.exp(-(((m-.62+q*.3)/.085)**2))*sst(.95,.6,Math.abs(i/hx)); return mul([.2,.34,.37],k*b*1.5); };
      o.as(...c,1,0,()=>surf(8,30,(p,q)=>P((p*2-1)*hx,(q*2-1)*hy),(p,q)=>col((p*2-1)*hx,(q*2-1)*hy),.75));
      const ed=[]; for(let i=0;i<=8;i++) ed.push([-1+i/4,-1,0,-1]); for(let i=0;i<=30;i++) ed.push([1,-1+i/15,1,0]); for(let i=8;i>=0;i--) ed.push([-1+i/4,1,0,1]); for(let i=30;i>=0;i--) ed.push([-1,-1+i/15,-1,0]); 
      for(let i=0;i<ed.length;i++){ const A=ed[i], B=ed[(i+1)%ed.length], I=e=>P(e[0]*hx,e[1]*hy), O=e=>P(e[0]*hx+e[2]*sf,e[1]*hy+e[3]*sf), ca=mul(col(A[0]*hx,A[1]*hy),.8), cb=mul(col(B[0]*hx,B[1]*hy),.8); for(const [p,cc,k] of [[I(A),ca,1],[I(B),cb,1],[O(B),cb,0],[I(A),ca,1],[O(B),cb,0],[O(A),ca,0]]) o.g.push(...p,...cc,k); } }
  }
  o.dust(260,[6,4,3.4],fix?CH:TE,.01,.35);
  return {gather:[-.82,1.25,.08],gain:1,tint:fix?[.19,.12,.07]:[.045,.165,.2],key:fix?[.62,.5,.42]:[.3,.62,.72],lamp:fix?{p:LP,c:[3.3,1.95,.95],r:2.15}:{p:LP,c:[2.1,1.2,.6],r:1.15},cams:{main:cam,close:{eye:[-.36,2.2,2.85],at:[.6,1.27,-.05],fov:34,ap:.02,far:1.36,x:.42}}};
}
S.office=o=>office(o,false); S.officeFix=o=>office(o,true);
}
{
// Pricing: a balloon with twenty gores, one for each learner. Fifteen lit gores hang under the break-even line; twenty clear it. An illustration.
function balloon(o,full){
  const G=20, DARK=5, R=.9, L=3, y0=full?L+.32:.5, START=-.27, C0=.62, big=o.Q<.5?1.35:1, GOLD=[1,.62,.24], ROSE=[1,.3,.2], sm=(a,b,x)=>{ x=Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
  // the shape: round on top, then straight sides down to the mouth
  const TH=2.24, sT=Math.sin(TH), cT=Math.cos(TH), LEN=.9, prof=t=>{ const k=t*(TH+LEN); if(k<TH) return [Math.sin(k),.9*Math.cos(k)]; const q=k-TH; return [sT+cT*q,.9*cT-.9*sT*q]; }, low=prof(1), MY=C0, top=MY-low[1]*R, mouth=low[0]*R;
  const skin=(cx,cy,cz,s,i,u,t,slackOn)=>{ const f=START+(i+u)/G*TAU, [r,y]=prof(t), puff=Math.pow(Math.sin(Math.PI*u),.8), w=Math.min(1,r*1.1); let q=r*R, yy=top+y*R;
    if(slackOn&&i<DARK){ const sl=Math.pow(Math.sin(Math.PI*(i+u)/DARK),.7)*sm(0,.25,t)*(1-.6*sm(.8,1,t)); q*=1-.13*sl; q-=R*w*puff*(.05+.016*Math.sin(t*31+i*2.1+u*5)+.012*Math.sin(t*17-u*9+i)); yy-=.05*sl; } else q+=R*.062*w*puff*(1-.5*sm(.85,1,t));
    return [cx+Math.cos(f)*q*s,cy+yy*s,cz+Math.sin(f)*q*s]; };
  const cloth=(cx,cy,cz,s,nu,nt,k,slackOn)=>{ for(let i=0;i<G;i++){ const dark=slackOn&&i<DARK, V=[];
      for(let b=0;b<=nt;b++) for(let a=0;a<=nu;a++){ const u=nu>4?[0,.035,.1,.26,.5,.74,.9,.965,1][a]:a/nu, t=.004+.996*b/nt, e=.004, u1=Math.max(0,u-e),u2=Math.min(1,u+e),t1=Math.max(.001,t-e),t2=Math.min(1,t+e), p=skin(cx,cy,cz,s,i,u,t,slackOn), d=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]], A=d(skin(cx,cy,cz,s,i,u2,t,slackOn),skin(cx,cy,cz,s,i,u1,t,slackOn)), B=d(skin(cx,cy,cz,s,i,u,t2,slackOn),skin(cx,cy,cz,s,i,u,t1,slackOn));
        let n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
        const edge=Math.min(u,1-u), seam=nu>4?(edge<.01?.05:.42+.58*sm(.02,.34,edge)):.3+.7*sm(0,.2,edge), heat=(.1+.9*Math.pow(t,1.55))*(1-.25*sm(.9,1,t))*(.86+.24*n[0]*(n[0]*Math.cos(START+(i+u)/G*TAU)<0?-1:1)); let c;
        if(dark) c=mul([.05,.042,.095],.25+.75*seam); else c=mul(lerp(i%2?[.84,.17,.045]:[.92,.29,.06],[1,.6,.2],heat*heat*.55),heat*seam*k); V.push([p,n,c]); }
      for(let b=0;b<nt;b++) for(let a=0;a<nu;a++){ const m=b*(nu+1)+a; for(const q of [m,m+nu+1,m+nu+2,m,m+nu+2,m+1]){ const v=V[q]; o.s.push(...v[0],...v[1],...v[2],dark?.12:.8,0,0,s===1?1:0,0); } } } };
  cloth(0,y0,0,1,8,28,full?1.2:.85,!full);
  // mouth, ropes, burner
  o.spin=[0,0,1,0]; // it rides up between the two pictures
  const at=(a,r,y)=>[Math.cos(a)*r,y0+y,Math.sin(a)*r], BW=.27, BD=.2, BH=.25, rim=a=>{ const c=Math.cos(a), s=Math.sin(a), k=Math.pow(Math.pow(Math.abs(c),4)+Math.pow(Math.abs(s),4),-.25); return [c*k*BW,s*k*BD]; };
  for(let i=0;i<20;i++) o.beam(at(i/20*TAU,mouth,MY),at((i+1)/20*TAU,mouth,MY),.009,[.09,.04,.02],.1,5);
  for(let i=0;i<12;i++){ const a=(i+.5)/12*TAU, q=rim(a); o.beam(at(a,mouth,MY),[q[0],y0+BH,q[1]],.0035,[.2,.14,.09],.12,4); }
  for(const a of [.7,2.44,3.84,5.58]){ const q=rim(a); o.beam([q[0],y0+BH,q[1]],[q[0]*.45,y0+.51,q[1]*.45],.007,[.1,.09,.09],.05,5); } o.disc(0,y0+.5,0,.07,.022,[.12,.11,.11],.05,16);
  // wicker: over and under, row by row
  const M=72, N=15; for(let j=0;j<N;j++) for(let i=0;i<M;i++){ const a=i/M*TAU,b=(i+1)/M*TAU, y1=y0+BH*j/N, y2=y0+BH*(j+1)/N, on=(i+j)%2, g=j=>.86+.14*j/N, k=on?1.02:.99, p=rim(a), q=rim(b); o.quad([p[0]*g(j)*k,y1,p[1]*g(j)*k],[q[0]*g(j)*k,y1,q[1]*g(j)*k],[q[0]*g(j+1)*k,y2,q[1]*g(j+1)*k],[p[0]*g(j+1)*k,y2,p[1]*g(j+1)*k],on?[.27,.15,.066]:[.13,.068,.03],.06); }
  for(const [y,w,c] of [[BH,.016,[.16,.07,.035]],[.01,.012,[.09,.045,.025]]]) for(let i=0;i<32;i++){ const p=rim(i/32*TAU), q=rim((i+1)/32*TAU), g=y>.1?1:.87; o.beam([p[0]*g,y0+y,p[1]*g],[q[0]*g,y0+y,q[1]*g],w,c,.06,6); }
  for(const [x,z,h] of [[-.17,.05,.42],[-.055,.1,.4],[.07,.08,.43],[.18,.03,.4]]) o.person(x,y0+.02,z,CH,{h,n:10,b:.7,v:0,loop:2});
  o.spin=[0,0,0,0];
  // soft glow cards that face the eye
  const puff=(x,y,z,rx,ry,col,k,n=18)=>{ for(let i=0;i<n;i++){ const a=i/n*TAU,b=(i+1)/n*TAU; o.g.push(x,y,z,...col,k, x+rx*Math.cos(a),y+ry*Math.sin(a),z,...col,0, x+rx*Math.cos(b),y+ry*Math.sin(b),z,...col,0); } };
  const fl=full?1:.72; puff(0,y0+.63,.02,.034,.13*fl,[1,.8,.45],1.7); puff(0,y0+.6,.02,.018,.07,[.6,.75,1],1.2); puff(0,y0+.62,.03,.34,.34,AM,.55);
  for(let i=0;i<o.n(260);i++) o.dot([o.j(.03),y0+.53,o.j(.03)],mul(lerp(AM,CH,o.r()),.8),.016,[o.j(.05),y0+.53+(.15+o.r()*.22)*fl,o.j(.05)],-(.9+o.r()));
  // the break-even line, inside a thin sheet of cloud
  const strip=(h,col,k,x0,x1,z)=>{ const S=24, f=i=>{ const t=i/S; return Math.min(1,Math.sin(Math.PI*t)*1.7); }; for(let i=0;i<S;i++){ const a=x0+(x1-x0)*i/S,b=x0+(x1-x0)*(i+1)/S, p=k*f(i), q=k*f(i+1); for(const s of [-h,h]) o.g.push(a,L,z,...col,p, b,L,z,...col,q, b,L+s,z,...col,0, a,L,z,...col,p, b,L+s,z,...col,0, a,L+s,z,...col,0); } };
  strip(.024,[1,.15,.09],full?2.1:1.8,-4.6,6,.0); strip(.12,RE,.62,-4.8,6.2,0); strip(.5,RE,.26,-5,6.5,0);
  const lit=full?[1,.6,.36]:[.5,.3,.6], under=full?[.7,.14,.1]:[.45,.1,.24], fade=x=>sm(-5.2,-1.6,x);
  for(let i=0;i<46;i++){ const x=-4.6+i*.27+o.j(.3), z=-4.5+o.r()*5.4, W=.5+o.r()*.6, hh=.1+o.r()*.16, f=Math.sqrt(fade(x));
    puff(x,L-.03,z,W*1.7,.2,under,(full?.3:.36)*f,18); puff(x+o.j(.4),L-.12,z,W,.13+o.r()*.12,under,.2*f,16);
    for(let k=0;k<9;k++){ const u=o.r()*2-1, d=Math.sqrt(1-u*u), a=.14+o.r()*.2; puff(x+u*W*.8,L+.03+d*hh*o.r(),z+.02*k,a*1.7,a*(.5+.3*d),lit,(full?.215:.23)*f,14); } }
  // fine mist in the cloud
  for(let i=0;i<o.n(13000);i++){ const x=-4.8+o.r()*12.3, z=-4.5+o.r()*5, y=o.j(.16)+.03; o.dot([x,L+y,z],mul(y>.02?lit:under,(.05+o.r()*.09)*fade(x)),.02*big,[x+.35,L+y,z],-(.02+o.r()*.04)); }
  // dawn: far hills over still water, and the sky behind them
  const sun=[3.4,1.9,-15]; if(full){ puff(sun[0],sun[1],sun[2],17,8,[1,.46,.2],.6,40); puff(sun[0],sun[1],sun[2],7,4,GOLD,.68,40); puff(sun[0],sun[1],sun[2],1.5,1.3,CH,.9,30); } else { puff(sun[0],sun[1],sun[2],16,6,[.5,.2,.62],.42,40); puff(sun[0],sun[1]-.3,sun[2],7,2.4,[.9,.3,.4],.4,40); }
  [[-13.5,1.9,.5,0],[-11.5,1.35,.8,2.3],[-9.5,.8,1.2,5.1]].forEach(([z,h,f,s],k)=>{ const H=x=>h*(.55+.28*Math.sin(x*f+s)+.17*Math.sin(x*f*2.3+s*2)+.04*Math.sin(x*f*6.1)+.012*Math.sin(x*17+s)), c=lerp(full?[.17,.085,.085]:[.07,.048,.125],[.011,.011,.024],k/2.4), low=lerp(c,full?[.3,.15,.09]:[.12,.06,.16],.45*(1-k*.3)), S=140, ed=x=>1-sm(17,24,Math.abs(x)); // mist pools at the foot
    for(let i=0;i<S;i++){ const a=-24+i*48/S,b=a+48/S, A=H(a)*ed(a)+.01,B=H(b)*ed(b)+.01, v=(x,y,c)=>o.s.push(x,y,z,0,0,1,...c,.5,0,0,0,0); v(a,0,low);v(b,0,low);v(b,B,c);v(a,0,low);v(b,B,c);v(a,A,c);
      const d=mul(low,.34), e=mul(c,.16); v(a,0,d);v(b,0,d);v(b,-B*.8,e);v(a,0,d);v(b,-B*.8,e);v(a,-A*.8,e); } });
  // on the water: the balloon's light and the sun's
  puff(0,-y0-.7,0,.4,1.3,AM,full?.4:.34); puff(sun[0]*.7,-1.2,-9,full?1.6:2.4,2.6,full?GOLD:[.7,.25,.5],full?.5:.28);
  for(let i=0;i<90;i++){ const d=o.r(), z=-8.6+d*6.5, w=.1+o.r()*.35; puff(sun[0]*(-z/12)+o.j(.5+d*1.1),.012,z,w,.006+.008*d,full?GOLD:[.8,.4,.7],.5+o.r()*.45,8); }
  // two more, a long way off
  for(const [x,y,z,s] of [[3.7,3.75,-7,.34],[-3.5,4.4,-9,.3]]) o.as(x,y,z,6,.3,()=>{ cloth(x,y,z,s,2,9,full?.34:.2,false); o.box(x,y+.05*s,z,.36*s,.24*s,.3*s,[.05,.03,.02],.05); });
  o.dust(full?170:260,[11,6,7],full?GOLD:VI,.015,.4);
  return {ride:y0,gain:1.15,solidMirror:false,tint:full?[.52,.25,.22]:[.36,.2,.56],key:full?[.8,.62,.45]:[.5,.46,.75],lamp:{p:[0,y0+.66,.16],c:full?[3.2,1.7,.7]:[2.4,1.2,.5],r:.9},cams:{main:{eye:[.9,2.95,10.1],at:[0,2.9,0],fov:35,ap:.006,far:1.94},peak:{eye:[-1.7,2.7,9.95],at:[0,2.9,0],fov:35,ap:.006,far:1.94},crowd:{eye:[1.3,3.5,4.9],at:[0,4.32,0],fov:35,ap:.008,far:1.8}}};
}
S.pricing=o=>balloon(o,false); S.pricingFix=o=>balloon(o,true);
}
{
// Shared by both scenes: smooth turned shapes, swept timber and see-through glass.
const v3=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k), nrm3=a=>{ const l=Math.hypot(...a)||1; return a.map(x=>x/l); }, crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// a grid of points with smooth normals; col(i,j) gives the colour at a corner
function skin(o,P,col,e=0,flip=1){ const m=P.length-1, n=P[0].length-1, wrap=Math.hypot(...v3(P[0][0],P[m][0],-1))<1e-6;
  const N=P.map((r,i)=>r.map((p,j)=>{ const a=P[i<m?i+1:wrap?1:m][j], b=P[i>0?i-1:wrap?m-1:0][j], c=r[Math.min(n,j+1)], d=r[Math.max(0,j-1)]; return nrm3(crs(v3(a,b,-1),v3(c,d,-1))).map(x=>x*flip); }));
  const put=(i,j)=>o.s.push(...P[i][j],...N[i][j],...col(i,j),e,...o.spin); for(let i=0;i<m;i++) for(let j=0;j<n;j++){ put(i,j);put(i+1,j);put(i+1,j+1); put(i,j);put(i+1,j+1);put(i,j+1); } }
const lathe=(o,x,y,z,prof,col,e=0,n=28)=>{ const P=[]; for(let i=0;i<=n;i++){ const a=(i%n)/n*TAU; P.push(prof.map(([r,h])=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r])); } skin(o,P,typeof col==='function'?col:()=>col,e,-1); };
const pane=(o,q,col,k)=>{ const K=Array.isArray(k)?k:[k,k,k,k]; for(const i of [0,1,2,0,2,3]) o.g.push(...q[i],...col,K[i]); };

// How I work with Claude: one pavilion, finished bay by bay. Sparks, a drawing, parts flying in, one part held back, and an open door.
S.method=o=>{
  const L=1.42, X=i=>-3.55+i*L, W=1.75, H=2.62, Y0=.12, OAK=[.3,.165,.08], OAK2=[.21,.115,.056], BLU=[.34,.66,1], K=10;
  const at=(t,g=0)=>{ const f=u=>{ const a=Math.min(1,Math.max(0,u))*Math.PI, c=Math.cos(a), s=Math.sin(a); return [Math.sign(c)*Math.pow(Math.abs(c),.84)*W,Y0+H*Math.pow(Math.max(0,s),.88)]; }, p=f(t), a=f(t-.012), b=f(t+.012), d=[b[0]-a[0],b[1]-a[1]], l=Math.hypot(...d); return [p[0]+d[1]/l*g*-1*-1,p[1]-d[0]/l*g]; };
  const P=(x,t,g=0)=>{ const p=at(t,g); return [x,p[1],p[0]]; };
  const rib=(x,w,d,col,e=0,n=34)=>{ for(let i=0;i<n;i++){ const a=i/n,b=(i+1)/n, q=(t,s,g)=>P(x+s*w/2,t,g); o.quad(q(a,-1,d),q(a,1,d),q(b,1,d),q(b,-1,d),col,e); o.quad(q(a,-1,0),q(a,1,0),q(b,1,0),q(b,-1,0),mul(col,1.15),e); for(const s of [-1,1]) o.quad(q(a,s,0),q(a,s,d),q(b,s,d),q(b,s,0),mul(col,.85),e); } };
  const cell=(i,u,k,g=.05)=>{ const x0=X(i)+u*L/2+.03, x1=x0+L/2-.06, a=k/K+.005, b=(k+1)/K-.005; return [P(x0,a,g),P(x1,a,g),P(x1,b,g),P(x0,b,g)]; };
  const edge=(q,w,col,e)=>{ for(let i=0;i<4;i++) o.beam(q[i],q[(i+1)%4],w,col,e,4); };
  const planks=(q,col,e=0)=>{ for(let k=0;k<4;k++){ const f=(s)=>[v3(q[0],v3(q[3],q[0],-1),s),v3(q[1],v3(q[2],q[1],-1),s)], [a,b]=f(k/4+.02), [d,c]=f((k+1)/4-.02); o.quad(a,b,c,d,mul(col,.8+((k*7+q[0][0]*31)&3)*.16),e); } };
  // the floor it stands on, and the timber of the three built bays
  const x2=X(2), x5=X(5); o.box((x2+x5)/2+.08,0,0,x5-x2+.3,Y0,W*2+.5,[.07,.06,.055],.0); for(let i=0;i<14;i++) o.box((x2+x5)/2,Y0,-W+.13+i*.25,x5-x2,.012,.235,mul(OAK,.55+(i*5%3)*.14),0); o.box(x5+.5,0,0,.62,Y0*.55,1.5,[.08,.068,.06],0);
  for(let h=4;h<=10;h++){ const x=X(h/2), big=h%2===0; rib(x,big?.1:.055,big?.17:.1,big?OAK:OAK2); }
  for(let k=1;k<K;k++) o.beam(P(x2,k/K,.05),P(x5,k/K,.05),k===5?.045:.022,OAK2,0,4);
  // 5 decide: finished, glass and oak, lit from inside
  const warm=[1,.5,.17], cool=[.3,.45,.62];
  for(const i of [3,4]) for(const u of [0,1]) for(let k=0;k<K;k++){ if(i===3&&u===1&&k===2) continue; const q=cell(i,u,k), fin=i===4;
    if(k>=6||k===4) planks(q,mul(OAK,fin?1.25:.5),fin?.62:.04); else pane(o,q,fin?warm:cool,fin?[.4,.4,.24,.24]:[.24,.24,.15,.15]); }
  const top=z=>Y0+H*Math.pow(Math.max(0,1-Math.pow(Math.abs(z)/W,2/.84)),.44), dw=.47, dh=1.5; rib(x5+.04,.16,.2,mul(OAK,1.25));
  for(const z of [-dw,dw]) o.box(x5,Y0,z,.09,top(z)-Y0,.075,OAK); for(const z of [-1.12,1.12]) o.box(x5,Y0,z,.06,top(z)-Y0,.045,OAK2); o.box(x5,Y0+dh,0,.08,.07,W*1.9,OAK); o.box(x5,Y0+dh+.55,0,.05,.04,W*1.55,OAK2);
  for(let i=0;i<24;i++){ const a=-W+i/24*W*2,b=a+W/12, y=z=>Math.abs((a+b)/2)<dw?Y0+dh:Y0; pane(o,[[x5,y(a),a],[x5,y(b),b],[x5,top(b),b],[x5,top(a),a]],warm,[.36,.36,.24,.24]); }
  for(const s of [-1,1]){ const h=[x5+.05,Y0+.02,s*dw], e=[x5+.42,Y0+.02,s*(dw+.2)], q=[h,e,[e[0],Y0+dh-.03,e[2]],[h[0],Y0+dh-.03,h[2]]]; edge(q,.028,mul(OAK,1.3),0); o.beam(v3(h,[0,.7,0]),v3(e,[0,.7,0]),.018,OAK,0,4); pane(o,q,warm,.3); }
  for(const [x,z] of [[2.75,.8],[2.95,-.8]]){ lathe(o,x,Y0,z,[[.33,.02],[.3,.2],[.3,.4],[0,.41]],[.3,.26,.21],.02,20); o.dot([x,Y0+.5,z],mul(AM,2.4),.07); }
  for(const [x,z] of [[3.15,0],[2.7,.55],[2.7,-.55],[2.3,0]]){ o.beam([x,2.02,z],[x,2.6,z],.006,OAK2,0,4); lathe(o,x,1.9,z,[[.14,0],[.11,.08],[.02,.15]],[.1,.06,.03],.1,14); o.disc(x,1.885,z,.12,.018,[1,.72,.38],2.6,14); }
  o.pool(3.0,Y0+.03,0,1.5,AM,.62); o.person(x5+.12,Y0,.02,CH,{h:1.08,n:0,v:0,b:.9}); o.f[o.f.length-7]=.02;
  for(let i=0;i<3;i++) o.pool(x5+.5+i*.55,Y0*(i?0:1)+.012,.0+i*.1,.75+i*.3,AM,.5-i*.1);
  // 4 check: one panel is wrong, so it is out in the light
  { const h=cell(3,1,2), c=h[0].map((x,i)=>(h[0][i]+h[1][i]+h[2][i]+h[3][i])/4), n=nrm3(crs(v3(h[1],h[0],-1),v3(h[3],h[0],-1))).map(x=>-x), s=n[2]>0?1:-1, d=[.5,.92,.5], q=h.map(p=>v3(c.map((x,i)=>x+d[i]),v3(p,c,-1),1.12));
    planks(q,[.7,.05,.035],.42); edge(q,.022,[1,.16,.1],1.3); edge(h,.012,[1,.2,.13],1); for(let i=0;i<4;i++) o.wire(h[i],q[i],.005,[1,.25,.18],.7);
    o.person(c[0]+.15,0,c[2]+d[2]+.55,CH,{h:1.02,n:0,v:1,b:.8}); o.f[o.f.length-7]=.15; o.pool(c[0],.01,c[2]+d[2]+.35,.8,[1,.4,.28],.4); }
  // 3 delegate: parts arrive from every side at once
  const fly=[[0,2,[-.75,.7,1.2],.9,TE],[1,3,[-.3,1.3,.5],.9,AM],[0,4,[-.9,1.5,.2],1.0,VI],[1,5,[.35,1.5,-.9],1.7,TE],[0,6,[-.2,1.0,-1.5],1.0,AM],[1,1,[0,.1,1.5],.8,VI],[0,3,[-1.3,1.0,1.1],1.55,AM]], gone=new Set(fly.map(f=>f[0]+'-'+f[1]));
  for(const u of [0,1]) for(let k=0;k<K;k++) if(!gone.has(u+'-'+k)){ const q=cell(2,u,k); k>=6?planks(q,mul(OAK,.9)):pane(o,q,cool,.2); }
  fly.forEach(([u,k,dir,far,c],j)=>{ const h=cell(2,u,k), m=h[0].map((x,i)=>(h[0][i]+h[1][i]+h[2][i]+h[3][i])/4), C=v3(m,dir,far*.62), a=.35+far*.35*(j%2?1:-1), ca=Math.cos(a), sa=Math.sin(a), q=h.map(p=>{ const r=v3(p,m,-1); return v3(C,[r[0]*ca-r[1]*sa,r[0]*sa+r[1]*ca,r[2]]); });
    const part=z=>()=>{ planks(z,mul(OAK,1.3),.3); edge(z,.014,lerp(c,CH,.45),.8); }; o.morph(...C,11,part(q),part(h)); const E=v3(m,dir,far*.62+.55); for(let i=0;i<o.n(150);i++){ const e4=o.r()*4, w0=h[Math.floor(e4)], w=v3(w0,v3(h[(Math.floor(e4)+1)%4],w0,-1),e4%1), r=v3(v3(w,m,-1),[0,0,0]); o.dot(v3(E,r,1.1),mul(lerp(c,CH,.4),.6+o.r()*.7),.016,v3(m,r),-(.16+o.r()*.12)); } });
  // 2 plan: the same building, drawn in light
  const line=(a,b,w,k)=>o.wire(a,b,w,BLU,k); for(const [x,w,k] of [[X(1),.011,1.7],[X(1.5),.006,.8]]) for(const g of w>.01?[0,.17]:[.05]) for(let i=0;i<34;i++) line(P(x,i/34,g),P(x,(i+1)/34,g),w,k);
  for(let k=0;k<=K;k++) line(P(X(1),k/K,.05),P(x2,k/K,.05),k%5?.005:.01,k%5?.8:1.6); for(const z of [-W-.25,W+.25]) for(const y of [.004,Y0]) line([X(1),y,z],[x2,y,z],.006,1); for(const y of [.004,Y0]) line([X(1),y,-W-.25],[X(1),y,W+.25],.006,1);
  for(let i=1;i<7;i++) line([X(1),Y0,-W+i*.5],[x2,Y0,-W+i*.5],.0035,.45); line([X(1),.004,W+.62],[x2,.004,W+.62],.005,.9); for(const x of [X(1),x2]) line([x,.004,W+.5],[x,.004,W+.74],.005,.9);
  // 1 brief: loose sparks that are starting to find the shape
  for(let i=0;i<o.n(9000);i++){ const s=Math.pow(o.r(),.75), t=o.r(), x=X(1)-s*L*1.05, p=P(x,t,.05+o.j(.12+s*.5)), c=lerp(BLU,o.r()<.35?AM:WH,o.r()*.7); o.dot([p[0]-.4-o.r()*1.3*s,p[1]*(1-.35*s)+o.j(.7*s)+.12,p[2]*(1-.3*s)+o.j(.7*s)+s*.5],mul(c,(1-s*.55)*(.5+Math.pow(o.r(),3)*1.8)),.013+o.r()*.012,p,-(.05+o.r()*.08)); }
  for(let i=0;i<o.n(2600);i++){ const p=P(X(0)+.35+(o.r()<.5?0:.7),o.r(),.05+o.j(.05)); o.dot(p,mul(lerp(BLU,WH,o.r()*.5),.5+o.r()),.014); }
  o.dust(1200,[12,4.5,9],CH,.02,.35);
  return {gain:1.5,tint:[.3,.32,.42],key:[.8,.88,1.1],lamp:{p:[3.0,1.7,.1],c:[5.4,2.9,1.15],r:1.75},cams:{main:{eye:[12.2,3.7,14.0],at:[.15,1.5,.1],fov:25,ap:.012,far:1.78,x:.33}}};
};

// Get in touch: the gala room after everyone has left. One table still lit, one chair pulled out.
S.sign=o=>{
  const BR=[.2,.125,.05], WAL=[.075,.04,.022], LIN=[.3,.262,.215], hash=a=>Math.sin(a*7+1.3)*.5+Math.sin(a*13+.4)*.3+Math.sin(a*3+2)*.35;
  // a cloth: flat on top, then soft pleats that open toward the floor
  const cloth=(x,z,R,h,col,n,m,e=0)=>{ const P=[], fold=(a)=>Math.cos(a*17+hash(a)*1.5), prof=(a,j)=>{ if(j<=2) return [R*j/2*.985,h]; if(j===3) return [R+.008,h-.018]; const t=(j-3)/(m-3), f=fold(a), r=R+.012+t*.1+Math.pow(t,.7)*(.075*f+.02*Math.sin(a*5)); return [r,(h-.018)*(1-t)+.012]; };
    for(let i=0;i<=n;i++){ const a=(i%n)/n*TAU; P.push(Array.from({length:m+1},(_,j)=>{ const [r,y]=prof(a,j); return [x+Math.cos(a)*r,y,z+Math.sin(a)*r]; })); }
    skin(o,P,(i,j)=>{ const t=Math.max(0,(j-3)/(m-3)), f=fold((i%n)/n*TAU)*.5+.5; return mul(col,j<3?1:(1-.35*t)*(1-Math.min(1,t*3)*(.72*(1-f)))); },e,-1); };
  const chair=(x,z,ry,k=1,det=true,s=1.0)=>{ const c=Math.cos(ry), q=Math.sin(ry), T=(a,b,d)=>[x+(a*c+d*q)*s*1.14,b*s*.97,z+(-a*q+d*c)*s*1.14], w=mul(WAL,k), B=(a,b,r,n=8)=>o.beam(T(...a),T(...b),r*s,w,0,det?n:4), A=det?8:5, G=det?24:14;
    for(const u of [-1,1]){ B([u*.2,.46,.2],[u*.215,0,.23],.017); B([u*.19,.46,-.2],[u*.2,0,-.27],.017); B([u*.19,.46,-.2],[u*.2,.98,-.29],.016); B([u*.2,.2,.21],[u*.195,.2,-.23],.009,6); } B([-.2,.24,-.22],[.2,.24,-.22],.009,6);
    const arc=(y,d,r)=>{ for(let i=0;i<A;i++){ const f=t=>[-.2+.4*t,y+Math.sin(t*Math.PI)*.045,d-Math.sin(t*Math.PI)*.045]; B(f(i/A),f((i+1)/A),r); } }; arc(.97,-.29,.02); arc(.6,-.225,.011); if(det){ arc(.86,-.27,.012); for(let i=1;i<6;i++){ const t=i/6, b=Math.sin(t*Math.PI)*.045; B([-.2+.4*t,.6+b,-.225-b],[-.2+.4*t,.86+b,-.27-b],.0085,6); } }
    const S1=[]; for(let i=0;i<=G;i++){ const a=(i%G)/G*TAU, u=Math.cos(a), v=Math.sin(a), g=1/Math.pow(Math.pow(Math.abs(u),5)+Math.pow(Math.abs(v),5),.2); S1.push([[0,.525],[.55,.522],[.85,.51],[1,.485],[1,.455],[.9,.445]].map(([r,y])=>T(u*g*r*.235,y,v*g*r*.23))); } skin(o,S1,(i,j)=>j<4?mul([.105,.028,.032],k):w,0,-1); };
  cloth(0,0,.92,.78,LIN,204,14);
  chair(-1.2,.12,1.62,1.1); chair(1.42,.62,-.72,1.25);
  // on the table: candles, a vase with one sprig, two places, a blank card
  const flame=(x,y,z,s=1)=>{ lathe(o,x,y,z,[[.001,0],[.009*s,.012*s],[.0125*s,.028*s],[.008*s,.055*s],[.001,.088*s]],[1,.66,.27],2.6,10); for(let i=0;i<2;i++) o.dot([x,y+.035*s,z],mul(AM,.3),.05+.06*i); };
  for(const [x,z,h] of [[-.2,.1,.3],[-.06,-.17,.4],[-.36,-.12,.22]]){ lathe(o,x,.782,z,[[.055,0],[.055,.008],[.014,.018],[.012,.05],[.024,.06],[.024,.078],[0,.078]],[.3,.19,.07],.03,16); lathe(o,x,.85,z,[[.0135,0],[.0125,h],[0,h+.004]],[.5,.42,.32],.12,12); o.beam([x,.85+h,z],[x,.862+h,z],.002,[.02,.02,.02],0,4); flame(x,.858+h,z); }
  lathe(o,.2,.782,-.04,[[.04,0],[.075,.03],[.088,.08],[.07,.135],[.032,.18],[.026,.215],[.036,.235],[.028,.232],[.02,.2]],[.05,.085,.12],.03,26);
  const twig=[[.2,.98,-.04],[.215,1.12,-.04],[.25,1.24,-.02],[.315,1.36,.0],[.42,1.46,.02],[.55,1.52,.03]], tw2=[[.25,1.24,-.02],[.2,1.35,-.05],[.17,1.47,-.09]], tw3=[[.315,1.36,0],[.42,1.37,.06],[.5,1.35,.1]]; for(const t of [twig,tw2,tw3]) for(let i=0;i<t.length-1;i++) o.beam(t[i],t[i+1],.0065-.0008*i,[.075,.045,.03],0,6);
  const bloom=(c,s,k)=>{ const n=nrm3([o.j(.9)+.25,.45+o.j(.5),.8]), u=nrm3(crs(n,[0,1,.1])), v=crs(n,u); for(let i=0;i<5;i++){ const a=i/5*TAU+k, d=v3(mul(u,Math.cos(a)),v,Math.sin(a)), e=v3(mul(u,-Math.sin(a)),v,Math.cos(a)), p=(r,w,l)=>v3(v3(v3(c,d,r*s),e,w*s),n,l*s), col=lerp([.62,.4,.4],[.7,.56,.52],o.r()); const q=[p(.1,0,0),p(.6,.36,.22),p(1,.2,.34),p(1,-.2,.34),p(.6,-.36,.22)]; for(let j=1;j<4;j++) o.tri(q[0],q[j],q[j+1],n,col,.12); } o.dot(v3(c,n,s*.25),mul(AM,.8),.012); };
  [[.55,1.525,.03],[.49,1.5,.05],[.42,1.475,.03],[.36,1.42,.03],[.17,1.48,-.08],[.19,1.4,-.05],[.5,1.355,.1],[.43,1.385,.07],[.3,1.32,.03],[.24,1.23,.0],[.58,1.5,.06]].forEach((c,i)=>bloom(c,.034+(i%3)*.007,i)); bloom([.36,.8,.2],.03,1);
  const glassy=(x,z)=>{ const c=[1,.72,.42], y=.782; for(const [r,h,k] of [[.032,.004,.5],[.036,.215,.9],[.043,.15,.3]]) for(let i=0;i<20;i++){ const a=i/20*TAU,b=(i+1)/20*TAU; o.wire([x+r*Math.cos(a),y+h,z+r*Math.sin(a)],[x+r*Math.cos(b),y+h,z+r*Math.sin(b)],.0012,c,k); } o.wire([x,y,z],[x,y+.095,z],.003,c,.35);
    const pf=[[.004,.095],[.034,.12],[.043,.15],[.036,.215]]; for(let i=0;i<16;i++){ const a=i/16*TAU,b=(i+1)/16*TAU; for(let j=0;j<3;j++) pane(o,[[a,j],[b,j],[b,j+1],[a,j+1]].map(([t,m])=>[x+pf[m][0]*Math.cos(t),y+pf[m][1],z+pf[m][0]*Math.sin(t)]),c,j?.2:.34); } };
  for(const [x,z,gx,gz] of [[-.5,-.4,-.62,-.12],[.42,.46,.66,.2]]){ lathe(o,x,.782,z,[[.1,0],[.155,.02],[.158,.024],[.15,.024],[.105,.013],[0,.013]],[.4,.38,.36],.02,30); glassy(gx,gz); }
  { const a=[-.17,.784,.47], b=[.03,.784,.55], m=[.02,.12,-.05], n=v3(m,[0,0,0]), r=[.05,0,-.12]; o.quad(a,b,v3(b,n),v3(a,n),[.55,.5,.43],.04); o.quad(v3(a,n),v3(b,n),v3(b,r),v3(a,r),[.4,.36,.31],.02); }
  // the chandelier, turned down
  const cy=2.62; o.beam([0,cy+.2,0],[0,5,0],.012,BR,0,6); lathe(o,0,cy-.16,0,[[.001,0],[.05,.05],[.03,.11],[.07,.2],[.03,.3],[.02,.5],[0,.52]],BR,.03,18);
  for(const [R,y,n] of [[.74,cy,12],[.42,cy+.34,8]]){ for(let i=0;i<36;i++){ const a=i/36*TAU,b=(i+1)/36*TAU; o.beam([R*Math.cos(a),y,R*Math.sin(a)],[R*Math.cos(b),y,R*Math.sin(b)],.013,BR,.03,5); }
    for(let i=0;i<n;i++){ const a=i/n*TAU+.1, p=[R*Math.cos(a),y,R*Math.sin(a)]; lathe(o,p[0],y,p[2],[[.012,0],[.034,.02],[.034,.026],[.011,.026],[.011,.11],[0,.112]],[.36,.27,.16],.05,7); lathe(o,p[0],y+.112,p[2],[[.001,0],[.011,.015],[.008,.035],[.001,.056]],[1,.5,.17],1.15,6); o.beam(p,[0,cy+.34+(R<.5?.2:0),0],.005,BR,0,4);
      const b=a+TAU/n, z=[R*Math.cos(b),y,R*Math.sin(b)]; for(let k=1;k<9;k++){ const t=k/9; o.dot([p[0]+(z[0]-p[0])*t,y-Math.sin(t*Math.PI)*.12,p[2]+(z[2]-p[2])*t],mul(CH,.5),.013); } } }
  // the rest of the room: covered tables, chairs, tall windows
  [[-3.0,-2.3],[2.7,-2.5],[-.3,-3.3],[-4.9,-3.6],[4.9,-1.3],[4.6,-3.8]].forEach(([x,z],t)=>{ cloth(x,z,.88,.78,[.06,.06,.07],68,6); for(let i=0;i<5;i++){ const a=i/5*TAU+t*.9+.4; chair(x+Math.cos(a)*1.2,z+Math.sin(a)*1.2,Math.atan2(-Math.cos(a),-Math.sin(a)),.4,false); } });
  const zw=-5.4, wl=[.026,.026,.034]; o.quad([-34,0,zw-.12],[34,0,zw-.12],[34,14,zw-.12],[-34,14,zw-.12],wl,.0); o.box(0,0,zw-.06,68,.3,.08,mul(wl,1.5),0);
  for(let i=-3;i<=2;i++){ const x=i*2.35+.3, w=.62, h0=.62, h1=3.1, sky=y=>lerp([.3,.27,.33],[.045,.075,.16],Math.min(1,Math.max(0,(y-.6)/3.1))), rnd=t=>[x+Math.cos(t)*w,h1+Math.sin(t)*w,zw];
    const put=(p)=>o.s.push(...p,0,0,1,...sky(p[1]),.4,0,0,0,0); for(let k=0;k<8;k++){ const a=h0+(h1-h0)*k/8,b=h0+(h1-h0)*(k+1)/8; [[-w,a],[w,a],[w,b],[-w,a],[w,b],[-w,b]].forEach(([u,y])=>put([x+u,y,zw])); } for(let k=0;k<16;k++){ put([x,h1,zw]);put(rnd(k/16*Math.PI));put(rnd((k+1)/16*Math.PI)); o.beam(v3(rnd(k/16*Math.PI),[0,0,.03]),v3(rnd((k+1)/16*Math.PI),[0,0,.03]),.05,mul(wl,2),0,5); }
    for(const u of [-w,w]) o.box(x+u,h0,zw+.03,.09,h1-h0,.09,mul(wl,2),0); o.box(x,h0-.06,zw+.05,w*2+.24,.07,.16,mul(wl,2.2),0); o.box(x,h0,zw+.03,.035,h1-h0+w,.04,wl,0); for(let k=1;k<5;k++) o.box(x,h0+k*.62,zw+.03,w*2,.028,.04,wl,0);
    o.cone([x,h1+.3,zw+.05],[x+1.3,0,zw+3.0],1.15,[.45,.5,.7],.27,.12); }
  o.pool(0,.006,.1,2.3,AM,.34); o.pool(0,.79,0,.9,AM,.42); o.dust(420,[8,3.2,5],AM,.011,.4);
  return {gain:1.0,tint:[.44,.27,.16],key:[.42,.42,.52],lamp:{p:[.25,1.75,1.05],c:[3.3,1.85,.85],r:1.7},cams:{main:{eye:[2.15,2.0,6.2],at:[.1,1.36,0],fov:33,ap:.025,far:1.82}}};
};
}
// Packs the solids for the graphics card (56 bytes a corner) and marks what is the same before and after.
const seen={}, keyOf=(o,g)=>{ const e=g[1]*14-14, q=v=>Math.round(v*40); return [g[1]-g[0],q(g[2]),q(g[3]),q(g[4]),q(o.s[e]),q(o.s[e+1]),q(o.s[e+2]),Math.floor(g[5])].join(); };
const who=f=>[f[0],f[1],f[2],f[4],f[5],f[6]].map(v=>Math.round(v*30)).join();
function make(name,Q){ let h=7; for(const ch of name.replace('Fix','')) h=h*31+ch.charCodeAt(0)|0; const o=new Set3(h,Q), meta=S[name](o), k=new Set(); for(const g of o.o) k.add(keyOf(o,g)); for(let i=0;i<o.f.length;i+=20) k.add('p'+who(o.f.slice(i,i+7))); seen[name]=k; return [o,meta]; }
function pack(o,twin){ const s=o.s, n=s.length/14, A=new Float32Array(n*14), U=new Uint16Array(A.buffer), I=new Int8Array(A.buffer), u=v=>Math.max(0,Math.min(65535,Math.round(v*8191.875)));
  for(let i=0;i<n;i++){ const a=i*14; for(let k=0;k<3;k++){ A[a+k]=s[a+k]; I[a*4+12+k]=Math.round(Math.max(-1,Math.min(1,s[a+3+k]))*127); } for(let k=0;k<4;k++){ U[a*2+8+k]=u(s[a+6+k]); A[a+6+k]=s[a+10+k]; } }
  for(const g of o.o){ let lo=[9e9,9e9,9e9], hi=[-9e9,-9e9,-9e9]; for(let i=g[0];i<g[1];i++) for(let k=0;k<3;k++){ const v=s[i*14+k]; if(v<lo[k]) lo[k]=v; if(v>hi[k]) hi[k]=v; } if(g[5]===1&&Math.max(hi[0]-lo[0],hi[2]-lo[2])>3.4) continue; // too big to be a thing: part of the set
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
