const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
const cam = new THREE.PerspectiveCamera(46, innerWidth/innerHeight, 0.1, 100);
cam.position.set(0, 8.5, 9.5); cam.lookAt(0, 0, 0.8);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.72));
const spot = new THREE.DirectionalLight(0xfffbeb, 0.85); spot.position.set(4, 12, 6); scene.add(spot);

const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.45, 48), new THREE.MeshLambertMaterial({color:0x78350f}));
rim.position.y = -0.25; scene.add(rim);
const felt = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 0.48, 48), new THREE.MeshLambertMaterial({color:0x065f46}));
felt.position.y = -0.24; scene.add(felt);

const RANKS = ["3","4","5","6","7","8","9","10","J","Q","K","A","2"];
const SUITS = ["♦","♣","♥","♠"];
function cardLabel(id){ return RANKS[(id/4)|0] + SUITS[id%4]; }
function isRed(id){ return id%4===0 || id%4===2; }

function makeCardTex(id){
  const c = document.createElement("canvas"); c.width = 128; c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0,0,128,192);
  g.strokeStyle = "#94a3b8"; g.lineWidth = 6; g.strokeRect(3,3,122,186);
  g.fillStyle = isRed(id) ? "#dc2626" : "#0f172a";
  g.font = "bold 44px sans-serif"; g.textAlign = "center";
  g.fillText(RANKS[(id/4)|0], 64, 72);
  g.font = "54px sans-serif"; g.fillText(SUITS[id%4], 64, 142);
  return new THREE.CanvasTexture(c);
}

const cardGeo = new THREE.BoxGeometry(0.95, 0.03, 1.4);
let tableMeshes = [], handMeshes = [];
function renderTable3D(cards){
  tableMeshes.forEach(m=>scene.remove(m)); tableMeshes = [];
  if(!cards || !cards.length) return;
  cards.forEach((id, i)=>{
    const m = new THREE.Mesh(cardGeo, [
      new THREE.MeshBasicMaterial({color:0xe2e8f0}), new THREE.MeshBasicMaterial({color:0xe2e8f0}),
      new THREE.MeshLambertMaterial({map:makeCardTex(id)}), new THREE.MeshBasicMaterial({color:0x1e3a8a}),
      new THREE.MeshBasicMaterial({color:0xe2e8f0}), new THREE.MeshBasicMaterial({color:0xe2e8f0})
    ]);
    const off = (i - (cards.length-1)/2) * 0.72;
    m.position.set(off, 0.03 + i*0.015, 0);
    m.rotation.y = (Math.random()-0.5)*0.18;
    scene.add(m); tableMeshes.push(m);
  });
}

