// The Orrery: charts and gear-train maths. No graphics here, so node can test it.
export const U=.004;                 // one tooth of radius = 4 mm
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const TOL=6;                  // degrees either side that count as lined up
export const PLANETS=[
  {id:'mercury',name:'Mercury',color:'#c9b6d9',note:523.25,sym:'☿'},
  {id:'venus',name:'Venus',color:'#fff3b8',note:440,sym:'♀'},
  {id:'earth',name:'Earth',color:'#58b8ff',note:349.23,sym:'⊕'},
  {id:'mars',name:'Mars',color:'#ff3d2e',note:293.66,sym:'♂'},
  {id:'jupiter',name:'Jupiter',color:'#ffae5c',note:220,sym:'♃'},
  {id:'saturn',name:'Saturn',color:'#e9dc9b',note:146.83,sym:'♄'}];
export const SIGNS=['Ram','Bull','Twins','Crab','Lion','Maiden','Scales','Scorpion','Archer','Sea-goat','Water-bearer','Fishes'];
export const wrap=d=>((d+180)%360+360)%360-180;      // degrees into -180..180
const off=(p,d,deg)=>({x:p.x+d*Math.cos(deg*DEG),y:p.y+d*Math.sin(deg*DEG)});

/* A gear is {id, n:[teeth on layer 0, teeth on layer 1]}. A peg may be:
   drive (turned by the crank), out:<planet index>, fixed:<teeth, already in place>, layer 1 (raised), clutch. */
const g=(...n)=>({n});
const L=[];
{ const D={x:78,y:-20},P=off(D,50,160),O=off(P,50,200);
  L.push({title:'The stopped clock',line:'One wheel is missing. Fit it, then turn the crank until Mercury stands under the Bull.',
    pegs:[{...D,drive:1,fixed:20},{...P},{...O,out:0,fixed:20}],rack:[g(24),g(30),g(16)],solution:{1:1},
    planets:{0:{from:10,to:1}},gain:1,
    hints:['The gap needs a wheel that touches both neighbours. Hold one over the peg: it shines green if it fits.','Turn the crank and watch the bead run round the star chart. It has to stop in its coloured ring.']});}
L.push({title:'Two ways round',halves:55,line:'Mercury and Venus must travel opposite ways. Join the two halves of the chart first.',
  pegs:[{x:80,y:0,drive:1,fixed:20},{x:48.14,y:38.3},{x:-1.86,y:38.3,out:0,fixed:20},{x:7.5,y:-33.8,out:1,fixed:20},{x:51.4,y:-33.5},{x:46.17,y:-12.31},{x:19.4,y:-4}],
  rack:[g(24),g(30),g(12),g(16)],solution:{1:1,5:3,6:2},planets:{0:{from:1,to:4},1:{from:8,to:5}},gain:1,
  hints:['Two wheels that touch always turn opposite ways. Count the wheels between the crank and each planet.','Venus needs two small wheels in a row, not one large one.']});
L.push({title:'Long year, short year',line:'Venus has six signs to travel and Earth only three. Give Venus twice the speed.',
  pegs:[{x:56,y:37,drive:1},{x:8,y:37,out:1},{x:14,y:-37,drive:1},{x:-34,y:-37,out:2}],
  rack:[g(12),g(36),g(16),g(32),g(24),g(24)],solution:{0:4,1:5,2:2,3:3},planets:{1:{from:5,to:11},2:{from:3,to:6}},gain:1,
  hints:['A small wheel driving a big one turns it slowly. Equal wheels keep the same speed. The numbers are the teeth.','Try 24 with 24 for Venus, and 16 driving 32 for Earth.']});
{ const D={x:62,y:0},E=off(D,48,-115),C=off(D,48,140),M=off(C,48,190);
  L.push({title:'Two floors',halves:-75,line:'Mars is slow: Earth covers three signs for each one of his. Wheels can ride on wheels.',
    pegs:[{...D,drive:1,fixed:18},{...E,out:2},{...C},{...M,out:3,layer:1}],
    rack:[g(30),g(30,24),g(24),g(30,12),g(36)],solution:{1:0,2:3,3:4},planets:{2:{from:6,to:0},3:{from:7,to:9}},gain:2,
    hints:['Mars sits on the upper floor. Only the small top wheel of a double gear can reach him.','The slowest pair is a small wheel driving a large one: the 30/12 double, then the 36.']});}
{ const D={x:46,y:0},H={x:-10,y:0},V=off(H,56,120),M=off(H,56,200),J=off(H,52,285);
  L.push({title:'Hold still',line:'Pull a coloured handle and its planet waits while the others move. One hand holds, one hand cranks.',
    pegs:[{...D,drive:1,fixed:20},{...H},{...V,out:1},{...M,out:3,fixed:20},{...J,out:4}],
    rack:[g(24),g(36),g(16),g(20),g(12)],solution:{1:1,2:3,4:2},planets:{1:{from:11,to:2},3:{from:9,to:10},4:{from:0,to:10}},clutch:[3,4],gain:1,
    hints:['The middle wheel must touch the crank wheel and all three planets. Then finish one planet at a time.','Bring Mars and Jupiter home first. Then hold one handle at a time and nudge Venus along.']});}
{ const T=4,r={0:1,1:12/16,2:12/20,3:12/22,4:12/26,5:12/32},planets={};for(const i in r)planets[i]={from:3-r[i]*60*T/30,to:3};
  L.push({title:'The grand line',halves:80,line:'Every planet under the Crab at once. The great wheel is too heavy for one hand.',
    pegs:[{x:59.4,y:-8.4,drive:1,fixed:12},{x:0,y:0},{x:0,y:60,out:0,fixed:12},{x:-49.03,y:41.14,out:1},{x:-67.74,y:5.93,out:2,fixed:20},{x:69.28,y:40,out:5,fixed:32},{x:47.74,y:-51.2,out:3},{x:-60.62,y:-42.44,out:4}],
    rack:[g(24),g(16),g(26),g(12),g(22),{n:[48],heavy:1}],solution:{1:5,3:1,6:4,7:2},planets,gain:1,
    hints:['Take the great wheel by both handles and lift it with two hands. It goes in the centre.','Each empty peg takes only one size: 16, 22 and 26. Then crank forward four turns.']});}
