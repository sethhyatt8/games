// How things are drawn: nothing has light of its own, a surface shows only while sound is passing over it.
import * as THREE from 'three';
import { W, H, X0, Z0, X1, Z1, Field } from './cave.js';
export const LOUD = 6, SOFT = 16;
const data = new Uint16Array(W * H * LOUD), tex = new THREE.DataArrayTexture(data, W, H, LOUD);
tex.format = THREE.RedFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 2; tex.needsUpdate = true;
const vec4s = n => Array.from({ length: n }, () => new THREE.Vector4());
export const U = { uF: { value: tex }, uL0: { value: vec4s(LOUD) }, uL1: { value: vec4s(LOUD) }, uL2: { value: vec4s(LOUD) }, uS0: { value: vec4s(SOFT) }, uS1: { value: vec4s(SOFT) }, uN: { value: 0 }, uDay: { value: 0 }, uTime: { value: 0 } };

/* loud sounds bend round corners (a Field each); soft ones are small enough to be plain spheres */
export const loud = Array.from({ length: LOUD }, (_, i) => ({ i, on: false, f: new Field(), front: 0, age: 1e9 })), soft = [];
export function emit(p, o) {
  let s = loud.find(l => !l.on) || loud.reduce((a, b) => (a.age / a.keep > b.age / b.keep ? a : b));
  Object.assign(s, { on: true, x: p.x, y: p.y, z: p.z, R: 14, amp: 1, color: IVORY, speed: 11, front: 0, prev: 0, age: 0, fade: .24, kind: 'sound', hit: new Set() }, o); s.keep = s.R / s.speed + 2.4 / s.fade;
  s.f.run(p.x, p.z, s.R + 1.5); const g = s.f.g, at = s.i * W * H; for (let i = 0; i < g.length; i++) data[at + i] = g[i] > 900 ? 25552 : THREE.DataUtils.toHalfFloat(g[i]);
  tex.addLayerUpdate(s.i); tex.needsUpdate = true; return s;
}
export const reach = (s, p) => { const g = s.f.at(p.x, p.z), h = Math.hypot(p.x - s.x, p.z - s.z); return Math.hypot(Math.max(g < h + .8 ? h : g, h), p.y - s.y); };
export function blip(p, o) { if (soft.length >= SOFT) soft.shift(); soft.push({ x: p.x, y: p.y, z: p.z, R: 2.5, amp: .5, color: IVORY, age: 0, speed: 4.5, ...o }); }
export const IVORY = new THREE.Color(1, .8, .53), RED = new THREE.Color(1, .1, .035), DRIP = new THREE.Color(.3, .62, .72);
export function flow(dt) {
  for (const s of loud) { if (s.on) { s.prev = s.front; s.front += s.speed * dt; s.age += dt; if (s.age > s.keep) s.on = false; }
    U.uL0.value[s.i].set(s.x || 0, s.y || 0, s.z || 0, s.front); const k = s.on ? s.amp * Math.min(1, (s.keep - s.age) / 1.5) : 0, c = s.color || IVORY; U.uL1.value[s.i].set(c.r * k, c.g * k, c.b * k, s.on ? s.R : 0); U.uL2.value[s.i].set(s.speed || 1, s.fade || 1, 0, 0); }
  for (let i = soft.length; i--;) { soft[i].age += dt; if (soft[i].age > soft[i].R / soft[i].speed + 1.8) soft.splice(i, 1); }
  U.uN.value = soft.length; soft.forEach((s, i) => { U.uS0.value[i].set(s.x, s.y, s.z, s.age * s.speed); U.uS1.value[i].set(s.color.r * s.amp, s.color.g * s.amp, s.color.b * s.amp, s.R); });
}
export function hush() { for (const s of loud) s.on = false; soft.length = 0; flow(0); }

const vert = `
uniform highp sampler2DArray uF; varying vec3 vP, vN; varying vec4 vA; varying vec2 vB; varying vec3 vO;
void main(){ mat4 m = modelMatrix;
#ifdef USE_INSTANCING
 m = m * instanceMatrix;
#endif
 vec4 w = m * vec4(position,1.); vP = w.xyz; vO = position; vN = normalize(mat3(m) * (normal / vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
 vec2 q = (w.xz + vN.xz*.25 - vec2(${X0}.,${Z0}.)) / vec2(${X1 - X0}.,${Z1 - Z0}.);
 vA = vec4(texture(uF,vec3(q,0.)).r, texture(uF,vec3(q,1.)).r, texture(uF,vec3(q,2.)).r, texture(uF,vec3(q,3.)).r); vB = vec2(texture(uF,vec3(q,4.)).r, texture(uF,vec3(q,5.)).r);
 gl_Position = projectionMatrix * viewMatrix * w; }`;
