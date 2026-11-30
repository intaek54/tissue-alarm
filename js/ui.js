// 화면들이 함께 쓰는 표시 규칙
import { STALE_MIN } from './config.js';

export const LOOK = {
  full:  { word: '넉넉', long: '넉넉해요',     bg: '#D7EEDD', fg: '#0F5132', dot: '#1F7A4D' },
  ok:    { word: '보통', long: '아직 괜찮아요', bg: '#F7E8B5', fg: '#5C4300', dot: '#E3B505' },
  low:   { word: '부족', long: '곧 떨어져요',   bg: '#F6D5C6', fg: '#7A2508', dot: '#C2410C' },
  check: { word: '점검', long: '점검 중',       bg: '#FFFFFF', fg: '#3A3A36', dot: '#8A8984' },
  none:  { word: '센서 없음', long: '센서 없음', bg: '#ECEDE9', fg: '#5E636A', dot: '#B9BDC2' },
};

// 모델이 낸 상태 + 판단 시각 → 화면에 보일 상태
export function view(st) {
  if (!st) return { key: 'none', pct: null, stale: false };
  const ageMin = (Date.now() - new Date(st.decided_at).getTime()) / 60000;
  if (ageMin > STALE_MIN) return { key: 'check', pct: st.remaining_pct, stale: true, ageMin };
  const key = st.state === 'refilled' ? 'full' : st.state === 'sensor_error' ? 'check' : st.state;
  return { key, pct: st.remaining_pct, stale: false, ageMin, fresh: st.state === 'refilled' };
}

export const usable = k => k === 'full' || k === 'ok';
export const hhmm = iso => new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
export const pctText = p => (p === null || p === undefined ? '—' : p === 0 ? '거의 없음' : `약 ${p}%`);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const LOGO = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="16" cy="18" r="11"/><circle cx="16" cy="18" r="4"/><path d="M27 18v14H12"/></svg>';
export const TOILET = '<svg class="toilet" viewBox="0 0 56 64" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><rect x="2" y="12" width="12" height="40" rx="3"/><ellipse cx="32" cy="32" rx="16" ry="13"/></svg>';
export const DOOR = '<svg class="door" viewBox="0 0 32 104" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M30 0V24M30 80V104" stroke="#14202B" stroke-width="4"/><path d="M30 24L2 72.5" stroke="#14202B" stroke-width="3"/><path d="M2 72.5A56 56 0 0 0 30 80" stroke="#14202B" stroke-width="1.5" stroke-dasharray="3 3"/></svg>';

// 실패를 화면에 알려 주는 띠
export function banner(el, msg) { el.hidden = !msg; el.textContent = msg || ''; }
