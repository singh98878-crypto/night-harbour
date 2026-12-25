'use strict';
const S=SIM,W=360,H=640,LH=S.LH;
const cv=document.getElementById('c');let x=cv.getContext('2d');
let dpr=1,sc=1,ox=0,oy=0,time=0,ready=false;
const UPG={beam:{name:'Wider beam',desc:'Light covers more water',cost:[60,140,260]},turn:{name:'Faster lamp',desc:'The beam swings quicker',cost:[50,120,220]},calm:{name:'Brave crews',desc:'Ships last longer in the dark',cost:[70,160,300]}};
const SKINS=[{name:'Warm gold',c:'255,232,160',stars:0},{name:'Sea glass',c:'160,255,224',stars:12},{name:'Rose dusk',c:'255,186,196',stars:24},{name:'Moon white',c:'215,232,255',stars:36}];
const fresh=()=>({stars:[],coins:0,up:{beam:0,turn:0,calm:0},skin:0,best:0,mute:false,seen:{}});
let save=fresh();
let screen='menu',g=null,level=0,endless=false,paused=false,adOpen=false,platformPause=false,hidden=false,platformSound=true;
let target=-1.57,key=0,down=false,fx=[],hint='',hintT=0,buttons=[],result=null,card=null,endT=0,rewardFor=null,warned={};
/* ---------- platform ---------- */
const B=window.bridge;
const safe=f=>{try{return f()}catch(e){console.warn(e)}};
const msg=m=>safe(()=>B.platform.sendMessage(m));
function persist(){safe(()=>B.storage.set(['nh_save'],[JSON.stringify(save)]).catch(()=>{}))}
const canReward=()=>!!safe(()=>B.advertisement.isRewardedSupported);
function interstitial(){safe(()=>{if(B.advertisement.isInterstitialSupported)B.advertisement.showInterstitial()})}
function rewarded(fn){rewardFor={fn,done:false};safe(()=>B.advertisement.showRewarded())}
function hookAds(){
 B.advertisement.on(B.EVENT_NAME.INTERSTITIAL_STATE_CHANGED,s=>{adOpen=s==='opened';syncAudio()});
 B.advertisement.on(B.EVENT_NAME.REWARDED_STATE_CHANGED,s=>{if(s==='opened')adOpen=true;if(s==='rewarded'&&rewardFor&&!rewardFor.done){rewardFor.done=true;rewardFor.fn()}
  if(s==='closed'||s==='failed'){adOpen=false;if(s==='failed'&&rewardFor&&!rewardFor.done)say('No video available right now');rewardFor=null}syncAudio()});
 B.platform.on(B.EVENT_NAME.AUDIO_STATE_CHANGED,on=>{platformSound=!!on;syncAudio()});
 B.platform.on(B.EVENT_NAME.PAUSE_STATE_CHANGED,p=>{platformPause=!!p;if(p)autoPause();syncAudio()});
}
document.addEventListener('visibilitychange',()=>{hidden=document.hidden;if(hidden)autoPause();syncAudio()});
addEventListener('blur',()=>autoPause());
function autoPause(){if(screen==='game'&&!card)paused=true}
/* ---------- audio ---------- */
let AC=null,master=null,musicSrc=null;const buf={},raw={};
function unlock(){if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C({latencyHint:'balanced'});master=AC.createGain();master.connect(AC.destination);
  for(const k in raw)AC.decodeAudioData(raw[k].slice(0),b=>{buf[k]=b;if(k==='music')startMusic()},()=>{})}syncAudio()}
function startMusic(){if(musicSrc||!buf.music)return;musicSrc=AC.createBufferSource();musicSrc.buffer=buf.music;musicSrc.loop=true;const v=AC.createGain();v.gain.value=.45;musicSrc.connect(v).connect(master);musicSrc.start()}
function syncAudio(){if(!AC)return;const on=!save.mute&&platformSound&&!adOpen&&!platformPause&&!hidden;master.gain.value=on?1:0;
 if(on){if(AC.state!=='running')AC.resume().catch(()=>{})}else if(AC.state==='running')AC.suspend().catch(()=>{})}
const voices=[];
function sfx(n,vol){if(!AC||!buf[n]||AC.state!=='running')return;const t=AC.currentTime;
 if(voices.some(o=>o.n===n&&t-o.t<.08))return;
 while(voices.length>=2){const o=voices.shift();o.v.gain.setValueAtTime(o.v.gain.value,t);o.v.gain.linearRampToValueAtTime(0,t+.03);o.s.stop(t+.035)}
 const s=AC.createBufferSource();s.buffer=buf[n];const v=AC.createGain();v.gain.value=(vol||.6)*.48;s.connect(v).connect(master);
 const o={n,t,s,v};voices.push(o);s.onended=()=>{const i=voices.indexOf(o);if(i>=0)voices.splice(i,1)};s.start()}
/* ---------- flow ---------- */
function say(t){hint=t;hintT=time}
const totalStars=()=>save.stars.reduce((a,b)=>a+(b||0),0);
const unlocked=()=>{let i=0;while(i<LEVELS.length&&save.stars[i])i++;return Math.min(i,LEVELS.length-1)};
const INTRO={ferry:['Ferry','Big and slow, but its crew waits longer in the dark.'],swift:['Speedboat','Very fast, and quick to panic. Watch its path.'],drift:['Black sail','It sails in the DARK and stops in your light. Hold it back!']};
function startLevel(i,isEndless){endless=!!isEndless;level=i;const plan=endless?[[0,'west','boat'],[6,'east','boat']]:LEVELS[i];
 g=S.newGame(plan,save.up,endless?(Date.now()%100000)+7:0);screen='game';paused=false;fx=[];card=null;result=null;warned={};target=-1.57;
 const intro=!endless&&S.DEFS[i].intro;if(intro&&!save.seen[intro])card=intro;
 if(!endless&&i===0)say('Drag to aim the light at the ship');else say(endless?'How long can you keep the light?':'Night '+(i+1));
 msg('gameplay_started')}
