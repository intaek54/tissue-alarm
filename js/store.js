// 데이터 저장소: Supabase가 설정돼 있으면 Supabase, 아니면 데모(localStorage).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

// ---------- 데모: 같은 브라우저의 모든 화면이 localStorage를 함께 씀 ----------
const KEY = 'tissue-demo-v1';
const empty = () => ({ readings: [], status: [], refills: [] });
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || empty(); } catch { return empty(); } };
const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 저장 공간 부족 등 */ } };
const cutoff = h => new Date(Date.now() - h * 3600e3).toISOString();

const demo = {
  async latestStatus() {
    const by = {};
    for (const s of load().status) if (!by[s.stall_id] || s.decided_at > by[s.stall_id].decided_at) by[s.stall_id] = s;
    return Object.values(by);
  },
  async refillsSince(iso) {
    return load().refills.filter(r => r.created_at >= iso).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async lastModelRefills() { return load().refills.filter(r => r.source === 'model'); },
  async insertReading(row) { const d = load(); d.readings.push(row); d.readings = d.readings.slice(-1500); save(d); },
  async insertStatus(row) { const d = load(); d.status.push(row); d.status = d.status.filter(r => r.decided_at >= cutoff(6)).slice(-1500); save(d); },
  async insertRefill(row) { const d = load(); d.refills.push({ created_at: new Date().toISOString(), ...row }); save(d); },
  async reset() { save(empty()); },
};

// ---------- Supabase ----------
let sb = null;
async function client() {
  if (!sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return sb;
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const remote = {
  async latestStatus() { return must(await (await client()).from('latest_status').select('*')); },
  async refillsSince(iso) {
    return must(await (await client()).from('refills').select('*').gte('created_at', iso).order('created_at', { ascending: false }));
  },
  async lastModelRefills() {
    return must(await (await client()).from('refills').select('*').eq('source', 'model').order('created_at', { ascending: false }).limit(50));
  },
  async insertReading(row) { must(await (await client()).from('readings').insert(row)); },
  async insertStatus(row) { must(await (await client()).from('status').insert(row)); },
  async insertRefill(row) { must(await (await client()).from('refills').insert(row)); },
  async reset() { throw new Error('Supabase 데이터는 Supabase 화면(Table Editor)에서 지우세요.'); },
};

export const store = DEMO ? demo : remote;
