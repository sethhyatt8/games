import * as THREE from 'three';
import {U,TAU,DEG,PLANETS,SIGNS,LEVELS,Train,longitude,makeWarp,wrap} from './core.js';
import {CENTRES} from './sky.js';
import {V,M,FONT,tex,std,glow,makeGear,gearColor,LAYER,makeSky,mountains,makeDome,setDome,makeRoom,makePlanets,RING,skyDir,AZ0,drawChart,chartPosition,haloTex,sound} from './art.js';

const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const angWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.xr.setFoveation(.5);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(72,1,.03,150);camera.position.set(0,1.6,0);
const W=new THREE.Group();scene.add(W); // the whole observatory; moved once so the player is always at its centre
{const s=new THREE.Scene(),b=(c,i,x,y,z,w,h,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i)}));m.position.set(x,y,z);s.add(m)};
  s.background=new THREE.Color('#0b1d28');b('#ffd49a',10,0,4,1,3,.2,3);b('#ffb070',3,-4,1,1,.2,2,4);b('#6fd0d8',3,4,1,0,.2,3,4);b('#fff',2.5,0,1,5,3,1,.2);b('#31586a',1,0,-3,0,6,.2,6);
  const p=new THREE.PMREMGenerator(renderer);scene.environment=p.fromScene(s,.04).texture;scene.environmentIntensity=.55;p.dispose()}
const hemi=new THREE.HemisphereLight('#9fd0e0','#40261c',.5),sunLight=new THREE.PointLight('#ffe3b8',5,0,1.4);sunLight.position.set(0,1.95,.1);W.add(hemi,sunLight);

/* ── the place ── */
const sky=makeSky(),dome=makeDome(),planets=makePlanets();W.add(sky.group,mountains(),makeRoom(),dome);planets.forEach(p=>W.add(p.group));dome.frustumCulled=false;
const labels=SIGNS.map((n,i)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex(512,128,g=>{g.fillStyle='#fff';g.font='76px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText('The '+n,256,64)}),transparent:true,opacity:0,depthWrite:false}));s.scale.set(7,1.75,1);s.position.copy(skyDir(i*30,34).multiplyScalar(48));W.add(s);return s});
const meteors=Array.from({length:10},()=>{const g=new THREE.PlaneGeometry(5,.09);g.translate(-2.5,0,0);const m=new THREE.Mesh(g,glow('#dff4ff',0,{side:THREE.DoubleSide}));m.visible=false;W.add(m);return m});

/* ── the works: a tilted panel of pegs ── */
const works=new THREE.Group();works.position.set(0,1.08,-.66);works.rotation.x=-20*DEG;W.add(works);
const flip=new THREE.Group();works.add(flip);
{const plate=new THREE.Mesh(new THREE.BoxGeometry(.98,.68,.02),[M.old,M.old,M.old,M.old,0,0].map(m=>m||new THREE.MeshStandardMaterial({metalness:.35,roughness:.55,map:tex(1024,712,(g,w,h)=>{g.fillStyle='#12333c';g.fillRect(0,0,w,h);g.strokeStyle='#1c4750';g.lineWidth=2;for(let r=30;r<900;r+=26){g.beginPath();g.arc(w/2,h/2,r,0,TAU);g.stroke()}g.strokeStyle='#d8a552';g.lineWidth=7;g.strokeRect(12,12,w-24,h-24);g.lineWidth=2;g.strokeRect(26,26,w-52,h-52);g.fillStyle='#d8a552';for(const x of[44,w-44])for(const y of[44,h-44]){g.beginPath();g.arc(x,y,9,0,TAU);g.fill()}})})));plate.position.z=-.012;flip.add(plate)}
let board=new THREE.Group();flip.add(board);
const stand=new THREE.Mesh(new THREE.CylinderGeometry(.05,.09,.72,16),M.dark);stand.position.set(0,.36,-.72);W.add(stand);
const plaque=(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.98,.2),new THREE.MeshBasicMaterial({map:tex(1536,314,()=>{}),transparent:true}));m.position.set(0,.45,.012);works.add(m);return m})();
let plaqueKey='';
function say(title,line){const key=title+'|'+line;if(key===plaqueKey)return;plaqueKey=key;const{g,c}=plaque.material.map.userData,w=c.width,h=c.height;g.clearRect(0,0,w,h);g.fillStyle='#071c27f0';g.beginPath();g.roundRect(4,4,w-8,h-8,22);g.fill();g.strokeStyle='#d8a552';g.lineWidth=5;g.stroke();g.textAlign='center';g.textBaseline='middle';g.fillStyle='#e6b45e';g.font='56px '+FONT;g.fillText(title,w/2,56);g.fillStyle='#f4e8cc';
  let size=60,rows;do{size-=4;g.font=size+'px '+FONT;rows=[''];for(const word of line.split(' ')){const t=(rows.at(-1)+' '+word).trim();if(g.measureText(t).width>w-110)rows.push(word);else rows[rows.length-1]=t}}while(rows.length*size*1.2>h-108);
  rows.forEach((r,i)=>g.fillText(r,w/2,100+(h-120)/2+(i-(rows.length-1)/2)*size*1.2));plaque.material.map.needsUpdate=true}
const wing=(side)=>{const g=new THREE.Group();g.position.set(side*.70,1.08,-.47);g.rotation.set(-14*DEG,-side*52*DEG,0,'YXZ');W.add(g);return g};
const left=wing(-1),right=wing(1);
{const p=new THREE.Mesh(new THREE.BoxGeometry(.52,.68,.018),M.dark);p.position.z=-.03;left.add(p);const q=p.clone();q.scale.x=.84;right.add(q);
  for(const[g,w]of[[left,.52],[right,.437]])for(const y of[-.34,.34]){const b=new THREE.Mesh(new THREE.BoxGeometry(w+.02,.014,.03),M.old);b.position.set(0,y,-.03);g.add(b)}}
const HOOKS=[[-.115,.2],[.115,.2],[-.115,-.02],[.115,-.02],[-.115,-.235],[.115,-.235]];
{const g=new THREE.CylinderGeometry(.005,.005,.03,8);g.rotateX(Math.PI/2);for(const[x,y]of HOOKS){const m=new THREE.Mesh(g,M.old);m.position.set(x,y,0);left.add(m)}}
const heavyStand=new THREE.Group();heavyStand.position.set(-.86,.98,.12);heavyStand.rotation.set(-12*DEG,96*DEG,0,'YXZ');W.add(heavyStand);
{const m=new THREE.Mesh(new THREE.BoxGeometry(.3,.02,.1),M.wood);m.position.set(0,-.215,-.01);heavyStand.add(m);const k=new THREE.Mesh(new THREE.CylinderGeometry(.02,.03,.74,10),M.wood);k.position.set(0,-.59,-.02);heavyStand.add(k)}