function finish(){const win=g.over==='win',lost=g.lost;let stars=0,coins=g.saved*5;
 if(endless){const rec=g.saved>save.best;if(rec)save.best=g.saved;result={win:false,endless:true,rec,coins}}
 else{if(win){stars=Math.max(1,3-lost);coins+=stars*10;save.stars[level]=Math.max(save.stars[level]||0,stars)}result={win,stars,coins}}
 save.coins+=result.coins;persist();screen='result';endT=time;sfx(win?'win':'lose',.6);msg('gameplay_stopped')}
function leave(to){interstitial();screen=to}
function events(){for(const e of g.events){
 if(e.type==='lit'&&!endless&&level===0&&!warned.lit){warned.lit=1;say('Ships sail only while they are lit')}
 if(e.type==='spawn'){sfx('ship',.25);if(!endless&&level===0&&g.id===2)say('Left in the dark too long, something takes them');if(!endless&&level===0&&g.id===3)say('Never let two ships touch')}
 if(e.type==='saved'){sfx('home',.6);fx.push({x:e.x,y:e.y,t:0,s:'Home!',c:'#ffe29a'})}
 if(e.type==='crash'){sfx('crash',.6);fx.push({x:e.x,y:e.y,t:0,s:'Collision!',c:'#ff9a7a'})}
 if(e.type==='taken'){sfx('taken',.8);fx.push({x:e.x,y:e.y,t:0,s:'Taken!',c:'#7ff0d6'})}
 if((e.type==='crash'||e.type==='taken')&&navigator.vibrate&&!save.mute)safe(()=>navigator.vibrate(100))}
 g.events.length=0;
 for(const s of g.ships){const T=S.TYPES[s.type];if(T.dark&&s.dark>T.dark*g.calm*.7){if(!warned[s.id]){warned[s.id]=1;sfx('warn',.4)}}else if(s.dark<T.dark*.3)warned[s.id]=0}}
/* ---------- input ---------- */
const clampA=a=>Math.max(-3.05,Math.min(-.09,a));
function pos(e){return[(e.clientX*dpr-ox)/sc,(e.clientY*dpr-oy)/sc]}
function aim(e){const[px,py]=pos(e);target=clampA(S.angTo(px,Math.min(py,LH.y-4)))}
cv.addEventListener('pointerdown',e=>{if(!ready||adOpen)return;unlock();const[px,py]=pos(e);
 for(let i=buttons.length-1;i>=0;i--){const b=buttons[i];if(px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h){sfx('click',.5);b.fn();return}}
 if(screen==='game'&&!paused&&!card){down=true;safe(()=>cv.setPointerCapture(e.pointerId));aim(e)}});
cv.addEventListener('pointermove',e=>{if(screen==='game'&&!paused&&!card&&(down||e.pointerType==='mouse'))aim(e)});
addEventListener('pointerup',()=>{down=false;unlock()});addEventListener('pointercancel',()=>down=false);
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(!ready||adOpen)return;unlock();if(e.code==='ArrowLeft'||e.code==='KeyA')key=-1;if(e.code==='ArrowRight'||e.code==='KeyD')key=1;
 if(e.code==='KeyP'&&screen==='game')paused=!paused;
 if((e.code==='Space'||e.code==='Enter')&&!e.repeat){const b=buttons.find(b=>b.main);if(b){sfx('click',.5);b.fn()}}});
addEventListener('keyup',e=>{if(/Arrow|Key[AD]/.test(e.code))key=0});
/* ---------- drawing ---------- */
let bg=null;
function resize(){dpr=Math.min(1.5,devicePixelRatio||1);cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;sc=Math.min(cv.width/W,cv.height/H);ox=(cv.width-W*sc)/2;oy=(cv.height-H*sc)/2;bg=null}
addEventListener('resize',resize);resize();
function poly(p,f){x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fillStyle=f;x.fill()}
function circle(a,b,r,f){x.beginPath();x.arc(a,b,r,0,7);x.fillStyle=f;x.fill()}
function oval(a,b,rx,ry,f){x.beginPath();x.ellipse(a,b,rx,ry,0,0,7);x.fillStyle=f;x.fill()}
function lin(x0,y0,x1,y1,...c){const g=x.createLinearGradient(x0,y0,x1,y1);c.forEach((v,i)=>g.addColorStop(i/(c.length-1),v));return g}
const sprites={};
function glow(a,b,r,rgb,al){let c=sprites[rgb];if(!c){c=sprites[rgb]=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),gr=q.createRadialGradient(32,32,1,32,32,32);gr.addColorStop(0,`rgba(${rgb},1)`);gr.addColorStop(1,`rgba(${rgb},0)`);q.fillStyle=gr;q.fillRect(0,0,64,64)}
 const k=x.globalAlpha;x.globalAlpha=k*Math.max(0,Math.min(1,al));x.drawImage(c,a-r,b-r,r*2,r*2);x.globalAlpha=k}
function text(t,a,b,size,col,o){o=o||{};x.font=`${o.w||500} ${size}px NH,sans-serif`;x.textAlign=o.al||'center';x.textBaseline='alphabetic';
 const put=(s,a,b)=>{if(!o.flat){x.fillStyle='rgba(2,8,18,.6)';x.fillText(s,a,b+1.8)}x.fillStyle=col;x.fillText(s,a,b)};
 if(!o.max){put(t,a,b);return b}let line='';for(const w of t.split(' ')){const n=line?line+' '+w:w;if(x.measureText(n).width>o.max&&line){put(line,a,b);b+=size*1.3;line=w}else line=n}put(line,a,b);return b+size*1.3}
