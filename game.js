'use strict';

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const ctx = canvas.getContext('2d');
const overlay = byId('overlay');
const action = byId('action');
const pause = byId('pause');
const switchButton = byId('switchLane');
const radii = [127, 195];
const circle = Math.PI * 2;
const center = 300;
const playerAngle = -Math.PI / 2;
const stars = Array.from({ length: 135 }, (_, i) => [
  (i * 149.27) % 600, (i * i * 23.17) % 600, 0.55 + (i % 4) * 0.32
]);

const shareButton = byId('share');
const shareNote = byId('shareNote');
const tick = 1 / 120;
const publicUrl = 'https://sciverse-works.github.io/yorunge/';
let mode = 'classic';
let challengeDate = '';
let seed = 0;
let best = 0;
let accumulator = 0;

function dailyDate() {
  return new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
}

function recordKey() {
  return mode === 'daily' ? 'yorunge-daily-' + challengeDate : 'yorunge-record';
}

function loadRecord() {
  best = 0;
  try { best = Number(localStorage.getItem(recordKey())) || 0; } catch {}
  byId('best').textContent = best;
}

function syncDate() {
  challengeDate = dailyDate();
  seed = Number(challengeDate.replaceAll('-', '')) >>> 0;
  byId('dailyInfo').textContent = challengeDate.split('-').reverse().join('.') +
    ' · Her gün Türkiye saatiyle 00.00’da yenilenir.';
  loadRecord();
}

function random() {
  if (mode !== 'daily') return Math.random();
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}

let state = 'intro';
let lane = 0;
let radius = radii[0];
let elapsed = 0;
let bonus = 0;
let nextWave = 1.5;
let objects = [];
let lastFrame = null;

function points() {
  return Math.floor(elapsed * 10) + bonus;
}

function openPanel(title, message, label) {
  byId('heading').textContent = title;
  byId('message').textContent = message;
  action.textContent = label;
  shareButton.hidden = state !== 'over';
  shareNote.hidden = true;
  byId('classic').disabled = state === 'paused';
  byId('daily').disabled = state === 'paused';
  overlay.hidden = false;
  pause.disabled = true;
  switchButton.disabled = true;
  action.focus();
}

function play() {
  state = 'playing';
  lastFrame = null;
  accumulator = 0;
  byId('classic').disabled = true;
  byId('daily').disabled = true;
  overlay.hidden = true;
  pause.disabled = false;
  switchButton.disabled = false;
  switchButton.focus();
}

function start() {
  if (state !== 'paused') {
    if (mode === 'daily') syncDate();
    lane = 0;
    radius = radii[0];
    elapsed = 0;
    bonus = 0;
    nextWave = 1.5;
    objects = [];
    byId('score').textContent = 0;
  }
  play();
}

function suspend() {
  if (state !== 'playing') return;
  state = 'paused';
  openPanel('Duraklatıldı', 'Hazır olduğunda kaldığın yerden devam et.', 'Devam et');
}

function finish() {
  state = 'over';
  const score = points();
  const record = score > best;
  if (record) {
    best = score;
    byId('best').textContent = best;
    try { localStorage.setItem(recordKey(), String(best)); } catch {}
  }
  byId('score').textContent = score;
  openPanel(record ? 'Yeni rekor!' : 'Enkaza çarptın', 'Puanın ' + score, 'Tekrar oyna');
}

function changeLane() {
  if (state === 'playing') lane = 1 - lane;
}

function update(dt) {
  elapsed += dt;
  const speed = Math.min(3.3, 1.65 + elapsed * 0.024);
  radius += (radii[lane] - radius) * (1 - Math.exp(-dt * 23));
  if (elapsed >= nextWave) {
    const hazardLane = random() < 0.5 ? 0 : 1;
    const distance = 2.15;
    objects.push({ distance, lane: hazardLane, gold: false });
    if (random() < 0.76) objects.push({ distance, lane: 1 - hazardLane, gold: true });
    nextWave += Math.max(0.52, 1.21 - elapsed * 0.013) * (0.95 + random() * 0.1);
  }
  for (const object of objects) {
    object.distance -= speed * dt;
    if (object.passed || Math.abs(object.distance) > 0.115 ||
        Math.abs(radius - radii[object.lane]) > 25) continue;
    if (!object.gold) {
      finish();
      return;
    }
    object.passed = true;
    bonus += 20;
  }
  objects = objects.filter((object) => object.distance > -2.7 && !object.passed);
}