/* crank */
const crank=new THREE.Group();crank.position.set(0,-.18,.03);right.add(crank);const CR=.115;
const wheel=new THREE.Group();crank.add(wheel);
{const r=new THREE.Mesh(new THREE.TorusGeometry(CR,.011,10,48),M.brass);wheel.add(r);for(let i=0;i<3;i++){const s=new THREE.Mesh(new THREE.BoxGeometry(CR*2,.013,.01),M.brass);s.rotation.z=i*60*DEG;wheel.add(s)}
  const h=new THREE.Mesh(new THREE.CylinderGeometry(.017,.021,.075,16),std('#25a35a',.1,.4));h.rotation.x=Math.PI/2;h.position.set(0,CR,.045);wheel.add(h);wheel.userData.knob=h}
/* star chart */
const chart=new THREE.Group();chart.position.set(0,.165,.01);right.add(chart);const CHR=.165;
const chartDisc=new THREE.Mesh(new THREE.CircleGeometry(CHR,64),new THREE.MeshBasicMaterial({map:tex(768,768,()=>{}),transparent:true}));chart.add(chartDisc);
{const r=new THREE.Mesh(new THREE.TorusGeometry(CHR+.005,.008,10,64),M.brass);chart.add(r)}
const beads=PLANETS.map(p=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.0085,16,12),new THREE.MeshBasicMaterial({color:p.color}));const t=new THREE.Mesh(new THREE.TorusGeometry(.0145,.0032,8,28),new THREE.MeshBasicMaterial({color:p.color}));chart.add(m,t);m.visible=t.visible=false;return{m,t}});
/* the two broken halves */
const panes=[0,1].map(i=>{const g=new THREE.Group(),m=new THREE.Mesh(new THREE.CircleGeometry(.125,64),new THREE.MeshBasicMaterial({map:tex(768,768,()=>{}),transparent:true,side:THREE.DoubleSide,depthWrite:false})),r=new THREE.Mesh(new THREE.TorusGeometry(.127,.005,8,56),i?M.copper:M.brass);g.add(m,r);g.visible=false;W.add(g);m.renderOrder=3+i;
  return{g,m,i,roll:0,home:V(i?.17:-.17,1.02,-.44),pos:V(),holder:null,off:V()}});
/* clutch handles and hint bell */
const sill=new THREE.Mesh(new THREE.BoxGeometry(.98,.035,.09),M.old);sill.position.set(0,.735,-.5);W.add(sill);
const levers=[-.27,-.1].map((x,i)=>{const g=new THREE.Group();g.position.set(x,.735,-.455);const rod=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.14,8).rotateX(Math.PI/2),M.steel);rod.position.z=-.03;const bar=new THREE.Mesh(new THREE.CapsuleGeometry(.017,.075,6,14).rotateZ(Math.PI/2),std('#fff',.1,.4));bar.position.z=.045;g.add(rod,bar);g.visible=false;W.add(g);return{g,bar,x,out:null,pull:0,latched:false,held:false,base:g.position.z}});
const bell=new THREE.Group();bell.position.set(.3,.755,-.5);W.add(bell);{const b=new THREE.Mesh(new THREE.SphereGeometry(.036,20,12,0,TAU,0,Math.PI/2),M.brass);b.scale.y=.85;const k=new THREE.Mesh(new THREE.SphereGeometry(.008,10,8),M.steel);k.position.y=.034;bell.add(b,k)}
const bellLabel=new THREE.Mesh(new THREE.PlaneGeometry(.115,.034),new THREE.MeshBasicMaterial({map:tex(256,77,g=>{g.fillStyle='#f4e8cc';g.font='76px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText('Hint',128,40)}),transparent:true}));bellLabel.position.set(.3,.735,-.453);W.add(bellLabel);
/* chain */
const chain=new THREE.Group();chain.position.set(-.3,0,-.36);W.add(chain);
const LINKS=64,STEP=.05,links=new THREE.InstancedMesh(new THREE.TorusGeometry(.018,.0055,6,14).scale(.72,1.25,1),M.brass,LINKS);links.frustumCulled=false;chain.add(links);
const chainBall=new THREE.Mesh(new THREE.SphereGeometry(.034,20,14),std('#25a35a',.1,.4));chain.add(chainBall);const chainHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex(),color:'#ffcf80',transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false}));chainHalo.scale.setScalar(.4);chainHalo.position.y=1.35;chain.add(chainHalo);
/* fit preview */
const fitRing=new THREE.Mesh(new THREE.RingGeometry(.93,1,64),new THREE.MeshBasicMaterial({color:'#5cff9a',transparent:true,opacity:.9,depthTest:false}));fitRing.visible=false;fitRing.renderOrder=9;flip.add(fitRing);

/* ── game state ── */
const warpLon=makeWarp(CENTRES);
const S=window.orrery={THREE,W,works,left,right,crank,wheel,chain,panes,levers,bell,planets,camera,renderer,heavyStand,LEVELS,mode:'menu',stage:'chain',li:0,train:new Train(LEVELS[0]),items:[],chainPull:0,domeK:0,chartReady:false,crankAngle:0,crankVel:0,pending:0,hints:0,t:0,az:PLANETS.map((_,i)=>i*60),freeMs:Date.now(),started:Date.now()};
let store={};try{store=JSON.parse(localStorage.getItem('orrery')||'{}')}catch{}
const save=()=>{try{localStorage.setItem('orrery',JSON.stringify(store))}catch{}};
const tweens=[];const tween=(d,f,done,delay=0)=>tweens.push({t:-delay,d,f,done});
function runTweens(dt){for(const w of[...tweens]){w.t+=dt;if(w.t<0)continue;const k=Math.min(1,w.t/w.d);w.f?.(ease(k));if(k>=1){tweens.splice(tweens.indexOf(w),1);w.done?.()}}}
let flash=null;const note=(line,secs=5)=>{flash={line,until:S.t+secs}};
const L=()=>LEVELS[S.li];

function buildBoard(){flip.remove(board);board=new THREE.Group();flip.add(board);S.items.forEach(i=>i.mesh.removeFromParent());S.items=[];const T=S.train;
  S.pegs=L().pegs.map((p,k)=>{const o=new THREE.Group();o.position.set(p.x*U,p.y*U,0);const h=.042+(p.layer||0)*LAYER,col=p.out!==undefined?PLANETS[p.out].color:p.drive?'#25a35a':'#d8a552';
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.0075,.0085,h,12).rotateX(Math.PI/2),M.steel);post.position.z=h/2;o.add(post);
    const base=new THREE.Mesh(new THREE.RingGeometry(.012,p.out!==undefined||p.drive?.024:.017,28),new THREE.MeshBasicMaterial({color:col}));base.position.z=.0015;o.add(base);
    let cap=null;if(p.out!==undefined||p.drive){cap=new THREE.Mesh(new THREE.TorusGeometry(.0285,.0065,10,32),std(col,.1,.35,{emissive:col,emissiveIntensity:.45}));cap.position.z=.014;o.add(cap)}
    board.add(o);const r={p,o,post,cap,h,gear:null};if(p.fixed){r.gear=makeGear(T.on[k]);r.gear.position.set(p.x*U,p.y*U,.014);board.add(r.gear)}return r});
  // painted chains from the crank to each driven peg
  S.belts=L().pegs.filter(p=>p.drive).map(p=>{const len=.48-p.x*U,t=tex(64,32,g=>{g.fillStyle='#0b1f28';g.fillRect(0,0,64,32);g.fillStyle='#d8a552';g.fillRect(4,9,34,14)});t.wrapS=THREE.RepeatWrapping;t.repeat.x=len/.022;const m=new THREE.Mesh(new THREE.PlaneGeometry(len,.013),new THREE.MeshBasicMaterial({map:t}));m.position.set(p.x*U+len/2,p.y*U,.003);board.add(m);return t});
  let h=0;const order=L().rack.map((g,i)=>i).filter(i=>!L().rack[i].heavy);
  L().rack.forEach((gear,i)=>{const mesh=makeGear(gear),it={gear,mesh,i,state:'rack',peg:-1,by:null};if(gear.heavy){it.par=heavyStand;it.home=V(0,0,.03)}else{const s=HOOKS[h];it.par=left;it.home=V(s[0],s[1],.012+(h%3)*.021);h++}it.par.add(mesh);mesh.position.copy(it.home);S.items.push(it)});
  heavyStand.visible=L().rack.some(g=>g.heavy);
  levers.forEach((l,i)=>{l.out=(L().clutch||[])[i]??null;l.g.visible=l.out!==null;l.latched=l.held=false;l.pull=0;if(l.out!==null)l.bar.material.color.set(PLANETS[l.out].color)})}
