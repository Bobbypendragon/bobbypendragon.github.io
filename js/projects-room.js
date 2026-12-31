/* One room, two lights. The room was drawn once by a path tracer, one picture for each kind of lamp; this mixes them
   live, so the lamps can be turned up and down, and draws the plan on the floor. Plain WebGL 2, no libraries. */
import { CAM, PLAN } from "./projects-scene.js?v=18c04d5d";
const QUAD = `#version 300 es
out vec2 p; void main(){ p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const COMMON = `#version 300 es
precision highp float;
uniform float T, V, W, asp; uniform vec2 eye;   // time, view (0 evening, 1 thinking), the front of the change, where you look from
vec2 shift(float z){ return eye*(1./z-1./7.); }
float front(float d){ return smoothstep(W+.05,W-.05,d); }
vec3 film(vec3 x){ x=max(vec3(0),x); x=mix(vec3(dot(x,vec3(.25,.6,.15))),x,.92); x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
float seg(vec2 p, vec2 a, vec2 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }`;
const FRAG = COMMON + `
in vec2 p; out vec4 o;
uniform sampler2D cand, str, cool, think, data, near, plan, ring; uniform vec4 fit, box; uniform mat3 toFloor; uniform vec3 view; uniform vec4 area; uniform vec2 px;
vec3 dec(vec3 e){ e=pow(e,vec3(2.2)); return e/max(vec3(.012),1.-e); }
float noise(float t){ float i=floor(t), f=fract(t); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
vec3 mixed(vec3 c, vec3 s, vec3 b, vec3 k, float v, float fl){
  vec3 a=c*1.15*fl+s*1.12+b*vec3(.62,.60,.66);
  vec3 n=mix(b,vec3(dot(b,vec3(.3,.5,.2)))*vec3(.42,.72,1.50),.74);
  vec3 kk=mix(k,vec3(dot(k,vec3(.45,.45,.1)))*vec3(1.12,1.,.80),.86);
  vec3 g=c*vec3(.34,.33,.36)*fl+dot(s,vec3(.4,.4,.2))*vec3(.022,.040,.098)+n*1.04+kk*.76+vec3(.0025,.0055,.015);
  return mix(a,g,v); }
void main(){
  vec2 u=(p-.5)*fit.xy+fit.zw; u.y=1.-u.y;                                    // where we are in the picture, from its top left
  vec2 q=u; float d=texture(data,vec2(q.x*.5,.8+q.y*.2)).r; float z=2.+13.*d; q=u+shift(z); d=texture(data,vec2(clamp(q.x,0.,.999)*.5,.8+q.y*.2)).r; z=2.+13.*d; q=u+shift(z);
  float w=texture(data,vec2(.5+clamp(q.x,.001,1.)*.5,.8+q.y*.2)).r; q.x+=w*.0016*sin(T*.8+q.x*17.)*step(.001,abs(eye.x)+abs(eye.y)+T*.001);
  vec3 f=toFloor*vec3(q.x*2.-1.,1.-q.y*2.,1.); vec2 at=f.xy/f.z; float bare=texture(data,vec2(q.x,q.y*.4)).r; d=mix(d,(dot(view,vec3(at,1.))-2.)/13.,step(.5,bare));   // bare floor knows its distance exactly
  float v=front(d), a0=q.x*5.+q.y*2., i0=floor(a0), f0=smoothstep(0.,1.,a0-i0), fl=1.+.17*(mix(noise(T*6.+i0*13.),noise(T*6.+i0*13.+13.),f0)-.5)+.08*(noise(T*2.3)-.5);
  vec3 c=mixed(dec(texture(cand,q).rgb),dec(texture(str,q).rgb),dec(texture(cool,q).rgb),dec(texture(think,q).rgb)*(.92+.08*sin(T*2.)),v,fl);
  float e=texture(data,vec2(q.x,.4+q.y*.4)).r, line=exp(-pow((d-W)/.012,2.))*step(-.04,W)*step(W,1.12);
  c+=vec3(.34,.50,.86)*e*(.62*v+1.6*line)*(1.-.5*d)/(1.+2.5*dot(c,vec3(.33)));
  // the plan, laid on the floor and hidden by whatever stands on it
  vec2 g=(at-area.xy)/area.zw; float on=bare*v;
  if(on>.004){ vec4 a=texture(plan,g); vec4 r=texture(ring,g); float s=a.g/max(a.b,.02), acc=step(.5,s), k=fract(s*2.)*26., dash=mix(1.,smoothstep(.06,.14,fract(k))*smoothstep(.74,.66,fract(k)),acc), grow=smoothstep(0.,.02,V*1.15-fract(s*2.)), m=smoothstep(.35,.75,a.b);
    c+=on*vec3(.30,.46,.80)*a.r*.55; vec3 col=mix(vec3(.70,.065,.035),vec3(1.5,1.52,1.55),acc); c=mix(c,col*1.15,on*m*grow*dash); c=mix(c,vec3(.80,.075,.04),on*smoothstep(.3,.7,r.r)*V); c=mix(c,vec3(1.12,.42,.03),on*smoothstep(.3,.7,r.g)*V); }
  // the near table, closer than everything else
  vec2 n=u+shift(3.6); vec2 b=(n-box.xy)/(box.zw-box.xy);
  if(b.x>0.&&b.x<(box.z>.98?1.2:1.)&&b.y>0.&&b.y<(box.w>.98?1.2:1.)){ b=clamp(b,.003,.997); vec2 t=vec2(.5,1./3.); float al=texture(near,(b+vec2(0,2))*t).r, nv=front(.13); vec3 m=mixed(dec(texture(near,b*t).rgb),dec(texture(near,(b+vec2(1,0))*t).rgb),dec(texture(near,(b+vec2(0,1))*t).rgb),dec(texture(near,(b+vec2(1,1))*t).rgb),nv,fl); m+=vec3(.34,.50,.86)*texture(near,(b+vec2(1,2))*t).r*(.30*nv+1.2*exp(-pow((.13-W)/.02,2.))); c=c*(1.-al)+m; }
  c+=vec3(1.5,.86,.24)*line*.16;
  vec2 k=p-.5; c*=1.-.55*dot(k,k); c*=mix(1.22,1.30,v); c=film(c); c+=(h1(dot(gl_FragCoord.xy,vec2(12.9,78.2))+fract(T))-.5)*.014; o=vec4(c,1); }`;
const DOTS = COMMON + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 vp; uniform vec4 fit; uniform float size; out float al;
void main(){ vec3 w=a.xyz+vec3(.25*sin(T*.11+b.y*40.),.25*cos(T*.09+b.y*70.),.18*sin(T*.13+b.y*90.));
  vec4 c=vp*vec4(w,1.); vec2 u=vec2(c.x/c.w*.5+.5,.5-c.y/c.w*.5)-shift(c.w); u.y=1.-u.y; vec2 s=(u-fit.zw)/fit.xy; gl_Position=vec4(s*2.,0,1);
  gl_PointSize=size*(.03+.10*b.z)*7./c.w*(1.+2.2*abs(1.-c.w/6.5)); al=(.10+.22*b.z)*(1.-.75*V)/(1.+3.*abs(1.-c.w/6.5)); }`;
const DOTF = COMMON + `
in float al; out vec4 o; void main(){ float a=smoothstep(1.,.35,length(gl_PointCoord*2.-1.))*al; o=vec4(vec3(1.,.72,.38)*a,0.); }`;
const inv3 = m => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D); };
const AREA = [-6.6, -6.6, 13.4, 11.8];

