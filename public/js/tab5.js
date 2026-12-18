/* 5차시: 돌발상황 + AI 바이브코딩 */
(function (root) {
  const App = root.App, S = root.Sched, SC = root.Scenarios;
  const { $, esc, state, save } = App;
  const ALLOWED_IMPORTS = ["random", "math", "itertools", "collections", "copy", "json"];
  const s5 = { init: null, cur: null, prev: null, scenarios: [], used: [], chat: [], pending: null, undoCode: null, lastLog: "", started: false, busy: false, ran: false };
  let editor;

  const allCons = () => s5.scenarios.reduce((a, s) => a.concat(s.constraints), []);
  const consStatus = (sch) => S.checkConstraints(sch || s5.cur, allCons());
  const evalNow = (sch) => S.evaluate(sch || s5.cur, App.activeChecklist());

  function scenarioSolved(sc, res) { return sc.constraints.every((c) => (res.find((r) => r.id === c.id) || {}).ok); }

  /* ---------- 시작 ---------- */
  function start() {
    s5.init = S.generate();
    if (!s5.init) { $("#result5").innerHTML = "<div class='errbox'>조건을 만족하는 시간표를 만들지 못했습니다. 다시 시도해 주세요.</div>"; return; }
    s5.cur = s5.init; s5.prev = null; s5.scenarios = []; s5.used = []; s5.chat = []; s5.pending = null; s5.lastLog = ""; s5.ran = false; s5.started = true;
    $("#finalCard").hidden = true; $("#err5").hidden = true;
    sys("새로운 활동이 시작되었습니다. 4차시와 같은 조건으로 새 시간표를 랜덤 생성했습니다(4차시 결과와 별개).");
    addScenario(false, "기본");
    chatSay("ai-note", App.ai.configured
      ? "안녕하세요! 저는 시간표를 함께 고민하는 AI 협력자예요. 왼쪽 돌발상황을 읽고, 어떻게 해결하고 싶은지 편하게 말해 주세요. 정확한 방법을 몰라도 괜찮아요. 🙂"
      : "");
    refresh();
  }

  function addScenario(silent, level) {
    const sc = SC.next(allCons(), s5.used, level || $("#level5").value || (s5.scenarios.length === 0 ? "기본" : s5.scenarios.length === 1 ? "심화" : "도전"), s5.cur)
      || SC.next(allCons(), s5.used, null, s5.cur);
    if (!sc) { $("#scnNote").textContent = "더 이상 추가할 수 있는 돌발상황이 없거나 조건이 서로 충돌해 해결 불가능합니다."; return false; }
    sc.source = "시스템(규칙 기반) 생성";
    pushScenario(sc, silent);
    return true;
  }
  function pushScenario(sc, silent) {
    s5.scenarios.push(sc); s5.used.push(sc.key);
    if (!silent) sys(`새 돌발상황이 추가되었습니다: [${sc.level}] ${sc.title}. 기존 조건도 모두 함께 지켜야 합니다.`);
    $("#scnNote").textContent = "";
    refresh();
  }

  /* ---------- 채팅 ---------- */
  function sys(t) { s5.chat.push({ role: "sys", html: esc(t) }); renderChat(); }
  function chatSay(kind, text) { if (text) { s5.chat.push({ role: "ai", html: App.md(text), text }); renderChat(); } }
  function renderChat() {
    const c = $("#chat");
    c.innerHTML = s5.chat.map((m) => `<div class="msg ${m.role}">${m.html}</div>`).join("");
    c.scrollTop = c.scrollHeight;
  }

  function context() {
    const res = consStatus(), ev = evalNow();
    const sch = {}; S.CLASSES.forEach((c, i) => (sch[c] = s5.cur[i]));
    return {
      checklist: App.activeChecklist(), schedules: sch, 칸번호안내: "월0-5 화6-10 수11-17 목18-22 금23-27",
      evaluation: { classScores: ev.classScores, avg: ev.avg, sd: ev.sd, perItem: ev.per.map((p) => ({ name: p.name, scores: p.scores })) },
      scenarios: s5.scenarios.map((sc) => ({ title: sc.title, level: sc.level, solved: scenarioSolved(sc, res), conditions: sc.constraints.map((c) => ({ text: c.text, ok: (res.find((r) => r.id === c.id) || {}).ok, violations: (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 4) })) })),
      currentCode: $("#code5").value.slice(0, 9000),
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

  async function send() {
    const input = $("#chatInput"), text = input.value.trim();
    if (!text || s5.busy) return;
    if (!App.ai.configured) {
      s5.chat.push({ role: "user", html: esc(text) });
      sys("AI가 연결되어 있지 않아 대화할 수 없습니다. 서버에 AI_API_KEY를 설정하고 다시 실행해 주세요. (지금은 직접 코드를 수정하거나 '현재 조건 점검'을 사용할 수 있어요.)");
      input.value = ""; return;
    }
    input.value = "";
    s5.chat.push({ role: "user", html: esc(text), text }); renderChat();
    s5.busy = true; $("#chatSend").disabled = true;
    const wait = { role: "ai", html: "<span class='spinner'></span>AI가 생각하는 중..." }; s5.chat.push(wait); renderChat();
    try {
      const history = s5.chat.filter((m) => (m.role === "user" || m.role === "ai") && m.text).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
      const r = await App.callAI("chat", history, context());
      s5.chat.splice(s5.chat.indexOf(wait), 1);
      renderAIReply(r);
    } catch (e) {
      s5.chat.splice(s5.chat.indexOf(wait), 1);
      sys("AI 오류: " + e.message);
    }
    s5.busy = false; $("#chatSend").disabled = false;
  }

  async function renderAIReply(r) {
    let h = App.md(r.reply || "");
    const alts = (r.alternatives || []).filter((a) => a && a.title);
    if (alts.length) h += "<div class='cap small'><b>가능한 대안 비교</b></div><ul>" + alts.map((a) => `<li><b>${esc(a.title)}</b> — 장점: ${esc(a.pros || "-")} / 주의: ${esc(a.cons || "-")}</li>`).join("") + "</ul>";
    if ((r.risks || []).length) h += "<div class='small'><b>⚠ 새로 생길 수 있는 문제</b></div><ul>" + r.risks.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if ((r.questions || []).length) h += "<div class='small'><b>🤔 생각해 볼 질문</b></div><ul>" + r.questions.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if (r.newScenarioHint) h += `<div class="small">💡 다음 돌발상황 아이디어: ${esc(r.newScenarioHint)}</div>`;
    if (r.code) h += "<div class='small'>📎 코드 수정안을 만들었어요. 오른쪽 '코드 수정 제안'에서 비교하고 승인해 주세요.</div>";
    s5.chat.push({ role: "ai", html: h, text: (r.reply || "") + (r.code ? "\n[코드 수정안 제시됨: " + (r.codeReason || "") + "]" : "") });
    renderChat();
    if (r.code && typeof r.code === "string") await setProposal(r.code, r.codeReason || "");
  }

  /* ---------- 코드 수정 제안 ---------- */
  async function setProposal(code, reason) {
    const problems = staticCheck(code);
    let syntax = { ok: true };
    if (!problems.length) { try { syntax = await App.runner.syntaxCheck(code); } catch (e) { syntax = { ok: false, msg: "문법 검사를 하지 못했습니다: " + e.message }; } }
    s5.pending = { code, reason, problems, syntax };
    renderProposal();
  }
  function renderProposal() {
    const box = $("#proposal"), p = s5.pending;
    if (!p) { box.innerHTML = ""; return; }
    const cur = $("#code5").value, d = App.diffHTML(cur, p.code);
    const ok = !p.problems.length && p.syntax.ok;
    box.innerHTML = `<div class="proposal"><b>🤖 AI 코드 수정 제안</b> <span class="tag ${ok ? "ok" : "bad"}">${ok ? "사전 검증 통과" : "사전 검증 실패"}</span>
      <p class="small">${esc(p.reason)}</p>
      ${p.problems.length ? `<ul class="small">${p.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${!p.syntax.ok ? `<p class="small">문법 오류${p.syntax.line ? ` (${p.syntax.line}번째 줄)` : ""}: ${esc(p.syntax.msg || "")}</p>` : ""}
      <p class="small muted">변경된 줄 ${d.changed}개 · 승인하기 전에는 현재 코드가 바뀌지 않습니다. 실행 결과도 규칙 검증을 통과해야 반영됩니다.</p>
      ${d.html}
      <div class="row gap wrap"><button class="btn primary" id="apply5" ${ok ? "" : "disabled"}>승인하고 코드에 반영</button>
      <button class="btn" id="applyRun5" ${ok ? "" : "disabled"}>승인 후 바로 실행</button><button class="btn ghost" id="reject5">거절</button></div></div>`;
    $("#reject5").onclick = () => { s5.pending = null; renderProposal(); sys("제안을 거절했습니다. 다른 방법을 AI와 이야기해 보세요."); };
    $("#apply5").onclick = () => applyProposal(false);
    $("#applyRun5").onclick = () => applyProposal(true);
  }
  function applyProposal(runNow) {
    const p = s5.pending; if (!p) return;
    s5.undoCode = $("#code5").value; $("#undo5").disabled = false;
    editor.set(p.code); s5.pending = null; renderProposal();
    sys("승인한 코드가 반영되었습니다." + (runNow ? " 바로 실행합니다." : " '현재 코드 실행'을 눌러 결과를 확인하세요."));
    if (runNow) run();
  }

  /* ---------- 실행 ---------- */
  async function run() {
    if (s5.busy) return;
    const code = $("#code5").value, err = $("#err5"); err.hidden = true;
    s5.busy = true; $("#run5").disabled = true;
    $("#status5").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "실행 중..." : "파이썬 실행 환경을 불러오는 중...");
    try {
      const r = await App.runner.run({ code, mode: "5", init: s5.cur, checklist: App.activeChecklist(), constraints: allCons(), seconds: 30 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, code) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : ""); }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>편성 규칙(시수·교사 중복·고정 시간·이동수업)을 위반해 결과를 반영하지 않았습니다.</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else { s5.prev = s5.cur; s5.cur = r.schedules; s5.lastLog = r.stdout || ""; s5.ran = true; }
    } catch (e) { err.hidden = false; err.innerHTML = "실행 환경 오류: " + esc(e.message || e); }
    s5.busy = false; $("#run5").disabled = false;
    refresh();
  }

  /* ---------- 화면 ---------- */
  function scenariosHTML(res) {
    return s5.scenarios.map((sc, i) => {
      const solved = scenarioSolved(sc, res);
      const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
      return `<div class="scn ${solved ? "solved" : ""}"><span class="tag lv">${esc(sc.level)}</span><span class="tag ${solved ? "ok" : "bad"}">${solved ? "해결됨" : "미해결"}</span><span class="tag">${esc(sc.source || "")}</span>
        <h4>${i + 1}. ${esc(sc.title)}</h4>${(sc.story || []).map((t) => `<p>${esc(t)}</p>`).join("")}
        ${sc.stakeholders ? `<p class="small muted">이해관계자: ${esc(sc.stakeholders)}</p>` : ""}
        <div class="cap">반드시 지켜야 할 조건</div><ul>${li(sc.keep)}</ul>
        <div class="cap">변경 가능한 조건</div><ul>${li(sc.change)}</ul>
        <div class="cap">해결해야 할 과제</div><ul>${li(sc.tasks)}</ul>
        <div class="cap">자동 검증 조건</div><ul>${sc.constraints.map((c) => { const r = res.find((x) => x.id === c.id) || {}; return `<li>${r.ok ? "✅" : "❌"} ${esc(c.text)}${r.ok ? "" : `<br><span class="small muted">${esc((r.violations || []).slice(0, 3).join(" / "))}${(r.violations || []).length > 3 ? " 외 " + (r.violations.length - 3) + "건" : ""}</span>`}</li>`; }).join("")}</ul></div>`;
    }).join("");
  }

  function refresh() {
    if (!s5.started) return;
    const res = consStatus(), ev = evalNow(), base = s5.prev ? evalNow(s5.prev) : evalNow(s5.init);
    $("#scenarios5").innerHTML = scenariosHTML(res);
    $("#aiState").textContent = App.ai.configured ? `AI 연결됨 (${App.ai.model})` : "AI 미연결";
    const bn = $("#aiBanner");
    bn.hidden = false;
    bn.className = "banner" + (App.ai.configured ? " ok" : "");
    bn.innerHTML = App.ai.configured ? "AI가 연결되어 있습니다. 점수·검증은 AI가 아닌 규칙 기반 알고리즘으로 계산됩니다." : "⚠ AI가 연결되어 있지 않습니다. 이 상태에서는 AI 대화·AI 코드 제안을 사용할 수 없고, 시간표 생성·점수 계산·코드 실행·자동 검증만 동작합니다. (서버 환경변수 <code>AI_API_KEY</code> 설정 필요)";
    $("#addScnAI").disabled = !App.ai.configured; $("#chatSend").disabled = s5.busy;
    const unsolved = res.filter((r) => !r.ok).length;
    $("#status5").textContent = unsolved ? `미해결 조건 ${unsolved}개` : "모든 조건 충족 ✅";
    $("#result5").innerHTML =
      `<h4>${s5.ran ? "실행 결과" : "현재 시간표"} · 평가 (규칙 기반)</h4>` + App.kpisHTML(ev, base, s5.prev ? "이전 결과" : "시작") +
      App.schedulesHTML(s5.cur, ev, s5.prev) +
      `<h4>자동 검증</h4><p>${["과목별 시수", "교사 중복", "고정 시간", "학급 시간표 충돌", "이동수업 공간"].map((t) => `<span class="tag ok">✓ ${t}</span>`).join("")}</p>` +
      (res.length ? "<div class='table-wrap'><table class='data'><thead><tr><th>돌발상황 조건</th><th>결과</th></tr></thead><tbody>" + res.map((r) => `<tr><td>${esc(r.text)}</td><td>${r.ok ? "✅ 충족" : "❌ " + esc(r.violations.slice(0, 2).join(" / "))}</td></tr>`).join("") + "</tbody></table></div>" : "") +
      "<h4>체크리스트별 평가</h4>" + App.evalTableHTML(ev, s5.prev ? evalNow(s5.prev) : null) +
      (s5.lastLog ? `<h4>실행 출력</h4><div class="log">${esc(s5.lastLog)}</div>` : "");
    if (!$("#finalCard").hidden) renderFinal();
  }

  /* ---------- 규칙 기반 점검 / AI 상황 생성 ---------- */
  function ruleCheck() {
    const res = consStatus(), ev = evalNow();
    const lines = res.length ? res.map((r) => `${r.ok ? "✅" : "❌"} ${r.text}${r.ok ? "" : " → " + r.violations.slice(0, 3).join(", ")}`) : ["아직 돌발상황 조건이 없습니다."];
    s5.chat.push({ role: "sys", html: "<b>규칙 기반 점검(AI 아님)</b><br>" + lines.map(esc).join("<br>") + "<br>" + esc(`평균 ${ev.avg}점 · 표준편차 ${ev.sd}`) + "<br>" + S.feedback(ev, s5.cur).map(esc).join("<br>") });
    renderChat();
  }

  async function addScenarioAI() {
    $("#scnNote").innerHTML = "<span class='spinner'></span>AI가 새로운 돌발상황을 만드는 중...";
    try {
      const r = await App.callAI("scenario", [{ role: "user", content: `현재 시간표와 지금까지의 돌발상황을 분석해 다음 돌발상황을 만들어 주세요. 난이도: ${$("#level5").value || "자동"}` }], context());
      const cons = (r.constraints || []).map((c) => normalizeCons(c)).filter(Boolean);
      if (!cons.length || !r.title) throw new Error("AI가 올바른 형식의 조건을 만들지 못했습니다. 다시 시도해 주세요.");
      if (!S.generate({ constraints: allCons().concat(cons) })) throw new Error("AI가 만든 상황이 기존 조건과 충돌해 해결 불가능합니다. 다시 시도해 주세요.");
      pushScenario({ key: "ai-" + Date.now(), level: ["기본", "심화", "도전"].includes(r.level) ? r.level : "심화", title: r.title, story: r.story || [], stakeholders: r.stakeholders, keep: r.keep, change: r.change, tasks: r.tasks, constraints: cons, source: "AI 생성" });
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
    const res = consStatus(), chk = App.activeChecklist();
    const evI = S.evaluate(s5.init, chk), evF = S.evaluate(s5.cur, chk);
    const solved = s5.scenarios.filter((sc) => scenarioSolved(sc, res)), unsolved = s5.scenarios.filter((sc) => !scenarioSolved(sc, res));
    const fb = S.feedback(evF, s5.cur);
    $("#finalBody").innerHTML = `<h4>최종 시간표</h4>${App.schedulesHTML(s5.cur, evF, s5.init)}<p class="small muted">파란 테두리: 활동 시작 시간표 대비 변경된 칸</p>
      <div class="split"><div><h4>기존(시작) 시간표</h4>${App.schedulesHTML(s5.init, evI)}</div>
      <div><h4>점수 변화</h4>${App.kpisHTML(evF, evI, "시작")}
      <p>평균 점수 변화: <b>${evI.avg} → ${evF.avg}</b> ${App.deltaHTML(evF.avg, evI.avg)}<br>학급별 점수 편차(표준편차) 변화: <b>${evI.sd} → ${evF.sd}</b> ${App.deltaHTML(evF.sd, evI.sd, true)}</p>
      <h4>체크리스트 평가 비교</h4>${App.evalTableHTML(evF, evI)}</div></div>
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
    editor = App.bindEditor($("#code5"), $("#gutter5"), (v) => { state.code5 = v; save(); });
    editor.set(state.code5);
    $("#run5").onclick = run;
    $("#chatSend").onclick = send;
    $("#chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    $("#ruleCheck").onclick = ruleCheck;
    $("#addScn").onclick = () => { if (!addScenario(false)) return; };
    $("#addScnAI").onclick = addScenarioAI;
    $("#undo5").onclick = () => { if (s5.undoCode != null) { editor.set(s5.undoCode); s5.undoCode = null; $("#undo5").disabled = true; sys("이전 코드로 되돌렸습니다."); } };
    $("#reset5").onclick = () => { if (confirm("현재 코드가 기본 코드로 바뀝니다. 계속할까요?")) { s5.undoCode = $("#code5").value; $("#undo5").disabled = false; editor.set(root.PyCode.DEFAULT5); } };
    $("#finalBtn").onclick = () => { $("#finalCard").hidden = false; renderFinal(); $("#finalCard").scrollIntoView({ behavior: "smooth" }); };
    $("#restart5").onclick = () => { if (confirm("5차시를 처음부터 다시 시작할까요? (새 시간표와 새 돌발상황)")) start(); };
    $("#code5").addEventListener("input", renderProposal);
  }

  // 5차시 탭에 처음 들어올 때 새 활동 시작
  function enter() { if (!s5.started) App.checkAI().then(start); }
  root.Tab5 = { init, enter, refresh };
})(window);
