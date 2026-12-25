// Everything made of paper: a tiny mesh builder, the city, the people, and the letter that folds into a plane.
import * as THREE from 'three';
import {SOLIDS,STOPS,ISLES,MILL,TOWER,at,lerp,clamp} from './core.js';
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2;
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const E=new THREE.Euler(),Q=new THREE.Quaternion(),M=new THREE.Matrix4(),C=new THREE.Color(),P=V();

/* Many small shapes become one mesh, so the whole city costs the headset a handful of draws. */
export class Pile{constructor(){this.p=[];this.c=[]}
  put(geo,color,x=0,y=0,z=0,ry=0,rx=0,rz=0,s=1){const g=geo.index?geo.toNonIndexed():geo,a=g.attributes.position;M.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),Array.isArray(s)?V(...s):V(s,s,s));if(this.base)M.premultiply(this.base);const v=V();C.set(color);
    for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(M);this.p.push(v.x,v.y,v.z);this.c.push(C.r,C.g,C.b)}return this}
  at(x,y,z,ry=0){this.base=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)),V(1,1,1));return this}
  mesh(mat=paperMat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();return new THREE.Mesh(g,mat)}}
export const paperMat=new THREE.MeshLambertMaterial({vertexColors:true}),windowMat=new THREE.MeshBasicMaterial({vertexColors:true}),planeMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:0x57534c});
export const boxG=(w,h,d)=>new THREE.BoxGeometry(w,h,d),cyl=(a,b,h,n=8)=>new THREE.CylinderGeometry(a,b,h,n),ball=(r,d=1)=>new THREE.IcosahedronGeometry(r,d);
const roofG=(w,h,d)=>{const x=w/2,z=d/2,g=new THREE.BufferGeometry(),q=[-x,0,z,x,0,z,0,h,z, x,0,-z,-x,0,-z,0,h,-z, x,0,z,x,0,-z,0,h,-z, x,0,z,0,h,-z,0,h,z, -x,0,-z,-x,0,z,0,h,z, -x,0,-z,0,h,z,0,h,-z];g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));return g};
const CREAM=0xfff3dc,WALLS=[0xfff1d6,0xf9d9bd,0xe9ecdc,0xf7cfc4,0xd9e6ee],ROOFS=[0xd8513c,0xe58a3a,0x3f7fa6,0x3b9a86,0xa24d74],GRASS=0x8fc177,ROCK=0xb59a86;

function island(b,x,y,z,r,deep,seed,grass=GRASS){const R=rng(seed),g=new THREE.CylinderGeometry(r,r*.94,.5,11);b.put(g,grass,x,y-.25,z);
  const k=new THREE.CylinderGeometry(r*.94,r*.12,deep,11,4).toNonIndexed(),a=k.attributes.position;for(let i=0;i<a.count;i++){const h=.5-a.getY(i)/deep;if(h>.02){const s=Math.round(a.getX(i)*50)*13.7+Math.round(a.getZ(i)*50)*7.1+h*31,j=1+Math.sin(s)*.17;a.setX(i,a.getX(i)*j);a.setZ(i,a.getZ(i)*j)}}b.put(k,ROCK,x,y-.5-deep/2,z,R()*6)}
function tree(b,x,y,z,s,R){b.put(cyl(.06,.08,.5,5),0x8a5f45,x,y+.25*s,z,0,0,0,s);const c=[0x5fa56b,0x4c9478,0x86b65a][R()*3|0];for(let i=0;i<3;i++)b.put(new THREE.ConeGeometry(.52-.12*i,.62,6),c,x,y+(.7+i*.36)*s,z,R()*6,0,0,s)}
function house(b,w,x,y,z,yaw,W,H,D,R){b.at(x,y,z,yaw);w.at(x,y,z,yaw);b.put(boxG(W,H,D),WALLS[R()*WALLS.length|0],0,H/2,0);b.put(roofG(W+.24,W*.62,D+.24),ROOFS[R()*ROOFS.length|0],0,H,0);
  b.put(boxG(.18,.5,.18),0xc98d72,W*.26,H+W*.42,0);b.put(boxG(.34,.62,.04),0x7d4f3d,-W*.2,.31,D/2+.01);
  for(let f=0;f<Math.max(1,Math.round(H/1.1));f++)for(const s of[-1,1]){if(f===0&&s<0)continue;w.put(boxG(.26,.34,.03),0xffffff,s*W*.22,.6+f*1.05,D/2+.012);w.put(boxG(.03,.34,.26),0xffffff,s*(W/2+.012),.6+f*1.05,0)}b.base=w.base=null}

