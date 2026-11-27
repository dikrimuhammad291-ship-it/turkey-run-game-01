// Turkey Run — a turkey escapes becoming Thanksgiving dinner.
//
// You are Tom the turkey. The farmer is right behind you with his
// carving knife, and the farm is full of ovens, knives and fences.
// Jump (Space / ArrowUp / click / tap) over the hazards, grab corn
// for points, and make it 1,500 metres to the woods. Three hits and
// the farmer catches you. All art is drawn on canvas, all sounds are
// synthesised with WebAudio — no assets, no network, no libraries.
//
// ?shot=start|play|end&seed=N renders a deterministic scene for
// screenshots: a fixed-seed autopilot plays the real rules forward.

const W = 960, H = 540, GROUND = 470, GOAL = 1500;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

function freshState(rng) {
  return {
    screen: 'title', score: 0, distance: 0, lives: 3, speed: 260,
    time: 0, spawnIn: 1.2, cornIn: 0.8, farmerGap: 130,
    turkey: { x: 180, y: GROUND - 46, vy: 0, onGround: true, run: 0 },
    obstacles: [], corns: [], puffs: [], clouds: [],
    rng, endReason: '', best: 0, flash: 0,
  };
}
let S = freshState(mulberry32(seed * 7919 + 13));
for (let i = 0; i < 6; i++) S.clouds.push({ x: S.rng() * W, y: 30 + S.rng() * 90, s: 0.6 + S.rng() * 0.9 });

// ---- sound (tiny WebAudio synth; silent until a gesture) ----
let AC = null;
function beep(freq, dur, type, vol) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* sound is decoration; never break the game */ }
}
const sfx = {
  jump() { beep(420, 0.14, 'square', 0.05); },
  corn() { beep(880, 0.1, 'sine', 0.09); setTimeout(() => beep(1320, 0.12, 'sine', 0.07), 60); },
  hit() { beep(140, 0.25, 'sawtooth', 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.09), i * 130)); },
  caught() { [400, 300, 200, 120].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'sawtooth', 0.08), i * 140)); },
};

function jump() {
  if (S.screen !== 'play') return;
  const t = S.turkey;
  if (t.onGround) { t.vy = -700; t.onGround = false; sfx.jump(); }
}
function startGame() {
  S = freshState(mulberry32((seed * 7919 + 13) ^ (Date.now() % 100000)));
  for (let i = 0; i < 6; i++) S.clouds.push({ x: S.rng() * W, y: 30 + S.rng() * 90, s: 0.6 + S.rng() * 0.9 });
  S.screen = 'play';
  announce('Running! Jump the ovens and knives, grab the corn.');
}
function endGame(reason) {
  S.screen = reason === 'escaped' ? 'win' : 'over';
  S.endReason = reason;
  if (reason === 'escaped') sfx.win(); else sfx.caught();
  announce(reason === 'escaped'
    ? `You escaped! ${S.score} points, ${Math.floor(S.distance)} metres. Press R to run again.`
    : `Caught! The farmer got you at ${Math.floor(S.distance)} metres with ${S.score} points. Press R to run again.`);
}
function announce(msg) { statusEl.textContent = msg; }

function spawnObstacle() {
  const kinds = ['oven', 'knife', 'fence'];
  const kind = kinds[Math.floor(S.rng() * kinds.length)];
  const w = kind === 'oven' ? 64 : kind === 'knife' ? 26 : 52;
  S.obstacles.push({ kind, x: W + 40, y: GROUND, w, h: kind === 'oven' ? 62 : kind === 'knife' ? 66 : 44, hit: false });
}
function spawnCorn() {
  const y = GROUND - 90 - S.rng() * 110;
  S.corns.push({ x: W + 40, y, got: false });
}

