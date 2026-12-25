// Shadow Lantern: rules with no graphics. Exact shadows, the little traveller who walks on them, and the levels.
// Stage space, in metres: the wall is z=0, +x is right, +y is up, +z comes out of the wall towards the player.

/* ── small vector and quaternion helpers ── */
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const qMul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const qAxis=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]};
export const qRot=(q,v)=>{const[x,y,z,w]=q,tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);return[v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx]};
export const euler=(x=0,y=0,z=0)=>qMul(qAxis(0,1,0,y),qMul(qAxis(1,0,0,x),qAxis(0,0,1,z)));
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

/* ── shapes: each is a list of convex pieces, each piece a list of corners ── */
export const box=(x0,x1,y0,y1,z0,z1)=>[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
const cyl=(r,h,n,ax)=>{const v=[];for(const s of[-h/2,h/2])for(let i=0;i<n;i++){const a=i/n*Math.PI*2,c=Math.cos(a)*r,d=Math.sin(a)*r;v.push(ax==='y'?[c,s,d]:[c,d,s])}return v};
export const SHAPES={
  plank:()=>[box(-.085,.085,-.009,.009,-.02,.02)],
  tray:()=>[box(-.032,.032,-.005,.005,-.032,.032),box(-.006,.006,-.05,-.005,-.006,.006)],
  // five steps; from the front a staircase, from the side a plain block
  stairs:()=>[0,1,2,3,4].map(i=>box(-.05+i*.02,-.03+i*.02+(i<4?.0005:0),-.035,-.035+(i+1)*.014,-.022,.022)),
  // a ring: flat on it is a halo, edge on it is a bar
  hoop:()=>{const p=[],n=20,R=.068,r=.055;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1.02)/n*Math.PI*2,v=[];for(const z of[-.009,.009])for(const[q,s]of[[a,R],[b,R],[b,r],[a,r]])v.push([Math.cos(q)*s,Math.sin(q)*s,z]);p.push(v)}return p},
  shard:(w=.06,t=.018,tilt=0)=>[box(-w/2,w/2,-t/2,t/2,-.012,.012).map(v=>qRot(qAxis(0,0,1,tilt),v))],
  disc:()=>[cyl(.026,.012,16,'z')],
  // a carved hand, for anyone playing without tracked hands
  hand:()=>[box(-.035,.035,-.05,.03,-.01,.01),...[-.029,-.0095,.01,.0295].map((x,i)=>box(x-.0075,x+.0075,.028,.028+[.05,.062,.058,.044][i],-.008,.008)),box(-.075,-.03,-.03,-.012,-.008,.008)]
};

/* ── shadows ── */
export function project(L,p){const d=L[2]-p[2],k=L[2]/d;return[L[0]+(p[0]-L[0])*k,L[1]+(p[1]-L[1])*k,d]}
export function hull(P){ // counter-clockwise; every point keeps the index of its corner in P
  const o=P.map((p,i)=>[p[0],p[1],p[2],i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),X=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),h=[];
  for(const pass of[o,o.slice().reverse()]){const s=h.length;for(const p of pass){while(h.length-s>=2&&X(h[h.length-2],h[h.length-1],p)<=1e-9)h.pop();h.push(p)}h.pop()}
  return h}
function column(poly,x){ // where a vertical line crosses a convex outline
  let lo=Infinity,hi=-Infinity,e=null;const n=poly.length;
  for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n];if((a[0]<x&&b[0]<x)||(a[0]>x&&b[0]>x))continue;
    const w=b[0]-a[0];if(Math.abs(w)<1e-7){for(const[p,u]of[[a,0],[b,1]]){if(p[1]<lo)lo=p[1];if(p[1]>hi){hi=p[1];e=[a,b,u]}}continue}
    const u=(x-a[0])/w,y=a[1]+(b[1]-a[1])*u;if(y<lo)lo=y;if(y>hi){hi=y;e=[a,b,u]}}
  return e?{lo,hi,e}:null}
export const inside=(poly,x,y)=>{const c=column(poly,x);return!!c&&y>=c.lo&&y<=c.hi};
/* where to put an object so the shadow of its centre lands at (x,y), enlarged k times */
export const aim=(L,x,y,k)=>[L[0]+(x-L[0])/k,L[1]+(y-L[1])/k,L[2]*(1-1/k)];