export function person(tint,hat=0){const b=new Pile();b.put(new THREE.ConeGeometry(.3,.95,7),tint,0,.48,0);b.put(ball(.2),0xf3c9a4,0,1.03,0);
  for(const s of[-1,1]){b.put(boxG(.03,.05,.02),0x2a2a3a,s*.07,1.06,.19);b.put(boxG(.07,.42,.06),tint,s*.27,.72,.06,0,0,s*2.5)}
  [()=>b.put(cyl(.13,.16,.2,7),0xffffff,0,1.27,0),()=>{b.put(cyl(.23,.23,.04,8),0x22315c,0,1.17,0);b.put(cyl(.15,.17,.13,8),0x22315c,0,1.25,0)},()=>b.put(new THREE.ConeGeometry(.32,.2,8),0xd9b36c,0,1.22,0),()=>b.put(ball(.1,0),0x5b3b32,0,1.27,0)][hat%4]();return b.mesh()}

export function letterbox(tint){const g=new THREE.Group(),b=new Pile();b.put(cyl(.09,.12,.8,6),0x6b5648,0,-.9,0);b.put(boxG(.95,.8,.7),tint,0,-.1,0);b.put(roofG(1.08,.34,.84),0xfff3dc,0,.3,0);b.put(boxG(.62,.13,.03),0x22263a,0,.06,.36);b.put(boxG(.5,.3,.02),0xfff8e8,0,-.27,.36);g.add(b.mesh());
  const f=new Pile();f.put(boxG(.04,.5,.04),0xfff3dc,0,.25,0);f.put(boxG(.04,.2,.3),0xd8432f,0,.42,.15);g.flag=f.mesh();g.flag.position.set(.52,0,0);g.flag.rotation.x=1.5;g.add(g.flag);return g}