function loadLevel(i,instant){S.li=i;S.train=new Train(L());S.hints=0;S.stage='play';flash=null;S.lineSolved=false;buildBoard();
  PLANETS.forEach((_,p)=>{const lv=L().planets[p];beads[p].t.visible=beads[p].m.visible=false;if(lv){const a=S.az[p],d=wrap(lv.from*30-a);if(instant)S.az[p]=lv.from*30;else tween(1.8,k=>{S.az[p]=a+d*k});S.moving=!instant}});if(!instant)tween(1.85,null,()=>S.moving=false);else S.moving=false;
  S.chartReady=!L().halves;chart.visible=true;chartDisc.visible=false;
  if(L().halves){panes.forEach((p,k)=>{drawChart(p.m.material.map.userData.g,768,L(),k+1);p.m.material.map.needsUpdate=true;p.roll=k?L().halves*DEG:0;p.pos.copy(p.home);p.holder=null;p.g.visible=true;p.g.scale.setScalar(1)});S.joinT=0}else showChart()}
function showChart(){drawChart(chartDisc.material.map.userData.g,768,L(),0);chartDisc.material.map.needsUpdate=true;chartDisc.visible=true;S.chartReady=true;const ids=Object.keys(L().planets).map(Number);
  ids.forEach((p,k)=>{const b=beads[p];b.r=CHR*(ids.length>3?.95-k*.072:.9-k*.125);b.m.visible=b.t.visible=true;const s=ids.length>3?.62:1;b.m.scale.setScalar(s);b.t.scale.setScalar(s);const[x,y]=chartPosition(L().planets[p].to*30,b.r);b.t.position.set(x,y,.006)})}
function joinPanes(){S.joining=true;sound.chord();const a=panes[0],b=panes[1];hands.forEach(h=>{if(h.held?.type==='pane')h.held=null});a.holder=b.holder=null;const from=a.pos.clone(),to=W.worldToLocal(chart.getWorldPosition(V())),r0=a.roll,r1=b.roll;
  tween(1,k=>{for(const p of panes){p.pos.copy(from).lerp(to,k);p.roll=lerp(p.i?r1:r0,0,k);p.g.scale.setScalar(lerp(1,1.3,k))}b.pos.z+=.002},()=>{panes.forEach(p=>p.g.visible=false);S.joining=false;showChart();note('The chart is whole. Coloured rings on it show where each planet must stop.',7)})}
function solved(){S.stage='solved';S.pending=S.crankVel=0;sound.thud();sound.chord();hands.forEach(h=>{pulse(h,1,160);if(h.held?.type==='crank')h.held=null});store.best=Math.max(store.best||0,S.li+1);save();
  for(const i in L().planets){const a=S.train.planet[i],d=-S.train.miss(i);tween(.7,k=>{S.train.planet[i]=a+d*k})}
  if(S.li<LEVELS.length-1)tween(.9,null,()=>{let done=false;sound.ratchet();tween(1.2,k=>{const r=k*Math.PI;if(!done&&k>=.5){done=true;loadLevel(S.li+1)}flip.rotation.x=k<.5?r:r-Math.PI},()=>{flip.rotation.x=0;sound.thud()})},5);
  else{S.finaleAt=S.t;tween(14,null,startFree)}}
function startFree(){S.stage='free';S.freeMs=Date.now();S.freeBlend=0;S.from=PLANETS.map((_,i)=>S.az[i]);chartDisc.visible=false;drawFreeChart();levers.forEach((l,i)=>{l.g.visible=true;l.out=null;l.bar.material.color.set(i?'#ffd98a':'#8fc7d8')});tween(4,k=>S.freeBlend=k);store.free=true;save()}
function drawFreeChart(){const g=chartDisc.material.map.userData.g;drawChart(g,768,{planets:{}},0);g.fillStyle='#f4e8cc';g.font='34px '+FONT;g.textAlign='center';g.textBaseline='middle';SIGNS.forEach((s,i)=>{const[x,y]=chartPosition(i*30,384*.5);g.fillText(s.slice(0,6),x,-y)});g.fillStyle='#ffd98a';g.beginPath();g.arc(0,0,26,0,TAU);g.fill();chartDisc.material.map.needsUpdate=true;chartDisc.visible=true;beads.forEach((b,p)=>{b.r=CHR*(.95-p*.065);b.m.visible=true;b.t.visible=false;b.m.scale.setScalar(.75)})}
function hint(){sound.bell();if(S.stage==='chain')return note('Grab the chain on your left and pull it down, again and again.');if(S.stage==='free'){S.freeMs=Date.now();return note('Back to today.')}if(S.stage!=='play')return;
  if(!S.chartReady)return note(['Take one glass in each hand and bring them together, face to face.','Twist one against the other until the broken lines meet. You can let go and take a new grip.'][S.hints++%2],9);
  if(S.hints<2)note(L().hints[S.hints],12);else{note('The faint wheels show one answer.',10);showGhosts()}S.hints++}
function showGhosts(){for(const k in L().solution){if(S.train.on[k])continue;const g=makeGear(L().rack[L().solution[k]]),p=L().pegs[k];g.traverse(m=>{if(m.isMesh)m.material=new THREE.MeshBasicMaterial({color:gearColor(L().rack[L().solution[k]].n[0]),transparent:true,opacity:.4,depthWrite:false})});g.position.set(p.x*U,p.y*U,.014+(p.layer||0)*LAYER);board.add(g);tween(10,null,()=>g.removeFromParent())}}

