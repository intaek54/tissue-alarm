// 수신 화면 (/receiver) — F-01 측정값 받기·저장, F-02 모델 판단·자동 보정
import { STALLS, FULL_CM } from './config.js';
import { store, DEMO } from './store.js';
import { LOOK, hhmm, pctText, esc, LOGO, banner } from './ui.js';
import { judge } from './model.js';

const $ = id => document.getElementById(id);
$('logo').innerHTML = LOGO;
const HOUR = 3600e3;
const label = s => `${s.room === 'men' ? '남' : '여'} ${s.n}`;

// ---------- 칸별 상태 ----------
// buf: 최근 2시간 측정값 [{t, d}] · calib: 모델 보정값(새 롤 기준) · last: 마지막 판단
const buf = Object.fromEntries(STALLS.map(s => [s.id, []]));
const last = {};
const CAL = 'tissue-calib';
let calib = {};
try { calib = JSON.parse(localStorage.getItem(CAL)) || {}; } catch { calib = {}; }
for (const s of STALLS) calib[s.id] = { fullCm: FULL_CM, prevMed: -1, refillAt: 0, ...(calib[s.id] || {}) };
const saveCalib = () => { try { localStorage.setItem(CAL, JSON.stringify(calib)); } catch { /* 무시 */ } };

function medGood(vals) {
  const g = vals.filter(d => d >= 5 && d <= 30).sort((a, b) => a - b);
  if (g.length < 3) return -1;
  const m = Math.floor(g.length / 2);
  return g.length % 2 ? g[m] : (g[m - 1] + g[m]) / 2;
}

let model = null;
const modelReady = fetch('model/tissue_model.json').then(r => {
  if (!r.ok) throw new Error(`모델 파일을 못 찾았어요 (${r.status})`);
  return r.json();
}).then(m => { model = m; });

// 모델 학습 때와 같은 방식: '최근 1시간' 값으로 판단하고, '그 앞 1시간' 중앙값과 비교
async function handle(stallId, d, t) {
  await modelReady;
  const b = buf[stallId];
  b.push({ t, d });
  while (b.length && b[0].t < t - 2 * HOUR) b.shift();
  const now = b.filter(x => x.t > t - HOUR).map(x => x.d);
  const prev = medGood(b.filter(x => x.t <= t - HOUR).map(x => x.d));
  const c = calib[stallId];
  if (prev > 0) c.prevMed = prev;                         // 앞 1시간이 비면 마지막으로 알던 값 유지
  const keepPrev = c.prevMed, keepFull = c.fullCm;
  const out = judge(model, now, c);                       // 교체면 c.fullCm 을 새 롤 거리로 바꿈
  c.prevMed = keepPrev;
  // 안전장치: 거리가 정말 1 cm 넘게 가까워졌을 때만 교체로 인정하고 새 롤 기준을 바꿈
  const dropped = keepPrev > 0 && medGood(now) > 0 && medGood(now) < keepPrev - 1.0;
  if (out.state === 'refilled' && !dropped) c.fullCm = keepFull;
  const newRefill = out.state === 'refilled' && dropped && t - c.refillAt > 2 * HOUR;   // 같은 교체를 여러 번 세지 않게
  if (newRefill) {
    c.refillAt = t;
    // 1시간 중앙값은 교체 전후 값이 섞이므로, 새 롤 기준은 가장 최근 값 3개의 중앙값으로 잡음
    const recent = medGood(now.slice(-3));
    if (recent > 0) c.fullCm = recent;
  }
  // 교체 뒤 1시간이 지나 창이 새 롤 값으로만 채워지면 기준을 한 번 더 다듬음
  if (c.refillAt && t - c.refillAt >= HOUR && t - c.refillAt < HOUR + 6 * 60e3 && medGood(now) > 0) c.fullCm = medGood(now);
  saveCalib();

  const iso = new Date(t).toISOString();
  last[stallId] = { t, d, ...out };
  try {
    await store.insertReading({ measured_at: iso, stall_id: stallId, distance_cm: d });
    await store.insertStatus({
      decided_at: new Date().toISOString(), stall_id: stallId, state: out.state, prob: Number(out.prob.toFixed(3)),
      remaining_pct: out.remaining_pct, full_cm: Number(c.fullCm.toFixed(2)), last_distance: d,
    });
    if (newRefill) await store.insertRefill({ stall_id: stallId, source: 'model', full_cm: Number(c.fullCm.toFixed(2)) });
    banner($('banner'), '');
  } catch (e) {
    banner($('banner'), `저장하지 못했어요 (${e.message}). 인터넷과 Supabase 설정을 확인하세요. 판단은 계속해요.`);
  }
  render(t);
}

