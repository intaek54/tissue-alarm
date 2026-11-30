# 휴지 알림판

화장실 칸에 들어가기 전에 휴지가 있는 칸을 알려 주는 웹 서비스 (PPSD · 신암관 3층).
휴지 홀더 위 micro:bit 초음파 센서 → 수신 노트북에서 HAIP 모델이 상태 판단 → Supabase → 학생·담당자 화면.

| 주소 | 화면 | 어디에 | 기능 |
| --- | --- | --- | --- |
| `/` | 홈 | — | 화면 고르기 |
| `/men`, `/women` | 학생 화면 | 화장실 입구 화면 | F-03 칸 6개 평면도, 쓸 수 있는 칸 수 |
| `/staff` | 담당자 | 사무실 노트북 | F-04 갈 칸·점검 칸, 교체함, 오늘 기록 |
| `/receiver` | 수신 | micro:bit 꽂은 노트북 | F-01 측정값 받기·저장, F-02 모델 판단·자동 보정 |

## 먼저 데모로 보기 (설치 없음)
`js/config.js` 의 Supabase 칸이 비어 있으면 **데모 모드**예요. 같은 브라우저 안에서만 가짜 센서 12개로 돌아가요.
```bash
python3 -m http.server 8000      # 이 폴더에서 실행 (파일을 더블클릭해 열면 안 돼요)
```
1. http://localhost:8000/receiver.html → **데모 시작** (5분이 1초로 흘러요)
2. 다른 탭에서 `men.html`, `women.html`, `staff.html` 을 열어 보세요.

## 실제로 설치하기
1. **Supabase**: 새 프로젝트 → SQL Editor 에 `supabase/schema.sql` 붙여 넣고 Run.
   Project Settings → API 의 URL 과 anon 키를 `js/config.js` 에 넣어요. (anon 키는 공개용이라 화면 코드에 있어도 괜찮아요. 쓰기 범위는 RLS로 막혀 있어요.)
2. **Vercel**: 이 폴더를 GitHub 저장소에 올리고 Vercel 에서 Import → 그대로 Deploy (빌드 명령 없음).
3. **micro:bit**: `microbit/sensor.ts` 를 칸마다 굽되 `STALL` 을 바꿔요(M1~M6, W1~W6). `microbit/receiver.ts` 는 하나만 구워 노트북에 꽂아요.
4. 수신 노트북에서 크롬으로 `/receiver` → **마이크로비트 연결** → micro:bit 선택. 창을 켜 둬요.
5. 입구 화면에 `/men`, `/women`, 사무실에 `/staff` 를 열어 둬요. 1분마다 새로 고침돼요.

센서가 한 칸에만 있으면 나머지 칸은 "센서 없음"으로 보여요.

## 모델 (HAIP에게 받음)
- `model/tissue_model.json`: 결정 트리(깊이 4). 최근 1시간 거리값 12개 → 넉넉·보통·부족·점검·교체 + 확률
- `js/model.js`: 브라우저에서 실행 (`judge`). 학습과 같게 '최근 1시간'과 '그 앞 1시간'을 비교해요.
- 교체를 감지하면 그 거리를 칸마다 새 롤 기준으로 저장해요(자동 보정, 이 노트북의 localStorage + refills 표).
- 재학습하면 `tissue_model.json` 만 바꿔 다시 배포해요.

## 설정 (`js/config.js`)
`PLACE` 장소 이름 · `FULL_CM` 새 롤 기준 처음 값 · `STALE_MIN` 이 시간 넘게 판단이 없으면 '점검' · `REFRESH_SEC` 화면 새로 고침 간격 · `STALLS` 칸 목록
