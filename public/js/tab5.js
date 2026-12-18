/* 5차시: 돌발상황 + 9개 항목 프롬프트 작성(바이브코딩) */
(function (root) {
  const App = root.App, S = root.Sched, SC = root.Scenarios;
  const { $, esc, state, save } = App;
  const ALLOWED_IMPORTS = ["random", "math", "itertools", "collections", "copy", "json"];
  const s5 = { init: null, cur: null, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: false, busy: false, lastLog: "", rounds: [], submitted: null };
  // 새로고침해도 활동 기록(시간표·변경 이력·제출 결과)이 유지되도록 localStorage(state.t5)에 저장
  const persist = () => { state.t5 = { init: s5.init, cur: s5.cur, scenarios: s5.scenarios, used: s5.used, rounds: s5.rounds, submitted: s5.submitted }; save(); };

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
  const fmt = (v) => (Number.isFinite(v) ? v : "-");
  const dcls = (d, lower) => (d === 0 ? "flat" : (lower ? d < 0 : d > 0) ? "up" : "down");
  const dtxt = (d) => (d === 0 ? "±0" : (d > 0 ? "▲" : "▼") + Math.abs(Math.round(d * 100) / 100));

  /* 회차별 시간표 변경 내역(실제로 바뀐 칸만 기록) */
  function changeLogHTML(rounds) {
    if (!rounds.length) return "<p class='muted small'>아직 시간표가 실제로 변경된 회차가 없습니다. 프롬프트를 실행해 시간표가 바뀌면 자동으로 기록됩니다.</p>";
    let rows = "";
    rounds.forEach((r) => r.changes.forEach((x, i) => {
      rows += `<tr>${i === 0 ? `<td rowspan="${r.changes.length}">${r.n}회차<br><small class="muted">${esc(r.time || "")}</small></td>` : ""}<td>${esc(x.c)}</td><td>${esc(x.fromSlot)}</td><td>${esc(x.fromSubj)}</td><td>${esc(x.toSlot)}</td><td>${esc(x.toSubj)}${x.replaced ? `<br><small class="muted">(원래 그 자리: ${esc(x.replaced)})</small>` : ""}</td>${i === 0 ? `<td rowspan="${r.changes.length}" class="notes"><b>${esc(r.source)}</b><br>${esc(r.prompt || "")}${r.reason ? `<br><small class="muted">${esc(r.reason)}</small>` : ""}</td><td rowspan="${r.changes.length}">${r.valid.base ? "✅ 필수 운영 조건 통과" : "❌"}<br><small>돌발상황 조건 ${r.valid.scnOk}/${r.valid.scnTotal} 충족</small>${r.valid.scnBad.length ? `<br><small class="muted">${esc(r.valid.scnBad.join(" / "))}</small>` : ""}</td>` : ""}</tr>`;
    }));
    return `<div class='table-wrap'><table class='data chg'><thead><tr><th>변경 회차</th><th>대상 학급</th><th>변경 전 요일·교시</th><th>변경 전 과목</th><th>변경 후 요일·교시</th><th>변경 후 과목</th><th>변경 이유 / 프롬프트</th><th>제약조건 검증</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class='small muted'>한 칸에서 과목이 바뀌면 같은 학급의 다른 칸에서도 반대로 바뀝니다(맞교환). 총 ${rounds.length}회, ${rounds.reduce((a, r) => a + r.changes.length, 0)}칸 변경</p>`;
  }
  /* 회차별 점수 변화: 저장된 시간표를 현재 체크리스트로 다시 계산하므로 항상 평가 알고리즘과 일치 */
  function scoreHistHTML(init, rounds, checklist) {
    const ev0 = S.evaluate(init, checklist);
    if (!ev0.hasItems) return "<p class='muted small'>체크리스트를 작성하고 '평가 항목으로 변환'하면 점수가 계산됩니다.</p>";
    const row = (label, ev, prev) => `<tr><td>${label}</td>${ev.classScores.map((v, i) => `<td class="num">${v}${prev ? ` <span class="delta ${dcls(v - prev.classScores[i])}">${dtxt(v - prev.classScores[i])}</span>` : ""}</td>`).join("")}<td class="num">${ev.avg}${prev ? ` <span class="delta ${dcls(ev.avg - prev.avg)}">${dtxt(ev.avg - prev.avg)}</span>` : ""}</td><td class="num">${ev.sd}${prev ? ` <span class="delta ${dcls(ev.sd - prev.sd, true)}">${dtxt(ev.sd - prev.sd)}</span>` : ""}</td></tr>`;
    let prev = ev0, body = row("초기", ev0, null);
    rounds.forEach((r) => { const ev = S.evaluate(r.after, checklist); body += row(r.n + "회차", ev, prev); prev = ev; });
    return `<div class='table-wrap'><table class='data'><thead><tr><th>회차</th>${S.CLASSES.map((c) => `<th>${esc(c)} 점수</th>`).join("")}<th>평균</th><th>표준편차</th></tr></thead><tbody>${body}</tbody></table></div><p class="small muted">괄호 옆 ▲▼는 직전 회차 대비 변화이며, 평균은 높을수록, 표준편차는 낮을수록 좋습니다.</p>`;
  }
  /* 학급별로 바뀐 칸을 '수업 이동'(변경 전 위치 → 변경 후 위치)으로 짝지어 기록 */
  const cellChanges = (a, b) => {
    const out = [];
    S.CLASSES.forEach((c, ci) => {
      const diff = []; for (let i = 0; i < S.N; i++) if (a[ci][i] !== b[ci][i]) diff.push(i);
      const used = new Set();
      diff.forEach((dst) => {
        const subj = b[ci][dst];
        const src = diff.find((s) => !used.has(s) && a[ci][s] === subj);
        if (src === undefined) return;
        used.add(src);
        out.push({ c, ci, fromSlot: S.slotLabel(src), fromSubj: subj, toSlot: S.slotLabel(dst), toSubj: subj, replaced: a[ci][dst] });
      });
    });
    return out;
  };

  /* ---------- 시작 ---------- */
  function start() {
    s5.init = S.generate();
    if (!s5.init) { $("#result5").innerHTML = "<div class='errbox'>조건을 만족하는 시간표를 만들지 못했습니다. 다시 시도해 주세요.</div>"; return; }
    Object.assign(s5, { cur: s5.init, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: true, lastLog: "", rounds: [], submitted: null });
    $("#err5").hidden = true; $("#aiReply").innerHTML = "";
    addScenario("기본");
    renderCards(); refresh();
  }
  function restore() {
    const t = state.t5;
    if (!t || !t.init || !t.cur || !Array.isArray(t.init) || !S.validate(t.cur).ok) return false;
    Object.assign(s5, { init: t.init, cur: t.cur, scenarios: t.scenarios || [], used: t.used || [], rounds: t.rounds || [], submitted: t.submitted || null, code: root.PyCode.DEFAULT5, pending: null, history: [], started: true, lastLog: "" });
    renderCards(); refresh();
    return true;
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
    const tgt = CARDS.find((c) => c.id === "target"), tx = (store("target").extra || "").trim();
    s5.promptMeta = (fillBase(tgt) + (tx ? " " + tx : "")).slice(0, 300);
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
    if (a) a.onclick = () => { const meta = { source: "AI 프롬프트", prompt: s5.promptMeta || "", reason: s5.pending.reason }; s5.code = s5.pending.code; s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>✅ 승인한 코드를 적용하고 실행했습니다.</p>"); run(undefined, meta); };
    if (rj) rj.onclick = () => { s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>제안을 거절했습니다. 프롬프트를 고쳐 다시 보내 보세요.</p>"); };
  }

  /* ---------- 실행 ---------- */
  async function run(code, meta) {
    code = typeof code === "string" ? code : s5.code;
    meta = meta || { source: "코드 실행", prompt: "", reason: "" };
    const err = $("#err5"); err.hidden = true; err.classList.remove("info");
    $("#status5").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "실행 중..." : "파이썬 실행 환경을 불러오는 중...");
    try {
      const r = await App.runner.run({ code, mode: "5", init: s5.cur, checklist: App.activeChecklist(), constraints: allCons(), seconds: 30 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, code) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : "") + "<p class='small'>오류가 나서 기존 시간표를 그대로 유지했습니다.</p>"; }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>편성 규칙(시수·교사 중복·고정 시간·이동수업)을 위반해 결과를 반영하지 않았습니다. 기존 시간표를 유지합니다.</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else {
        const mv = cellChanges(s5.cur, r.schedules);
        s5.lastLog = r.stdout || "";
        if (!mv.length) { err.hidden = false; err.classList.add("info"); err.innerHTML = "이번 실행에서는 시간표가 실제로 바뀌지 않았습니다. 그래서 변경 내역과 점수 기록에 추가하지 않았어요. 프롬프트의 수정 대상·제약 조건을 더 구체적으로 써 보세요."; }
        else {
          const res = S.checkConstraints(r.schedules, allCons());
          const bad = res.filter((x) => !x.ok);
          s5.rounds.push({
            n: s5.rounds.length + 1, time: new Date().toLocaleString("ko-KR"), source: meta.source, prompt: meta.prompt, reason: meta.reason,
            changes: mv, after: r.schedules,
            valid: { base: true, scnOk: res.length - bad.length, scnTotal: res.length, scnBad: bad.map((x) => x.text || "").slice(0, 3) },
          });
          s5.cur = r.schedules; persist();
        }
      }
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

    const ck = App.activeChecklist();
    const evI = evalOf(s5.init), evC = evalOf(s5.cur);
    // 직전 상태(수정 전): 마지막 회차 이전의 시간표. 아직 수정이 없으면 초기 시간표
    const prevSch = s5.rounds.length > 1 ? s5.rounds[s5.rounds.length - 2].after : s5.init;
    const evP = evalOf(prevSch), changed = s5.rounds.length > 0;
    const hi = changed ? prevSch : null;
    let scoreHTML;
    if (!evC.hasItems) scoreHTML = "<div class='banner'>체크리스트 작성 후 평가 가능합니다. 4차시에서 체크리스트를 작성하고 '평가 항목으로 변환'을 눌러 주세요(변환 결과는 5차시와 공통으로 사용됩니다).</div>";
    else {
      const r = (label, b, a, i0, lower) => `<tr><td>${label}</td><td class="num">${fmt(b)}</td><td class="num">${fmt(a)}</td><td class="num"><span class="delta ${dcls(a - b, lower)}">${dtxt(a - b)}</span></td><td class="num">${fmt(i0)} → ${fmt(a)} <span class="delta ${dcls(a - i0, lower)}">${dtxt(a - i0)}</span></td></tr>`;
      scoreHTML = `<div class='table-wrap'><table class='data'><thead><tr><th>구분</th><th>수정 전</th><th>수정 후</th><th>점수 변화</th><th>초기 대비</th></tr></thead><tbody>` +
        S.CLASSES.map((c, i) => r(c + " 점수", evP.classScores[i], evC.classScores[i], evI.classScores[i])).join("") +
        r("세 학급 평균", evP.avg, evC.avg, evI.avg) + r("점수 표준편차 (낮을수록 좋음)", evP.sd, evC.sd, evI.sd, true) + `</tbody></table></div>
        <p class="small muted">${changed ? `수정 전 = ${s5.rounds.length - 1 >= 1 ? (s5.rounds.length - 1) + "회차" : "초기"} 시간표, 수정 후 = ${s5.rounds.length}회차 시간표 (가장 최근 실행)` : "아직 수정이 없어 수정 전·후가 같습니다."} 평균은 높아질수록, 표준편차는 낮아질수록 긍정적입니다.</p>
        <h4>체크리스트 항목별 평가 결과</h4>${App.evalTableHTML(evC, evP)}`;
    }
    $("#result5").innerHTML =
      `<h4>1반 · 2반 · 3반 시간표 ${changed ? `<span class="tag ok">${s5.rounds.length}회차 반영됨</span>` : ""}</h4>
      <p class="small muted">${changed ? "파란 테두리가 방금 실행(마지막 회차)에서 바뀐 칸입니다." : "활동 시작 시 무작위로 만든 초기 시간표입니다. 프롬프트를 실행하면 이 3개 시간표 안의 과목 배치가 직접 바뀝니다."}</p>
      ${App.schedulesHTML(s5.cur, evC, hi)}${s5.lastLog && changed ? `<details><summary class="small">실행 로그</summary><div class="log">${esc(s5.lastLog)}</div></details>` : ""}
      <h4>시간표 수정 결과 및 점수 평가</h4>${scoreHTML}
      <h4>시간표 변경 내역</h4>${changeLogHTML(s5.rounds)}
      <h4>회차별 점수 변화 기록</h4>${scoreHistHTML(s5.init, s5.rounds, ck)}`;
    renderSubmit();
    persist();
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

  /* ---------- 최종 결과 제출 · 보고서 ---------- */
  function renderSubmit() {
    const box = $("#finalBody"); if (!box) return;
    const sub = s5.submitted;
    $("#submitBtn").textContent = sub ? "다시 제출하기 (덮어쓰기)" : "최종 결과 제출";
    if (!sub) {
      box.innerHTML = "<p class='muted small'>활동을 마치면 '최종 결과 제출'을 누르세요. 현재 1·2·3반 시간표와 점수, 그동안의 변경 내역·점수 변화가 자동으로 정리되어 최종 보고서가 만들어집니다. 제출 전까지는 자유롭게 수정할 수 있고, 제출 후에는 제출 당시의 결과가 따로 보존됩니다.</p>";
      return;
    }
    renderReport(sub, box);
  }

  function submitFinal() {
    const err = $("#submitMsg"); err.hidden = true;
    const v = S.validate(s5.cur);
    if (!v.ok) { err.hidden = false; err.innerHTML = "필수 운영 조건을 위반한 시간표는 확정할 수 없습니다.<ul>" + v.errors.slice(0, 5).map((e) => `<li>${esc(e)}</li>`).join("") + "</ul>"; return; }
    const ck = App.activeChecklist();
    if (!S.evaluate(s5.cur, ck).hasItems) { err.hidden = false; err.textContent = "체크리스트 작성 후 평가 가능합니다. 4차시에서 체크리스트를 '평가 항목으로 변환'한 뒤 제출해 주세요."; return; }
    if (!s5.rounds.length && !confirm("아직 시간표를 변경한 기록이 없습니다. 그래도 제출할까요?")) return;
    if (s5.submitted && !confirm("이미 제출한 결과가 있습니다. 현재 상태로 덮어쓸까요?")) return;
    const res = consStatus();
    s5.submitted = JSON.parse(JSON.stringify({
      at: new Date().toLocaleString("ko-KR"), checklist: ck, init: s5.init, final: s5.cur, rounds: s5.rounds,
      scenarios: s5.scenarios.map((sc) => ({ title: sc.title, level: sc.level, solved: scenarioSolved(sc, res), bad: sc.constraints.map((c) => (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 2).join(", ")).filter(Boolean).join(" / ") })),
    }));
    persist(); renderSubmit();
    $("#finalCard").scrollIntoView({ behavior: "smooth" });
  }

  function renderReport(sub, box) {
    const evI = S.evaluate(sub.init, sub.checklist), evF = S.evaluate(sub.final, sub.checklist);
    const solved = sub.scenarios.filter((s) => s.solved), unsolved = sub.scenarios.filter((s) => !s.solved);
    const base = S.validate(sub.final).ok;
    const goals = [
      [evF.avg > evI.avg, `평균 점수 향상: ${evI.avg} → ${evF.avg}`],
      [evF.sd < evI.sd, `학급 간 점수 편차(표준편차) 감소: ${evI.sd} → ${evF.sd}`],
      [unsolved.length === 0, `돌발상황 모두 해결 (${solved.length}/${sub.scenarios.length})`],
      [base, "필수 운영 조건(시수·교사·고정 교시·이동수업) 충족"],
    ];
    const achieved = goals.every((g) => g[0]);
    const stale = s5.rounds.length !== sub.rounds.length || JSON.stringify(s5.cur) !== JSON.stringify(sub.final);
    box.innerHTML = `<div class="banner ${achieved ? "ok" : ""}"><b>제출 완료</b> · ${esc(sub.at)} ${stale ? "<br>⚠ 제출 이후 시간표가 더 바뀌었습니다. 아래 보고서는 제출 당시의 결과이며, 최신 결과를 반영하려면 '다시 제출하기'를 누르세요." : ""}</div>
      <h4>1. 최종 1반 · 2반 · 3반 시간표</h4>${App.schedulesHTML(sub.final, evF, sub.init)}<p class="small muted">파란 테두리: 초기 시간표 대비 바뀐 칸</p>
      <h4>2. 초기 점수와 최종 점수 비교 / 3. 평균 / 4. 표준편차 변화</h4>
      <div class='table-wrap'><table class='data'><thead><tr><th>구분</th><th>초기</th><th>최종</th><th>변화</th></tr></thead><tbody>
      ${S.CLASSES.map((c, i) => `<tr><td>${c}</td><td class="num">${evI.classScores[i]}</td><td class="num">${evF.classScores[i]}</td><td class="num"><span class="delta ${dcls(evF.classScores[i] - evI.classScores[i])}">${dtxt(evF.classScores[i] - evI.classScores[i])}</span></td></tr>`).join("")}
      <tr><td><b>세 학급 평균</b></td><td class="num">${evI.avg}</td><td class="num">${evF.avg}</td><td class="num"><span class="delta ${dcls(evF.avg - evI.avg)}">${dtxt(evF.avg - evI.avg)}</span></td></tr>
      <tr><td><b>표준편차</b> (낮을수록 좋음)</td><td class="num">${evI.sd}</td><td class="num">${evF.sd}</td><td class="num"><span class="delta ${dcls(evF.sd - evI.sd, true)}">${dtxt(evF.sd - evI.sd)}</span></td></tr></tbody></table></div>
      <h4>5. 전체 시간표 변경 내역</h4>${changeLogHTML(sub.rounds)}
      <h4>6. 회차별 점수 변화 기록</h4>${scoreHistHTML(sub.init, sub.rounds, sub.checklist)}
      <h4>7. 체크리스트 항목별 개선 결과</h4>${App.evalTableHTML(evF, evI)}
      <h4>8. 최종 목표 달성 여부 — ${achieved ? "<span class='ok-t'>달성 ✅</span>" : "<span class='mid-t'>일부 미달성</span>"}</h4>
      <ul>${goals.map((g) => `<li>${g[0] ? "✅" : "❌"} ${esc(g[1])}</li>`).join("")}</ul>
      <div class="split"><div><h4>해결한 돌발상황 (${solved.length})</h4><ul>${solved.map((s) => `<li>✅ [${esc(s.level)}] ${esc(s.title)}</li>`).join("") || "<li class='muted'>없음</li>"}</ul></div>
      <div><h4>아직 해결되지 않은 문제 (${unsolved.length})</h4><ul>${unsolved.map((s) => `<li>❌ [${esc(s.level)}] ${esc(s.title)}<br><span class="small muted">${esc(s.bad)}</span></li>`).join("") || "<li class='muted'>없음</li>"}</ul></div></div>
      <h4>규칙 기반 피드백</h4><ul class="fb">${S.feedback(evF, sub.final).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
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
    $("#runDefault").onclick = () => { s5.code = root.PyCode.DEFAULT5; run(undefined, { source: "기본 알고리즘(AI 아님, 테스트용)", prompt: "스택·큐·선택정렬 기본 알고리즘 실행", reason: "" }); };
    $("#addScn").onclick = () => addScenario();
    $("#addScnAI").onclick = addScenarioAI;
    $("#submitBtn").onclick = submitFinal;
    $("#restart5").onclick = () => { if (confirm("5차시를 처음부터 다시 시작할까요? (새 시간표와 새 돌발상황으로 바뀌며, 변경 내역·점수 기록·제출한 결과도 모두 지워집니다. 작성한 프롬프트는 유지됩니다)")) start(); };
    renderCards();
  }

  function enter() {
    if (s5.started) return;
    App.checkAI().then(() => { if (!restore()) start(); });
  }
  root.Tab5 = { init, enter, refresh };
})(window);
