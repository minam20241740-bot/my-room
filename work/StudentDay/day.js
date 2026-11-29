'use strict';
/* 대학생들의 일상 — 전시 기획의 세 곳(테이블·액자·카운터)을 손길로 켜는 작품.
   테이블: 눌러 두면 스탠드가 켜지고 책상 위가 그려지며 학생이 앉아 공부한다. 손을 떼면 흩어진다.
   액자: 가까이 갈수록 빈 강의실에 학생이 앉고 칠판이 채워진다.
   카운터: 커피잔을 누르고 있으면 커피가 내려와 차오르고 물 흐르는 소리가 깔린다.
   화면 아래 한 줄이 지금 보이는 일을 그대로 말해 준다. */
const $ = (id) => document.getElementById(id);
const cv = $('screen'), ctx = cv.getContext('2d'), liveBox = $('live');
const W = 900, H = 440;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const PLACES = [
  {name: '테이블', title: '테이블 · 공부', text: '과제와 공부로 바쁜 대학생의 책상이에요. 책상을 꾹 눌러 보세요.'},
  {name: '액자', title: '액자 · 수업', text: '수업이 있는 날의 강의실이에요. 액자 위에 마우스나 손가락을 올려 보세요.'},
  {name: '카운터', title: '카운터 · 쉬는 시간', text: '수업 사이, 커피 한 잔으로 힘을 채워요. 커피잔을 꾹 눌러 보세요.'},
];
let place = 0, last = performance.now(), raf = 0, liveNow = '';
const ptr = {x: -1, y: -1, down: false, inside: false};
const table = {p: 0, ox: 430, oy: 352, parts: [], released: false};
const frame = {near: 0, carry: 0};
const counter = {fill: 0, touch: false, warm: 0};

/* ── 그리기 도구 ── */
const stroke = (pts, color, width = 3, p = 1) => {   // p만큼만 그려지는 선(스케치하듯)
  if (p <= 0) return;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.setLineDash([len + 1, len + 1]); ctx.lineDashOffset = len * (1 - clamp(p)); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
};
const oval = (x, y, rx, ry, color, fill = false, w = 3) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); if (fill) { ctx.fillStyle = color; ctx.fill(); } else { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); } };
const person = (x, y, s, alpha, bob = 0) => {   // 학생 실루엣
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#d6c7ad';
  ctx.beginPath(); ctx.arc(x, y - 44 * s + bob, 13 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 26 * s, y); ctx.quadraticCurveTo(x - 22 * s, y - 34 * s + bob, x, y - 34 * s + bob); ctx.quadraticCurveTo(x + 22 * s, y - 34 * s + bob, x + 26 * s, y); ctx.closePath(); ctx.fill();
  ctx.restore();
};

/* ── 소리: 물 흐르는 소리와 잔잔한 울림(사이트 설정의 소리·음량을 따른다) ── */
let audio, water;
const level = () => { try { const o = JSON.parse(localStorage.getItem('MyRoom.Options.1')) || {}; return o.soundOn === false ? 0 : (o.master ?? 100) / 100 * (o.sfx ?? 100) / 100; } catch { return 1; } };
function soundOn() {
  const v = level(); if (v <= 0) return;
  try {
    audio ||= new AudioContext(); void audio.resume();
    if (water) { water.gain.gain.cancelScheduledValues(audio.currentTime); water.gain.gain.linearRampToValueAtTime(.05 * v, audio.currentTime + .6); return; }
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { b = (b + (Math.random() * 2 - 1) * .02) / 1.02; d[i] = b * 3.5; }   // 부드러운 노이즈
    const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .7;
    const gain = audio.createGain(); gain.gain.value = 0; src.connect(f).connect(gain).connect(audio.destination); src.start();
    const hum = [196, 247].map((hz) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = hz; g.gain.value = .006 * v; o.connect(g).connect(gain); o.start(); return o; });
    gain.gain.linearRampToValueAtTime(.05 * v, audio.currentTime + .6);
    water = {gain, src, hum};
  } catch { /* 소리를 쓸 수 없는 기기에서는 화면만 */ }
}
function soundOff() { if (water && audio) { const t = audio.currentTime; water.gain.gain.cancelScheduledValues(t); water.gain.gain.linearRampToValueAtTime(0, t + 1.2); } }