/* ── hands, controllers and mouse all become the same three "hands" ── */
const mkHand=(kind,side)=>({kind,side,on:false,pos:V(),quat:new THREE.Quaternion(),prevQ:new THREE.Quaternion(),grip:false,was:false,held:null,twist:0,lost:0,src:null,joints:null});
const hands=S.hands=[mkHand('xr','left'),mkHand('xr','right'),mkHand('mouse','mouse')];
const pulse=(h,a,ms)=>{try{h.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms)}catch{}};
const toW=(o,p)=>W.worldToLocal(o.localToWorld(p)); // a point of object o, in observatory space
const inObj=(o,p)=>o.worldToLocal(W.localToWorld(p.clone()));
function candidates(p,mouse){const c=[];const push=(score,max,take)=>{if(score<max)c.push([score/max,take])};
  if(S.stage==='chain'){const y=p.y;push(Math.hypot(p.x-chain.position.x,p.z-chain.position.z)+Math.max(0,.92-y,y-2.3),.14,{type:'chain'})}
  if(!S.joining&&!S.chartReady)for(const q of panes)if(q.g.visible&&!q.holder){const l=inObj(q.g,p);push(Math.hypot(Math.max(0,Math.hypot(l.x,l.y)-.125),l.z)+.01*Math.hypot(l.x,l.y),.075,{type:'pane',pane:q})}
  if(S.stage==='play'||S.stage==='free'){
    const k=inObj(crank,p),r=Math.hypot(k.x,k.y),knob=inObj(wheel.userData.knob,p).length();push(Math.min(knob*.7,Math.hypot(r-CR,k.z)*1.2),.085,{type:'crank'});
    for(const l of levers)if(l.g.visible&&!l.by){const q=inObj(l.g,p);push(Math.hypot(Math.max(0,Math.abs(q.x)-.04),q.y,q.z-.045),.085,{type:'lever',lever:l})}
    push(p.distanceTo(bell.position),mouse?.05:.03,{type:'bell'})}
  if(S.stage==='play')for(const it of S.items){if(it.state==='held'&&!it.gear.heavy)continue;const q=inObj(it.mesh,p),R=it.gear.n[0]*U,r=Math.hypot(q.x,q.y);
    if(it.gear.heavy){if(it.grips?.length>=2)continue;const d=Math.min(...[-1,1].map(s=>Math.hypot(q.x-s*.142,q.y,q.z-.04)));push(Math.min(d*.8,Math.hypot(Math.max(0,r-R),q.z)+.04),.1,{type:'gear',it})}
    else push(Math.hypot(Math.max(0,r-R),Math.max(0,Math.abs(q.z-(it.gear.n.length-1)*LAYER)-.012))+.012*r/R,.075,{type:'gear',it})}
  return c.sort((a,b)=>a[0]-b[0])[0]}
function grab(h){let c=candidates(h.pos,h.kind==='mouse');
  // closing the fingers drags the pinch point a few centimetres, so where the hand was just before counts too
  if(h.hist)for(const q of h.hist){const e=candidates(q,false);if(e&&(!c||e[0]<c[0]))c=e}if(!c)return false;const a=c[1];pulse(h,.5,30);h.twist=0;
  if(a.type==='bell'){hint();return true}
  if(a.type==='lever'){const l=a.lever;if(h.kind==='mouse'){l.latched=!l.latched;sound.ratchet();return true}l.by=h;a.z0=h.pos.z-l.pull}
  if(a.type==='chain'){a.y=h.pos.y;sound.tone(500,.06,.08,'triangle')}
  if(a.type==='crank'){a.a=null;S.crankVel=0}
  if(a.type==='pane'){const q=a.pane;q.holder=h;a.off=inObj(q.g,h.pos)}
  if(a.type==='gear'){const it=a.it;if(it.gear.heavy){it.grips=[...(it.grips||[]),h];if(it.grips.length<2&&h.kind!=='mouse')note('Too heavy for one hand. Take the other handle too.',4);else sound.ratchet()}
    else{if(it.state==='peg')unpeg(it);it.state='held';it.by=h;W.attach(it.mesh);sound.ratchet()}a.spin=0}
  h.held=a;return true}
function unpeg(it){S.train.take(it.peg);it.peg=-1;S.wasIdle=false}
function nearestPeg(it,p){const q=inObj(flip,p);if(q.z<-.08||q.z>.2)return null;let best=null,bd=.075;S.pegs.forEach((g,k)=>{if(S.train.on[k])return;const d=Math.hypot(q.x-g.p.x*U,q.y-g.p.y*U);if(d<bd){bd=d;best=k}});return best}
function dropGear(it,h){const k=it.over;it.over=null;it.by=null;
  if(k!=null){const why=S.train.fits(k,it.gear);if(why==='ok'){S.train.put(k,it.gear);it.state='peg';it.peg=k;board.attach(it.mesh);const p=L().pegs[k],a=it.mesh.position.clone(),q=it.mesh.quaternion.clone(),b=V(p.x*U,p.y*U,.014+(p.layer||0)*LAYER);it.settling=true;tween(.14,t=>{it.mesh.position.lerpVectors(a,b,t);it.mesh.quaternion.slerpQuaternions(q,new THREE.Quaternion(),t)},()=>{it.settling=false;sound.clink();if(h)pulse(h,.8,40)});
      if(S.train.jam)note('Jammed: two wheels are pushing each other opposite ways.');else if(!S.train.touches(k,it.gear))note('It hangs there, but its teeth reach nothing yet.',4);return}
    note(why==='tall'?'A double wheel is too tall for the upper floor.':'Too big for that gap: it knocks into its neighbour.',5);sound.no();if(h)pulse(h,.6,120)}
  goHome(it)}
function goHome(it){it.state='rack';it.par.attach(it.mesh);const a=it.mesh.position.clone(),q=it.mesh.quaternion.clone();it.settling=true;tween(.45,t=>{if(it.state!=='rack')return;it.mesh.position.lerpVectors(a,it.home,t);it.mesh.quaternion.slerpQuaternions(q,new THREE.Quaternion(),t)},()=>it.settling=false)}
function release(h){const a=h.held;h.held=null;if(!a)return;if(a.type==='lever'){a.lever.by=null}if(a.type==='pane')a.pane.holder=null;
  if(a.type==='gear'){const it=a.it;if(it.gear.heavy){const two=it.grips.length>1||h.kind==='mouse';it.grips=it.grips.filter(x=>x!==h);it.grips.forEach(x=>x.held=null);it.grips=[];if(it.state==='held')dropGear(it,h);else it.lift=0}else if(it.by===h)dropGear(it,h)}}
