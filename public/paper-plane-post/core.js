// The rules with no graphics: how a folded plane flies, the city's solid parts, the winds and every address.
// Metres and seconds. The player stands at 0,0,0 on the post office balcony and looks along -z.
export const G=9.81,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>mul(a,1/(len(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const at=(deg,d,y)=>{const a=deg*Math.PI/180;return[Math.sin(a)*d,y,-Math.cos(a)*d]};

/* A fold is {sharp 0..1, l -1..1, r -1..1}. sharp: blunt glider to needle dart. l and r: back edge of each wing, up is +. */
export const traits=f=>({cruise:lerp(5.6,11.5,f.sharp),ratio:lerp(10,6.5,f.sharp),climb:clamp(1+.42*(f.l+f.r)/2,.4,1.6),bank:clamp((f.r-f.l)*.5,-1,1)*lerp(1.05,.8,f.sharp)});
export const launch=(f,dir,handSpeed)=>mul(norm(dir),traits(f).cruise*clamp(.55+handSpeed*.2,.65,1.5));

/* Solid parts of the city. box: centre, half sizes, turn about y. post: upright cylinder. */
const box=(name,c,h,yaw=0)=>({k:'box',name,c,h,yaw}),post=(name,c,r,hh)=>({k:'post',name,c,r,hh}),rad=Math.PI/180;
export const SOLIDS=[
  box('office',[0,2,4.6],[3.4,3.2,2.2]),
  box('clock',at(50,14,3),[2.3,10,2.3],-50*rad),
  ...[[-3.7,0,2.3,9],[3.7,0,2.3,9],[0,5.1,1.4,3.5],[0,-5.2,1.4,3.8]].map(([x,y,hx,hy])=>{const a=-58*rad,c=at(-58,17,1.4+y);return box('wall',[c[0]+Math.cos(a)*x,c[1],c[2]+Math.sin(a)*x],[hx,hy,.6],58*rad)}),
];
export const MILL={c:at(80,14,2.2),yaw:-80*rad,r:4.6,half:.38,speed:.62};
const wind=(c,r,hh,v)=>({c,r,hh,v});

/* The round. box: where the letterbox is. hint shows on the letter card, thanks after delivery. */
export const STOPS=[
 {who:'Mrs. Crumb',place:'the bakery',tint:0xf2784b,box:at(0,13,-.6),hint:'Pull a corner in to fold the nose, then throw it over.',thanks:'“My sister writes! She wants the bun recipe. She may not have it.”'},
 {who:'Captain Bell',place:'the lighthouse',tint:0xe0455a,box:at(24,35,1.2),wind:[wind(at(24,20,2),5.5,9,mul(at(24,1,0),-4.6))],hint:'The wind blows straight at you. Something sharp would cut through.',thanks:'“Twelve years I have waited for this. It is a water bill.”'},
 {who:'Old Fleece',place:'the cloud pasture',tint:0x57a8d8,box:at(-30,24,10.5),wind:[wind(at(-30,12,4),5.5,12,[0,7,0])],hint:'Too high to throw. A wide, slow plane can ride the warm air.',thanks:'“The sheep have read it twice. They say thank you.”'},
 {who:'Miss Tock',place:'behind the clock tower',tint:0x8b6bd0,box:at(50,22,1),hint:'Bend one wing up and the other down, and it curls around corners.',thanks:'“Exactly on time. I should know.”'},
 {who:'The Twins',place:'through the keyhole',tint:0x3fae86,box:at(-58,27,1),hint:'One small gap in a very big wall.',thanks:'“It is for him.” “It is for her.”'},
 {who:'Miller Puff',place:'past the windmill',tint:0xe8a62c,box:at(80,21,1.6),mill:true,hint:'Watch the blades. Throw into the gap.',thanks:'“Not a scratch on it! The last one was confetti.”'},
 {who:'Madame Aria',place:'the opera balcony',tint:0xd9589c,box:at(-92,30,3),wind:[wind(at(-92,17,3),6,9,mul(at(-2,1,0),4.2))],hint:'A side wind will push it. Aim off, or bend a wing to lean on it.',thanks:'“A love letter! Unsigned! I shall sing about it for a month.”'},
 {who:'The Night Airship',place:'moving round the city',tint:0x4d74d9,box:at(8,21,7),orbit:{r:7.5,speed:.32},hint:'It will not wait. Throw to where it is going.',thanks:'“Caught it! Do that again. No, really, do that again.”'},
 {who:'Your own back door',place:'behind the post office',tint:0xc7773f,box:[0,1.2,10.5],hint:'Behind you, past the building. Send it out and let it come back round.',thanks:'“Return to sender. Oh. That is me.”'},
 {who:'The Moon',place:'up there',tint:0xf4dc8a,box:at(-8,37,15),wind:[wind(at(-8,10,3),5,11,[0,6,0]),wind(at(-8,20,8),5,12,[0,6,0]),wind(at(-8,30,12),5,12,[0,5,0])],hint:'Nobody has ever written to the Moon before.',thanks:'“Oh,” said the Moon. “For me?”'},
];
// the ground under each letterbox, and the mill's tower behind its blades
export const ISLES=STOPS.map((s,i)=>i===7||i===9?null:{c:[s.box[0],s.box[1]-1.3,s.box[2]],r:i===8?2:2.8});
for(const q of ISLES)if(q)SOLIDS.push(post('island',[q.c[0],q.c[1]-1,q.c[2]],q.r,1));
export const TOWER={c:at(80,15.4,-1),r:.95,hh:4.4};SOLIDS.push(post('mill',TOWER.c,TOWER.r,TOWER.hh));
export const boxAt=(s,t)=>{if(!s.orbit)return s.box;const a=t*s.orbit.speed;return[s.box[0]+Math.sin(a)*s.orbit.r,s.box[1]+Math.sin(a*2)*.7,s.box[2]+Math.cos(a)*s.orbit.r*.6]};
export function windAt(s,p){let w=[0,0,0];for(const z of s.wind||[]){const d=Math.hypot(p[0]-z.c[0],p[2]-z.c[2]);if(d>z.r||Math.abs(p[1]-z.c[1])>z.hh)continue;w=add(w,z.v,clamp((z.r-d)/1.1)*clamp((z.hh-Math.abs(p[1]-z.c[1]))/1.5))}return w}
const PAD=.12;
export function solidAt(p){for(const o of SOLIDS){const d=sub(p,o.c);if(o.k==='post'){if(Math.hypot(d[0],d[2])<o.r+PAD&&Math.abs(d[1])<o.hh+PAD)return o}else{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),x=d[0]*c-d[2]*s,z=d[0]*s+d[2]*c;if(Math.abs(x)<o.h[0]+PAD&&Math.abs(d[1])<o.h[1]+PAD&&Math.abs(z)<o.h[2]+PAD)return o}}return null}
export function millHit(p,t){const d=sub(p,MILL.c),c=Math.cos(MILL.yaw),s=Math.sin(MILL.yaw),x=d[0]*c-d[2]*s,z=d[0]*s+d[2]*c,r=Math.hypot(x,d[1]);if(Math.abs(z)>.2||r>MILL.r)return false;if(r<.5)return true;
  const a=Math.atan2(d[1],x)-t*MILL.speed,q=Math.PI/2,off=a-Math.round(a/q)*q;return Math.abs(Math.sin(off)*r)<MILL.half+.08}

export class Flight{
  constructor(stop,fold,pos,vel,time=0,pull=4.5){Object.assign(this,{pull,stop,fold,T:traits(fold),p:[...pos],v:[...vel],t:0,time,done:null,path:[[...pos]],stamps:[],near:99});this.u=[0,1,0];this.square()}
  square(){const f=norm(this.v);let u=sub(this.u,mul(f,dot(this.u,f)));if(len(u)<1e-3)u=[0,1,0];this.f=f;this.u=norm(u)}
  step(dt){const H=1/120;this.rest=(this.rest||0)+dt;while(this.rest>=H&&!this.done){this.rest-=H;this.tick(H)}}
  tick(h){const s=this.stop,T=this.T,air=windAt(s,this.p),va=sub(this.v,air),sp=len(va)||.01,f=mul(va,1/sp);
    // lift stands on the wings; it equals the plane's weight at cruise speed
    let u=sub(this.u,mul(f,dot(this.u,f)));u=norm(u);const right=cross(f,u),bank=Math.asin(clamp(-right[1],-1,1));
    if(u[1]>-.2){const w=clamp((T.bank-bank)*5,-4,4)*h;u=norm(add(u,right,w))}
    const lift=Math.min(G*T.climb*(sp/T.cruise)**2,G*2.3),drag=(lift*.6+G*(sp/T.cruise)**2*.4)/T.ratio;
    let a=add(add([0,-G,0],u,lift),f,-drag);
    const b=boxAt(s,this.time+this.t),to=sub(b,this.p),d=len(to);if(d<this.near){this.near=d;this.miss=to}
    this.v=add(this.v,a,h);
    if(d<this.pull&&dot(to,this.v)>0){const V=len(this.v),k=clamp(h*(d<2.5?7:3)),n=norm(add(mul(this.v,(1-k)/V),to,k/d));this.v=mul(n,V)}   // letterboxes pull their post in
    this.p=add(this.p,this.v,h);this.t+=h;this.u=u;this.square();this.speed=sp;this.bank=bank;
    if(Math.floor(this.t*20)>this.path.length-1)this.path.push([...this.p]);
    for(const[i,q]of(s.stamps||[]).entries())if(!this.stamps.includes(i)&&len(sub(q,this.p))<1.1)this.stamps.push(i);
    if(d<1.05)this.done='delivered';else{const o=solidAt(this.p);if(o)this.done='hit:'+o.name;else if(s.mill&&millHit(this.p,this.time+this.t))this.done='hit:blades';else if(this.p[1]<-13||this.t>16||len(this.p)>75)this.done='lost'}}
  fly(){while(!this.done)this.tick(1/120);return this}
}
