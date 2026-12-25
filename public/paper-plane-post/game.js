import * as THREE from 'three';
import {STOPS,Flight,launch,boxAt,at,clamp,lerp,MILL,windAt} from './core.js';
import {ROUTES} from './routes.js';
import {V,TAU,Pile,boxG,ball,cyl,city,person,letterbox,Sheet,Plane,W,L,windowMat,paperMat} from './paper.js';
import {audioOn,sfx,tune} from './sound.js';

const $=id=>document.getElementById(id),FONT="'Bricolage Grotesque',system-ui,sans-serif",rad=Math.PI/180;
STOPS.forEach((s,i)=>s.stamps=ROUTES[i].stamps);
const cv=$('c'),renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=true;renderer.xr.setFoveation(.4);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.03,400),stage=new THREE.Group(),desk=new THREE.Group();scene.add(stage);stage.add(desk);   // stage is the game's own space; desk is everything within reach
scene.fog=new THREE.Fog(0xffffff,38,125);
const hemi=new THREE.HemisphereLight(0xffffff,0xffffff,2),sun=new THREE.DirectionalLight(0xffffff,2);stage.add(hemi,sun,sun.target);
const store={get(){try{return JSON.parse(localStorage.paperPlanePost||'{}')}catch{return{}}},set(v){try{localStorage.paperPlanePost=JSON.stringify(v)}catch{}}};

/* ───────── sky: one day passes over the ten letters ───────── */
const skyU={top:{value:new THREE.Color()},low:{value:new THREE.Color()},stars:{value:0}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(220,24,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 top,low;uniform float stars;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(d);float k=smoothstep(-.02,.62,n.y);vec3 c=mix(low,top,floor(k*9.+.5)/9.*.6+k*.4);vec3 g=floor(n*58.),f=fract(n*58.)-.5;float s=step(.985,h(g))*smoothstep(.3,.05,length(f));c+=s*stars*smoothstep(.05,.3,n.y);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));sky.frustumCulled=false;sky.renderOrder=-10;stage.add(sky);
const DAY=[{top:0x3f9fd0,low:0xfbe9c6,hs:0xe4f3ff,hg:0xc9b48f,sun:0xfff0d0,si:2.3,hi:1.75,cloud:0xffffff,ce:0x9aa4b4,win:0x5d8ea6},{top:0x5a62b5,low:0xffb37c,hs:0xf3cfe0,hg:0xb9806f,sun:0xffb070,si:2.4,hi:1.45,cloud:0xffd9c2,ce:0x9a6070,win:0xffd27a},{top:0x0f1740,low:0x4d5795,hs:0x8fa0ea,hg:0x4a4668,sun:0xbccbff,si:1.1,hi:1.35,cloud:0x7f8cc4,ce:0x232a55,win:0xffcf70}];
const c1=new THREE.Color(),c2=new THREE.Color();let dayNow=0;
function setDay(t){dayNow=t;const k=clamp(t)*2,i=Math.min(1,k|0),f=k-i,a=DAY[i],b=DAY[i+1],mix=(o,n)=>o.copy(c1.set(a[n])).lerp(c2.set(b[n]),f);mix(skyU.top.value,'top');mix(skyU.low.value,'low');mix(hemi.color,'hs');mix(hemi.groundColor,'hg');mix(sun.color,'sun');mix(town.cloudMat.color,'cloud');mix(town.cloudMat.emissive,'ce');mix(windowMat.color,'win');scene.fog.color.copy(skyU.low.value);sun.intensity=lerp(a.si,b.si,f);hemi.intensity=lerp(a.hi,b.hi,f);skyU.stars.value=clamp((t-.55)*2.4);sun.position.set(lerp(18,-26,t),lerp(26,14,t),lerp(16,10,t))}
const town=city();stage.add(town);

/* ───────── letterboxes and the people who own them ───────── */
const homes=STOPS.map((s,i)=>{const g=new THREE.Group(),b=letterbox(s.tint);g.add(b);let who=null;if(i<9){who=person(s.tint,i);const side=i===7?1.1:-1.05;who.position.set(side,i===7?-.35:-1.3,.1);g.add(who)}g.position.set(...s.box);g.rotation.y=i===8?0:Math.atan2(-s.box[0],-s.box[2]);stage.add(g);return{g,b,who,hop:0}});
const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.35,'#ffffffcc');r.addColorStop(.42,'#ffffff55');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const beam=new THREE.Mesh(new THREE.CylinderGeometry(.9,.55,34,14,1,true),new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color()},t:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform vec3 c;uniform float t;void main(){float a=(1.-u.y);a=a*a*(.5+.12*sin(u.y*60.-t*5.));gl_FragColor=vec4(mix(c,vec3(1.),.35),a);}'}));beam.geometry.translate(0,17.4,0);stage.add(beam);
const mark=new Pile().put(boxG(1.5,1,.1),0xfffaf0).put(boxG(1.12,.09,.12),0xd8432f,-.36,.2,0,0,0,-.62).put(boxG(1.12,.09,.12),0xd8432f,.36,.2,0,0,0,.62).mesh();stage.add(mark);
// floating postage stamps
const stampTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#fffaf0';g.fillRect(6,6,116,116);g.globalCompositeOperation='destination-out';for(let i=0;i<8;i++)for(const[x,y]of[[6+i*16.6,6],[6+i*16.6,122],[6,6+i*16.6],[122,6+i*16.6]]){g.beginPath();g.arc(x,y,5,0,7);g.fill()}g.globalCompositeOperation='source-over';g.fillStyle='#d8432f';g.fillRect(20,20,88,88);g.fillStyle='#fffaf0';g.beginPath();g.moveTo(28,62);g.lineTo(100,32);g.lineTo(72,96);g.lineTo(60,70);g.fill();g.fillStyle='#d9c3a8';g.beginPath();g.moveTo(60,70);g.lineTo(100,32);g.lineTo(62,88);g.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
const stamps=[0,1,2].map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),new THREE.MeshBasicMaterial({map:stampTex,transparent:true,alphaTest:.5,side:THREE.DoubleSide,fog:false}));stage.add(m);return m});
// wind drawn as slips of paper blown along
const slips=new THREE.InstancedMesh(new THREE.PlaneGeometry(.09,1),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,side:THREE.DoubleSide}),210);slips.frustumCulled=false;stage.add(slips);let slipData=[];
function setWind(s){slipData=[];for(const z of s.wind||[])for(let i=0;i<70;i++)slipData.push({z,a:Math.random()*TAU,r:Math.sqrt(Math.random())*z.r*.92,h:Math.random()*2-1,k:Math.random(),w:.6+Math.random()*.6});slips.count=slipData.length}
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_v=V(),_w=V(),UP=V(0,1,0);
function drawWind(t){slipData.forEach((d,i)=>{const{z}=d,v=_v.set(...z.v),sp=v.length();v.divideScalar(sp);const up=Math.abs(v.y)>.5,span=up?z.hh*2:z.r*2,u=((d.k+t*sp*d.w/span)%1)*2-1,x=Math.cos(d.a)*d.r,q=Math.sin(d.a)*d.r;if(up)_w.set(z.c[0]+x,z.c[1]+u*z.hh,z.c[2]+q);else{const e=Math.sqrt(Math.max(0,z.r*z.r-x*x));_w.set(z.c[0]+v.x*u*e-v.z*x,z.c[1]+d.h*Math.min(6,z.hh),z.c[2]+v.z*u*e+v.x*x)}
  _w.x+=Math.sin(t*2+d.a*9)*.15;const s=Math.sin((u+1)/2*Math.PI);_q.setFromUnitVectors(UP,v);slips.setMatrixAt(i,_m.compose(_w,_q,V(s,s*(.7+d.w*.8),1)))});slips.instanceMatrix.needsUpdate=true}
