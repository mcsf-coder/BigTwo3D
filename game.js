const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
const cam = new THREE.PerspectiveCamera(46, innerWidth/innerHeight, 0.1, 100);
function updateCam(){
  const port = innerWidth < innerHeight;
  cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix();
  cam.position.set(0, port ? 10.8 : 8.5, port ? 11.4 : 9.5);
  cam.lookAt(0, 0, port ? 0.5 : 0.8);
  renderer.setSize(innerWidth, innerHeight);
}
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
updateCam();

const emoBar = document.createElement("div");
emoBar.style.cssText = "position:fixed;bottom:212px;left:0;right:0;display:flex;justify-content:center;gap:6px;z-index:15";
document.body.appendChild(emoBar);

const winBox = document.createElement("div");
winBox.style.cssText = "display:none;position:fixed;top:36%;left:50%;transform:translate(-50%,-50%);background:rgba(15,23,42,.92);color:#fde047;border:3px solid #facc15;border-radius:18px;padding:18px 26px;font:900 28px sans-serif;text-align:center;box-shadow:0 12px 35px rgba(0,0,0,.75);z-index:35;pointer-events:none";
document.body.appendChild(winBox);
let celebratedWin = -1;
const banner = document.createElement("div");
banner.style.cssText = "position:fixed;top:124px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.72);color:#fde047;padding:5px 12px;border-radius:99px;font:bold 13px sans-serif;border:1px solid #facc15;z-index:14;white-space:nowrap;pointer-events:none";
banner.textContent = "Connecting...";
document.body.appendChild(banner);

scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const spot = new THREE.DirectionalLight(0xfffbeb, 0.85); spot.position.set(4, 12, 6); scene.add(spot);

const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.7, 0.45, 48), new THREE.MeshLambertMaterial({color:0x78350f}));
rim.position.y = -0.25; scene.add(rim);
const felt = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.48, 48), new THREE.MeshLambertMaterial({color:0x065f46}));
felt.position.y = -0.24; scene.add(felt);

const RANKS = ["3","4","5","6","7","8","9","10","J","Q","K","A","2"];
const SPOKEN = ["Three","Four","Five","Six","Seven","Eight","Nine","Ten","Jack","Queen","King","Ace","Two"];
const SUITS = ["♦","♣","♥","♠"];
function cardLabel(id){ return RANKS[(id/4)|0] + SUITS[id%4]; }
function isRed(id){ return id%4===0 || id%4===2; }

let audioCtx = null;
function playCardSound(cards, isPass){
  try {
    if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if(audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = isPass ? "sine" : "triangle";
    osc.frequency.setValueAtTime(isPass ? 220 : 560, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isPass ? 130 : 140, audioCtx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + 0.15);
  } catch(e){}
  try {
    if("speechSynthesis" in window && cards && cards.length){
      speechSynthesis.cancel();
      const txt = isPass ? "Pass" : (cards.length===2 ? "Pair " : cards.length===3 ? "Triple " : "") + SPOKEN[(cards[cards.length-1]/4)|0];
      const u = new SpeechSynthesisUtterance(txt); u.rate = 1.1; speechSynthesis.speak(u);
    }
  } catch(e){}
}

function makeCardTex(id, highlight){
  const c = document.createElement("canvas"); c.width = 128; c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0,0,128,192);
  g.strokeStyle = highlight ? "#f59e0b" : "#94a3b8"; g.lineWidth = highlight ? 12 : 6; g.strokeRect(4,4,120,184);
  g.fillStyle = isRed(id) ? "#dc2626" : "#0f172a";
  g.font = "900 66px sans-serif"; g.textAlign = "center";
  g.fillText(RANKS[(id/4)|0], 64, 78);
  g.font = "68px sans-serif"; g.fillText(SUITS[id%4], 64, 158);
  return new THREE.CanvasTexture(c);
}

const cardGeo = new THREE.BoxGeometry(1.05, 0.025, 1.55);
let tableMeshes = [], renderedCount = 0;
function renderPile3D(pile){
  if(!pile || pile.length < renderedCount){ tableMeshes.forEach(m=>scene.remove(m)); tableMeshes = []; renderedCount = 0; }
  if(!pile || !pile.length) return;
  for(let pIdx = renderedCount; pIdx < pile.length; pIdx++){
    const entry = pile[pIdx], isLatest = (pIdx === pile.length - 1);
    const rx = Math.sin(pIdx*7.3)*1.35, rz = Math.cos(pIdx*5.1)*0.95, rRot = Math.sin(pIdx*3.7)*0.55;
    entry.cards.forEach((id, i)=>{
      const m = new THREE.Mesh(cardGeo, [
        new THREE.MeshBasicMaterial({color:0xe2e8f0}), new THREE.MeshBasicMaterial({color:0xe2e8f0}),
        new THREE.MeshLambertMaterial({map:makeCardTex(id, isLatest)}), new THREE.MeshBasicMaterial({color:0x1e3a8a}),
        new THREE.MeshBasicMaterial({color:0xe2e8f0}), new THREE.MeshBasicMaterial({color:0xe2e8f0})
      ]);
      const off = (i - (entry.cards.length-1)/2) * 0.72;
      m.position.set(rx + off*Math.cos(rRot), 0.02 + tableMeshes.length*0.008, rz - off*Math.sin(rRot));
      m.rotation.y = rRot + (Math.random()-0.5)*0.12;
      scene.add(m); tableMeshes.push(m);
    });
  }
  renderedCount = pile.length;
}

