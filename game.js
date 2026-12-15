"use strict";
/* Skyline Draft Duel — Category 3 Event Mini Game skeleton.
   Original heroes. The AI coach learns the player's pick habits online
   (exponentially-decayed counts in localStorage), shows its prediction,
   bans the player's favourite from round 2, and counter-picks. */

const HEROES = [
  { id: "ember", name: "Ember", icon: "🔥", hp: 110, atk: 16, beats: "gale" },
  { id: "gale",  name: "Gale",  icon: "🌪️", hp: 95,  atk: 15, beats: "terra" },
  { id: "terra", name: "Terra", icon: "🪨", hp: 140, atk: 12, beats: "volt" },
  { id: "volt",  name: "Volt",  icon: "⚡", hp: 90,  atk: 18, beats: "frost" },
  { id: "frost", name: "Frost", icon: "❄️", hp: 105, atk: 15, beats: "ember" },
  { id: "shade", name: "Shade", icon: "🌑", hp: 100, atk: 17, beats: "ember" },
];
const byId = Object.fromEntries(HEROES.map(h => [h.id, h]));
const TEAM_SIZE = 3;

const store = {
  get weights() {
    try { return JSON.parse(localStorage.getItem("sdd-weights")) || {}; }
    catch { return {}; }
  },
  set weights(w) { localStorage.setItem("sdd-weights", JSON.stringify(w)); },
  get board() {
    try { return JSON.parse(localStorage.getItem("sdd-board")) || []; }
    catch { return []; }
  },
  set board(b) { localStorage.setItem("sdd-board", JSON.stringify(b)); },
};

const state = {
  round: 1, score: 0, phase: "draft",
  player: [], ai: [], taken: new Set(), banned: null,
  battleTimer: null, ultCharge: 0, ultTimer: null, ultHits: 0,
};

const $ = id => document.getElementById(id);
const els = {
  round: $("round"), score: $("score"), phase: $("phase-label"),
  aiMsg: $("ai-message"), pred: $("prediction-bars"),
  heroes: $("heroes"), battle: $("battle"), log: $("battle-log"),
  result: $("result"), ultFill: $("ult-fill"),
};

function say(msg) { els.aiMsg.textContent = msg; }
function log(msg) {
  const p = document.createElement("p");
  p.textContent = msg;
  els.log.appendChild(p);
  els.log.scrollTop = els.log.scrollHeight;
}

/* ---------- AI learning & prediction ---------- */
function learnPick(heroId) {
  const w = store.weights;
  for (const h of HEROES) w[h.id] = (w[h.id] || 1) * 0.92; // decay
  w[heroId] = (w[heroId] || 1) + 2.2;
  store.weights = w;
}
function prediction() {
  const w = store.weights;
  const pool = HEROES.filter(h => !state.taken.has(h.id) && h.id !== state.banned);
  const total = pool.reduce((s, h) => s + (w[h.id] || 1), 0) || 1;
  return pool
    .map(h => ({ hero: h, p: (w[h.id] || 1) / total }))
    .sort((a, b) => b.p - a.p);
}
function renderPrediction() {
  els.pred.innerHTML = prediction().slice(0, 3).map(({ hero, p }) => `
    <div class="pred-row"><span>${hero.icon} ${hero.name}</span>
      <div class="pred-track"><div class="pred-fill" style="width:${Math.round(p * 100)}%"></div></div>
      <span>${Math.round(p * 100)}%</span></div>`).join("");
}
function favourite() {
  const w = store.weights;
  const sorted = [...HEROES].sort((a, b) => (w[b.id] || 1) - (w[a.id] || 1));
  return (w[sorted[0].id] || 1) > 1.6 ? sorted[0] : null;
}