export function city(){const g=new THREE.Group(),b=new Pile(),w=new Pile(),R=rng(11);
  // islands under the letterboxes, each with its own landmark
  ISLES.forEach((q,i)=>{if(!q)return;island(b,...q.c,q.r,3.4+R()*2,i+3);const[x,y,z]=q.c,out=Math.atan2(x,-z),fx=Math.sin(out),fz=-Math.cos(out),side=(a,d)=>[x+fx*d+Math.cos(out)*a,y,z+fz*d+Math.sin(out)*a],yaw=-out;
    if(i===0){house(b,w,...side(-.3,1.7),yaw,1.9,1.5,1.4,R);b.put(cyl(.3,.3,.9,8),0xe3a45f,...side(1.5,1.2).map((v,k)=>k===1?v+.45:v))}
    if(i===1){const p=side(-.3,1.7);for(let k=0;k<5;k++)b.put(cyl(.95-.12*(k+1),.95-.12*k,1.5,9),k%2?0xe0455a:CREAM,p[0],y+.75+k*1.5,p[2]);w.put(cyl(.4,.4,.7,8),0xffffff,p[0],y+7.85,p[2]);b.put(new THREE.ConeGeometry(.6,.7,9),0xe0455a,p[0],y+8.55,p[2])}
    if(i===2)for(let k=0;k<6;k++){const p=side(R()*4-2,R()*2+.3);b.put(ball(.3,0),0xffffff,p[0],y+.36,p[2],R()*6,0,0,[1.25,1,1]);b.put(ball(.13,0),0x3a3540,p[0]+.33,y+.45,p[2])}
    if(i===3)house(b,w,...side(1.2,1.6),yaw,1.4,1.4,1.2,R);
    if(i===4)for(const s of[-1,1])house(b,w,...side(s*1.15,1.5),yaw,1.3,1.8,1.2,R);
    if(i===5){b.put(cyl(.5,.5,.8,8),0xe6c477,...side(-1.3,.9).map((v,k)=>k===1?v+.4:v));b.put(cyl(.4,.4,.65,8),0xe6c477,...side(-.6,1.7).map((v,k)=>k===1?v+.32:v))}
    if(i===6){const p=side(0,1.9);b.at(p[0],y,p[2],yaw);b.put(boxG(3.6,3.2,1),0xf7e3d2,0,1.6,0);b.put(roofG(4,1.3,1.3),0xd9589c,0,3.2,0);for(let k=0;k<4;k++)b.put(cyl(.13,.15,3.1,7),0xffffff,-1.5+k,1.55,.62);b.base=null}
    for(let k=0;k<3;k++){const p=side((k-1)*2.1,.4+R()*.7);if(Math.hypot(p[0]-x,p[2]-z)>1.4)tree(b,...p,.8+R()*.5,R)}});
  for(const o of SOLIDS){const[x,y,z]=o.c;if(o.name==='clock'){const[hx,hy]=o.h;b.at(x,y,z,o.yaw);b.put(boxG(hx*2,hy*2,hx*2),0xf4d7b2);for(const s of[-hy+.3,hy-5.4,hy-.2])b.put(boxG(hx*2.16,.4,hx*2.16),0xc66f4e,0,s,0);b.put(new THREE.ConeGeometry(hx*1.65,4.4,4),0x7a62b8,0,hy+2.2,0,Math.PI/4);
      b.put(cyl(1.75,1.75,.12,24),0xfffaf0,0,hy-2.8,hx+.04,0,Math.PI/2);for(let k=0;k<12;k++)b.put(boxG(.1,.3,.05),0x22315c,Math.sin(k*TAU/12)*1.45,hy-2.8+Math.cos(k*TAU/12)*1.45,hx+.13,0,0,-k*TAU/12);
      w.at(x,y,z,o.yaw);for(let k=0;k<4;k++)for(const s of[-1,1])w.put(boxG(.6,1.1,.04),0xffffff,s*1.05,-hy+3+k*2.7,hx+.02);b.base=w.base=null;island(b,x,y-hy,z,4,6,40)}
    if(o.name==='wall'){b.at(x,y,z,o.yaw);const[hx,hy,hz]=o.h;b.put(boxG(hx*2,hy*2,hz*2),0xe7b894);b.base=null}}
  {const o=SOLIDS.filter(o=>o.name==='wall'),yaw=o[0].yaw,p=at(-58,17,0);b.at(p[0],0,p[2],yaw);const R2=rng(5);for(let k=0;k<44;k++){const x=R2()*11.4-5.7,y=R2()*17-7.4;if(Math.abs(x)<2.1&&Math.abs(y-1.4)<2.4)continue;b.put(boxG(.8,.34,.06),[0xd9a27c,0xf1c8a6,0xcf9070][k%3],x,y,.61)}
    b.put(new THREE.TorusGeometry(1.72,.24,6,20),0x3fae86,0,1.6,.62);for(let k=0;k<6;k++)b.put(boxG(1.2,1,1.3),0xe7b894,-5+k*2,11.4,0);b.base=null;island(b,p[0],-7.6,p[2],7,7,77)}
  b.put(cyl(.75,1.15,TOWER.hh*2,8),0xf3e2c4,...TOWER.c);b.put(new THREE.ConeGeometry(1.15,1.3,8),0xc9553f,TOWER.c[0],TOWER.c[1]+TOWER.hh+.65,TOWER.c[2]);island(b,TOWER.c[0],TOWER.c[1]-TOWER.hh,TOWER.c[2],3.2,4,55);
  // the post office behind you, and your balcony
  {const o=SOLIDS[0],[hx,hy,hz]=o.h;b.put(boxG(hx*2,hy*2,hz*2),0xf6dfc0,...o.c);b.put(roofG(hx*2+.7,2.2,hz*2+.7),0xd8432f,o.c[0],o.c[1]+hy,o.c[2]);b.put(boxG(1.2,2.2,.08),0x2e5f86,0,1.1,2.37);b.put(boxG(3.2,.62,.1),0x22315c,0,2.75,2.36);b.put(boxG(3.02,.46,.1),0xfffaf0,0,2.75,2.34);
   for(const s of[-1,1]){w.put(boxG(1,1.1,.06),0xffffff,s*2.1,1.5,2.37);b.put(boxG(1.2,.12,.3),0xd8432f,s*2.1,.86,2.28)}
   b.put(cyl(3.6,3.6,.18,24),0xc79a6b,0,-.09,.9);for(let k=0;k<13;k++)b.put(boxG(.03,.012,5.6),0xa87c52,-2.4+k*.4,.004,.9);island(b,0,-.2,3.2,6.4,8,91);
   for(let k=0;k<19;k++){const a=-2.0+k*(4.0/18),x=Math.sin(a)*3.45,z=.9-Math.cos(a)*3.45;b.put(boxG(.07,.62,.07),CREAM,x,.31,z,-a);b.put(boxG(.82,.07,.1),0xd8432f,x,.64,z,-a)}
   for(const s of[-1,1]){b.put(cyl(.24,.17,.36,7),0xc9694a,s*1.9,.18,-1.2);b.put(ball(.3,1),0xe86f86,s*1.9,.55,-1.2)}}
  // rooftops further out and far below: scenery only
  for(let k=0;k<34;k++){const a=R()*360,d=46+R()*46,y=-9+R()*13,r=2.4+R()*4.5,p=at(a,d,y);island(b,...p,r,r*1.4+R()*3,k+100,[GRASS,0xa9c96f,0x7db592][k%3]);for(let j=0;j<r*1.1;j++){const q=R()*6.3,e=R()*r*.62;j%3===2?tree(b,p[0]+Math.cos(q)*e,y,p[2]+Math.sin(q)*e,1+R(),R):house(b,w,p[0]+Math.cos(q)*e,y,p[2]+Math.sin(q)*e,Math.atan2(-p[0],-p[2]),1.3+R()*.9,1.5+R()*3,1.3+R()*.6,R)}}
  for(let k=0;k<12;k++){const p=at(k*31+R()*12,20+R()*16,-9-R()*3);island(b,...p,2+R()*2,3,k+200);house(b,w,p[0],p[1],p[2],Math.atan2(-p[0],-p[2]),1.7,1.6+R()*1.5,1.4,R);tree(b,p[0]+1.4,p[1],p[2]+.6,1.1,R)}
  const cityMesh=b.mesh(),glass=w.mesh(windowMat);cityMesh.frustumCulled=glass.frustumCulled=false;g.add(cityMesh,glass);
  const cl=new THREE.InstancedMesh(ball(1,1),g.cloudMat=new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x8890a0,flatShading:true}),330),m=new THREE.Matrix4();let n=0;
  const puff=(x,y,z,s,k)=>{for(let j=0;j<k&&n<330;j++)cl.setMatrixAt(n++,m.compose(V(x+(R()-.5)*s*2.6,y+(R()-.5)*s*.35,z+(R()-.5)*s*1.5),Q.setFromEuler(E.set(R()*6,R()*6,0)),V(s*(.7+R()*.6),s*(.32+R()*.25),s*(.6+R()*.5))))};
  for(let k=0;k<52;k++){const p=at(R()*360,14+R()*86,-16.5);puff(...p,5+R()*5,4)}for(let k=0;k<24;k++){const p=at(k*15+R()*9,58+R()*30,11+R()*20);puff(...p,2.2+R()*2.6,5)}cl.count=n;cl.frustumCulled=false;g.add(cl);
  const m2=new Pile();for(let k=0;k<4;k++){const a=k*TAU/4,c=Math.cos(a),s=Math.sin(a),r=MILL.r;m2.put(boxG(r-.4,.1,.08),0x8a5f45,c*r/2,s*r/2,0,0,0,a);m2.put(boxG(r-1.1,MILL.half*2,.04),k%2?0xe8a62c:0xfff6e2,c*(r/2+.45),s*(r/2+.45),0,0,0,a)}m2.put(cyl(.42,.42,.3,8),0xc9553f,0,0,.05,0,Math.PI/2);
  g.mill=m2.mesh();g.mill.position.set(...MILL.c);g.mill.rotation.order='YXZ';g.mill.rotation.y=MILL.yaw;g.add(g.mill);
  const s=new Pile();s.put(ball(2.4,2),0xf6e9c8,0,2.9,0,0,0,0,[1.75,.8,.8]);for(let k=0;k<3;k++)s.put(new THREE.TorusGeometry(1.94-Math.abs(k-1)*.35,.05,4,20),0x4d74d9,(k-1)*2.1,2.9,0,Math.PI/2);for(const[y,z,r]of[[4.3,0,0],[2.9,1.4,Math.PI/2],[2.9,-1.4,Math.PI/2]])s.put(boxG(1.5,1.3,.08),0x4d74d9,-3.9,y,z,0,r);s.put(boxG(2.6,.5,1),0x9b6648,0,.72,-.3);
  g.ship=s.mesh();g.add(g.ship);
  const mo=new Pile();mo.put(ball(4.4,2),0xfff0b8);for(const[x,y,r]of[[-2.2,1.9,.8],[2.4,2.3,.55],[2.7,-1.4,.75],[-2.6,-1.5,.5]])mo.put(cyl(r,r,.1,10),0xe9d592,x,y,Math.sqrt(19.4-x*x-y*y)-.02,Math.atan2(x,4),Math.PI/2-Math.atan2(y,4)*1);
  for(const x of[-.95,.95])mo.put(ball(.26,1),0x4a4468,x,.65,4.15,0,0,0,[1,1.5,.4]);mo.put(new THREE.TorusGeometry(.75,.09,5,12,Math.PI),0x4a4468,0,-.35,4.2,0,0,Math.PI);
  const p=at(-8,42.4,17);g.moon=mo.mesh(new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x8a7a40}));g.moon.position.set(...p);g.moon.rotation.y=Math.atan2(-p[0],-p[2]);g.add(g.moon);return g}