const frag = `
precision highp float;
uniform vec4 uL0[${LOUD}], uL1[${LOUD}], uL2[${LOUD}], uS0[${SOFT}], uS1[${SOFT}]; uniform int uN; uniform float uDay, uTime, uGlow; uniform vec3 uCol; uniform vec2 uC;
varying vec3 vP, vN; varying vec4 vA; varying vec2 vB; varying vec3 vO;
float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
 vec3 n = normalize(vN), E = vec3(0), B = vec3(0), G = vec3(0), V = cameraPosition - vP; float eye = length(V); V /= eye;
 for(int i=0;i<${LOUD};i++){ float R = uL1[i].w; if(R<=0.) continue; vec3 o = uL0[i].xyz - vP; float pl = length(o.xz), g = i<4 ? vA[i] : vB[i-4];
  g = mix(pl, g, smoothstep(.35,.9,g-pl)); float d = sqrt(g*g+o.y*o.y), age = (uL0[i].w-d)/uL2[i].x; if(age<=0.||d>=R) continue;
  float f = pow(1.-d/R,1.25), lam = mix(max(dot(n,o)/max(length(o),.01),0.), .45, .25+.5*smoothstep(.6,2.,g-pl)); vec3 c = uL1[i].rgb*f;
  E += c*exp(-age*8.)*smoothstep(0.,.05,age)*(.35+lam); B += c*exp(-age*.95)*(.12+lam); G += c*exp(-age*uL2[i].y)*(.45+.55*lam); }
 for(int i=0;i<uN;i++){ vec3 o = uS0[i].xyz - vP; float d = length(o), R = uS1[i].w; if(d>=R) continue; float age = (uS0[i].w-d)/4.5; if(age<=0.) continue; float t = uS0[i].w/4.5 - R/4.5;
  vec3 c = uS1[i].rgb*(1.-d/R)*step(-.35,dot(n,o)/d)*(1.-smoothstep(0.,1.8,t)); E += c*exp(-age*7.)*.8; B += c*exp(-age*1.6)*.7; }
 vec3 col = vec3(0);
 if(dot(E+B+G,vec3(1))>.002 || uDay>0. ){
#if KIND == 1
  float r = ns(vec3(vP.xz*1.4, uTime*.35)); float a = r*7.+uTime*.1, l = 1.-smoothstep(0.,1.4,abs(fract(a)-.5)/max(fwidth(a),1e-4)); vec3 tint = vec3(.55,.85,1.); col = (E*1.1 + B*(.05+.8*l) + G*.16*l)*tint;
#elif KIND == 3
  float a = vO.y*9.+vO.x*3., l = 1.-smoothstep(0.,1.2,abs(fract(a)-.5)/max(fwidth(a),1e-4)); float rim = pow(1.-abs(dot(n,V)),2.); vec3 s = E*1.3+B*1.5+G*.3; float k = dot(s,vec3(.34)); col = vec3(k,k*.62,k*.55)*(.1+.3*l) + vec3(1.,.13,.06)*k*rim*1.7;
#elif KIND == 4
  float rr = length(vP.xy-uC), a = rr*5.5+ns(vP*1.6)*.7, w = fwidth(a), l = 1.-smoothstep(.2,1.7,abs(fract(a)-.5)/max(w,1e-4)); col = E + B*(.1+.95*l) + G*(.03+.4*l);
#else
  float w1 = ns(vP*.8), w2 = ns(vP*2.7+7.), a = vP.y*2.6+w1*4.2+w2*.55, w = fwidth(a), l = (1.-smoothstep(.2,1.5,abs(fract(a)-.5)/max(w,1e-4)))*(1.-smoothstep(.25,.7,w));
  vec3 gp = vP*46., gi = floor(gp); float gh = h3(gi); vec3 gc = fract(gp)-.5-(vec3(h3(gi+3.),h3(gi+5.),h3(gi+9.))-.5)*.5; float gr = step(.62,gh)*(1.-smoothstep(.16,.34,length(gc)))*(1.-smoothstep(1.2,5.5,eye));
  col = E*(.75+.5*w2) + B*vec3(1.,.93,.86)*(.12*w2+1.05*l+.75*gr) + G*vec3(.42,.58,1.)*(.02+.34*l);
#endif
  if(uDay>0.){ vec3 s = vec3(-1.,5.,30.)-vP; float d = length(s), k = max(dot(n,s/d),0.), up = .5+.5*n.y, f = exp(-max(24.-vP.z,0.)*.05)*uDay; col += (vec3(1.,.70,.40)*k*1.7+vec3(.36,.42,.52)*up*.8)*f*(.62+.4*ns(vP*3.))*vec3(.85,.76,.68); }
 }
#if KIND == 2
 float fr = pow(1.-abs(dot(n,V)),1.6), kk = dot(E+B+G*.4,vec3(.5)); float facet = .35+.65*abs(n.x*.6+n.z*.5+n.y*.3); col = uCol*(kk*1.1*facet + uGlow*(facet*.55+fr*1.1)) + vec3(1)*uGlow*fr*.25 + E*.35;
#elif KIND == 3
 col += uCol*uGlow;
#elif KIND == 4
 col += uCol*uGlow;
#endif
 col *= exp(-eye*.018); col = 1.-exp(-col*1.7); gl_FragColor = vec4(pow(col,vec3(.8)),1.); }`;
export const mat = (kind, own = {}) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines: { KIND: kind }, uniforms: { ...U, uGlow: { value: 0 }, uCol: { value: new THREE.Color(1, 1, 1) }, uC: { value: new THREE.Vector2() }, ...own } });
