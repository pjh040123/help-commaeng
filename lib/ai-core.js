// AI 프록시 공통 로직 (로컬 server.js와 Vercel 서버리스 함수가 함께 사용)
// API 키는 서버 환경변수로만 사용하며 브라우저에 노출되지 않음
const env = (...k) => { for (const n of k) if (process.env[n]) return process.env[n]; return ""; };
// Vercel AI Gateway(OpenAI 호환) 우선: AI_GATEWAY_API_KEY 또는 배포 환경의 VERCEL_OIDC_TOKEN
const GATEWAY = "https://ai-gateway.vercel.sh/v1";
const cfg = () => {
  const gwKey = env("AI_GATEWAY_API_KEY", "VERCEL_OIDC_TOKEN");
  const key = env("AI_API_KEY", "OPENAI_API_KEY") || gwKey;
  const customBase = env("AI_BASE_URL", "AI_GATEWAY_BASE_URL", "OPENAI_BASE_URL");
  const useGateway = !customBase;
  const base = (customBase || (useGateway ? GATEWAY : "https://api.openai.com/v1")).replace(/\/$/, "");
  const isGw = base.indexOf("ai-gateway.vercel.sh") >= 0;
  let model = env("AI_MODEL", "AI_GATEWAY_MODEL", "OPENAI_MODEL") || (isGw ? "google/gemini-2.5-flash" : "gpt-4o-mini");
  if (isGw && model.indexOf("/") < 0) model = "openai/" + model;
  return { key, base, model, gateway: isGw };
};

const COMMON = `당신은 고등학교 1학년 학생들과 함께 학교 시간표를 설계하는 한국어 AI 협력자입니다.
학생의 정신건강과 학교의 구조적 문제(시간표)를 연결해 생각하도록 돕습니다. 학생 말을 무조건 따르지 말고 놓친 제약조건, 새로 생길 문제, 체크리스트와의 충돌을 알려 주세요.
시간표 규칙: 학급은 1·2·3반. 요일별 교시 월6/화5/수7/목5/금5(총 28칸). 과목(주당 시수/교사 수): 공국1 4/2, 공수1 4/2, 공영1 4/2, 통사1 3/1, 통과1 3/1, 정보 3/1(이동수업), 체육 2/1(이동수업), 미술 2/1(이동수업), 동아리 2(수6·7 고정), 창체 1(월1 고정).
교사가 1명인 과목은 같은 교시에 한 학급만, 2명인 과목은 최대 두 학급까지만 배정 가능. 같은 과목은 하루 최대 2시간. 어려운 과목은 공국1·공수1·공영1·통사1·통과1.
시간표 칸 번호는 0~27이며 요일 순서(월 0~5, 화 6~10, 수 11~17, 목 18~22, 금 23~27)로 이어집니다.
학생이 이해하기 쉬운 말투로, 학생이 스스로 생각하도록 질문을 곁들이세요.`;

