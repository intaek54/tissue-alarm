// 담당자 화면 (/staff) — F-04
import { STALLS, ROOM_NAME, PLACE, REFRESH_SEC } from './config.js';
import { store, DEMO } from './store.js';
import { LOOK, view, hhmm, pctText, esc, LOGO, banner } from './ui.js';

const $ = id => document.getElementById(id);
$('logo').innerHTML = LOGO;
const name = s => `${ROOM_NAME[s.room].replace(' 화장실', '')} 칸 ${s.n}`;
const stallOf = id => STALLS.find(s => s.id === id);

// '확인함'은 이 기기에만 1시간 동안 기억해요(로그인이 없으므로)
const ACK = 'tissue-ack';
const acks = () => { try { return JSON.parse(localStorage.getItem(ACK)) || {}; } catch { return {}; } };
const acked = id => Date.now() - (acks()[id] || 0) < 3600e3;

let busy = false;
async function refresh() {
  if (busy) return;
  try {
    const latest = Object.fromEntries((await store.latestStatus()).map(s => [s.stall_id, s]));
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const today = await store.refillsSince(midnight.toISOString());
    const week = await store.refillsSince(new Date(Date.now() - 7 * 864e5).toISOString());
    const staffAfter = (id, iso) => today.some(r => r.stall_id === id && r.source === 'staff' && r.created_at > iso);

    const rows = STALLS.map(s => ({ s, st: latest[s.id], v: view(latest[s.id]) }));
    const todo = rows.filter(r => r.v.key === 'low' && !staffAfter(r.s.id, r.st.decided_at)).sort((a, b) => (a.v.pct ?? 0) - (b.v.pct ?? 0));
    const waiting = rows.filter(r => r.v.key === 'low' && staffAfter(r.s.id, r.st.decided_at));
    const check = rows.filter(r => r.v.key === 'check' && !acked(r.s.id));
    const soon = rows.filter(r => r.v.key === 'ok' && r.v.pct !== null && r.v.pct <= 30);

    $('todo').innerHTML = todo.length
      ? todo.map(r => `<div class="task" style="background:${LOOK.low.bg};color:${LOOK.low.fg}"><div class="what"><b>${name(r.s)} · 부족 · ${pctText(r.v.pct)}</b><span>${hhmm(r.st.decided_at)} 판단</span></div><button class="btn" data-refill="${r.s.id}">교체함</button></div>`).join('')
        + waiting.map(r => `<p class="quiet" style="margin:10px 0 0">${name(r.s)} · 교체함 누름, 센서가 새 롤을 확인하는 중</p>`).join('')
      : `<p class="quiet" style="margin:0">지금 갈아야 할 칸이 없어요.</p>${waiting.map(r => `<p class="quiet" style="margin:6px 0 0">${name(r.s)} · 교체함 누름, 센서 확인 중</p>`).join('')}`;

    $('check').innerHTML = check.length
      ? check.map(r => {
          const why = !r.st ? '아직 측정값이 없어요' : r.v.stale ? `${hhmm(r.st.decided_at)} 뒤로 응답 없음` : '센서 값이 이상해요';
          const last = r.st && r.st.remaining_pct !== null ? ` · 마지막 정상값 ${pctText(r.st.remaining_pct)}` : '';
          return `<div class="task" style="border:2px dashed #8A8984"><div class="what"><b>${name(r.s)} · 점검</b><span class="quiet">${why}${last}</span></div><button class="btn ghost" data-ack="${r.s.id}">확인함</button></div>`;
        }).join('')
      : '<p class="quiet" style="margin:0">점검이 필요한 칸이 없어요.</p>';

    $('soon').innerHTML = soon.length
      ? soon.map(r => `<p style="margin:0 0 4px">${name(r.s)} · 보통 · ${pctText(r.v.pct)} <span class="quiet">— 다음 순회 때 함께 갈면 좋아요</span></p>`).join('')
      : '<p class="quiet" style="margin:0">없어요.</p>';

    $('minis').innerHTML = ['men', 'women'].map(room => `<div class="mini">${ROOM_NAME[room].replace(' 화장실', '')}<div>`
      + rows.filter(r => r.s.room === room).map(r => { const L = LOOK[r.v.key]; return `<span style="background:${L.bg};color:${L.fg}">${r.s.n} ${L.word}</span>`; }).join('')
      + '</div></div>').join('');

    $('log').innerHTML = today.length
      ? today.map(r => `<li>${hhmm(r.created_at)} · ${name(stallOf(r.stall_id))} · ${r.source === 'staff' ? '교체함 누름' : `모델이 교체 감지, 새 기준 ${Number(r.full_cm).toFixed(1)} cm`}</li>`).join('')
      : '<li class="quiet">오늘은 아직 기록이 없어요.</li>';
    $('week').textContent = `이번 주 교체함 ${week.filter(r => r.source === 'staff').length}회 · 모델이 감지한 교체 ${week.filter(r => r.source === 'model').length}회`;

    const newest = Object.values(latest).map(s => s.decided_at).sort().pop();
    $('time').textContent = `${PLACE} · ${newest ? `마지막 확인 ${hhmm(newest)}` : '아직 측정값 없음'}`;
    banner($('banner'), Object.keys(latest).length ? '' : DEMO
      ? '데모 모드예요. 같은 브라우저에서 수신 화면을 열고 "데모 시작"을 누르세요.'
      : '아직 받은 측정값이 없어요. 수신 화면이 켜져 있는지 확인하세요.');
  } catch (e) {
    banner($('banner'), `데이터를 불러오지 못했어요 (${e.message}). 1분 뒤 다시 시도해요.`);
  }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button[data-refill], button[data-ack]');
  if (!b) return;
  b.disabled = true;
  if (b.dataset.ack) {
    const a = acks(); a[b.dataset.ack] = Date.now();
    try { localStorage.setItem(ACK, JSON.stringify(a)); } catch { /* 무시 */ }
  } else {
    busy = true;
    try { await store.insertRefill({ stall_id: b.dataset.refill, source: 'staff', full_cm: null }); }
    catch (err) { banner($('banner'), `교체 기록을 저장하지 못했어요 (${err.message}). 다시 눌러 주세요.`); b.disabled = false; }
    busy = false;
  }
  refresh();
});

refresh();
setInterval(refresh, REFRESH_SEC * 1000);
if (DEMO) window.addEventListener('storage', refresh);