function rpath(a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function rrect(a,b,w,h,r,f){rpath(a,b,w,h,r);x.fillStyle=f;x.fill()}
function button(label,a,b,w,h,fn,o){o=o||{};
 rrect(a,b+3,w,h,13,o.off?'#111f33':o.main?'#a8742a':'#0c1c30');
 rrect(a,b,w,h,13,o.off?'#22344c':o.main?lin(0,b,0,b+h,'#ffe9a8','#ffc85c'):lin(0,b,0,b+h,'#2c5a80','#1c3c5a'));
 rpath(a+1.5,b+1.5,w-3,h-3,11.5);x.strokeStyle=o.main?'rgba(255,255,255,.55)':'rgba(170,215,255,.16)';x.lineWidth=1;x.stroke();
 text(label,a+w/2,b+h/2+(o.size||16)*.36,o.size||16,o.off?'#6c84a0':o.main?'#14243a':'#eaf4ff',{w:700,flat:true});if(!o.off)buttons.push({x:a,y:b,w,h,fn,main:o.main})}
function star(a,b,r,on){const p=[];for(let i=0;i<10;i++){const q=-1.571+i*.6283,m=i%2?r*.48:r;p.push([a+Math.cos(q)*m,b+Math.sin(q)*m])}if(on)glow(a,b,r*1.8,'255,210,110',.3);poly(p,on?lin(0,b-r,0,b+r,'#fff0b8','#f5b43c'):'#2c4565')}
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const rocks=[[30,112,22],[212,116,14],[320,98,26],[22,296,15],[338,436,18],[44,484,27],[232,208,9],[112,534,13]];
function island(a,b,r,i){
 glow(a,b+r*.3,r*2.3,'46,128,150',.28);oval(a,b+r*.42,r*1.3,r*.58,'#24465a');
 const p=[];for(let k=0;k<11;k++){const q=k/11*6.283,m=r*(.85+hash(i*13+k)*.35);p.push([a+Math.cos(q)*m*1.1,b+r*.2+Math.sin(q)*m*.5])}poly(p,lin(0,b-r*.3,0,b+r*.7,'#3a4c63','#141f31'));
 poly([[a-r*.8,b+r*.3],[a-r*.45,b-r*.45],[a-r*.05,b-r*.1],[a+r*.3,b-r*.75],[a+r*.85,b+r*.3],[a,b+r*.55]],'#25364c');
 poly([[a+r*.3,b-r*.75],[a+r*.85,b+r*.3],[a,b+r*.55],[a+r*.2,b]],'#121d2e');
 poly([[a-r*.45,b-r*.45],[a-r*.05,b-r*.1],[a-r*.4,b+r*.15]],'#3d5470');
 x.strokeStyle='rgba(190,220,255,.3)';x.lineWidth=1;x.beginPath();x.moveTo(a-r*.8,b+r*.3);x.lineTo(a-r*.45,b-r*.45);x.lineTo(a-r*.05,b-r*.1);x.lineTo(a+r*.3,b-r*.75);x.stroke();
 if(r>16)for(const[dx,dy,h]of[[-.35,-.15,.85],[-.65,.15,.6],[.0,.12,.55]]){const tx=a+dx*r,ty=b+dy*r,s=h*r;for(let k=0;k<3;k++)poly([[tx,ty-s+k*s*.24],[tx+s*(.2+k*.07),ty-s*.45+k*s*.24],[tx-s*(.2+k*.07),ty-s*.45+k*s*.24]],k%2?'#153b3c':'#1b4a48')}}
function buildBg(){const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const main=x.canvas,keep=x;x=c.getContext('2d');
 x.fillStyle=lin(0,oy,0,oy+H*sc,'#06122a','#0b2a4a','#10415a');x.fillRect(0,0,c.width,c.height);
 x.setTransform(sc,0,0,sc,ox,oy);const L=-ox/sc,R=W-L,T=-oy/sc,B=H-T;
 for(let i=0;i<46;i++){const a=L+hash(i)*(R-L),b=T+hash(i+99)*(B-T),r=30+hash(i+7)*80;glow(a,b,r,i%2?'30,104,138':'2,8,24',i%2?.16:.34)}
 glow(64,-10,230,'150,190,255',.2);
 rocks.forEach((r,i)=>island(r[0],r[1],r[2],i));
 if(R-L>W+80)for(let i=0;i<14;i++){const left=i%2,a=left?L+hash(i+40)*(-L-50):W+50+hash(i+60)*(R-W-60);island(a,T+40+hash(i+80)*(B-T-90),12+hash(i+3)*22,i+20)}
 x.setTransform(1,0,0,1,0,0);const rr=Math.hypot(c.width,c.height)/2,vg=x.createRadialGradient(c.width/2,c.height/2,rr*.45,c.width/2,c.height/2,rr);vg.addColorStop(0,'rgba(0,4,14,0)');vg.addColorStop(1,'rgba(0,4,14,.55)');x.fillStyle=vg;x.fillRect(0,0,c.width,c.height);x=keep;return c}
function background(){if(!bg)bg=buildBg();x.setTransform(1,0,0,1,0,0);x.drawImage(bg,0,0);
 x.setTransform(sc,0,0,sc,ox,oy);const L=-ox/sc,R=W-L,T=-oy/sc,B=H-T,WD=R-L,HT=B-T;x.lineCap='round';
 const n=Math.min(170,Math.ceil(WD*HT/3000));
 for(let i=0;i<n;i++){const px=L+(((hash(i)*WD+time*(3+hash(i+5)*5))%WD)+WD)%WD,py=T+hash(i+31)*HT,a=Math.sin(time*1.4+i*2.1);if(a<0)continue;const l=6+hash(i+9)*11;
  x.strokeStyle=`rgba(150,210,240,${.17*a})`;x.lineWidth=1.3;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+l/2,py-2.6,px+l,py);x.stroke()}
 for(let i=0;i<34;i++){const d=hash(i+200),px=64+(hash(i+300)-.5)*(16+d*70)+Math.sin(time*2+i)*3,py=4+d*190,a=Math.max(0,Math.sin(time*2.3+i*1.7));x.strokeStyle=`rgba(215,232,255,${.5*a*(1-d*.6)})`;x.lineWidth=1.2;x.beginPath();x.moveTo(px-3-a*3,py);x.lineTo(px+3+a*3,py);x.stroke()}
 rocks.forEach(([a,b,r],i)=>{for(let k=0;k<2;k++){const t=(time*.35+i*.3+k*.5)%1;x.strokeStyle=`rgba(200,235,255,${.3*(1-t)})`;x.lineWidth=1.5*(1-t)+.4;x.beginPath();x.ellipse(a,b+r*.42,r*(1.25+t*.55),r*(.56+t*.3),0,0,7);x.stroke()}})}