// paper confetti for a delivery
const bits=new THREE.InstancedMesh(new THREE.PlaneGeometry(.16,.24),new THREE.MeshBasicMaterial({side:THREE.DoubleSide,color:0xffffff}),90);bits.frustumCulled=false;bits.count=0;stage.add(bits);let bitData=[];
function confetti(p,tint){bitData=Array.from({length:90},(_,i)=>{bits.setColorAt(i,c1.set([tint,0xfffaf0,0xffd05a][i%3]));return{p:V(...p),v:V((Math.random()-.5)*7,2+Math.random()*6,(Math.random()-.5)*7),r:Math.random()*9}});bits.instanceColor.needsUpdate=true;bits.count=90;bitT=0}let bitT=9;

/* ───────── trails: this throw, and faint ones from before so you can correct ───────── */
class Trail{constructor(){const n=340,g=this.g=new THREE.BufferGeometry(),ix=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*6),3).setUsage(THREE.DynamicDrawUsage));for(let i=0;i<n-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(ix);this.m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,fog:false}));this.m.frustumCulled=false;stage.add(this.m);this.clear()}
  clear(){this.n=0;this.g.setDrawRange(0,0)}
  add(p,r,w){if(this.n>=340)return;const a=this.g.attributes.position,i=this.n*2;a.setXYZ(i,p[0]+r[0]*w,p[1]+r[1]*w,p[2]+r[2]*w);a.setXYZ(i+1,p[0]-r[0]*w,p[1]-r[1]*w,p[2]-r[2]*w);a.needsUpdate=true;this.n++;this.g.setDrawRange(0,(this.n-1)*6)}}
const trails=[0,1,2].map(()=>new Trail());let live=trails[0];

/* ───────── the desk ───────── */
const lectern=new Pile().put(boxG(.62,.03,.44),0xa9713f,0,-.075,.02,0,.3).put(boxG(.62,.03,.03),0xd8432f,0,-.128,.235).put(cyl(.05,.09,1.4,8),0x8a5a34,0,-.8,-.04).mesh();desk.add(lectern);
const holder=new THREE.Group();desk.add(holder);                  // where the sheet and the resting plane sit, tipped towards you
const sheet=new Sheet(),plane=new Plane(),ghost=new THREE.Group();holder.add(sheet.mesh);stage.add(plane.mesh);
const textPlane=(w,h,pw,ph)=>{const c=document.createElement('canvas');c.width=pw;c.height=ph;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,fog:false}));m.g=c.getContext('2d');m.t=t;return m};
const wrap=(g,text,x,y,w,lh)=>{let line='';for(const k of text.split(' ')){if(line&&g.measureText(line+' '+k).width>w){g.fillText(line,x,y);y+=lh;line=k}else line=line?line+' '+k:k}g.fillText(line,x,y);return y+lh};
const card=textPlane(.5,.34,1000,680);card.position.set(-.6,.2,-.2);card.rotation.set(-.12,.62,0,'YXZ');desk.add(card);
const addr=textPlane(.15,.1,300,200);addr.rotation.x=-Math.PI/2;addr.position.set(0,.002,.075);sheet.mesh.add(addr);
const gauge=textPlane(.3,.06,600,120);gauge.position.set(0,.2,-.12);desk.add(gauge);
let cardState='';
function say(note,big){const s=stop(),k=[note,big,G.i,G.rush,Math.ceil(G.left)].join();if(k===cardState)return;cardState=k;const g=card.g,tint='#'+s.tint.toString(16).padStart(6,'0'),head=big||s.who,sub=big?'':s.place;
  g.clearRect(0,0,1000,680);g.fillStyle='#fffaf0';g.beginPath();g.moveTo(0,0);g.lineTo(900,0);g.lineTo(1000,100);g.lineTo(1000,680);g.lineTo(0,680);g.fill();g.fillStyle='#dccfb4';g.beginPath();g.moveTo(900,0);g.lineTo(900,100);g.lineTo(1000,100);g.fill();g.fillStyle=tint;g.fillRect(0,0,26,680);
  g.fillStyle='#22315c';g.font='800 84px '+FONT;let y=wrap(g,head,80,130,800,84);if(sub){g.font='500 50px '+FONT;g.fillText(sub,80,y-8);y+=64}g.font='500 48px '+FONT;wrap(g,note,80,y+24,850,60);
  g.font='800 40px '+FONT;g.fillStyle='#d8432f';g.fillText(G.rush?`${G.count} delivered, ${Math.ceil(G.left)} s left`:`Letter ${G.i+1} of ${STOPS.length}`,80,630);if(!G.rush)for(let i=0;i<3;i++)postmark(g,720+i*92,612,34,i<earned());card.t.needsUpdate=true;
  $('card').style.setProperty('--tint',tint);$('card').children[0].textContent=head;$('card').children[1].textContent=G.rush?`${sub?sub+'. ':''}${G.count} delivered, ${Math.ceil(G.left)} s left`:sub;$('card').children[2].textContent=note}