export const LEVELS=L;

const layersOf=(peg,gear)=>gear.n.map((n,i)=>[(peg.layer||0)+i,n]);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export class Train{
  constructor(level){this.L=level;this.reset()}
  reset(){this.on=this.L.pegs.map(p=>p.fixed?{n:[p.fixed],fixed:1}:null);this.angle=this.L.pegs.map(()=>0);
    this.held=new Set();this.planet={};for(const i in this.L.planets)this.planet[i]=this.L.planets[i].from*30;this.turned=0;this.solve()}
  /* 'ok' | 'overlap' | 'tall' | 'taken' | 'covered' */
  fits(k,gear){const p=this.L.pegs[k];if(this.on[k])return'taken';if(p.layer&&gear.n.length>1)return'tall';
    for(let j=0;j<this.on.length;j++){const o=this.on[j];if(!o)continue;const d=dist(p,this.L.pegs[j]);
      for(const [a,n] of layersOf(p,gear))for(const [b,m] of layersOf(this.L.pegs[j],o))if(a===b&&d<n+m-1.01)return'overlap'}
    return'ok'}
  touches(k,gear){let c=0;const p=this.L.pegs[k];this.on.forEach((o,j)=>{if(o&&j!==k&&this.link(p,gear,this.L.pegs[j],o))c++});return c}
  link(p,a,q,b){const d=dist(p,q);for(const [la,n] of layersOf(p,a))for(const [lb,m] of layersOf(q,b))if(la===lb&&Math.abs(d-n-m)<=1.01)return[n,m];return null}
  put(k,gear){if(this.fits(k,gear)!=='ok')return false;this.on[k]=gear;this.solve();return true}
  take(k){const o=this.on[k];if(!o||o.fixed)return null;this.on[k]=null;this.solve();return o}
  solve(){ // spread the crank's speed outward, and turn each wheel a hair so its teeth interlock
    const P=this.L.pegs,w=this.w=P.map(()=>0),seen=P.map(()=>0),q=[];this.jam=false;
    P.forEach((p,i)=>{if(p.drive&&this.on[i]){w[i]=1;seen[i]=1;q.push(i)}});
    while(q.length){const i=q.shift();for(let j=0;j<P.length;j++){if(j===i||!this.on[j])continue;const t=this.link(P[i],this.on[i],P[j],this.on[j]);if(!t)continue;
      const v=-w[i]*t[0]/t[1];if(seen[j]){if(Math.abs(v-w[j])>1e-6)this.jam=true;continue}
      w[j]=v;seen[j]=1;q.push(j);
      const a=Math.atan2(P[j].y-P[i].y,P[j].x-P[i].x),f=(a-this.angle[i])*t[0]/TAU,want=.5-f,now=(a+Math.PI-this.angle[j])*t[1]/TAU;
      let e=now-want;e-=Math.round(e);this.angle[j]+=e*TAU/t[1]}}}
  ratio(i){const k=this.L.pegs.findIndex(p=>p.out===+i);return k<0||!this.on[k]?0:this.w[k]}
  /* turn the crank by da radians; returns false if the train is jammed */
  turn(da){if(this.jam)return false;this.turned+=da/TAU;this.w.forEach((w,i)=>{if(this.on[i])this.angle[i]+=w*da});
    for(const i in this.planet)if(!this.held.has(+i))this.planet[i]+=this.ratio(i)*da/TAU*60*this.L.gain;return true}
  miss(i){return wrap(this.planet[i]-this.L.planets[i].to*30)}
  aligned(i){return Math.abs(this.miss(i))<=TOL}
  done(){return !this.jam&&Object.keys(this.planet).every(i=>this.aligned(i)&&this.ratio(i)!==0)}
}

/* Mean longitude of each planet as seen from the Sun, degrees (JPL approximate elements, centre equation to first orders). */
const EL=[[252.2503,149472.6741,.2056,77.4578],[181.9791,58517.8154,.0068,131.6025],[100.4646,35999.3724,.0167,102.9377],[355.4466,19140.3027,.0934,336.0563],[34.3964,3034.7461,.0484,14.7285],[49.9542,1222.4936,.0539,92.5989]];
export function longitude(i,ms){const T=(ms/864e5+2440587.5-2451545)/36525,[l,r,e,w]=EL[i],lon=l+r*T,M=(lon-w)*DEG;
  return ((lon+((2*e-e*e*e/4)*Math.sin(M)+1.25*e*e*Math.sin(2*M)+13/12*e*e*e*Math.sin(3*M))/DEG)%360+360)%360}
/* The sky is stretched so the twelve figures stand 30 degrees apart; planets use the same stretch. */
export function makeWarp(centres){return lon=>{for(let i=0;i<12;i++){const a=centres[i],b=centres[(i+1)%12],s=((b-a)%360+360)%360,d=((lon-a)%360+360)%360;if(d<s)return(i*30+d/s*30)%360}return 0}}
