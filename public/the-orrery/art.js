// Shapes, textures and sound for The Orrery.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {U,TAU,DEG,PLANETS} from './core.js';
import {FIGURES,STARS} from './sky.js';
export const FONT='Marcellus,"Palatino Linotype",Palatino,Georgia,serif';
export const BRASS='#d8a552',INK='#0b1a2b',CREAM='#f4e8cc';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

export function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.userData={g,c};return t}
export const std=(color,metalness=.1,roughness=.6,o={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...o});
export const glow=(color,opacity=1,o={})=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,...o});
export const M={brass:std(BRASS,.85,.32),old:std('#94713a',.8,.48),dark:std('#16303c',.5,.55),wood:std('#4a2a20',0,.7),steel:std('#cfd6d8',.9,.28),copper:std('#c46f45',.8,.4)};

/* ── noise, for planets and patina ── */
function noise3(seed){const h=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647)^seed;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},s=t=>t*t*(3-2*t);
  const v=(x,y,z)=>{const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=s(x-a),w=s(y-b),q=s(z-c);let r=0;for(let i=0;i<8;i++)r+=h(a+(i&1),b+(i>>1&1),c+(i>>2))*(i&1?u:1-u)*(i&2?w:1-w)*(i&4?q:1-q);return r};
  return(x,y,z,o=4)=>{let r=0,a=.5;for(let i=0;i<o;i++){r+=a*v(x,y,z);x=x*2.03+7;y=y*2.03+3;z=z*2.03+5;a/=2}return r/(1-Math.pow(.5,o))}}
const rgb=c=>{const k=new THREE.Color(c);k.convertLinearToSRGB();return[k.r*255,k.g*255,k.b*255]};
const ramp=(stops,t)=>{t=Math.min(.9999,Math.max(0,t))*(stops.length-1);const i=t|0,f=t-i;return stops[i].map((v,k)=>v+(stops[i+1][k]-v)*f)};
const SKIN=[['#6d6072','#a899b4','#d8cbe0'],['#c98f45','#f0c477','#fff0c9'],['#123f7d','#1d6fb8','#2f8f63','#c9b578'],['#7a2b1c','#c8482b','#f0895a'],['#a2613b','#f0c79a','#cf8453','#fbe8cb','#b9683f'],['#b89a55','#ecd99a','#d8bd74','#fbf0c6']].map(a=>a.map(rgb));
export function planetTexture(i){const n=noise3(11+i*97);return tex(256,128,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const b=(y+.5)/h*Math.PI,a=x/w*TAU,X=Math.sin(b)*Math.cos(a),Y=Math.cos(b),Z=Math.sin(b)*Math.sin(a);let c;
    if(i>=4){const wob=n(X*2+9,Y*2+9,Z*2+9,3)*.5;c=ramp(SKIN[i],.5+.5*Math.sin(Y*(i===4?13:9)+wob*7));if(i===4){const d=Math.hypot((x-150)/17,(y-82)/8);if(d<1)c=ramp([rgb('#d8532f'),rgb('#f0a070')],d)}}
    else if(i===2){const e=n(X*1.7+4,Y*1.7+4,Z*1.7+4,5);c=e<.52?ramp(SKIN[2].slice(0,2),e/.52):ramp(SKIN[2].slice(2),(e-.52)*5);const cl=n(X*3+20,Y*6+20,Z*3+20,4);if(cl>.56||Math.abs(Y)>.93)c=[240,248,255]}
    else c=ramp(SKIN[i],(n(X*2.4+5,Y*(i===1?6:2.4)+5,Z*2.4+5,5)-.25)*2);
    im.data.set([c[0],c[1],c[2],255],(y*w+x)*4)}g.putImageData(im,0,0)})}