const Qa=new THREE.Quaternion(),Qb=new THREE.Quaternion(),panelQ=()=>W.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(works.getWorldQuaternion(new THREE.Quaternion()));
const headPos=V(0,1.6,0);
function carry(h,dt){const a=h.held;if(!a)return;const p=h.pos;
  if(a.type==='chain'){const d=a.y-p.y;a.y=p.y;if(d>0){const before=S.chainPull;S.chainPull+=Math.min(d,.12);if((before/.1|0)!==(S.chainPull/.1|0)){sound.ratchet();pulse(h,.4,25)}}}
  if(a.type==='crank'){const q=inObj(crank,p);if(Math.hypot(q.x,q.y)<.02)return;const n=Math.atan2(q.y,q.x);if(a.a!==null)S.pending+=angWrap(n-a.a);a.a=n}
  if(a.type==='lever')a.lever.pull=clamp(p.z-a.z0,0,.1);
  if(a.type==='pane'){const q=a.pane;q.roll+=h.twist}
  if(a.type==='gear'){const it=a.it,g=it.gear;let target=p.clone(),two=false;
    if(g.heavy&&h.kind!=='mouse'){if(it.grips.length<2){it.lift=Math.min(1,(it.lift||0)+dt*4);return}if(it.grips[0]!==h)return;two=true;const o=it.grips[1].pos;target.add(o).multiplyScalar(.5);if(it.state!=='held'){if(it.state==='peg')unpeg(it);it.state='held';W.attach(it.mesh);sound.thud();it.grips.forEach(x=>pulse(x,1,80))}const l=p.x<o.x?p:o,r=l===p?o:p;a.spin=Math.atan2(r.y-l.y,Math.hypot(r.x-l.x,r.z-l.z))}
    else{if(g.heavy&&it.state!=='held'){if(it.state==='peg')unpeg(it);it.state='held';W.attach(it.mesh)}a.spin+=h.twist}
    if(!a.t0){a.t0=1;a.from=it.mesh.position.clone().sub(target)}a.from.multiplyScalar(Math.exp(-dt*12));target.add(a.from);
    const k=nearestPeg(it,p.clone().copy(target));if(k!==it.over){it.over=k;if(k!==null){pulse(h,.3,20);sound.tick()}}
    Qa.copy(panelQ()).multiply(Qb.setFromAxisAngle(V(0,0,1),a.spin));
    if(k!==null){const pg=L().pegs[k],fit=S.train.fits(k,g)==='ok';const s=toW(flip,V(pg.x*U,pg.y*U,(fit?.05:.075)+(pg.layer||0)*LAYER));target.lerp(s,.85);fitRing.visible=true;fitRing.position.set(pg.x*U,pg.y*U,.045+(pg.layer||0)*LAYER);fitRing.scale.setScalar(g.n[0]*U+.012);fitRing.material.color.set(fit?'#5cff9a':'#ff5a3c')}
    it.mesh.position.copy(target);it.mesh.quaternion.slerp(Qa,1-Math.exp(-dt*14))}}

const J=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip','index-finger-metacarpal','index-finger-phalanx-proximal','index-finger-phalanx-intermediate','index-finger-phalanx-distal','index-finger-tip','middle-finger-metacarpal','middle-finger-phalanx-proximal','middle-finger-phalanx-intermediate','middle-finger-phalanx-distal','middle-finger-tip','ring-finger-metacarpal','ring-finger-phalanx-proximal','ring-finger-phalanx-intermediate','ring-finger-phalanx-distal','ring-finger-tip','pinky-finger-metacarpal','pinky-finger-phalanx-proximal','pinky-finger-phalanx-intermediate','pinky-finger-phalanx-distal','pinky-finger-tip'];
const skin=std('#17465a',.05,.6,{emissive:'#061a24'}),tipSkin=std('#ffd08a',.05,.5,{emissive:'#7a4a10'});
for(const h of hands.slice(0,2)){h.model=new THREE.Group();h.ball=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),skin,25);h.bone=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,8),skin,24);h.ball.frustumCulled=h.bone.frustumCulled=false;h.model.add(h.ball,h.bone);W.add(h.model);
  h.claw=new THREE.Group();const st=new THREE.Mesh(new THREE.CapsuleGeometry(.016,.09,6,12).rotateX(Math.PI/2),skin);st.position.z=.03;h.claw.add(st);h.f=[-1,1].map(s=>{const f=new THREE.Mesh(new THREE.CapsuleGeometry(.007,.045,4,10).rotateX(Math.PI/2),tipSkin);f.userData.s=s;h.claw.add(f);return f});W.add(h.claw);h.model.visible=h.claw.visible=false}
const mm=new THREE.Matrix4(),YUP=V(0,1,0);
function readXR(frame){const ref=renderer.xr.getReferenceSpace(),Wi=W.matrixWorld.clone().invert(),yaw=W.getWorldQuaternion(new THREE.Quaternion()).invert();const seen=new Set();
  for(const src of frame.session.inputSources){const h=hands.find(x=>x.side===src.handedness);if(!h)continue;h.src=src;
    if(src.hand){const P=[];let ok=true;for(const n of J){const s=src.hand.get(n),ps=s&&frame.getJointPose(s,ref);if(!ps){ok=false;break}P.push(V().copy(ps.transform.position).applyMatrix4(Wi));if(n==='wrist')h.quat.copy(ps.transform.orientation).premultiply(yaw);P.at(-1).r=ps.radius||.008}
      if(!ok)continue;const pinch=P[4].distanceTo(P[9]),palm=P[10].clone().lerp(P[11],.7),curl=(P[14].distanceTo(palm)+P[19].distanceTo(palm)+P[24].distanceTo(palm))/3;
      const p=pinch<(h.grip&&h.gm==='pinch'?.042:.022),f=curl<(h.grip&&h.gm==='fist'?.068:.05);if(!h.grip)h.gm=p?'pinch':f?'fist':null;h.next=h.gm==='pinch'?p:h.gm==='fist'?f:false;
      const mid=P[4].clone().lerp(P[9],.5),fist=palm.clone().lerp(P[12],.5);h.pos.copy(h.gm==='fist'?fist:mid);h.tip=P[9];
      h.model.visible=true;h.claw.visible=false;let b=0;P.forEach((q,i)=>{h.ball.setMatrixAt(i,mm.makeScale(q.r,q.r,q.r).setPosition(q));if(i){const a=(i-1)%5===4||[5,10,15,20].includes(i)?P[0]:P[i-1];const A=i===1?P[0]:a,d=q.clone().sub(A),l=d.length()||1e-4;h.bone.setMatrixAt(b++,mm.compose(A.clone().lerp(q,.5),Qa.setFromUnitVectors(YUP,d.divideScalar(l)),V(q.r*.9,l,q.r*.9)))}});h.ball.instanceMatrix.needsUpdate=h.bone.instanceMatrix.needsUpdate=true}
    else if(src.gripSpace){const ps=frame.getPose(src.gripSpace,ref);if(!ps)continue;h.quat.copy(ps.transform.orientation).premultiply(yaw);const g=V().copy(ps.transform.position).applyMatrix4(Wi);h.pos.copy(V(0,0,-.055).applyQuaternion(h.quat)).add(g);h.tip=h.pos;const b=src.gamepad?.buttons||[];h.next=(b[0]?.value||0)>(h.grip?.25:.5)||(b[1]?.value||0)>(h.grip?.25:.5);
      h.claw.visible=true;h.model.visible=false;h.claw.position.copy(g);h.claw.quaternion.copy(h.quat);for(const f of h.f)f.position.set(f.userData.s*(h.next?.008:.02),0,-.045)}
    else continue;
    if(!h.on){h.prevQ.copy(h.quat);h.on=true}seen.add(h);h.lost=0;Qa.copy(h.quat).multiply(Qb.copy(h.prevQ).invert());h.dq=[Qa.x,Qa.y,Qa.z,Qa.w];h.prevQ.copy(h.quat)}
  for(const h of hands.slice(0,2))if(!seen.has(h)){h.lost+=S.dt;h.dq=null;if(h.lost>.6){h.on=false;h.next=false;h.model.visible=h.claw.visible=false}}}
