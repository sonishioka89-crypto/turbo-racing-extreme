(()=>{
"use strict";
const $=id=>document.getElementById(id),canvas=$("raceCanvas"),ctx=canvas.getContext("2d");
const tracks=[
{name:"CITY CIRCUIT",laps:3,rx:255,ry:185,road:55,ai:1.0},
{name:"DESERT RUN",laps:3,rx:255,ry:175,road:48,ai:1.17},
{name:"NIGHT STORM",laps:4,rx:245,ry:175,road:42,ai:1.3},
{name:"DEATH CURVE",laps:4,rx:250,ry:165,road:38,ai:1.45}
];
const defaults={cash:0,wins:0,levels:[1,1,1],unlocked:1,best:[null,null,null,null]};
let save={...defaults};
try{const v=JSON.parse(localStorage.getItem("turboExtremeSave")||"{}");save={...defaults,...v,levels:v.levels||defaults.levels,best:v.best||defaults.best}}catch{}
let selected=0,active=false,paused=false,raf=0,last=0,elapsed=0,player,ais=[],held={},nitro=100,offroad=0;
const persist=()=>{try{localStorage.setItem("turboExtremeSave",JSON.stringify(save))}catch{}};
const fmt=t=>{let m=Math.floor(t/60),s=(t%60).toFixed(2).padStart(5,"0");return m+":"+s};
const cost=i=>100*save.levels[i]*save.levels[i];
function toast(s){$("toast").textContent=s}
function garage(){
 $("money").textContent="₵ "+save.cash;$("wins").textContent=save.wins;$("carlevel").textContent=Math.max(...save.levels);
 $("best").textContent=save.best[selected]===null?"--":fmt(save.best[selected]);
 ["speed","accel","handling"].forEach((n,i)=>{let v=save.levels[i];$(n+"Stat").textContent=v+"/5";$(n+"Bar").style.width=(v*20)+"%";$("cost"+n[0].toUpperCase()+n.slice(1)).textContent=v>=5?"MAX":"₵"+cost(i)});
 document.querySelectorAll("[data-track]").forEach(b=>{let i=+b.dataset.track;b.disabled=i>=save.unlocked;b.classList.toggle("selected",i===selected)});
 $("unlockmsg").textContent="解放済み "+save.unlocked+"/4 コース。前のコースで3位以内に入ると次が解放！";
}
function upgrade(i){let c=cost(i);if(save.levels[i]>=5)return toast("この能力はMAX！");if(save.cash<c)return toast("賞金が足りない！レースで稼ごう");save.cash-=c;save.levels[i]++;persist();garage();toast("マシンを強化した！")}
["upSpeed","upAccel","upHandling"].forEach((id,i)=>$(id).addEventListener("click",()=>upgrade(i)));
document.querySelectorAll("[data-track]").forEach(b=>b.addEventListener("click",()=>{let i=+b.dataset.track;if(i<save.unlocked){selected=i;garage()}}));
function trackPoint(t){let tr=tracks[selected];return{x:360+tr.rx*Math.cos(t),y:270+tr.ry*Math.sin(t)}}
function progress(x,y){let tr=tracks[selected];return Math.atan2((y-270)/tr.ry,(x-360)/tr.rx)/(Math.PI*2)+1.25}
function start(){
 $("menu").classList.add("hidden");$("result").classList.add("hidden");$("game").classList.remove("hidden");
 active=true;paused=false;elapsed=0;nitro=100;offroad=0;held={};let tr=tracks[selected],p=trackPoint(1.25);
 player={x:p.x,y:p.y+20,angle:0,speed:0,lap:0,last:0,prog:0};
 ais=Array.from({length:5},(_,i)=>({x:0,y:0,angle:0,base:(.70+i*.14)*tr.ai,prog:-.08*i-.025,phase:i*.7}));
 ais.forEach((a,i)=>{let t=(a.prog-.25)*Math.PI*2;a.x=360+tr.rx*Math.cos(t);a.y=270+tr.ry*Math.sin(t)+((i%2)?13:-13)});
 $("trackName").textContent=tr.name;$("pause").textContent="Ⅱ PAUSE";last=performance.now();cancelAnimationFrame(raf);draw();raf=requestAnimationFrame(loop);
}
function pause(){if(!active)return;paused=!paused;$("pause").textContent=paused?"▶ RESUME":"Ⅱ PAUSE";if(!paused){last=performance.now();raf=requestAnimationFrame(loop)}else cancelAnimationFrame(raf)}
$("pause").onclick=pause;
const keys={ArrowUp:"gas",KeyW:"gas",ArrowDown:"brake",KeyS:"brake",ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",Space:"nitro"};
window.addEventListener("keydown",e=>{if(keys[e.code]){held[keys[e.code]]=true;e.preventDefault()}if(e.code==="Escape"&&active)pause()});
window.addEventListener("keyup",e=>{if(keys[e.code])held[keys[e.code]]=false});
["gas","brake","left","right","nitro"].forEach(k=>{let b=$(k);b.addEventListener("pointerdown",e=>{e.preventDefault();held[k]=true;b.setPointerCapture(e.pointerId)});["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>held[k]=false))});
function update(dt){
 if(!active||paused)return;elapsed+=dt;let tr=tracks[selected],accel=save.levels[1],top=3.3+save.levels[0]*.46,turn=.9+save.levels[2]*.19;
 if(held.gas)player.speed+=dt*(2+accel*.34);else player.speed-=dt*.45;
 if(held.brake)player.speed-=dt*5;
 let boost=held.nitro&&nitro>0&&player.speed>1;
 if(boost){player.speed+=dt*2.1;nitro=Math.max(0,nitro-dt*24)}else nitro=Math.min(100,nitro+dt*5);
 player.speed=Math.max(-.8,Math.min(top+(boost?1.3:0),player.speed));
 let steering=(held.right?1:0)-(held.left?1:0);player.angle+=steering*turn*dt*(.25+Math.abs(player.speed)/4)*(player.speed<0?-1:1);
 let oldx=player.x,oldy=player.y;player.x+=Math.cos(player.angle)*player.speed*48*dt;player.y+=Math.sin(player.angle)*player.speed*48*dt;
 let radial=Math.hypot((player.x-360)/tr.rx,(player.y-270)/tr.ry),onRoad=Math.abs(radial-1)<tr.road/((tr.rx+tr.ry)/2);
 if(!onRoad){player.speed*=Math.max(.90,1-dt*1.6);offroad+=dt}else offroad=0;
 if(offroad>1.4){player.x=oldx+(360-oldx)*dt*.2;player.y=oldy+(270-oldy)*dt*.2}
 ais.forEach(a=>{a.prog+=dt*(.075+a.base*.025)*(1+Math.sin(elapsed*.4+a.phase)*.025);let t=(a.prog-.25)*Math.PI*2;a.x=360+tr.rx*Math.cos(t);a.y=270+tr.ry*Math.sin(t)+Math.sin(t*2+a.phase)*9;a.angle=t+Math.PI/2});
 let pr=progress(player.x,player.y);if(pr<-.1)pr+=1;let delta=pr-player.last;if(delta<-.5)delta+=1;if(delta>.5)delta-=1;
 if(Math.abs(delta)<.15){player.prog+=delta;player.last=pr}
 if(player.prog>=player.lap+1){player.lap++;if(player.lap>=tr.laps){finish();return}}
 $("lap").textContent=Math.min(player.lap+1,tr.laps)+"/"+tr.laps;
 let order=[{prog:player.lap+player.prog%1,isPlayer:true},...ais.map(a=>({prog:a.prog}))].sort((a,b)=>b.prog-a.prog);
 $("position").textContent=(order.findIndex(a=>a.isPlayer)+1)+"/6";$("velocity").textContent=Math.round(Math.max(0,player.speed)*55);$("clock").textContent=fmt(elapsed);
 $("nitroText").textContent=Math.round(nitro)+"%";$("nitroBar").style.width=nitro+"%";
}
function draw(){
 let tr=tracks[selected];ctx.clearRect(0,0,720,540);
 ctx.fillStyle=selected===2?"#151c35":selected===1?"#89744c":"#285344";ctx.fillRect(0,0,720,540);
 ctx.strokeStyle=selected===2?"#25345c":"#38634d";ctx.lineWidth=2;
 for(let i=0;i<16;i++){ctx.beginPath();ctx.moveTo(i*53,0);ctx.lineTo(i*53-80,540);ctx.stroke()}
 ctx.fillStyle="#59636a";ctx.beginPath();ctx.ellipse(360,270,tr.rx+tr.road/2,tr.ry+tr.road/2,0,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.ellipse(360,270,tr.rx-tr.road/2,tr.ry-tr.road/2,0,0,Math.PI*2);ctx.fillStyle="#285344";ctx.fill();
 ctx.strokeStyle="#d5d8d7";ctx.lineWidth=2;ctx.setLineDash([14,13]);ctx.beginPath();ctx.ellipse(360,270,tr.rx,tr.ry,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
 ctx.strokeStyle="#e3e7e9";ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(360,270,tr.rx+tr.road/2,tr.ry+tr.road/2,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(360,270,tr.rx-tr.road/2,tr.ry-tr.road/2,0,0,Math.PI*2);ctx.stroke();
 ctx.save();ctx.translate(360-tr.rx,270);ctx.fillStyle="white";for(let i=0;i<8;i++)ctx.fillRect(-5,-tr.road/2+i*tr.road/8,10,tr.road/16);ctx.restore();
 function car(x,y,angle,color){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle="#101318";ctx.fillRect(-13,-9,8,5);ctx.fillRect(7,-9,8,5);ctx.fillRect(-13,5,8,5);ctx.fillRect(7,5,8,5);ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-16,-7,32,14,5);ctx.fill();ctx.fillStyle="#a7d8e8";ctx.fillRect(-5,-5,12,10);ctx.fillStyle="#fff";ctx.fillRect(11,-4,3,3);ctx.fillRect(11,1,3,3);ctx.restore()}
 ais.forEach((a,i)=>car(a.x,a.y,a.angle,["#e54d4d","#e7b542","#9b76db","#e6e6e6","#43a8a0"][i]));car(player.x,player.y,player.angle,"#ff632e");
 ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(10,10,205,48);ctx.fillStyle="white";ctx.font="bold 14px sans-serif";ctx.fillText("EXTREME CIRCUIT",20,30);ctx.font="12px sans-serif";ctx.fillText("Stay on track • Avoid rivals",20,47);
}
function finish(){
 active=false;cancelAnimationFrame(raf);let order=[{prog:player.lap+player.prog%1,isPlayer:true},...ais.map(a=>({prog:a.prog}))].sort((a,b)=>b.prog-a.prog);
 let pos=order.findIndex(a=>a.isPlayer)+1,reward=[500,300,180,100,50,25][pos-1]*(selected+1);
 if(pos<=3)save.unlocked=Math.max(save.unlocked,Math.min(4,selected+2));if(pos===1)save.wins++;
 if(save.best[selected]===null||elapsed<save.best[selected])save.best[selected]=elapsed;
 save.cash+=reward;persist();garage();$("game").classList.add("hidden");$("result").classList.remove("hidden");
 $("resultTitle").textContent=pos===1?"🏆 1ST PLACE!":pos<=3?"GREAT RACE!":"RACE FINISHED";
 $("resultDesc").textContent=pos<=3?"上位入賞！次のコースが解放されたかも！":"次こそ上位を狙おう。マシン強化も忘れずに！";
 $("finalPos").textContent=pos+"/6";$("finalTime").textContent=fmt(elapsed);$("reward").textContent="₵"+reward;
}
function loop(now){if(!active||paused)return;let dt=Math.min((now-last)/1000,.04);last=now;update(dt);draw();if(active)raf=requestAnimationFrame(loop)}
$("start").onclick=start;$("again").onclick=start;$("back").onclick=()=>{$("result").classList.add("hidden");$("menu").classList.remove("hidden");garage()};
let installPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("install").classList.add("show")});
$("install").addEventListener("click",async()=>{if(!installPrompt){toast("Safariでは共有メニューから「ホーム画面に追加」を選んでね");return}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("install").classList.remove("show")});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
garage();
})();