function step(dt) {
  if (S.screen !== 'play') return;
  S.time += dt;
  S.speed = Math.min(480, 260 + S.distance * 0.08);
  S.distance += (S.speed * dt) / 10; // ~10 px per metre
  S.spawnIn -= dt; S.cornIn -= dt;
  if (S.spawnIn <= 0) { spawnObstacle(); S.spawnIn = 1.05 + S.rng() * 1.0; }
  if (S.cornIn <= 0) { spawnCorn(); S.cornIn = 0.7 + S.rng() * 1.1; }
  const t = S.turkey;
  t.vy += 1800 * dt; t.y += t.vy * dt; t.run += dt * 14;
  if (t.y >= GROUND - 46) { t.y = GROUND - 46; t.vy = 0; t.onGround = true; }
  const move = S.speed * dt;
  for (const o of S.obstacles) o.x -= move;
  for (const c of S.corns) c.x -= move;
  S.obstacles = S.obstacles.filter((o) => o.x > -90);
  S.corns = S.corns.filter((c) => c.x > -40);
  // corn pickup
  for (const c of S.corns) {
    if (!c.got && Math.abs(c.x - (t.x + 20)) < 34 && Math.abs(c.y - (t.y + 16)) < 40) {
      c.got = true; S.score += 10; sfx.corn();
      S.puffs.push({ x: c.x, y: c.y, life: 0.4 });
    }
  }
  S.corns = S.corns.filter((c) => !c.got);
  // collisions
  for (const o of S.obstacles) {
    if (o.hit) continue;
    const overlap = t.x + 34 > o.x + 4 && t.x + 6 < o.x + o.w - 4 && t.y + 42 > o.y - o.h;
    if (overlap) {
      o.hit = true; S.lives -= 1; S.farmerGap = Math.max(30, S.farmerGap - 42);
      S.flash = 0.35; sfx.hit();
      S.puffs.push({ x: t.x + 20, y: t.y + 20, life: 0.5 });
      if (S.lives <= 0) { endGame('caught'); return; }
    }
  }
  S.farmerGap = Math.min(130, S.farmerGap + 6 * dt);
  if (S.flash > 0) S.flash -= dt;
  for (const p of S.puffs) p.life -= dt;
  S.puffs = S.puffs.filter((p) => p.life > 0);
  if (S.distance >= GOAL) endGame('escaped');
}