function pump(h,dt){ // edge detection, twist around the view axis of whatever is held
  if(h.dq){const n=(h.held?.type==='pane'?headPos.clone().sub(h.held.pane.pos):V(0,0,1).applyQuaternion(panelQ())).normalize(),[x,y,z,w]=h.dq;h.twist=angWrap(2*Math.atan2(x*n.x+y*n.y+z*n.z,w))}else if(h.kind==='xr')h.twist=0;
  const g=!!h.next;if(g&&!h.grip){h.grip=true;if(h.on)grab(h)}else if(!g&&h.grip){h.grip=false;release(h)}
  if(h.on&&h.kind==='xr'&&!h.grip){(h.hist||=[]).push(h.pos.clone());if(h.hist.length>12)h.hist.shift()}
  if(h.on&&h.kind==='xr'&&h.tip){const d=Math.hypot(h.tip.x-bell.position.x,h.tip.y-bell.position.y-.02,h.tip.z-bell.position.z);if(d<.042&&!h.rang&&!h.held&&S.stage!=='chain'){h.rang=true;hint();pulse(h,.6,40)}else if(d>.09)h.rang=false}
  carry(h,dt);if(h.kind==='mouse')h.twist=0}
/* mouse */
const ray=new THREE.Raycaster(),mouse=hands[2],mv=new THREE.Vector2();let look={y:0,p:-.3},drag=null;
const aim=e=>{mv.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(mv,camera)};
const planeHit=(o,z)=>{const n=V(0,0,1).transformDirection(o.matrixWorld),p=o.localToWorld(V(0,0,z)),d=ray.ray.direction.dot(n);if(Math.abs(d)<.05)return null;const t=p.sub(ray.ray.origin).dot(n)/d;return t>.1&&t<2?W.worldToLocal(ray.ray.origin.clone().addScaledVector(ray.ray.direction,t)):null};
function mousePos(){const a=mouse.held;let p=null;if(a?.type==='crank')p=planeHit(crank,.05);if(a?.type==='gear'){p=planeHit(works,.07);if(p){const q=inObj(works,p);if(Math.abs(q.x)>.56||Math.abs(q.y)>.45)p=null}}
  mouse.pos.copy(p||W.worldToLocal(ray.ray.origin.clone().addScaledVector(ray.ray.direction,mouse.t||.7)))}
$('c').addEventListener('pointerdown',e=>{if(S.mode!=='flat')return;$('c').setPointerCapture(e.pointerId);aim(e);let best=null;for(let t=.3;t<1.7;t+=.015){const p=W.worldToLocal(ray.ray.origin.clone().addScaledVector(ray.ray.direction,t)),c=candidates(p,true);if(c&&(!best||c[0]<best.s-.02))best={s:c[0],t,p}}
  mouse.on=true;if(best){mouse.t=best.t;mouse.pos.copy(best.p);mouse.next=mouse.grip=true;grab(mouse)}else drag=[e.clientX,e.clientY]});
addEventListener('pointermove',e=>{if(S.mode!=='flat')return;aim(e);if(drag){look.y+=(e.clientX-drag[0])*.004;look.p=clamp(look.p+(e.clientY-drag[1])*.004,-1.2,1.3);drag=[e.clientX,e.clientY]}else if(mouse.held)mousePos()});
addEventListener('pointerup',()=>{drag=null;if(mouse.grip){mouse.next=mouse.grip=false;release(mouse)}});
addEventListener('wheel',e=>{if(mouse.held)mouse.twist+=Math.sign(e.deltaY)*.09},{passive:true});
const keys=new Set();addEventListener('keydown',e=>keys.add(e.key));addEventListener('keyup',e=>keys.delete(e.key));