/* ── 장면 1: 테이블 ── */
const OBJ = [   // 스탠드 불빛이 닿으면 그려지는 물건: 중심과 선
  {c: [350, 215], draw: (p) => { stroke([[258, 284], [242, 174], [442, 151], [460, 260], [258, 284], [499, 270], [460, 260]], '#ffda95', 4, p); }},
  {c: [555, 288], draw: (p) => { stroke([[495, 282], [572, 269], [614, 290], [535, 306], [495, 282]], '#ffe5bf', 4, p); stroke([[537, 287], [574, 282]], '#ffe5bf', 2, p); }},
  {c: [676, 260], draw: (p) => { ctx.save(); ctx.globalAlpha = clamp(p * 1.4); oval(676, 244, 27, 9, '#ffe5bf'); stroke([[649, 244], [654, 276], [693, 274], [702, 244]], '#ffe5bf', 3, p); oval(704, 256, 9, 8, '#ffe5bf'); ctx.restore(); }},
];
function tableScene(dt, t) {
  const hold = ptr.down && ptr.inside && ptr.y > 215;
  if (hold) {
    if (table.p < .02 || table.released) { table.ox = ptr.x; table.oy = ptr.y; }
    table.p = clamp(table.p + dt / (reduce.matches ? .01 : 3.2)); table.released = false;
  } else {
    if (table.p > .6 && !table.released) {   // 손을 떼면 학생이 연기와 빛 알갱이로 흩어진다
      table.released = true; frame.carry = 1;
      if (!reduce.matches) for (let i = 0; i < 70; i++) table.parts.push({x: 515 + Math.random() * 50, y: 90 + Math.random() * 120, vx: 20 + Math.random() * 60, vy: -30 - Math.random() * 40, a: .9, s: 1 + Math.random() * 2.2});
    }
    table.p = clamp(table.p - dt / (reduce.matches ? .01 : 5));   // 옅은 여운
  }
  const p = table.p, R = p * 1250, on = clamp(p * 5);
  stroke([[80, 300], [780, 220], [897, 320], [170, 418], [80, 300]], '#a59b90', 3); stroke([[170, 419], [170, 440]], '#a59b90', 3); stroke([[862, 324], [862, 440]], '#a59b90', 3);
  // 스탠드: 책상을 누르면 켜지고 책상 위가 밝아진다
  if (on > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,218,149,' + (.11 * on) + ')'; ctx.beginPath(); ctx.moveTo(236, 134); ctx.lineTo(266, 144); ctx.lineTo(560, 322); ctx.lineTo(200, 338); ctx.closePath(); ctx.fill(); ctx.restore(); }
  const lampColor = on > 0 ? '#ffda95' : '#a59b90';
  oval(150, 332, 28, 8, '#a59b90'); stroke([[150, 326], [166, 204], [236, 130]], '#a59b90', 4);
  stroke([[224, 124], [270, 134], [258, 152], [214, 140], [224, 124]], lampColor, 4);
  if (p > 0) oval(table.ox, table.oy, 15, 9, 'rgba(255,218,149,' + clamp(p * 2) + ')', true);   // 손이 닿은 자리
  OBJ.forEach((o) => { const rev = clamp((R - Math.hypot(o.c[0] - table.ox, o.c[1] - table.oy)) / 260); ctx.save(); ctx.globalAlpha = clamp(p * 3); o.draw(rev); ctx.restore(); });
  const alive = clamp((p - .7) / .3) * .55;   // 묵묵히 타이핑하는 학생
  if (alive > 0) {
    const typing = reduce.matches ? 0 : Math.sin(t * 9) * 1.6; person(540, 232, 1.9, alive, typing);
    ctx.save(); ctx.globalAlpha = alive; ctx.strokeStyle = '#d6c7ad'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(512, 205); ctx.lineTo(486 + typing, 268); ctx.moveTo(566, 205); ctx.lineTo(540 - typing, 272); ctx.stroke(); ctx.restore();
    if (!reduce.matches && Math.sin(t * 1.3) > .85) stroke([[535, 306], [548, 281], [572, 269]], '#ffe5bf', 3, 1);   // 가끔 책장이 넘어간다
  }
  for (const q of table.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= .995; q.a -= dt * .3; ctx.fillStyle = 'rgba(255,224,170,' + clamp(q.a) + ')'; ctx.fillRect(q.x, q.y, q.s, q.s); }
  table.parts = table.parts.filter((q) => q.a > 0 && q.x < W + 10);
  if (hold) return p < .5 ? '스탠드가 켜지고 책상 위가 하나씩 그려져요.' : p < .85 ? '노트북과 공책, 커피가 놓였어요.' : '학생이 자리에 앉아 공부하고 있어요.';
  return p > 0 ? '손을 떼서 학생이 사라지고 있어요.' : '빈 책상이에요.';
}

