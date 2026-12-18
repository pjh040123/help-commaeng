/* 4차시: 체크리스트 + 빈칸 코드 + 결과 */
(function (root) {
  const { $, esc, state, save } = root.App;
  const App = root.App, S = root.Sched, T4 = root.Template4;
  let init4 = null, cur4 = null, prev4 = null, lastLog = "", running = false, lastMap = null;

  /* ---------- 체크리스트 ---------- */
  function renderChecklist() {
    const has = state.checklist.length > 0;
    $("#chkResult").hidden = !has;
    $("#chkTable tbody").innerHTML = state.checklist.map((it, i) => `<tr data-i="${i}">
      <td><input type="text" data-f="name" value="${esc(it.name)}"></td>
      <td><input type="text" data-f="description" value="${esc(it.description || "")}" placeholder="평가 기준"></td>
      <td><select data-f="importance">${[1, 2, 3, 4, 5].map((n) => `<option ${Number(it.importance) === n ? "selected" : ""}>${n}</option>`).join("")}</select></td>
      <td><select data-f="metric">${S.METRIC_IDS.map((m) => `<option value="${m}" ${it.metric === m ? "selected" : ""} title="${esc(S.METRICS[m].desc)}">${S.METRICS[m].label}</option>`).join("")}</select></td>
      <td><button class="btn small-btn" data-del="1">삭제</button></td></tr>`).join("");
  }

  // 체크리스트가 바뀌었을 때: 아직 코드를 실행하지 않았다면 초기 시간표를 새 기준에 맞춰 다시 설계
  function onChecklistChange(rederive) {
    save();
    const chk = App.activeChecklist();
    if (rederive && cur4 && cur4.schedules === init4 && chk.length) {
      const ev = S.evaluate(init4, chk);
      if (!S.initOk(ev)) { const n = S.makeInitial(chk, init4); if (n) { init4 = n; cur4 = { schedules: init4 }; } }
    }
    refresh();
    if (root.Tab5 && root.Tab5.refresh) root.Tab5.refresh();
  }

  function parseLines(text) {
    return text.split("\n").map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").replace(/^예\)\s*/, "").trim()).filter(Boolean);
  }

  function bindChecklist() {
    const tb = $("#chkTable tbody");
    $("#chkText").value = state.checkText || "";
    $("#chkText").addEventListener("input", (e) => { state.checkText = e.target.value; save(); });
    tb.addEventListener("input", (e) => {
      const tr = e.target.closest("tr"), f = e.target.dataset.f; if (!tr || !f) return;
      const it = state.checklist[+tr.dataset.i];
      it[f] = f === "importance" ? Number(e.target.value) : e.target.value;
      if (f === "metric") { it.description = S.METRICS[it.metric].desc; renderChecklist(); }
      onChecklistChange(f === "metric" || f === "importance");
    });
    tb.addEventListener("click", (e) => {
      if (!e.target.dataset.del) return;
      state.checklist.splice(+e.target.closest("tr").dataset.i, 1); renderChecklist(); onChecklistChange(true);
    });
    $("#chkExample").onclick = () => {
      if ($("#chkText").value.trim() && !confirm("입력한 내용이 예시 문장으로 바뀝니다. 계속할까요?")) return;
      $("#chkText").value = App.EXAMPLES.map((x) => x.name).join("\n");
      state.checkText = $("#chkText").value; save();
      $("#chkNote").textContent = "예시 문장을 넣었습니다. 모둠의 체크리스트로 바꿔 쓴 뒤 '평가 항목으로 변환'을 누르세요.";
    };
    // 학생이 쓴 문장 중 키워드로 의미를 알 수 있는 것만 변환(기본값·임의 항목 없음)
    $("#chkConvert").onclick = () => {
      const lines = parseLines($("#chkText").value);
      if (!lines.length) { $("#chkNote").textContent = "체크리스트를 먼저 입력해 주세요."; return; }
      const items = [], skipped = [];
      lines.forEach((l) => {
        const m = S.guessMetric(l);
        if (m) items.push({ name: l, importance: 3, description: S.METRICS[m].desc, metric: m }); else skipped.push(l);
      });
      state.checklist = items;
      $("#chkNote").innerHTML = `${items.length}개 문장을 평가 항목으로 변환했습니다(키워드 규칙, AI 아님). 평가 방식·중요도를 확인하고 고쳐 주세요.` +
        (skipped.length ? `<br><b>변환하지 못한 문장 ${skipped.length}개</b>: ${skipped.map(esc).join(" / ")}<br>평가할 수 있는 말(예: 어려운 과목, 연속, 요일, 월·금요일, 반복, 휴식, 이동수업, 오후)을 넣어 다시 쓰거나 'AI로 변환'을 사용해 보세요.` : "");
      renderChecklist(); onChecklistChange(true);
    };
    $("#chkAI").onclick = async () => {
      const text = $("#chkText").value.trim();
      if (!text) { $("#chkNote").textContent = "체크리스트를 먼저 입력해 주세요."; return; }
      $("#chkNote").innerHTML = "<span class='spinner'></span>AI가 체크리스트를 분석하는 중...";
      try {
        const r = await App.callAI("checklist", [{ role: "user", content: text }]);
        const items = (r.items || []).filter((x) => S.METRICS[x.metric]).map((x) => ({ name: x.name, importance: Math.min(5, Math.max(1, Number(x.importance) || 3)), description: x.description || S.METRICS[x.metric].desc, metric: x.metric }));
        state.checklist = items;
        $("#chkNote").textContent = `AI가 ${items.length}개 항목으로 변환했습니다. 직접 확인하고 수정하세요.` + (r.note ? " 참고: " + r.note : "");
        renderChecklist(); onChecklistChange(true);
      } catch (e) { $("#chkNote").textContent = e.message; }
    };
  }

  /* ---------- 코드 편집기 (빈칸 포함) ---------- */
  function renderEditor() {
    const ed = $("#editor4");
    let ln = 0;
    ed.innerHTML = T4.parse().map((seg) => {
      if (!seg.blank) { ln++; return `<div class="cl" data-ln="${ln}"><span class="no">${ln}</span><code>${esc(seg.text) || " "}</code></div>`; }
      const n = seg.blank, b = T4.BLANKS[n - 1];
      return `<div class="cl blank" data-b="${n}"><span class="no">▶</span>
        <div class="bwrap" style="margin-left:${T4.INDENT[n]}ch">
          <div class="bhead"><span class="bnum">빈칸 ${n}</span><b>${esc(b.title)}</b>
            <button class="btn small-btn help" data-help="${n}" aria-expanded="false">컴맹 쌤이 도와줄게!</button></div>
          <textarea class="bin" data-b="${n}" rows="${b.rows}" spellcheck="false" wrap="off" placeholder="여기에 코드를 입력하세요 (${b.rows}줄 정도)">${esc(state.blanks4[n] || "")}</textarea>
          <div class="hint" id="hint4-${n}" hidden>
            <p><b>🧩 활용하는 개념</b> ${esc(b.concept)}</p>
            <p><b>🎯 이 코드의 역할</b> ${esc(b.role)}</p>
            <p><b>🤔 생각해 볼 방향</b> ${esc(b.think)}</p>
            <p><b>⚙️ 자료구조·알고리즘 원리</b> ${esc(b.principle)}</p>
                        <p><b>✅ 정답</b></p><pre class="ans">${esc(b.answer)}</pre>
          </div></div></div>`;
    }).join("");
    ed.querySelectorAll(".help").forEach((btn) => btn.onclick = () => {
      const h = $("#hint4-" + btn.dataset.help), open = h.hidden;
      h.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    });
    ed.querySelectorAll(".bin").forEach((ta) => {
      const fit = () => { ta.style.height = "auto"; ta.style.height = Math.max(ta.scrollHeight + 2, 40) + "px"; };
      ta.addEventListener("input", () => { state.blanks4[ta.dataset.b] = ta.value; save(); fit(); });
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab") { e.preventDefault(); ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
      });
      fit();
    });
  }

  /* ---------- 결과 ---------- */
  function refresh() {
    if (!cur4) return;
    const chk = App.activeChecklist();
    const isInit = cur4.schedules === init4;
    if (!chk.length) {
      $("#status4").textContent = "초기 시간표";
      $("#result4").innerHTML = "<div class='banner'><b>체크리스트 작성 후 평가 가능</b><br>위에서 체크리스트를 입력하고 '평가 항목으로 변환'을 누르면 세 학급의 점수가 계산됩니다.</div>" +
        "<div id='viz4'></div><div id='live4'>" + App.schedulesHTML(cur4.schedules, null, null) + "</div>";
      root.Viz4.attach();
      return;
    }
    const ev = S.evaluate(cur4.schedules, chk);
    const evPrev = prev4 ? S.evaluate(prev4, chk) : null;
    const evInit = S.evaluate(init4, chk);
    const base = evPrev || (isInit ? null : evInit);
    $("#status4").textContent = isInit ? "초기 시간표 (코드를 실행해 개선해 보세요)" : "개선된 시간표";
    $("#result4").innerHTML =
      `<h4>${isInit ? "초기 시간표" : "코드 실행 결과"} · 평가 (규칙 기반)</h4>` +
      (isInit && !S.initOk(evInit) ? "<p class='small muted'>선택한 평가 기준만으로는 초기 점수를 더 낮추기 어려운 시간표입니다.</p>" : "") +
      App.kpisHTML(ev, base, evPrev ? "이전 결과" : "초기") +
      (isInit ? "" : `<p class="small muted">초기 시간표: 평균 ${evInit.avg}점 / 표준편차 ${evInit.sd}${prev4 ? ` · 이전 결과: 평균 ${evPrev.avg}점 / 표준편차 ${evPrev.sd}` : ""}</p>`) +
      "<div id='viz4'></div><div id='live4'>" + App.schedulesHTML(cur4.schedules, ev, prev4 || (isInit ? null : init4)) + "</div>" +
      "<h4>체크리스트별 세부 평가</h4>" + App.evalTableHTML(ev, base) +
      "<h4>피드백</h4>" + App.feedbackHTML(ev, cur4.schedules) +
      `<div class="row gap"><button class="btn small-btn" id="fb4ai" ${App.ai.configured ? "" : "disabled title='AI 연결이 필요합니다'"}>AI 피드백 받기</button></div><div id="fb4out"></div>` +
      (lastLog ? `<h4>실행 기록</h4><div class="log">${esc(lastLog)}</div>` : "");
    const b = $("#fb4ai");
    root.Viz4.attach();
    if (b) b.onclick = async () => {
      $("#fb4out").innerHTML = "<span class='spinner'></span>AI 피드백 생성 중...";
      try {
        const r = await App.callAI("feedback", [{ role: "user", content: "이 시간표 결과에 대해 피드백을 주세요." }], { checklist: chk, schedules: cur4.schedules, evaluation: { classScores: ev.classScores, avg: ev.avg, sd: ev.sd }, ruleFeedback: S.feedback(ev, cur4.schedules) });
        $("#fb4out").innerHTML = `<div class="banner ok"><b>AI 피드백</b><br>${App.md(r.reply || "")}</div>`;
      } catch (e) { $("#fb4out").innerHTML = `<div class="errbox">${esc(e.message)}</div>`; }
    };
  }

  function newInit() {
    const n = S.makeInitial(App.activeChecklist());
    if (!n) { $("#result4").innerHTML = "<div class='errbox'>조건을 만족하는 시간표를 만들지 못했습니다. 다시 시도해 주세요.</div>"; return; }
    init4 = n; cur4 = { schedules: init4 }; prev4 = null; lastLog = "";
    if (root.Viz4) root.Viz4.reset();
    $("#err4").hidden = true;
    refresh();
  }

  /* ---------- 실행 ---------- */
  function blankNote(line) {
    const n = lastMap && lastMap[line - 1];
    return n ? `<div class="small">👉 <b>빈칸 ${n}</b>(${esc(T4.BLANKS[n - 1].title)})에서 문제가 발생했어요. 해당 빈칸의 '컴맹 쌤이 도와줄게!'를 눌러 보세요.</div>` : "";
  }
  async function run() {
    if (running) return;
    const err = $("#err4");
    err.hidden = true;
    const asm = T4.assemble(state.blanks4);
    lastMap = asm.map;
    if (asm.empty.length) {
      err.hidden = false;
      err.innerHTML = `<b>아직 채우지 않은 빈칸이 있어요: 빈칸 ${asm.empty.join(", ")}</b><div>💡 각 빈칸에 코드를 입력해야 실행됩니다. '컴맹 쌤이 도와줄게!' 버튼에서 힌트를 볼 수 있어요.</div>`;
      return;
    }
    if (!App.activeChecklist().length) { err.hidden = false; err.innerHTML = "<b>체크리스트 작성 후 실행할 수 있어요.</b><div>위에서 체크리스트를 입력하고 '평가 항목으로 변환'을 눌러 주세요.</div>"; return; }
    running = true; $("#run4").disabled = true;
    $("#status4").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "실행 중..." : "파이썬 실행 환경을 불러오는 중... (처음 한 번만 오래 걸려요)");
    try {
      const r = await App.runner.run({ code: asm.code, mode: "4", init: init4, checklist: App.activeChecklist(), rounds: 12, constraints: [], seconds: 20 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, asm.code) + blankNote(r.error.line) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : ""); }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>편성 규칙을 위반한 시간표라서 결과로 출력하지 않습니다.</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else { prev4 = cur4.schedules; cur4 = { schedules: r.schedules }; lastLog = (r.stdout || "") + (r.log || []).join("\n");
        if (r.trace && r.trace.length) { root.Viz4.load({ init: init4, trace: r.trace, final: r.schedules, chk: App.activeChecklist(), rerun: run }); root.Viz4.play(); }
      }
    } catch (e) { err.hidden = false; err.innerHTML = "실행 환경 오류: " + esc(e.message || e); }
    running = false; $("#run4").disabled = false;
    refresh();
  }

  function init() {
    renderChecklist(); bindChecklist(); renderEditor();
    root.Viz4.init({ rerun: run, getChecklist: () => App.activeChecklist() });
    $("#run4").onclick = run;
    $("#newInit4").onclick = newInit;
    $("#reset4").onclick = () => { if (confirm("작성한 모든 빈칸이 지워집니다. 계속할까요?")) { state.blanks4 = {}; save(); renderEditor(); } };
    newInit();
    App.checkAI().then(() => { $("#chkAI").disabled = !App.ai.configured; $("#chkAI").title = App.ai.configured ? "AI가 문장을 평가 항목으로 변환" : "AI 연결이 필요합니다"; refresh(); });
  }
  root.Tab4 = { init, refresh };
})(window);