/* ---------- Draft ---------- */
function aiChoose() {
  const pool = HEROES.filter(h => !state.taken.has(h.id) && h.id !== state.banned);
  const noise = Math.max(0.05, 0.45 - state.round * 0.06); // sharper each round
  let best = null, bestScore = -Infinity;
  for (const h of pool) {
    let s = h.atk * 0.4 + h.hp * 0.05 + Math.random() * noise * 10;
    for (const p of state.player) {
      if (h.beats === p.id) s += 9;          // counter the player
      if (p.beats === h.id) s -= 7;          // avoid being countered
    }
    if (s > bestScore) { bestScore = s; best = h; }
  }
  return best;
}
function addToTeam(team, hero) {
  team.push({ ...hero, curHp: hero.hp });
  state.taken.add(hero.id);
  renderTeams(); renderPool();
}
function playerPick(heroId) {
  if (state.phase !== "draft" || state.taken.has(heroId) || heroId === state.banned) return;
  const hero = byId[heroId];
  const predicted = prediction()[0];
  learnPick(heroId);
  addToTeam(state.player, hero);
  if (state.player.length >= TEAM_SIZE) { startBattle(); return; }
  const aiHero = aiChoose();
  addToTeam(state.ai, aiHero);
  const counterNote = aiHero.beats === hero.id
    ? `${aiHero.name} counters your ${hero.name}.` : `${aiHero.name} joins my team.`;
  const predNote = predicted && predicted.hero.id === heroId
    ? "Called it — that was my top prediction." : "Interesting, not my top prediction. Updating my model.";
  say(`${predNote} ${counterNote} Your pick.`);
  renderPrediction();
}

/* ---------- Battle ---------- */
function damage(attacker, defender) {
  let mult = 1;
  if (attacker.beats === defender.id) mult = 1.5;
  else if (defender.beats === attacker.id) mult = 0.75;
  const crit = Math.random() < 0.1;
  return Math.max(1, Math.round(attacker.atk * mult * (crit ? 1.6 : 1) * (0.85 + Math.random() * 0.3)));
}
function alive(team) { return team.filter(h => h.curHp > 0); }
function battleTick() {
  const sides = [
    { atk: alive(state.player), def: alive(state.ai), label: "Your" },
    { atk: alive(state.ai), def: alive(state.player), label: "AI" },
  ];
  for (const side of sides) {
    if (!side.atk.length || !side.def.length) break;
    const a = side.atk[Math.floor(Math.random() * side.atk.length)];
    const d = side.def[Math.floor(Math.random() * side.def.length)];
    const dmg = damage(a, d);
    d.curHp = Math.max(0, d.curHp - dmg);
    log(`${a.icon} ${a.name} hits ${d.icon} ${d.name} for ${dmg}${d.curHp === 0 ? " — KO!" : ""}`);
  }
  renderTeams();
  if (!alive(state.player).length || !alive(state.ai).length) endBattle();
}
function startBattle() {
  state.phase = "battle";
  els.phase.textContent = "Battle phase";
  els.battle.hidden = false;
  els.log.innerHTML = "";
  say("Draft locked. Watch the charge bar — golden zone, big burst.");
  log("Battle start!");
  state.ultCharge = 0; state.ultHits = 0;
  clearInterval(state.battleTimer); clearInterval(state.ultTimer);
  state.battleTimer = setInterval(battleTick, 900);
  state.ultTimer = setInterval(() => {
    state.ultCharge = (state.ultCharge + 2.2) % 100;
    els.ultFill.style.width = state.ultCharge + "%";
  }, 50);
}
$("ult-btn").addEventListener("click", () => {
  if (state.phase !== "battle") return;
  const inZone = state.ultCharge >= 70 && state.ultCharge <= 90;
  const dmg = inZone ? 26 : 8;
  if (inZone) state.ultHits += 1;
  for (const d of alive(state.ai)) d.curHp = Math.max(0, d.curHp - dmg);
  log(inZone ? `🌟 GOLDEN ULTIMATE! ${dmg} damage to the whole AI team!`
             : `Ultimate released early — ${dmg} damage to the AI team.`);
  state.ultCharge = 0;
  renderTeams();
  if (!alive(state.ai).length) endBattle();
});
function endBattle() {
  clearInterval(state.battleTimer); clearInterval(state.ultTimer);
  state.phase = "result";
  els.phase.textContent = "Result";
  const won = alive(state.player).length > 0;
  const hpLeft = state.player.reduce((s, h) => s + h.curHp, 0);
  const gained = won ? 300 + hpLeft + state.ultHits * 100 : 50 + state.ultHits * 40;
  state.score += gained;
  els.score.textContent = state.score;
  $("result-title").textContent = won ? "🏆 You win the duel!" : "🤖 The AI coach takes it.";
  $("result-detail").textContent = `+${gained} points (team HP left ${hpLeft}, golden ultimates ${state.ultHits}).`;
  const fav = favourite();
  $("scout-report").innerHTML = `<b>AI Scout Report</b><br>` +
    (fav ? `Your favourite pick is ${fav.icon} <b>${fav.name}</b>. Next round I will ban ${fav.name} and draft counters first.`
         : `No strong habit detected yet. Keep drafting — I learn fast.`);
  els.result.hidden = false;
  renderBoard();
}