function postmark(g,x,y,r,on){g.save();g.lineWidth=6;g.strokeStyle=g.fillStyle=on?'#d8432f':'#d9ccb4';g.beginPath();g.arc(x,y,r,0,7);on?g.fill():g.stroke();if(on){g.strokeStyle='#fffaf0';g.beginPath();g.moveTo(x-r*.55,y+2);g.lineTo(x-r*.1,y+r*.42);g.lineTo(x+r*.55,y-r*.4);g.stroke()}g.restore()}
const earned=()=>(G.delivered?1:0)+(G.delivered&&G.tries<=2?1:0)+(G.got.size===3?1:0);
function addressSheet(){const g=addr.g,s=stop();g.clearRect(0,0,300,200);g.fillStyle='#22315c';g.font='800 34px '+FONT;g.fillText(s.who.length>15?'To '+s.who.split(' ').slice(-2).join(' '):'To '+s.who,10,60,280);g.font='500 24px '+FONT;wrap(g,s.place,10,96,280,28);addr.t.needsUpdate=true}
let gText='';function label(t){if(t===gText)return;gText=t;const g=gauge.g;g.clearRect(0,0,600,120);if(t){g.font='800 46px '+FONT;const w=Math.min(590,g.measureText(t).width+60);g.fillStyle='#22315c';g.beginPath();g.roundRect(300-w/2,16,w,84,14);g.fill();g.fillStyle='#fffaf0';g.textAlign='center';g.fillText(t,300,74,560);g.textAlign='left'}gauge.t.needsUpdate=true}
const buttons=[];const button=(text,x,y,fn,show)=>{const m=textPlane(.17,.06,340,120),g=m.g;g.fillStyle='#fffaf0';g.beginPath();g.roundRect(4,4,332,112,16);g.fill();g.strokeStyle='#22315c';g.lineWidth=7;g.stroke();g.fillStyle='#22315c';g.font='800 46px '+FONT;g.textAlign='center';g.fillText(text,170,76,310);m.position.set(x,y,-.06);m.rotation.set(-.3,-.5,0,'YXZ');desk.add(m);buttons.push({m,fn,show,text});return m};
button('Unfold',.44,.06,()=>unfold(),()=>G.phase==='ready'&&!G.end);button('Skip letter',.44,-.02,()=>skip(),()=>['fold','ready'].includes(G.phase)&&!G.end);
button('Rush hour',.44,.06,()=>rush(),()=>!!G.end);button('Start again',.44,-.02,()=>start(0),()=>!!G.end);
const dots=[0,1].map(()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffd05a,depthTest:false,transparent:true,fog:false}));s.scale.setScalar(.045);s.renderOrder=5;stage.add(s);return s});
// the pigeon that brings a lost plane back
const bird=new THREE.Group();{const b=new Pile().put(new THREE.ConeGeometry(.07,.26,6),0x8fa3bf,0,0,0,0,-Math.PI/2).put(ball(.055,1),0x6f86a8,0,.05,-.13).put(new THREE.ConeGeometry(.018,.06,5),0xe8a62c,0,.05,-.2,0,-Math.PI/2).put(cyl(.05,.06,.03,8),0xd8432f,0,.1,-.13).mesh();bird.add(b);bird.wings=[-1,1].map(s=>{const p=new THREE.Group(),w=new Pile().put(boxG(.22,.012,.12),0xb9c8dc,s*.12,0,0).mesh();p.add(w);bird.add(p);return p});stage.add(bird);bird.visible=false}

/* ───────── hands, controllers, mouse ───────── */
const mk=()=>({valid:false,pos:V(),q:new THREE.Quaternion(),o:V(),d:V(0,0,-1),sel:false,was:false,held:null,hand:false,log:[],src:null});
const pointers=[mk(),mk()],mouse=mk();
const mitts=pointers.map((_,i)=>{const s=i?1:-1,m=new Pile().put(ball(.036,1),0xd8432f,0,0,.045,0,0,0,[1,.75,1.25]).put(ball(.017,1),0xd8432f,-s*.028,.006,.012,0,0,0,[1,1,1.7]).put(ball(.021,1),0xd8432f,s*.006,0,.004,0,0,0,[1.2,.8,1.5]).put(cyl(.034,.036,.03,9),0xfffaf0,0,0,.096,0,Math.PI/2).mesh();m.visible=false;stage.add(m);return m});
const joints=new THREE.InstancedMesh(ball(1,1),new THREE.MeshLambertMaterial({color:0xf3c9a4,emissive:0x40302a}),50);joints.frustumCulled=false;joints.count=0;stage.add(joints);