/* ── the traveller's limits ── */
export const T={H:.115,STEP:.045,HOP:.068,GAP:.075,DOWN:.05,SPEED:.17,LIFT:.1};
export const STAGE={w:1.12,h:.62};
export const REACH={x:.75,y0:-.75,y1:.45,z0:.12,z1:1.48};

export class World{
  constructor(level,{hands=false}={}){
    this.level=level;this.time=0;this.events=[];this.won=false;
    this.lamps=level.lamps.map(l=>({pos:[...l.pos],home:[...l.pos],move:l.move||null,cool:!!l.cool}));
    this.objects=(hands?level.objects:[...level.objects,...(level.stand_in||[])]).map((o,i)=>{const w={i,shape:o.shape,pieces:SHAPES[o.shape](...(o.args||[])),pos:[...(o.pos||[0,0,1])],q:[...(o.q||[0,0,0,1])],con:o.con||{type:'free'},hold:false};
      if(w.con.type==='rail'){w.t=o.t||0;w.pos=lerp3(w.con.a,w.con.b,w.t)}
      if(w.con.type==='spin'){w.a=o.a||0;w.q0=[...w.q];w.q=qMul(qAxis(...w.con.axis,w.a),w.q0)}
      w.home={pos:[...w.pos],q:[...w.q]};w.speed=0;return w});
    this.extra=[];                         // shadows of tracked hands: {pieces:[corners…],solid}
    this.ink=level.ink.map(r=>this.poly(r));
    this.eyes=(level.eyes||[]).map(e=>({...e,ok:false}));this.gate=level.gate?{...level.gate,open:0}:null;
    this.beams=level.beams||[];this.stops=level.stops;this.next=0;
    this.shadows=[];this.cast();
    const[x,y]=level.start;this.w={x,y,vy:0,mode:'stand',dir:1,on:null,safe:[x,y],hop:null,wait:0,walk:0,ghost:new Set(),t:0,moved:0};
  }
  poly(r){return Array.isArray(r[0])?r.map(p=>[...p]):[[r[0],r[3]??-.95],[r[1],r[3]??-.95],[r[1],r[2]],[r[0],r[2]]]}
  corner(o,v){const p=qRot(o.q,v);return[p[0]+o.pos[0],p[1]+o.pos[1],p[2]+o.pos[2]]}
  /* move things; every limit is applied here, so the picture and the rules always agree */
  setFree(o,pos,q){if(o.con.type!=='free')return;o.pos=[clamp(pos[0],-REACH.x,REACH.x),clamp(pos[1],REACH.y0,REACH.y1),clamp(pos[2],REACH.z0,REACH.z1)];if(q){const n=Math.hypot(...q)||1;o.q=q.map(v=>v/n)}}
  setRail(o,t){o.t=clamp(t,0,1);o.pos=lerp3(o.con.a,o.con.b,o.t)}
  setSpin(o,a){o.a=o.con.min===undefined?a:clamp(a,o.con.min,o.con.max);o.q=qMul(qAxis(...o.con.axis,o.a),o.q0)}
  setLamp(l,p){if(l.move)for(let i=0;i<3;i++)l.pos[i]=clamp(p[i],l.move[0][i],l.move[1][i])}

