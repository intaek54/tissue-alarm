// 학생 화면 (/men, /women) — F-03
import { STALLS, ROOM_NAME, PLACE, REFRESH_SEC } from './config.js';
import { store, DEMO } from './store.js';
import { LOOK, view, usable, hhmm, pctText, esc, LOGO, TOILET, DOOR, banner } from './ui.js';

const room = document.body.dataset.room;
const stalls = STALLS.filter(s => s.room === room);
const $ = id => document.getElementById(id);
$('logo').innerHTML = LOGO;
$('roomName').textContent = ROOM_NAME[room];
document.title = `${ROOM_NAME[room]} · 휴지 알림판`;

const josa = n => ([2, 4, 5, 9].includes(n % 10) ? '예요' : '이에요');   // 칸 2예요 / 칸 1이에요

async function refresh() {
  try {
    const by = Object.fromEntries((await store.latestStatus()).map(s => [s.stall_id, s]));
    let ok = 0, best = null, newest = null;
    $('plan').innerHTML = stalls.map(s => {
      const st = by[s.id], v = view(st), L = LOOK[v.key];
      if (usable(v.key)) {
        ok++;
        if (v.pct !== null && v.pct !== undefined && (!best || v.pct > best.pct)) best = { n: s.n, pct: v.pct };
      }
      if (st && (!newest || st.decided_at > newest)) newest = st.decided_at;
      const sub = v.key === 'none' ? '' : v.stale ? `${hhmm(st.decided_at)} 뒤로 응답 없음` : v.key === 'check' ? '센서 응답 없음' : v.fresh ? '방금 새 롤' : pctText(v.pct);
      return `<div class="stall" role="listitem" style="background:${L.bg};color:${L.fg}" aria-label="칸 ${s.n}, ${L.long}">`
        + `${TOILET}<div class="txt"><span class="n">칸 ${s.n}</span><span class="w">${L.word}</span><span class="p">${esc(sub)}</span></div>${DOOR}</div>`;
    }).join('');
    $('ok').textContent = ok;
    $('best').textContent = best ? `가장 넉넉한 칸은 칸 ${best.n}${josa(best.n)}` : '지금은 쓸 수 있는 칸이 없어요';
    $('time').textContent = `${PLACE} · ${newest ? `마지막 확인 ${hhmm(newest)}` : '아직 측정값 없음'}`;
    banner($('banner'), newest ? '' : DEMO
      ? '데모 모드예요. 같은 브라우저에서 수신 화면을 열고 "데모 시작"을 누르면 칸이 채워져요.'
      : '아직 받은 측정값이 없어요. 수신 화면이 켜져 있는지 확인하세요.');
  } catch (e) {
    banner($('banner'), `데이터를 불러오지 못했어요 (${e.message}). 1분 뒤 다시 시도해요.`);
  }
}

refresh();
setInterval(refresh, REFRESH_SEC * 1000);
if (DEMO) window.addEventListener('storage', refresh);   // 데모: 수신 화면이 쓰면 바로 반영