/* ───────── the letter ───────── */
export const W=.105,L=.3;
const dyn=n=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*9),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*9),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*9),3));const m=new THREE.Mesh(g,planeMat);m.frustumCulled=false;return m};
const write=(m,tris,col)=>{const p=m.geometry.attributes.position,c=m.geometry.attributes.color;let i=0;tris.forEach((t,k)=>{C.set(col[k]);for(const v of t){p.setXYZ(i,...v);c.setXYZ(i++,C.r,C.g,C.b)}});p.needsUpdate=c.needsUpdate=true;m.geometry.computeVertexNormals()};
const PAPER=0xfffaf0,rot=(p,a,s)=>{const c=Math.cos(a),n=Math.sin(a);return[p[0]*c,p[1]+Math.abs(p[0])*n,p[2]]};
export class Sheet{constructor(){this.mesh=dyn(8)}
  // sharp: how far down the corners go. t: 0 flat to 1 creased. half: the sheet closing along its middle, in radians
  shape(sharp,t,half,tint){const z0=-L/2,down=W*(1+1.15*sharp),e=clamp(t),k=Math.sin(e*Math.PI)*.07+.0015*e,tris=[],col=[];
    for(const s of[-1,1]){const T=[0,0,z0],Ed=[s*W,0,z0+down],K=[s*lerp(W,.006,e),k,lerp(z0,z0+down*.98,e)],r=p=>rot(p,half,s);
      tris.push([T,Ed,[0,0,L/2]].map(r),[Ed,[s*W,0,L/2],[0,0,L/2]].map(r),[T,Ed,K].map(r));col.push(PAPER,PAPER,tint)}
    this.corners=[-1,1].map(s=>rot([s*lerp(W,.006,e),k,lerp(z0,z0+down*.98,e)],half,s));write(this.mesh,tris,col)}}
