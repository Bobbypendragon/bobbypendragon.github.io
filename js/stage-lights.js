/* The light engine: one set of lights that forms every scene. Plain WebGL2, no libraries.
   A scene (stage-scenes.js) gives: pts (12 floats a light), solid (10 floats a corner), glow (7 floats a corner), cam, tint, key. */
const VS_QUAD = `#version 300 es
out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0,1); }`;
const HEAD = `#version 300 es
precision highp float;
`;
const VS_PTS = HEAD + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2;
layout(location=3) in vec4 b0; layout(location=4) in vec4 b1; layout(location=5) in vec4 b2;
uniform mat4 VP; uniform vec2 off; uniform float T, M, vary, px, focus, ap, mir, still, asp, maxPt; uniform vec4 ptr; uniform vec3 rip, wind; uniform vec2 ra, rb;
out vec3 c; out float al, soft;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec4 at(vec4 p, vec4 q){ float s=abs(q.w); if(s<1e-5) return vec4(p.xyz,1.);
  float f=fract(p.w+T*s); return vec4(mix(p.xyz,q.xyz,f), q.w<0.? smoothstep(0.,.18,f)*(1.-smoothstep(.55,1.,f)) : 1.); }
vec3 swirl(vec3 p){ float t=T*.35; return vec3(sin(p.y*1.1+t)+cos(p.z*.9-t), sin(p.z*1.2+t)+cos(p.x*1.05+t)*.7, sin(p.x*.95-t)+cos(p.y*1.25+t)); }
void main(){
  float s=h(float(gl_VertexID)+1.), s2=h(float(gl_VertexID)+77.);
  vec4 A=at(a0,a1), B=at(b0,b1);
  if(max(abs(A.x),abs(A.z))<.3&&abs(A.y-ra.y-.7)<.4) A.y+=ra.x; if(max(abs(B.x),abs(B.z))<.3&&abs(B.y-rb.y-.7)<.4) B.y+=rb.x;
  float o=mix(s,clamp(A.x*.1+.5,0.,1.),.7*(1.-vary)); float m=clamp(M*1.7-o*.7,0.,1.); m=m*m*(3.-2.*m);
  if(vary>.5){ float th=.16+.55*clamp((s2>.5?A.x:B.x)*.12+.5,0.,1.)+.09*s; m=smoothstep(th-.05,th+.05,M); } float k=sin(m*3.14159)*(1.-vary), sw=vary>.5?step(.5,m):m;
  vec3 p=mix(A.xyz,B.xyz,sw);
  float ang=k*(.15+s2*.25); float cs=cos(ang), sn=sin(ang);
  p.xz=mix(p.xz, mat2(cs,sn,-sn,cs)*p.xz, still);
  p+=swirl(p*.55+s*2.)*k*.45*still; p.y+=k*(.15+s2*.45)*still;
  p+=vec3(sin(T*.7+s*40.),sin(T*.9+s2*50.),cos(T*.6+s*30.))*.006;
  { float h=max(0.,p.y-wind.y); p+=vec3(sin(T*.9+p.x*.6+p.z*.4)+.5*sin(T*2.1+p.x*1.7),.25*sin(T*1.3+p.x),.6*cos(T*.8+p.z*.7))*wind.x*h*h; }
  p.y*=mir;
  vec4 q=VP*vec4(p,1.); q.xy+=off*q.w;
  vec2 n=q.xy/q.w;
  vec2 d=(n-ptr.xy)*vec2(asp,1.); float r=length(d); float near=exp(-r*r*26.)*ptr.z;
  n+=d/(r+.02)*near*.07/vec2(asp,1.);
  vec2 e=(n-rip.xy)*vec2(asp,1.); float w=length(e), ring=exp(-pow((w-rip.z*1.5)*7.,2.))*exp(-rip.z*2.2);
  n+=e/(w+.03)*ring*.09/vec2(asp,1.);
  q.xy=n*q.w; gl_Position=q;
  float size=mix(a2.w,b2.w,sw)*(1.+k*.35);
  float base=size*px/max(q.w,.1);
  float coc=ap*px*abs(q.w-focus)/max(q.w,.1);
  float pt=clamp(base+coc,1.1,maxPt);
  gl_PointSize=pt;
  float tw=.82+.18*sin(T*(1.2+s*2.5)+s2*60.);
  float fill=clamp((base*base)/(pt*pt),.012,1.);
  al=fill*tw*mix(A.w,B.w,sw)*(vary>.5&&M>0.?abs(2.*m-1.):1.)*(1.+near*1.4+ring*2.)*(1.+k*.25);
  al*=smoothstep(.15,.9,q.w); if(mir<0.) al*=.3*exp(p.y*1.);
  c=mix(a2.rgb,b2.rgb,sw); soft=clamp(coc/(base+.01)*.35,0.,1.);
}`;
const FS_PTS = HEAD + `
in vec3 c; in float al, soft; out vec4 o;
void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
  float core=exp(-r*r*4.5), disc=smoothstep(1.,.86,r)*(.62+.38*smoothstep(.55,.95,r));
  o=vec4(c*al*mix(core*1.5,disc,soft),0.); }`;
// How things arrive, leave and move by themselves. Each solid belongs to an object: q.xyz is where it stands, q.w what it does.
// 0 the set itself, 1 a thing, 2 sways, 3 paper in the air, 4 hangs and swings, 5 rides the lift, 6 drifts, 7 flame, 8 breathes, 9 writes, 10 moves up one place at a time. +100: the same before and after.
const MOVE = `
uniform float T, G, inn, twin, W; uniform vec3 gather, wind;
float hs(vec3 p){ p=fract(p*.3183+.17); p*=19.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float xn(float x){ return clamp(x*.12+.5,0.,1.); }
float back(float g){ float u=g-1.; return 1.+2.3*u*u*u+1.3*u*u; }
float lift(float a){ float f=fract(T*.085)*2., u=f<1.?f:2.-f; return a*smoothstep(.14,.86,u); }
float part(float x, float k){ if(twin>.5){ float th=.08+.55*xn(x)+.07*k; return inn>.5?clamp((W-th)/.28,0.,1.):1.-clamp((W-th+.06)/.22,0.,1.); }
  float d=.6*xn(x)+.4*k; return inn>.5?clamp((G-d*.6)/.4,0.,1.):1.-clamp((1.-G-d*.6)/.4,0.,1.); }
vec3 blow(vec3 p){ float h=max(0.,p.y-wind.y); return vec3(sin(T*.9+p.x*.6+p.z*.4)+.5*sin(T*2.1+p.x*1.7),.25*sin(T*1.3+p.x),.6*cos(T*.8+p.z*.7))*wind.x*h*h; }
`;
const VS_SOL = HEAD + MOVE + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 k0; layout(location=3) in vec4 sp; layout(location=4) in vec4 q;
uniform mat4 VP; uniform vec2 off; uniform float mir, ride; out vec3 w, nn; out vec4 kk; out float glo, dim; flat out float cut;
void main(){ dim=1.; vec4 k=k0*8.; float same=step(100.,q.w), c0=q.w-100.*same, kind=floor(c0), amp=fract(c0), r=hs(floor(q.xyz*20.)*.05), t=T+r*30.; w=p; nn=n; vec3 a=q.xyz;
  if(kind<9.5&&sp.w!=0.){ float g=T*sp.w, c=cos(g), s=sin(g); w.xy=sp.xy+mat2(c,s,-s,c)*(p.xy-sp.xy); }
  if(kind<.5) w+=blow(w);
  else if(kind<2.5&&kind>1.5){ float h=max(0.,w.y-a.y); w.xz+=vec2(sin(t*1.2)+.4*sin(t*2.9),.6*cos(t*1.05))*amp*h*h; }
  else if(kind<3.5&&kind>2.5) w+=vec3(sin(t*.8),sin(t*1.1+1.),cos(t*.7))*amp;
  else if(kind<4.5&&kind>3.5){ float g=sin(t*1.1)*amp, c=cos(g), s=sin(g); w.xy=a.xy+mat2(c,s,-s,c)*(w.xy-a.xy); }
  else if(kind<5.5&&kind>4.5) w.y+=lift(amp*4.);
  else if(kind<6.5&&kind>5.5) w+=vec3(sin(t*.13)*2.,sin(t*.4)*.5,0.)*amp;
  else if(kind<7.5&&kind>6.5){ float h=w.y-a.y; w.y=a.y+h*(1.+.16*sin(t*9.)+.1*sin(t*15.3)); w.x+=h*.22*sin(t*6.); }
  else if(kind<8.5&&kind>7.5){ float h=max(0.,w.y-a.y); w+=vec3(sin(T*.7)*.6,sin(T*1.5)*.22,sin(T*1.5)*.3)*amp*h; }
  else if(kind<9.5&&kind>8.5){ float wr=smoothstep(-.3,.1,sin(T*.9)); w+=vec3(sin(T*.45)*2.2+sin(T*9.)*.9*wr,.4*wr*abs(sin(T*9.)),cos(T*7.)*.5*wr)*amp; }
  else if(kind>9.5){ float f=fract(T*.5); w+=sp.xyz*smoothstep(.0,.62,f); }
  if(kind<9.5&&sp.w==0.&&sp.z>.5){ w.y+=ride+sin(T*.75)*.035; same=1.; }
  cut=0.; glo=0.;
  if(G<1.||twin>.5){
    if(twin>.5&&(same>.5||kind<.5||kind>7.5&&kind<9.5)) cut=inn>.5?1.:-1.;
    else if(kind<.5){ float g=part(w.x,.3); dim=g*g*(3.-2.*g); }
    else { float g=part(a.x,r), e=inn>.5?back(g):g*g*(3.-2.*g), z=1.-g; glo=4.*g*z;
      if(kind>2.5&&kind<3.5||kind>9.5){ float f=smoothstep(0.,1.,g); vec3 c=mix(gather,a,f); float ang=z*(2.5+r*3.); vec3 d=c-gather; d.xz=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*d.xz; c=gather+d+vec3(0,sin(f*3.14159)*(.3+r*.6),0); w=c+(w-a)*smoothstep(0.,.35,g); }
      else { float ang=z*z*(r-.5)*3., c=cos(ang), s=sin(ang); vec3 d=(w-a)*max(e,0.); d.xz=mat2(c,s,-s,c)*d.xz; nn.xz=mat2(c,s,-s,c)*nn.xz; w=a+d; w.y+=z*z*(a.y>1.2?.9:-.12)*(inn>.5?1.:-.6); } } }
  kk=k; vec4 o=VP*vec4(w.x,w.y*mir,w.z,1.); o.xy+=off*o.w; gl_Position=o; }`;
const FS_SOL = HEAD + `
in vec3 w, nn; in vec4 kk; in float glo, dim; flat in float cut; uniform vec3 eye, key, tint; uniform vec3 lp, lc; uniform float lr; uniform float W, mir; uniform vec3 edge; out vec4 o;
float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  if(dim<.02) discard;
  float e=1.; if(cut!=0.){ e=(W-.14-.55*clamp(w.x*.12+.5,0.,1.)-.07*ns(w*1.3)-.012*ns(w*30.))*cut; if(cut>0.?e<0.:e<=0.) discard; }
  vec3 N=normalize(nn), V=normalize(eye-w); if(dot(N,V)<0.) N=-N;
  vec3 L=normalize(vec3(.35,.9,.45)); float df=max(dot(N,L),0.), rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),42.);
  float flt=1.-.8*abs(N.y); vec3 c=kk.rgb*(.05+df*.3*key)+rim*tint*.32*flt+sp*key*.1*flt+kk.rgb*kk.a;
  vec3 G=lp-w; float gd=length(G); G/=gd; c+=lc*(kk.rgb*(max(dot(N,G),0.)*.85+.1)+pow(max(dot(N,normalize(G+V)),0.),30.)*.12)/(1.+gd*gd/(lr*lr)*4.);
  c+=edge*(cut!=0.?.16*smoothstep(.012,0.,e):0.)+edge*glo*.09; c*=.35+.65*dim;
  c*=exp(-max(length(eye-w)-14.,0.)*.05);
  if(mir<0.) c*=.2*exp(-w.y*1.3);
  o=vec4(c,clamp(dim*1.5-.25+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.5*step(dim,.99),0.,1.)); }`;
const VS_GLO = HEAD + `
layout(location=0) in vec3 p; layout(location=1) in vec4 k; uniform mat4 VP; uniform vec2 off, rd; out vec4 kk;
void main(){ kk=k; vec3 w=p; if(max(abs(p.x),abs(p.z))<.36&&abs(p.y-rd.y-.62)<.36) w.y+=rd.x; vec4 q=VP*vec4(w,1.); q.xy+=off*q.w; gl_Position=q; }`;
const FS_GLO = HEAD + `in vec4 kk; uniform float D; out vec4 o; void main(){ o=vec4(kk.rgb*kk.a*kk.a*D,0.); }`;
// People: one upright card each, cut to a human outline, dark inside with light along the edges.
const VS_FIG = HEAD + MOVE + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 k; layout(location=3) in vec4 m; layout(location=4) in vec4 v;
uniform mat4 VP; uniform vec2 off; uniform vec3 eye; uniform float mir, ride; out vec2 u; out vec3 w; flat out vec4 kk, mm, mo; flat out vec3 rt; flat out float st, cut;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); float s=abs(b.w), f=fract(a.w+T*s); vec3 p=s<1e-5?a.xyz:mix(a.xyz,b.xyz,f); float ed=s<1e-5||m.w>.5?1.:smoothstep(0.,.05,f)*(1.-smoothstep(.95,1.,f)), go=s<1e-5?0.:1.;
  float r=fract(m.y*13.7); cut=0.;
  if(G<1.||twin>.5){
    if(twin>.5&&v.w>2.5){ float g=clamp((W-.28)/.56,0.,1.); if(inn>.5) ed=step(.86,W); else { p=mix(p,v.xyz,g*g*(3.-2.*g)); go=step(.002,g)*step(g,.998); ed=1.-step(.86,W); } } // the same person, walking from one picture into the other
    else if(twin>.5&&(v.w>1.5||m.w>1.5&&m.w<2.5)) cut=inn>.5?1.:-1.;
    else if(twin>.5&&v.w>.5){ float far=min(length(p-v.xyz)/5.,1.), g=inn>.5?1.-clamp((W-.3-.12*r)/(.2+.38*far),0.,1.):clamp((W-.02-.3*far-.06*r)/(.18+.42*far),0.,1.); float z=g*g*(3.-2.*g); p=mix(p,v.xyz+vec3(0.,0.,(r-.5)*.3),z); go=max(go,step(.002,g)*step(g,.998)); ed*=1.-smoothstep(.93,1.,g); }
    else { float g=part(p.x,r); ed*=inn>.5?max(0.,back(g)):g*g*(3.-2.*g); p.y+=sin(g*3.14159)*.09*k.w; } }
  vec3 d=eye-p; d.y=0.; d=normalize(d+vec3(1e-5,0,0)); rt=vec3(d.z,0.,-d.x); u=vec2((c.x-.5)*.72,c.y*1.06-.01); float h=k.w*ed, ph=T*7.5*(.85+m.y*.3)+m.y*40.; st=go*sin(ph);
  // at rest: weight shifts, the head turns, now and then a hand goes up
  float t=T*(.8+r*.5)+m.y*60.; mo=vec4(sin(t*.55)*.022+sin(t*1.3)*.007, sin(t*.4+2.)*.012+.006*sin(t*1.9), smoothstep(.55,.95,sin(t*.37+r*9.))*(1.-go), sin(t*2.6));
  if(m.w>1.5&&m.w<2.5) p.y+=ride+sin(T*.75)*.035; if(m.w>2.5) p.y+=lift(v.y); p.y+=go*abs(cos(ph))*.022*h; w=p+rt*u.x*h+vec3(0,u.y*h,0); kk=k; mm=m; vec4 q=VP*vec4(w.x,w.y*mir,w.z,1.); q.xy+=off*q.w; gl_Position=q; }`;
const FS_FIG = HEAD + `
in vec2 u; in vec3 w; flat in vec4 kk, mm, mo; flat in vec3 rt; flat in float st, cut; uniform vec3 eye, key, tint; uniform vec3 lp, lc; uniform float lr; uniform float W, mir; out vec4 o;
float cap(vec2 p, vec2 a, vec2 b, float r, float q){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(r,q,t); }
float un(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float body(vec2 p){ float v=mm.x, s=mm.y, side=s>.5?1.:-1.; p.x*=side; float sit=v>1.5?1.:0.;
  if(sit>.5) p.y=p.y<.3?p.y*1.55:p.y+.165;   // seated: shorter below the hip
  float sway=(s-.5)*.03+mo.x*side; p.x-=sway*p.y+(sit>.5?mo.x*p.y*p.y:0.);
  float d=length((p-vec2(.006+mo.y,.935))/vec2(.04,.056)); d=(d-1.)*.045;                               // head
  if(v>.5&&v<1.5) d=un(d,length((p-vec2(-.02+mo.y,.925))/vec2(.036,.05))*.04-.04,.02);                  // hair, for the gown
  d=un(d,cap(p,vec2(0,.9),vec2(0,.83),.02,.024),.02);                                              // neck
  float t=cap(p,vec2(-.07,.792),vec2(.07,.792),.03,.03); t=un(t,cap(p,vec2(0,.77),vec2(0,.63),.082,.07),.03); if(v<.5||v>1.5) t=un(t,cap(p,vec2(-.012,.6),vec2(.012,.485),.068,.07),.03); else t=un(t,cap(p,vec2(0,.62),vec2(0,.52),.056,.066),.03); d=un(d,t,.025);
  float bend=fract(s*7.3); vec2 el=mix(vec2(.128+st*.012,.64),vec2(.15,.7),mo.z), hn=bend>.5?vec2(.045+mo.w*.006,.655+mo.w*.01):vec2(.118+st*.045,.5+abs(st)*.02); hn=mix(hn,vec2(.125+mo.w*.012,.865),mo.z); d=un(d,min(cap(p,vec2(.09,.79),el,.026,.02),cap(p,el,hn,.02,.015)),.012);
  vec2 e2=vec2(-.126,.64); d=un(d,min(cap(p,vec2(-.09,.79),e2,.026,.02),cap(p,e2,vec2(-.122+st*.045,.5+abs(st)*.015),.02,.015)),.012);
  if(v>.5&&v<1.5){ float y=clamp((.58-p.y)/.55,0.,1.); float g=max(abs(p.x)-mix(.056,.125,y*y*.7+y*.3),max(p.y-.6,.02-p.y)); d=un(d,g,.02); }
  else { float a=st*.075, l1=max(0.,st)*.05, l2=max(0.,-st)*.05; vec2 k1=vec2(.04+a*.7,.27+l1*.5), k2=vec2(-.042-a*.7,.27+l2*.5); d=un(d,min(min(cap(p,vec2(.034,.5),k1,.046,.036),cap(p,k1,vec2(.042+a,.045+l1),.036,.027)),min(cap(p,vec2(-.034,.5),k2,.046,.036),cap(p,k2,vec2(-.046-a,.045+l2),.036,.027))),.012); d=min(d,min(cap(p,vec2(.042+a,.022+l1),vec2(.072+a,.018+l1),.018,.014),cap(p,vec2(-.046-a,.022+l2),vec2(-.074-a,.018+l2),.018,.014))); }
  return d; }
float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
void main(){
  float d=body(u), px=max(fwidth(u.x),1e-5), al=clamp(.5-d/px*.8,0.,1.); if(al<.05) discard;
  if(cut!=0.){ float e=(W-.14-.55*clamp(w.x*.12+.5,0.,1.)-.08*h2(floor(u*30.)))*cut; if(cut>0.?e<0.:e<=0.) discard; }
  float q=.004; vec2 g=vec2(body(u+vec2(q,0))-d,body(u+vec2(0,q))-d); g/=length(g)+1e-5; float r=smoothstep(-.034,.004,d);
  vec3 V=normalize(eye-w), N=normalize(rt*g.x*r*.8+vec3(0,1,0)*g.y*r*.45+V*(1.-r*.6)); vec3 G=lp-w; float gd=length(G); G/=gd; float at=1./(1.+gd*gd/(lr*lr)*4.);
  float lit=max(dot(N,normalize(vec3(.3,.85,.35))),0.); vec3 base=kk.rgb*mm.z;
  // clothes stay dark; skin, hair, a shirt front; the scene's colour only rims the edges
  vec2 b=u; b.x*=mm.y>.5?1.:-1.; b.x-=mo.x*(mm.y>.5?1.:-1.)*b.y; if(mm.x>1.5) b.y=b.y<.3?b.y*1.55:b.y+.165; float hd=smoothstep(.868,.876,b.y), back=step(.42,fract(mm.y*3.7));
  vec3 skin=mix(vec3(.62,.4,.29),vec3(.24,.13,.085),fract(mm.y*11.3)), hair=mix(vec3(.02,.016,.014),vec3(.13,.07,.035),fract(mm.y*5.1)), cloth=mix(vec3(.022,.026,.042),mix(vec3(.05,.024,.034),vec3(.03,.045,.05),fract(mm.y*13.)),fract(mm.y*2.9));
  if(mm.x>.5&&mm.x<1.5) cloth=mix(cloth*1.6,base*.16,.55); vec3 body3=cloth;
  if(back<.5&&mm.x!=1.) body3=mix(body3,vec3(.5,.48,.45),smoothstep(.004,-.004,max(abs(b.x)-(b.y-.66)*.22,b.y-.84))*step(.66,b.y));
  vec3 hc=back>.5?hair:mix(skin,hair,smoothstep(-.006,.006,b.y-.945+b.x*b.x*70.+b.x*(fract(mm.y*17.)-.5)*.35)); body3=mix(body3,hc,hd); if(back<.5) body3=mix(body3,skin,step(.835,b.y)*(1.-hd));
  float fold=mm.x>.5&&mm.x<1.5?.9+.1*sin(b.x*(95.-b.y*60.)+mm.y*9.)*smoothstep(.62,.35,b.y):1.; body3*=fold; if(back<.5) body3*=mix(1.,.72,hd*smoothstep(.93,.9,b.y)*.6+smoothstep(.876,.86,b.y)*step(.835,b.y));
  vec3 c=body3*(.16+.75*lit*key*.6+lc*at*(max(dot(N,G),0.)*mix(.9,1.2,hd)+.12)); c+=base*pow(r,5.)*(.03+.85*pow(max(dot(N,G),0.),2.)+.16*lit)*(.5+at);
  if(mir<0.) c*=.2*exp(-w.y*1.3); o=vec4(c,al); }`;
// Shafts of light: a soft-edged card along the beam that always faces the eye.
const VS_SHA = HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 k; uniform mat4 VP; uniform vec2 off; uniform vec3 eye; out vec3 u; out vec3 w; flat out vec4 kk;
void main(){ vec2 c=vec2(float(gl_VertexID&1)*2.-1.,(gl_VertexID>>1)&1); vec3 p=mix(a.xyz,b.xyz,c.y), x=normalize(cross(b.xyz-a.xyz,eye-p)); float r=mix(a.w,b.w,c.y); w=p+x*c.x*r; u=vec3(c.x*r,c.y*r,r); kk=k; vec4 q=VP*vec4(w,1.); q.xy+=off*q.w; gl_Position=q; }`;
const FS_SHA = HEAD + `
in vec3 u; in vec3 w; flat in vec4 kk; uniform float D, T; out vec4 o;
void main(){ float x=u.x/u.z, y=u.y/u.z, e=1.-x*x; float n=.8+.2*sin(w.x*3.1+T*.3+sin(w.y*2.3-T*.2)*1.5); o=vec4(kk.rgb*kk.a*kk.a*D*e*e*n*(1.-y*.92)*smoothstep(0.,.04,y),0.); }`;
const FS_BG = HEAD + `
in vec2 v; uniform vec3 tint; uniform vec2 off; uniform float T, asp; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){ vec2 p=(v*2.-1.-off)*vec2(asp,1.);
  float f=n(p*1.3+vec2(T*.03,0.))*.55+n(p*2.9-vec2(T*.05,T*.02))*.3+n(p*6.1)*.15;
  float g=exp(-dot(p*vec2(.62,.95),p*vec2(.62,.95)));
  vec3 c=vec3(.0055,.0085,.019)*(1.1-.4*v.y)+tint*g*(.018+.085*f*f); o=vec4(c,1.); }`;
const FS_TRAIL = HEAD + `in vec2 v; uniform sampler2D a, b; uniform float k; out vec4 o; void main(){ vec3 x=texture(a,v).rgb, y=texture(b,v).rgb*k; o=vec4(max(x,y),1.); }`;
const FS_DOWN = HEAD + `in vec2 v; uniform sampler2D a; uniform vec2 s; uniform float first; out vec4 o;
void main(){ vec3 c=texture(a,v).rgb*4.; c+=texture(a,v+s).rgb+texture(a,v-s).rgb+texture(a,v+vec2(s.x,-s.y)).rgb+texture(a,v-vec2(s.x,-s.y)).rgb; c/=8.;
  if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.25,1.3,l); c=min(c,vec3(6.)); } o=vec4(c,1.); }`;
const FS_UP = HEAD + `in vec2 v; uniform sampler2D a; uniform vec2 s; out vec4 o;
void main(){ vec3 c=vec3(0); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=texture(a,v+vec2(x,y)*s).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.,1.); }`;
const FS_OUT = HEAD + `
in vec2 v; uniform sampler2D a, b; uniform float T, bloom, fade, ab; uniform vec2 res; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 d=v-.5; vec2 e=d*dot(d,d)*ab;
  vec3 c=vec3(texture(a,v+e).r,texture(a,v).g,texture(a,v-e).b)+texture(b,v).rgb*bloom;
  c*=1.-dot(d,d)*.75; float pk=max(c.r,max(c.g,c.b))+1e-4, m=aces(vec3(pk*1.05)).r; c=mix(aces(c*1.05),c/pk*m,.62); c=mix(c,c*c*(3.-2.*c),.35); c=pow(c,vec3(1./2.2));
  float g=fract(sin(dot(gl_FragCoord.xy+fract(T)*61.7,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.028;
  o=vec4(c*fade,1.); }`;

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(...a);
const norm=a=>{const l=len(a)||1;return a.map(x=>x/l);}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a+(b-a)*t, mix3=(a,b,t)=>[0,1,2].map(i=>mix(a[i],b[i],t)), ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function viewProj(eye,at,fov,asp){
  const f=norm(sub(at,eye)), r=norm(cross(f,[0,1,0])), u=cross(r,f), t=1/Math.tan(fov*Math.PI/360), n=.1, z=80;
  const V=[r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0, -dot(r,eye),-dot(u,eye),dot(f,eye),1];
  const P=[t/asp,0,0,0, 0,t,0,0, 0,0,(z+n)/(n-z),-1, 0,0,2*z*n/(n-z),0], o=new Float32Array(16);
  for(let c=0;c<4;c++) for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=P[k*4+i]*V[c*4+k];o[c*4+i]=s;}
  return o;
}

