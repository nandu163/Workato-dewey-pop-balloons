// Most frequent terms on workato.com's homepage, counted Dec 2, 2026: [word, unused, spoken aliases]
const WORDS = [
["AI", "", ["a i"]],
["Agent", "", []],
["Platform", "", []],
["Integration", "", []],
["Data", "", []],
["Control", "", []],
["Enterprise", "", []],
["Orchestration", "", ["orchestrate"]],
["MCP", "", ["m c p", "model context protocol"]],
["Governance", "", ["govern"]],
["iPaaS", "", ["i pass", "eye pass", "i paas"]],
["Apps", "", ["app"]],
["Workflow", "", ["work flow"]],
["Execution", "", ["execute"]],
["Scale", "", []],
["API", "", ["a p i"]],
["Process", "", ["processes"]],
["Agentic", "", []],
["Connectivity", "", []],
["Automation", "", ["automate"]]
];
const $ = id => document.getElementById(id);
const COUNT = 10, COLORS = ["#5fd3d8"];
const clean = s => " "+String(s).toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
let balloons=[];
function newRound(){
  const pool=WORDS.slice().sort(()=>Math.random()-.5).slice(0,COUNT);
  balloons=pool.map((w,i)=>{
    const el=document.createElement("button"); el.className="balloon";
    el.style.left=(i%5)*20+10+(Math.random()*4-2)+"%";
    el.style.top=(i<5?4:52)+Math.random()*8+(i%2)*5+"%";
    el.style.animationDuration=3+Math.random()*2+"s"; el.style.animationDelay=-Math.random()*4+"s";
    el.innerHTML='<i><b></b><b></b><u></u></i><s></s><span></span>';
    el.style.setProperty("--c",COLORS[i%COLORS.length]); el.querySelector("span").textContent=w[0];
    const b={word:w[0],keys:[w[0],...(w[2]||[])],el,popped:false};
    el.onclick=()=>{pop(b); finish()}; return b;
  });
  $("sky").replaceChildren(...balloons.map(b=>b.el)); $("lines").replaceChildren(); youLine=null; said=""; score();
}
let fx;
function popSound(){
  try{
    fx=fx||new AudioContext(); fx.resume();
    const n=Math.floor(fx.sampleRate*.09), buf=fx.createBuffer(1,n,fx.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,4)*.6;
    const s=fx.createBufferSource(); s.buffer=buf; s.connect(fx.destination); s.start();
  }catch(e){}
}
function score(){
  const left=balloons.filter(b=>!b.popped).length;
  $("score").textContent=left ? "Popped "+(COUNT-left)+" of "+COUNT : "All popped! You win!";
}
function pop(b){
  if(b.popped) return false;
  b.popped=true; b.el.disabled=true;
  for(let i=0;i<10;i++){ const p=document.createElement("em"); p.style.setProperty("--a",i*36+"deg"); b.el.append(p); }
  b.el.classList.add("pop"); popSound(); score(); return true;
}
// Pops every balloon whose word (or spoken alias) appears in the transcript.
function hear(text){
  const t=clean(text);
  return balloons.filter(b=>b.keys.some(k=>{const c=clean(k).trimEnd(); return t.includes(c+" ")||t.includes(c+"s ")}) && pop(b)).length;
}
let youLine=null, ears;
function words(node,text){
  const keys=balloons.filter(b=>b.popped).flatMap(b=>b.keys).sort((a,b)=>b.length-a.length)
    .map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  if(!keys.length){ node.textContent=text; return; }
  const parts=text.split(new RegExp("\\b((?:"+keys.join("|")+")s?)\\b","i"));
  node.replaceChildren(...parts.map((p,i)=>{ if(!(i%2)) return document.createTextNode(p); const m=document.createElement("mark"); m.textContent=p; return m; }));
}
function line(who,text,el){
  if(!el){ el=document.createElement("div"); el.className=who==="Pop"?"pop-line":"you-line";
    const n=document.createElement("strong"); n.textContent=who; el.append(n,document.createElement("span")); $("lines").append(el); }
  words(el.lastChild,text); $("lines").scrollTop=$("lines").scrollHeight; return el;
}
// Live stream: show words as they are spoken and pop balloons mid-sentence.
let said="";
function onResult(m){
  if(m.type!=="Results") return;
  const t=m.channel.alternatives[0].transcript;
  const full=(said+" "+t).trim(); if(!full) return;
  const n=hear(full);
  youLine=line("You",full,youLine); youLine.classList.toggle("partial",!m.speech_final);
  if(m.is_final) said=full;
  if(m.speech_final){ youLine=null; said=""; }
  if(n) finish();
}
function listen(token){
  const q=new URLSearchParams({model:"nova-3",encoding:"linear16",sample_rate:"24000",interim_results:"true",endpointing:"300"});
  balloons.forEach(b=>q.append("keyterm",b.word));
  ears=new WebSocket("wss://api.deepgram.com/v1/listen?"+q,["bearer",token]);
  ears.onmessage=e=>onResult(JSON.parse(e.data));
}
function finish(){ if(balloons.every(b=>b.popped)) announce("You popped them all. You win!"); }
/* ---------- Deepgram Voice Agent ---------- */
let ws, ctx, stream, node, ping, playAt=0, playing=[], live=false;
const send = o => ws && ws.readyState===1 && ws.send(JSON.stringify(o));
const announce = message => live && send({type:"InjectAgentMessage", message});
const status = t => $("status").textContent=t;