export class Plane{constructor(){this.mesh=dyn(14)}
  // open: 0 wings shut to 1 spread
  shape(f,open,tint){const span=lerp(.128,.07,f.sharp),zs=-L/2+lerp(.075,.21,f.sharp),zh=L/2-.055,tris=[],col=[];this.tabs=[];
    for(const s of[-1,1]){const b=s<0?f.l:f.r,a=(1-open)*1.35+.12,x=d=>s*(.007+d*Math.cos(a)),y=d=>d*Math.sin(a),N=[0,0,-L/2],ang=b*.8,hz=Math.cos(ang)*.055,hy=Math.sin(ang)*.055;
      const S=[x(span),y(span),zs],Ho=[x(span),y(span),zh],Hi=[x(0),0,zh],Bo=[x(span),y(span)+hy,zh+hz],Bi=[x(0),hy,zh+hz],KB=[0,-.034,L/2-.01];
      tris.push([N,KB,[x(0),0,L/2-.01]],[N,S,Hi],[S,Ho,Hi],[Hi,Ho,Bo],[Hi,Bo,Bi]);col.push(0xe9dfc9,PAPER,PAPER,tint,tint);
      tris.push([N,S,[x(span*.45),y(span*.45)+.0012,zs+.03]]);col.push(tint);this.tabs.push([x(span*.8),y(span*.8)+hy,zh+hz])}write(this.mesh,tris,col)}}