/* ───────── game ───────── */
const G={mode:'title',i:0,phase:'fold',fold:{sharp:.3,l:0,r:0},pull:0,sharp:0,open:1,t:0,tries:0,got:new Set,delivered:false,F:null,end:false,rush:false,count:0,left:0,yaw:0,best:store.get()};
let clock=0,xr=null,deskY=1.08;const stop=()=>STOPS[G.i];
function setStop(i){G.i=i;G.tries=0;G.got=new Set;G.delivered=false;const s=stop();setWind(s);addressSheet();homes.forEach((h,k)=>{h.g.scale.setScalar(k===i?1.35:1);h.g.visible=(k!==7&&k!==9)||k===i||G.mode==='title'});town.ship.visible=i===7||G.mode==='title';beam.material.uniforms.c.value.set(s.tint);trails.forEach(t=>{t.clear();t.m.material.color.set(s.tint)});if(!G.rush)G.dayTo=i/9;newSheet();say(s.hint)}
function newSheet(){G.phase='fold';G.pull=0;G.sharp=0;G.half=0;G.fold={sharp:0,l:0,r:0};sfx('rustle')}
function unfold(){if(G.phase!=='ready')return;newSheet();say(stop().hint)}
function skip(){if(!['fold','ready'].includes(G.phase)||G.end)return;setStop(G.rush?pick():(G.i+1)%STOPS.length)}
const pick=()=>{let k;do k=Math.random()*9|0;while(k===G.i);return k};
function start(i){G.end=false;G.rush=false;G.total=0;setStop(i)}
function rush(){G.end=false;G.rush=true;G.count=0;G.left=180;G.dayTo=.5;setStop(pick())}
function finish(){G.end=true;setWind({});const b=store.get();if(G.rush){const was=b.rush||0;b.rush=Math.max(was,G.count);store.set(b);say(G.count>was?`${G.count} letters in three minutes. That is your best yet.`:`${G.count} letters in three minutes. Your best is ${was}.`,'Rush hour is over')}
  else{const n=Object.values(b.marks||{}).reduce((a,c)=>a+c,0);say(`You have ${n} of 30 postmarks. A letter earns three: one delivered, one for doing it in two throws, one for all three floating stamps.`,'All the post is delivered')}sfx('fanfare');if(G.mode==='screen')hudEnd()}
const spot=()=>holder.localToWorld(V(0,.035,0));                                     // where a finished plane rests
function crease(){G.fold={sharp:G.sharp,l:0,r:0};G.phase='closing';G.t=0;sfx('crease')}
function throwPlane(pos,dir,hand,roll){G.phase='fly';G.tries++;G.t=0;const v=launch(G.fold,dir.toArray(),hand);G.F=new Flight(stop(),{...G.fold},pos.toArray(),v,clock,Math.min(7.5,4.5+Math.max(0,G.tries-3)*.6));
  live=trails[G.tries%3];live.clear();trails.forEach(t=>t.m.material.opacity=t===live?.7:.2);for(const i of G.got)G.F.stamps.push(i);sfx('throw',hand);label('')}
function landed(){const F=G.F,s=stop(),h=homes[G.i];G.t=0;
  if(F.done==='delivered'){G.phase='won';G.delivered=true;h.hop=2.6;const b=boxAt(s,clock);confetti(b,s.tint);sfx('chime');const e=earned();if(G.rush)G.count++;else{const st=store.get();st.marks=st.marks||{};st.marks[G.i]=Math.max(st.marks[G.i]||0,e);st.next=(G.i+1)%STOPS.length;store.set(st)}say(s.thanks);pointers.forEach(p=>p.src?.gamepad?.hapticActuators?.[0]?.pulse?.(.7,120));return}
  G.phase='return';sfx(F.done==='lost'?'miss':'thud');
  const m=F.miss||[0,0,0],fwd=V(s.box[0],0,s.box[2]).normalize(),side=-fwd.z*m[0]+fwd.x*m[2],w=[];if(m[1]>1.2)w.push('low');else if(m[1]<-1.2)w.push('high');if(side>1.2)w.push('to the left');else if(side<-1.2)w.push('to the right');
  const what=F.done==='hit:blades'?'The windmill swatted it.':F.done==='hit:clock'?'It hit the clock tower.':F.done==='hit:wall'?'It hit the wall.':F.done==='hit:office'?'It hit the post office.':F.near<3.2?'So close!':'';
  say(`${what} ${w.length&&G.i!==8?`It passed ${F.near.toFixed(0)} m away, ${w.join(' and ')}. `:''}${F.near<6?'Bend a wing a little, or just throw again.':s.hint}`.trim())}
const NAME=s=>s<.2?'Wide glider: slow, floats far':s<.45?'Glider: gentle and steady':s<.75?'Arrow: quick and straight':'Dart: fast, cuts the wind';

