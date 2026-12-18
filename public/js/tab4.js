/* 4차시: 체크리스트 + 빈칸 코드 + 결과 */
(function (root) {
  const { $, esc, state, save } = root.App;
  const App = root.App, S = root.Sched;
  let init4 = null, cur4 = null, prev4 = null, lastLog = "", running = false, editor;

  /* ---------- 체크리스트 ---------- */
  function renderChecklist() {
    const tb = $("#chkTable tbody");
    tb.innerHTML = state.checklist.map((it, i) => `<tr data-i="${i}">
      <td><input type="text" data-f="name" value="${esc(it.name)}"></td>
      <td><select data-f="importance">${[1, 2, 3, 4, 5].map((n) => `<option ${Number(it.importance) === n ? "selected" : ""}>${n}</option>`).join("")}</select></td>
      <td><input type="text" data-f="description" value="${esc(it.description || "")}" placeholder="평가 기준"></td>
      <td><select data-f="metric">${S.METRIC_IDS.map((m) => `<option value="${m}" ${it.metric === m ? "selected" : ""} title="${esc(S.METRICS[m].desc)}">${S.METRICS[m].label}</option>`).join("")}</select></td>
      <td><button class="btn small-btn" data-del="1">삭제</button></td></tr>`).join("");
  }
  function onChecklistChange() { save(); refresh(); if (root.Tab5 && root.Tab5.refresh) root.Tab5.refresh(); }

  function bindChecklist() {
    const tb = $("#chkTable tbody");
    tb.addEventListener("input", (e) => {
      const tr = e.target.closest("tr"); if (!tr) return;
      const it = state.checklist[+tr.dataset.i], f = e.target.dataset.f;
      if (!f) return;
      it[f] = f === "importance" ? Number(e.target.value) : e.target.value;
      if (f === "metric") { const d = S.METRICS[it.metric]; if (d && !it.description) { it.description = d.desc; } }
      onChecklistChange();
    });
    tb.addEventListener("click", (e) => {
      if (!e.target.dataset.del) return;
      state.checklist.splice(+e.target.closest("tr").dataset.i, 1); renderChecklist(); onChecklistChange();
    });
    $("#chkAdd").onclick = () => { state.checklist.push({ name: "", importance: 3, description: "", metric: "hard_spread" }); renderChecklist(); onChecklistChange(); };
    $("#chkExample").onclick = () => { state.checklist = JSON.parse(JSON.stringify(App.EXAMPLES)); renderChecklist(); onChecklistChange(); };
    $("#chkConvert").onclick = () => {
      const lines = $("#chkText").value.split("\n").map((l) => l.replace(/^\s*[-•\d.)]+\s*/, "").replace(/^예\)\s*/, "").trim()).filter(Boolean);
      if (!lines.length) { $("#chkNote").textContent = "변환할 문장을 입력해 주세요."; return; }
      lines.forEach((l) => { const m = S.guessMetric(l); state.checklist.push({ name: l, importance: 3, description: S.METRICS[m].desc, metric: m }); });
      $("#chkText").value = "";
      $("#chkNote").textContent = `${lines.length}개 항목을 키워드 규칙으로 변환했습니다(AI 아님). 오른쪽 표에서 평가 유형이 맞는지 확인하고 고쳐 주세요.`;
      renderChecklist(); onChecklistChange();
    };
    $("#chkAI").onclick = async () => {
      const text = $("#chkText").value.trim();
      if (!text) { $("#chkNote").textContent = "변환할 문장을 입력해 주세요."; return; }
      $("#chkNote").innerHTML = "<span class='spinner'></span>AI가 체크리스트를 분석하는 중...";
      try {
        const r = await App.callAI("checklist", [{ role: "user", content: text }]);
        const items = (r.items || []).filter((x) => S.METRICS[x.metric]);
        items.forEach((x) => state.checklist.push({ name: x.name, importance: Math.min(5, Math.max(1, Number(x.importance) || 3)), description: x.description || "", metric: x.metric }));
        $("#chkNote").textContent = `AI가 ${items.length}개 항목으로 변환했습니다. 표에서 직접 확인하고 수정하세요.` + (r.note ? " 참고: " + r.note : "");
        $("#chkText").value = "";
        renderChecklist(); onChecklistChange();
      } catch (e) { $("#chkNote").textContent = e.message; }
    };
  }

  /* ---------- 결과 ---------- */
  function refresh() {
    if (!cur4) return;
    const chk = App.activeChecklist();
    const ev = S.evaluate(cur4.schedules, chk);
    const evPrev = prev4 ? S.evaluate(prev4, chk) : null;
    const evInit = S.evaluate(init4, chk);
    const isInit = cur4.schedules === init4;
    const base = evPrev || (isInit ? null : evInit);
    $("#status4").textContent = isInit ? "초기 시간표 (코드를 실행해 개선해 보세요)" : "개선된 시간표";
    $("#result4").innerHTML =
      `<h4>${isInit ? "초기 시간표" : "코드 실행 결과"} · 평가 (규칙 기반)</h4>` +
      App.kpisHTML(ev, base, evPrev ? "이전 결과" : "초기") +
      (isInit ? "" : `<p class="small muted">초기 시간표: 평균 ${evInit.avg}점 / 표준편차 ${evInit.sd}${prev4 ? ` · 이전 결과: 평균 ${evPrev.avg}점 / 표준편차 ${evPrev.sd}` : ""}</p>`) +
      App.schedulesHTML(cur4.schedules, ev, prev4 || (isInit ? null : init4)) +
      "<h4>체크리스트별 세부 평가</h4>" + App.evalTableHTML(ev, base) +
      "<h4>피드백</h4>" + App.feedbackHTML(ev, cur4.schedules) +
      `<div class="row gap"><button class="btn small-btn" id="fb4ai" ${App.ai.configured ? "" : "disabled title='AI 연결이 필요합니다'"}>AI 피드백 받기</button></div><div id="fb4out"></div>` +
      (lastLog ? `<h4>실행 기록</h4><div class="log">${esc(lastLog)}</div>` : "");
    const b = $("#fb4ai");
    if (b) b.onclick = async () => {
      $("#fb4out").innerHTML = "<span class='spinner'></span>AI 피드백 생성 중...";
      try {
        const r = await App.callAI("feedback", [{ role: "user", content: "이 시간표 결과에 대해 피드백을 주세요." }], { checklist: chk, schedules: cur4.schedules, evaluation: { classScores: ev.classScores, avg: ev.avg, sd: ev.sd }, ruleFeedback: S.feedback(ev, cur4.schedules) });
        $("#fb4out").innerHTML = `<div class="banner ok"><b>AI 피드백</b><br>${App.md(r.reply || "")}</div>`;
      } catch (e) { $("#fb4out").innerHTML = `<div class="errbox">${esc(e.message)}</div>`; }
    };
  }

  function newInit() {
    init4 = S.generate();
    if (!init4) { $("#result4").innerHTML = "<div class='errbox'>조건을 만족하는 시간표를 만들지 못했습니다. 다시 시도해 주세요.</div>"; return; }
    cur4 = { schedules: init4 }; prev4 = null; lastLog = "";
    $("#err4").hidden = true;
    refresh();
  }

  /* ---------- 실행 ---------- */
  async function run() {
    if (running) return;
    const code = $("#code4").value, err = $("#err4");
    err.hidden = true;
    const lines = code.split("\n");
    const bi = lines.findIndex((l) => /_{4,}/.test(l));
    if (bi >= 0) {
      err.hidden = false;
      err.innerHTML = `<b>아직 채우지 않은 빈칸이 있어요 (${bi + 1}번째 줄)</b><pre>${esc(lines[bi].trim())}</pre><div>💡 ______ 부분을 코드로 바꿔 주세요. 아래 '빈칸 설명과 힌트'를 참고하세요.</div>`;
      return;
    }
    if (!App.activeChecklist().length) { err.hidden = false; err.innerHTML = "체크리스트 항목이 없습니다. 위에서 항목을 먼저 입력해 주세요."; return; }
    running = true; $("#run4").disabled = true;
    $("#status4").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "실행 중..." : "파이썬 실행 환경을 불러오는 중... (처음 한 번만 오래 걸려요)");
    try {
      const r = await App.runner.run({ code, mode: "4", init: init4, checklist: App.activeChecklist(), rounds: 12, constraints: [], seconds: 20 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, code) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : ""); }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>편성 규칙을 위반한 시간표라서 결과로 출력하지 않습니다.</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else { prev4 = cur4.schedules; cur4 = { schedules: r.schedules }; lastLog = (r.stdout || "") + (r.log || []).join("\n"); }
    } catch (e) { err.hidden = false; err.innerHTML = "실행 환경 오류: " + esc(e.message || e); }
    running = false; $("#run4").disabled = false;
    refresh();
  }

  function init() {
    renderChecklist(); bindChecklist();
    const B = root.PyCode;
    $("#blanks4").innerHTML = B.BLANKS.map((b) => `<div class="blank-item"><b>[${b.id}] ${esc(b.title)}</b>
      <p>${esc(b.explain)}</p><p>💡 <b>힌트</b>: ${esc(b.hint)}</p>
      <details><summary>정답 예시 보기 (먼저 스스로 해 보세요!)</summary><pre>${esc(b.answer)}</pre></details></div>`).join("");
    editor = App.bindEditor($("#code4"), $("#gutter4"), (v) => { state.code4 = v; save(); });
    editor.set(state.code4);
    $("#run4").onclick = run;
    $("#newInit4").onclick = newInit;
    $("#reset4").onclick = () => { if (confirm("작성한 코드가 사라지고 빈칸 코드로 돌아갑니다. 계속할까요?")) editor.set(B.TEMPLATE4); };
    newInit();
    App.checkAI().then(() => { $("#chkAI").disabled = !App.ai.configured; $("#chkAI").title = App.ai.configured ? "AI가 문장을 평가 항목으로 변환" : "AI 연결이 필요합니다"; refresh(); });
  }
  root.Tab4 = { init, refresh };
})(window);
