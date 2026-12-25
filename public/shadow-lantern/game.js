import * as THREE from 'three';
import {World,LEVELS,STAGE,T,clamp,qMul} from './core.js';

/* ───────── helpers ───────── */
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=Math.PI*2,UP=V(0,1,0);
const TITLE='Gloock,Georgia,serif',BODY='Figtree,system-ui,sans-serif';
const PW=1.7,PH=1.1;                              // half size of the painted area on the wall
const mulberry=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const canvasTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const flat=(w,h,map,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false,...o}));return m};
const drop=o=>{o.parent?.remove(o);o.traverse(m=>{m.geometry?.dispose();if(m.material){m.material.map?.userData.keep||m.material.map?.dispose();m.material.dispose()}})};

/* ───────── renderer ───────── */
const cv=$('c'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.xr.enabled=true;renderer.xr.setFoveation(.3);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.03,60),root=new THREE.Group();scene.add(root);   // root is stage space: the wall is its z=0
const amb=new THREE.HemisphereLight(0x8f8ac4,0x2a1c30,.75);scene.add(amb);
const glow=canvasTex(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)});glow.userData.keep=1;
const halo=(c,s)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:c,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));m.scale.setScalar(s);return m};

/* ───────── shadow picture: the same outlines the rules use, with soft edges ───────── */
const maskRT=new THREE.WebGLRenderTarget(1360,880,{depthBuffer:false,generateMipmaps:false}),maskScene=new THREE.Scene(),maskCam=new THREE.OrthographicCamera(-PW,PW,PH,-PH,-1,1);
const MAXV=24000,mPos=new Float32Array(MAXV*3),mCol=new Float32Array(MAXV*3),mGeo=new THREE.BufferGeometry();
mGeo.setAttribute('position',new THREE.BufferAttribute(mPos,3).setUsage(THREE.DynamicDrawUsage));mGeo.setAttribute('tone',new THREE.BufferAttribute(mCol,3).setUsage(THREE.DynamicDrawUsage));
{const m=new THREE.Mesh(mGeo,new THREE.ShaderMaterial({vertexShader:'attribute vec3 tone;varying vec3 t;void main(){t=tone;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 t;void main(){vec3 s=t*t*(3.-2.*t);gl_FragColor=vec4(s,1.);}',blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));m.frustumCulled=false;maskScene.add(m)}
function drawMask(w){let n=0;const put=(x,y,ch,v)=>{const i=n*3;mPos[i]=x;mPos[i+1]=y;mPos[i+2]=0;mCol[i]=mCol[i+1]=mCol[i+2]=0;mCol[i+ch]=v;n++};
  for(const s of w.shadows){const P=s.poly,c=P.length;if(n+c*9>MAXV)break;const ch=s.li,top=s.solid?1:.5,k=Math.min(.03,.003+.0035*(s.k-1)),out=[];
    for(let i=0;i<c;i++){const a=P[(i+c-1)%c],b=P[i],d=P[(i+1)%c];let ux=b[1]-a[1],uy=a[0]-b[0],vx=d[1]-b[1],vy=b[0]-d[0];const l=Math.hypot(ux,uy)||1,m=Math.hypot(vx,vy)||1;ux/=l;uy/=l;vx/=m;vy/=m;const q=k/Math.max(.35,1+ux*vx+uy*vy);out.push([b[0]+(ux+vx)*q,b[1]+(uy+vy)*q])}
    for(let i=1;i<c-1;i++){put(P[0][0],P[0][1],ch,top);put(P[i][0],P[i][1],ch,top);put(P[i+1][0],P[i+1][1],ch,top)}
    for(let i=0;i<c;i++){const j=(i+1)%c;put(P[i][0],P[i][1],ch,top);put(P[j][0],P[j][1],ch,top);put(out[j][0],out[j][1],ch,0);put(P[i][0],P[i][1],ch,top);put(out[j][0],out[j][1],ch,0);put(out[i][0],out[i][1],ch,0)}}
  mGeo.setDrawRange(0,n);for(const a of[mGeo.attributes.position,mGeo.attributes.tone]){a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true}
  const rt=renderer.getRenderTarget(),on=renderer.xr.enabled;renderer.xr.enabled=false;renderer.setRenderTarget(maskRT);renderer.clear();renderer.render(maskScene,maskCam);renderer.setRenderTarget(rt);renderer.xr.enabled=on}

/* ───────── the lit wall. In mixed reality it dims and warms the real wall; otherwise it paints plaster. ───────── */
const U={mask:{value:maskRT.texture},ink:{value:null},lamp:{value:[V(0,-.4,1.7),V()]},tint:{value:[V(1,.74,.42),V(.45,.72,1)]},on:{value:[1,0]},beam:{value:[new THREE.Vector4(9,9,9,9)]},time:{value:0},dim:{value:.6},solid:{value:0},dawn:{value:0}};
const wallMat=new THREE.ShaderMaterial({uniforms:U,depthWrite:false,vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec2 p;uniform sampler2D mask,ink;uniform vec3 lamp[2];uniform vec3 tint[2];uniform float on[2];uniform vec4 beam[1];uniform float time,dim,solid,dawn;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 uv=p/vec2(${(PW*2).toFixed(2)},${(PH*2).toFixed(2)})+.5;bool in1=all(greaterThan(uv,vec2(.002)))&&all(lessThan(uv,vec2(.998)));
  vec3 m=in1?texture2D(mask,uv).rgb:vec3(0.);vec4 k=in1?texture2D(ink,uv):vec4(0.);
  float edge=smoothstep(1.7,1.12,abs(p.x))*smoothstep(1.1,.62,abs(p.y));
  vec4 b=beam[0];float moon=smoothstep(0.,.012,p.x-b.x)*smoothstep(0.,.012,b.y-p.x)*step(b.z,p.y)*step(p.y,b.w);
  m*=1.-moon;
  vec3 light=vec3(0.);float tot=0.,pool=0.;
  for(int i=0;i<2;i++){vec3 d=lamp[i]-vec3(p,0.);float r=lamp[i].z*lamp[i].z/dot(d,d);float I=r*r*on[i]*edge;float s=i==0?m.r:m.g;pool+=I;float lit=I*(1.-s);tot+=lit;light+=tint[i]*lit;}
  float ghost=m.b*pool;tot=max(0.,tot-ghost*.6);light*=1.-m.b*.6;
  float bands=.75+.25*n(vec2(p.x*40.,p.y*3.-time*.05));float mote=step(.985,n(vec2(p.x*90.,p.y*90.+time*1.5)));
  vec3 cool=vec3(.55,.72,1.)*moon*edge*(.3*bands+.35*mote);
  float both=on[1]>.1?.56:1.;light*=both;tot*=both;pool*=both;float shade=clamp(pool-tot,0.,1.);tot=min(tot,1.15);
  vec3 col;float a;
  if(solid>.5){float g=n(p*9.)*.5+n(p*37.)*.3+n(p*160.)*.2;vec3 wall=mix(vec3(.50,.47,.56),vec3(.62,.57,.60),g);
    col=wall*(vec3(.17,.155,.25)*(1.-shade*.72)+light*1.75+vec3(1.,.86,.7)*dawn*.7)+cool*.6;a=1.;
  }else{a=clamp(dim*(1.-.95*min(tot,1.))+shade*.32,0.,.93)*(1.-dawn);col=light*vec3(1.,.82,.6)*.3*(1.-dawn*.6)+cool*.75;}
  col=k.rgb+col*(1.-k.a);a=k.a+a*(1.-k.a);
  gl_FragColor=vec4(col,a);}`});
const wall=new THREE.Mesh(new THREE.PlaneGeometry(PW*2,PH*2),wallMat);wall.renderOrder=-9;root.add(wall);
const dark=new THREE.Mesh(new THREE.SphereGeometry(20,12,8),new THREE.ShaderMaterial({uniforms:{dim:U.dim,dawn:U.dawn},side:THREE.BackSide,depthWrite:false,depthTest:false,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float dim,dawn;void main(){gl_FragColor=vec4(0.,0.,0.,dim*(1.-dawn));}'}));
dark.renderOrder=-10;dark.frustumCulled=false;dark.visible=false;scene.add(dark);       // dims the whole real room a little, so the lantern seems to light it

/* ───────── pretend room for the preview ───────── */
const room=new THREE.Group();root.add(room);
{const wood=canvasTex(1024,1024,(g,w,h)=>{const r=mulberry(4);for(let i=0;i<8;i++){const y=i*128;g.fillStyle=`hsl(${22+r()*8} ${28+r()*8}% ${20+r()*6}%)`;g.fillRect(0,y,w,128);g.globalAlpha=.16;for(let k=0;k<46;k++){g.fillStyle=r()<.5?'#0d0508':'#a87850';g.fillRect(r()*w,y+r()*126,120+r()*500,1+r()*2)}g.globalAlpha=1;g.fillStyle='#0a0508';g.fillRect(0,y,w,3);g.fillRect(r()*w,y,3,128)}});wood.wrapS=wood.wrapT=THREE.RepeatWrapping;wood.repeat.set(2,2);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(8,5),new THREE.MeshStandardMaterial({map:wood,roughness:.6}));f.rotation.x=-Math.PI/2;f.position.set(0,-1.42,2.5);room.add(f);
 const sk=new THREE.Mesh(new THREE.BoxGeometry(8,.13,.025),new THREE.MeshStandardMaterial({color:0x6b6078,roughness:.7}));sk.position.set(0,-1.355,.012);room.add(sk)}

/* ───────── ink: the painted world, with a lit paper-cut rim ───────── */
const sx=x=>(x+PW)/(PW*2)*2048,sy=y=>(PH-y)/(PH*2)*1325,su=2048/(PW*2);
function paintInk(L,seed){return canvasTex(2048,1325,(g)=>{const r=mulberry(seed*97+5);
  // far hills and crooked houses, only a hint so nobody mistakes them for ground
  g.save();g.globalAlpha=.13;g.fillStyle='#1a1330';for(let k=0;k<2;k++){g.beginPath();g.moveTo(0,1325);let y=sy(-.3+k*.05);for(let x=0;x<=2048;x+=16)g.lineTo(x,y+Math.sin(x/170+seed*2+k*2)*46+Math.sin(x/61+seed+k)*14+k*60);g.lineTo(2048,1325);g.fill()}
  for(let i=0;i<7;i++){const x=150+r()*1750,b=sy(-.32)+Math.sin(x/170+seed*2)*46,w=34+r()*34,h=70+r()*90;g.beginPath();g.moveTo(x,b+40);g.lineTo(x-4+r()*8,b-h);g.lineTo(x+w/2+r()*10,b-h-34-r()*30);g.lineTo(x+w,b-h+r()*10);g.lineTo(x+w,b+40);g.fill()}g.restore();
  const INK='#17112b';
  for(const b of L.ink){const x0=sx(b[0]),x1=sx(b[1]),t=sy(b[2]),bot=Math.min(1325,sy(b[3]??-.95)),thin=b[3]!==undefined;
    g.fillStyle=INK;g.beginPath();g.moveTo(x0,t);g.lineTo(x1,t);
    if(thin){g.lineTo(x1-5,bot);for(let x=x1-5;x>x0+5;x-=14)g.lineTo(x-7,bot+3+r()*9);g.lineTo(x0+5,bot)}
    else{for(let y=t+20;y<bot;y+=26)g.lineTo(x1-4-r()*10*Math.min(1,(y-t)/90),y);g.lineTo(x1-8,bot);g.lineTo(x0+8,bot);for(let y=bot;y>t+20;y-=26)g.lineTo(x0+4+r()*10*Math.min(1,(y-t)/90),y)}
    g.closePath();g.fill();
    // scratched hatching
    g.save();g.clip();g.strokeStyle='#4a3c74';g.lineWidth=2;for(let i=0;i<(x1-x0)*(bot-t)/2600;i++){const x=x0+r()*(x1-x0),y=t+16+r()*(bot-t-16),l=8+r()*26;g.globalAlpha=.16+.3*Math.max(0,1-(y-t)/260);g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y-l*.35);g.stroke()}g.restore();
    const topY=b[2]>.55;if(!topY){g.strokeStyle='#ffcf8f';g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(x0+2,t+2);g.lineTo(x1-2,t+2);g.stroke();
      const G=L.gate;g.lineWidth=3;for(let x=x0+8;x<x1-8;x+=6+r()*22){if(r()<.45)continue;const h=5+r()*11;g.strokeStyle=r()<.2?'#ffcf8f':INK;g.beginPath();g.moveTo(x,t+3);g.quadraticCurveTo(x+(r()-.5)*4,t-h*.6,x+(r()-.5)*12,t-h);g.stroke()}
      if(x1-x0>230&&!thin)for(let i=0;i<2;i++){const x=x0+30+r()*(x1-x0-60),w=(x-1024)/su;if(L.stops.some(s=>Math.abs(s[0]-w)<.12)||(G&&Math.abs(G.x0-w)<.12)||Math.abs(L.start[0]-w)<.1)continue;
        if(r()<.5){g.fillStyle=INK;g.fillRect(x-2,t-16,4,18);g.fillStyle='#ff6f52';g.beginPath();g.ellipse(x,t-15,12,9,0,Math.PI,TAU);g.fill();g.fillStyle='#ffe9c9';g.fillRect(x-5,t-20,3,3);g.fillRect(x+3,t-19,3,3)}
        else{g.strokeStyle=INK;g.lineWidth=5;g.beginPath();g.moveTo(x,t+2);g.quadraticCurveTo(x+3,t-34,x-6,t-60);g.stroke();g.lineWidth=3;for(const s of[-1,1]){g.beginPath();g.moveTo(x,t-34);g.quadraticCurveTo(x+s*16,t-44,x+s*20,t-62);g.stroke()}g.fillStyle=INK;for(let j=0;j<16;j++){g.beginPath();g.ellipse(x-4+(r()-.5)*52,t-62+(r()-.5)*30,7,4,r()*3,0,TAU);g.fill()}}}}
  }
  // everything painted fades away low down on the wall
  g.globalCompositeOperation='destination-out';const f=g.createLinearGradient(0,sy(-.66),0,sy(-.95));f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,'#000');g.fillStyle=f;g.fillRect(0,sy(-.66),2048,1325);
  for(const[a,b]of[[0,sx(-1.0)],[2048,sx(1.0)]]){const e=g.createLinearGradient(a?a:0,0,b,0);e.addColorStop(0,'#000');e.addColorStop(.62,'#000');e.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=e;g.fillRect(Math.min(a,b),0,Math.abs(a-b),1325)}
})}

/* ───────── Wick, drawn fresh every frame ───────── */
const wc=document.createElement('canvas');wc.width=wc.height=224;const wg=wc.getContext('2d'),wickTex=new THREE.CanvasTexture(wc);wickTex.colorSpace=THREE.SRGBColorSpace;wickTex.generateMipmaps=false;wickTex.minFilter=THREE.LinearFilter;wickTex.userData.keep=1;
const wick=flat(.2,.2,wickTex);wick.renderOrder=6;root.add(wick);const wickGlow=halo(0xffa94d,.15);wickGlow.renderOrder=5;root.add(wickGlow);
let gait=0,face=1;
function drawWick(w,t,dt,cheer){const g=wg,u=224/.2;g.clearRect(0,0,224,224);g.save();g.translate(112,204);face+=(w.dir-face)*Math.min(1,dt*12);
  const walk=w.mode==='walk'?1:0;if(walk)gait+=dt*9.5;const s=Math.sin(gait)*walk,air=w.mode==='hop'||w.mode==='fall',win=w.mode==='win',look=!walk&&!air&&w.wait>1.6&&!win;
  const hopY=win?Math.abs(Math.sin(t*6))*14:0,bob=walk?Math.abs(Math.cos(gait))*3:Math.sin(t*2.4)*1.2;
  const fs=Math.abs(face)<.15?.15:face;g.translate(0,-hopY);if(w.mode==='poof'){const k=clamp(1-w.t/.4,0,1);g.scale(k,k)}g.scale(fs,1);
  const O='#1b1234',R='#ffd9a0';g.lineCap=g.lineJoin='round';
  // legs
  g.strokeStyle=O;g.lineWidth=9;for(const k of[-1,1]){const a=air?k*.5+.2:s*k*.55;g.beginPath();g.moveTo(k*5,-28);g.lineTo(k*5+Math.sin(a)*26,-2-(air?6:Math.max(0,Math.cos(a+1)*0)));g.lineTo(k*5+Math.sin(a)*26+6,-2-(air?6:0));g.stroke()}
  g.translate(0,-bob);if(air)g.rotate(w.mode==='fall'?-.12:.1);
  // scarf, streaming behind
  g.strokeStyle='#ff6f52';g.lineWidth=9;g.beginPath();g.moveTo(-4,-76);const fl=walk||air?1:.25;for(let i=1;i<=5;i++)g.lineTo(-6-i*9*(.45+.55*fl),-76+i*(7-6*fl)+Math.sin(t*7+i*1.1)*(2+3*fl));g.stroke();
  // cloak
  g.fillStyle=O;g.strokeStyle=R;g.lineWidth=2.6;const flare=w.mode==='fall'?16:0;g.beginPath();g.moveTo(2,-116);g.bezierCurveTo(26,-114,27,-84,14,-76);g.bezierCurveTo(22,-56,26+flare,-36,27+flare,-20);g.quadraticCurveTo(13,-14,0,-19);g.quadraticCurveTo(-13,-14,-27-flare,-20);g.bezierCurveTo(-26-flare,-40,-20,-60,-13,-76);g.bezierCurveTo(-27,-90,-22,-112,-10,-118);g.quadraticCurveTo(-14,-126,-24,-126);g.quadraticCurveTo(-8,-134,2,-116);g.closePath();g.fill();g.stroke();
  g.strokeStyle='#ff6f52';g.lineWidth=10;g.beginPath();g.moveTo(-11,-76);g.quadraticCurveTo(2,-70,14,-77);g.stroke();
  // face
  g.fillStyle='#ffe9c9';g.beginPath();g.ellipse(look?3:9,-94,look?13:11,13,0,0,TAU);g.fill();g.fillStyle=O;const blink=(t%3.7)<.12?.15:1;if(look){for(const k of[-4,8]){g.beginPath();g.ellipse(k,-94,2.5,4*blink,0,0,TAU);g.fill()}}else{g.beginPath();g.ellipse(13,-95,2.7,4.4*blink,0,0,TAU);g.fill()}
  // arm with the little lantern
  const lift=win?-1.5:look?-.9+Math.sin(t*5)*.2:-.25+s*.12,ax=12,ay=-62,hx=ax+Math.cos(lift)*27,hy=ay+Math.sin(lift)*27;g.strokeStyle=O;g.lineWidth=8;g.beginPath();g.moveTo(ax,ay);g.lineTo(hx,hy);g.stroke();
  g.lineWidth=2.5;g.strokeStyle=R;g.beginPath();g.moveTo(hx,hy);g.lineTo(hx,hy+9);g.stroke();g.fillStyle='#ffb14f';g.beginPath();g.roundRect(hx-8,hy+9,16,20,5);g.fill();g.fillStyle='#fff6d8';g.beginPath();g.ellipse(hx,hy+20,4,6.5,0,0,TAU);g.fill();
  g.restore();wickTex.needsUpdate=true;
  wick.position.set(w.x,w.y+.1-20/u,.006);wickGlow.position.set(w.x+face*.034,w.y+.062+hopY/u,.012);wickGlow.scale.setScalar(.15+.012*Math.sin(t*9));wickGlow.material.opacity=w.mode==='poof'?0:.75}

/* ───────── things you hold ───────── */
const grain=canvasTex(256,256,(g)=>{const r=mulberry(9);g.fillStyle='#d9a86c';g.fillRect(0,0,256,256);for(let i=0;i<90;i++){g.strokeStyle=r()<.6?'#a8713d':'#f0cd98';g.globalAlpha=.12+r()*.25;g.lineWidth=1+r()*3;const y=r()*256;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(80,y+r()*16-8,170,y+r()*16-8,256,y);g.stroke()}});grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.userData.keep=1;
const brass=()=>new THREE.MeshStandardMaterial({color:0xd8a24a,metalness:.35,roughness:.38});
const FACES=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]];
function solidMesh(pieces){const P=[],uv=[];for(const c of pieces)for(const f of FACES){const q=f.map(i=>c[i]),a=V(...q[0]),b=V(...q[1]),d=V(...q[3]),w=a.distanceTo(b)*9,h=a.distanceTo(d)*9;for(const i of[0,1,2,0,2,3]){P.push(...q[i]);uv.push([0,w,w,0][i],[0,0,h,h][i])}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:grain,roughness:.62,side:THREE.DoubleSide,emissive:0xffa040,emissiveIntensity:.05}))}
const rod=(a,b,r=.0025)=>{const A=V(...a),B=V(...b),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,A.distanceTo(B),8),brass());m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UP,B.sub(A).normalize());return m};
function lampMesh(cool,moves){const g=new THREE.Group(),c=cool?0x8fc4ff:0xffb560,B=brass();const add=(geo,m,y)=>{const x=new THREE.Mesh(geo,m);x.position.y=y;g.add(x);return x};
  add(new THREE.CylinderGeometry(.036,.044,.014,20),B,-.052);add(new THREE.CylinderGeometry(.012,.036,.022,20),B,.055);add(new THREE.TorusGeometry(.02,.0028,8,24),B,.082);
  for(let i=0;i<6;i++){const a=i/6*TAU,r=rod([Math.cos(a)*.033,-.046,Math.sin(a)*.033],[Math.cos(a)*.033,.046,Math.sin(a)*.033],.0017);g.add(r)}
  add(new THREE.CylinderGeometry(.03,.03,.088,20,1,true),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false}),0);
  const f=add(new THREE.SphereGeometry(.011,14,12),new THREE.MeshBasicMaterial({color:cool?0xe4f1ff:0xfff0cf}),0);f.scale.set(1,1.9,1);const h=halo(c,.26);g.add(h);
  const l=new THREE.PointLight(c,1.5,0,1.6);g.add(l);g.userData={f,h,l};
  if(moves){const t=new THREE.Mesh(new THREE.TorusGeometry(.066,.004,8,36),new THREE.MeshBasicMaterial({color:0xffe0ae}));g.add(t);g.userData.ring=t}
  return g}

/* ───────── in-world words and beads ───────── */
const words=flat(1.5,.3,null);words.position.set(0,.8,.004);words.renderOrder=3;root.add(words);let said='';
function say(title,line){const k=title+'|'+line;if(k===said)return;said=k;words.material.map?.dispose();words.material.map=canvasTex(1500,300,(g)=>{g.textAlign='center';g.shadowColor='#0b0716';g.shadowBlur=16;g.fillStyle='#ffc987';g.font='92px '+TITLE;g.fillText(title,750,120);g.fillStyle='#fff3df';g.font='500 47px '+BODY;g.fillText(line,750,212,1460)});words.material.needsUpdate=true}
const strip=new THREE.Group();strip.position.set(0,-.86,.005);root.add(strip);let buttons=[];
const store={get(){try{return JSON.parse(localStorage.getItem('shadow-lantern')||'[]')}catch{return[]}},add(i){try{const a=new Set(this.get());a.add(i);localStorage.setItem('shadow-lantern',JSON.stringify([...a]))}catch{}}};
function buildStrip(){while(strip.children.length)drop(strip.children[0]);buttons=[];const done=new Set(store.get()),N=LEVELS.length,add=(x,w,draw,fn,label)=>{const m=flat(w,.084,canvasTex(Math.round(w*1200),101,draw));m.position.x=x;m.renderOrder=4;strip.add(m);buttons.push({x,w,h:.084,fn,m,label})};
  LEVELS.forEach((L,i)=>{const here=i===G.i,x=-.62+i*.088;add(x,.084,(g,w,h)=>{g.beginPath();g.arc(w/2,h/2,here?46:39,0,TAU);g.fillStyle=here?'#ffb765':done.has(i)?'#7a4a2a':'#1d1634';g.fill();g.lineWidth=4;g.strokeStyle=here?'#fff':'#ffcf8f';g.stroke();g.fillStyle=here?'#241405':'#ffe9c9';g.textAlign='center';g.font='700 46px '+BODY;g.fillText(i+1,w/2,h/2+16)},()=>load(i),'level '+(i+1))});
  const pill=(x,w,t,fn)=>add(x,w,(g,W,h)=>{g.beginPath();g.roundRect(4,8,W-8,h-16,42);g.fillStyle='#1d1634';g.fill();g.lineWidth=4;g.strokeStyle='#ffcf8f';g.stroke();g.fillStyle='#ffe9c9';g.textAlign='center';g.font='700 42px '+BODY;g.fillText(t,W/2,h/2+15)},fn,t);
  pill(.43,.17,'Restart',()=>load(G.i));if(G.mode==='xr')pill(.63,.2,'Move wall',()=>place())}

/* ───────── sound: Wick's footsteps play the tune ───────── */
let AC=null,master,wet;const TUNE=[0,4,7,9,7,4,2,4,0,-3,0,4,2,-1,2,5,9,7,5,4,2,0,-1,2,0,4,7,12,9,7,4,2];let note=0,stepT=0;
function audioOn(){if(AC){AC.resume();return}try{AC=new(window.AudioContext||webkitAudioContext)();master=AC.createGain();master.gain.value=.5;master.connect(AC.destination);wet=AC.createDelay(1);wet.delayTime.value=.31;const f=AC.createGain();f.gain.value=.34;const l=AC.createBiquadFilter();l.type='lowpass';l.frequency.value=1700;wet.connect(l);l.connect(f);f.connect(wet);f.connect(master)}catch{AC=null}}
function pluck(semi,vol=.13,len=1.1,when=0,type='triangle'){if(!AC)return;const t=AC.currentTime+when,o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain(),f=392*2**(semi/12);o.type=type;o.frequency.value=f;o2.type='sine';o2.frequency.value=f*3.01;const h=AC.createGain();h.gain.value=.16;o2.connect(h);h.connect(g);o.connect(g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0004,t+len);g.connect(master);g.connect(wet);for(const x of[o,o2]){x.start(t);x.stop(t+len)}}
const SFX={hop:()=>pluck(12,.05,.3),land:()=>pluck(-12,.09,.3,0,'sine'),fall:()=>[7,3,-2].forEach((n,i)=>pluck(n,.07,.4,i*.09,'sine')),poof:()=>[0,5].forEach((n,i)=>pluck(n,.06,.8,.4+i*.1)),ember:()=>[7,12,16,19].forEach((n,i)=>pluck(n,.12,1.3,i*.075)),eye:()=>pluck(-5,.13,.9,0,'sine'),gate:()=>[-12,-7,-5].forEach((n,i)=>pluck(n,.15,1.2,i*.1,'sine')),win:()=>[0,4,7,12,16,19,24].forEach((n,i)=>pluck(n,.13,1.9,i*.11)),grab:()=>pluck(19,.045,.16),drop:()=>pluck(14,.04,.16)};

/* ───────── game state ───────── */
const G={mode:'attract',i:0,w:null,wonT:0},set=new THREE.Group();root.add(set);let view=null;
function load(i){G.i=clamp(i,0,LEVELS.length-1);const L=LEVELS[G.i];pointers.forEach(p=>p.held=null);G.w=new World(L,{hands:G.hands&&G.mode==='xr'});G.wonT=0;G.sel=0;
  while(set.children.length)drop(set.children[0]);U.ink.value?.dispose();const ink=paintInk(L,G.i+1);ink.colorSpace=THREE.NoColorSpace;ink.premultiplyAlpha=true;ink.needsUpdate=true;U.ink.value=ink;
  const b=L.beams?.[0];U.beam.value[0].set(b?b.x0:9,b?b.x1:9,-2,2);U.on.value=[1,L.lamps[1]?1:0];
  view={objs:G.w.objects.map(o=>{const g=new THREE.Group(),m=solidMesh(o.pieces);g.add(m);set.add(g);const c=o.con;let aid=null;
      if(c.type==='free'){aid=new THREE.Mesh(new THREE.CylinderGeometry(.0007,.0007,.34,5),new THREE.MeshBasicMaterial({color:0xffe0b0,transparent:true,opacity:.3}));set.add(aid)}
      if(c.type==='rail'){set.add(rod(c.a,c.b));for(const p of[c.a,c.b]){const s=new THREE.Mesh(new THREE.SphereGeometry(.008,14,10),brass());s.position.set(...p);set.add(s)}}
      if(c.type==='spin'){set.add(rod([o.pos[0],o.pos[1]-.42,o.pos[2]],[o.pos[0],o.pos[1]+.055,o.pos[2]]));const k=new THREE.Mesh(new THREE.TorusGeometry(.05,.0025,8,40),brass());k.rotation.x=Math.PI/2;k.position.set(o.pos[0],o.pos[1]-.055,o.pos[2]);set.add(k)}
      if(c.type==='fixed')set.add(rod([o.pos[0],o.pos[1]-.9,o.pos[2]],o.pos,.0018));
      return{g,m,aid}}),
    lamps:G.w.lamps.map(l=>{const m=lampMesh(l.cool,!!l.move);set.add(m);return m}),
    embers:L.stops.map((s,k)=>{const g=new THREE.Group(),last=k===L.stops.length-1;g.position.set(s[0],s[1],.008);
      if(last){const d=flat(.13,.17,canvasTex(260,340,(c)=>{c.beginPath();c.moveTo(20,338);c.lineTo(20,130);c.arc(130,130,110,Math.PI,0);c.lineTo(240,338);c.closePath();const q=c.createRadialGradient(130,210,10,130,200,200);q.addColorStop(0,'#fff4d2');q.addColorStop(.5,'#ffc163');q.addColorStop(1,'#e2662f');c.fillStyle=q;c.fill();c.lineWidth=16;c.strokeStyle='#17112b';c.stroke();c.lineWidth=5;c.beginPath();c.moveTo(130,24);c.lineTo(130,338);c.moveTo(24,200);c.lineTo(236,200);c.stroke()}));d.position.y=.025;d.renderOrder=2;g.add(d);const h=halo(0xff9a3c,.42);h.position.y=.02;h.material.opacity=.4;h.renderOrder=1;g.add(h);g.userData.h=h}
      else{const h=halo(0xffb04a,.15);h.renderOrder=5;const c=flat(.05,.05,glow,{color:0xfff3c8});c.renderOrder=5;g.add(h,c);g.userData.h=h}set.add(g);return g}),
    eyes:G.w.eyes.map(e=>{const g=new THREE.Group(),R=Math.max(e.r*1.15,.036),C=(r,c,z,ro)=>{const m=new THREE.Mesh(new THREE.CircleGeometry(r,36),new THREE.MeshBasicMaterial({color:c,transparent:true,depthWrite:false}));m.position.z=z;m.renderOrder=ro;g.add(m);return m};g.position.set(e.x,e.y,.004);
      const rim=C(R*1.16,e.lit?0xffb04a:0x17112b,0,1),ball=C(R,0xfff1d6,.001,2),iris=C(R*.52,e.lit?0xff8a2a:0x6a4bd0,.002,3),pup=C(R*.27,0x120e1f,.003,4),lid=new THREE.Mesh(new THREE.RingGeometry(R*.86,R*1.12,30,1,Math.PI*1.12,Math.PI*.76),new THREE.MeshBasicMaterial({color:0xffcf8f,transparent:true,depthWrite:false}));lid.position.y=R*.55;lid.position.z=.003;lid.renderOrder=4;g.add(lid);
      if(e.lit)for(let i=0;i<10;i++){const a=i/10*TAU,m=new THREE.Mesh(new THREE.CircleGeometry(R*.16,3),new THREE.MeshBasicMaterial({color:0xffb04a,transparent:true,depthWrite:false}));m.position.set(Math.cos(a)*R*1.42,Math.sin(a)*R*1.42,0);m.rotation.z=a;m.renderOrder=1;g.add(m)}
      set.add(g);return{g,R,rim,ball,iris,pup,lid,o:1}}),gate:null};
  if(G.w.gate){const q=G.w.gate,w=q.x1-q.x0,h=q.y1-q.y0;const m=flat(w,h,canvasTex(128,Math.round(128*h/w),(c,W,H)=>{c.strokeStyle='#17112b';c.lineCap='round';c.lineWidth=20;for(const x of[14,64,114]){c.beginPath();c.moveTo(x,0);c.lineTo(x,H-12);c.stroke()}c.lineWidth=12;for(let y=30;y<H-30;y+=86){c.beginPath();c.moveTo(4,y);c.lineTo(124,y);c.stroke()}c.strokeStyle='#ffcf8f';c.lineWidth=4;for(const x of[14,64,114]){c.beginPath();c.moveTo(x,0);c.lineTo(x,H-12);c.stroke()}}));m.renderOrder=2;set.add(m);view.gate=m}
  say(L.name,L.hands&&!(G.hands&&G.mode==='xr')?'Borrow this wooden one. With tracked hands, use your own.':L.hint);buildStrip()}

/* ───────── pointers: two hands, two controllers, or one mouse ───────── */
const mk=()=>({valid:false,o:V(),d:V(0,0,-1),pos:V(),q:new THREE.Quaternion(),sel:false,was:false,held:null,hand:false,stick:[0,0],J:null,hover:null});
const pointers=[mk(),mk()],mouse=mk();mouse.mouse=true;
const dots=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.006,14,10),new THREE.MeshBasicMaterial({color:0xffe0ae}));m.visible=false;root.add(m);return m});
const beamsV=[0,1].map(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,-1],3));g.setAttribute('color',new THREE.Float32BufferAttribute([1,.85,.6,.75,1,.85,.6,0],4));const l=new THREE.Line(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true}));l.visible=false;l.frustumCulled=false;root.add(l);return l});
const ring=new THREE.Mesh(new THREE.RingGeometry(.011,.016,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));ring.renderOrder=8;ring.visible=false;root.add(ring);
const things=()=>[...G.w.objects.filter(o=>o.con.type!=='fixed').map(o=>({o,c:o.pos})),...G.w.lamps.filter(l=>l.move).map(l=>({l,c:l.pos}))];
function find(p){let best=null,bd=9;const taken=pointers.concat(mouse).map(q=>q.held&&(q.held.o||q.held.l));
  for(const t of things()){if(taken.includes(t.o||t.l))continue;const c=V(...t.c);
    if(!p.mouse){const d=c.distanceTo(p.pos);if(d<.12&&d-1<bd){bd=d-1;best={...t,near:true}}}
    const u=c.clone().sub(p.o),k=u.dot(p.d);if(k<=0)continue;const off=u.addScaledVector(p.d,-k).length(),lim=.065+k*(p.mouse?.012:.03);if(off<lim&&off<bd){bd=off;best={...t,near:false}}}
  if(p.d.z<-.05){const k=-p.o.z/p.d.z,x=p.o.x+p.d.x*k,y=p.o.y+p.d.y*k-strip.position.y;p.hit=[x,y+strip.position.y];if(!best||(bd>.04&&!best.near)){const b=buttons.find(b=>Math.abs(x-b.x)<b.w/2+.004&&Math.abs(y)<b.h/2+.02);if(b)return{b}}}else p.hit=null;
  return best}
function grab(p,t){const o=t.o;p.held={...t,pos0:V(...t.c),q0:new THREE.Quaternion(...(o?o.q:[0,0,0,1])),hp:p.pos.clone(),hq:p.q.clone(),t0:o?.t,a0:o?.a,push:0,roll:0};if(o)G.sel=o.i;SFX.grab();p.pulse?.(.35,25)}
const _q=new THREE.Quaternion();
function hold(p,dt){const h=p.held,o=h.o;const mv=p.pos.clone().sub(h.hp),dq=p.q.clone().multiply(_q.copy(h.hq).invert()),gain=h.near?1:1.35;
  if(Math.abs(p.stick[1])>.2)h.push-=p.stick[1]*dt*.55;if(Math.abs(p.stick[0])>.35)h.roll-=p.stick[0]*dt*1.6;
  const k=err=>1-Math.exp(-dt*(p.mouse?30:clamp(9+err*260,9,34)));
  if(h.l){const g=h.pos0.clone().addScaledVector(mv,gain),c=V(...h.l.pos);c.lerp(g,k(c.distanceTo(g)));G.w.setLamp(h.l,c.toArray());return}
  if(o.con.type==='rail'){const a=V(...o.con.a),d=V(...o.con.b).sub(a),L=d.length(),t=h.t0+(mv.dot(d.normalize())*gain-h.push*-1)/L;G.w.setRail(o,o.t+(clamp(t,0,1)-o.t)*k(.03));return}
  if(o.con.type==='spin'){const tw=2*Math.atan2(dq.y,dq.w),a=h.a0+(tw>Math.PI?tw-TAU:tw<-Math.PI?tw+TAU:tw)+mv.x*7+h.roll*1.2;G.w.setSpin(o,o.a+(a-o.a)*k(.03));return}
  const g=h.near?h.pos0.clone().sub(h.hp).applyQuaternion(dq).add(p.pos):h.pos0.clone().addScaledVector(mv,gain);g.z+=h.push;
  const tq=dq.multiply(h.q0);if(h.roll)tq.premultiply(_q.setFromAxisAngle(V(0,0,1),h.roll));
  const c=V(...o.pos),f=k(c.distanceTo(g));c.lerp(g,f);G.w.setFree(o,c.toArray(),new THREE.Quaternion(...o.q).slerp(tq,k(.02)).toArray());
  if(h.push&&(o.pos[2]>=1.47||o.pos[2]<=.13))h.push=clamp(h.push,-1.4,1.4)}
function input(dt){let shown=false;for(const p of xr?pointers:[mouse]){if(!p.valid){p.held=null;p.was=false;p.hover=null;continue}
    if(p.held){if(!p.sel){p.held=null;SFX.drop()}else hold(p,dt)}
    else{const t=find(p);p.hover=t;if(p.sel&&!p.was){audioOn();if(G.mode==='place'){hang();p.was=true;return}if(t?.b){SFX.grab();p.was=true;t.b.fn();return}if(t)grab(p,t)}}
    if(p.hover?.b&&!p.held&&p.hit){ring.position.set(p.hit[0],p.hit[1],.01);shown=true}p.was=p.sel}ring.visible=shown;for(const b of buttons)b.m.scale.setScalar((xr?pointers:[mouse]).some(p=>p.hover?.b===b&&!p.held)?1.1:1)}

/* ───────── hands and controllers in the headset ───────── */
const JN=['wrist',...[['thumb',['metacarpal','phalanx-proximal','phalanx-distal','tip']],...['index','middle','ring','pinky'].map(f=>[f+'-finger',['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip']])].flatMap(([f,s])=>s.map(j=>f+'-'+j))];
const BONES=[];{let i=1;for(const n of[4,5,5,5,5]){BONES.push([0,i]);for(let k=0;k<n-1;k++)BONES.push([i+k,i+k+1]);i+=n}}
const handMask=pointers.map(()=>{const m=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshBasicMaterial({colorWrite:false}),BONES.length*4);m.frustumCulled=false;m.visible=false;m.renderOrder=-8;root.add(m);return m}); // your real fingers stay in front of game objects
const _m=new THREE.Matrix4(),_i=new THREE.Matrix4(),_p=V(),_s=V();
function readXR(frame,ref){_i.copy(root.matrixWorld).invert();const seen=[0,0],scale=root.scale.x;let hands=false;
  for(const src of frame.session.inputSources){const i=src.handedness==='left'?0:1,p=pointers[i];if(seen[i])continue;const ray=frame.getPose(src.targetRaySpace,ref);
    if(ray){_m.fromArray(ray.transform.matrix).premultiply(_i);p.o.setFromMatrixPosition(_m);p.d.set(0,0,-1).transformDirection(_m)}
    if(src.hand){const J=JN.map(n=>{const s=src.hand.get(n);return s&&frame.getJointPose?.(s,ref)});if(!J[0]||!J[9]||!J[4])continue;seen[i]=1;hands=true;p.hand=true;p.stick=[0,0];p.pulse=null;
      const P=J.map((j,k)=>{if(!j)return null;const q=j.transform.position,v=V(q.x,q.y,q.z).applyMatrix4(_i);const old=p.J?.[k];if(old&&old.distanceTo(v)<.12)v.lerp(old,.45);return v});p.J=P;p.R=J.map(j=>(j?.radius||.008)/scale);
      const gap=P[4].distanceTo(P[9])*scale;p.sel=p.sel&&p.valid?gap<.042:gap<.02;p.pos.copy(P[4]).add(P[9]).multiplyScalar(.5);const o=J[0].transform.orientation;p.q.copy(root.quaternion).invert().multiply(_q.set(o.x,o.y,o.z,o.w));if(!ray){p.o.copy(p.pos);p.d.set(0,0,-1)}p.valid=true;
      const M=handMask[i];M.visible=true;let n=0;for(const[a,b]of BONES)for(let q=0;q<4;q++){if(!P[a]||!P[b]){M.setMatrixAt(n++,_m.makeScale(0,0,0));continue}_p.copy(P[a]).lerp(P[b],q/3);const r=p.R[b]*1.02;M.setMatrixAt(n++,_m.makeScale(r,r,r).setPosition(_p))}M.instanceMatrix.needsUpdate=true;
    }else{const gp=(src.gripSpace&&frame.getPose(src.gripSpace,ref))||ray;if(!gp)continue;seen[i]=1;p.hand=false;p.J=null;handMask[i].visible=false;_m.fromArray(gp.transform.matrix).premultiply(_i).decompose(p.pos,p.q,_s);
      const g=src.gamepad,b=k=>!!g?.buttons[k]?.pressed;p.sel=b(0)||b(1);p.stick=g&&g.axes.length>3?[g.axes[2],g.axes[3]]:[0,0];p.pulse=(a,ms)=>{try{g?.hapticActuators?.[0]?.pulse(a,ms)}catch{}};if(b(4)&&!p.x)load(G.i);p.x=b(4);p.valid=true}
    dots[i].visible=true;dots[i].position.copy(p.pos);const far=!p.held&&p.hover&&!p.hover.near;beamsV[i].visible=!!far;if(far){beamsV[i].position.copy(p.o);beamsV[i].quaternion.setFromUnitVectors(V(0,0,-1),p.d);beamsV[i].scale.setScalar(.5)}}
  pointers.forEach((p,i)=>{if(!seen[i]){p.valid=p.sel=false;p.J=null;dots[i].visible=beamsV[i].visible=handMask[i].visible=false}});
  if(hands!==!!G.hands&&(hands||pointers.some(p=>p.valid))){G.hands=hands;if(LEVELS[G.i].hands&&G.mode==='xr')load(G.i)}
  // your hands throw shadows too: faint ones usually, real ground on the last level
  if(G.w)G.w.extra=pointers.map((p,i)=>({solid:!!LEVELS[G.i].hands,pieces:p.valid&&p.J&&G.mode==='xr'?BONES.map(([a,b])=>{const A=p.J[a],B=p.J[b];if(!A||!B)return null;const r=p.R[a]*.9,s=p.R[b]*.9,e=.7;return[[A,r],[B,s]].flatMap(([c,q])=>[[1,0],[e,e],[0,1],[-e,e],[-1,0],[-e,-e],[0,-1],[e,-e]].map(([x,y])=>[c.x+x*q,c.y+y*q,c.z]))}).filter(Boolean):[]}))}

/* ───────── finding the wall ───────── */
let xr=null,anchor=null,anchor0=null,wantAnchor=false,placeT=0,spot=null;
function place(){G.mode='place';placeT=0;pointers.forEach(p=>p.held=null);anchor?.delete?.();anchor=anchor0=null;words.visible=true;buildStrip()}
function seekWall(frame,ref,dt){placeT+=dt;const vp=frame.getViewerPose(ref);if(!vp)return;const m=_m.fromArray(vp.transform.matrix),eye=V().setFromMatrixPosition(m),f=V(0,0,-1).transformDirection(m),fh=f.clone().setY(0).normalize();let best=null;
  for(const pl of frame.detectedPlanes||xr.detectedPlanes||[]){const q=frame.getPose(pl.planeSpace,ref);if(!q)continue;const M=new THREE.Matrix4().fromArray(q.transform.matrix),n=V(0,1,0).transformDirection(M);if(Math.abs(n.y)>.35)continue;const lab=String(pl.semanticLabel||'').toLowerCase();if(lab&&!/wall/.test(lab)||/art/.test(lab))continue;
    n.y=0;n.normalize();const c=V().setFromMatrixPosition(M);if(n.dot(eye.clone().sub(c))<0)n.negate();const den=fh.dot(n);if(den>-.35)continue;const t=c.clone().sub(eye).dot(n)/den;if(t<.6||t>6)continue;
    const hit=eye.clone().addScaledVector(fh,t),r=V().crossVectors(UP,n);let lo=1e9,hi=-1e9,top=-1e9;for(const v of pl.polygon){const w=V(v.x,v.y,v.z).applyMatrix4(M),u=w.clone().sub(hit).dot(r);lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.max(top,w.y)}
    if(!lab&&(hi-lo)*2<2)continue;if(lo>.2||hi<-.2)continue;const D=eye.clone().sub(hit).dot(n);if(!best||t<best.t)best={t,hit,n,r,lo,hi,top,D}}
  if(!best&&placeT>2.5){const D=1.95;best={hit:eye.clone().addScaledVector(fh,D),n:fh.clone().negate(),lo:-9,hi:9,top:9,D,screen:true}}
  if(!best){if(placeT<2.5||!spot)root.visible=false;return}
  const w=best.hi-best.lo,s=Math.min(clamp(best.D/1.95,.72,1.12),Math.max(.6,w/2.1)),half=Math.min(w/2,1.02*s),u=clamp(0,best.lo+half,best.hi-half);
  if(!best.screen)best.hit.addScaledVector(best.r,u);const y=Math.min(Math.max(eye.y-.16,.98*s),best.top-.72*s);
  root.visible=true;const k=spot?1-Math.exp(-dt*10):1,yaw=Math.atan2(best.n.x,best.n.z);root.position.lerp(V(best.hit.x,y,best.hit.z).addScaledVector(best.n,.004),k);root.quaternion.slerp(_q.setFromAxisAngle(UP,yaw),k);root.scale.setScalar(s);root.updateMatrixWorld(true);spot=best;U.solid.value=best.screen?1:0;
  say('Find a clear wall',best.screen?'No wall found, so here is a paper screen. Pinch or press the trigger to start.':'Look at one, then pinch or press the trigger to hang the lantern.')}
function hang(){if(!root.visible)return;G.mode='xr';wantAnchor=true;load(G.i)}
function keepAnchored(frame,ref){if(wantAnchor){wantAnchor=false;const p=root.position;try{frame.createAnchor?.(new XRRigidTransform({x:p.x,y:p.y,z:p.z}),ref)?.then(a=>{anchor=a;anchor0=null}).catch(()=>{})}catch{}}
  if(!anchor||G.mode!=='xr')return;const q=frame.getPose(anchor.anchorSpace,ref);if(!q)return;const A=new THREE.Matrix4().fromArray(q.transform.matrix),s=root.scale.x;if(!anchor0){anchor0=A.clone().invert().multiply(new THREE.Matrix4().compose(root.position,root.quaternion,V(1,1,1)));return}
  A.multiply(anchor0).decompose(root.position,root.quaternion,_s);root.scale.setScalar(s);root.updateMatrixWorld(true)}
const mat=new THREE.Group();{const f=canvasTex(256,256,(g)=>{g.fillStyle='#ffcf8f';for(const s of[-1,1]){g.save();g.translate(128+s*40,128);g.rotate(s*.1);g.beginPath();g.ellipse(0,-22,24,40,0,0,TAU);g.fill();g.beginPath();g.ellipse(0,46,19,24,0,0,TAU);g.fill();g.restore()}});const m=flat(.42,.42,f);m.rotation.x=-Math.PI/2;mat.add(m);mat.visible=false;root.add(mat)}

async function enterXR(){audioOn();const st=t=>$('status').textContent=t;$('goXR').disabled=true;st('Starting…');
  try{const kind=await navigator.xr.isSessionSupported('immersive-ar')?'immersive-ar':'immersive-vr',s=await navigator.xr.requestSession(kind,{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','plane-detection','anchors']});
    renderer.xr.setReferenceSpaceType('local-floor');s.addEventListener('end',()=>{xr=null;anchor=anchor0=spot=null;[...dots,...beamsV,...handMask,mat].forEach(o=>o.visible=false);pointers.forEach(p=>{p.valid=p.sel=false;p.held=null});$('goXR').disabled=false;st('Welcome back.');attract();setTimeout(resize,60)});
    await renderer.xr.setSession(s);xr=s;$('start').hidden=true;$('hud').hidden=true;const ar=kind==='immersive-ar';room.visible=false;dark.visible=ar;U.solid.value=ar?0:1;wall.geometry.dispose();wall.geometry=new THREE.PlaneGeometry(PW*2,PH*2);root.position.set(0,1.4,-2);root.visible=false;spot=null;place()
  }catch(e){$('goXR').disabled=false;st(e?.name==='NotAllowedError'?'The headset did not allow it. Press the button again and choose Allow.':e?.name==='SecurityError'?'This page may not start mixed reality where it is open now. The screen version still works.':'Mixed reality could not start ('+(e?.name||'unknown')+'). Open this page in the Quest 3 browser.');if(G.mode!=='attract')attract()}}

/* ───────── screen version ───────── */
function flatRoom(){root.position.set(0,0,0);root.quaternion.identity();root.scale.setScalar(1);root.visible=room.visible=true;dark.visible=false;U.solid.value=1;wall.geometry.dispose();wall.geometry=new THREE.PlaneGeometry(8,3.6);wall.position.set(0,0,0);root.updateMatrixWorld(true)}
function resize(){if(renderer.xr.isPresenting)return;const a=innerWidth/innerHeight;renderer.setSize(innerWidth,innerHeight,false);camera.aspect=a;const need=2*Math.atan(1.14/a/3.1)*180/Math.PI;camera.fov=clamp(Math.max(48,need),48,100);camera.position.set(0,.3,3.1);camera.lookAt(0,-.14,0);camera.updateProjectionMatrix();camera.updateMatrixWorld()}
addEventListener('resize',resize);
function attract(){G.mode='attract';flatRoom();load(0);strip.visible=words.visible=false;$('start').hidden=false;$('hud').hidden=true;resize()}
function preview(i=0){audioOn();G.mode='preview';$('start').hidden=true;$('hud').hidden=false;strip.visible=words.visible=true;load(i);cv.focus()}
const R=new THREE.Raycaster(),N2=new THREE.Vector2();let turn=null,hz=0;
function aimMouse(e){N2.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);R.setFromCamera(N2,camera);mouse.o.copy(R.ray.origin);mouse.d.copy(R.ray.direction);mouse.valid=true;const z=mouse.held?mouse.held.z:1.2,k=(z-mouse.o.z)/mouse.d.z;mouse.pos.copy(mouse.o).addScaledVector(mouse.d,k)}
const depth=(o,d)=>{if(!o)return;if(o.con.type==='rail')G.w.setRail(o,o.t+d);else if(o.con.type==='free'){const L=G.w.lamps[0].pos,z=clamp(o.pos[2]+d*.8,.2,1.46),k=(L[2]-z)/(L[2]-o.pos[2]);G.w.setFree(o,[L[0]+(o.pos[0]-L[0])*k,L[1]+(o.pos[1]-L[1])*k,z]);if(mouse.held?.o===o){mouse.held.pos0.set(...o.pos);mouse.held.z=z;mouse.held.hp.copy(mouse.pos)}}};
const spinBy=(o,ax,ay)=>{if(!o)return;if(o.con.type==='spin')G.w.setSpin(o,o.a+ay);else if(o.con.type==='free'){const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(ax,ay,0)).multiply(new THREE.Quaternion(...o.q));G.w.setFree(o,o.pos,q.toArray())}};
const picked=()=>G.w?.objects[G.sel]?.con.type!=='fixed'?G.w.objects[G.sel]:null;
cv.addEventListener('pointerdown',e=>{if(G.mode!=='preview')return;cv.setPointerCapture(e.pointerId);aimMouse(e);if(e.button===2){const t=find(mouse);if(t?.o)G.sel=t.o.i;turn=[e.clientX,e.clientY];return}
  const t=find(mouse);if(t?.b){t.b.fn();return}if(t){const z=t.c[2],k=(z-mouse.o.z)/mouse.d.z;mouse.pos.copy(mouse.o).addScaledVector(mouse.d,k);mouse.sel=mouse.was=true;grab(mouse,t);mouse.held.near=true;mouse.held.z=z}else if(picked()&&picked().con.type!=='free'){turn=[e.clientX,e.clientY]}});
cv.addEventListener('pointermove',e=>{if(G.mode!=='preview')return;if(turn){spinBy(picked(),(e.clientY-turn[1])*.008,(e.clientX-turn[0])*.01);turn=[e.clientX,e.clientY];return}aimMouse(e);cv.style.cursor=mouse.held?'grabbing':find(mouse)?'grab':'default'});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,()=>{mouse.sel=false;turn=null});
cv.addEventListener('contextmenu',e=>e.preventDefault());cv.addEventListener('wheel',e=>{if(G.mode!=='preview')return;e.preventDefault();depth(mouse.held?.o||(find(mouse)?.o)||picked(),-clamp(e.deltaY*(e.deltaMode?20:1),-300,300)*.00035)},{passive:false});
let holdBtn=null;for(const b of document.querySelectorAll('[data-hold]')){b.addEventListener('pointerdown',()=>holdBtn=b.dataset.hold);for(const ev of['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>holdBtn=null);b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')holdBtn=b.dataset.hold});b.addEventListener('keyup',()=>holdBtn=null)}
$('again').onclick=()=>load(G.i);$('quit').onclick=attract;$('goPreview').onclick=()=>preview(store.get().length?Math.min(LEVELS.length-1,Math.max(...store.get())+1):0);$('goXR').onclick=enterXR;

/* ───────── every frame ───────── */
let last=0,clock=0;
function frameStep(dt,frame){clock+=dt;U.time.value=clock;const ref=xr&&renderer.xr.getReferenceSpace();
  if(xr&&frame&&ref){keepAnchored(frame,ref);readXR(frame,ref);if(G.mode==='place')seekWall(frame,ref,dt)}
  if(holdBtn&&G.mode==='preview'){const o=picked();if(holdBtn==='near')depth(o,dt*.35);if(holdBtn==='far')depth(o,-dt*.35);if(holdBtn==='turn')spinBy(o,0,dt*1.1);if(holdBtn==='tilt'&&o?.con.type==='free'){const q=qMul([0,0,Math.sin(dt*.5),Math.cos(dt*.5)],o.q);G.w.setFree(o,o.pos,q)}}
  if(G.mode==='preview'||xr)input(dt);const w=G.w;if(!w)return;
  if(G.mode==='attract'){const o=w.objects[0],a=clock*.35;w.setFree(o,[Math.sin(a)*.012,-.338+Math.sin(a*1.7)*.003,1.27],[0,Math.sin(a*.8)*.05,0,1])}
  if(G.mode!=='place')w.update(dt);
  while(w.events.length){const e=w.events.shift();SFX[e]?.();if(e==='win'){if(G.mode!=='attract')store.add(G.i);G.wonT=.001}}
  if(w.w.mode==='walk'){stepT+=dt;if(stepT>.27){stepT=0;pluck(TUNE[note++%TUNE.length]-(G.i%3)*2,.085)}}
  if(G.wonT){G.wonT+=dt;const L=LEVELS[G.i];if(L.final)U.dawn.value=clamp((G.wonT-1)/4,0,1);if(L.final&&G.wonT>1.2)say('The light is home','Thank you for the road.');if(G.mode!=='attract'&&G.wonT>(L.final?11:3)&&G.i<LEVELS.length-1)load(G.i+1);else if(G.mode==='attract'&&G.wonT>3)load(0)}
  if(!w.level.final||!G.wonT)U.dawn.value=Math.max(0,U.dawn.value-dt*.8);
  sync(w,dt)}
function sync(w,dt){const t=clock;drawWick(w.w,t,dt);w.lamps.forEach((l,i)=>{const m=view.lamps[i],f=1+.035*Math.sin(t*11+i)+.025*Math.sin(t*23.7);U.lamp.value[i].set(...l.pos);U.on.value[i]=(G.mode==='place'?.8:1)*(.98+.02*f);m.position.set(...l.pos);m.userData.f.scale.y=1.9*f;m.userData.h.scale.setScalar(.26*f);if(m.userData.ring)m.userData.ring.scale.setScalar(1+.05*Math.sin(t*3))});
  const P=xr?pointers:[mouse];w.objects.forEach((o,i)=>{const v=view.objs[i];v.g.position.set(...o.pos);v.g.quaternion.set(...o.q);if(v.aid)v.aid.position.set(o.pos[0],o.pos[1]+.17,o.pos[2]);const hot=P.some(p=>p.held?.o===o)?.32:P.some(p=>p.hover?.o===o)?.2:.05;v.m.material.emissiveIntensity+=(hot-v.m.material.emissiveIntensity)*Math.min(1,dt*14)});
  view.embers.forEach((e,i)=>{const last=i===view.embers.length-1;e.visible=last||i>=w.next;e.userData.h.material.opacity=(last?(w.next===i?.55:.22):.8)+.1*Math.sin(t*3+i);if(!last)e.position.y=w.stops[i][1]+Math.sin(t*2+i)*.008});
  view.eyes.forEach((v,i)=>{const e=w.eyes[i];v.o+=((e.lit?(e.ok?1:.12):(e.ok?.06:1))-v.o)*Math.min(1,dt*9);const dx=w.w.x-e.x,dy=w.w.y+.06-e.y,d=Math.hypot(dx,dy)||1,k=v.R*.3;for(const m of[v.rim,v.ball])m.scale.y=Math.max(v.o,m===v.rim?.16:.03);v.iris.scale.y=v.pup.scale.y=v.o;v.iris.position.x=v.pup.position.x=dx/d*k;v.iris.position.y=v.pup.position.y=dy/d*k*v.o;v.iris.visible=v.pup.visible=v.o>.2;v.lid.visible=v.o<.3;v.lid.material.color.set(e.lit?0xff6f52:0xffcf8f)});
  if(view.gate){const q=w.gate,h=q.y1-q.y0,m=view.gate,s=Math.max(.001,1-q.open);m.scale.y=s;m.position.set((q.x0+q.x1)/2,q.y1-h*s/2,.004)}
  if(xr&&G.mode==='xr'){const c=root.worldToLocal(V().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld));mat.position.set(0,-(root.position.y-.01)/root.scale.x,1.86);const off=Math.hypot(c.x,c.z-1.86);mat.visible=off>.45;}else mat.visible=false;
  drawMask(w)}
renderer.setAnimationLoop((now,frame)=>{if(sl.paused)return;const dt=Math.min(.05,(now-last)/1000||0);last=now;frameStep(dt,frame);renderer.render(scene,camera)});

const sl=window.sl={G,THREE,LEVELS,root,pointers,mouse,camera,renderer,scene,U,load,preview,frameStep,get buttons(){return buttons},get xr(){return xr},strip,draw:()=>renderer.render(scene,camera)};
await Promise.race([Promise.all([document.fonts?.load('40px Gloock'),document.fonts?.load('700 40px Figtree'),document.fonts?.load('500 40px Figtree')]).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
attract();$('goPreview').disabled=false;
(async()=>{let ok=false;try{ok=!!navigator.xr&&(await navigator.xr.isSessionSupported('immersive-ar')||await navigator.xr.isSessionSupported('immersive-vr'))}catch{}$('goXR').disabled=!ok;$('status').textContent=ok?'Headset ready. Controllers and bare hands both work.':'To play on your real wall, open this page in the Quest 3 browser.'})();