/* ── 장면 2: 액자 ── */
const CHALK = ['강의', '과제', '발표', '시험', '팀플', '마감'];   // 칠판에 하나씩 적히는 하루의 일
const BOARD = {x: 286, y: 74, w: 328, h: 100};
function frameScene(dt, t) {
  const gap = ptr.inside ? Math.hypot(Math.max(0, 150 - ptr.x, ptr.x - 750), Math.max(0, 48 - ptr.y, ptr.y - 355)) : 999;
  const target = Math.max(clamp(1 - gap / 240), frame.carry * .35);
  frame.near += (target - frame.near) * clamp(dt * (target > frame.near ? 1.8 : .45)); frame.carry = Math.max(0, frame.carry - dt * .1);
  const v = reduce.matches ? (ptr.inside ? 1 : 0) : frame.near;
  ctx.fillStyle = '#2a323b'; ctx.fillRect(162, 60, 576, 282);   // 강의실 벽
  ctx.fillStyle = '#2d3b35'; ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);   // 칠판
  stroke([[BOARD.x, BOARD.y], [BOARD.x + BOARD.w, BOARD.y], [BOARD.x + BOARD.w, BOARD.y + BOARD.h], [BOARD.x, BOARD.y + BOARD.h], [BOARD.x, BOARD.y]], '#8a7a66', 4);
  ctx.fillStyle = 'hsl(' + Math.round(205 - 175 * v) + ' 55% ' + Math.round(62 - 8 * v) + '%)'; ctx.fillRect(176, 82, 96, 76);   // 창밖: 낮에서 저녁으로
  ctx.save(); ctx.beginPath(); ctx.rect(176, 82, 96, 76); ctx.clip(); oval(224, 152 - 46 * Math.sin(v * Math.PI), 13, 13, '#fff1d4', true); ctx.restore();
  const r = rnd(11);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {   // 책상 줄
    const x = 232 + col * 84 + row * 10, y = 206 + row * 46, seat = r();
    ctx.fillStyle = '#4a5560'; ctx.fillRect(x - 24, y, 48, 12);
    if (seat < v * 1.05) person(x, y + 2, .78, .8, reduce.matches ? 0 : Math.sin(t * 3 + col + row) * 1.2);
  }
  ctx.save(); ctx.font = '700 30px P, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  CHALK.forEach((word, i) => {
    const a = clamp((v - (.14 + i * .12)) / .12); if (a <= 0) return;
    ctx.fillStyle = 'rgba(238,232,214,' + a + ')'; ctx.fillText(word, BOARD.x + 58 + (i % 3) * 106 + 16, BOARD.y + 30 + Math.floor(i / 3) * 44 + 4);
  });
  ctx.restore();
  stroke([[150, 48], [750, 48], [750, 355], [150, 355], [150, 48]], '#ddcbb0', 6);
  return v < .08 ? '아직 빈 강의실이에요.' : v < .7 ? '학생들이 한 명씩 자리에 앉아요.' : '강의, 과제, 발표… 바쁜 하루가 칠판에 채워져요.';
}