  cast(){ // every convex piece throws one convex shadow per lamp
    const S=this.shadows=[];
    this.lamps.forEach((l,li)=>{const L=l.pos,add=(P,key,o,pi,solid)=>{const near=L[2]-(o.pos?.07:.24);for(const p of P)if(p[2]>near||p[2]<-.02)return; // hands resting beside the lamp throw nothing
        const h=hull(P.map(p=>project(L,p)));if(h.length>2)S.push({poly:h,key,o,pi,li,solid,k:L[2]/(L[2]-P[0][2])})};
      this.objects.forEach(o=>o.pieces.forEach((v,pi)=>add(v.map(c=>this.corner(o,c)),`${li}/${o.i}/${pi}`,o,pi,true)));
      this.extra.forEach((x,xi)=>x.pieces.forEach((v,pi)=>add(v,`${li}/x${xi}/${pi}`,x,pi,!!x.solid)))});
  }
  /* solid spans on the vertical line at x, merged where they touch */
  spans(x,skip){
    const out=[];
    for(const p of this.ink){const c=column(p,x);if(c)out.push({lo:c.lo,hi:c.hi,ink:true,src:null})}
    if(this.gate&&x>=this.gate.x0&&x<=this.gate.x1){const g=this.gate,lo=g.y0+(g.y1-g.y0)*g.open;if(g.y1-lo>.01)out.push({lo,hi:g.y1,ink:true,gate:true,src:null})}
    for(const s of this.shadows){if(!s.solid||(skip&&skip.has(s.key)))continue;const c=column(s.poly,x);if(!c)continue;
      let parts=[[c.lo,c.hi]];for(const b of this.beams)if(x>b.x0&&x<b.x1)parts=parts.flatMap(([lo,hi])=>[[lo,Math.min(hi,b.y0)],[Math.max(lo,b.y1),hi]].filter(p=>p[1]-p[0]>.001));
      for(const[lo,hi]of parts)out.push({lo,hi,ink:false,src:hi===c.hi?{s,e:c.e}:{s,e:null}})}
    out.sort((a,b)=>a.lo-b.lo);const m=[];
    for(const s of out){const q=m[m.length-1];if(q&&s.lo<=q.hi+.004){if(s.hi>q.hi+(s.ink?-.003:0)){q.hi=Math.max(s.hi,q.hi);q.src=s.src;q.ink=s.ink}}else m.push({...s})}
    return m}
  /* a place to stand near height y at x, with room for the traveller's head */
  floor(x,y,down,up,skip){const S=this.spans(x,skip);let best=null;
    for(let i=0;i<S.length;i++){const h=S[i].hi;if(h<y-down||h>y+up)continue;if(S[i+1]&&S[i+1].lo-h<T.H)continue;if(!best||Math.abs(h-y)<Math.abs(best.hi-y))best=S[i]}
    return best}
  stand(x,f){const w=this.w;w.x=x;w.y=f.hi;w.vy=0;w.on=null;
    if(f.ink){if(this.floor(x-.03,w.y,.02,.02)?.ink&&this.floor(x+.03,w.y,.02,.02)?.ink)w.safe=[x,w.y]}
    else if(f.src?.e){const{s,e}=f.src,[a,b,u]=e,A=a[2],B=b[2];w.on={key:s.key,o:s.o,pi:s.pi,li:s.li,a:a[3],b:b[3],t:u*A/(u*A+(1-u)*B)}}}
  ride(){ // follow the exact 3D point whose shadow is underfoot
    const w=this.w,n=w.on;if(!n)return;const vs=n.o.pieces[n.pi];if(!vs?.[n.a]||!vs[n.b])return;
    const L=this.lamps[n.li].pos,p=lerp3(vs[n.a],vs[n.b],n.t),c=n.o.pos?this.corner(n.o,p):p;if(c[2]>L[2]-.07)return;
    const q=project(L,c),nx=clamp(q[0],-STAGE.w,STAGE.w);
    if(Math.hypot(q[0]-w.x,q[1]-w.y)>.5)return;             // yanked away: let the traveller fall instead
    const hit=this.spans(nx).some(s=>s.ink&&s.lo<q[1]+T.H&&s.hi>q[1]+T.STEP);
    w.moved=Math.hypot(nx-w.x,q[1]-w.y);if(!hit){w.x=nx;w.y=q[1]}else w.y=Math.max(w.y-.02,Math.min(w.y,q[1]))}