function fog(){const L=-ox/sc,WD=cv.width/sc+260;for(let i=0;i<3;i++){const px=L-130+((hash(i+500)*WD+time*(5+i*1.3))%WD),py=90+i*170+Math.sin(time*.3+i)*12;x.save();x.translate(px,py);x.scale(3.4,1);glow(0,0,34,'150,190,220',.055);x.restore()}}
function house(a,b,w,h,roof){x.fillStyle=lin(a-w,0,a+w,0,'#3a4d68','#1d2b40');x.fillRect(a-w/2,b,w,h);poly([[a-w/2-2.5,b+1],[a,b-h*.75],[a+w/2+2.5,b+1]],roof);
 glow(a,b+h*.5,11,'255,200,110',.45);x.fillStyle='#ffd77a';x.fillRect(a-w*.22,b+h*.3,w*.18,h*.34);x.fillRect(a+w*.08,b+h*.3,w*.18,h*.34)}
function lamp(a,b,rgb,ph){const k=.6+.4*Math.sin(time*2.4+ph);x.fillStyle='#182436';x.fillRect(a-1,b,2,9);glow(a,b,13,rgb,.55*k);circle(a,b,2.3,`rgb(${rgb})`)}
function harbour(){const R=(cv.width-ox)/sc,Bt=(cv.height-oy)/sc;
 for(let i=0;i<4;i++){x.strokeStyle=`rgba(255,200,110,${.22-i*.04})`;x.lineWidth=1.6;for(const a of[318,338,300]){const y=602+i*7;x.beginPath();x.moveTo(a-4+Math.sin(time*2+i+a)*3,y);x.lineTo(a+5+Math.sin(time*2.4+i)*3,y);x.stroke()}}
 poly([[298,Bt],[306,590],[338,566],[R,574],[R,Bt]],lin(0,566,0,640,'#24354c','#0e1828'));
 poly([[306,590],[338,566],[R,574],[R,580],[338,574],[310,594]],'#1d4444');
 x.fillStyle='#2b2019';for(let i=0;i<5;i++){x.fillRect(262+i*10,588,4,15);x.strokeStyle='rgba(180,225,255,.35)';x.lineWidth=1;x.beginPath();x.ellipse(264+i*10,603,4+Math.sin(time*2+i),1.6,0,0,7);x.stroke()}
 x.fillStyle=lin(0,582,0,592,'#96704a','#5a4130');x.fillRect(256,583,54,8);x.strokeStyle='rgba(20,12,6,.5)';for(let a=262;a<310;a+=6){x.beginPath();x.moveTo(a,583);x.lineTo(a,591);x.stroke()}
 house(318,570,15,13,'#8c3f3a');house(337,558,17,17,'#a8503f');house(354,566,13,12,'#6e4a6a');
 glow(272,572,46,'110,255,190',.24);lamp(258,572,'255,110,90',0);lamp(306,572,'120,255,180',2)}
function lighthouse(){const Bt=(cv.height-oy)/sc,c=SKINS[save.skin].c;
 oval(176,634,92,16,'rgba(24,70,90,.55)');
 poly([[92,Bt],[106,632],[126,620],[150,612],[180,609],[214,613],[234,624],[256,Bt]],lin(0,606,0,660,'#3a4c63','#111c2e'));
 poly([[126,620],[150,612],[180,609],[214,613],[234,624],[210,622],[180,619],[148,621]],'#245250');
 poly([[106,632],[126,620],[138,640],[112,Bt]],'#2d4058');poly([[234,624],[256,Bt],[214,Bt],[216,630]],'#0d1727');
 x.strokeStyle='rgba(200,235,255,.3)';x.lineWidth=1.2;x.beginPath();x.moveTo(94,638);x.quadraticCurveTo(180,650+Math.sin(time*2)*2,254,638);x.stroke();
 const body=(y0,y1,w0,w1,a,b)=>poly([[180-w0,y0],[180+w0,y0],[180+w1,y1],[180-w1,y1]],lin(180-w1,0,180+w1,0,a,a,b));
 body(596,616,9,12,'#f4efe4','#8f99ad');body(605,613,10,11.4,'#d5554a','#7a2c34');body(589,596,8,9,'#f4efe4','#8f99ad');
 rrect(177,609,6,8,3,'#3b2a22');x.fillStyle='#ffd77a';x.fillRect(178.6,599,2.8,3.6);
 x.fillStyle='#1c2b40';x.fillRect(168,586,24,4);x.strokeStyle='#8fa6c4';x.lineWidth=.8;for(let a=169;a<=191;a+=5.5){x.beginPath();x.moveTo(a,586);x.lineTo(a,582);x.stroke()}x.beginPath();x.moveTo(169,582);x.lineTo(191,582);x.stroke();
 x.fillStyle=`rgb(${c})`;x.fillRect(173,576,14,10);x.fillStyle='rgba(30,45,70,.8)';x.fillRect(177.5,576,1,10);x.fillRect(182,576,1,10);
 poly([[170,577],[180,567],[190,577]],lin(170,0,190,0,'#d5554a','#7a2c34'));circle(180,566,1.8,'#ffd97a');
 glow(180,581,40,c,.6);const k=.5+.5*Math.sin(time*3);x.save();x.translate(180,581);x.scale(1,.12);glow(0,0,26+k*14,c,.8);x.restore()}