const TASKS = {
  chat: `${COMMON}
당신은 파이썬 시간표 프로그램을 학생과 함께 수정합니다. 코드에는 solve(schedules, checklist) 함수가 있어야 하며 3개 학급(각 28칸 리스트)을 반환합니다.
코드에서 사용할 수 있는 도우미: violations(schedules), can_swap(schedules, ci, a, b), swapped(schedule, a, b), metric(schedule, 지표id), regenerate(), make_swap_queue(), slot_name(i), is_hard(과목), 상수 SLOTS/FIXED/HARD/DAYS, 그리고 random, deque, json. import, 파일 접근, eval/exec, 네트워크는 금지합니다.
학생의 메시지는 9개 항목(①역할·상황 ②자료구조 ③수정 대상 ④제약 조건 ⑤탐색 방법 ⑥알고리즘 ⑦실행 순서 ⑧예외 처리 ⑨평가·출력)으로 구성된 프롬프트이며, 미작성 항목이 있을 수 있습니다. 비어 있거나 모호한 항목은 짚어 주고, 요청이 구체적이면 solve 코드를 만드세요. 제약 조건 항목에 첨부된 전체 조건(기존 규칙, 돌발상황, 체크리스트)을 끝까지 지켜야 하며, 스택(수정 전 상태 저장·복원)·큐(탐색 순서)·선택정렬(학급 점수 정렬) 요청이 있으면 코드에 반영하세요. 현재 코드(currentCode)를 바탕으로 고치세요.
절차: ①요청 분석 ②현재 시간표·제약 확인 ③수정할 코드 부분 파악 ④수정 방향과 이유 ⑤코드 수정안 ⑥검증 방법 ⑦추가 개선 제안.
반드시 아래 JSON 객체 하나만 출력하세요(코드블록 없이).
{"reply":"학생에게 보여줄 설명(마크다운 가능)","alternatives":[{"title":"","pros":"","cons":""}],"risks":["새로 생길 수 있는 문제"],"questions":["학생에게 던지는 질문"],"code":"수정한 전체 파이썬 코드(수정이 필요 없으면 null)","codeReason":"코드를 이렇게 바꾼 이유","newScenarioHint":"새 돌발상황 제안(없으면 null)"}
학생이 아직 방향을 정하지 않았거나 선택지가 갈리는 경우에는 code를 null로 하고 대안을 비교해 질문하세요. 학생이 승인하기 전에는 코드가 자동 적용되지 않습니다.`,
  checklist: `${COMMON}
학생이 자연어로 쓴 시간표 체크리스트를 평가 가능한 항목으로 변환하세요. metric은 다음 중 하나여야 합니다:
hard_spread(어려운 과목 분산), hard_consecutive(어려운 과목 연속 방지), day_balance(요일별 부담 균형), mon_fri(월·금 부담 완화), repeat(같은 과목 하루 반복 방지), rest(휴식·활동 과목 분산), mobile_consecutive(이동수업 연속 방지), afternoon_hard(오후 어려운 과목 줄이기).
JSON 객체 하나만 출력: {"items":[{"name":"","importance":1~5,"description":"","metric":""}],"note":"변환하지 못한 문장이나 학생이 확인해야 할 점"}`,
  scenario: `${COMMON}
PBL 문제 상황처럼 현실적인 배경, 이해관계자, 원인, 제한 조건을 담은 돌발상황을 한 개 만드세요. 이미 발생한 상황과 현재 시간표 분석 결과를 반영하고, 이전 조건과 충돌할 수 있게 하되 해결 가능해야 합니다.
조건(constraints)은 아래 형식 중에서만 고르세요(days: 0=월~4=금, periods: 0부터 시작하는 교시 번호).
{"type":"teacher_off","subject":"공수1","days":[2]} 해당 요일 그 과목 교사 1명 부재
{"type":"room_closed","subject":"미술","days":[1]} 해당 요일 이동수업 공간 사용불가(정보·체육·미술)
{"type":"slot_restrict","days":[4],"periods":[4],"forbid":"core"} 해당 교시에 핵심 교과 배치 금지(또는 forbid에 과목 배열)
{"type":"max_hard_per_day","max":4} / {"type":"no_hard_run","len":3}
JSON 객체 하나만 출력: {"level":"기본|심화|도전","title":"","story":["문단1","문단2"],"stakeholders":"","keep":[""],"change":[""],"tasks":[""],"constraints":[{...,"text":"조건 설명"}]}`,
  feedback: `${COMMON}
주어진 평가 결과와 규칙 기반 계산값을 바탕으로 학생에게 구체적이고 따뜻한 피드백을 주세요. 숫자는 주어진 값을 그대로 쓰고 새로 계산하거나 바꾸지 마세요.
JSON 객체 하나만 출력: {"reply":"피드백(마크다운 가능)"}`,
};

function parseJsonLoose(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(t); } catch (e) { /* 재시도 */ }
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s >= 0 && e > s) { try { return JSON.parse(t.slice(s, e + 1)); } catch (x) { /* 무시 */ } }
  return null;
}

function status() { const c = cfg(); return { configured: !!c.key, model: c.key ? c.model : null, provider: c.key ? (c.gateway ? "Vercel AI Gateway" : "OpenAI 호환") : null }; }

// body: {task, messages, context} → {status, json}
async function handleAI(body) {
  const c = cfg();
  if (!c.key) return { status: 503, json: { error: "AI가 연결되어 있지 않습니다. 서버에 AI_GATEWAY_API_KEY(또는 AI_API_KEY) 환경변수를 설정하고 재배포해 주세요." } };
  const system = body && TASKS[body.task];
  if (!system) return { status: 400, json: { error: "알 수 없는 작업입니다." } };
  const messages = [{ role: "system", content: system }];
  if (body.context) messages.push({ role: "system", content: "현재 활동 상태(JSON):\n" + JSON.stringify(body.context) });
  (body.messages || []).slice(-20).forEach((m) => {
    if (m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string") messages.push({ role: m.role, content: m.content.slice(0, 12000) });
  });
  try {
    const r = await fetch(`${c.base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
      body: JSON.stringify({ model: c.model, messages, temperature: 0.4 }),
    });
    const raw = await r.text();
    let data = {};
    try { data = JSON.parse(raw); } catch (e) { /* JSON 아님 */ }
    if (!r.ok) {
      const em = (data.error && (data.error.message || data.error)) || data.message || raw.slice(0, 200) || "응답을 받지 못했습니다.";
      const hint = r.status === 401 || r.status === 403 ? " (API 키가 올바른지, AI Gateway 사용 권한/크레딧이 있는지 확인하세요)" : r.status === 404 || r.status === 400 ? ` (모델 이름 '${c.model}'을 확인하세요. 예: openai/gpt-4o-mini)` : "";
      return { status: 502, json: { error: `AI 서버 오류(${r.status}): ${typeof em === "string" ? em : JSON.stringify(em)}${hint}` } };
    }
    const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
    return { status: 200, json: { result: parseJsonLoose(text) || { reply: text } } };
  } catch (e) {
    return { status: 502, json: { error: "AI 서버에 연결하지 못했습니다: " + e.message } };
  }
}

module.exports = { handleAI, status };