/* ---------- Rendering ---------- */
function slotHtml(h) {
  if (!h) return `<div class="slot">— empty —</div>`;
  const pct = Math.round((h.curHp / h.hp) * 100);
  return `<div class="slot ${h.curHp === 0 ? "dead" : ""}">
    <span class="name">${h.icon} ${h.name}</span> · HP ${h.curHp}/${h.hp} · ATK ${h.atk}
    <div class="hp-track"><div class="hp-fill ${pct < 30 ? "low" : ""}" style="width:${pct}%"></div></div></div>`;
}
function renderTeams() {
  document.querySelector("#player-team .slots").innerHTML =
    [0, 1, 2].map(i => slotHtml(state.player[i])).join("");
  document.querySelector("#ai-team .slots").innerHTML =
    [0, 1, 2].map(i => slotHtml(state.ai[i])).join("");
}
function renderPool() {
  els.heroes.innerHTML = HEROES.map(h => {
    const banned = h.id === state.banned;
    const taken = state.taken.has(h.id);
    return `<button class="hero ${banned ? "banned" : ""}" data-id="${h.id}"
      ${taken || banned || state.phase !== "draft" ? "disabled" : ""}>
      <span class="icon">${h.icon}</span><span class="hname">${h.name}</span>
      <span class="stats">HP ${h.hp} · ATK ${h.atk}<br>Counters ${byId[h.beats].name}${banned ? "<br><b>BANNED by AI</b>" : ""}</span>
    </button>`;
  }).join("");
  els.heroes.querySelectorAll(".hero").forEach(btn =>
    btn.addEventListener("click", () => playerPick(btn.dataset.id)));
}
function renderBoard() {
  $("leaderboard").innerHTML = store.board.slice(0, 5)
    .map(e => `<li>${e.name} — ${e.score}</li>`).join("");
}

/* ---------- Round flow ---------- */
function newRound() {
  state.phase = "draft";
  state.player = []; state.ai = []; state.taken = new Set();
  els.battle.hidden = true; els.result.hidden = true;
  els.round.textContent = state.round;
  els.phase.textContent = "Draft phase";
  const fav = state.round >= 2 ? favourite() : null;
  state.banned = fav ? fav.id : null;
  say(fav
    ? `Round ${state.round}. You keep picking ${fav.name} — banned. Show me a new plan.`
    : `Round ${state.round}. Pick your first hero. I am already learning.`);
  renderTeams(); renderPool(); renderPrediction();
}
$("next-round").addEventListener("click", () => { state.round += 1; newRound(); });
$("save-score").addEventListener("click", () => {
  const name = ($("initials").value || "YOU").toUpperCase().slice(0, 3);
  const board = [...store.board, { name, score: state.score }]
    .sort((a, b) => b.score - a.score).slice(0, 10);
  store.board = board;
  renderBoard();
});

newRound();