function beam(a,half){const c=SKINS[save.skin].c;x.save();x.globalCompositeOperation='lighter';
 for(const[w,al]of[[half*1.5,.09],[half,.19],[half*.45,.16]]){const gr=x.createRadialGradient(LH.x,LH.y,10,LH.x,LH.y,660);gr.addColorStop(0,`rgba(${c},${al*2})`);gr.addColorStop(.5,`rgba(${c},${al})`);gr.addColorStop(1,`rgba(${c},${al*.45})`);
  x.beginPath();x.moveTo(LH.x,LH.y);x.arc(LH.x,LH.y,760,a-w,a+w);x.closePath();x.fillStyle=gr;x.fill()}
 for(let i=0;i<34;i++){const d=40+((hash(i+700)*620+time*(9+hash(i)*14))%620),q=a+(hash(i+800)-.5)*half*1.8+Math.sin(time+i)*.006,px=LH.x+Math.cos(q)*d,py=LH.y+Math.sin(q)*d,k=.5+.5*Math.sin(time*3+i);
  if(i%3){circle(px,py,.7+hash(i+2)*.9,`rgba(${c},${.55*k})`)}else{x.strokeStyle=`rgba(${c},${.6*k})`;x.lineWidth=1.2;x.beginPath();x.moveTo(px-4,py);x.lineTo(px+4,py);x.stroke()}}
 x.restore()}
function path(s){const r=S.ROUTES[s.route],drift=s.type==='drift';let k=0;for(let d=s.s+20;d<r.total-6;d+=13,k++){const p=S.at(r,d),on=s.moving||s.lit,pulse=on?(Math.sin(time*7-k*.8)+1)/2:0;
 if(on)glow(p.x,p.y,5+pulse*2,drift?'190,130,255':'255,215,130',.3);
 circle(p.x,p.y,on?1.8+pulse*.8:1.4,drift?(s.moving?'#d2a8ff':'rgba(196,140,255,.45)'):s.lit?'#ffe6a0':'rgba(170,210,245,.34)')}}
function creature(s,f){const k=(f-.3)/.7;if(k>.3){oval(s.x,s.y+8,26+k*8,15+k*5,`rgba(1,10,18,${.6*k})`);const blink=Math.sin(time*1.7+s.id*3)>.93?.2:1;
   for(const d of[-1,1]){glow(s.x+d*9,s.y+19,9,'110,255,200',.7*k);oval(s.x+d*9,s.y+19,2.8,2*blink,`rgba(190,255,225,${k})`)}}
 for(let i=0;i<6;i++){const side=i<3?-1:1,j=i%3,bx=s.x+side*(12+j*7),by=s.y+15-j*7,h=(24+j*7)*k+4;
  const c1=[bx+side*10,by-h*.45],c2=[bx-side*7+Math.sin(time*4+i)*6,by-h*.85],e=[bx-side*11*k+Math.sin(time*3+i*2)*5,by-h];
  let prev=[bx,by];for(let n=1;n<=12;n++){const t=n/12,u=1-t,p=[0,1].map(m=>u*u*u*[bx,by][m]+3*u*u*t*c1[m]+3*u*t*t*c2[m]+t*t*t*e[m]);
   x.strokeStyle=t<.5?'#14806f':'#2bbd9e';x.lineWidth=(1-t)*7*k+1.4;x.lineCap='round';x.beginPath();x.moveTo(...prev);x.lineTo(...p);x.stroke();if(n%3===0)circle(p[0]-side*1.5,p[1],1.3*(1-t)+.4,'rgba(200,255,235,.75)');prev=p}
  x.strokeStyle=`rgba(190,240,255,${.45*k})`;x.lineWidth=1;x.beginPath();x.ellipse(bx,by+1,6+Math.sin(time*4+i),2.2,0,0,7);x.stroke()}}
function shape(p,f,edge){poly(p,f);if(edge){x.strokeStyle=edge;x.lineWidth=1;x.stroke()}}
function boatShape(w,h,f,edge){x.beginPath();x.moveTo(w*1.05,0);x.quadraticCurveTo(w*.55,-h,0,-h);x.lineTo(-w*.85,-h*.85);x.quadraticCurveTo(-w,0,-w*.85,h*.85);x.lineTo(0,h);x.quadraticCurveTo(w*.55,h,w*1.05,0);x.closePath();x.fillStyle=f;x.fill();x.strokeStyle=edge;x.lineWidth=1.2;x.stroke()}
function wake(len,spread){for(const k of[-1,1]){x.strokeStyle=lin(-10,0,-len,0,'rgba(220,245,255,.6)','rgba(220,245,255,0)');x.lineWidth=2;x.beginPath();x.moveTo(-10,k*5);x.quadraticCurveTo(-len*.55,k*(spread*.6),-len,k*(spread+Math.sin(time*9)*2));x.stroke()}
 for(let i=0;i<6;i++){const t=(time*1.6+i/6)%1;circle(-13-t*len*.8,Math.sin(i*7+time*3)*4*t,2.2*(1-t)+.3,`rgba(225,245,255,${.55*(1-t)})`)}}