/* The plan is drawn like a floor plan, on two hidden pages: lines and routes, then the line of people. */
function plans() {
  const S = 1792 / AREA[2], page = () => { const c = document.createElement("canvas"); c.width = 1792; c.height = Math.round(AREA[3] * S); const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter"; g.lineCap = "round"; g.lineJoin = "round"; return [c, g]; };
  const X = x => (x - AREA[0]) * S, Y = y => (y - AREA[1]) * S, [a, g] = page(), [b, r] = page();
  g.strokeStyle = "rgb(70,0,0)"; g.lineWidth = .014 * S; g.beginPath(); for (let i = -6; i <= 6; i++) { g.moveTo(X(i), 0); g.lineTo(X(i), a.height); } for (let i = -6; i <= 5; i++) { g.moveTo(0, Y(i)); g.lineTo(a.width, Y(i)); } g.stroke();
  g.strokeStyle = "rgb(255,0,0)"; g.lineWidth = .026 * S; for (const [x, y, R] of PLAN.tables) for (const k of [R + .06, 1.36]) { g.beginPath(); g.arc(X(x), Y(y), k * S, 0, 7); g.stroke(); }
  const [q, , acc] = PLAN.routes.map(v => v.pts), L = p => p.reduce((s, v, i) => i ? s + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0, 0);
  const draw = (pts, s0, s1) => { const n = L(pts); let s = 0; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0); g.lineCap = "butt"; g.lineWidth = (s0 < .5 ? .13 : .085) * S; g.globalCompositeOperation = "source-over"; g.strokeStyle = `rgb(0,${Math.round(255 * (s0 + (s1 - s0) * (s + l / 2) / n))},255)`; g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x1 + (x1 - x0) * .12), Y(y1 + (y1 - y0) * .12)); g.stroke(); s += l; } };
  draw(q, .01, .48); draw(acc, .52, .99);
  r.strokeStyle = "rgb(255,0,0)"; r.lineWidth = .10 * S; for (const [x, y] of PLAN.queue) { r.beginPath(); r.arc(X(x), Y(y), .31 * S, 0, 7); r.stroke(); }
  r.fillStyle = "rgb(0,255,0)"; r.beginPath(); r.arc(X(PLAN.marks.me[0]), Y(PLAN.marks.me[1]), .42 * S, 0, 7); r.fill();   // I am the amber dot here too
  return [a, b];
}
const picture = src => { const i = new Image(); i.decoding = "async"; i.src = src; return i.decode().then(() => i); };

