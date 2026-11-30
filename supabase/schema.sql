-- 휴지 알림판 · Supabase 설정
-- Supabase 대시보드 → SQL Editor 에 통째로 붙여 넣고 Run.

-- 1) 센서 측정값 원본 (F-01)
create table if not exists readings (
  id          bigint generated always as identity primary key,
  measured_at timestamptz not null default now(),
  stall_id    text not null,            -- M1~M6, W1~W6
  distance_cm real not null             -- 센서 무응답은 -1
);

-- 2) 모델 판단 결과 (F-02) — 화면들이 읽는 표
create table if not exists status (
  id            bigint generated always as identity primary key,
  decided_at    timestamptz not null default now(),
  stall_id      text not null,
  state         text not null check (state in ('full','ok','low','sensor_error','refilled')),
  prob          real,
  remaining_pct int,                    -- 10% 단위, 센서 이상이면 null
  full_cm       real,                   -- 그때 쓰던 새 롤 기준
  last_distance real
);
create index if not exists status_stall_time on status (stall_id, decided_at desc);

-- 3) 교체 기록 — 모델이 감지(source='model') / 담당자가 누름(source='staff') (F-02, F-04)
create table if not exists refills (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  stall_id   text not null,
  source     text not null check (source in ('model','staff')),
  full_cm    real                       -- 모델 감지일 때 새 롤 기준
);

-- 칸마다 가장 최근 판단 하나
create or replace view latest_status as
  select distinct on (stall_id) * from status order by stall_id, decided_at desc;

-- 접근 규칙(RLS): 누구나 읽기·추가만 가능, 수정·삭제는 불가
alter table readings enable row level security;
alter table status   enable row level security;
alter table refills  enable row level security;

drop policy if exists "read readings" on readings;  create policy "read readings" on readings for select using (true);
drop policy if exists "add readings"  on readings;  create policy "add readings"  on readings for insert with check (stall_id ~ '^[MW][1-6]$');
drop policy if exists "read status"   on status;    create policy "read status"   on status   for select using (true);
drop policy if exists "add status"    on status;    create policy "add status"    on status   for insert with check (stall_id ~ '^[MW][1-6]$');
drop policy if exists "read refills"  on refills;   create policy "read refills"  on refills  for select using (true);
drop policy if exists "add refills"   on refills;   create policy "add refills"   on refills  for insert with check (stall_id ~ '^[MW][1-6]$');

grant select on latest_status to anon;