function handle(i){return G.phase==='fold'?holder.localToWorld(V(...sheet.corners[i])):plane.mesh.localToWorld(V(...plane.tabs[i]))}
const toStage=v=>stage.worldToLocal(v);
// grabbing works the same for a pinch, a trigger and the mouse: whichever thing is nearest within reach
function interact(dt){const P=xr?pointers:[mouse];
  for(const p of P){p.log.push({p:p.pos.clone(),t:clock});while(p.log.length>2&&clock-p.log[0].t>.16)p.log.shift();
    if(!p.valid){if(p.held==='plane'){G.phase='ready';G.holder=null}p.held=null;p.was=p.sel=false;continue}
    const down=p.sel&&!p.was,up=!p.sel&&p.was;p.was=p.sel;
    if(down&&xr){let hit=buttons.find(b=>b.m.visible&&(b.near=p.pos.distanceTo(toStage(b.m.getWorldPosition(V())))<.07));if(!hit){const ray=new THREE.Raycaster(stage.localToWorld(p.o.clone()),p.d.clone().transformDirection(stage.matrixWorld),0,3),r=ray.intersectObjects(buttons.filter(b=>b.m.visible).map(b=>b.m));if(r[0]&&!grabbable(p))hit=buttons.find(b=>b.m===r[0].object)}if(hit){sfx('tick');hit.fn();continue}}
    if(down&&!p.held&&!G.end){const g=grabbable(p);if(g){p.held=g.k;p.i=g.i;p.from=p.pos.clone();if(g.k==='plane'){G.phase='held';G.holder=p;p.rel=p.q.clone().invert();p.dq=p.rel.clone().multiply(plane.mesh.quaternion);p.dp=plane.mesh.position.clone().sub(p.pos).applyQuaternion(p.rel);p.log.length=0;sfx('rustle')}else if(g.k==='tab'){p.b0=g.i?G.fold.r:G.fold.l;sfx('tick')}else sfx('rustle');p.src?.gamepad?.hapticActuators?.[0]?.pulse?.(.25,30)}}
    if(p.held==='corner'){const h=toStage(handle(p.i)),q=holder.worldToLocal(stage.localToWorld(p.pos.clone())),x0=(p.i?1:-1)*W,dx=Math.max(0,(x0-q.x)*(p.i?1:-1)),dz=Math.max(0,q.z+L/2);G.pull=clamp(Math.hypot(dx,dz)/.1);G.sharp=clamp((dz-.075)/.13);label(G.pull>.55?NAME(G.sharp):'Pull it down and in');if(G.pull>=.55&&!p.past){p.past=true;sfx('tick')}
      if(up){p.held=null;p.past=false;if(G.pull>.55)crease();else{G.pull=0;label('')}}}
    if(p.held==='tab'){const q=p.pos.clone().sub(p.from).applyQuaternion(plane.mesh.quaternion.clone().invert());let v=clamp(p.b0+q.y/.045,-1,1);if(Math.abs(v)<.14)v=0;const k=p.i?'r':'l';if(Math.round(v*5)!==Math.round(G.fold[k]*5))sfx('tick');G.fold[k]=v;const d=G.fold.r-G.fold.l,m=(G.fold.r+G.fold.l)/2;label(Math.abs(d)>.25?`Curls ${d>0?'right':'left'}${m>.25?', climbs':m<-.25?', dives':''}`:m>.12?'Climbs':m<-.12?'Dives':'Flies straight');if(up)p.held=null}
    if(p.held==='plane'&&p===G.holder){plane.mesh.quaternion.copy(p.q).multiply(p.dq);plane.mesh.position.copy(p.dp).applyQuaternion(p.q).add(p.pos);
      if(up){p.held=null;G.holder=null;let best=0,dir=V();const g=p.log;for(let a=0;a<g.length;a++)for(let b=a+1;b<g.length;b++){const t=g[b].t-g[a].t;if(t<.025||t>.11)continue;const d=g[b].p.clone().sub(g[a].p).divideScalar(t);if(d.length()>best){best=d.length();dir=d}}
        if(best>.8)throwPlane(plane.mesh.position.clone(),dir,best);else G.phase='ready'}}}}
function grabbable(p){if(G.phase==='fold'){let b=null,bd=.075;for(const i of[0,1]){const d=toStage(handle(i)).distanceTo(p.pos);if(d<bd){bd=d;b={k:'corner',i}}}return b}
  if(G.phase==='ready'||G.phase==='held'){let b=null,bd=.05;for(const i of[0,1]){const d=toStage(handle(i)).distanceTo(p.pos);if(d<bd&&!P2(i)){bd=d;b={k:'tab',i}}}if(b)return b;if(G.phase==='ready'&&p.pos.distanceTo(plane.mesh.position)<.17)return{k:'plane'}}return null}
const P2=i=>pointers.some(p=>p.held==='tab'&&p.i===i);

function readXR(frame,ref){const inv=_m.copy(stage.matrixWorld).invert().clone(),sq=stage.quaternion.clone().invert(),seen=[0,0],mm=new THREE.Matrix4(),e=V(),ps=[];let jn=0;
  for(const src of frame.session.inputSources){if(src.handedness==='none')continue;const i=src.handedness==='left'?0:1,p=pointers[i],ray=frame.getPose(src.targetRaySpace,ref);if(seen[i])continue;p.src=src;if(ray){mm.fromArray(ray.transform.matrix);p.o.setFromMatrixPosition(mm).applyMatrix4(inv);p.d.set(0,0,-1).transformDirection(mm).applyQuaternion(sq)}
    if(src.hand){const J=n=>{const s=src.hand.get(n),q=s&&frame.getJointPose?.(s,ref);return q&&{m:new THREE.Matrix4().fromArray(q.transform.matrix),r:q.radius||.008}},a=J('thumb-tip'),b=J('index-finger-tip'),w=J('wrist');if(!a||!b||!w)continue;seen[i]=1;p.hand=true;mitts[i].visible=false;
      const A=V().setFromMatrixPosition(a.m),B=V().setFromMatrixPosition(b.m),gap=A.distanceTo(B),was=p.sel;p.sel=gap<(was?.04:.022);p.q.setFromRotationMatrix(w.m).premultiply(sq);const wrist=V().setFromMatrixPosition(w.m).applyMatrix4(inv);
      if(!was||!p.off){p.pos.copy(A).add(B).multiplyScalar(.5).applyMatrix4(inv);p.off=p.pos.clone().sub(wrist).applyQuaternion(p.q.clone().invert())}else p.pos.copy(p.off).applyQuaternion(p.q).add(wrist);   // while pinching, follow the wrist: opening the fingers must not nudge a wing or fake a throw
      for(const s of src.hand.values()){const q=frame.getJointPose?.(s,ref);if(!q||jn>=50)continue;_v.set(q.transform.position.x,q.transform.position.y,q.transform.position.z).applyMatrix4(inv);joints.setMatrixAt(jn++,_m.compose(_v,_q.identity(),V(1,1,1).multiplyScalar(clamp(q.radius||.008,.005,.02))))}}
    else{const gp=(src.gripSpace&&frame.getPose(src.gripSpace,ref))||ray;if(!gp||!ray)continue;seen[i]=1;p.hand=false;mm.fromArray(gp.transform.matrix);p.q.setFromRotationMatrix(new THREE.Matrix4().fromArray(ray.transform.matrix)).premultiply(sq);p.pos.setFromMatrixPosition(mm).applyMatrix4(inv).addScaledVector(p.d,.05);const b=src.gamepad?.buttons||[];p.sel=(b[0]?.value||0)>(p.sel?.25:.5)||(b[1]?.value||0)>(p.sel?.25:.5);
      const face=!!(b[4]?.pressed);if(face&&!p.face)G.phase==='ready'&&unfold();p.face=face;mitts[i].visible=true;mitts[i].position.copy(p.pos);mitts[i].quaternion.copy(p.q)}}
  joints.count=jn;joints.instanceMatrix.needsUpdate=true;pointers.forEach((p,i)=>{p.valid=!!seen[i];if(!seen[i])mitts[i].visible=false})}