["😂","🔥","😱","😭","👏","💣"].forEach(em=>{
  const b = document.createElement("button"); b.textContent = em;
  b.style.cssText = "font-size:18px;padding:4px 8px;border-radius:99px;background:rgba(0,0,0,.6);border:1px solid #64748b";
  b.onclick = ()=>{ const s=mySeat>=0?mySeat:0; spawnEmoji(s, em); client.publish(TOPIC, JSON.stringify({type:"EMO", seat:s, em})); };
  emoBar.appendChild(b);
});

function spawnEmoji(seat, em){
  const el = document.createElement("div");
  el.textContent = `S${seat+1} ${em}`;
  el.style.cssText = "position:fixed;left:50%;top:42%;transform:translateX(-50%);font:bold 34px sans-serif;color:#fff;text-shadow:0 3px 8px #000;z-index:30;pointer-events:none;transition:transform 1.4s ease-out,opacity 1.4s";
  document.body.appendChild(el);
  requestAnimationFrame(()=>{ el.style.transform="translate(-50%,-115px) scale(1.25)"; el.style.opacity="0"; });
  setTimeout(()=>el.remove(), 1450);
}

function evalCombo(raw){
  if(!raw || !raw.length) return null;
  const cs = [...raw].sort((a,b)=>a-b), n = cs.length;
  const r = cs.map(c=>(c/4)|0), s = cs.map(c=>c%4);
  if(n===1) return {len:1, power:cs[0]};
  if(n===2 && r[0]===r[1]) return {len:2, power:cs[1]};
  if(n===3 && r[0]===r[2]) return {len:3, power:cs[2]};
  if(n===5){
    const flush = s.every(v=>v===s[0]);
    let straight = r.every((v,i)=>i===0 || v===r[i-1]+1) && r[4]<12;
    if(!straight && r.join(",")==="0,1,2,11,12") straight = true;
    if(straight && flush) return {len:5, rank:5, power:cs[4]};
    const cnt = {}; r.forEach(v=>cnt[v]=(cnt[v]||0)+1);
    const g = Object.entries(cnt).sort((a,b)=>b[1]-a[1] || b[0]-a[0]);
    if(g[0][1]===4) return {len:5, rank:4, power:+g[0][0]*4};
    if(g[0][1]===3 && g[1][1]===2) return {len:5, rank:3, power:+g[0][0]*4};
    if(flush) return {len:5, rank:2, power:cs[4]};
    if(straight) return {len:5, rank:1, power:cs[4]};
  }
  return null;
}

function canBeat(nextCards, prevCards){
  const nc = evalCombo(nextCards); if(!nc) return false;
  if(!prevCards || !prevCards.length) return true;
  const pc = evalCombo(prevCards);
  if(nc.len !== pc.len) return false;
  if(nc.len === 5 && nc.rank !== pc.rank) return nc.rank > pc.rank;
  return nc.power > pc.power;
}

const TOPIC = "mcsf-coder/bigtwo3d/async-table-v3";
const myId = localStorage.getItem("bt3d_id") || ("P" + Math.floor(1000 + Math.random()*9000));
localStorage.setItem("bt3d_id", myId);
let mySeat = -1, sel = new Set(), lastSoundKey = "", gotRetained = false;
let state = { seats:[null,null,null,null], scores:[0,0,0,0], hands:[[],[],[],[]], turn:0, lastCards:[], lastBy:-1, passes:0, winner:-1, pile:[], lastNote:"Tap Open Seat to join!" };

const client = mqtt.connect("wss://" + "broker." + "emqx" + ".io:8084/mqtt", {clientId: myId + "_" + Date.now()});
function pubState(){ client.publish(TOPIC, JSON.stringify({type:"STATE", state}), {retain:true}); }