/* ── gears ── */
const ENAMEL={12:'#d9482c',16:'#0f9683',20:'#e9dfc6',22:'#7d55d0',24:'#1f6fd6',26:'#d94b8c',30:'#96203a',32:'#5a9a2c',36:'#2f3f9a',48:'#1c5a86'};
export const gearColor=n=>ENAMEL[n]||BRASS;
const gearCache={};
export function gearGeometry(n){if(gearCache[n])return gearCache[n];
  const r=n*U,tip=r+.0062,root=r-.0072,p=TAU/n,s=new THREE.Shape(),pt=(R,a,f)=>s[f||'lineTo'](R*Math.cos(a),R*Math.sin(a));
  for(let i=0;i<n;i++){const a=i*p;pt(root,a-.31*p,i?'lineTo':'moveTo');pt(tip,a-.13*p);pt(tip,a+.13*p);pt(root,a+.31*p);pt(root,a+.5*p)}s.closePath();
  if(n>=20){const k=n>=36?6:n>=26?5:4,a0=root-.016,a1=Math.max(.026,r*.3),w=.0075;for(let i=0;i<k;i++){const h=new THREE.Path(),A=i*TAU/k,B=(i+1)*TAU/k,g0=w/a0,g1=w/a1;h.absarc(0,0,a0,A+g0,B-g0,false);h.absarc(0,0,a1,B-g1,A+g1,true);h.closePath();s.holes.push(h)}}
  const g=new THREE.ExtrudeGeometry(s,{depth:.012,bevelEnabled:true,bevelThickness:.002,bevelSize:.0016,bevelSegments:1,curveSegments:5});g.translate(0,0,-.006);return gearCache[n]=g}