const look=V(),upV=V(),rt=V(),M4=new THREE.Matrix4();
function aimMesh(o,f,u){rt.set(...f).normalize();upV.set(...u);M4.lookAt(V(),rt,upV);o.quaternion.setFromRotationMatrix(M4)}
function step(dt){clock+=dt;const s=stop(),b=boxAt(s,clock);
  if(G.dayTo!==undefined&&Math.abs(G.dayTo-dayNow)>.001)setDay(dayNow+clamp(G.dayTo-dayNow,-dt*.05,dt*.05));
  town.mill.rotation.z=clock*MILL.speed;for(const i of[7]){const q=boxAt(STOPS[i],clock);homes[i].g.position.set(...q);const r=boxAt(STOPS[i],clock+.1);town.ship.position.set(q[0],q[1]-.6,q[2]);town.ship.rotation.y=Math.atan2(-(r[2]-q[2]),r[0]-q[0])}
  homes.forEach((h,i)=>{if(!h.who)return;h.hop=Math.max(0,h.hop-dt);const y=i===7?-.35:-1.3;h.who.position.y=y+(h.hop>0?Math.abs(Math.sin(h.hop*8))*.5:Math.max(0,Math.sin(clock*1.6+i))*.03);h.who.rotation.z=i===G.i?Math.sin(clock*5)*.09:0;h.b.flag.rotation.x=lerp(h.b.flag.rotation.x,i===G.i&&!G.delivered?0:1.5,1-Math.exp(-dt*6))});
  drawWind(clock);const on=G.mode!=='title'&&!G.end&&!G.delivered;beam.visible=mark.visible=on;beam.position.set(...b);beam.material.uniforms.t.value=clock;mark.position.set(b[0],b[1]+2+Math.sin(clock*2)*.15,b[2]);mark.rotation.y=homes[G.i].g.rotation.y+Math.sin(clock*1.3)*.4;mark.scale.setScalar(clamp(Math.hypot(...b)/24,.55,1.5));
  stamps.forEach((m,i)=>{m.visible=on&&!G.rush&&!G.got.has(i);m.position.set(...s.stamps[i]);m.position.y+=Math.sin(clock*1.8+i*2)*.08;m.rotation.y=homes[G.i].g.rotation.y+Math.sin(clock*1.1+i)*.5});
  if(bits.count){bitT+=dt;bitData.forEach((d,i)=>{d.v.multiplyScalar(Math.exp(-dt*1.6));d.v.y-=dt*3.2;d.p.addScaledVector(d.v,dt);bits.setMatrixAt(i,_m.compose(d.p,_q.setFromEuler(new THREE.Euler(clock*4+d.r,d.r*3+clock*3,0)),V(1,1,1).multiplyScalar(clamp(3.4-bitT))))});bits.instanceMatrix.needsUpdate=true;if(bitT>3.4)bits.count=0}
  if(G.mode==='title'){desk.visible=plane.mesh.visible=false;dots.forEach(d=>d.visible=false);return}
  desk.visible=true;desk.position.set(-Math.sin(G.yaw)*.46,deskY,-Math.cos(G.yaw)*.46);desk.rotation.y=G.yaw;holder.rotation.x=.42;card.visible=!!xr;gauge.visible=!!gText&&!['fly','won','return'].includes(G.phase);stage.updateMatrixWorld();
  if(G.rush&&!G.end){G.left-=dt;if(G.left<=0){G.left=0;if(!['fly','won'].includes(G.phase))finish()}else if((G.left%1)<dt)say(s.hint)}
  for(const x of buttons){x.m.visible=!!xr&&!!x.show();x.m.scale.setScalar(xr&&pointers.some(p=>p.valid&&p.pos.distanceTo(toStage(x.m.getWorldPosition(V())))<.07)?1.12:1)}
  interact(dt);G.t+=dt;
  const paper=['fold','closing'].includes(G.phase);sheet.mesh.visible=paper&&!G.end;addr.visible=G.phase==='fold'&&G.pull<.3;if(G.phase==='fold')sheet.shape(G.sharp,G.pull,0,s.tint);
  if(G.phase==='closing'){const k=clamp(G.t/.32);sheet.shape(G.sharp,1,k*1.45,s.tint);if(k>=1){G.phase='opening';G.t=0}}
  let open=1;if(G.phase==='opening'){open=clamp(G.t/.35);open=1-(1-open)**3;if(G.t>.35){G.phase='ready';sfx('rustle');label(NAME(G.fold.sharp));if(G.i===0&&!G.rush)say(xr?'Grab the plane and throw it. The gold dots bend its wings.':'Drag the plane down to aim, then let go. The gold dots bend its wings.')}}
  plane.mesh.visible=!paper&&G.phase!=='won'&&!G.end;if(plane.mesh.visible)plane.shape(G.fold,open,s.tint);
  if(['opening','ready'].includes(G.phase)){const p=toStage(spot());plane.mesh.position.copy(p);plane.mesh.position.y+=.02+Math.sin(clock*2)*.003;holder.getWorldQuaternion(plane.mesh.quaternion).premultiply(stage.quaternion.clone().invert()).multiply(_q.setFromAxisAngle(V(1,0,0),-.25));plane.mesh.scale.setScalar(1)}
  if(G.phase==='fly'){const F=G.F,n=F.stamps.length;F.step(dt);for(const i of F.stamps.slice(n)){G.got.add(i);sfx('stamp',G.got.size)}plane.mesh.position.set(...F.p);aimMesh(plane.mesh,F.f,F.u);plane.mesh.scale.setScalar(1+Math.min(1,F.t/.9)*3.6);
    live.at=(live.at||0)+dt;if(F.t>.1&&(live.at>.045||live.n<2)){live.at=0;const f=V(...F.f),r=f.cross(V(...F.u));live.add(F.p,r.toArray(),.012+Math.min(.14,F.t*.1))}if(F.done)landed()}
  if(G.phase==='return'){const k=clamp((G.t-.7)/1.5),e=1-(1-k)**2,to=toStage(spot()),from=to.clone().add(V(-3.5,2.6,-6).applyAxisAngle(UP,G.yaw));if(k>0){if(!bird.visible){bird.visible=true;sfx('wings')}bird.position.lerpVectors(from,to,e);bird.position.y+=.17;look.copy(to).sub(from);look.y=0;bird.lookAt(stage.localToWorld(bird.position.clone().sub(look)));bird.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*Math.sin(clock*22)*.7);plane.mesh.position.copy(bird.position);plane.mesh.position.y-=.15;plane.mesh.quaternion.copy(bird.quaternion);plane.mesh.scale.setScalar(1)}
    if(k>=1){G.phase='ready';G.t=0;if(G.rush&&G.left<=0)finish()}}
  else if(bird.visible){bird.position.addScaledVector(V(.8,1.5,.3),dt*2);if(bird.position.y>deskY+2)bird.visible=false;bird.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*Math.sin(clock*22)*.7)}
  if(G.phase==='won'&&G.t>(G.rush?1.4:4.6)){if(G.rush)G.left>0?setStop(pick()):finish();else if(G.i===STOPS.length-1)finish();else setStop(G.i+1);if(G.end)G.phase='rest'}
  const showDots=!G.end&&['fold','ready','held'].includes(G.phase);dots.forEach((d,i)=>{d.visible=showDots;if(!showDots)return;const h=toStage(handle(i));d.position.copy(h);const near=(xr?pointers:[mouse]).some(p=>p.valid&&(p.held&&p.i===i&&p.held!=='plane'||p.pos.distanceTo(h)<.06));d.scale.setScalar(near?.05:.034+Math.sin(clock*4)*.003);d.material.color.set(near?0xffffff:0xffd05a)});
  tune(G.phase==='fly'?Math.min(8,G.F.speed||0):0)}