function newDeal(){
  const deck = Array.from({length:52}, (_,i)=>i).sort(()=>Math.random()-0.5);
  state.hands = [0,1,2,3].map(i=>deck.slice(i*13, (i+1)*13).sort((a,b)=>a-b));
  state.turn = Math.max(0, state.hands.findIndex(h=>h.includes(0)));
  state.lastCards = []; state.lastBy = -1; state.passes = 0; state.winner = -1; state.pile = [];
  state.lastNote = `New Deal! Seat ${state.turn+1}'s turn`;
  sel.clear(); pubState();
}

function applyAction(seat, kind, cards){
  if(state.winner !== -1 || state.turn !== seat) return;
  if(kind === "PASS"){
    if(!state.lastCards.length) return;
    state.passes++;
    state.lastNote = `Seat ${seat+1} Passed`;
    if(state.passes >= 3){ state.lastCards = []; state.passes = 0; state.turn = state.lastBy; state.lastNote += ` • S${state.turn+1} free lead!`; }
    else state.turn = (state.turn + 1) % 4;
  } else if(kind === "PLAY"){
    if(!canBeat(cards, state.lastCards)) return;
    const sorted = [...cards].sort((a,b)=>a-b);
    state.hands[seat] = state.hands[seat].filter(c=>!sorted.includes(c));
    state.lastCards = sorted; state.lastBy = seat; state.passes = 0;
    state.pile.push({seat, cards:sorted});
    state.lastNote = `Seat ${seat+1}: ${sorted.map(cardLabel).join(" ")}`;
    if(state.hands[seat].length === 1){
      state.lastNote += " • ⚠️ LAST CARD (剩一張)!";
      try { if("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance("Last card!")); } catch(e){}
    }
    if(state.hands[seat].length === 0){
      state.winner = seat;
      if(!state.scores) state.scores = new Array(4).fill(0);
      let won = 0;
      for(let i=0;i<4;i++) if(i!==seat){
        const rem = state.hands[i].length;
        const mult = rem===13 ? 3 : rem>=10 ? 2 : 1;
        const pen = rem * mult;
        state.scores[i] -= pen; won += pen;
      }
      state.scores[seat] += won;
    }
    else state.turn = (state.turn + 1) % 4;
  }
  pubState();
}

function runBotIfNeeded(){
  const s = state.turn, occ = state.seats[s];
  if(state.winner !== -1 || !occ || !occ.startsWith("BOT")) return;
  setTimeout(()=>{
    if(state.turn !== s || state.winner !== -1) return;
    const h = state.hands[s];
    for(const c of h) if(canBeat([c], state.lastCards)){ applyAction(s, "PLAY", [c]); return; }
    for(let i=0;i<h.length-1;i++) if(((h[i]/4)|0)===((h[i+1]/4)|0) && canBeat([h[i],h[i+1]], state.lastCards)){ applyAction(s, "PLAY", [h[i],h[i+1]]); return; }
    applyAction(s, "PASS", []);
  }, 750);
}

function renderUI(){
  const seatsEl = document.getElementById("seats"); seatsEl.innerHTML = "";
  for(let i=0;i<4;i++){
    const occ = state.seats[i] || "Open";
    const d = document.createElement("div");
    d.className = "seat" + (state.turn===i?" turn":"") + (i===mySeat?" me":"");
    const sc = (state.scores||[0,0,0,0])[i]||0; d.innerHTML = `<b>S${i+1}: ${i===mySeat?"YOU":occ}</b><br>${state.hands[i]?.length||0}c • ⭐${sc}`;
    d.onclick = ()=>{ if(i===mySeat){ state.seats[i]=null; mySeat=-1; sel.clear(); pubState(); } else if(!state.seats[i]){ if(mySeat>=0) state.seats[mySeat]=null; state.seats[i]=myId; mySeat=i; if(!state.hands[0].length) newDeal(); else pubState(); } };
    seatsEl.appendChild(d);
  }
  const info = document.getElementById("info");
  if(state.winner !== -1){
    const wName = state.winner===mySeat ? "YOU" : (state.seats[state.winner] || `Seat ${state.winner+1}`);
    info.textContent = `🏆 Seat ${state.winner+1} Wins!`;
    winBox.innerHTML = `🎉👑 CONGRATS! 👑🎉<br><span style="font-size:34px;color:#fff">SEAT ${state.winner+1} (${wName})</span><br><span style="font-size:18px;color:#4ade80">WINS THE ROUND! 🔥👏</span>`;
    winBox.style.display = "block";
    if(celebratedWin !== state.pile.length){
      celebratedWin = state.pile.length;
      ["🎉","👑","🔥","👏","🥳"].forEach((em, idx)=>setTimeout(()=>spawnEmoji(state.winner, em), idx*220));
    }
  } else {
    winBox.style.display = "none";
    celebratedWin = -1;
    info.textContent = state.turn === mySeat ? `🟢 YOUR TURN (S${mySeat+1})!` : `⏳ Wait for S${state.turn+1} (${mySeat>=0?"You: S"+(mySeat+1):"Tap Open Seat"})`;
  }
  banner.textContent = state.lastNote || "Waiting for play...";

  const sk = state.pile.length + ":" + state.lastNote;
  if(sk !== lastSoundKey && state.lastNote && !state.lastNote.startsWith("New Deal")){
    lastSoundKey = sk;
    playCardSound(state.lastCards, state.lastNote.includes("Passed"));
  }

  renderPile3D(state.pile);
  const handEl = document.getElementById("hand"); handEl.innerHTML = "";
  const myHand = mySeat >= 0 ? (state.hands[mySeat] || []) : [];
  myHand.forEach(id=>{
    const c = document.createElement("div");
    c.className = "card" + (isRed(id)?" red":"") + (sel.has(id)?" sel":"");
    c.innerHTML = `<span>${cardLabel(id)}</span><span style="align-self:flex-end">${cardLabel(id)}</span>`;
    c.onclick = ()=>{ sel.has(id)?sel.delete(id):sel.add(id); renderUI(); };
    handEl.appendChild(c);
  });
}

client.on("connect", ()=>{
  client.subscribe(TOPIC);
  setTimeout(()=>{
    if(!gotRetained){
      state.seats[0] = myId; mySeat = 0; newDeal();
    } else if(mySeat === -1){
      const open = state.seats.findIndex(s=>!s);
      if(open !== -1){ state.seats[open] = myId; mySeat = open; pubState(); }
    }
  }, 1100);
});

client.on("message", (_, buf)=>{
  const msg = JSON.parse(buf.toString());
  if(msg.type === "STATE"){
    gotRetained = true; state = msg.state; mySeat = state.seats.indexOf(myId); renderUI();
    if(mySeat >= 0 && state.seats[state.turn]?.startsWith("BOT")) runBotIfNeeded();
  } else if(msg.type === "EMO"){ spawnEmoji(msg.seat, msg.em); }
});

document.getElementById("b-play").onclick = ()=>{ if(mySeat<0||!sel.size||state.turn!==mySeat) return; const cards=[...sel]; sel.clear(); applyAction(mySeat,"PLAY",cards); };
document.getElementById("b-pass").onclick = ()=>{ if(mySeat<0||state.turn!==mySeat) return; sel.clear(); applyAction(mySeat,"PASS",[]); };
document.getElementById("b-clear").onclick = ()=>{ sel.clear(); renderUI(); };
document.getElementById("b-bot").onclick = ()=>{ const open=state.seats.findIndex(s=>!s); if(open!==-1){ state.seats[open]="BOT"+(open+1); pubState(); } };
document.getElementById("b-new").onclick = newDeal;
const sbModal = document.createElement("div");
sbModal.style.cssText = "display:none;position:fixed;inset:18% 10%;background:rgba(15,23,42,.96);border:2px solid #facc15;border-radius:14px;padding:16px;color:#fff;z-index:40;text-align:center";
document.body.appendChild(sbModal);
function toggleScoreboard(){
  if(sbModal.style.display==="block"){ sbModal.style.display="none"; return; }
  const rows = [0,1,2,3].map(i=>({i, name: i===mySeat?"YOU":(state.seats[i]||"Open"), sc:(state.scores||[0,0,0,0])[i]||0})).sort((a,b)=>b.sc-a.sc);
  sbModal.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><b style="font-size:18px;color:#fde047">📊 SCOREBOARD</b><button onclick="this.parentElement.parentElement.style.display=\x27none\x27" style="background:#dc2626;border:none">X</button></div>` +
    rows.map((r,idx)=>`<div style="display:flex;justify-content:space-between;padding:8px 10px;border-bottom:1px solid #334155;font-size:16px"><span>${["🥇","🥈","🥉","4️⃣"][idx]} S${r.i+1} (${r.name})</span><b>⭐ ${r.sc} pts</b></div>`).join("");
  sbModal.style.display = "block";
}
const sbBtn = document.createElement("button");
sbBtn.textContent = "📊 Score";
sbBtn.style.cssText = "background:#0284c7;border-color:#7dd3fc;margin-left:4px";
sbBtn.onclick = toggleScoreboard;
document.getElementById("b-new").parentElement.appendChild(sbBtn);

const rb = document.createElement("button");
rb.textContent = "Reset Seats";
rb.style.cssText = "background:#b91c1c;border-color:#fca5a5;margin-left:4px";
rb.onclick = ()=>{ state.seats=[myId,null,null,null]; state.scores=[0,0,0,0]; mySeat=0; newDeal(); };
document.getElementById("b-new").parentElement.appendChild(rb);
window.addEventListener("resize", updateCam);
(function animate(){ requestAnimationFrame(animate); renderer.render(scene, cam); })();