// ---- drawing ----
function drawTurkey(x, y, run) {
  const legSwing = Math.sin(run) * 8;
  ctx.save(); ctx.translate(x, y);
  // tail feathers
  ctx.fillStyle = '#8a5a2b';
  for (let i = -2; i <= 2; i++) {
    ctx.save(); ctx.rotate(i * 0.35 - 0.5);
    ctx.beginPath(); ctx.ellipse(-16, -8, 16, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  // legs
  ctx.strokeStyle = '#e8862e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-4, 38); ctx.lineTo(-4 + legSwing, 46); ctx.moveTo(8, 38); ctx.lineTo(8 - legSwing, 46); ctx.stroke();
  // body
  ctx.fillStyle = '#a0662c';
  ctx.beginPath(); ctx.ellipse(6, 18, 26, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c98a4b';
  ctx.beginPath(); ctx.ellipse(10, 26, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
  // wing
  ctx.fillStyle = '#7d4e22';
  ctx.beginPath(); ctx.ellipse(2, 16, 14, 9, -0.4, 0, Math.PI * 2); ctx.fill();
  // head + beak + wattle + eye
  ctx.fillStyle = '#a0662c';
  ctx.beginPath(); ctx.arc(30, -8, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5a623';
  ctx.beginPath(); ctx.moveTo(40, -10); ctx.lineTo(52, -5); ctx.lineTo(40, -1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63030';
  ctx.beginPath(); ctx.ellipse(38, 2, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(33, -12, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(34, -12, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawFarmer(x, y, run) {
  const swing = Math.sin(run * 1.1) * 6;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, 30); ctx.lineTo(-6 + swing, 44); ctx.moveTo(6, 30); ctx.lineTo(6 - swing, 44); ctx.stroke();
  ctx.fillStyle = '#2e5fa3'; ctx.fillRect(-14, -2, 28, 34);           // overalls
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-14, -2, 28, 10);           // shirt
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(0, -14, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5230'; ctx.fillRect(-16, -26, 32, 6); ctx.fillRect(-9, -38, 18, 13); // hat
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -16, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(5, -16, 1, 0, Math.PI * 2); ctx.fill();
  // pitchfork
  ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(18, 40); ctx.lineTo(26, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(20, -40); ctx.moveTo(26, -32); ctx.lineTo(26, -42); ctx.moveTo(32, -30); ctx.lineTo(32, -40); ctx.stroke();
  ctx.restore();
}
function drawOven(o) {
  ctx.fillStyle = '#3c3c46'; ctx.fillRect(o.x, o.y - o.h, o.w, o.h);
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(o.x + 10, o.y - 34, o.w - 20, 26);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(o.x + 16, o.y - 12); ctx.lineTo(o.x + 24, o.y - 30); ctx.lineTo(o.x + 32, o.y - 12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(o.x + 34, o.y - 12); ctx.lineTo(o.x + 44, o.y - 28); ctx.lineTo(o.x + 52, o.y - 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#222'; ctx.fillRect(o.x + 6, o.y - o.h - 6, o.w - 12, 6);
}
function drawKnife(o) {
  ctx.save(); ctx.translate(o.x + o.w / 2, o.y - o.h);
  ctx.rotate(0.5);
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(2, -52); ctx.lineTo(-8, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a1a'; ctx.fillRect(-7, -2, 14, 16);
  ctx.restore();
  ctx.fillStyle = '#8a8f96'; ctx.fillRect(o.x + 4, o.y - 8, o.w - 8, 8);
}
function drawFence(o) {
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(o.x, o.y - 34, o.w, 6); ctx.fillRect(o.x, o.y - 18, o.w, 6);
  ctx.fillRect(o.x + 4, o.y - 44, 7, 44); ctx.fillRect(o.x + o.w - 11, o.y - 44, 7, 44);
}
function drawCorn(c) {
  ctx.fillStyle = '#2f7d32';
  ctx.beginPath(); ctx.ellipse(c.x - 8, c.y + 4, 10, 5, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(c.x + 8, c.y + 4, 10, 5, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.ellipse(c.x, c.y, 11, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0a800';
  for (let r = -1; r <= 1; r++) { ctx.fillRect(c.x - 8, c.y + r * 9, 16, 2); }
}
function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#8ec9ee'); g.addColorStop(1, '#f7d774');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND);
  ctx.fillStyle = '#ffdf6b'; ctx.beginPath(); ctx.arc(830, 70, 36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of S.clouds) {
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 42 * c.s, 16 * c.s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(c.x + 30 * c.s, c.y + 4, 30 * c.s, 13 * c.s, 0, 0, Math.PI * 2); ctx.fill();
  }
  // barn + trees on the horizon
  ctx.fillStyle = '#a93226'; ctx.fillRect(700, GROUND - 110, 130, 110);
  ctx.fillStyle = '#7d241a';
  ctx.beginPath(); ctx.moveTo(690, GROUND - 110); ctx.lineTo(765, GROUND - 150); ctx.lineTo(840, GROUND - 110); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7d774'; ctx.fillRect(748, GROUND - 70, 34, 70);
  ctx.fillStyle = '#2f7d32';
  ctx.beginPath(); ctx.arc(120, GROUND - 60, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6d4c2f'; ctx.fillRect(112, GROUND - 26, 16, 26);
  // ground
  ctx.fillStyle = '#7ec850'; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#6db344'; ctx.fillRect(0, GROUND, W, 8);
  ctx.strokeStyle = '#5da23e'; ctx.lineWidth = 2;
  for (let x = 20; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, GROUND + 26); ctx.lineTo(x + 14, GROUND + 18); ctx.stroke(); }
}
function drawHUD() {
  ctx.fillStyle = 'rgba(20,16,8,0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${S.score}`, 16, 30);
  ctx.fillText(`DISTANCE ${Math.floor(S.distance)} m / ${GOAL} m`, 220, 30);
  ctx.textAlign = 'right';
  let hearts = '';
  for (let i = 0; i < 3; i++) hearts += i < S.lives ? '♥ ' : '♡ ';
  ctx.fillStyle = '#ff5a6e'; ctx.fillText(hearts, W - 16, 30);
  ctx.textAlign = 'left';
  // progress bar to freedom
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(16, 52, 220, 8);
  ctx.fillStyle = '#2f7d32'; ctx.fillRect(16, 52, 220 * Math.min(1, S.distance / GOAL), 8);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TO THE WOODS', 244, 60);
}
function drawTitle() {
  drawBackground();
  drawTurkey(430, GROUND - 46, 0);
  drawFarmer(300, GROUND - 46, 0);
  ctx.fillStyle = 'rgba(20,16,8,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('TURKEY RUN', W / 2, 150);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster.', W / 2, 195);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('SPACE / CLICK / TAP to jump  •  Dodge ovens, knives and fences', W / 2, 250);
  ctx.fillText('Grab corn for +10  •  3 hits and you are dinner  •  Reach 1,500 m to escape', W / 2, 280);
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS SPACE TO RUN', W / 2, 350);
  ctx.fillStyle = '#ddd'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('All art drawn on canvas. No turkeys were harmed — yet.', W / 2, 500);
  ctx.textAlign = 'left';
}
function drawEnd() {
  drawBackground();
  if (S.screen === 'win') drawTurkey(700, GROUND - 46, 2);
  else { drawTurkey(430, GROUND - 46, 0); drawFarmer(360, GROUND - 46, 0); }
  ctx.fillStyle = 'rgba(20,16,8,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (S.screen === 'win') {
    ctx.fillStyle = '#7ee787'; ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('YOU ESCAPED!', W / 2, 170);
    ctx.fillStyle = '#fff'; ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`Tom made it to the woods — ${Math.floor(S.distance)} m, ${S.score} points, ${S.lives} heart${S.lives === 1 ? '' : 's'} to spare.`, W / 2, 220);
  } else {
    ctx.fillStyle = '#ff7a6e'; ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('CAUGHT!', W / 2, 170);
    ctx.fillStyle = '#fff'; ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`The farmer got Tom at ${Math.floor(S.distance)} m — ${S.score} points of corn along the way.`, W / 2, 220);
  }
  ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R or click to run again', W / 2, 300);
  ctx.textAlign = 'left';
}
function draw() {
  ctx.clearRect(0, 0, W, H);
  if (S.screen === 'title') { drawTitle(); return; }
  if (S.screen === 'over' || S.screen === 'win') { drawEnd(); return; }
  drawBackground();
  for (const c of S.corns) drawCorn(c);
  for (const o of S.obstacles) {
    if (o.kind === 'oven') drawOven(o);
    else if (o.kind === 'knife') drawKnife(o);
    else drawFence(o);
  }
  for (const p of S.puffs) {
    ctx.fillStyle = `rgba(255,210,62,${p.life * 2})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
  }
  // farmer chases from the left; turkey runs ahead
  drawFarmer(S.turkey.x - S.farmerGap, GROUND - 46, S.time * 10);
  drawTurkey(S.turkey.x, S.turkey.y, S.turkey.run);
  drawHUD();
  if (S.flash > 0) { ctx.fillStyle = `rgba(255,40,40,${S.flash})`; ctx.fillRect(0, 0, W, H); }
}

// ---- deterministic shots (?shot=...) ----
function autopilotStep(dt) {
  const t = S.turkey;
  let near = null;
  for (const o of S.obstacles) {
    const gap = o.x - (t.x + 34);
    // Jump so the obstacle arrives near the top of the arc (~0.4 s out).
    if (gap > 0 && gap < S.speed * 0.42 && (near === null || gap < near)) near = gap;
  }
  if (near !== null && t.onGround) jump();
  step(dt);
}
function renderShot() {
  S = freshState(mulberry32(seed * 7919 + 13));
  for (let i = 0; i < 6; i++) S.clouds.push({ x: S.rng() * W, y: 30 + S.rng() * 90, s: 0.6 + S.rng() * 0.9 });
  if (shot === 'start') { S.screen = 'title'; draw(); return; }
  S.screen = 'play';
  const seconds = shot === 'play' ? 9 : 26;
  const dt = 1 / 60;
  for (let i = 0; i < seconds * 60; i++) {
    if (shot === 'end') { // clumsy pilot: jumps late, gets caught
      const t = S.turkey;
      let near = null;
      for (const o of S.obstacles) { const gap = o.x - (t.x + 34); if (gap > 0 && gap < 30 && (near === null || gap < near)) near = gap; }
      if (near !== null && t.onGround) jump();
      step(dt);
    } else autopilotStep(dt);
    if (S.screen !== 'play') break;
  }
  if (shot === 'end' && S.screen === 'play') endGame('caught');
  draw();
}

// ---- input ----
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    if (S.screen === 'title') startGame();
    else if (S.screen === 'play') jump();
    else if (S.screen === 'over' || S.screen === 'win') startGame();
  } else if (e.code === 'KeyR' && S.screen !== 'play') startGame();
});
canvas.addEventListener('pointerdown', () => {
  if (S.screen === 'title') startGame();
  else if (S.screen === 'play') jump();
  else startGame();
});

if (shot) { renderShot(); }
else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt);
    draw();
    requestAnimationFrame(loop);
  };
  draw();
  requestAnimationFrame(loop);
}