/* ── every frame ── */
function step(dt){S.dt=dt;S.t+=dt;fitRing.visible=false;runTweens(dt);W.updateMatrixWorld(true);hands.forEach(h=>pump(h,dt));
  // dome
  if(S.stage==='chain'){S.domeK+=(Math.min(1,S.chainPull/2.4)-S.domeK)*Math.min(1,dt*3);if(S.chainPull>=2.4&&S.domeK>.985){S.domeK=1;S.stage='opening';hands.forEach(h=>h.held=null);sound.thud();sound.chord();tween(1.6,k=>chain.position.y=k*3,()=>{chain.visible=false;loadLevel(S.startAt||0)})}}
  const dk=S.begun?S.domeK:1;if(dk!==S.domeShown){setDome(dome,dk);S.domeShown=dk}hemi.intensity=.35+.45*dk;
  if(chain.visible){const o=S.chainPull%STEP;for(let i=0;i<LINKS;i++){mm.makeRotationY(i%2*Math.PI/2);mm.setPosition(0,1+i*STEP-o*(S.stage==='chain'?1:0),0);links.setMatrixAt(i,mm)}links.instanceMatrix.needsUpdate=true;chainBall.position.y=.97-o;chainHalo.material.opacity=S.stage==='chain'?.3+.2*Math.sin(S.t*3):0}
  // glass halves
  if(!S.chartReady&&!S.joining&&(S.stage==='play')){const[a,b]=panes;for(const q of panes){q.m.material.opacity=1;let target;if(q.holder){const off=q.holder.held.off.clone().applyQuaternion(q.g.quaternion);target=q.holder.pos.clone().sub(off)}else{target=q.home;}q.want=target.clone();}
    const near=(a.holder||b.holder)&&(S.together&&a.holder&&b.holder?a.holder.pos.distanceTo(b.holder.pos)<.42:a.want.distanceTo(b.want)<(S.together?.2:.115));if(near&&!S.together){sound.clink();[a,b].forEach(q=>q.holder&&pulse(q.holder,.5,40))}S.together=near;
    if(near){const mid=a.holder&&b.holder?a.want.clone().lerp(b.want,.5):a.holder?b.want.clone():a.want.clone();a.want.copy(mid);b.want.copy(mid)}
    for(const q of panes){q.pos.lerp(q.want,1-Math.exp(-dt*18))}
    const miss=Math.abs(angWrap(a.roll-b.roll))/DEG;S.paneMiss=miss;if(near&&miss<10){S.joinT+=dt;if(S.joinT>.3)joinPanes()}else S.joinT=0}
  if(panes[0].g.visible)for(const q of panes){q.g.position.copy(q.pos);const n=headPos.clone().sub(q.pos).normalize();mm.lookAt(headPos,q.pos,YUP);q.g.quaternion.setFromRotationMatrix(mm).multiply(Qa.setFromAxisAngle(V(0,0,1),q.roll));if(q.i)q.g.position.addScaledVector(n,.004)}
  // clutches
  for(const l of levers){const was=l.held;if(l.latched)l.pull=lerp(l.pull,.08,Math.min(1,dt*14));else if(!l.by)l.pull*=Math.exp(-dt*14);l.held=l.pull>(was?.03:.045);l.g.position.z=l.base+l.pull;if(l.held!==was){sound.clink();if(l.by)pulse(l.by,.7,40)}if(l.out!==null)S.train.held[l.held?'add':'delete'](l.out)}
  for(const i of S.train.held)if(S.stage==='play'&&S.train.aligned(i))S.train.planet[i]-=S.train.miss(i)*Math.min(1,dt*6); // a clutch settles its planet home
  // crank
  const T=S.train;let turn=S.pending*(1-Math.exp(-dt*22));S.pending-=turn;const held=hands.some(h=>h.held?.type==='crank');
  if(held)S.crankVel=lerp(S.crankVel,turn/dt,Math.min(1,dt*10));else{turn+=S.crankVel*dt;S.crankVel*=Math.exp(-dt*5)}
  let shake=0;if(S.stage==='play'&&Math.abs(turn)>1e-6){const steps=Math.ceil(Math.abs(turn)/.05);if(T.jam){shake=Math.sin(S.t*70)*.02;turn=0;if(!(S.jamNote>S.t)){S.jamNote=S.t+2;sound.no();note('Jammed: two wheels are pushing each other opposite ways.')}}
    for(let i=0;i<steps&&turn&&S.stage==='play';i++){T.turn(turn/steps);if(!S.moving&&S.chartReady&&T.done())solved()}}
  const n0=20,tk=Math.floor((S.crankAngle+turn)/TAU*n0);if(tk!==S.lastTick){if(S.lastTick!==undefined&&Math.abs(turn)>1e-5){sound.tick();hands.forEach(h=>h.held?.type==='crank'&&pulse(h,.18,8))}S.lastTick=tk}
  S.crankAngle+=turn;wheel.rotation.z=S.crankAngle+shake;S.belts?.forEach(t=>t.offset.x=-S.crankAngle*20*U/.022);
  if(S.stage==='play'&&!S.moving&&S.chartReady&&T.done())solved();
  if(S.stage==='free'){S.freeMs+=turn/TAU*30*864e5;const v=levers[1].pull-levers[0].pull;S.freeMs+=v*dt*864e5*4000;S.freeMs=clamp(S.freeMs,Date.UTC(1800,0,1),Date.UTC(2200,0,1));T.w.forEach((w,i)=>T.on[i]&&(T.angle[i]+=w*(turn+v*dt*40)))}
  // wheels on pegs
  S.pegs?.forEach((g,k)=>{const o=T.on[k];const lift=g.p.out!==undefined&&T.held.has(g.p.out)?.02:0;if(g.cap)g.cap.position.z=lerp(g.cap.position.z,(o?.024+(o.n.length-1+(g.p.layer||0))*LAYER:.012+(g.p.layer||0)*LAYER)+lift,Math.min(1,dt*10));
    if(g.gear)g.gear.rotation.z=T.angle[k];
    let covered=false;if(!o)for(let j=0;j<T.on.length&&!covered;j++)if(T.on[j]&&!(g.p.layer))covered=Math.hypot(g.p.x-S.pegs[j].p.x,g.p.y-S.pegs[j].p.y)<T.on[j].n[0]+2;g.post.position.z=lerp(g.post.position.z,covered||o?-g.h/2+.012:g.h/2,Math.min(1,dt*10))});
  for(const it of S.items){if(it.state==='peg'&&!it.settling)it.mesh.rotation.z=T.angle[it.peg];if(it.gear.heavy&&it.state!=='held'&&!it.settling){if(!it.grips?.length)it.lift=(it.lift||0)*Math.exp(-dt*8);if(it.state==='rack')it.mesh.position.set(0,it.home.y+(it.lift||0)*.012,it.home.z);if(it.state==='rack')it.mesh.rotation.z=(it.lift||0)*.05*Math.sin(S.t*20)}}
  // planets
  const lv=L().planets,active=S.stage==='play'||S.stage==='solved';if(active&&!S.moving&&S.mode!=='menu')for(const i in lv)S.az[i]=T.planet[i];
  if(S.stage==='free')PLANETS.forEach((_,i)=>{const w=warpLon(longitude(i,S.freeMs));S.az[i]=S.freeBlend<1?S.from[i]+wrap(w-S.from[i])*S.freeBlend:w});
  const lit=new Map();planets.forEach((p,i)=>{p.group.rotation.y=(S.az[i]-AZ0)*DEG;p.ball.rotation.y+=dt*(.25-.02*i);const inPlay=active&&i in lv,done=inPlay&&S.chartReady&&!S.moving&&T.aligned(i),miss=inPlay&&S.chartReady?Math.abs(T.miss(i)):180;
    p.k=lerp(p.k||0,done?1:0,Math.min(1,dt*5));p.beam.visible=p.k>.02;p.beam.material.uniforms.k.value=p.k*(S.li===LEVELS.length-1?.45:1);p.halo.material.opacity=.12*(inPlay?1:0)+.45*p.k;p.mat.emissiveIntensity=lerp(p.mat.emissiveIntensity,S.stage==='free'||S.stage==='solved'?.35:inPlay?.28:.05,Math.min(1,dt*2));if(p.group.userData.moon){const m=p.group.userData.moon;m.position.set(Math.cos(S.t*.6)*.2,.03,Math.sin(S.t*.6)*.2)}
    sound.voice(i,S.stage==='play'&&inPlay?(done?.055:.04*Math.pow(clamp(1-miss/35,0,1),2)):S.stage==='solved'&&inPlay?.05:0);
    if(inPlay&&S.chartReady){const s=lv[i].to,o=lit.get(s)||{k:0,c:PLANETS[i].color};o.k=Math.max(o.k,p.k);if(S.li===LEVELS.length-1)o.c='#ffe9b0';lit.set(s,o)}
    if(done&&!p.was){sound.tone(PLANETS[i].note*2,1.4,.14,'triangle')}p.was=done;
    const b=beads[i];if(b.m.visible){const[x,y]=chartPosition(S.az[i],b.r);b.m.position.set(x,y,.008)}});
  sky.figs.forEach((f,i)=>{const o=lit.get(i),free=S.stage==='free';const want=o?.4+.12*Math.sin(S.t*2.4)+.5*o.k:free?.4:.22*dk;f.material.opacity=lerp(f.material.opacity,want,Math.min(1,dt*5));if(o)f.material.color.set(o.c);else f.material.color.set('#a8dcea');labels[i].material.opacity=lerp(labels[i].material.opacity,o?.25*(S.hints>0)+.75*o.k:free?.7:0,Math.min(1,dt*4))});
  sky.stars.material.uniforms.t.value=S.t;
  // meteors and first light, at the end
  const fin=S.finaleAt!==undefined?S.t-S.finaleAt:-1;sky.dome.material.uniforms.dawn.value=fin>0&&fin<16?Math.sin(Math.min(1,fin/16)*Math.PI)*.55:0;
  meteors.forEach((m,i)=>{if(fin<1||fin>40){m.visible=false;return}m.life=(m.life??-i*.45)+dt;if(m.life>1.1){m.life=-Math.random()*3-.3;m.a=null}if(m.life<0){m.visible=false;return}if(!m.a){const a=Math.random()*TAU,e=.55+Math.random()*.6;m.a=V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(46);m.d=V(Math.cos(a),-.45,-Math.sin(a)).normalize()}m.visible=true;m.position.copy(m.a).addScaledVector(m.d,m.life*26);mm.makeBasis(m.d,m.a.clone().normalize().cross(m.d).normalize(),m.a.clone().normalize().negate());m.quaternion.setFromRotationMatrix(mm);m.material.opacity=Math.sin(m.life/1.1*Math.PI)*.9});
  // words
  if(flash&&S.t>flash.until)flash=null;const title=S.stage==='chain'||S.stage==='opening'?'The Orrery':S.stage==='free'?new Date(S.freeMs).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):`Chart ${S.li+1} of ${LEVELS.length}: ${L().title}`;
  const line=flash?.line||(S.stage==='chain'?'Everything has stopped. Pull the chain on your left, hand over hand, to open the dome.':S.stage==='opening'?'There is the sky. You are standing where the Sun should be.':S.stage==='free'?'The planets as the Sun sees them. The crank winds the days; the two handles run the years back and on.':S.stage==='solved'?(S.li===LEVELS.length-1?'The orrery runs again. Look up.':'It holds. The next movement is coming round.'):!S.chartReady&&!S.joining?'The star chart is broken in two. Hold a half in each hand, bring them together and twist until the lines join.':L().line);say(title,line)}

