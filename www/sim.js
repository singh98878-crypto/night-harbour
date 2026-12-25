(function(root){
const LH={x:180,y:588},TURN=4.4,MAXLOST=3,HALF=0.08;
const TYPES={boat:{speed:52,dark:14,r:10},ferry:{speed:37,dark:19,r:13},swift:{speed:78,dark:11,r:9},drift:{speed:22,dark:0,r:10}};
const RAW={west:[[18,190],[92,232],[196,282],[268,388],[292,490],[272,566]],north:[[108,62],[120,170],[72,300],[92,420],[180,505],[272,566]],
east:[[342,170],[268,196],[182,250],[138,352],[190,452],[272,566]],cove:[[342,330],[262,352],[186,408],[196,488],[272,566]],reef:[[18,390],[84,378],[168,420],[232,492],[272,566]]};
function spline(p){const o=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;for(let j=0;j<20;j++){const t=j/20,t2=t*t,t3=t2*t;o.push([0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(3*b[k]-a[k]-3*c[k]+d[k])*t3)))}}
o.push(p[p.length-1]);const len=[0];for(let i=1;i<o.length;i++)len.push(len[i-1]+Math.hypot(o[i][0]-o[i-1][0],o[i][1]-o[i-1][1]));return{pts:o,len,total:len[len.length-1]}}
const ROUTES={};for(const k in RAW)ROUTES[k]=spline(RAW[k]);
function at(r,s){const L=r.len;s=Math.max(0,Math.min(r.total,s));let i=1;while(i<L.length-1&&L[i]<s)i++;const a=r.pts[i-1],b=r.pts[i],t=(s-L[i-1])/((L[i]-L[i-1])||1);return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,a:Math.atan2(b[1]-a[1],b[0]-a[0])}}
function rng(seed){let r=seed%2147483647||1;return()=>(r=(r*16807)%2147483647)/2147483647}
const angTo=(x,y)=>Math.atan2(y-LH.y,x-LH.x);
const lit=(g,ang,s)=>Math.abs(angTo(s.x,s.y)-ang)<g.half+Math.atan(9/Math.hypot(s.x-LH.x,s.y-LH.y));
/* level definitions: ship count, routes in play, ship mix, spacing (tuned by tools/tune.js) */
const DEFS=[
 {n:4,routes:['west','east'],mix:'b'},{n:5,routes:['west','east','north'],mix:'b'},{n:6,routes:['west','east','north','cove'],mix:'b'},
 {n:6,routes:['west','east','north','reef'],mix:'bbf',intro:'ferry'},{n:7,routes:['west','east','cove','reef'],mix:'bbf'},{n:8,routes:['west','east','north','cove','reef'],mix:'bbf'},
 {n:7,routes:['west','east','north','cove'],mix:'bbs',intro:'swift'},{n:8,routes:['west','north','cove','reef'],mix:'bsf'},{n:9,routes:['west','east','north','cove','reef'],mix:'bbsf'},
 {n:7,routes:['west','east','north','reef'],mix:'bbbd',intro:'drift'},{n:8,routes:['west','east','cove','reef'],mix:'bfbbd'},{n:9,routes:['west','east','north','cove','reef'],mix:'bsbd'},
 {n:10,routes:['west','east','north','cove','reef'],mix:'bfsb'},{n:10,routes:['west','east','north','cove','reef'],mix:'bsfd'},{n:12,routes:['west','east','north','cove','reef'],mix:'bbsfd'}];
const CODE={b:'boat',f:'ferry',s:'swift',d:'drift'};
function buildPlan(i,gap,seed){const d=DEFS[i],r=rng(seed||101+i*977),plan=[];let t=0,last='';const intro=d.intro;
 for(let k=0;k<d.n;k++){let route;do route=d.routes[(r()*d.routes.length)|0];while(route===last);last=route;
  let type=CODE[d.mix[k%d.mix.length]];if(intro&&k===1)type=intro;if(intro&&k===0)type='boat';
  plan.push([+t.toFixed(1),route,type]);t+=gap*(k===0?.8:.85+r()*.3)}return plan}