/* ───────── on a screen ───────── */
const chase=V(0,1.62,.42),chaseAt=V(0,1.2,-3);let drag=null,ray=new THREE.Raycaster(),aimDots=new THREE.InstancedMesh(ball(.024,0),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}),16);aimDots.count=0;aimDots.frustumCulled=false;stage.add(aimDots);
const px=v=>{const q=stage.localToWorld(v.clone()).project(camera);return[(q.x+1)/2*innerWidth,(1-q.y)/2*innerHeight]};
const aim=()=>{const yaw=G.yaw-drag.dx*.0032,el=clamp(.1+drag.dy*.0045,-.5,1.2);return V(-Math.sin(yaw)*Math.cos(el),Math.sin(el),-Math.cos(yaw)*Math.cos(el))};
function unproject(x,y,at){ray.setFromCamera(new THREE.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),camera);const n=camera.getWorldDirection(V()),pl=new THREE.Plane().setFromNormalAndCoplanarPoint(n,at);return ray.ray.intersectPlane(pl,V())||at.clone()}
cv.addEventListener('pointerdown',e=>{if(G.mode!=='screen'||drag||G.end)return;audioOn();cv.setPointerCapture(e.pointerId);const near=[0,1].map(i=>{const h=px(toStage(handle(i)));return Math.hypot(h[0]-e.clientX,h[1]-e.clientY)}),i=near[0]<near[1]?0:1,c=px(plane.mesh.position);drag={x:e.clientX,y:e.clientY,dx:0,dy:0,yaw:G.yaw,k:'look'};
  if(['fold','ready'].includes(G.phase)&&near[i]<(e.pointerType==='touch'?46:34)){const h=handle(i);drag.k='grab';drag.at=h;mouse.valid=true;mouse.pos.copy(toStage(h.clone()));mouse.off=h.clone().sub(unproject(e.clientX,e.clientY,h));mouse.sel=true}else if(G.phase==='ready'&&Math.hypot(c[0]-e.clientX,c[1]-e.clientY)<innerHeight*.17)drag.k='throw'});