function hull(s){const l=s.lit,t=s.type,edge=l?'rgba(255,245,215,.85)':'rgba(140,170,215,.35)';
 if(s.moving)wake(t==='swift'?44:t==='ferry'?38:32,t==='swift'?14:11);
 if(t==='ferry'){boatShape(18,10.5,l?lin(0,-10,0,10,'#64a8e0','#2a5c96'):lin(0,-10,0,10,'#3b4a68','#222c42'),edge);
  rrect(-13,-7,21,14,3,l?'#f6f1e2':'#69718a');rrect(-9,-4.5,13,9,2,l?'#d9d2c0':'#545c74');x.fillStyle='#ffd77a';for(let i=0;i<4;i++){x.fillRect(-11+i*5,-6.3,2.6,2);x.fillRect(-11+i*5,4.3,2.6,2)}
  circle(-3,0,3.6,l?'#d5554a':'#5b3a48');circle(-3,0,1.8,'#141c2c');for(let i=0;i<4;i++){const k=(time*.7+i/4)%1;circle(-3-k*22,Math.sin(k*5+i)*3,2+k*5,`rgba(190,205,225,${.3*(1-k)})`)}}
 else if(t==='swift'){boatShape(15,6,l?lin(0,-6,0,6,'#ffe06a','#e59a1f'):lin(0,-6,0,6,'#75643f','#453a28'),edge);
  shape([[5,0],[-1,-3.6],[-5,-3],[-5,3],[-1,3.6]],l?'#2d4a6b':'#1b2940',l?'#bfe6ff':null);x.fillStyle=l?'#fff':'#998f7a';x.fillRect(-10,-1,6,2);circle(-13,0,2,'#3a4458')}
 else if(t==='drift'){boatShape(15,8,l?lin(0,-8,0,8,'#7c58b4','#432a6c'):lin(0,-8,0,8,'#38265a','#1b112e'),l?'rgba(230,205,255,.85)':'rgba(180,123,255,.55)');
  const f=Math.sin(time*4+s.id)*1.2;for(const d of[-1,1])shape([[6,d],[0,d*(13+f)],[-3,d*9],[-6,d*(12-f)],[-8,d*5],[-5,d]],'#0d0816','rgba(180,123,255,.5)');
  x.strokeStyle='#c9b4e8';x.lineWidth=1.2;x.beginPath();x.moveTo(-9,0);x.lineTo(9,0);x.stroke();glow(10,0,8,'190,130,255',.8);circle(10,0,2.2,'#e8d4ff')}
 else{boatShape(15,7.5,l?lin(0,-8,0,8,'#ee7a52','#a93a2c'):lin(0,-8,0,8,'#59455a','#30243a'),edge);
  shape([[10,0],[4,-4.6],[-10,-4.4],[-10,4.4],[4,4.6]],l?'#d9b37c':'#4c4a5c');x.strokeStyle='rgba(60,35,20,.35)';x.lineWidth=.7;for(const y of[-2,0,2]){x.beginPath();x.moveTo(-9,y);x.lineTo(8,y);x.stroke()}
  rrect(-9,-3.4,7,6.8,1.5,l?'#f6efdc':'#7a7f94');x.fillStyle='#ffd77a';x.fillRect(-4,-2,1.4,4);
  shape([[2,0],[1,-11],[-1,-7],[-2,0],[-1,7],[1,11]],l?'rgba(255,248,225,.95)':'rgba(130,140,165,.85)');circle(2,0,1.4,'#3a2a20')}}
function ship(s){const T=S.TYPES[s.type],f=T.dark?s.dark/(T.dark*g.calm):0,drift=s.type==='drift';
 if(f>.3)creature(s,f);
 const bob=Math.sin(time*2.6+s.id*2)*.7;
 oval(s.x,s.y+5,14,7,'rgba(0,8,20,.35)');
 if(s.lit)glow(s.x,s.y,28,drift?'200,150,255':'255,230,160',.38);else glow(s.x,s.y,21,drift?'180,123,255':'255,175,85',.38);
 x.save();x.translate(s.x,s.y+bob);x.rotate(s.a);x.scale(1.12,1.12);hull(s);x.restore();
 if(!s.lit&&!drift){const k=.7+.3*Math.sin(time*5+s.id);glow(s.x,s.y+bob-2,9,'255,185,90',.9*k);circle(s.x,s.y+bob-2,1.9,'#ffe2a8')}
 if(f>.05){const hot=f>.7,rad=T.r+13;x.lineCap='round';x.strokeStyle='rgba(8,24,40,.7)';x.lineWidth=4.5;x.beginPath();x.arc(s.x,s.y,rad,0,7);x.stroke();
  x.strokeStyle=hot?(Math.sin(time*12)>0?'#ff6b55':'#ffb08a'):'#5ff0cc';x.lineWidth=2.6;x.beginPath();x.arc(s.x,s.y,rad,-1.57,-1.57+6.283*f);x.stroke();
  if(hot){text('!',s.x,s.y-rad-4,17,'#ff8a70',{w:700})}}}