  update(dt){this.time+=dt;this.pace(dt);this.cast();this.watch(dt);let n=Math.max(1,Math.ceil(dt/.012));this.w.moved=0;if(this.w.mode!=='hop'&&this.w.mode!=='fall')this.ride();for(let i=0;i<n;i++)this.step(dt/n)}
  pace(dt){ // how fast each object's shadow is moving, so the traveller only steps onto a steady one
    const L=this.lamps[0].pos;for(const o of this.objects){const n=o.pieces.length-1,q=[this.corner(o,o.pieces[0][0]),this.corner(o,o.pieces[n][o.pieces[n].length-1])].map(p=>project(L,p));
      const v=o.last?Math.max(...q.map((p,i)=>Math.hypot(p[0]-o.last[i][0],p[1]-o.last[i][1])))/Math.max(dt,1e-3):0;o.last=q;o.speed+=(v-o.speed)*Math.min(1,dt*(v>o.speed?40:9))}}
  steady(f){const o=f.src?.s?.o;return!o||o===this.w.on?.o||!(o.speed>.22)}
  watch(dt){
    for(const e of this.eyes){const pts=[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]],dark=([a,b])=>this.shadows.some(s=>s.solid&&inside(s.poly,e.x+a*e.r,e.y+b*e.r));
      const was=e.ok;e.ok=e.lit?!pts.some(dark):pts.every(dark);if(e.ok&&!was&&!e.lit)this.events.push('eye')}
    const g=this.gate;if(!g)return;const all=this.eyes.every(e=>e.ok),w=this.w,under=w.x>g.x0-.03&&w.x<g.x1+.03&&w.y<g.y1&&w.y>g.y0-.1;
    if(all&&g.open===0)this.events.push('gate');
    if(all||!under||g.open<.5)g.open=clamp(g.open+(all?dt*1.8:-dt*1.1),0,1)}
  step(dt){const w=this.w;w.t+=dt;w.walk=Math.max(0,w.walk-dt*6);if(this.won)return;
    if(w.mode==='poof'){if(w.t>.7){[w.x,w.y]=w.safe;w.vy=0;w.on=null;w.ghost.clear();this.mode('stand')}return}
    // shadows that sweep across the body: small ones lift, big ones pass behind
    for(const s of this.shadows){if(!s.solid)continue;const c=column(s.poly,w.x),over=c&&c.lo<w.y+T.H&&c.hi>w.y+.004;
      if(!over)w.ghost.delete(s.key);else if(c.hi>w.y+T.LIFT)w.ghost.add(s.key)}
    if(w.mode==='hop'){const h=w.hop;h.t+=dt/h.d;const t=Math.min(1,h.t);w.x=h.x0+(h.x1-h.x0)*t;w.y=h.y0+(h.y1-h.y0)*t+Math.sin(t*Math.PI)*.035;
      if(t>=1){const f=this.floor(w.x,h.y1,.07,.07,w.ghost);if(f){this.stand(w.x,f);this.mode('stand');this.events.push('land')}else this.mode('fall')}return}
    if(w.mode==='fall'){w.vy=Math.max(-.95,w.vy-1.9*dt);const y0=w.y,y1=w.y+w.vy*dt,f=this.floor(w.x,y0,y0-y1+.002,.012,w.ghost);
      if(f&&w.vy<=0){this.stand(w.x,f);this.mode('stand');this.events.push('land')}else w.y=y1;
      if(w.y<-STAGE.h-.12){this.mode('poof');this.events.push('poof')}this.pick();return}
    const f=this.floor(w.x,w.y,.06,T.LIFT,w.ghost);
    if(!f){w.vy=0;w.on=null;this.mode('fall');this.events.push('fall');return}
    this.stand(w.x,f);this.pick();if(this.won)return;
    const goal=this.stops[this.next],dx=goal[0]-w.x;if(Math.abs(dx)<.012){w.wait+=dt;return}
    const d=Math.sign(dx);w.dir=d;const nx=w.x+d*T.SPEED*dt,a=this.floor(nx,w.y,T.DOWN,T.STEP,w.ghost),far=this.floor(nx+d*.012,w.y,T.DOWN+.02,T.STEP+.02,w.ghost);
    if(a&&far&&this.steady(a)){const slope=(a.hi-w.y)/(T.SPEED*dt),n=slope>1?w.x+d*T.SPEED*dt/Math.min(slope,3):nx,g=this.floor(n,w.y,T.DOWN,T.STEP,w.ghost)||a;
      w.moved=0;this.stand(g===a?nx:n,g);w.walk=1;w.wait=0;if(w.mode!=='walk')this.mode('walk');return}
    for(let g=.015;g<=T.GAP;g+=.01){const x=w.x+d*g,q=this.floor(x+d*.012,w.y,T.HOP,T.HOP,w.ghost);
      const wall=this.spans(x,w.ghost).some(s=>s.lo<w.y+T.H&&s.hi>w.y+T.HOP);if(wall)break;
      if(q){if(!this.steady(q))break;w.hop={x0:w.x,y0:w.y,x1:x+d*.012,y1:q.hi,t:0,d:.3};w.on=null;w.wait=0;this.mode('hop');this.events.push('hop');return}}
    if(w.mode!=='stand')this.mode('stand');w.wait+=dt}
  mode(m){this.w.mode=m;this.w.t=0}
  pick(){const w=this.w,g=this.stops[this.next];if(!g||Math.abs(g[0]-w.x)>.03||g[1]<w.y-.03||g[1]>w.y+T.H+.03)return;
    if(this.next===this.stops.length-1){if(w.mode==='fall')return;this.won=true;this.mode('win');this.events.push('win')}else{this.next++;this.events.push('ember')}}
}