function settings(){
  return {type:"Settings",
    audio:{input:{encoding:"linear16",sample_rate:24000},output:{encoding:"linear16",sample_rate:24000,container:"none"}},
    agent:{language:"en",
      listen:{provider:{type:"deepgram",model:"nova-3",keyterms:balloons.map(b=>b.word)}},
      think:{provider:{type:"open_ai",model:"gpt-4o-mini",temperature:0.7},
        prompt:"You are Pop, a cheerful host of a balloon popping word game. The player pops balloons by saying the words under them: "+balloons.map(b=>b.word).join(", ")+". The screen handles popping. Reply with at most four words of encouragement. Never say any of the balloon words yourself."},
      speak:{provider:{type:"deepgram",model:"aura-2-thalia-en"}},
      greeting:"Hi, I am Pop! Say a word to pop its balloon."
    }};
}
function play(buf){
  const pcm=new Int16Array(buf), a=ctx.createBuffer(1,pcm.length,24000), d=a.getChannelData(0);
  for(let i=0;i<pcm.length;i++) d[i]=pcm[i]/32768;
  const s=ctx.createBufferSource(); s.buffer=a; s.connect(ctx.destination);
  playAt=Math.max(playAt,ctx.currentTime); s.start(playAt); playAt+=a.duration;
  playing.push(s); s.onended=()=>playing=playing.filter(x=>x!==s);
}
function hush(){ playing.forEach(s=>s.stop()); playing=[]; playAt=0; }
async function mic(){
  const code=`class M extends AudioWorkletProcessor{constructor(){super();this.b=new Int16Array(1920);this.n=0}
  process(i){const c=i[0][0];if(c)for(const v of c){this.b[this.n++]=Math.max(-1,Math.min(1,v))*32767;if(this.n===1920){this.port.postMessage(this.b.slice().buffer);this.n=0}}return true}}
  registerProcessor("m",M)`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:"application/javascript"})));
  node=new AudioWorkletNode(ctx,"m");
  node.port.onmessage=e=>[ws,ears].forEach(s=>s&&s.readyState===1&&s.send(e.data));
  ctx.createMediaStreamSource(stream).connect(node); node.connect(ctx.destination);
}
function stop(msg){
  live=false; clearInterval(ping); if(ears){ears.onmessage=null;ears.close();ears=null} youLine=null; said=""; if(ws){ws.onclose=null;ws.close();ws=null}
  stream&&stream.getTracks().forEach(t=>t.stop()); ctx&&ctx.close(); ctx=stream=null; playing=[]; playAt=0;
  $("talk").textContent="Start voice host"; $("talk").disabled=false; status(msg||"Voice off. Tapping still works.");
}
async function start(){
  $("talk").disabled=true; status("Connecting…");
  try{
    ctx=new AudioContext({sampleRate:24000}); await ctx.resume();
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    const r=await fetch("/api/token",{method:"POST",headers:{"x-game-code":new URLSearchParams(location.search).get("code")||""}});
    if(!r.ok) throw new Error("token request failed ("+r.status+")");
    const {access_token}=await r.json();
    ws=new WebSocket("wss://agent.deepgram.com/v1/agent/converse",["bearer",access_token]);
    ws.binaryType="arraybuffer";
    listen(access_token);
    ws.onopen=()=>send(settings());
    ws.onclose=e=>stop("Voice disconnected ("+e.code+"). Tapping still works.");
    ws.onmessage=async e=>{
      if(typeof e.data!=="string") return play(e.data);
      const m=JSON.parse(e.data);
      if(m.type==="SettingsApplied"){ live=true; await mic(); ping=setInterval(()=>send({type:"KeepAlive"}),8000);
        $("talk").textContent="Stop voice host"; $("talk").disabled=false; status("Listening. Headphones help in a noisy room."); }
      else if(m.type==="UserStartedSpeaking") hush();
      else if(m.type==="ConversationText"){
        if(m.role!=="user") line("Pop",m.content);
        else if(!ears||ears.readyState!==1){ const n=hear(m.content); line("You",m.content); if(n) finish(); } // fallback if the live stream is down
      }
      else if(m.type==="Error") stop("Deepgram error: "+(m.description||m.code));
    };
  }catch(err){ stop("Could not start voice: "+err.message); }
}
$("talk").onclick=()=>{ fx=fx||new AudioContext(); fx.resume(); live?stop():start(); };
$("talk").onclick=()=>{ fx=fx||new AudioContext(); fx.resume(); live?stop():start(); };
$("fresh").onclick=()=>{ const was=live; if(was)stop(); newRound(); if(was)start(); };
newRound();