function render(t = Date.now()) {
  $('rows').innerHTML = STALLS.map(s => {
    const x = last[s.id];
    if (!x) return `<tr><td><b>${label(s)}</b></td><td class="quiet" colspan="6">아직 받은 값이 없어요</td></tr>`;
    const key = x.state === 'refilled' ? 'full' : x.state === 'sensor_error' ? 'check' : x.state;
    const L = LOOK[key];
    const word = x.state === 'refilled' ? '방금 교체됨' : L.long;
    return `<tr><td><b>${label(s)}</b></td><td>${hhmm(new Date(x.t).toISOString())}</td><td>${x.d < 0 ? '-1 (응답 없음)' : `${x.d.toFixed(1)} cm`}</td>`
      + `<td><span class="chip" style="background:${L.bg};color:${L.fg};border:1px solid ${L.dot}">${esc(word)}</span></td>`
      + `<td>${Math.round(x.prob * 100)}%</td><td>${pctText(x.remaining_pct)}</td><td class="quiet">${calib[s.id].fullCm.toFixed(1)} cm</td></tr>`;
  }).join('');
  const live = STALLS.filter(s => last[s.id] && t - last[s.id].t < 15 * 60e3 && last[s.id].d >= 0).length;
  if (connected || demoTimer) $('state').textContent = `● ${demoTimer ? '데모 실행 중' : '연결됨'} · 센서 ${STALLS.length}개 중 ${live}개 수신 중`;
}

// ---------- micro:bit (Web Serial) ----------
// 수신용 micro:bit이 한 줄에 "칸,거리" 를 보냄. 예) M3,11.4  /  W6,-1
let connected = false;
function parse(line) {
  const m = /^([MW][1-6])\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(line.trim());
  if (m) handle(m[1], Number(m[2]), Date.now());
}
$('connect').addEventListener('click', async () => {
  if (!('serial' in navigator)) {
    banner($('banner'), '이 브라우저는 micro:bit 연결(Web Serial)을 지원하지 않아요. 크롬이나 엣지로 여세요.');
    return;
  }
  let port;
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
  } catch (e) {
    banner($('banner'), `연결하지 못했어요 (${e.message}). micro:bit이 꽂혀 있는지, 다른 창이 쓰고 있지 않은지 확인하세요.`);
    return;
  }
  connected = true; $('connect').disabled = true;
  $('state').textContent = '● 연결됨 · 값을 기다리는 중'; $('sub').textContent = '센서는 5분마다 값을 보내요. 이 창을 닫지 마세요.';
  banner($('banner'), '');
  const decoder = new TextDecoderStream();
  port.readable.pipeTo(decoder.writable).catch(() => {});
  const reader = decoder.readable.getReader();
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += value;
      let i;
      while ((i = text.indexOf('\n')) >= 0) { parse(text.slice(0, i)); text = text.slice(i + 1); }
    }
  } catch (e) {
    banner($('banner'), `연결이 끊겼어요 (${e.message}). micro:bit을 다시 꽂고 연결을 눌러 주세요.`);
  }
  connected = false; $('connect').disabled = false; $('state').textContent = '연결 끊김';
});

// ---------- 데모: 센서 없이 12칸을 흉내 냄 (5분이 1초) ----------
let demoTimer = null, simT = 0;
const sim = {};
if (DEMO) {
  $('demo').hidden = false; $('reset').hidden = false;
  $('sub').textContent = '데모 모드예요(Supabase 설정 없음). "데모 시작"을 누르면 가짜 센서 12개가 돌아가요.';
}
const q = x => Math.round(x * 10) / 10;
function demoStep() {
  simT += 5 * 60e3;
  for (const s of STALLS) {
    const z = sim[s.id];
    // 실제 센서처럼: 0.4 cm 단위로 가끔 줄고(사용), 거의 비면 담당자가 갈고, 가끔 값이 튀거나 -1
    if (Math.random() < 0.05) z.d = q(z.d + 0.4);
    if (z.d > 12.9 && Math.random() < 0.08) z.d = q(9.3 + Math.random() * 0.3);
    const broken = s.id === 'M6' || Math.random() < 0.02;
    const flicker = Math.random() < 0.06 ? (Math.random() < 0.5 ? -0.4 : 0.4) : 0;
    handle(s.id, broken ? -1 : q(z.d + flicker), simT);
  }
}
$('demo').addEventListener('click', async () => {
  if (demoTimer) { clearInterval(demoTimer); demoTimer = null; $('demo').textContent = '데모 다시 시작'; $('state').textContent = '데모 멈춤'; return; }
  await modelReady;
  if (!simT) {
    simT = Date.now() - 2 * HOUR;
    for (const s of STALLS) sim[s.id] = { d: q(9.4 + Math.random() * 3.6) };
    for (let k = 0; k < 24; k++) demoStep();                         // 지난 2시간을 먼저 채움
  }
  demoTimer = setInterval(demoStep, 1000);
  $('demo').textContent = '데모 멈춤';
  $('sub').textContent = '5분이 1초로 흘러요(표의 시각도 빨리 감). 다른 탭에서 학생·담당자 화면을 열어 보세요.';
});
$('reset').addEventListener('click', async () => {
  if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
  await store.reset();
  localStorage.removeItem(CAL);
  location.reload();
});

// 시작할 때: 저장된 마지막 교체(모델 감지)의 새 롤 기준을 이어받음
(async () => {
  try {
    for (const r of await store.lastModelRefills()) {
      const c = calib[r.stall_id];
      if (c && r.full_cm && new Date(r.created_at).getTime() > c.refillAt) { c.fullCm = Number(r.full_cm); c.refillAt = new Date(r.created_at).getTime(); }
    }
    saveCalib();
    await modelReady;
  } catch (e) {
    banner($('banner'), `시작하지 못했어요: ${e.message}`);
  }
  render();
})();