function draw() {
  const sky = ctx.createRadialGradient(300, 300, 35, 300, 300, 390);
  sky.addColorStop(0, '#182551');
  sky.addColorStop(1, '#080e21');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 600, 600);
  ctx.fillStyle = '#8192cb';
  for (const [x, y, r] of stars) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, circle);
    ctx.fill();
  }
  ctx.lineWidth = 2;
  for (const [index, r] of radii.entries()) {
    ctx.strokeStyle = index === lane ? '#517f93' : '#485578';
    ctx.beginPath();
    ctx.arc(center, center, r, 0, circle);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(300, 300, 6, 300, 300, 93);
  glow.addColorStop(0, '#8d7dff');
  glow.addColorStop(0.58, '#4f46b2');
  glow.addColorStop(1, '#171b4a00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(300, 300, 93, 0, circle);
  ctx.fill();
  for (const object of objects) {
    const angle = playerAngle - object.distance;
    const r = radii[object.lane];
    ctx.save();
    ctx.translate(center + r * Math.cos(angle), center + r * Math.sin(angle));
    ctx.rotate(angle);
    ctx.shadowBlur = 16;
    ctx.shadowColor = ctx.fillStyle = object.gold ? '#ffe28f' : '#ff718d';
    ctx.beginPath();
    if (object.gold) {
      ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0);
    } else {
      ctx.moveTo(-14, -8); ctx.lineTo(0, -14); ctx.lineTo(14, -6);
      ctx.lineTo(12, 11); ctx.lineTo(-5, 14); ctx.lineTo(-15, 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(center, center - radius);
  ctx.shadowColor = '#8fffe1';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#adffec';
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-7, 0); ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function frame(now) {
  if (state === 'playing' && lastFrame !== null) {
    accumulator += Math.min(0.1, (now - lastFrame) / 1000);
    while (accumulator >= tick && state === 'playing') {
      accumulator -= tick;
      update(tick);
    }
    byId('score').textContent = points();
  }
  lastFrame = now;
  draw();
  requestAnimationFrame(frame);
}

function selectMode(selected) {
  if (mode === selected) return;
  mode = selected;
  state = 'intro';
  objects = [];
  lane = 0;
  radius = radii[0];
  byId('score').textContent = 0;
  for (const name of ['classic', 'daily']) {
    byId(name).setAttribute('aria-pressed', String(name === mode));
  }
  byId('dailyInfo').hidden = mode !== 'daily';
  if (mode === 'daily') syncDate();
  else loadRecord();
  openPanel(mode === 'daily' ? 'Günlük parkur' : 'Enkazı atlat',
    mode === 'daily' ? 'Bugün herkes aynı engellerle karşılaşıyor. Skorunu arkadaşlarınla paylaş.' :
      'Gemini iki halka arasında geçir. Kırmızı enkazdan kaç, altın parçaları topla.', 'Başla');
}

async function shareScore() {
  const label = mode === 'daily' ? 'Günlük parkur · ' + challengeDate : 'Klasik';
  const text = 'Yörünge | ' + label + ' | ' + points() + ' puan';
  const url = document.referrer.startsWith('https://') && /[.]itch[.]io$/.test(new URL(document.referrer).hostname)
    ? document.referrer : publicUrl;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Yörünge skorumu geç', text, url });
      return;
    }
    await navigator.clipboard.writeText(text + '\n' + url);
    shareNote.textContent = 'Skor ve bağlantı kopyalandı.';
  } catch (error) {
    if (error.name === 'AbortError') return;
    shareNote.textContent = text + ' · ' + url;
  }
  shareNote.hidden = false;
}

loadRecord();
byId('classic').addEventListener('click', () => selectMode('classic'));
byId('daily').addEventListener('click', () => selectMode('daily'));
shareButton.addEventListener('click', shareScore);
action.addEventListener('click', start);
switchButton.addEventListener('click', changeLane);
canvas.addEventListener('pointerdown', changeLane);
pause.addEventListener('click', suspend);
document.addEventListener('keydown', (event) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space' && state === 'playing') {
    event.preventDefault();
    changeLane();
  }
  if (event.code === 'KeyP') {
    if (state === 'paused') play();
    else suspend();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
});
requestAnimationFrame(frame);