const numCache={};
function number(text){return numCache[text]||=new THREE.MeshStandardMaterial({metalness:.4,roughness:.45,map:tex(128,128,g=>{g.fillStyle='#f1d59a';g.fillRect(0,0,128,128);g.strokeStyle='#5a3a14';g.lineWidth=5;g.beginPath();g.arc(64,64,56,0,TAU);g.stroke();g.fillStyle='#2a1808';g.font='68px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText(text,64,69)})})}
export const LAYER=.024;
export function makeGear(gear){const o=new THREE.Group();gear.n.forEach((n,i)=>{const face=gear.fixed?M.brass:enamel(n),m=new THREE.Mesh(gearGeometry(n),[face,M.brass]);m.position.z=i*LAYER;o.add(m);
    if(i===gear.n.length-1){const d=new THREE.Mesh(new THREE.CircleGeometry(Math.min(.024,n*U*.52),28),number(String(n)));d.position.z=i*LAYER+.0087;o.add(d)}});
  if(gear.n.length>1){const t=new THREE.Mesh(new THREE.CircleGeometry(.016,24),number(String(gear.n[0])));t.position.set(gear.n[0]*U-.018,0,.0089);o.add(t)}
  if(gear.heavy)for(const s of[-1,1]){const h=new THREE.Mesh(new THREE.TorusGeometry(.036,.008,8,20,Math.PI),M.copper);h.rotation.x=Math.PI/2;h.position.set(s*.142,0,.008);o.add(h);const k=new THREE.Mesh(new THREE.SphereGeometry(.017,14,10),std('#ffb13d',.2,.4,{emissive:'#a84d00'}));k.position.set(s*.142,0,.046);o.add(k)}
  return o}
const enCache={};const enamel=n=>enCache[n]||=std(gearColor(n),.25,.35);

/* ── the sky ── */
export const elev=b=>b>22?48+(b-22)*42/68:b>=-22?26+b:4+(b+22)*.4;
export const AZ0=90; // sky longitude straight ahead
export function skyDir(lon,lat){const a=(lon-AZ0)*DEG,e=elev(lat)*DEG;return V(-Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e))}
export function makeSky(){const o=new THREE.Group();
  const dome=new THREE.Mesh(new THREE.SphereGeometry(60,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{dawn:{value:0}},vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform float dawn;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
    float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.030,.135,.170),vec3(.010,.028,.075),smoothstep(0.,.45,y));c+=vec3(.10,.17,.13)*exp(-y*11.);
    float b=dot(v,normalize(vec3(.62,.45,.64)));float w=exp(-b*b*16.);float q=n(v*5.)*.6+n(v*13.)*.4;c+=w*vec3(.085,.095,.15)*smoothstep(.25,.8,q);c*=1.-w*.35*smoothstep(.4,.85,n(v*8.+4.));
    c*=1.-.75*dawn*exp(-y*2.);c+=dawn*(vec3(.75,.30,.13)*exp(-y*5.)+vec3(.12,.09,.2)*exp(-y*1.5));gl_FragColor=vec4(max(c,0.),1.);
    #include <colorspace_fragment>
    }`}));dome.renderOrder=-10;o.add(dome);
  const n=STARS.length/4,p=new Float32Array(n*3),c=new Float32Array(n*3),s=new Float32Array(n),C=new THREE.Color();
  for(let i=0;i<n;i++){const v=skyDir(STARS[i*4]/90,STARS[i*4+1]/300).multiplyScalar(50),m=STARS[i*4+2]/1000,b=Math.min(1.8,Math.max(-.3,STARS[i*4+3]/1000));v.toArray(p,i*3);
    C.setRGB(1,1,1).lerp(new THREE.Color(b<.4?'#9fc4ff':'#ffb070'),b<.4?(.4-b)*.9:(b-.4)*.6);const low=STARS[i*4+1]/300<-22;const l=(low&&m>3?.0:1)*Math.min(1,.38+.13*(5.6-m));c.set([C.r*l,C.g*l,C.b*l],i*3);s[i]=.08+.066*Math.pow(5.8-Math.min(m,5.6),1.15)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('size',new THREE.BufferAttribute(s,1));
  const stars=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},px:{value:900}},
    vertexShader:'attribute float size;attribute vec3 color;varying vec3 c;uniform float t,px;void main(){float k=fract(position.x*7.3+position.z*3.1);c=color*(.86+.14*sin(t*(1.+2.*k)+k*40.));vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(2.,size*1.7*projectionMatrix[1][1]*px*.5/-m.z);}',
    fragmentShader:'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(smoothstep(1.,.0,r)*.55+smoothstep(.45,.1,r)),1.);\n#include <colorspace_fragment>\n}'}));o.add(stars);stars.frustumCulled=false;
  // the twelve figures, as thin ribbons
  const figs=FIGURES.map(f=>{const P=[],I=[];for(const l of f)for(let i=1;i<l.length;i++){const a=skyDir(...l[i-1]).multiplyScalar(49),b=skyDir(...l[i]).multiplyScalar(49),d=b.clone().sub(a),L=d.length();d.divideScalar(L);if(L<.8)continue;const e=Math.min(.45,L*.15);a.addScaledVector(d,e);b.addScaledVector(d,-e);
      const q=d.clone().cross(a).normalize().multiplyScalar(.075),k=P.length/3;for(const v of[a.clone().add(q),a.clone().sub(q),b.clone().add(q),b.clone().sub(q)])P.push(...v.toArray());I.push(k,k+1,k+2,k+1,k+3,k+2)}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setIndex(I);const m=new THREE.Mesh(G,glow('#a8dcea',.22,{side:THREE.DoubleSide}));o.add(m);return m});
  return{group:o,dome,stars,figs}}
export function mountains(){const parts=[];[[56,8.5,'#0f2f3a',3],[44,5.2,'#081d27',9]].forEach(([R,H,col,s])=>{const N=160,P=[],C=[],I=[],a=new THREE.Color(col),b=new THREE.Color(col).multiplyScalar(1.7),n=noise3(s);
    for(let i=0;i<=N;i++){const t=i/N*TAU,x=Math.sin(t),z=Math.cos(t),h=-1+H*Math.pow(n(x*3+9,s,z*3+9,5),1.35);P.push(x*R,-14,z*R,x*R,h,z*R);C.push(a.r,a.g,a.b,b.r,b.g,b.b);if(i<N){const k=i*2;I.push(k,k+1,k+2,k+1,k+3,k+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);parts.push(g)});
  return new THREE.Mesh(mergeGeometries(parts),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))}

/* ── the building ── */
export const DOME_R=5.6,WALL=1.1;
export function makeDome(){const g=new THREE.SphereGeometry(DOME_R,8,14,Math.PI/2-15*DEG,30*DEG,0,Math.PI/2);g.translate(0,0,-DOME_R); // hinge at the origin, dome centre at -z
  const n=noise3(5),map=tex(256,512,(c,w,h)=>{const im=c.createImageData(w,h),A=rgb('#1f6f6a'),B=rgb('#2f9484'),D=rgb('#8a4a2c');for(let y=0;y<h;y++)for(let x=0;x<w;x++){const e=n(x/40,y/40,3,5),f=n(x/14,y/90,8,3);const k=ramp([D,A,B,B],e*.9+f*.35);im.data.set([...k,255],(y*w+x)*4)}c.putImageData(im,0,0);
    c.strokeStyle='#d8a552';c.lineWidth=9;c.strokeRect(0,0,w,h);c.lineWidth=5;for(const y of[.3,.55,.78]){c.beginPath();c.moveTo(0,y*h);c.lineTo(w,y*h);c.stroke()}c.fillStyle='#f0cf86';for(const y of[.3,.55,.78])for(let x=16;x<w;x+=28){c.beginPath();c.arc(x,y*h,4,0,TAU);c.fill()}});
  return new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,metalness:.35,roughness:.6}),12)}
export function setDome(m,k){const A=new THREE.Matrix4(),B=new THREE.Matrix4(),Q=new THREE.Quaternion();for(let i=0;i<12;i++){const t=Math.min(1,Math.max(0,k*1.5-(i*5%12)/24)),e=t*t*(3-2*t);A.makeRotationY(i*30*DEG);B.makeTranslation(0,WALL,DOME_R);A.multiply(B);B.makeRotationFromQuaternion(Q.setFromAxisAngle(V(1,0,0),e*143*DEG));A.multiply(B);m.setMatrixAt(i,A)}m.instanceMatrix.needsUpdate=true}
export function makeRoom(){const o=new THREE.Group();
  const floor=new THREE.Mesh(new THREE.CircleGeometry(DOME_R+.1,64),new THREE.MeshStandardMaterial({metalness:.15,roughness:.65,map:tex(1024,1024,(g,w)=>{const c=w/2;g.fillStyle='#17353d';g.fillRect(0,0,w,w);g.translate(c,c);
    for(let i=0;i<24;i++){g.fillStyle=i%2?'#1e4a50':'#143039';g.beginPath();g.moveTo(0,0);g.arc(0,0,c,i*TAU/24,(i+1)*TAU/24);g.fill()}
    g.strokeStyle='#b98a45';for(const[r,l]of[[118,7],[136,2],[330,3],[350,9],[500,5]]){g.lineWidth=l;g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()}
    g.fillStyle='#0f2630';g.beginPath();g.arc(0,0,115,0,TAU);g.fill();g.fillStyle='#e0ab57';for(let i=0;i<16;i++){g.save();g.rotate(i*TAU/16);g.beginPath();g.moveTo(-9,-50);g.lineTo(0,i%2?-80:-108);g.lineTo(9,-50);g.fill();g.restore()}g.beginPath();g.arc(0,0,44,0,TAU);g.fill();
    for(let i=0;i<12;i++){g.save();g.rotate(i*TAU/12);g.fillStyle='#d8a552';g.beginPath();g.moveTo(0,-420);g.lineTo(14,-385);g.lineTo(0,-362);g.lineTo(-14,-385);g.fill();g.restore()}})}));floor.rotation.x=-Math.PI/2;floor.position.set(.013,0,.017); // off-centre by a hair: a vertex exactly under a level camera is drawn wrongly by some renderers
  o.add(floor);
  const wall=new THREE.Mesh(new THREE.CylinderGeometry(DOME_R+.05,DOME_R+.05,WALL,48,1,true),new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.8,map:tex(1024,128,(g,w,h)=>{g.fillStyle='#5b2f2a';g.fillRect(0,0,w,h);for(let i=0;i<24;i++){const x=i*w/24;g.fillStyle=i%2?'#6d3a30':'#643429';g.fillRect(x+3,16,w/24-6,h-32);g.strokeStyle='#8e5a3c';g.lineWidth=2;g.strokeRect(x+8,24,w/24-16,h-48)}})}));wall.position.y=WALL/2;o.add(wall);
  const b=[],w=[];const add=(l,g,...p)=>{g.translate(...p);l.push(g.index?g.toNonIndexed():g)};
  const rail=(r,y,t)=>{const g=new THREE.TorusGeometry(r,t,8,72);g.rotateX(Math.PI/2);add(b,g,0,y,0)};rail(DOME_R,WALL,.045);rail(1.32,.03,.03);
  // six ribs that carry the planet rings
  for(let i=0;i<6;i++){const a=(i*60+30)*DEG,c=new THREE.CatmullRomCurve3([[1.42,0],[1.5,.8],...RING.map(([R,h])=>[R+.035,h-.012])].map(([r,y])=>V(Math.sin(a)*r,y,-Math.cos(a)*r)));add(b,new THREE.TubeGeometry(c,40,.014,7),0,0,0)}
  // a telescope and a few books, for company
  const T=new THREE.Matrix4().makeRotationX(.75).setPosition(-2.6,1.45,2.7);for(const[r0,r1,l,y]of[[.11,.11,.8,.25],[.13,.13,.07,.66],[.08,.08,.6,-.4],[.05,.06,.12,-.74]]){const g=new THREE.CylinderGeometry(r0,r1,l,20);g.translate(0,y,0);g.applyMatrix4(T);add(b,g,0,0,0)}
  for(let i=0;i<3;i++){const g=new THREE.CylinderGeometry(.02,.03,1.45,8);g.translate(0,-.72,0);g.rotateX(.3);g.rotateY(i*TAU/3);add(w,g,-2.6,1.4,2.7)}
  add(w,new THREE.BoxGeometry(1.1,.06,.55),2.9,.78,2.5);for(const x of[-.48,.48])for(const z of[-.2,.2])add(w,new THREE.BoxGeometry(.06,.78,.06),2.9+x,.39,2.5+z);
  o.add(new THREE.Mesh(mergeGeometries(b),M.old),new THREE.Mesh(mergeGeometries(w),M.wood));
  ['#b8452f','#2f7f86','#d9a441','#5b4a86','#c96b3a'].forEach((c,i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.3,.05,.22),std(c));m.position.set(2.65+(i>2?.45:0),.835+(i%3)*.052,2.5);m.rotation.y=i*.35;o.add(m)});
  return o}
/* planet rings: radius, height, planet radius */
export const RING=[[1.6,4,.075],[1.9,10,.095],[2.25,16,.105],[2.6,22,.09],[3,29,.18],[3.5,37.5,.145]].map(([R,e,r])=>[R,1.6+R*Math.tan(e*DEG),r]);
export function makePlanets(){return PLANETS.map((p,i)=>{const[R,h,r]=RING[i],o=new THREE.Group();o.position.y=h;const parts=[new THREE.TorusGeometry(R,.007,8,120).rotateX(Math.PI/2).toNonIndexed()];
    for(let k=0;k<24;k++){const a=k*15*DEG;parts.push(new THREE.SphereGeometry(k%2?.009:.017,8,6).translate(-Math.sin(a)*R,0,-Math.cos(a)*R).toNonIndexed())}
    o.add(new THREE.Mesh(mergeGeometries(parts),M.brass));
    const map=planetTexture(i),mat=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:.12,roughness:.75,metalness:.05}),ball=new THREE.Mesh(new THREE.SphereGeometry(r,36,24),mat),tilt=new THREE.Group();tilt.position.set(0,r+.03,-R);tilt.rotation.z=[.05,.1,.41,.44,.06,.46][i];tilt.add(ball);o.add(tilt);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.008,.012,.05,8),M.brass);stem.position.set(0,.02,-R);o.add(stem);
    if(i===5){const g=new THREE.RingGeometry(r*1.3,r*2.15,64);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,map:tex(256,256,(c)=>{const im=c.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const q=Math.hypot(x-127.5,y-127.5)/127.5,b=.6+.4*Math.sin(q*70)*Math.sin(q*31);const gap=q>.86&&q<.89?.1:1;im.data.set([228*b+20,205*b+20,150*b+20,225*gap],(y*256+x)*4)}c.putImageData(im,0,0)})}));m.rotation.x=Math.PI/2-.12;tilt.add(m)}
    if(i===2){const m=new THREE.Mesh(new THREE.SphereGeometry(.026,16,12),std('#d9dde0',0,.9));m.position.set(.2,.04,0);tilt.add(m);o.userData.moon=m}
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex(),color:p.color,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));halo.scale.setScalar(r*6);halo.position.copy(tilt.position);o.add(halo);
    const g=new THREE.CylinderGeometry(.9,r*.35,30,20,1,true);g.translate(0,15,0);g.rotateX(-Math.PI/2);const beam=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color(p.color)},k:{value:0}},vertexShader:'varying float z;void main(){z=-position.z/30.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float z;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(c*k*.28*pow(1.-z,2.),1.);}'}));
    beam.position.copy(tilt.position);beam.rotation.x=(26-Math.atan2(h-1.6,R)/DEG*.2)*DEG;beam.visible=false;o.add(beam);
    return{group:o,ball,mat,halo,beam,tilt}})}
let _h;export const haloTex=()=>_h||=tex(128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.3,'#ffffff70');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,128,128)});

/* ── star chart ── */
export function chartPosition(lon,r){const a=(lon-AZ0)*DEG;return[-Math.sin(a)*r,Math.cos(a)*r]}
/* part: 0 whole chart, 1 or 2 one half of a broken one */
export function drawChart(g,w,level,part){const c=w/2;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,w);g.translate(c,c);g.lineCap='round';
  g.fillStyle=part?(part===1?'#0c3a4aa8':'#3a2a5aa0'):'#0a2434';g.beginPath();g.arc(0,0,c-3,0,TAU);g.fill();
  const half=(a,b,draw)=>{ // draw a stroke from a to b; halves get one end each
    const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];g.beginPath();g.moveTo(...(part===2?m:a));g.lineTo(...(part===1?m:b));g.stroke()};
  g.strokeStyle='#e8c98a';for(let i=0;i<12;i++){const[x,y]=chartPosition(i*30+15,1),R0=part?c*.76:c*.6,R1=c*.97;g.lineWidth=part?6:3;half([x*R0,-y*R0],[x*R1,-y*R1])}
  const signs=[...new Set(Object.values(level.planets).map(p=>p.to))];
  for(const s of signs){const cols=Object.keys(level.planets).filter(i=>level.planets[i].to===s).map(i=>PLANETS[i].color),f=FIGURES[s],P=f.flat().map(q=>[-((q[0]-s*30+540)%360-180),q[1]]),xs=P.map(q=>q[0]),ys=P.map(q=>q[1]),mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2,ext=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    const one=signs.length===1,k=c*(one?(part?1.15:.8):(part?.72:.5))/ext,[ox,oy]=one?[0,0]:part?[(signs.indexOf(s)-.5)*c*.8,(signs.indexOf(s)-.5)*c*-.3]:chartPosition(s*30,c*.3);const at=q=>[ox+(-((q[0]-s*30+540)%360-180)-mx)*k,-oy-(q[1]-my)*k];
    g.strokeStyle=g.fillStyle=cols.length>1?'#ffe9b0':cols[0];g.lineWidth=part?7:6;for(const l of f){for(let i=1;i<l.length;i++)half(at(l[i-1]),at(l[i]));l.forEach((q,i)=>{if(part&&(i%2)===part-1)return;const[x,y]=at(q);g.beginPath();g.arc(x,y,part?10:9,0,TAU);g.fill()})}}
  if(!part){g.strokeStyle='#4f7f8c';g.lineWidth=2;for(const r of[.6,.97]){g.beginPath();g.arc(0,0,c*r,0,TAU);g.stroke()}g.fillStyle='#e8c98a';g.beginPath();g.moveTo(0,-c*.99);g.lineTo(-16,-c*.9);g.lineTo(16,-c*.9);g.fill()}}

/* ── sound, all synthesised ── */
export const sound={ctx:null,voices:[],
  start(){try{if(!this.ctx){const A=this.ctx=new(window.AudioContext||window.webkitAudioContext)(),m=this.out=A.createGain();m.gain.value=.6;const d=A.createDelay(1),f=A.createGain(),w=A.createGain(),lp=A.createBiquadFilter();d.delayTime.value=.31;f.gain.value=.42;w.gain.value=.3;lp.frequency.value=1800;m.connect(A.destination);m.connect(d);d.connect(lp);lp.connect(f);f.connect(d);lp.connect(w);w.connect(A.destination);
      this.voices=PLANETS.map(p=>{const g=A.createGain();g.gain.value=0;g.connect(m);for(const[k,v]of[[1,1],[2.003,.25],[.5,.5]]){const o=A.createOscillator(),q=A.createGain();o.frequency.value=p.note*k;q.gain.value=v;o.connect(q);q.connect(g);o.start()}return g});
      const n=A.createBufferSource(),b=A.createBuffer(1,A.sampleRate*4,A.sampleRate),x=b.getChannelData(0);let z=0;for(let i=0;i<x.length;i++){z=z*.985+(Math.random()*2-1)*.015;x[i]=z*Math.min(1,i/9000,(x.length-i)/9000)}n.buffer=b;n.loop=true;this.wind=A.createGain();this.wind.gain.value=.25;n.connect(this.wind);this.wind.connect(m);n.start()}this.ctx.resume()}catch{this.ctx=null}},
  tone(f,dur,vol=.2,type='sine',to=f,delay=0){const A=this.ctx;if(!A)return;const t=A.currentTime+delay,o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(this.out);o.start(t);o.stop(t+dur+.02)},
  voice(i,v){if(this.ctx)this.voices[i].gain.setTargetAtTime(v,this.ctx.currentTime,.12)},
  tick(){this.tone(1900+Math.random()*300,.03,.035,'square',900)},clink(){this.tone(1250,.35,.12,'triangle');this.tone(2790,.25,.05);this.tone(180,.09,.2,'square',70)},
  thud(){this.tone(130,.3,.4,'triangle',45);this.tone(900,.2,.06,'triangle')},no(){this.tone(170,.16,.12,'sawtooth',120);this.tone(130,.2,.12,'sawtooth',90,.13)},
  bell(){[1,2.76,5.4].forEach((k,i)=>this.tone(880*k,1.6/(i+1),.16/(i+1)))},chord(){[0,1,2,3,4,5].forEach(i=>this.tone(PLANETS[5-i].note*2,2.6,.1,'triangle',PLANETS[5-i].note*2,i*.13))},ratchet(){this.tone(320,.05,.16,'square',140);this.tone(1500,.03,.05,'square')}};