/* ── start, stop, resize ── */
function begin(mode){S.mode=mode;$('start').hidden=true;$('hud').hidden=mode!=='flat';sound.start();if(S.begun)return;S.begun=true;if(S.startAt>=LEVELS.length){S.domeK=1;chain.visible=false;S.stage='free';loadLevel(LEVELS.length-1,true);for(const k in L().solution){const it=S.items[L().solution[k]];it.state='peg';it.peg=+k;S.train.put(+k,it.gear);board.attach(it.mesh);const p=L().pegs[k];it.mesh.position.set(p.x*U,p.y*U,.014);it.mesh.quaternion.identity()}panes.forEach(p=>p.g.visible=false);S.chartReady=true;startFree()}}
S.begin=begin;S.step=step;
$('flat').onclick=()=>begin('flat');$('hint').onclick=hint;$('quit').onclick=()=>location.reload();
const placeWorld=()=>{const c=renderer.xr.getCamera(),p=V().setFromMatrixPosition(c.matrixWorld),f=V(0,0,-1).transformDirection(c.matrixWorld);if(Math.hypot(f.x,f.z)<.2)return false;W.position.set(p.x,clamp(p.y-1.6,-1,.35),p.z);W.rotation.y=Math.atan2(-f.x,-f.z);W.updateMatrixWorld(true);return true};
$('vr').onclick=async()=>{try{sound.start();const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});S.place=20;await renderer.xr.setSession(s);begin('vr');renderer.xr.getReferenceSpace().addEventListener?.('reset',()=>S.place=3);s.addEventListener('end',()=>{hands.forEach(h=>{release(h);h.on=h.grip=h.next=false;if(h.model)h.model.visible=h.claw.visible=false});W.position.set(0,0,0);W.rotation.y=0;S.mode='menu';$('start').hidden=false;$('status').textContent='Your place is kept. Enter VR to carry on.';resize()})}catch(e){$('status').textContent='The headset did not start VR ('+e.message+'). Try again.'}};
function resize(){if(renderer.xr.isPresenting)return;renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<innerHeight?88:72;camera.updateProjectionMatrix()}addEventListener('resize',resize);
const clock=new THREE.Clock();
function frame(_,xr){let dt=Math.min(.05,Math.max(.001,clock.getDelta()));if(S.fixedDt)dt=S.fixedDt;
  if(xr&&renderer.xr.isPresenting){if(S.place>0){const c=renderer.xr.getCamera();if(c.cameras.length&&--S.place===0&&!placeWorld())S.place=1}S.dt=dt;readXR(xr);headPos.setFromMatrixPosition(renderer.xr.getCamera().matrixWorld);W.worldToLocal(headPos);sky.stars.material.uniforms.px.value=renderer.xr.getBaseLayer()?.framebufferHeight||renderer.xr.getBaseLayer()?.textureHeight||1760}
  else{if(S.mode==='menu'){camera.position.set(Math.sin(S.t*.05)*.3,1.7,1.3);camera.rotation.set(.12,-.5+Math.sin(S.t*.05)*.15,0,'YXZ')}else{if(keys.has('ArrowLeft'))look.y+=dt*1.4;if(keys.has('ArrowRight'))look.y-=dt*1.4;if(keys.has('ArrowUp'))look.p+=dt;if(keys.has('ArrowDown'))look.p-=dt;
      if(mouse.held&&mouse.held.type!=='crank'){if(mv.x<-.86)look.y+=dt;if(mv.x>.86)look.y-=dt}camera.position.set(0,1.6,0);camera.rotation.set(look.p,look.y,0,'YXZ')}camera.updateMatrixWorld();headPos.set(0,1.6,0);sky.stars.material.uniforms.px.value=innerHeight*renderer.getPixelRatio()}
  step(dt);renderer.render(scene,camera)}
S.look=look;S.frame=frame;S.loop=on=>renderer.setAnimationLoop(on?frame:null);
(async()=>{resize();try{await Promise.race([document.fonts.load('40px Marcellus'),new Promise(r=>setTimeout(r,2500))])}catch{}
  loadLevel(0,true);S.stage='chain';
  $('flat').disabled=false;const n=Math.min(LEVELS.length+(store.best>=LEVELS.length?1:0),(store.best||0)+1);if(n>1){$('charts').hidden=false;for(let i=0;i<n;i++){const b=document.createElement('button');b.textContent=i===LEVELS.length?'Free sky':i+1;b.setAttribute('aria-pressed',i===n-1);b.onclick=()=>{S.startAt=i;[...$('charts').querySelectorAll('button')].forEach(x=>x.setAttribute('aria-pressed',x===b))};$('charts').append(b)}S.startAt=n-1}
  let vr=false;try{vr=await navigator.xr?.isSessionSupported('immersive-vr')}catch{}$('vr').disabled=!vr;$('status').textContent=vr?'Hands or controllers, standing or seated.':'Open this page in the Quest 3 browser to play in VR.';
  S.loop(true);S.ready=true})();