/* ── 장면 3: 카운터 ── */
const CUP = {x: 462, y: 262};
function counterScene(dt, t) {
  const onCup = ptr.down && ptr.inside && Math.hypot((ptr.x - CUP.x) / 90, (ptr.y - CUP.y + 20) / 80) < 1;
  if (onCup) { if (!counter.touch) soundOn(); counter.touch = true; counter.fill = clamp(counter.fill + dt / (reduce.matches ? .01 : 3)); counter.warm = 6; }
  else { if (counter.touch) soundOff(); counter.touch = false; counter.warm = Math.max(0, counter.warm - dt); if (!counter.warm) counter.fill = clamp(counter.fill - dt / 6); }
  const f = counter.fill, pouring = counter.touch && f < 1;
  stroke([[75, 327], [705, 270], [858, 304], [217, 385], [75, 327]], '#a4998a', 3);
  // 커피 머신: 잔을 누르면 아래로 커피가 내려온다
  stroke([[382, 46], [542, 46], [542, 112], [382, 112], [382, 46]], '#a4998a', 4); stroke([[446, 112], [446, 130], [478, 130], [478, 112]], '#a4998a', 4);
  oval(404, 68, 7, 7, pouring ? '#ffb55a' : '#6a645c', true);
  const {x, y} = CUP;
  if (pouring && !reduce.matches) { ctx.strokeStyle = 'rgba(120,70,40,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, 130); ctx.lineTo(x + Math.sin(t * 12) * 1.5, y + 53 - f * 46); ctx.stroke(); }
  ctx.save(); ctx.beginPath(); ctx.moveTo(x - 54, y); ctx.lineTo(x - 40, y + 53); ctx.lineTo(x + 32, y + 53); ctx.lineTo(x + 54, y); ctx.closePath(); ctx.clip();   // 커피가 차오르는 높이
  ctx.fillStyle = '#6a3d24'; ctx.fillRect(x - 60, y + 53 - f * 50, 120, f * 50 + 2); ctx.restore();
  oval(x, y, 54, 14, '#f4ddbc'); stroke([[x - 54, y], [x - 40, y + 53], [x + 32, y + 53], [x + 54, y]], '#f4ddbc', 4); oval(x + 59, y + 21, 16, 13, '#f4ddbc');
  if (f > .15) for (let i = 0; i < 3; i++) {   // 김
    const pts = []; for (let j = 0; j < 26; j++) pts.push([x - 24 + i * 23 + Math.sin(j * .23 + (reduce.matches ? 0 : t) + i) * 7, y - 14 - j * 3.1]);
    ctx.save(); ctx.globalAlpha = clamp(f * .7); stroke(pts, '#ffdea7', 3, 1); ctx.restore();
  }
  if (f >= 1) return '가득 찼어요. 이제 다음 수업에 가요.';
  if (pouring) return '커피가 내려와 잔이 차올라요.';
  return f > 0 ? '손을 뗐어요. 커피가 천천히 식어요.' : '빈 잔이에요.';
}

/* ── 반복과 입력 ── */
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
  ctx.fillStyle = '#1b222a'; ctx.fillRect(0, 0, W, H); stroke([[0, 280], [900, 216]], '#38414a', 2);
  const say = [tableScene, frameScene, counterScene][place](dt, t);
  if (say !== liveNow) { liveNow = say; liveBox.textContent = say; }
  const still = reduce.matches && !ptr.down && table.p === 0 && counter.fill === 0;
  raf = still ? 0 : requestAnimationFrame(loop);
}
const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
function show(i) {
  place = i; table.p = 0; table.released = false; table.parts = []; frame.near = frame.carry * .3; counter.fill = 0; counter.touch = false; soundOff(); liveNow = '';
  $('title').textContent = PLACES[i].title; $('text').textContent = PLACES[i].text;
  cv.setAttribute('aria-label', PLACES[i].name + ' 장면. ' + PLACES[i].text + ' 키보드는 이 화면에서 Space를 누르고 있어요.');
  document.querySelectorAll('[data-place]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.place === i)));
  cancelAnimationFrame(raf); raf = 0; kick();
}
const at = (e) => { const r = cv.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * W; ptr.y = (e.clientY - r.top) / r.height * H; ptr.inside = true; };
cv.addEventListener('pointerdown', (e) => { at(e); ptr.down = true; try { cv.setPointerCapture(e.pointerId); } catch {} kick(); });
cv.addEventListener('pointermove', (e) => { at(e); kick(); });
cv.addEventListener('pointerup', () => { ptr.down = false; kick(); });
cv.addEventListener('pointercancel', () => { ptr.down = false; ptr.inside = false; kick(); });
cv.addEventListener('pointerleave', () => { if (!ptr.down) ptr.inside = false; kick(); });
cv.addEventListener('keydown', (e) => {   // 키보드: Space·Enter를 누르고 있으면 손을 올린 것과 같다
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault(); if (e.repeat) return;
  ptr.inside = true; ptr.down = true; ptr.x = [430, 450, 462][place]; ptr.y = [352, 200, 250][place]; kick();
});
cv.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') { ptr.down = false; if (place !== 1) ptr.inside = false; kick(); } });
document.querySelectorAll('[data-place]').forEach((b) => { b.onclick = () => show(+b.dataset.place); });
$('leave').onclick = () => { soundOff(); if (parent === window) location.href = '../../index.html'; else parent.postMessage({type: 'room:return-detail'}, location.origin === 'null' ? '*' : location.origin); };
addEventListener('pagehide', soundOff);
show(0);