function burst(e){const kind=e.s==='Home!'?0:e.s==='Collision!'?1:2,t=e.t,a=Math.max(0,1-t/1.2);
 if(kind===0){for(let i=0;i<14;i++){const q=i/14*6.283,d=8+t*(34+hash(i)*30);star(e.x+Math.cos(q)*d,e.y+Math.sin(q)*d-t*14,3.4*a+.6,true)}}
 else{for(let i=0;i<26;i++){const q=hash(i)*6.283,v=20+hash(i+9)*55,px=e.x+Math.cos(q)*v*t,py=e.y+Math.sin(q)*v*t*.6-60*t*hash(i+4)+55*t*t;
   circle(px,py,(1.5+hash(i+2)*3)*a,kind===1?(i%3?'#ffb45c':'#fff0c0'):(i%3?'#8fe8d4':'#e8ffff'))}
  if(kind===1&&t<.35)glow(e.x,e.y,55,'255,170,80',.9*(1-t/.35))}}
function danger(){const a=g.ships;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){if(Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y)<52&&(a[i].moving||a[j].moving)){const k=.5+.5*Math.sin(time*14);for(const s of[a[i],a[j]])glow(s.x,s.y,30,'255,80,60',.35+.3*k);
 x.strokeStyle=`rgba(255,110,85,${.5+.5*k})`;x.lineWidth=2;x.setLineDash([4,4]);x.beginPath();x.moveTo(a[i].x,a[i].y);x.lineTo(a[j].x,a[j].y);x.stroke();x.setLineDash([])}}}
function soundButton(){button(save.mute?'Sound off':'Sound on',W-104,12,92,32,()=>{save.mute=!save.mute;syncAudio();persist()},{size:13})}
function shade(){x.fillStyle='rgba(4,11,22,.8)';x.fillRect(-ox/sc,-oy/sc,cv.width/sc,cv.height/sc)}
/* ---------- screens ---------- */
function drawGame(dt){const run=!paused&&!card&&!adOpen&&!platformPause&&!hidden;
 if(run&&screen==='game'){if(key)target=clampA(g.ang+key*.3);S.step(g,dt,target);events();if(g.over)finish()}
 beam(g.ang,g.half);g.ships.forEach(path);g.ships.forEach(ship);danger();lighthouse();fog();
 for(const f of fx){f.t+=dt;x.globalAlpha=Math.max(0,1-f.t/1.2);x.strokeStyle=f.c;x.lineWidth=3;x.beginPath();x.arc(f.x,f.y,8+f.t*46,0,7);x.stroke();burst(f);text(f.s,Math.max(40,Math.min(W-40,f.x)),f.y-20-f.t*18,16,f.c,{w:700});x.globalAlpha=1}fx=fx.filter(f=>f.t<1.2);
 if(screen!=='game')return;
 text(endless?`Saved ${g.saved}`:`Night ${level+1}`,14,28,17,'#ffe29a',{al:'left',w:700});
 if(!endless)text(`${g.plan.length-g.next+g.ships.length} ships left`,14,48,13,'#b9d2ea',{al:'left'});
 for(let i=0;i<g.maxLost;i++)circle(W/2-16+i*16,22,5,i<g.maxLost-g.lost?'#4fe0c0':'#2a3a50');
 button('Pause',W-82,10,70,32,()=>paused=true,{size:13});
 if(hint&&(time-hintT<4.5||!g.started))text(hint,W/2,72,16,'#fff',{max:W-40});
 if(card){shade();buttons=[];const[n,d]=INTRO[card];text('New ship: '+n,W/2,210,24,'#ffe29a',{w:700});x.save();x.translate(W/2,280);x.scale(2.6,2.6);x.rotate(-1.57);hull({type:card,lit:true});x.restore();
  text(d,W/2,350,16,'#fff',{max:280});button('Got it',100,430,160,48,()=>{save.seen[card]=1;card=null;persist()},{main:true})}
 else if(paused){shade();buttons=[];text('Paused',W/2,220,30,'#ffe29a',{w:700});button('Resume',80,270,200,48,()=>paused=false,{main:true});button('Restart',80,330,200,44,()=>{interstitial();startLevel(level,endless)});button('Menu',80,386,200,44,()=>{msg('gameplay_stopped');leave('menu')});soundButton()}}
function drawMenu(){beam(-1.57+Math.sin(time*.6)*.8,.08);lighthouse();fog();
 text('NIGHT',W/2,148,54,'#ffe29a',{w:700});text('HARBOUR',W/2,198,44,'#eaf4ff',{w:700});text('Ships sail only in your light',W/2,228,15,'#9fc2e4');
 const n=unlocked();button(`Play night ${n+1}`,70,262,220,56,()=>startLevel(n),{main:true,size:20});
 button('All nights',70,330,220,44,()=>screen='levels');button('Workshop',70,384,220,44,()=>screen='shop');
 const open=!!save.stars[4];button(open?`Endless night  (best ${save.best})`:'Endless: clear night 5',70,438,220,44,()=>startLevel(0,true),{off:!open,size:14});
 star(24,26,9,true);text(`${totalStars()} / ${LEVELS.length*3}`,40,31,15,'#eaf4ff',{al:'left'});soundButton()}
function drawLevels(){shade();text('All nights',W/2,60,28,'#ffe29a',{w:700});const n=unlocked();
 LEVELS.forEach((_,i)=>{const a=30+(i%3)*104,b=92+((i/3)|0)*86,off=i>n;button('',a,b,92,74,()=>startLevel(i),{off});text(String(i+1),a+46,b+36,24,off?'#6c84a0':'#eaf4ff',{w:700});for(let k=0;k<3;k++)star(a+26+k*20,b+57,8,k<(save.stars[i]||0))});
 button('Back',110,556,140,44,()=>screen='menu',{main:true})}