function evalCombo(raw){
  if(!raw || !raw.length) return null;
  const cs = [...raw].sort((a,b)=>a-b), n = cs.length;
  const r = cs.map(c=>(c/4)|0), s = cs.map(c=>c%4);
  if(n===1) return {type:1, len:1, power:cs[0]};
  if(n===2 && r[0]===r[1]) return {type:2, len:2, power:cs[1]};
  if(n===3 && r[0]===r[2]) return {type:3, len:3, power:cs[2]};
  if(n===5){
    const flush = s.every(v=>v===s[0]);
    let straight = r.every((v,i)=>i===0 || v===r[i-1]+1) && r[4]<12;
    if(!straight && r.join(",")==="0,1,2,11,12") straight = true; // A-2-3-4-5
    if(straight && flush) return {type:5, rank:5, len:5, power:cs[4]};
    const cnt = {}; r.forEach(v=>cnt[v]=(cnt[v]||0)+1);
    const groups = Object.entries(cnt).sort((a,b)=>b[1]-a[1] || b[0]-a[0]);
    if(groups[0][1]===4) return {type:5, rank:4, len:5, power:+groups[0][0]*4};
    if(groups[0][1]===3 && groups[1][1]===2) return {type:5, rank:3, len:5, power:+groups[0][0]*4};
    if(flush) return {type:5, rank:2, len:5, power:cs[4]};
    if(straight) return {type:5, rank:1, len:5, power:cs[4]};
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

const TOPIC = "mcsf-coder/bigtwo3d/public-table";
const myId = "P" + Math.floor(1000 + Math.random()*9000);
let mySeat = -1, sel = new Set();
let state = {
  seats: [null, null, null, null],
  hands: [[],[],[],[]],
  turn: 0,
  lastCards: [],
  lastBy: -1,
  passes: 0,
  winner: -1
};

const client = mqtt.connect("wss://" + "broker." + "emqx" + ".io:8084/mqtt", {clientId: myId + "_" + Date.now()});
function pubState(){ client.publish(TOPIC, JSON.stringify({type:"STATE", state}), {retain:true}); }
function pubAct(act){ client.publish(TOPIC, JSON.stringify({type:"ACT", from:myId, ...act})); }

function newDeal(){
  const deck = Array.from({length:52}, (_,i)=>i).sort(()=>Math.random()-0.5);
  state.hands = [0,1,2,3].map(i=>deck.slice(i*13, (i+1)*13).sort((a,b)=>a-b));
  state.turn = state.hands.findIndex(h=>h.includes(0));
  if(state.turn < 0) state.turn = 0;
  state.lastCards = []; state.lastBy = -1; state.passes = 0; state.winner = -1;
  sel.clear(); pubState();
}

function applyAction(seat, kind, cards){
  if(state.winner !== -1 || state.turn !== seat) return;
  if(kind === "PASS"){
    if(!state.lastCards.length) return;
    state.passes++;
    if(state.passes >= 3){ state.lastCards = []; state.passes = 0; state.turn = state.lastBy; }
    else state.turn = (state.turn + 1) % 4;
  } else if(kind === "PLAY"){
    if(!canBeat(cards, state.lastCards)) return;
    state.hands[seat] = state.hands[seat].filter(c=>!cards.includes(c));
    state.lastCards = [...cards].sort((a,b)=>a-b);
    state.lastBy = seat; state.passes = 0;
    if(state.hands[seat].length === 0) state.winner = seat;
    else state.turn = (state.turn + 1) % 4;
  }
  pubState();
}

function runBotIfNeeded(){
  const s = state.turn, occupant = state.seats[s];
  if(state.winner !== -1 || !occupant || !occupant.startsWith("BOT")) return;
  setTimeout(()=>{
    if(state.turn !== s || state.winner !== -1) return;
    const h = state.hands[s];
    for(const c of h){
      if(canBeat([c], state.lastCards)){ applyAction(s, "PLAY", [c]); return; }
    }
    for(let i=0;i<h.length-1;i++){
      if(((h[i]/4)|0)===((h[i+1]/4)|0) && canBeat([h[i],h[i+1]], state.lastCards)){
        applyAction(s, "PLAY", [h[i],h[i+1]]); return;
      }
    }
    applyAction(s, "PASS", []);
  }, 650);
}

function renderUI(){
  const seatsEl = document.getElementById("seats"); seatsEl.innerHTML = "";
  for(let i=0;i<4;i++){
    const occ = state.seats[i] || "Open";
    const d = document.createElement("div");
    d.className = "seat" + (state.turn===i?" turn":"") + (i===mySeat?" me":"");
    d.innerHTML = `<b>S${i+1}: ${i===mySeat?"YOU":occ}</b><br>${state.hands[i]?.length||0} cards`;
    d.onclick = ()=>{ if(!state.seats[i]){ state.seats[i]=myId; mySeat=i; pubState(); } };
    seatsEl.appendChild(d);
  }
  const info = document.getElementById("info");
  if(state.winner !== -1) info.textContent = `🏆 Seat ${state.winner+1} (${state.seats[state.winner]}) Wins!`;
  else info.textContent = `${mySeat>=0?"You: S"+(mySeat+1):"Tap Open Seat"} • Turn: S${state.turn+1}`;

  renderTable3D(state.lastCards);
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
    if(mySeat === -1){
      const open = state.seats.findIndex(s=>!s);
      if(open !== -1){ state.seats[open] = myId; mySeat = open; if(!state.hands[0].length) newDeal(); else pubState(); }
    }
  }, 900);
});

client.on("message", (_, buf)=>{
  const msg = JSON.parse(buf.toString());
  if(msg.type === "STATE"){
    state = msg.state;
    mySeat = state.seats.indexOf(myId);
    renderUI();
    if(mySeat === 0) runBotIfNeeded();
  } else if(msg.type === "ACT" && mySeat === 0){
    applyAction(msg.seat, msg.kind, msg.cards);
  }
});

document.getElementById("b-play").onclick = ()=>{
  if(mySeat < 0 || !sel.size) return;
  const cards = [...sel]; sel.clear();
  if(mySeat === 0) applyAction(0, "PLAY", cards); else pubAct({seat:mySeat, kind:"PLAY", cards});
};
document.getElementById("b-pass").onclick = ()=>{
  if(mySeat < 0) return;
  sel.clear();
  if(mySeat === 0) applyAction(0, "PASS", []); else pubAct({seat:mySeat, kind:"PASS", cards:[]});
};
document.getElementById("b-clear").onclick = ()=>{ sel.clear(); renderUI(); };
document.getElementById("b-bot").onclick = ()=>{
  const open = state.seats.findIndex(s=>!s);
  if(open !== -1){ state.seats[open] = "BOT" + (open+1); pubState(); }
};
document.getElementById("b-new").onclick = newDeal;

window.addEventListener("resize", ()=>{ cam.aspect=innerWidth/innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
(function animate(){ requestAnimationFrame(animate); renderer.render(scene, cam); })();
