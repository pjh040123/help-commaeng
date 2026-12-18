/* 5차시: 돌발상황 + 9개 항목 프롬프트 작성(바이브코딩) */
(function (root) {
  const App = root.App, S = root.Sched, SC = root.Scenarios;
  const { $, esc, state, save } = App;
  const ALLOWED_IMPORTS = ["random", "math", "itertools", "collections", "copy", "json"];
  const s5 = { init: null, cur: null, mod: null, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: false, busy: false, lastLog: "" };

  /* {{키|안내}} 가 빈칸입니다. 학생이 채운 값이 그대로 프롬프트가 됩니다. */
  const CARDS = [
    { id: "role", title: "① 역할 부여와 상황 제시",
      need: "AI의 역할, 학급 수, 학급별 과목·주당 시수, 교사 수, 요일별 교시, 재구성 목적, 현재 돌발상황",
      guide: "예) 너는 고등학교의 시간표 편성을 담당하는 AI야. 현재 1학년 3개 학급의 시간표를 재구성해야 해. 각 학급은 주당 28시수로 운영되며, 교과별 교사 수와 고정 교시를 준수해야 해.",
      base: "너는 {{role|AI에게 줄 역할}}야. 현재 1학년 {{n|학급 수}}개 학급의 시간표를 재구성해야 해. 각 학급은 주당 {{hours|총 시수}}시수로 운영되고, 요일별 교시는 {{periods|월~금 교시 수}}이야. 이번에 재구성하는 목적은 {{goal|목적}}이야. 지금 발생한 돌발상황은 {{event|돌발상황 요약}}이야." },
    { id: "ds", title: "② 자료구조",
      need: "시간표를 학급·요일·교시 단위로 다차원 리스트로 관리하는 방법",
      guide: "예) 시간표는 학급, 요일, 교시의 3차원 구조를 갖는 다차원 리스트로 관리해줘. 이를 통해 특정 학급의 특정 요일과 교시를 선택하여 수정할 수 있도록 해줘.",
      base: "시간표는 {{dim|몇 차원 구조}} 다차원 리스트로 관리해줘. 가장 바깥 리스트의 인덱스는 {{i1|첫 번째 인덱스}}, 그다음은 {{i2|두 번째 인덱스}}, 마지막은 {{i3|세 번째 인덱스}}이야. 그래서 {{access|특정 칸을 수정하는 방법}} 방식으로 특정 학급의 특정 요일·교시를 바로 수정할 수 있어야 해. 각 학급 시간표는 서로 독립적으로 접근해야 해." },
    { id: "target", title: "③ 수정 대상",
      need: "수정할 학급·과목, 현재 요일·교시, 변경 희망 요일·교시",
      guide: "예) 1반의 공수1 수업을 월요일 3교시에서 목요일 2교시로 변경해줘.",
      base: "{{cls|학급}}의 {{subj|과목}} 수업을 {{fd|현재 요일}}요일 {{fp|현재 교시}}교시에서 {{td|희망 요일}}요일 {{tp|희망 교시}}교시로 변경해줘." },
    { id: "cons", title: "④ 제약 조건",
      need: "항상 지켜야 할 기본 조건, 새 돌발상황, 정신건강 체크리스트 (전체 조건은 프롬프트에 자동 첨부됩니다)",
      guide: "기존 조건을 AI가 잊지 않도록 전체 제약조건이 아래 '자동 첨부'에 포함됩니다. 그 밖에 특별히 강조할 조건을 직접 적어 보세요.",
      base: "과목별 주당 시수는 {{hours|지켜야 할 시수 조건}}하고, 교사는 {{teacher|교사 조건}}이어야 해. 이동수업 공간은 {{room|이동수업 조건}}, 월요일 1교시는 {{mon|고정 과목}}, 수요일 6~7교시는 {{wed|고정 과목}}로 고정해. 새로 발생한 돌발상황은 {{newev|돌발상황 조건}}을 반영하고, 정신건강 체크리스트는 {{chk|체크리스트 반영 방법}}." },
    { id: "search", title: "⑤ 탐색 방법",
      need: "변경 가능한 교시·이동 가능한 과목 탐색, 후보 범위, 대안 탐색",
      guide: "예) 현재 시간표에서 변경 가능한 교시를 탐색하고, 교사 배정과 고정 조건에 위배되지 않는 과목을 우선적으로 후보에 포함해줘.",
      base: "현재 시간표에서 {{slots|변경 가능한 교시 탐색 기준}}을 탐색하고, {{subjects|이동 가능한 과목 기준}}을 후보에 우선 포함해줘. 후보 범위는 {{range|탐색 범위}}이고, 후보가 막히면 {{alt|대안 탐색 방법}}." },
    { id: "algo", title: "⑥ 알고리즘",
      need: "스택(수정 전 저장·복원), 큐(탐색 순서), 선택정렬(학급 점수·개선 우선순위 정렬)",
      guide: "예) 스택은 수정 직전 시간표를 push하고 오류가 나면 pop해서 복원, 큐는 먼저 들어온 개선 대상부터 탐색, 선택정렬은 점수가 가장 낮은 학급부터 처리.",
      base: "스택은 {{stack|스택 사용 방법}}에 사용해줘(마지막에 넣은 것을 먼저 꺼내는 LIFO). 큐는 {{queue|큐 사용 방법}}에 사용해줘(먼저 넣은 것을 먼저 꺼내는 FIFO). 선택정렬은 {{sort|정렬할 대상}}을 {{order|정렬 방향}}으로 정렬해 {{use|정렬 결과 활용}}에 사용해줘." },
    { id: "order", title: "⑦ 실행 순서",
      need: "현재 분석 → 대상 탐색 → 후보 선정 → 변경 → 검증 → 취소 → 재탐색 → 확정 → 평가·출력",
      guide: "9단계 순서를 자신의 말로 구체화해 보세요. 어떤 자료구조를 어느 단계에서 쓰는지 적으면 더 좋아요.",
      base: "다음 순서로 진행해줘. 1) 현재 시간표 {{s1|분석할 내용}} 2) 수정이 필요한 {{s2|탐색 대상}} 탐색 3) 변경 가능한 교시 후보 {{s3|후보 선정 기준}} 4) 시간표 {{s4|변경 방법}} 5) 제약조건 {{s5|검증 내용}} 6) 오류가 나면 {{s6|취소 방법}} 7) {{s7|다른 후보 탐색 방법}} 8) 최종 시간표 {{s8|확정 조건}} 9) 학급별 {{s9|평가·출력 내용}}" },
    { id: "except", title: "⑧ 예외 처리",
      need: "교사 중복·고정 교시 위반·시수 불일치·이동수업 중복 시 변경 취소, 복원, 후보 재탐색, 해결 불가 안내",
      guide: "예) 교사 중복이 생기면 변경을 취소하고 스택에서 이전 시간표를 복원한 뒤 다른 후보를 탐색해줘. 후보가 없으면 해결 불가능한 조건을 알려줘.",
      base: "교사 중복이 발생하면 {{e1|처리 방법}}. 고정 교시를 위반하면 {{e2|처리 방법}}. 과목별 시수가 맞지 않으면 {{e3|처리 방법}}. 이동수업 공간이 겹치면 {{e4|처리 방법}}. 취소할 때는 {{restore|복원 방법}}하고, 이후 {{retry|다음 행동}}. 가능한 후보가 없으면 {{none|안내 방법}}." },
    { id: "out", title: "⑨ 평가 및 출력",
      need: "1·2·3반 시간표, 학급별 체크리스트 점수, 평균·표준편차, 변경 전후 비교, 해결 여부, 남은 문제",
      guide: "AI는 체크리스트를 기준으로 평균은 높이고 학급별 표준편차는 낮추는 방향으로 개선해야 합니다.",
      base: "결과는 {{fmt|출력 형식}}으로 출력해줘. 1반·2반·3반 시간표와 각 학급의 {{score|점수 종류}}, 세 학급의 평균과 {{sd|편차 지표}}를 보여줘. 변경 전후는 {{cmp|비교 방법}}하고, 돌발상황 해결 여부와 남은 문제점을 {{left|출력 방법}}. 평균 점수는 {{avg|목표}}, 학급 간 편차는 {{dev|목표}} 방향으로 개선해줘." },
  ];
  const BLANK_RE = /\{\{(\w+)\|([^}]*)\}\}/g;
  const blanksOf = (c) => Array.from(c.base.matchAll(BLANK_RE)).map((m) => ({ key: m[1], hint: m[2] }));
  const store = (id) => (state.prompt5[id] = state.prompt5[id] || { b: {}, extra: "" });
  const isDone = (c) => blanksOf(c).every((b) => (store(c.id).b[b.key] || "").trim());
  const fillBase = (c) => c.base.replace(BLANK_RE, (_, k, h) => ((store(c.id).b[k] || "").trim() || `(미작성: ${h})`));

  const allCons = () => s5.scenarios.reduce((a, s) => a.concat(s.constraints), []);
  const consStatus = (sch) => S.checkConstraints(sch || s5.cur, allCons());
  const evalOf = (sch) => S.evaluate(sch, App.activeChecklist());
  const scenarioSolved = (sc, res) => sc.constraints.every((c) => (res.find((r) => r.id === c.id) || {}).ok);

  function changes(a, b) {
    const out = [];
    S.CLASSES.forEach((c, ci) => { for (let i = 0; i < S.N; i++) if (a[ci][i] !== b[ci][i]) out.push({ c, slot: S.slotLabel(i), from: a[ci][i], to: b[ci][i] }); });
    return out;
  }
  const changesHTML = (a, b) => {
    const ch = changes(a, b);
    if (!ch.length) return "<p class='muted small'>변경된 칸이 없습니다.</p>";
    return `<div class='table-wrap'><table class='data chg'><thead><tr><th>학급</th><th>칸</th><th>변경 전</th><th>변경 후</th></tr></thead><tbody>${ch.map((x) => `<tr><td>${esc(x.c)}</td><td>${esc(x.slot)}</td><td>${esc(x.from)}</td><td>${esc(x.to)}</td></tr>`).join("")}</tbody></table></div><p class='small muted'>총 ${ch.length}칸 변경</p>`;
  };

  /* ---------- 시작 ---------- */
  function start() {
    s5.init = S.generate();
    if (!s5.init) { $("#result5").innerHTML = "<div class='errbox'>조건을 만족하는 시간표를 만들지 못했습니다. 다시 시도해 주세요.</div>"; return; }
    Object.assign(s5, { cur: s5.init, mod: null, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: true, lastLog: "" });
    $("#finalCard").hidden = true; $("#err5").hidden = true; $("#aiReply").innerHTML = "";
    addScenario("기본");
    renderCards(); refresh();
  }

  function addScenario(level) {
    const sc = SC.next(allCons(), s5.used, level || $("#level5").value || (s5.scenarios.length === 0 ? "기본" : s5.scenarios.length === 1 ? "심화" : "도전"), s5.cur)
      || SC.next(allCons(), s5.used, null, s5.cur);
    if (!sc) { $("#scnNote").textContent = "더 이상 추가할 수 있는 돌발상황이 없거나 조건이 서로 충돌해 해결 불가능합니다."; return false; }
    sc.source = "시스템(규칙 기반) 생성";
    pushScenario(sc);
    return true;
  }
  function pushScenario(sc) {
    s5.scenarios.push(sc); s5.used.push(sc.key);
    $("#scnNote").textContent = `새 돌발상황 추가: [${sc.level}] ${sc.title}. 기존 조건도 모두 함께 지켜야 합니다.` + (sc.conflicts && sc.conflicts.length ? " 기존 조건과 겹치는 부분이 있어요." : "");
    renderCards(); refresh();
  }

  function context() {
    const res = consStatus(), ev = evalOf(s5.cur);
    const sch = {}; S.CLASSES.forEach((c, i) => (sch[c] = s5.cur[i]));
    return {
      checklist: App.activeChecklist(), schedules: sch, 칸번호안내: "월0-5 화6-10 수11-17 목18-22 금23-27",
      evaluation: { classScores: ev.classScores, avg: ev.avg, sd: ev.sd, perItem: ev.per.map((p) => ({ name: p.name, scores: p.scores })) },
      scenarios: s5.scenarios.map((sc) => ({ title: sc.title, level: sc.level, solved: scenarioSolved(sc, res), conditions: sc.constraints.map((c) => ({ text: c.text, ok: (res.find((r) => r.id === c.id) || {}).ok, violations: (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 4) })) })),
      currentCode: s5.code.slice(0, 9000),
    };
  }

  function staticCheck(code) {
    const p = [];
    if (!/def\s+solve\s*\(\s*schedules\s*,\s*checklist\s*\)/.test(code)) p.push("solve(schedules, checklist) 함수가 있어야 합니다.");
    code.split("\n").forEach((l, i) => {
      const m = l.match(/^\s*(?:from\s+(\w+)|import\s+(\w+))/);
      if (m && !ALLOWED_IMPORTS.includes(m[1] || m[2])) p.push(`${i + 1}번째 줄: 허용되지 않은 import (${m[1] || m[2]})`);
    });
    if (/\b(open|eval|exec|compile|__import__|globals|locals|getattr|setattr|delattr|input|breakpoint)\s*\(/.test(code)) p.push("파일 접근·eval 등 위험한 함수는 사용할 수 없습니다.");
    if (/\b(os|sys|subprocess|js|pyodide|importlib)\s*\./.test(code) || /__\w+__/.test(code) || /\b_B\b|\b_run\b|\b_BASE\b/.test(code)) p.push("시스템에 접근하는 코드는 사용할 수 없습니다.");
    return p;
  }

  /* ---------- 프롬프트 ---------- */
  function constraintText() {
    const base = ["각 학급의 과목별 주당 시수 유지(공국1 4, 공수1 4, 공영1 4, 통사1 3, 통과1 3, 정보 3, 체육 2, 미술 2, 동아리 2, 창체 1 = 28)",
      "교사 중복 금지(교사 1명 과목은 같은 교시에 한 학급만, 2명 과목은 최대 두 학급)", "이동수업(정보·체육·미술) 공간 중복 금지",
      "월요일 1교시 창체 고정", "수요일 6~7교시 동아리 고정", "요일별 교시 수 준수(월6 화5 수7 목5 금5)"];
    const chk = App.activeChecklist();
    return "[기본 조건]\n" + base.map((t) => "- " + t).join("\n") +
      "\n[돌발상황 조건]\n" + (allCons().map((c) => "- " + c.text).join("\n") || "- (없음)") +
      "\n[정신건강 체크리스트]\n" + (chk.length ? chk.map((c) => `- ${c.name}(중요도 ${c.importance}): ${c.description || ""}`).join("\n") : "- (아직 변환된 체크리스트 없음)");
  }
  function buildPrompt() {
    return CARDS.map((c) => {
      const ex = (store(c.id).extra || "").trim();
      return `## ${c.title}\n${fillBase(c)}${ex ? "\n" + ex : ""}${c.id === "cons" ? "\n" + constraintText() : ""}`;
    }).join("\n\n");
  }

  function renderCards() {
    const box = $("#pcards"); if (!box) return;
    // 입력 중인 칸이 사라지지 않도록, 이미 만들어져 있으면 상태만 갱신
    if (box.dataset.built) { updatePrompt(); return; }
    box.dataset.built = "1";
    box.innerHTML = CARDS.map((c) => {
      const base = esc(c.base).replace(/\{\{(\w+)\|([^}]*)\}\}/g, (_, k, h) => `<input class="pb" data-c="${c.id}" data-k="${k}" placeholder="${h}" size="${Math.max(8, h.length * 1.6)}">`);
      return `<div class="pcard" id="pc-${c.id}"><h5><span>${c.title}</span><span class="pstat">작성 중</span></h5>
        <div class="need"><b>작성 내용:</b> ${esc(c.need)}</div>
        <div class="guide">💡 ${esc(c.guide)}</div>
        <div class="pbase">${base}</div>
        ${c.id === "cons" ? "<div class='small muted'>📎 자동 첨부: 기본 조건 + 돌발상황 조건 + 체크리스트(프롬프트 미리보기에서 확인)</div>" : ""}
        <textarea class="extra" data-c="${c.id}" placeholder="문장을 더 추가하거나 고쳐 쓰고 싶다면 여기에 적어 주세요(선택)"></textarea></div>`;
    }).join("");
    box.querySelectorAll("input.pb").forEach((el) => {
      el.value = store(el.dataset.c).b[el.dataset.k] || "";
      el.oninput = () => { store(el.dataset.c).b[el.dataset.k] = el.value; el.size = Math.max(el.placeholder.length * 1.6, el.value.length + 2, 8); save(); updatePrompt(); };
      el.size = Math.max(el.placeholder.length * 1.6, el.value.length + 2, 8);
    });
    box.querySelectorAll("textarea.extra").forEach((el) => {
      el.value = store(el.dataset.c).extra || "";
      el.oninput = () => { store(el.dataset.c).extra = el.value; save(); updatePrompt(); };
    });
    updatePrompt();
  }
  function updatePrompt() {
    let done = 0;
    CARDS.forEach((c) => {
      const d = isDone(c); if (d) done++;
      const el = $("#pc-" + c.id); if (!el) return;
      el.classList.toggle("done", d);
      el.querySelector(".pstat").textContent = d ? "작성 완료 ✓" : `작성 중 (${blanksOf(c).filter((b) => (store(c.id).b[b.key] || "").trim()).length}/${blanksOf(c).length})`;
      el.querySelectorAll("input.pb").forEach((i) => i.classList.toggle("filled", !!i.value.trim()));
    });
    $("#pprog").textContent = `작성 완료 ${done}/9`;
    $("#promptPreview").textContent = buildPrompt();
  }

  async function send() {
    if (s5.busy) return;
    if (!App.ai.configured) { $("#aiReply").innerHTML = "<div class='errbox'>AI가 연결되어 있지 않아 프롬프트를 보낼 수 없습니다. 서버에 AI_API_KEY를 설정해 주세요. (AI 없이 시간표 기능만 확인하려면 '기본 알고리즘 실행(테스트용)'을 쓸 수 있어요.)</div>"; return; }
    const open = CARDS.filter((c) => !isDone(c));
    if (open.length && !confirm(`아직 작성이 끝나지 않은 항목이 있어요:\n${open.map((c) => c.title).join("\n")}\n\n이대로 AI에게 보낼까요?`)) return;
    const text = buildPrompt();
    s5.busy = true; $("#sendPrompt").disabled = true;
    $("#aiReply").innerHTML = "<span class='spinner'></span>AI가 프롬프트를 분석하는 중...";
    try {
      const msgs = s5.history.concat([{ role: "user", content: text }]);
      const r = await App.callAI("chat", msgs, context());
      s5.history.push({ role: "user", content: text }, { role: "assistant", content: (r.reply || "") + (r.code ? "\n[코드 수정안 제시됨: " + (r.codeReason || "") + "]" : "") });
      s5.history = s5.history.slice(-6);
      await renderAIReply(r);
    } catch (e) { $("#aiReply").innerHTML = `<div class='errbox'>AI 오류: ${esc(e.message)}</div>`; }
    s5.busy = false; $("#sendPrompt").disabled = false;
  }

  async function renderAIReply(r) {
    let h = "<div class='banner ok'><b>🤖 AI 응답</b></div>" + App.md(r.reply || "");
    const alts = (r.alternatives || []).filter((a) => a && a.title);
    if (alts.length) h += "<div class='cap small'><b>가능한 대안 비교</b></div><ul>" + alts.map((a) => `<li><b>${esc(a.title)}</b> — 장점: ${esc(a.pros || "-")} / 주의: ${esc(a.cons || "-")}</li>`).join("") + "</ul>";
    if ((r.risks || []).length) h += "<div class='small'><b>⚠ 새로 생길 수 있는 문제</b></div><ul>" + r.risks.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if ((r.questions || []).length) h += "<div class='small'><b>🤔 생각해 볼 질문</b></div><ul>" + r.questions.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if (r.newScenarioHint) h += `<div class="small">💡 다음 돌발상황 아이디어: ${esc(r.newScenarioHint)}</div>`;
    s5.pending = null;
    if (r.code && typeof r.code === "string") {
      const problems = staticCheck(r.code);
      let syntax = { ok: true };
      if (!problems.length) { try { syntax = await App.runner.syntaxCheck(r.code); } catch (e) { syntax = { ok: false, msg: "문법 검사를 하지 못했습니다: " + e.message }; } }
      s5.pending = { code: r.code, reason: r.codeReason || "", problems, syntax };
      const ok = !problems.length && syntax.ok, d = App.diffHTML(s5.code, r.code);
      h += `<div class="proposal"><b>AI 코드 수정안</b> <span class="tag ${ok ? "ok" : "bad"}">${ok ? "사전 검증 통과" : "사전 검증 실패"}</span>
        <p class="small">${esc(r.codeReason || "")}</p>
        ${problems.length ? `<ul class="small">${problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${!syntax.ok ? `<p class="small">문법 오류${syntax.line ? ` (${syntax.line}번째 줄)` : ""}: ${esc(syntax.msg || "")}</p>` : ""}
        <p class="small muted">변경된 줄 ${d.changed}개 · 승인하기 전에는 코드가 바뀌지 않고, 실행 결과도 규칙 검증을 통과해야 반영됩니다.</p>${d.html}
        <div class="row gap wrap"><button class="btn primary" id="approve5" ${ok ? "" : "disabled"}>승인하고 실행</button><button class="btn ghost" id="reject5">거절</button></div></div>`;
    }
    $("#aiReply").innerHTML = h;
    const a = $("#approve5"), rj = $("#reject5");
    if (a) a.onclick = () => { s5.code = s5.pending.code; s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>✅ 승인한 코드를 적용하고 실행했습니다.</p>"); run(); };
    if (rj) rj.onclick = () => { s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>제안을 거절했습니다. 프롬프트를 고쳐 다시 보내 보세요.</p>"); };
  }

  /* ---------- 실행 ---------- */
  async function run(code) {
    if (s5.busy && code === undefined) { /* 전송 중이어도 승인 실행은 허용 */ }
    code = typeof code === "string" ? code : s5.code;
    const err = $("#err5"); err.hidden = true;
    $("#status5").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "실행 중..." : "파이썬 실행 환경을 불러오는 중...");
    try {
      const r = await App.runner.run({ code, mode: "5", init: s5.cur, checklist: App.activeChecklist(), constraints: allCons(), seconds: 30 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, code) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : ""); }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>편성 규칙(시수·교사 중복·고정 시간·이동수업)을 위반해 결과를 반영하지 않았습니다.</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else { s5.mod = r.schedules; s5.lastLog = r.stdout || ""; }
    } catch (e) { err.hidden = false; err.innerHTML = "실행 환경 오류: " + esc(e.message || e); }
    refresh();
  }

  /* ---------- 화면 ---------- */
  function problemsNow(sc, res) {
    const out = [];
    sc.constraints.forEach((c) => { const r = res.find((x) => x.id === c.id) || {}; if (!r.ok) out.push(`${c.text} — ${(r.violations || []).slice(0, 2).join(" / ")}`); });
    const ev = evalOf(s5.cur);
    ev.per.forEach((p) => p.scores.forEach((v, i) => { if (v < 60 && p.problems[i] && p.problems[i][0]) out.push(`${S.CLASSES[i]} · ${p.name}: ${p.problems[i][0]}`); }));
    return out.slice(0, 6);
  }
  function scenariosHTML(res) {
    const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
    return s5.scenarios.map((sc, i) => {
      const solved = scenarioSolved(sc, res), story = sc.story || [], pr = problemsNow(sc, res);
      return `<div class="scn ${solved ? "solved" : ""}"><span class="tag lv">${esc(sc.level)}</span><span class="tag ${solved ? "ok" : "bad"}">${solved ? "해결됨" : "미해결"}</span><span class="tag">${esc(sc.source || "")}</span>
        <h4>${i + 1}. ${esc(sc.title)}</h4>
        ${sc.conflicts && sc.conflicts.length ? `<div class="sec warn"><h6>⚠ 기존 조건과의 충돌·중복</h6><ul>${li(sc.conflicts)}</ul></div>` : ""}
        <div class="sec"><h6>1. 문제 발생 배경</h6>${esc(story[0] || "")}</div>
        <div class="sec"><h6>2. 현재 학교의 상황</h6>${story.slice(1).map((t) => `<p>${esc(t)}</p>`).join("") || "-"}${sc.stakeholders ? `<p class="small muted">이해관계자: ${esc(sc.stakeholders)}</p>` : ""}</div>
        <div class="sec"><h6>3. 문제를 해결해야 하는 이유</h6>${esc(sc.why || "학생들의 건강한 학교생활과 정상적인 학교 운영을 위해 해결이 필요합니다.")}</div>
        <div class="sec"><h6>4. 반드시 지켜야 하는 조건</h6><ul>${li(sc.keep)}</ul>
          <ul>${sc.constraints.map((c) => { const r = res.find((x) => x.id === c.id) || {}; return `<li>${r.ok ? "✅" : "❌"} ${esc(c.text)}</li>`; }).join("")}</ul></div>
        <div class="sec"><h6>5. 변경 가능한 조건</h6><ul>${li(sc.change)}</ul></div>
        <div class="sec"><h6>6. 해결 목표</h6><ul>${li(sc.tasks)}</ul></div>
        <div class="sec ${pr.length ? "bad" : ""}"><h6>7. 현재 시간표에 발생한 문제</h6>${pr.length ? `<ul>${pr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "발견된 문제가 없습니다."}</div></div>`;
    }).join("");
  }

  function refresh() {
    if (!s5.started) return;
    const res = consStatus();
    $("#scenarios5").innerHTML = scenariosHTML(res);
    $("#aiState").textContent = App.ai.configured ? `AI 연결됨 (${App.ai.model})` : "AI 미연결";
    const bn = $("#aiBanner");
    bn.hidden = false; bn.className = "banner" + (App.ai.configured ? " ok" : "");
    bn.innerHTML = App.ai.configured ? "AI가 연결되어 있습니다. 점수·검증은 AI가 아닌 규칙 기반 알고리즘으로 계산됩니다." : "⚠ AI가 연결되어 있지 않습니다. 프롬프트를 보내도 AI는 답하지 않습니다. 시간표 생성·점수 계산·자동 검증만 동작합니다. (서버 환경변수 <code>AI_API_KEY</code> 설정 필요)";
    $("#addScnAI").disabled = !App.ai.configured;
    const unsolved = res.filter((r) => !r.ok).length;
    $("#status5").textContent = unsolved ? `미해결 조건 ${unsolved}개` : "모든 조건 충족 ✅";
    $("#codeWrap").hidden = false; $("#codeView").textContent = s5.code;

    const evI = evalOf(s5.init), evC = evalOf(s5.cur), evM = s5.mod ? evalOf(s5.mod) : null;
    const tgt = evM || evC;
    const cmpBase = (a, b, inv) => `${a} → ${b} ${App.deltaHTML(b, a, inv)}`;
    $("#result5").innerHTML =
      `<h4>초기 시간표</h4>${App.schedulesHTML(s5.init, evI)}` +
      `<h4>수정된 시간표 ${s5.mod ? "(AI/알고리즘 실행 결과 미리보기)" : ""}</h4>` +
      (s5.mod ? App.schedulesHTML(s5.mod, evM, s5.cur) + `<div class="row gap wrap" style="margin:6px 0"><button class="btn primary" id="commit5">이 수정 결과를 최종 시간표로 반영</button><button class="btn ghost" id="discard5">버리기</button></div>` + (s5.lastLog ? `<div class="log">${esc(s5.lastLog)}</div>` : "")
        : "<p class='muted small'>아직 수정 결과가 없습니다. 프롬프트를 AI에게 보내고 코드 수정안을 승인하면 여기에 표시됩니다.</p>") +
      `<h4>최종 1·2·3반 시간표 (현재 반영된 시간표)</h4>${App.schedulesHTML(s5.cur, evC, s5.init)}` +
      `<h4>시간표 변경 내역</h4><p class="small muted">초기 시간표 → 최종 시간표</p>${changesHTML(s5.init, s5.cur)}` +
      (s5.mod ? `<p class="small muted">최종 시간표 → 수정된 시간표(반영 전)</p>${changesHTML(s5.cur, s5.mod)}` : "") +
      `<h4>점수 변화 (초기 → ${s5.mod ? "수정" : "최종"})</h4>
      <div class='table-wrap'><table class='data'><thead><tr><th>구분</th>${S.CLASSES.map((c) => `<th>${esc(c)}</th>`).join("")}<th>평균</th><th>표준편차</th></tr></thead><tbody>
      <tr><td>초기</td>${evI.classScores.map((v) => `<td>${v}</td>`).join("")}<td>${evI.avg}</td><td>${evI.sd}</td></tr>
      <tr><td>${s5.mod ? "수정" : "최종"}</td>${tgt.classScores.map((v, i) => `<td>${v} ${App.deltaHTML(v, evI.classScores[i])}</td>`).join("")}<td>${cmpBase(evI.avg, tgt.avg)}</td><td>${cmpBase(evI.sd, tgt.sd, true)}</td></tr></tbody></table></div>
      <h4>체크리스트별 평가 (${s5.mod ? "수정" : "최종"} 시간표)</h4>${App.evalTableHTML(tgt, evI)}`;
    const cm = $("#commit5"), dc = $("#discard5");
    if (cm) cm.onclick = () => { s5.cur = s5.mod; s5.mod = null; refresh(); };
    if (dc) dc.onclick = () => { s5.mod = null; refresh(); };
    if (!$("#finalCard").hidden) renderFinal();
  }

  async function addScenarioAI() {
    $("#scnNote").innerHTML = "<span class='spinner'></span>AI가 새로운 돌발상황을 만드는 중...";
    try {
      const r = await App.callAI("scenario", [{ role: "user", content: `현재 시간표와 지금까지의 돌발상황을 분석해 다음 돌발상황을 만들어 주세요. 난이도: ${$("#level5").value || "자동"}` }], context());
      const cons = (r.constraints || []).map((c) => normalizeCons(c)).filter(Boolean);
      if (!cons.length || !r.title) throw new Error("AI가 올바른 형식의 조건을 만들지 못했습니다. 다시 시도해 주세요.");
      if (!S.generate({ constraints: allCons().concat(cons) })) throw new Error("AI가 만든 상황이 기존 조건과 충돌해 해결 불가능합니다. 다시 시도해 주세요.");
      pushScenario({ key: "ai-" + Date.now(), level: ["기본", "심화", "도전"].includes(r.level) ? r.level : "심화", title: r.title, story: r.story || [], why: r.why, stakeholders: r.stakeholders, keep: r.keep, change: r.change, tasks: r.tasks, constraints: cons, conflicts: SC.conflicts(cons, allCons()), source: "AI 생성" });
    } catch (e) { $("#scnNote").textContent = e.message; }
  }
  function normalizeCons(c) {
    if (!c || typeof c !== "object") return null;
    const id = SC.cid("ai"), text = String(c.text || "AI 조건");
    const days = Array.isArray(c.days) ? c.days.filter((d) => Number.isInteger(d) && d >= 0 && d < 5) : null;
    if (c.type === "teacher_off" && S.SUBJECTS[c.subject] && S.SUBJECTS[c.subject].t && days && days.length) return { id, type: c.type, subject: c.subject, days, text };
    if (c.type === "room_closed" && S.MOBILE.includes(c.subject) && days && days.length && days.length < 4) return { id, type: c.type, subject: c.subject, days, text };
    if (c.type === "slot_restrict" && days && days.length && Array.isArray(c.periods) && c.periods.length && (c.forbid === "core" || (Array.isArray(c.forbid) && c.forbid.every((s) => S.SUBJECTS[s]))))
      return { id, type: c.type, days, periods: c.periods.filter((p) => Number.isInteger(p) && p >= 0 && p < 7), forbid: c.forbid, text };
    if (c.type === "max_hard_per_day" && Number(c.max) >= 4 && Number(c.max) <= 5) return { id, type: c.type, max: Number(c.max), text };
    if (c.type === "no_hard_run" && Number(c.len) >= 3 && Number(c.len) <= 4) return { id, type: c.type, len: Number(c.len), text };
    return null;
  }

  /* ---------- 최종 평가 ---------- */
  function renderFinal() {
    const res = consStatus(), evI = evalOf(s5.init), evF = evalOf(s5.cur);
    const solved = s5.scenarios.filter((sc) => scenarioSolved(sc, res)), unsolved = s5.scenarios.filter((sc) => !scenarioSolved(sc, res));
    const fb = S.feedback(evF, s5.cur);
    $("#finalBody").innerHTML = `<h4>최종 시간표</h4>${App.schedulesHTML(s5.cur, evF, s5.init)}<p class="small muted">파란 테두리: 활동 시작 시간표 대비 변경된 칸</p>
      <div class="split"><div><h4>기존(시작) 시간표</h4>${App.schedulesHTML(s5.init, evI)}</div>
      <div><h4>점수 변화</h4>${App.kpisHTML(evF, evI, "시작")}
      <p>평균 점수 변화: <b>${evI.avg} → ${evF.avg}</b> ${App.deltaHTML(evF.avg, evI.avg)}<br>학급별 점수 편차(표준편차) 변화: <b>${evI.sd} → ${evF.sd}</b> ${App.deltaHTML(evF.sd, evI.sd, true)}</p>
      <h4>체크리스트 평가 비교</h4>${App.evalTableHTML(evF, evI)}</div></div>
      <h4>시간표 변경 내역</h4>${changesHTML(s5.init, s5.cur)}
      <div class="split"><div><h4>해결한 돌발상황 (${solved.length})</h4><ul>${solved.map((s) => `<li>✅ [${esc(s.level)}] ${esc(s.title)}</li>`).join("") || "<li class='muted'>없음</li>"}</ul></div>
      <div><h4>아직 해결되지 않은 문제 (${unsolved.length})</h4><ul>${unsolved.map((s) => `<li>❌ [${esc(s.level)}] ${esc(s.title)}<br><span class="small muted">${esc(s.constraints.map((c) => (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 2).join(", ")).filter(Boolean).join(" / "))}</span></li>`).join("") || "<li class='muted'>없음</li>"}</ul></div></div>
      <h4>최종 피드백 (규칙 기반)</h4><ul class="fb">${fb.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <button class="btn" id="finalAI" ${App.ai.configured ? "" : "disabled title='AI 연결이 필요합니다'"}>AI 최종 피드백 받기</button><div id="finalAIout"></div>`;
    const b = $("#finalAI");
    if (b) b.onclick = async () => {
      $("#finalAIout").innerHTML = "<span class='spinner'></span>AI가 최종 피드백을 작성하는 중...";
      try {
        const r = await App.callAI("feedback", [{ role: "user", content: "5차시 활동의 최종 결과를 평가하고 피드백해 주세요." }], Object.assign(context(), { initialEvaluation: { classScores: evI.classScores, avg: evI.avg, sd: evI.sd }, solved: solved.map((s) => s.title), unsolved: unsolved.map((s) => s.title) }));
        $("#finalAIout").innerHTML = `<div class="banner ok"><b>AI 최종 피드백</b><br>${App.md(r.reply || "")}</div>`;
      } catch (e) { $("#finalAIout").innerHTML = `<div class="errbox">${esc(e.message)}</div>`; }
    };
  }

  function init() {
    $("#sendPrompt").onclick = send;
    $("#runDefault").onclick = () => { s5.code = root.PyCode.DEFAULT5; run(); };
    $("#addScn").onclick = () => addScenario();
    $("#addScnAI").onclick = addScenarioAI;
    $("#finalBtn").onclick = () => { $("#finalCard").hidden = false; renderFinal(); $("#finalCard").scrollIntoView({ behavior: "smooth" }); };
    $("#restart5").onclick = () => { if (confirm("5차시를 처음부터 다시 시작할까요? (새 시간표와 새 돌발상황, 작성한 프롬프트는 유지됩니다)")) start(); };
    renderCards();
  }

  function enter() { if (!s5.started) App.checkAI().then(start); }
  root.Tab5 = { init, enter, refresh };
})(window);
