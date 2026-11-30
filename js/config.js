// ===== 여기만 고치면 됩니다 =====
// Supabase 프로젝트 설정(Project Settings → API)의 URL과 anon(공개) 키.
// 비워 두면 '데모 모드'로 동작해요: 이 브라우저 안에서만 가짜 데이터로 돌아갑니다.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

export const PLACE = '신암관 3층';
export const FULL_CM = 9.4;          // 새 롤 기준값(처음 값). 교체가 감지되면 모델이 칸마다 다시 잡아요.
export const STALE_MIN = 15;         // 이 시간(분) 넘게 새 판단이 없으면 '점검'으로 보여 줘요.
export const REFRESH_SEC = 60;       // 학생·담당자 화면 새로 고침 간격(초)

export const STALLS = [
  ...[1, 2, 3, 4, 5, 6].map(n => ({ id: `M${n}`, room: 'men', n })),
  ...[1, 2, 3, 4, 5, 6].map(n => ({ id: `W${n}`, room: 'women', n })),
];
export const ROOM_NAME = { men: '남자 화장실', women: '여자 화장실' };