export function lights(canvas, build, opt={}) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!opt.keep,preserveDrawingBuffer:!!opt.keep});
  if(!gl) return null;
  const hdr=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const phone=Math.min(innerWidth,innerHeight)<600, still=opt.still?0:1;
  const N=opt.count||(phone?22000:64000), Q=N/64000;
  const prog=(vs,fs)=>{ const p=gl.createProgram();
    for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p,x); }
    gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u={}; for(let i=0,k=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<k;i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);} return {p,u}; };
  const P={pts:prog(VS_PTS,FS_PTS),sol:prog(VS_SOL,FS_SOL),fig:prog(VS_FIG,FS_FIG),sha:prog(VS_SHA,FS_SHA),glo:prog(VS_GLO,FS_GLO),bg:prog(VS_QUAD,FS_BG),tr:prog(VS_QUAD,FS_TRAIL),dn:prog(VS_QUAD,FS_DOWN),up:prog(VS_QUAD,FS_UP),out:prog(VS_QUAD,FS_OUT)};
  const none=gl.createVertexArray();
  const buf=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b;};
  const attr=(i,n,s,o)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,s*4,o*4);};
  const made={};
  // scenes are built off the page's own thread, so a scroll never waits for one unless it gets there first
  let maker=null; const asked={};
  function prep(name,then=()=>{}){ if(made[name]||asked[name]) return then(); asked[name]=1;
    try { if(!maker){ maker=new Worker(new URL('./stage-build.js?v=fa5e22c6',import.meta.url),{type:'module'}); maker.calls={}; maker.onmessage=e=>{ const {name,s}=e.data, f=maker.calls[name]; if(s&&!made[name]&&!gl.isContextLost()) get(name,s); f?.(); }; maker.onerror=()=>{ const all=Object.values(maker.calls); maker.calls={}; all.forEach(f=>f()); }; } maker.calls[name]=then; maker.postMessage({name,N,Q}); } catch { then(); } }
  function get(name,ready){ if(made[name]) return made[name];
    const s=ready||build(name,N,Q,phone); gl.bindVertexArray(null); const m={...s,name,pb:buf(s.pts)};
    m.sv=gl.createVertexArray(); gl.bindVertexArray(m.sv); buf(s.solid); for(const [i,n,t,z,o] of [[0,3,gl.FLOAT,false,0],[1,3,gl.BYTE,true,12],[2,4,gl.UNSIGNED_SHORT,true,16],[3,4,gl.FLOAT,false,24],[4,4,gl.FLOAT,false,40]]){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,t,z,56,o); } m.sn=s.solid.length/14;
    const cards=(d,n)=>{ const v=gl.createVertexArray(); gl.bindVertexArray(v); buf(d); for(let i=0;i<n;i++){ attr(i,4,n*4,i*4); gl.vertexAttribDivisor(i,1); } return [v,d.length/(n*4)]; }; [m.fv,m.fn]=cards(s.fig,5); [m.hv,m.hn]=cards(s.sha,3);
    m.gv=gl.createVertexArray(); gl.bindVertexArray(m.gv); buf(s.glow); attr(0,3,7,0);attr(1,4,7,3); m.gn=s.glow.length/7;
    gl.bindVertexArray(null); m.pts=m.solid=m.glow=m.fig=m.sha=null; return made[name]=m; }
  const pairs={};
  function pair(a,b){ const k=a.name+'>'+b.name; if(pairs[k]) return pairs[k]; const v=gl.createVertexArray(); gl.bindVertexArray(v);
    [a,b].forEach((m,j)=>{gl.bindBuffer(gl.ARRAY_BUFFER,m.pb);for(let i=0;i<3;i++)attr(j*3+i,4,12,i*4);}); gl.bindVertexArray(null); return pairs[k]=v; }
  // targets
  let W=0,H=0,scale=1,frac=1,R=null; const LV=phone?5:6;
  function tex(w,h){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w,h}; }
  function size(){
    const d=Math.min(devicePixelRatio||1,phone?2:1.5)*scale, w=Math.max(2,Math.round(canvas.clientWidth*d)), h=Math.max(2,Math.round(canvas.clientHeight*d));
    if(w===W&&h===H&&R) return; W=canvas.width=w; H=canvas.height=h;
    if(R){ [R.a,R.x,R.y,...R.d,...R.u].forEach(q=>{gl.deleteTexture(q.t);gl.deleteFramebuffer(q.f);}); gl.deleteRenderbuffer(R.c);gl.deleteRenderbuffer(R.z);gl.deleteFramebuffer(R.ms); }
    R={a:tex(W,H),x:tex(W,H),y:tex(W,H),d:[],u:[]};
    for(let i=1;i<=LV;i++){const a=Math.max(1,W>>i),b=Math.max(1,H>>i);R.d.push(tex(a,b));R.u.push(tex(a,b));}
    const fmt=hdr?gl.RGBA16F:gl.RGBA8, sm=Math.min(phone?2:4,gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)?.[0]||0);
    R.c=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,R.c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,sm,fmt,W,H);
    R.z=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,R.z);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,sm,gl.DEPTH_COMPONENT24,W,H);
    R.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,R.ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,R.c);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,R.z);
    fresh=true; }
  const bind=(g,i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t);gl.uniform1i(g,i);};
  const quad=(q,f)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);gl.viewport(0,0,f?f.w:W,f?f.h:H);gl.drawArrays(gl.TRIANGLES,0,3);};
  // state
  let A,B,M=1,queue=null,camA,camB,C=1,now=null,T=opt.at||0,last=0,fresh=true,fade=still?0:1,yaw=0,yawTo=0,raf=0,run=false,slow=0,crawl=0,house=0,houseTo=0,frames=0,sum=0,cnt=0,capped=false,tries=[],dur=1.75,held=false,rush=1;
  let up=0; const ptr=[9,9,0,0],pt=[9,9,0],rip=[0,0,9];
  const cam=(m,n)=>({...(m.cams?.[n]||m.cams.main)});
  function live(){ const e=ease(C); if(!camA) return camB; return {eye:mix3(camA.eye,camB.eye,e),at:mix3(camA.at,camB.at,e),fov:mix(camA.fov,camB.fov,e),ap:mix(camA.ap,camB.ap,e),off:[mix(camA.off[0],camB.off[0],e),mix(camA.off[1],camB.off[1],e)],far:mix(camA.far,camB.far,e)}; }
  function shape(c,o){ const port=canvas.clientWidth/canvas.clientHeight<.8; return {ap:.05,fov:34,...c,off:port?[0,o?.py??.42]:[o?.x??c.x??.3,o?.y??0],far:port?(c.far||1.55)*(o?.far||1):Math.max(1,Math.min(1.5,1.62/(canvas.clientWidth/canvas.clientHeight)))}; }
  // the page's scroll holds the change part way: m is 0 at the first scene and 1 at the second
  function scrub(a,b,m){
    const one=x=>[get(x[0]),shape(cam(get(x[0]),x[1]),x[2])]; queue=null; rush=1;
    if(m<=0||m>=1){ const [s,c]=one(m<=0?a:b); if(A!==s||B!==s){ A=B=s; } M=1; C=1; camA=null; camB=c; held=false; return; }
    const [p,c]=one(a),[q,d]=one(b); A=p; B=q; camA=c; camB=d; M=C=m; held=true; }
  function go(name,camName='main',o={}){
    held=false; rush=1;
    const m=get(name), c=shape(cam(m,camName),o);
    if(!B){ A=B=m; M=1; camB=c; C=1; return; }
    const same=camB&&JSON.stringify(c)===JSON.stringify(camB);
    if(m!==B){ if(M<1){ if(m===A&&M<.5){ [A,B]=[B,A]; M=1-M; } else if(M<.4) B=m; else { queue=[name,camName,o]; return; } } else { A=B; B=m; M=0; } dur=A.name.replace('Fix','')===B.name.replace('Fix','')?3.4:2; }
    queue=null; if(!same){ camA=live(); camB=c; C=0; }
    if(!still||opt.cut){ M=1; C=1; A=B; fresh=true; }
  }
  function frame(t){
    if(run) raf=requestAnimationFrame(frame);
    const raw=(t-last)/1000||.016, dt=Math.min(.05,raw); last=t; crawl=raw>.14&&raw<6?crawl+1:0; if(crawl>4&&run&&!opt.keep&&opt.tooSlow){ stop(); opt.tooSlow(); return; } size(); if(!B) return;
    if(still) T+=dt; if(fade<1) fade=Math.min(1,fade+dt/.35);
    if(!held&&M<1){ M=Math.min(1,M+dt*rush/(queue?.5:dur)); if(M===1){ A=B; if(queue){const q=queue;queue=null;go(...q);} } }
    if(!held&&C<1) C=Math.min(1,C+dt*rush/(dur*1.05));
    yaw+=(yawTo-yaw)*Math.min(1,dt*3); for(let i=0;i<3;i++) ptr[i]+=(pt[i]-ptr[i])*Math.min(1,dt*(i<2?9:4)); rip[2]+=dt;
    house+=still?(houseTo-house)*Math.min(1,dt*3.5):houseTo-house;
    draw(); frames++;
    if(run&&!opt.keep&&frames>30&&!document.hidden){ // keep it smooth: drop resolution first, then lights
      sum+=raw; cnt++; if(dt>.0235) slow++; else if(dt<.018) slow=Math.max(0,slow-.5);
      if(slow>24&&!(capped&&dt<.045)){ const avg=sum/cnt; sum=cnt=0; slow=0; frames=0; tries.push(avg); if(tries.length===3&&avg>tries[0]*.9){ scale=1; capped=true; return; }
        if(scale>.55) scale=Math.max(.55,scale*.8); else if(frac>.45) frac=Math.max(.45,frac*.75); else if(dt>.045&&opt.tooSlow){ stop(); opt.tooSlow(); return; } } }
  }
  function draw(){
    const c0=live(), c={...c0,off:[c0.off[0],c0.off[1]+up/Math.max(1,canvas.clientHeight)]}, asp=W/H, d0=sub(c.eye,c.at), mv=A===B?0:Math.sin(Math.PI*Math.min(1,M))*still, pairUp=A.name.replace('Fix','')===B.name.replace('Fix',''), a=still*(yaw+Math.sin(T*.19)*.085)+mv*(pairUp?.2:.55)+ptr[0]*(ptr[2]>.01?.02*ptr[2]:0), cs=Math.cos(a), sn=Math.sin(a);
    const d=[d0[0]*cs+d0[2]*sn,d0[1]+still*Math.sin(T*.23)*.16+mv*(pairUp?.25:1.1),-d0[0]*sn+d0[2]*cs].map(x=>x*c.far*(1+still*.022*Math.sin(T*.31))*(1-mv*(pairUp?.13:.24))), eye=[0,1,2].map(i=>c.at[i]+d[i]);
    const vp=viewProj(eye,c.at,c.fov,asp), focus=len(d), px=H/(2*Math.tan(c.fov*Math.PI/360)), e=ease(M), tint=mix3(A.tint,B.tint,e).map(x=>x*(1+house*3.2)), key=mix3(A.key,B.key,e).map(x=>x*(1+house*1.3)), mirror=!(A.mirror===false||B.mirror===false), twin=A!==B&&!A.travel&&A.name.replace('Fix','')===B.name.replace('Fix','')?1:0;
    const fl=1+still*(.05*Math.sin(T*7.3)*Math.sin(T*2.1)+.04*Math.sin(T*3.7)); const NL={p:[0,5,2],c:[0,0,0],r:4}, la=A.lamp||NL, lb=B.lamp||NL, lamp=u=>{ gl.uniform3fv(u.lp,mix3(la.p,lb.p,e)); gl.uniform3fv(u.lc,mix3(la.c,lb.c,e).map(x=>x*fl)); gl.uniform1f(u.lr,mix(la.r,lb.r,e)); };
    gl.bindVertexArray(none); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,R.ms); gl.viewport(0,0,W,H); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.bg.p); gl.uniform3fv(P.bg.u.tint,tint); gl.uniform2fv(P.bg.u.off,c.off); gl.uniform1f(P.bg.u.T,T); gl.uniform1f(P.bg.u.asp,asp); gl.drawArrays(gl.TRIANGLES,0,3);
    const rise=twin&&A.ride!=null?B.ride-A.ride:0, lifted=m=>A===B?0:m===A?e*rise:(e-1)*rise, rd=m=>m.ride!=null?[lifted(m)+Math.sin(T*.75)*.035,m.ride]:[0,-99]; // something that moves between before and after, like the balloon
    const S=(twin?[[A,Math.max(0,1-M/.5)],[B,Math.min(1,Math.max(0,(M-.15)/.5))]]:[[A,A===B?1:1-Math.min(1,M/.56)],[B,A===B?0:Math.max(0,(M-.4)/.6)]]).filter(x=>x[1]>0), OP=twin?[[A,1],[B,1]]:S, none3=[0,0,0], ws=mix3(A.wind||none3,B.wind||none3,e);
    const move=(u,m,k)=>{ gl.uniform1f(u.G,k); gl.uniform1f(u.inn,m===B&&A!==B?1:0); gl.uniform1f(u.twin,twin); gl.uniform1f(u.W,M); gl.uniform1f(u.ride,lifted(m)); if(u.gather) gl.uniform3fv(u.gather,m.gather||[0,1,0]); if(u.wind) gl.uniform3fv(u.wind,ws); };
    const solids=mir=>{ const u=P.sol.u; gl.useProgram(P.sol.p); gl.depthFunc(gl.LEQUAL); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.uniformMatrix4fv(u.VP,false,vp); gl.uniform2fv(u.off,c.off); gl.uniform1f(u.mir,mir); gl.uniform3fv(u.eye,eye); gl.uniform3fv(u.key,key); gl.uniform3fv(u.tint,tint); gl.uniform1f(u.T,T); lamp(u);
      for(const [m,k] of OP) if(m.sn){ gl.uniform3fv(u.edge,m.edge||[1.7,1.12,.55]); move(u,m,k); if(k<1&&!twin) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(m.sv); gl.drawArrays(gl.TRIANGLES,0,m.sn); }
      const f=P.fig.u; gl.useProgram(P.fig.p); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniformMatrix4fv(f.VP,false,vp); gl.uniform2fv(f.off,c.off); gl.uniform1f(f.mir,mir); gl.uniform1f(f.T,T); gl.uniform3fv(f.eye,eye); gl.uniform3fv(f.key,key); lamp(f);
      for(const [m,k] of OP) if(m.fn){ move(f,m,k); gl.bindVertexArray(m.fv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,m.fn); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); };
    const pts=mir=>{ const u=P.pts.u; gl.useProgram(P.pts.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false);
      gl.uniformMatrix4fv(u.VP,false,vp); gl.uniform2fv(u.off,c.off); gl.uniform1f(u.T,T); gl.uniform1f(u.M,A===B?0:M); gl.uniform2fv(u.ra,rd(A)); gl.uniform2fv(u.rb,rd(B)); gl.uniform3fv(u.wind,ws); gl.uniform1f(u.vary,twin); gl.uniform1f(u.px,px); gl.uniform1f(u.focus,focus); gl.uniform1f(u.ap,c.ap*(phone?.75:1)); gl.uniform1f(u.mir,mir); gl.uniform1f(u.still,still); gl.uniform1f(u.asp,asp); gl.uniform1f(u.maxPt,H*.07); gl.uniform4fv(u.ptr,ptr); gl.uniform3fv(u.rip,rip);
      gl.bindVertexArray(pair(A,B)); gl.drawArrays(gl.POINTS,0,Math.floor(N*frac)); };
    if(mirror){ if(A.solidMirror!==false&&B.solidMirror!==false) solids(-1); pts(-1); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); }
    solids(1); pts(1);
    gl.useProgram(P.glo.p); gl.uniformMatrix4fv(P.glo.u.VP,false,vp); gl.uniform2fv(P.glo.u.off,c.off);
    for(const [m,k] of S) if(m.gn){ gl.uniform1f(P.glo.u.D,k); gl.uniform2fv(P.glo.u.rd,rd(m)); gl.bindVertexArray(m.gv); gl.drawArrays(gl.TRIANGLES,0,m.gn); }
    gl.useProgram(P.sha.p); gl.uniformMatrix4fv(P.sha.u.VP,false,vp); gl.uniform2fv(P.sha.u.off,c.off); gl.uniform3fv(P.sha.u.eye,eye); gl.uniform1f(P.sha.u.T,T);
    for(const [m,k] of S) if(m.hn){ gl.uniform1f(P.sha.u.D,k); gl.bindVertexArray(m.hv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,m.hn); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindVertexArray(none);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.a.f); gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
    gl.useProgram(P.tr.p); bind(P.tr.u.a,0,R.a); bind(P.tr.u.b,1,R.y); gl.uniform1f(P.tr.u.k,fresh||!still?0:.35+.4*Math.sin(Math.min(1,M)*Math.PI)*(1-twin)); quad(P.tr,R.x); [R.x,R.y]=[R.y,R.x]; fresh=false;
    const src=R.y; gl.useProgram(P.dn.p);
    for(let i=0;i<LV;i++){ const s=i?R.d[i-1]:src; bind(P.dn.u.a,0,s); gl.uniform2f(P.dn.u.s,.75/s.w,.75/s.h); gl.uniform1f(P.dn.u.first,i?0:1); quad(P.dn,R.d[i]); }
    gl.useProgram(P.up.p); let prev=R.d[LV-1];
    for(let i=LV-2;i>=0;i--){ // copy this level down, then add the wider one
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.d[i].f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.u[i].f); gl.blitFramebuffer(0,0,R.d[i].w,R.d[i].h,0,0,R.u[i].w,R.u[i].h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); bind(P.up.u.a,0,prev); gl.uniform2f(P.up.u.s,1/prev.w,1/prev.h); quad(P.up,R.u[i]); gl.disable(gl.BLEND); prev=R.u[i]; }
    gl.useProgram(P.out.p); const u=P.out.u; bind(u.a,0,src); bind(u.b,1,prev); gl.uniform1f(u.T,still?T:0); gl.uniform1f(u.bloom,.19); gl.uniform1f(u.ab,.012+.02*Math.sin(Math.min(1,M)*Math.PI)*still*(1-twin)); gl.uniform1f(u.fade,fade); quad(P.out,null);
  }
  const start=()=>{ if(!run&&!document.hidden){ run=true; last=performance.now(); raf=requestAnimationFrame(frame); } }, stop=()=>{ run=false; cancelAnimationFrame(raf); };
  document.addEventListener('visibilitychange',()=>{ if(!still) return; document.hidden?stop():start(); });
  return { go, scrub, prep, raise(k){ up=k; }, hurry(){ rush=3; }, at:()=>held||queue?.5:Math.min(M,C), get, start, stop, turn:v=>{yawTo=v;}, house(on,now){ houseTo=on?1:0; if(now) house=houseTo; }, reshape(){ if(B&&camB) fresh=true; },
    point(x,y,on){ if(on&&pt[2]===0){ptr[0]=x;ptr[1]=y;} if(on){pt[0]=x;pt[1]=y;} pt[2]=on?1:0; }, ripple(x,y){ rip[0]=x;rip[1]=y;rip[2]=0; },
    once(t){ if(t!=null) T=t; fresh=true; last=performance.now(); fade=1; frame(last+16); }, skip(s){ for(let i=0;i<s*60;i++){ T+=1/60; if(M<1){M=Math.min(1,M+1/60/dur);if(M===1)A=B;} if(C<1)C=Math.min(1,C+1/60/dur);} },
    info:()=>({scale,frac,W,H,N,name:B?.name,M}) };
}