function newGame(plan,mods,endless){mods=mods||{};return{plan:plan.slice(),endless:endless?rng(endless):null,t:0,ang:-1.57,ships:[],next:0,saved:0,lost:0,maxLost:MAXLOST,over:null,events:[],started:false,id:0,
 half:HALF*(1+.12*(mods.beam||0)),turn:TURN*(1+.15*(mods.turn||0)),calm:1+.1*(mods.calm||0)}}
function step(g,dt,target){
 if(g.over)return;const d=target-g.ang;g.ang+=Math.max(-g.turn*dt,Math.min(g.turn*dt,d));if(g.started)g.t+=dt;
 if(g.endless&&g.next>=g.plan.length-1){const r=g.endless,k=g.plan.length,prev=g.plan[k-1],keys=Object.keys(ROUTES);let route;do route=keys[(r()*5)|0];while(route===prev[1]);
  const pool=k<6?['boat']:k<10?['boat','boat','ferry']:k<15?['boat','boat','ferry','swift']:['boat','boat','ferry','swift','drift'];
  g.plan.push([prev[0]+Math.max(5.2,9.5-k*.12),route,pool[(r()*pool.length)|0]])}
 const n=g.plan[g.next];
 if(n&&g.started&&!g.ships.length&&g.t<n[0]-1.5)g.t=n[0]-1.5;
 if(n&&g.t>=n[0]){const p=at(ROUTES[n[1]],0);if(!g.ships.some(s=>Math.hypot(s.x-p.x,s.y-p.y)<46)){g.ships.push({id:++g.id,route:n[1],type:n[2],s:0,x:p.x,y:p.y,a:p.a,dark:0,lit:false,age:0});g.next++;g.events.push({type:'spawn',ship:n[2]})}}
 for(const s of g.ships){const T=TYPES[s.type],was=s.lit;s.lit=lit(g,g.ang,s);s.age+=dt;if(s.lit&&!was){g.events.push({type:'lit'});g.started=true}
  const moves=s.type==='drift'?(!s.lit&&g.started&&s.age>1.5):s.lit;
  if(moves){s.s+=T.speed*dt;const p=at(ROUTES[s.route],s.s);s.x=p.x;s.y=p.y;s.a=p.a}
  s.moving=moves;
  if(T.dark){if(s.lit)s.dark=Math.max(0,s.dark-dt*2.5);else if(g.started)s.dark+=dt}}
 const gone=new Set();
 for(let i=0;i<g.ships.length;i++)for(let j=i+1;j<g.ships.length;j++){const a=g.ships[i],b=g.ships[j];if(!gone.has(a)&&!gone.has(b)&&Math.hypot(a.x-b.x,a.y-b.y)<TYPES[a.type].r+TYPES[b.type].r-1){gone.add(a);gone.add(b);g.lost+=2;g.events.push({type:'crash',x:(a.x+b.x)/2,y:(a.y+b.y)/2})}}
 for(const s of g.ships){if(gone.has(s))continue;if(s.s>=ROUTES[s.route].total){gone.add(s);g.saved++;g.events.push({type:'saved',x:s.x,y:s.y})}
  else if(TYPES[s.type].dark&&s.dark>=TYPES[s.type].dark*g.calm){gone.add(s);g.lost++;g.events.push({type:'taken',x:s.x,y:s.y})}}
 g.ships=g.ships.filter(s=>!gone.has(s));
 if(g.lost>=g.maxLost)g.over='lose';else if(!g.endless&&g.next>=g.plan.length&&!g.ships.length)g.over='win';
}
const api={LH,TYPES,ROUTES,DEFS,at,angTo,lit,buildPlan,newGame,step,rng};
if(typeof module!=='undefined')module.exports=api;else root.SIM=api;
})(this);
