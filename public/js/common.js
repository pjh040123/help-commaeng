/* 공통 도우미: 상태 저장, 화면 조각(시간표/평가표), AI 호출, diff, 에디터 */
(function (root) {
  const S = root.Sched;
  const KEY = "cmss.v2";
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const EXAMPLES = [
    { name: "하루에 특정 과목이 지나치게 몰리지 않도록 한다", importance: 4, description: "하루에 어려운 과목이 4개를 넘지 않게 분산", metric: "hard_spread" },
    { name: "어려운 과목이 연속으로 배치되지 않도록 한다", importance: 5, description: "어려운 과목이 3교시 이상 연속되지 않게", metric: "hard_consecutive" },
    { name: "월요일과 금요일의 학업 부담이 지나치게 크지 않도록 한다", importance: 3, description: "월·금 어려운 과목 3개 이하", metric: "mon_fri" },
    { name: "일주일 동안 학업 부담이 특정 요일에 집중되지 않도록 한다", importance: 4, description: "요일별 어려운 과목 수의 편차를 작게", metric: "day_balance" },
    { name: "적절한 휴식과 활동이 가능한 시간표를 구성한다", importance: 3, description: "체육·미술·동아리가 매일 들어가도록", metric: "rest" },
    { name: "동일한 과목이 하루에 반복되지 않도록 한다", importance: 3, description: "같은 과목은 하루 1번", metric: "repeat" },
  ];

  // 체크리스트는 학생이 직접 입력하고 '평가 항목으로 변환'을 눌렀을 때만 만들어진다(기본값 없음)
  let state = { checkText: "", checklist: [], blanks4: {}, prompt5: {} };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* 무시 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 무시 */ } };

  function md(text) {
    let t = esc(text);
    t = t.replace(/```(?:python)?\n?([\s\S]*?)```/g, (m, c) => `<pre>${c}</pre>`);
    t = t.replace(/`([^`\n]+)`/g, "<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
    t = t.replace(/(^|\n)[-•] (.*)/g, "$1<li>$2</li>").replace(/((?:<li>.*<\/li>\n?)+)/g, "<ul>$1</ul>");
    return t.replace(/\n(?!<\/?(?:ul|li|pre))/g, "<br>").replace(/<br>(<\/?(?:ul|li|pre))/g, "$1");
  }

  /* ---------- 시간표 ---------- */
  function ttHTML(flat, ref, teachers) {
    let h = "<table class='tt'><thead><tr><th></th>" + S.DAYS.map((d) => `<th>${d}</th>`).join("") + "</tr></thead><tbody>";
    for (let p = 0; p < 7; p++) {
      h += `<tr><th>${p + 1}</th>`;
      for (let d = 0; d < 5; d++) {
        if (p >= S.PERIODS[d]) { h += "<td class='off'>-</td>"; continue; }
        const i = S.slotIdx(d, p), s = flat[i];
        const tid = teachers && teachers[i] && teachers[i].includes("-") ? teachers[i].split("-")[1] : "";
        const chg = ref && ref[i] !== s ? " chg" : "";
        h += `<td data-s="${esc(s)}" data-i="${i}" class="${chg}" title="${esc(S.slotLabel(i))}${tid ? " · 교사 " + tid : ""}">${esc(s)}${tid ? `<small>${tid}</small>` : ""}</td>`;
      }
      h += "</tr>";
    }
    return h + "</tbody></table>";
  }
  const legendHTML = () => "<div class='legend'>" + S.SUBJECT_NAMES.map((s) => `<span data-s="${s}">${s}</span>`).join("") + "<span style='background:#fff;border:2px solid #2563eb'>파란 테두리=이전 대비 변경</span></div>";

  function schedulesHTML(schedules, ev, ref) {
    const T = S.assignTeachers(schedules);
    return legendHTML() + "<div class='sched-grid'>" + schedules.map((f, c) =>
      `<div class="sched" data-c="${c}"><h5><span>${S.CLASSES[c]}</span><span class="muted">${ev ? ev.classScores[c] + "점" : ""}</span></h5>${ttHTML(f, ref && ref[c], T[c])}</div>`).join("") + "</div>";
  }

  const deltaHTML = (now, before, lowerBetter) => {
    if (before == null) return "";
    const d = Math.round((now - before) * 100) / 100;
    if (d === 0) return "<span class='delta flat'>±0</span>";
    const good = lowerBetter ? d < 0 : d > 0;
    return `<span class="delta ${good ? "up" : "down"}">${d > 0 ? "▲" : "▼"}${Math.abs(d)}</span>`;
  };

  function kpisHTML(ev, prev, label) {
    return `<div class="kpis">
      <div class="kpi"><b>${ev.avg}${deltaHTML(ev.avg, prev && prev.avg)}</b><span>세 학급 평균${label ? " (" + label + " 대비)" : ""}</span></div>
      <div class="kpi"><b>${ev.sd}${deltaHTML(ev.sd, prev && prev.sd, true)}</b><span>점수 표준편차 (낮을수록 균등)</span></div>
      ${ev.classScores.map((s, c) => `<div class="kpi"><b>${s}${deltaHTML(s, prev && prev.classScores[c])}</b><span>${S.CLASSES[c]} 점수</span></div>`).join("")}
    </div>`;
  }

  const PASS = 80;
  function evalTableHTML(ev, prev) {
    if (!ev.hasItems) return "<p class='muted'>체크리스트를 작성하고 '평가 항목으로 변환'을 눌러야 평가할 수 있습니다.</p>";
    let h = "<div class='table-wrap'><table class='data eval'><thead><tr><th>평가 항목</th>" + S.CLASSES.map((c) => `<th class='num'>${c}</th>`).join("") + "<th>충족 여부</th><th>평가 근거 및 개선 의견</th></tr></thead><tbody>";
    ev.per.forEach((p, k) => {
      const pp = prev && prev.per[k] && prev.per[k].name === p.name ? prev.per[k] : null;
      const okc = p.scores.map((s) => s >= PASS), n = okc.filter(Boolean).length;
      const st = n === 3 ? "<span class='ok-t'>충족</span>" : n === 0 ? "<span class='bad-t'>미충족</span>"
        : `<span class='mid-t'>일부 충족</span><br><small>(${okc.map((o, c) => (o ? S.CLASSES[c] : "")).filter(Boolean).join(", ")} 충족)</small>`;
      const notes = p.scores.map((s, c) => (s >= PASS ? "" : `<li><b>${S.CLASSES[c]}</b>: ${esc(p.problems[c][0] || "기준에 조금 못 미칩니다")}${p.problems[c].length > 1 ? ` 외 ${p.problems[c].length - 1}건` : ""} → 다른 요일·교시와 바꿔 보세요.</li>`)).join("");
      h += `<tr><td>${esc(p.name)}</td>` + p.scores.map((s, c) => `<td class="num">${s}${deltaHTML(s, pp && pp.scores[c])}</td>`).join("") +
        `<td>${st}</td><td class="notes">${notes ? "<ul>" + notes + "</ul>" : `모든 학급이 기준(${PASS}점)을 충족합니다.`}</td></tr>`;
    });
    h += `<tr><td><b>종합 점수</b></td>` + ev.classScores.map((s, c) => `<td class="num"><b>${s}</b>${deltaHTML(s, prev && prev.classScores[c])}</td>`).join("") + `<td colspan="2" class="small muted">평균 ${ev.avg}점 · 표준편차 ${ev.sd}</td></tr>`;
    return h + "</tbody></table></div>";
  }

  const feedbackHTML = (ev, S2) => "<ul class='fb'>" + S.feedback(ev, S2).map((t) => `<li>${esc(t)}</li>`).join("") + "</ul>";

  function errorHTML(err, code) {
    const e = root.PyRunner.explainError(err, code);
    return `<b>${esc(e.title)}</b><br>${esc(e.message)}${e.lineText ? `<pre>${esc(e.lineText)}</pre>` : ""}<div>💡 ${esc(e.tip)}</div>`;
  }

  /* ---------- diff ---------- */
  function diffHTML(a, b) {
    const x = a.split("\n"), y = b.split("\n"), n = x.length, m = y.length;
    const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, h = "", changed = 0;
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) { h += `<div class="same">  ${esc(x[i])}</div>`; i++; j++; }
      else if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) { h += `<div class="add">+ ${esc(y[j])}</div>`; j++; changed++; }
      else { h += `<div class="del">- ${esc(x[i])}</div>`; i++; changed++; }
    }
    return { html: `<div class="diff">${h}</div>`, changed };
  }

  /* ---------- 에디터 ---------- */
  function bindEditor(ta, gutter, onChange) {
    const upd = () => { const n = ta.value.split("\n").length; gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n"); };
    ta.addEventListener("input", () => { upd(); onChange && onChange(ta.value); });
    ta.addEventListener("scroll", () => { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab") { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText("    ", s, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
    });
    upd();
    return { set(v) { ta.value = v; upd(); onChange && onChange(v); } };
  }

  /* ---------- AI ---------- */
  const ai = { configured: false, model: null };
  async function checkAI() {
    try { const r = await (await fetch("/api/status")).json(); ai.configured = !!r.configured; ai.model = r.model; } catch (e) { ai.configured = false; }
    return ai.configured;
  }
  async function callAI(task, messages, context) {
    const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, messages, context }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || "AI 요청에 실패했습니다.");
    return data.result;
  }

  const runner = root.PyRunner.create({ loadPyodide: (o) => root.loadPyodide(o), indexURL: "/pyodide/" });

  // 평가용 체크리스트(유효한 항목만)
  const activeChecklist = () => state.checklist.filter((c) => c.name && S.METRICS[c.metric]).map((c) => ({ name: c.name, importance: Number(c.importance) || 1, metric: c.metric }));

  root.App = { $, esc, md, state, save, EXAMPLES, ttHTML, schedulesHTML, kpisHTML, evalTableHTML, feedbackHTML, errorHTML, diffHTML, bindEditor, ai, checkAI, callAI, runner, activeChecklist, deltaHTML };
})(window);
