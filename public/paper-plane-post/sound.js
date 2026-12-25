// All sound is made here: paper, air, chimes and a slow music box. No files.
let A=null,out,noise,windGain,next=0,bar=0;export let muted=false;
export function audioOn(){if(A){A.resume();return}try{A=new AudioContext()}catch{return}out=A.createDynamicsCompressor();out.connect(A.destination);noise=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const s=A.createBufferSource(),f=A.createBiquadFilter();windGain=A.createGain();s.buffer=noise;s.loop=true;f.type='lowpass';f.frequency.value=420;windGain.gain.value=.03;s.connect(f).connect(windGain).connect(out);s.start();next=A.currentTime+.5}
const hiss=(t,len,freq,q,v,to)=>{const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain();s.buffer=noise;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(freq,t);if(to)f.frequency.exponentialRampToValueAtTime(to,t+len);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+len*.2);g.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(f).connect(g).connect(out);s.start(t,Math.random());s.stop(t+len+.05)};
const bell=(t,hz,v,len=1.2)=>{for(const[m,k]of[[1,1],[3.01,.22],[5.4,.07]]){const o=A.createOscillator(),g=A.createGain();o.frequency.value=hz*m;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v*k,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len/m**.5);o.connect(g).connect(out);o.start(t);o.stop(t+len+.05)}};
const N=n=>261.63*2**(n/12);
export const sfx=(k,x=0)=>{if(!A)return;const t=A.currentTime;({
  rustle:()=>{for(let i=0;i<3;i++)hiss(t+i*.035,.05,2600+Math.random()*2600,1.2,.09)},crease:()=>{hiss(t,.16,1800,1,.2,5200);hiss(t+.13,.05,4200,2,.16)},tick:()=>hiss(t,.025,3600,4,.12),
  throw:()=>hiss(t,.5,500+x*160,1.1,.3,1900),chime:()=>[0,4,7,12,16].forEach((n,i)=>bell(t+i*.085,N(n+7),.13)),stamp:()=>bell(t,N(19+x*3),.09,.7),miss:()=>{bell(t,N(4),.05,.5);bell(t+.14,N(0),.05,.7)},thud:()=>hiss(t,.12,300,1,.35),wings:()=>{for(let i=0;i<4;i++)hiss(t+i*.13,.09,700,1.4,.08)},
  fanfare:()=>[0,4,7,12,7,12,16,19,24].forEach((n,i)=>bell(t+i*.14,N(n+5),.13,1.8))})[k]?.()};
const CH=[[0,4,7,11],[-3,0,4,7],[5,9,12,16],[-5,2,7,11]];
export function tune(air){if(!A)return;windGain.gain.setTargetAtTime(.025+air*.012,A.currentTime,.2);while(next<A.currentTime+.2){const c=CH[(bar>>3)%4],i=bar%8;if(i===0)bell(next,N(c[0]-12),.03,2.6);if(i%2===0||Math.random()<.35)if(Math.random()<.8)bell(next,N(c[Math.random()*4|0]+(Math.random()<.4?12:0)),.017+Math.random()*.012,1.6);next+=.36;bar++}}