export async function openRoom(canvas, kind, focusY, alive) {
  const C = CAM[kind], gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }); if (!gl) throw new Error("no WebGL 2");
  const names = ["cand", "string", "cool", "think", "data", "near"], files = names.map(n => picture(new URL(`../img/room/${kind}-${n}.webp`, import.meta.url).href));
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
  const P = prog(QUAD, FRAG), D = prog(DOTS, DOTF); await new Promise(r => setTimeout(r, 0));
  for (const p of [P, D]) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader: " + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join());
  const U = p => { const c = {}; return n => c[n] ??= gl.getUniformLocation(p, n); }, uP = U(P), uD = U(D);
  const tex = (unit, src, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mip ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mip ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); } };
  for (let i = 0; i < 6; i++) { const im = await files[i]; if (!alive()) return null; tex(i, im); await new Promise(r => setTimeout(r, 0)); }   // one upload at a time, so nothing stutters
  const [a, b] = plans(); tex(6, a, true); tex(7, b, true);
  gl.useProgram(P); ["cand", "str", "cool", "think", "data", "near", "plan", "ring"].forEach((n, i) => gl.uniform1i(uP(n), i));
  const m = C.vp, vp = [0, 1, 2, 3].flatMap(c => [0, 1, 2, 3].map(r => m[r][c])), hom = inv3([m[0][0], m[0][1], m[0][3], m[1][0], m[1][1], m[1][3], m[3][0], m[3][1], m[3][3]]);
  gl.uniformMatrix3fv(uP("toFloor"), false, [hom[0], hom[3], hom[6], hom[1], hom[4], hom[7], hom[2], hom[5], hom[8]]); gl.uniform4fv(uP("area"), AREA); gl.uniform3f(uP("view"), m[3][0], m[3][1], m[3][3]); gl.uniform4fv(uP("box"), C.near); gl.useProgram(D); gl.uniformMatrix4fv(uD("vp"), false, vp);
  // dust in the lamplight
  const pts = []; for (let i = 0; i < 70; i++) { const r = n => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); }; pts.push(-3 + 7 * r(1), -5.6 + 8 * r(2), .9 + 2.4 * r(3), 0, 4, r(4), r(5) ** 3, 0); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
  let w = 0, h = 0, fit = [1, 1, .5, .5];
  return {
    size(W, H, scale) { w = canvas.width = Math.round(W * scale); h = canvas.height = Math.round(H * scale); fit = cover(C, W, H, focusY); },
    draw(T, V, front, eye) {
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
      for (const [p, u] of [[P, uP], [D, uD]]) { gl.useProgram(p); gl.uniform1f(u("T"), T); gl.uniform1f(u("V"), V); gl.uniform1f(u("W"), front); gl.uniform2f(u("eye"), eye[0], eye[1]); gl.uniform4fv(u("fit"), fit); }
      gl.uniform1f(uD("size"), h / fit[1] * .1); gl.useProgram(P); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(D); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, 70);
    },
    close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  };
}
/* the same crop as the still picture (object-fit: cover): the part shown, and its middle counted from the bottom */
export function cover(C, W, H, focusY) { const s = Math.max(W / C.w, H / C.h), a = W / (C.w * s), b = H / (C.h * s); return [a, b, .5, 1 - (b / 2 + (1 - b) * focusY)]; }
/* where a point of the room falls on the screen */
export function place(kind, at, W, H, focusY, eye = [0, 0]) { const C = CAM[kind], m = C.vp, v = m.map(r => r[0] * at[0] + r[1] * at[1] + r[2] * at[2] + r[3]), k = 1 / v[3] - 1 / 7, u = v[0] / v[3] * .5 + .5 - eye[0] * k, t = .5 - v[1] / v[3] * .5 - eye[1] * k, f = cover(C, W, H, focusY); return [((u - f[2]) / f[0] + .5) * W, ((t - (1 - f[3])) / f[1] + .5) * H]; }
export { PLAN };