cv.addEventListener('pointermove',e=>{if(!drag)return;drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y;if(drag.k==='grab')mouse.pos.copy(toStage(unproject(e.clientX,e.clientY,drag.at).add(mouse.off)));if(drag.k==='look')G.yaw=drag.yaw+drag.dx*.004});
const lift=e=>{if(!drag)return;const d=drag;if(d.k==='throw'&&G.phase==='ready'&&e.type==='pointerup'&&Math.hypot(d.dx,d.dy)>10){const a=aim(),yaw=Math.atan2(-a.x,-a.z);throwPlane(V(-Math.sin(yaw)*.45,1.45,-Math.cos(yaw)*.45),a,+$('power').value)}if(d.k==='grab')mouse.sel=false;drag=null;aimDots.count=0};cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
addEventListener('keydown',e=>{if(G.mode!=='screen')return;const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')G.yaw+=.12;if(k==='arrowright'||k==='d')G.yaw-=.12});
function screenCam(dt){const a=innerWidth/innerHeight,flying=['fly','won'].includes(G.phase)&&G.F;let to,at2;if(G.mode==='title'){const t=clock*.03;to=V(Math.sin(t)*3-7,6.5,-3);at2=a<1?V(0,-4,-18):V(3+Math.sin(t)*4,-1,-20)}
  else if(flying&&G.F.t>.12){const F=G.F,f=V(F.v[0],F.v[1]*.4,F.v[2]).normalize();to=V(...F.p).addScaledVector(f,-3.8).add(V(0,2,0));at2=V(...F.p).addScaledVector(f,2.5)}
  else{to=V(Math.sin(G.yaw)*.3,1.64,Math.cos(G.yaw)*.3);at2=to.clone().add(V(-Math.sin(G.yaw),a<1?-.44:-.33,-Math.cos(G.yaw)))}
  const k=G.mode==='title'?1:1-Math.exp(-dt*(flying?5:4.5));chase.lerp(to,k);chaseAt.lerp(at2,k);if(!flying&&chase.distanceTo(to)<.05){chase.copy(to);chaseAt.copy(at2)}camera.position.copy(chase);camera.lookAt(chaseAt);camera.fov=a<1?74:62;camera.aspect=a;camera.updateProjectionMatrix();
  if(drag?.k==='throw'&&Math.hypot(drag.dx,drag.dy)>10){const d=aim(),F=new Flight({...stop(),stamps:[]},G.fold,[d.x*.45,1.45,d.z*.45],launch(G.fold,d.toArray(),+$('power').value),clock);aimDots.count=16;for(let i=0;i<16;i++){for(let j=0;j<8;j++)F.done||F.tick(1/120);aimDots.setMatrixAt(i,_m.makeTranslation(...F.p))}aimDots.instanceMatrix.needsUpdate=true}else aimDots.count=0}
const hudEnd=()=>{$('unfold').textContent=G.end?'Rush hour':'Unfold';$('skip').textContent=G.end?'Start again':'Skip letter'};
$('unfold').onclick=()=>{if(G.end){rush();hudEnd()}else unfold()};$('skip').onclick=()=>{if(G.end){start(0);hudEnd()}else skip()};$('quit').onclick=()=>title();
function title(){G.mode='title';G.end=false;G.rush=false;G.yaw=0;$('start').hidden=false;$('hud').hidden=$('card').hidden=true;drag=null;setStop(0);G.dayTo=undefined;setDay(.27)}
const resume=()=>clamp(store.get().next|0,0,STOPS.length-1);
function begin(mode){G.mode=mode;G.yaw=0;chase.set(0,1.64,.3);chaseAt.set(0,1.3,-1);G.end=false;G.rush=false;const i=resume();setDay(i/9);start(i);hudEnd()}
$('goPreview').onclick=()=>{audioOn();deskY=1.16;begin('screen');$('start').hidden=true;$('hud').hidden=$('card').hidden=false};

/* ───────── in the headset ───────── */
let settle=false;
function stand(){const c=renderer.xr.getCamera(),p=V().setFromMatrixPosition(c.matrixWorld),d=V(0,0,-1).transformDirection(c.matrixWorld);if(p.y<.2)return false;stage.rotation.y=Math.atan2(-d.x,-d.z);stage.position.set(p.x,0,p.z);deskY=clamp(p.y-.5,.5,1.25);stage.updateMatrixWorld(true);return true}   // face the city, desk at a height that suits sitting or standing
$('goXR').onclick=async()=>{audioOn();const st=$('status');$('goXR').disabled=true;st.textContent='Starting…';try{const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});renderer.xr.setReferenceSpaceType('local-floor');
  s.addEventListener('end',()=>{xr=null;stage.position.set(0,0,0);stage.rotation.y=0;joints.count=0;mitts.forEach(m=>m.visible=false);pointers.forEach(p=>Object.assign(p,{valid:false,held:null,sel:false,was:false}));$('goXR').disabled=false;st.textContent='';title();resize()});await renderer.xr.setSession(s);xr=s;s.updateTargetFrameRate?.(72)?.catch?.(()=>{});renderer.xr.getReferenceSpace()?.addEventListener?.('reset',()=>settle=true);settle=true;$('start').hidden=true;begin('xr')}
  catch(e){$('goXR').disabled=false;st.textContent=e?.name==='NotAllowedError'?'The headset did not allow it. Press the button again and choose Allow.':'VR could not start here. Try closing other VR pages, then press the button again.'}};
function resize(){if(renderer.xr.isPresenting)return;renderer.setSize(innerWidth,innerHeight,false)}addEventListener('resize',resize);
let last=0;function loop(t,frame){const dt=pp.dt||Math.min(.05,Math.max(.001,(t-last)/1000));last=t;const ref=xr&&renderer.xr.getReferenceSpace();if(xr&&frame&&ref){if(settle&&frame.getViewerPose(ref)&&stand())settle=false;readXR(frame,ref)}step(dt);if(!xr)screenCam(dt);renderer.render(scene,camera)}
resize();title();if(document.fonts?.load)Promise.race([Promise.all([document.fonts.load('800 40px '+FONT),document.fonts.load('500 40px '+FONT)]),new Promise(r=>setTimeout(r,2500))]).then(()=>{cardState='';buttons.length&&redrawButtons();if(G.mode!=='title')say(stop().hint)}).catch(()=>{});
function redrawButtons(){for(const b of buttons){const g=b.m.g;g.fillStyle='#fffaf0';g.fillRect(20,20,300,80);g.fillStyle='#22315c';g.fillText(b.text,170,76,310);b.m.t.needsUpdate=true}}
renderer.setAnimationLoop(loop);
window.pp={G,THREE,STOPS,ROUTES,stage,holder,plane,sheet,pointers,camera,renderer,scene,handle,toStage,start,setStop,step,screenCam,setDay,finish,rush,loop,get clock(){return clock},get xr(){return xr},draw(){renderer.render(scene,camera)}};
(async()=>{let ok=false;try{ok=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')}catch{}$('goXR').disabled=!ok;$('goPreview').disabled=false;$('status').textContent=ok?'':'To play in VR, open this page in the Quest browser.';if(!ok)$('goPreview').classList.add('main')})();
