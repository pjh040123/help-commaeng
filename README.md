# 컴맹쌤을 도와줘!

고1 보건·수학·정보 융합수업용 웹앱 (4차시: 번호 빈칸(스택·큐·선택정렬) 코딩으로 시간표 재구성 / 5차시: 9개 항목 프롬프트로 AI에게 요청하는 바이브코딩).

4차시 코드를 실행하면 실제 실행 기록(trace)을 바탕으로 선택 정렬·큐·요일별 스택(월~금 5개 + 임시 스택, append/pop)·과목 이동·점수 변화를 단계별로 재생하는 시각화(`public/js/viz4.js`)가 표시됩니다. 선택 정렬로 정한 학급 순서를 큐(FIFO)에 넣고 하나씩 꺼내, 꺼낸 학급을 요일별 스택 5개(1교시=BOTTOM, 마지막 교시=TOP)로 개선합니다(학급당 최대 80회 탐색), 상세 기록은 첫 라운드만 저장합니다. 빈칸 1~5 (정렬 1~2, 학급 큐 3, 요일 스택 pop/append 교환 4~5)에는 힌트와 정답이 함께 표시됩니다.

## Vercel 배포
1. 이 폴더를 GitHub에 올리거나 `npx vercel` 로 배포합니다. (Framework: Other — `vercel.json`이 빌드 설정을 포함)
2. 빌드 시 `scripts/copy-pyodide.js` 가 파이썬 실행 환경(Pyodide)을 `public/pyodide`로 복사합니다. 브라우저에서 파이썬이 실행되므로 서버 부담이 없습니다.
3. AI를 쓰려면 Vercel 프로젝트 Settings → Environment Variables 에 `AI_GATEWAY_API_KEY`(Vercel AI Gateway 키; 모델은 `AI_MODEL=openai/gpt-4o-mini` 형식)를 등록하고 재배포합니다. 일반 OpenAI 호환 서비스는 `AI_API_KEY`+`AI_BASE_URL`을 씁니다. 키는 `api/ai.js` 서버리스 함수에서만 사용됩니다.

## 실행 (로컬)
```
npm install
npm start          # http://localhost:3000
```

## AI 연결 (선택)
API 키는 서버에서만 사용되며 브라우저로 전달되지 않습니다. 환경변수 또는 `.env` 파일에 설정합니다.
```
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1   # OpenAI 호환 /chat/completions
AI_MODEL=gpt-4o-mini
```
키가 없으면 화면에 "AI 미연결"이 표시되고 AI 대화 기능은 비활성화됩니다. 시간표 생성·점수 계산·코드 실행·자동 검증은 AI 없이(규칙 기반) 동작합니다.

## 구조
- `public/js/schedule.js` 시간표 생성(백트래킹)·검증·평가 / `scenarios.js` 돌발상황 / `pycode.js` 파이썬 코드 템플릿 / `pyrunner.js` 브라우저 내 파이썬(Pyodide)
- `server.js` 정적 서버 + `/api/ai` 프록시
- 테스트: `node test\gen.test.js`, `scen.test.js`, `py.test.js`
