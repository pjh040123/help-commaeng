/* 4차시: 코드 실행 과정 시각화 (선택 정렬 · 큐 · 스택 · 시간표 · 점수)
   파이썬 실행 중에 기록된 실제 이벤트(trace)만 재생합니다. 임의의 데이터를 만들지 않습니다. */
(function (root) {
  const S = root.Sched;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CL = (c) => S.CLASSES[c];
  const DETAIL_NOTE = 3;

  let steps = [], idx = 0, timer = null, playing = false, ctx = null, el = null;
  const evCache = new WeakMap();

  function evalOf(scheds) {
    let e = evCache.get(scheds);
    if (!e) { e = S.evaluate(scheds, ctx.chk); evCache.set(scheds, e); }
    return e;
  }

  /* ---------- trace → 단계 ---------- */
  function build(trace, init) {
    const out = [];
    let scheds = init.map((s) => s.slice()), queue = [], stack = [], sel = null, cur = null, round = 0, target = null, judge = null, awaiting = null, lastSel = null, detail = true;
    const add = (o) => out.push(Object.assign({ scheds, queue: queue.slice(), stack: stack.slice(), sel, cur, round, target, judge, ref: null, kind: "", newCount: 0, detail }, o));
    const item = (it) => ({ a: it[0], b: it[1], sa: scheds[target][it[0]], sb: scheds[target][it[1]], cls: target });
    const skip = () => {
      if (!awaiting) return;
      add({ phase: "queue", text: `후보 (${awaiting.a}, ${awaiting.b}) · ${S.slotLabel(awaiting.a)} ${awaiting.sa} ↔ ${S.slotLabel(awaiting.b)} ${awaiting.sb} 는 고정 칸이거나 교사 중복 등 편성 규칙을 어겨서 건너뜁니다. 큐의 다음 후보를 꺼냅니다.`, kind: "skip" });
      awaiting = null;
    };
    out.push({ phase: "init", text: "실행 시작 전: 초기 시간표 상태입니다. '실행 시작'을 누르면 실제 코드 실행 기록을 한 단계씩 재생합니다.", scheds, queue: [], stack: [], sel: null, cur: null, round: 0, target: null, judge: null, ref: null, kind: "", newCount: 0, detail: true });
    for (let k = 0; k < trace.length; k++) {
      const e = trace[k];
      switch (e.t) {
        case "round_start":
          scheds = e.schedules; queue = []; stack = []; sel = null; cur = null; judge = null; awaiting = null; lastSel = null; round = e.r; target = null;
          detail = !(trace[k + 1] && trace[k + 1].t === "round_end");
          add({ phase: "round", text: detail ? `${e.r}라운드 시작: 세 학급의 점수를 계산하고 선택 정렬로 개선할 학급을 고릅니다.` : `${e.r}라운드 시작 (자세한 기록은 앞 ${DETAIL_NOTE}라운드만 보여 줍니다)` });
          break;
        case "sel": {
          const p = lastSel; let text, cmp = [], sw = [];
          const nm = (pos) => CL(e.order[pos]);
          if (!p) text = `선택 정렬 시작: 점수 ${e.scores.map((v, c) => CL(c) + " " + v).join(", ")}. 낮은 점수가 앞에 오도록 정렬합니다.`;
          else if (JSON.stringify(p.order) !== JSON.stringify(e.order)) {
            const d = e.order.map((v, q) => (v !== p.order[q] ? q : -1)).filter((q) => q >= 0);
            sw = d.map((q) => e.order[q]);
            text = `교환: order[${d[0]}]과 order[${d[1]}]의 자리를 바꿔 ${nm(d[0])}을(를) ${d[0] + 1}번째 자리에 놓았습니다.`;
          } else if (p.i !== e.i) text = `${(e.i || 0) + 1}번째 자리에 올 가장 낮은 점수를 찾는 중입니다 (i = ${e.i}).`;
          else if (p.min_idx !== e.min_idx) { text = `최솟값 갱신: 지금까지 가장 낮은 점수는 ${CL(e.order[e.min_idx])}(${e.scores[e.order[e.min_idx]]}점)입니다 (min_idx = ${e.min_idx}).`; cmp = [e.order[e.min_idx]]; }
          else if (p.j !== e.j && e.j != null) { text = `비교: ${CL(e.order[e.j])}(${e.scores[e.order[e.j]]}점) vs 현재 최솟값 ${CL(e.order[e.min_idx])}(${e.scores[e.order[e.min_idx]]}점)`; cmp = [e.order[e.j], e.order[e.min_idx]]; }
          else text = "정렬 진행 중";
          lastSel = e;
          sel = { order: e.order.slice(), scores: e.scores, cmp, swapped: sw, done: false };
          add({ phase: "sort", text });
          break;
        }
        case "sel_end":
          target = e.order[0];
          sel = { order: e.order.slice(), scores: e.scores, cmp: [], swapped: [], done: true };
          add({ phase: "sort", text: `정렬 완료: ${e.order.map((c) => CL(c) + "(" + e.scores[c] + ")").join(" → ")}. 점수가 가장 낮은 ${CL(target)}을(를) 개선 대상으로 선정합니다.`, kind: "target" });
          break;
        case "imp_start":
          target = e.target; queue = []; stack = []; cur = null; judge = null; awaiting = null;
          add({ phase: "queue", text: `${CL(target)} 시간표에서 바꿔 볼 후보 (칸 a, 칸 b)를 찾아 큐에 줄 세웁니다.` });
          break;
        case "q_push": {
          const group = [e];
          while (trace[k + 1] && trace[k + 1].t === "q_push" && trace[k + 1].side === e.side) group.push(trace[++k]);
          const its = group.map((g) => item(g.item));
          queue = e.side === "front" ? its.concat(queue) : queue.concat(its);
          add({ phase: "queue", text: `큐의 ${e.side === "front" ? "앞" : "뒤"}쪽에 개선 후보 ${its.length}개를 추가했습니다 (enqueue). 예: (${its[0].a}, ${its[0].b}) ${its[0].sa} ↔ ${its[0].sb}${its.length > 1 ? " 외 " + (its.length - 1) + "개" : ""}. 현재 큐 길이 ${queue.length}`, newCount: its.length, kind: "enqueue" });
          break;
        }
        case "q_pop": {
          skip();
          judge = null;
          const it = item(e.item);
          if (e.side === "back") queue = queue.slice(0, -1); else queue = queue.slice(1);
          cur = it; awaiting = it;
          add({ phase: "queue", text: `큐의 ${e.side === "back" ? "맨 뒤" : "맨 앞"}에서 후보 (${it.a}, ${it.b})를 꺼냈습니다 (${e.side === "back" ? "주의: 뒤에서 꺼내면 큐(FIFO)가 아니라 스택(LIFO)처럼 동작해요" : "FIFO: 먼저 들어온 후보가 먼저 나옵니다"}). 이제 ${CL(target)} ${S.slotLabel(it.a)}(${it.sa})와 ${S.slotLabel(it.b)}(${it.sb})를 바꿔도 되는지 검사합니다.`, kind: "dequeue" });
          break;
        }
        case "s_push":
          awaiting = null;
          stack = stack.concat([{ a: cur ? cur.a : null, b: cur ? cur.b : null, cls: target, before: e.item, size: e.size }]);
          add({ phase: "stack", text: `규칙 검사를 통과했습니다. 수정하기 직전의 ${CL(target)} 시간표를 스택 맨 위에 저장합니다 (push). 스택 높이 ${e.size}`, kind: "push" });
          break;
        case "cur": {
          awaiting = null;
          const before = scheds;
          scheds = scheds.map((s, c) => (c === target ? e.after : s));
          const ch = e.after.map((v, i) => (v !== e.before[i] ? i : -1)).filter((i) => i >= 0);
          const restore = e.reason === "restore";
          const text = restore
            ? `${CL(target)} 시간표가 저장해 둔 수정 전 상태로 복원되었습니다.`
            : ch.length === 2
              ? `${CL(target)}: ${S.slotLabel(ch[0])} ${e.before[ch[0]]} → ${e.after[ch[0]]}, ${S.slotLabel(ch[1])} ${e.before[ch[1]]} → ${e.after[ch[1]]} (두 칸의 과목을 맞바꿈)`
              : `${CL(target)} 시간표가 바뀌었습니다 (${ch.length}칸).`;
          add({ phase: "swap", text, ref: before, kind: restore ? "restore" : "move", moved: ch, before: e.before, after: e.after });
          break;
        }
        case "judge": {
          const improved = e.score > e.best;
          judge = { score: e.score, best: e.best, improved };
          add({ phase: "judge", text: `수정 후 ${CL(target)} 점수 ${e.score}점 vs 수정 전 ${e.best}점 → ${improved ? "점수가 올랐으니 수정을 유지합니다." : "점수가 오르지 않았으니 되돌려야 합니다."}`, kind: improved ? "keep" : "revert" });
          break;
        }
        case "s_pop": {
          stack = stack.slice(0, -1);
          add({ phase: "stack", text: `스택 맨 위(가장 최근에 저장한 기록)를 꺼냈습니다 (pop, LIFO). 이 상태로 시간표를 되돌립니다. 스택 높이 ${e.size}`, kind: "pop" });
          break;
        }
        case "imp_end":
          skip();
          add({ phase: "queue", text: `개선 탐색 종료: ${e.reason === "queue" ? "큐가 비어 더 이상 검토할 후보가 없습니다." : `시도 횟수 상한(${e.tries}번)에 도달했습니다. 큐에는 후보가 ${e.qlen}개 남았습니다.`}`, kind: "end" });
          break;
        case "round_end":
          if (e.ok) scheds = e.schedules;
          judge = null; cur = null;
          if (e.target != null) target = e.target;
          add({ phase: "round", text: e.ok ? `${e.r}라운드 종료: ${CL(e.target)} ${e.changed ? "시간표가 개선되어 반영되었습니다." : "시간표에 변화가 없었습니다."}` : `${e.r}라운드 종료: 수정안이 편성 규칙을 위반해 취소했습니다 → ${e.error}`, kind: "roundend" });
          break;
      }
    }
    out.push({ phase: "final", text: "모든 실행이 끝났습니다. 최종 시간표와 점수를 확인하세요.", scheds: ctx.final, queue: [], stack: [], sel, cur: null, round, target: null, judge: null, ref: null, kind: "final", newCount: 0, detail: true });
    return out;
  }

  /* ---------- 화면 ---------- */
  function mount(host) {
    el = host;
    host.innerHTML = `
      <div class="viz-ctl">
        <button class="btn primary" id="vzStart">▶ 실행 시작</button>
        <button class="btn" id="vzPause" disabled>⏸ 일시정지</button>
        <button class="btn" id="vzPrev" disabled>◀ 이전 단계</button>
        <button class="btn" id="vzNext" disabled>다음 단계 ▶</button>
        <button class="btn" id="vzCand" disabled title="다음 후보를 큐에서 꺼내는 단계까지 한 번에 이동">다음 후보 ⏭</button>
        <button class="btn" id="vzRerun">↻ 다시 실행</button>
        <button class="btn" id="vzFinal" disabled>최종 결과 보기</button>
        <label class="small">속도 <select id="vzSpeed"><option value="1400">느리게</option><option value="700" selected>보통</option><option value="250">빠르게</option><option value="40">매우 빠르게</option></select></label>
      </div>
      <div class="viz-prog"><input type="range" id="vzRange" min="0" max="0" value="0" disabled><span class="small muted" id="vzCount"></span></div>
      <div class="viz-msg" id="vzMsg">코드를 실행하면 실제 실행 기록이 여기에 단계별로 재생됩니다.</div>
      <div class="viz-grid">
        <div class="viz-box" data-p="sort"><h5>① 선택 정렬 <small>세 학급 점수를 낮은 순으로</small></h5><div class="viz-sort" id="vzSort"></div></div>
        <div class="viz-box" data-p="queue"><h5>② 큐 (FIFO) <small>개선 후보 줄 세우기</small></h5><div id="vzQueue"></div></div>
        <div class="viz-box" data-p="stack"><h5>③ 스택 (LIFO) <small>수정 전 상태 저장·복원</small></h5><div id="vzStack"></div></div>
      </div>
      <div class="viz-box wide" data-p="swap"><h5>④ 시간표 <small>과목이 이동하면 바뀐 칸에 테두리가 표시됩니다</small></h5><div id="vzMove" class="viz-move"></div><div id="vzTT"></div></div>
      <div class="viz-box wide" data-p="judge"><h5>⑤ 점수 <small>수정 전(초기) vs 지금 · 평균은 높을수록, 표준편차는 낮을수록 좋아요</small></h5><div id="vzScore"></div></div>`;
    const $ = (s) => host.querySelector(s);
    $("#vzStart").onclick = () => { if (!steps.length) { ctx && ctx.rerun && ctx.rerun(); return; } go(0); play(); };
    $("#vzPause").onclick = () => (playing ? pause() : play());
    $("#vzNext").onclick = () => { pause(); go(idx + 1); };
    $("#vzPrev").onclick = () => { pause(); go(idx - 1); };
    $("#vzCand").onclick = () => {
      pause();
      let k = idx + 1;
      while (k < steps.length - 1 && !(steps[k].kind === "dequeue" || steps[k].phase === "round")) k++;
      go(k);
    };
    $("#vzFinal").onclick = () => { pause(); go(steps.length - 1); };
    $("#vzRerun").onclick = () => { pause(); ctx && ctx.rerun && ctx.rerun(); };
    $("#vzRange").oninput = (ev) => { pause(); go(Number(ev.target.value)); };
    $("#vzSpeed").onchange = () => { if (playing) { pause(); play(); } };
    // 선택 정렬 카드는 한 번만 만들어 두고 위치만 옮겨 교환 애니메이션을 보여 준다
    $("#vzSort").innerHTML = [0, 1, 2].map((c) => `<div class="vz-card" data-c="${c}"><b>${CL(c)}</b><span class="vz-sc"></span><em></em></div>`).join("");
  }

  function play() {
    if (!steps.length) return;
    if (idx >= steps.length - 1) go(0);
    playing = true; el.querySelector("#vzPause").textContent = "⏸ 일시정지"; el.querySelector("#vzPause").disabled = false;
    const tick = () => {
      if (!playing) return;
      if (idx >= steps.length - 1) { pause(); return; }
      go(idx + 1);
      timer = setTimeout(tick, Number(el.querySelector("#vzSpeed").value));
    };
    timer = setTimeout(tick, Number(el.querySelector("#vzSpeed").value));
  }
  function pause() {
    playing = false; clearTimeout(timer);
    const b = el.querySelector("#vzPause");
    if (b) { b.textContent = steps.length && idx < steps.length - 1 ? "▶ 이어서 재생" : "⏸ 일시정지"; b.disabled = !steps.length || idx >= steps.length - 1; }
  }

  function go(k) {
    idx = Math.max(0, Math.min(steps.length - 1, k));
    render(steps[idx]);
    if (idx >= steps.length - 1 && playing) pause();
  }

  const slotCell = (a) => `${S.slotLabel(a)}`;

  function render(st) {
    const q = (s) => el.querySelector(s);
    const ev = evalOf(st.scheds), ev0 = evalOf(ctx.init);
    q("#vzRange").value = idx; q("#vzRange").max = steps.length - 1; q("#vzRange").disabled = false;
    q("#vzCount").textContent = `${idx} / ${steps.length - 1} 단계${st.round ? " · " + st.round + "라운드" : ""}`;
    ["#vzNext", "#vzCand", "#vzFinal"].forEach((s) => (q(s).disabled = idx >= steps.length - 1));
    q("#vzPrev").disabled = idx <= 0;
    q("#vzMsg").innerHTML = `<b>${st.phase === "init" ? "준비" : st.phase === "final" ? "완료" : "현재 단계"}</b> ${esc(st.text)}` + (st.detail === false ? "" : "");
    el.querySelectorAll(".viz-box").forEach((b) => b.classList.toggle("active", b.dataset.p === st.phase || (st.phase === "round" && b.dataset.p === "sort")));

    // ① 선택 정렬
    const order = st.sel ? st.sel.order : [0, 1, 2];
    const scores = st.sel ? st.sel.scores : ev.classScores;
    el.querySelectorAll("#vzSort .vz-card").forEach((card) => {
      const c = Number(card.dataset.c), pos = order.indexOf(c);
      card.style.left = `calc(${pos} * 33.333% + 3px)`;
      card.querySelector(".vz-sc").textContent = scores[c] + "점";
      card.classList.toggle("cmp", !!(st.sel && st.sel.cmp.includes(c)));
      card.classList.toggle("sw", !!(st.sel && st.sel.swapped.includes(c)));
      card.classList.toggle("target", !!(st.sel && st.sel.done && order[0] === c));
      card.querySelector("em").textContent = st.sel && st.sel.done && order[0] === c ? "개선 대상" : st.sel && st.sel.cmp.includes(c) ? "비교 중" : pos === 0 && st.sel && st.sel.done ? "" : `${pos + 1}번째`;
    });

    // ② 큐
    const MAXQ = 6;
    const qs = st.queue.slice(0, MAXQ);
    q("#vzQueue").innerHTML =
      `<div class="vz-qrow"><span class="vz-end">앞(꺼냄) ◀</span>${qs.length ? qs.map((it) => `<div class="vz-q">(${it.a}, ${it.b})<small>${esc(it.sa)} ↔ ${esc(it.sb)}</small></div>`).join("") : "<span class='muted small'>비어 있음</span>"}${st.queue.length > MAXQ ? `<span class="vz-more">… +${st.queue.length - MAXQ}</span>` : ""}<span class="vz-end">◀ 뒤(추가)</span></div>` +
      `<div class="small muted">큐 길이 ${st.queue.length}${st.newCount ? ` · 방금 ${st.newCount}개 추가(뒤쪽)` : ""}</div>` +
      `<div class="vz-cur ${st.kind === "skip" ? "bad" : ""}"><b>검토 중인 후보</b> ${st.cur ? `${CL(st.cur.cls)} (${st.cur.a}, ${st.cur.b}) · ${esc(slotCell(st.cur.a))} <b>${esc(st.cur.sa)}</b> ↔ ${esc(slotCell(st.cur.b))} <b>${esc(st.cur.sb)}</b> ${st.kind === "skip" ? "→ 규칙 위반, 건너뜀" : ""}` : "<span class='muted'>없음</span>"}</div>`;
    if (st.kind === "dequeue") q("#vzQueue .vz-cur").classList.add("enter");

    // ③ 스택
    const top = st.stack.slice(-6).reverse();
    q("#vzStack").innerHTML =
      (top.length ? top.map((it, n) => `<div class="vz-s ${n === 0 ? "top" : ""} ${n === 0 && st.kind === "push" ? "enter" : ""}"><b>#${it.size}</b> ${CL(it.cls)} 수정 전 저장<small>${it.a != null ? esc(slotCell(it.a)) + " ↔ " + esc(slotCell(it.b)) : ""}</small></div>`).join("") : "<span class='muted small'>비어 있음</span>") +
      `<div class="small muted">스택 높이 ${st.stack.length}${st.stack.length > 6 ? " (위쪽 6개만 표시)" : ""} · 맨 위가 가장 먼저 꺼내집니다</div>` +
      (st.kind === "pop" ? "<div class='vz-note bad'>⟲ pop → 이전 상태로 복원</div>" : "");

    // ④ 시간표 (기존 시간표 컴포넌트 그대로 사용)
    q("#vzTT").innerHTML = root.App.schedulesHTML(st.scheds, ev, st.ref);
    if (st.kind === "restore") q("#vzTT").classList.add("restoring"); else q("#vzTT").classList.remove("restoring");
    q("#vzMove").innerHTML = st.phase === "swap" && st.moved && st.moved.length
      ? `<b>${esc(CL(st.target))}</b> ${st.kind === "restore" ? "복원" : "과목 이동"}: ` + st.moved.map((i) => `${esc(S.slotLabel(i))} <s>${esc(st.before[i])}</s> → <b>${esc(st.after[i])}</b>`).join(" · ")
      : "<span class='muted small'>이 단계에서는 시간표가 바뀌지 않았습니다.</span>";

    // ⑤ 점수
    q("#vzScore").innerHTML = scoreHTML(st, ev, ev0);
  }

  function scoreHTML(st, ev, ev0) {
    const D = root.App.deltaHTML;
    let rows = ev.classScores.map((s, c) => `<tr><td>${CL(c)}</td><td class="num">${ev0.classScores[c]}</td><td class="num">${s}</td><td>${D(s, ev0.classScores[c])}</td><td><div class="vz-bar"><i style="width:${ev0.classScores[c]}%" class="b0"></i><i style="width:${s}%" class="b1"></i></div></td></tr>`).join("");
    rows += `<tr class="tot"><td>전체 평균</td><td class="num">${ev0.avg}</td><td class="num">${ev.avg}</td><td>${D(ev.avg, ev0.avg)}</td><td></td></tr>`;
    rows += `<tr class="tot"><td>표준편차</td><td class="num">${ev0.sd}</td><td class="num">${ev.sd}</td><td>${D(ev.sd, ev0.sd, true)}</td><td></td></tr>`;
    const j = st.judge ? `<div class="vz-judge ${st.judge.improved ? "ok" : "bad"}">${CL(st.target)} 시도 점수 <b>${st.judge.score}</b> vs 수정 전 <b>${st.judge.best}</b> → ${st.judge.improved ? "개선 ✔ 유지" : "개선 안 됨 ✘ 복원"}</div>` : "";
    return `<div class="split"><div><div class="table-wrap"><table class="data"><thead><tr><th>구분</th><th>수정 전(초기)</th><th>지금</th><th>변화</th><th>점수 막대 <small class="muted">(회색=초기, 파랑=지금)</small></th></tr></thead><tbody>${rows}</tbody></table></div>${j}</div><div>${chart()}</div></div>`;
  }

  function chart() {
    const W = 360, H = 120, pad = 22;
    const pts = [];
    for (let k = 0; k <= idx; k++) { const e = evalOf(steps[k].scheds); pts.push([k, e.classScores, e.avg]); }
    const n = Math.max(steps.length - 1, 1);
    const x = (k) => pad + (k / n) * (W - pad - 6), y = (v) => H - 14 - (Math.max(0, Math.min(100, v)) / 100) * (H - 26);
    const line = (get, col, w) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" points="${pts.map((p) => x(p[0]).toFixed(1) + "," + y(get(p)).toFixed(1)).join(" ")}"/>`;
    return `<div class="small muted">단계별 점수 변화 (굵은 파란선 = 세 학급 평균)</div><svg viewBox="0 0 ${W} ${H}" class="vz-chart"><line x1="${pad}" y1="${y(0)}" x2="${W - 6}" y2="${y(0)}" stroke="#cbd5e1"/><line x1="${pad}" y1="${y(100)}" x2="${W - 6}" y2="${y(100)}" stroke="#e2e8f0"/><text x="2" y="${y(100) + 4}" font-size="9" fill="#64748b">100</text><text x="6" y="${y(0) + 3}" font-size="9" fill="#64748b">0</text>${[0, 1, 2].map((c, i) => line((p) => p[1][c], ["#94a3b8", "#f59e0b", "#10b981"][i], 1)).join("")}${line((p) => p[2], "#2563eb", 2.2)}</svg><div class="small muted"><span style="color:#94a3b8">━ 1반</span> <span style="color:#f59e0b">━ 2반</span> <span style="color:#10b981">━ 3반</span></div>`;
  }

  /* ---------- 공개 API ---------- */
  function load(o) {
    pause();
    ctx = Object.assign({}, ctx, o);
    steps = build(o.trace || [], o.init);
    idx = 0;
    go(0);
    return steps.length;
  }
  function init(host, opts) { ctx = Object.assign({}, opts); mount(host); }
  function setCtx(o) { ctx = Object.assign({}, ctx, o); }
  function reset() { pause(); steps = []; idx = 0; if (el) mount(el); }
  root.Viz4 = { init, load, reset, play, pause, setCtx, hasSteps: () => steps.length > 1, _build: build };
  if (typeof module !== "undefined" && module.exports) module.exports = root.Viz4;
})(typeof window !== "undefined" ? window : globalThis);