function drawShop(){shade();text('Workshop',W/2,50,28,'#ffe29a',{w:700});text(`${save.coins} coins`,W/2,74,15,'#9fc2e4');
 Object.keys(UPG).forEach((k,i)=>{const u=UPG[k],lv=save.up[k],b=92+i*92,cost=u.cost[lv];rrect(20,b,320,80,14,'#12263e');text(u.name,36,b+28,18,'#eaf4ff',{al:'left',w:700});text(u.desc,36,b+49,12,'#9fc2e4',{al:'left'});
  for(let j=0;j<3;j++)circle(40+j*15,b+66,4.5,j<lv?'#4fe0c0':'#2c4565');
  button(lv>=3?'Full':`${cost}`,248,b+20,76,40,()=>{save.coins-=cost;save.up[k]++;sfx('buy');persist()},{off:lv>=3||save.coins<cost,main:lv<3&&save.coins>=cost})});
 text('Lamp colour',W/2,392,17,'#eaf4ff',{w:700});const st=totalStars();
 SKINS.forEach((s,i)=>{const a=20+i*82,off=st<s.stars;button('',a,406,74,72,()=>{save.skin=i;persist()},{off});if(save.skin===i){x.strokeStyle='#ffd97a';x.lineWidth=2.5;x.strokeRect(a+4,410,66,64)}
  circle(a+37,432,13,off?'#3a4d68':`rgb(${s.c})`);text(off?`${s.stars} stars`:s.name,a+37,466,11,off?'#8aa2bd':'#eaf4ff')});
 button('Back',110,512,140,44,()=>screen='menu',{main:true})}
function drawResult(){drawGame(0);buttons=[];shade();const r=result,lock=time-endT<.7;
 text(r.endless?'The light went out':r.win?'Dawn! All quiet':'The night won',W/2,150,28,r.win?'#ffe29a':'#ff9a7a',{w:700});
 if(r.endless){text(`${g.saved} ships saved`,W/2,205,22,'#fff');text(r.rec?'New record!':`Best: ${save.best}`,W/2,235,16,'#7ff0d6')}
 else{if(r.win)for(let i=0;i<3;i++)star(W/2-52+i*52,205,i===1?26:21,i<r.stars);text(`${g.saved} ships brought home`,W/2,265,17,'#fff')}
 text(`+${r.coins} coins`,W/2,295,17,'#ffd97a',{w:700});if(lock)return;let y=322;
 if(canReward()){
  if(!r.win&&!r.continued&&!g.revived){button('Watch ad: one more life',60,y,240,48,()=>rewarded(()=>{g.revived=true;g.lost=g.maxLost-1;g.over=null;save.coins-=r.coins;persist();screen='game';paused=true;msg('gameplay_started');
     if(!g.endless&&g.next>=g.plan.length&&!g.ships.length){g.next--}}),{size:16});y+=60}
  else if(r.win&&!r.doubled&&r.coins){button(`Watch ad: +${r.coins} coins`,60,y,240,48,()=>rewarded(()=>{r.doubled=true;save.coins+=r.coins;r.coins*=2;persist()}),{size:16});y+=60}}
 if(r.win&&level<LEVELS.length-1){button('Next night',70,y,220,52,()=>{interstitial();startLevel(level+1)},{main:true,size:19});y+=62}
 else{button(r.win?'Play again':'Try again',70,y,220,52,()=>{interstitial();startLevel(level,endless)},{main:true,size:19});y+=62}
 button('Workshop',70,y,106,42,()=>leave('shop'),{size:14});button('Menu',184,y,106,42,()=>leave('menu'),{size:14})}
let last=0;
function frame(ms){const dt=Math.min(.05,(ms-last)/1000||0);last=ms;time+=dt;background();harbour();buttons=[];
 if(screen==='game')drawGame(dt);else if(screen==='result')drawResult();else if(screen==='menu')drawMenu();else{lighthouse();if(screen==='levels')drawLevels();else drawShop()}
 requestAnimationFrame(frame)}
/* ---------- boot ---------- */
async function boot(){
 let ok=false;try{await B.initialize();ok=true}catch(e){console.warn('bridge',e)}
 const bar=document.querySelector('#bar i'),files=['click','home','crash','taken','warn','ship','win','lose','buy','music'];let done=0;
 const tick=()=>{const p=Math.round(++done/(files.length+1)*100);bar.style.width=p+'%';if(ok)safe(()=>B.setGameLoadingProgress?B.setGameLoadingProgress(p):B.platform.setGameLoadingProgress(p))};
 await Promise.all([...files.map(f=>fetch(`audio/${f}.wav`).then(r=>r.arrayBuffer()).then(a=>raw[f]=a).catch(()=>{}).then(tick)),
  Promise.all([document.fonts.load('500 16px NH'),document.fonts.load('700 16px NH')]).catch(()=>{}).then(tick)]);
 if(ok){safe(hookAds);platformSound=safe(()=>B.platform.isAudioEnabled)!==false;
  try{const d=await B.storage.get(['nh_save']);let v=Array.isArray(d)?d[0]:d;if(typeof v==='string')v=JSON.parse(v);if(v&&typeof v==='object'){const f=fresh();save=Object.assign(f,v,{up:Object.assign(f.up,v.up),seen:v.seen||{}})}}catch(e){console.warn('load',e)}}
 await new Promise(r=>setTimeout(r,Math.max(0,(window.MIN_LOAD||0)-performance.now())));const L=document.getElementById('load');L.className='done';setTimeout(()=>L.remove(),400);ready=true;requestAnimationFrame(t=>{frame(t);if(ok)msg('game_ready')})}
boot();