/* ── levels ──
   ink: [left, right, top, bottom?] blocks painted on the wall. stops: lights the traveller walks to, in order; the last one is the door.
   solve: a worked answer, used by the tests to prove that the level can be finished. */
const L0=[0,-.4,1.7],lamp=[{pos:L0}],P2=Math.PI/2,rest=(x,y=-.52)=>[x,y,1.2];
const ray=(L,x,y,k0,k1)=>({type:'rail',a:aim(L,x,y,k0),b:aim(L,x,y,k1)});
const LB=[.34,-.22,1.7];                    // the one lamp spot that mends the broken bridge
const frag=(x,y,k,w,tilt=0)=>({shape:'shard',args:[w/k,.05/k,tilt],pos:aim(LB,x,y,k),con:{type:'fixed'}});
const L2=[{pos:[-.3,-.55,1.7]},{pos:[.3,-.3,1.7],cool:true}];
export const LEVELS=[
 {name:'The Gap',hint:'Hold the plank in the lamplight. Its shadow is a bridge.',lamps:lamp,start:[-.95,-.12],
  ink:[[-1.2,-.3,-.12],[.3,1.2,-.12]],stops:[[0,-.04],[.92,-.06]],
  objects:[{shape:'plank',pos:rest(.02),q:euler(0,.9,0)}],
  solve:[{o:0,x:0,y:-.15,k:4.2,q:euler()}]},
 {name:'Closer to the Flame',hint:'Slide the stairs along the wire. Near the lamp, shadows grow.',lamps:lamp,start:[-.95,-.3],
  ink:[[-1.2,-.2,-.3],[.24,1.2,.02]],stops:[[.35,.1],[.92,.08]],
  objects:[{shape:'stairs',con:ray(L0,.02,-.17,1.35,8),t:0}],
  solve:[{o:0,rail:4.4}]},
 {name:'Another Side',hint:'Turn the blocks. A shape has more than one shadow.',lamps:lamp,start:[-.98,-.3],
  ink:[[-1.2,-.58,-.3],[-.14,.14,.02,-.1],[.58,1.2,-.3]],stops:[[0,.1],[.95,-.24]],
  objects:[{shape:'stairs',pos:aim(L0,-.37,-.17,4.4),con:{type:'spin',axis:[0,1,0]},a:-P2*1.1},{shape:'stairs',pos:aim(L0,.37,-.17,4.4),con:{type:'spin',axis:[0,1,0]},a:P2*.9}],
  solve:[{o:0,spin:0},{o:1,spin:Math.PI}]},
 {name:'Lift',hint:'Slip the little table underfoot, then raise it slowly.',lamps:lamp,start:[-.95,-.4],
  ink:[[-1.2,-.35,-.4],[.45,1.2,.22]],stops:[[-.1,.2],[.92,.28]],
  objects:[{shape:'tray',pos:rest(0)}],
  solve:[{o:0,x:-.27,y:-.425,k:4.2,q:euler(),until:w=>w.w.on&&w.w.x>-.3},{o:0,x:-.12,y:.1,k:4.2,slow:1},{o:0,x:.32,y:.2,k:4.2,slow:1}]},
 {name:'The Watchful Eye',hint:'The eye holds the gate shut. Cover it with shadow.',lamps:lamp,start:[-.95,-.2],
  ink:[[-1.2,-.5,-.2],[0,1.2,-.2],[.3,.42,.62,.12]],gate:{x0:.33,x1:.39,y0:-.2,y1:.13},eyes:[{x:-.22,y:.34,r:.05}],stops:[[.14,-.1],[.92,-.14]],
  objects:[{shape:'plank',pos:rest(0),q:euler(0,.4,0)}],
  solve:[{o:0,x:-.25,y:-.23,k:4.2,q:euler(),until:w=>w.w.x>.1},{o:0,x:-.22,y:.34,k:6.5,q:euler()}]},
 {name:'Moonlight',hint:'No shadow survives in moonlight. Climb to the stone, then find a way down.',lamps:lamp,start:[-.95,-.3],
  ink:[[-1.2,-.52,-.3],[-.09,.09,.02,-.06],[.52,1.2,-.3]],beams:[{x0:-.1,x1:.1,y0:-1,y1:1}],stops:[[0,.1],[.92,-.24]],
  objects:[{shape:'stairs',pos:rest(0),q:euler(0,1.2,0)}],
  solve:[{o:0,x:-.31,y:-.165,k:4.4,q:euler(),until:w=>w.next===1&&w.w.x>-.04},{o:0,x:.31,y:-.165,k:4.4,q:euler(0,Math.PI,0)}]},
 {name:'Broken Bridge',hint:'The pieces will not move. The lamp will.',lamps:[{pos:[-.4,-.5,1.7],move:[[-.7,-.65,1.7],[.7,.1,1.7]]}],start:[-.95,-.22],
  ink:[[-1.2,-.62,-.22],[.62,1.2,.06]],stops:[[0,.02],[.92,.12]],
  objects:[frag(-.46,-.22,1.5,.3,.2),frag(-.16,-.14,2.7,.3,.26),frag(.14,-.06,1.7,.3,.24),frag(.44,.015,2.4,.32,.2)],
  solve:[{lamp:0,pos:LB}]},
 {name:'Two Flames',hint:'Two lamps, two shadows from one plank. Use both at once.',lamps:L2,start:[-.95,-.25],
  ink:[[-1.2,-.72,-.25],[-.18,1.2,-.25],[-.2,-.02,.62,.1]],gate:{x0:-.17,x1:-.09,y0:-.25,y1:.11},eyes:[{x:.75,y:.23,r:.035}],stops:[[.25,-.17],[.92,-.19]],
  objects:[{shape:'plank',pos:rest(.05,-.62)}],
  solve:[{o:0,l:1,x:-.45,y:-.275,k:3,q:euler()}]},
 {name:'Halo',hint:'Four eyes want the dark. The one in the middle wants the light.',lamps:lamp,start:[-.95,-.25],
  ink:[[-1.2,-.62,-.25],[-.12,1.2,-.25],[.5,.62,.62,.07]],gate:{x0:.53,x1:.59,y0:-.25,y1:.08},
  eyes:[[-.26,0],[.26,0],[0,.26],[0,-.26]].map(([a,b])=>({x:.12+a*.98,y:.26+b*.98,r:.02})).concat({x:.12,y:.26,r:.05,lit:true}),stops:[[.38,-.17],[.92,-.19]],
  objects:[{shape:'hoop',pos:rest(0),q:euler(.6,.5,0)}],
  solve:[{o:0,x:-.37,y:-.29,k:4.2,q:euler(P2),until:w=>w.w.x>.3},{o:0,x:.12,y:.26,k:4.16,q:euler()}]},
 {name:'The Lighthouse',hint:'Everything you know. Bring the light home.',lamps:lamp,start:[-.98,-.42],final:true,
  ink:[[-1.2,-.64,-.42],[-.18,.16,-.1,-.2],[.6,1.2,.24],[.64,.76,.72,.53]],gate:{x0:.67,x1:.73,y0:.24,y1:.54},eyes:[{x:-.55,y:.36,r:.05}],stops:[[0,0],[.45,.3],[.95,.3]],
  objects:[{shape:'stairs',pos:rest(-.12),q:euler(0,1.2,0)},{shape:'tray',pos:rest(.12)}],
  solve:[{o:0,x:-.41,y:-.28,k:4.5,q:euler(),until:w=>w.next===1},{o:1,x:.24,y:-.125,k:4.2,q:euler(),until:w=>w.w.on&&w.w.x>.2},{o:1,x:.46,y:.215,k:4.2,slow:1,until:w=>w.w.x>.61},{o:0,x:-.55,y:.36,k:4.5}]},
 {name:'Your Own Hands',hint:'No tools tonight. Hold your hand in the light.',lamps:lamp,hands:true,start:[-.95,-.2],
  ink:[[-1.2,-.32,-.2],[.3,1.2,-.1]],stops:[[0,-.04],[.92,-.04]],objects:[],
  stand_in:[{shape:'hand',pos:rest(0)}],
  solve:[{o:0,x:-.09,y:-.27,k:4.4,q:qMul(euler(0,0,-P2+.22),euler(0,Math.PI,0))}]}
];
