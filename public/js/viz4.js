/* 4차시: 코드 실행 과정 시각화
   파이썬 실행 중에 기록된 실제 이벤트(trace)만 재생합니다. 임의의 데이터를 만들지 않습니다.
   별도의 시각화 칸 없이, 실행 결과의 1·2·3반 시간표(#live4)가 직접 움직입니다.
   - 선택 정렬: 학급 시간표 블록이 점수 순서대로 자리를 바꿉니다.
   - 큐/스택: 개선 대상 학급의 시간표에서 후보 칸이 표시되고, 과목 칸이 서로 날아가 자리를 바꿉니다. 복원 시 되돌아갑니다. */
(function (root) {
  const S = root.Sched;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CL = (c) => S.CLASSES[c];
  const DETAIL_NOTE = 1;

  let steps = [], idx = 0, timer = null, playing = false, ctx = {}, el = null;
  const evCache = new WeakMap();

  function evalOf(scheds) {
    let e = evCache.get(scheds);
    if (!e) { e = S.evaluate(scheds, ctx.chk); evCache.set(scheds, e); }
    return e;
  }

  /* ---------- trace → 단계 ---------- */
  function build(trace, init) {
    const out = [];
    let scheds = init.map((s) => s.slice()), queue = [], stack = [], sel = null, cur = null, round = 0, target = null, judge = null, awaiting = null, lastSel = null, detail = true, order = null, dst = null;
    const add = (o) => out.push(Object.assign({ scheds, queue: queue.slice(), stack: stack.slice(), sel, cur, round, target, judge, ref: null, kind: "", newCount: 0, detail, order, dst: dst ? { days: dst.days.map((d) => d.slice()), temp: dst.temp.slice(), op: dst.op } : null }, o));
    const toDays = (flat) => { const days = []; let k = 0; S.PERIODS.forEach((n) => { days.push(flat.slice(k, k + n)); k += n; }); return days; };
    const item = (it) => ({ a: it[0], b: it[1], sa: scheds[target][it[0]], sb: scheds[target][it[1]], cls: target });
    const skip = () => {
      if (!awaiting) return;
      add({ phase: "queue", text: `후보 (${awaiting.a}, ${awaiting.b}) · ${S.slotLabel(awaiting.a)} ${awaiting.sa} ↔ ${S.slotLabel(awaiting.b)} ${awaiting.sb} 는 고정 칸이거나 교사 중복 등 편성 규칙을 어겨서 건너뜁니다. 큐의 다음 후보를 꺼냅니다.`, kind: "skip" });
      awaiting = null;
    };
    out.push({ phase: "init", text: "실행 시작 전: 초기 시간표 상태입니다. '실행 시작'을 누르면 실제 코드 실행 기록을 한 단계씩 재생합니다.", scheds, queue: [], stack: [], sel: null, cur: null, round: 0, target: null, judge: null, ref: null, kind: "", newCount: 0, detail: true, order: null, dst: null });
    for (let k = 0; k < trace.length; k++) {
      const e = trace[k];
      switch (e.t) {
        case "round_start":
          scheds = e.schedules; queue = []; stack = []; sel = null; cur = null; judge = null; awaiting = null; lastSel = null; round = e.r; target = null; order = null; dst = null;
          detail = !(trace[k + 1] && trace[k + 1].t === "order");
          add({ phase: "round", text: detail ? `${e.r}라운드 시작: 세 학급의 점수를 계산하고 선택 정렬로 개선 순서를 정합니다.` : `${e.r}라운드 시작 (자세한 기록은 첫 ${DETAIL_NOTE}라운드만 보여 줍니다)` });
          break;
        case "order":
          order = e.order.slice();
          if (detail) add({ phase: "sort", text: `개선 순서: ${order.map((c) => CL(c)).join(" → ")} (점수가 낮은 학급부터 차례로 개선합니다)`, kind: "order" });
          break;
        case "imp_end":
          skip();
          add({ phase: "queue", text: `${CL(target)} 개선 탐색 종료: ${e.reason === "queue" ? "큐가 비어 더 이상 검토할 후보가 없습니다." : `시도 횟수 상한(${e.tries}번)에 도달했습니다. 큐에는 후보가 ${e.qlen}개 남았습니다.`}`, kind: "end" });
          break;
        case "d_op": {
          awaiting = null;
          if (!dst) break;
          const col = e.on === "temp" ? dst.temp : dst.days[e.d];
          let moved = e.subj;
          if (e.op === "pop") col.pop(); else col.push(e.subj);
          dst.op = { op: e.op, on: e.on, d: e.d, subj: moved };
          const dn = e.on === "temp" ? "임시 스택" : S.DAYS[e.d] + "요일 스택";
          add({ phase: "dstack", text: `${dn}${e.op === "pop" ? "에서 TOP 과목 '" + moved + "'을(를) pop (꺼냄)" : "에 '" + moved + "'을(를) append (쌓음)"}. ${e.on === "day" ? "" : "(임시 보관)"} 높이 ${col.length}`, kind: "dop" });
          dst.op = null;
          break;
        }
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
          dst = { days: toDays(e.cur), temp: [], op: null };
          add({ phase: "queue", text: `${CL(target)} 시간표를 월~금 5개의 스택으로 나누고, 바꿔 볼 후보 (칸 a, 칸 b)를 찾아 큐에 줄 세웁니다.` });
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
          add({ phase: "queue", text: `큐의 ${e.side === "back" ? "맨 뒤" : "맨 앞"}에서 후보 (${it.a}, ${it.b})를 꺼냈습니다 (${e.side === "back" ? "주의: 뒤에서 꺼내면 큐(FIFO)가 아니라 스택(LIFO)처럼 동작해요" : "FIFO: 먼저 들어온 후보가 먼저 나옵니다"}). 이제 ${CL(target)} ${S.slotLabel(it.a)}(${it.sa})와 ${S.slotLabel(it.b)}(${it.sb})를 바꿔도 되는지 검사합니다. (노란 점선 칸)`, kind: "dequeue" });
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
          if (dst) { dst.days = toDays(e.after); dst.temp = []; }
          const ch = e.after.map((v, i) => (v !== e.before[i] ? i : -1)).filter((i) => i >= 0);
          const restore = e.reason === "restore";
          const text = restore
            ? `${CL(target)} 시간표가 저장해 둔 수정 전 상태로 복원되었습니다. 과목 칸이 제자리로 돌아갑니다.`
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
        case "round_end":
          if (e.ok) scheds = e.schedules;
          judge = null; cur = null;
          if (e.target != null) target = e.target;
          add({ phase: "round", text: e.ok ? `${e.r}라운드 ${CL(e.target)}: ${e.changed ? "시간표가 개선되어 반영되었습니다." : "시간표에 변화가 없었습니다."}` : `${e.r}라운드 ${CL(e.target)}: 수정안이 편성 규칙을 위반해 취소했습니다 → ${e.error}`, kind: "roundend" });
          dst = null; queue = []; stack = [];
          break;
      }
    }
    out.push({ phase: "final", text: "모든 실행이 끝났습니다. 최종 시간표와 점수를 확인하세요.", scheds: ctx.final, queue: [], stack: [], sel, cur: null, round, target: null, judge: null, ref: null, kind: "final", newCount: 0, detail: true });
    return out;
  }

  /* ---------- 제어줄 (시간표 바로 위) ---------- */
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
      <div class="viz-msg" id="vzMsg">코드를 실행하면 아래 1·2·3반 시간표가 실제 실행 기록을 따라 직접 움직입니다. (정렬 → 큐 → 스택 → 과목 이동)</div>
      <div class="viz-info small" id="vzInfo"></div>`;
    const $ = (s) => host.querySelector(s);
    $("#vzStart").onclick = () => { if (!steps.length) { ctx.rerun && ctx.rerun(); return; } go(0); play(); };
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
    $("#vzRerun").onclick = () => { pause(); ctx.rerun && ctx.rerun(); };
    $("#vzRange").oninput = (ev) => { pause(); go(Number(ev.target.value)); };
    $("#vzSpeed").onchange = () => { if (playing) { pause(); play(); } };
  }

  const speed = () => (el && el.querySelector("#vzSpeed") ? Number(el.querySelector("#vzSpeed").value) : 700);

  function play() {
    if (!steps.length || !el) return;
    if (idx >= steps.length - 1) go(0);
    playing = true; el.querySelector("#vzPause").textContent = "⏸ 일시정지"; el.querySelector("#vzPause").disabled = false;
    const tick = () => {
      if (!playing) return;
      if (idx >= steps.length - 1) { pause(); return; }
      go(idx + 1);
      timer = setTimeout(tick, speed());
    };
    timer = setTimeout(tick, speed());
  }
  function pause() {
    playing = false; clearTimeout(timer);
    const b = el && el.querySelector("#vzPause");
    if (b) { b.textContent = steps.length && idx < steps.length - 1 ? "▶ 이어서 재생" : "⏸ 일시정지"; b.disabled = !steps.length || idx >= steps.length - 1; }
  }

  function go(k) {
    const prev = idx;
    idx = Math.max(0, Math.min(steps.length - 1, k));
    render(steps[idx], idx === prev + 1);
    if (idx >= steps.length - 1 && playing) pause();
  }

  /* ---------- 시간표 직접 애니메이션 ---------- */
  function badge(st, c, rank) {
    const out = [];
    const sel = st.sel;
    if (st.phase === "sort" && sel) {
      if (sel.done && sel.order[0] === c) out.push("개선 대상");
      else if (sel.cmp.includes(c)) out.push("비교 중");
      else if (sel.swapped.includes(c)) out.push("교환");
      out.push(`${rank + 1}번째`);
    } else if (st.target === c && st.phase !== "init" && st.phase !== "final") {
      out.push("개선 대상");
      if (st.kind === "push") out.push(`스택 push (높이 ${st.stack.length})`);
      else if (st.kind === "pop") out.push(`스택 pop → 복원 (높이 ${st.stack.length})`);
      else if (st.kind === "dequeue") out.push("큐에서 후보 꺼냄");
      else if (st.kind === "skip") out.push("후보 건너뜀");
      else if (st.kind === "keep") out.push("점수 개선 → 유지");
      else if (st.kind === "revert") out.push("개선 안 됨 → 복원 예정");
      else if (st.stack.length) out.push(`스택 ${st.stack.length}`);
    }
    return out;
  }

  function render(st, animate) {
    if (!st) return;
    const q = (s) => (el ? el.querySelector(s) : null);
    const ev = evalOf(st.scheds), ev0 = evalOf(ctx.init);
    if (q("#vzRange")) {
      q("#vzRange").value = idx; q("#vzRange").max = steps.length - 1; q("#vzRange").disabled = false;
      q("#vzCount").textContent = `${idx} / ${steps.length - 1} 단계${st.round ? " · " + st.round + "라운드" : ""}`;
      ["#vzNext", "#vzCand", "#vzFinal"].forEach((s) => (q(s).disabled = idx >= steps.length - 1));
      q("#vzPrev").disabled = idx <= 0;
      q("#vzMsg").innerHTML = `<b>${st.phase === "init" ? "준비" : st.phase === "final" ? "완료" : { sort: "선택 정렬", queue: "큐", stack: "스택", dstack: "요일 스택", swap: "과목 이동", judge: "점수 판정", round: "라운드" }[st.phase] || "현재 단계"}</b> ${esc(st.text)}`;
      const qn = st.queue.slice(0, 4).map((it) => `(${it.a},${it.b})`).join(" ");
      q("#vzInfo").innerHTML = (st.order ? `개선 순서 <b>${st.order.map((c) => (c === st.target && st.phase !== "round" ? `<u>${esc(CL(c))}</u>` : esc(CL(c)))).join(" → ")}</b> &nbsp;|&nbsp; ` : "") + `큐(FIFO) 길이 <b>${st.queue.length}</b>${qn ? " · 앞쪽 " + esc(qn) + (st.queue.length > 4 ? " …" : "") : ""} &nbsp;|&nbsp; 스택(LIFO) 높이 <b>${st.stack.length}</b>` +
        (st.judge ? ` &nbsp;|&nbsp; <span class="${st.judge.improved ? "ok-t" : "bad-t"}">${esc(CL(st.target))} ${st.judge.best}점 → ${st.judge.score}점 ${st.judge.improved ? "개선 ✔" : "개선 안 됨 ✘"}</span>` : "") +
        ` &nbsp;|&nbsp; 평균 ${ev.avg} (초기 ${ev0.avg}) · 표준편차 ${ev.sd} (초기 ${ev0.sd})`;
    }
    const live = document.querySelector("#live4");
    if (!live) return;

    // 이동 전 위치 기록 (FLIP)
    const oldRects = {};
    live.querySelectorAll(".sched[data-c]").forEach((n) => (oldRects[n.dataset.c] = n.getBoundingClientRect()));

    live.innerHTML = root.App.schedulesHTML(st.scheds, ev, st.ref);
    live.classList.toggle("restoring", st.kind === "restore");
    const order = st.phase === "sort" && st.sel ? st.sel.order : [0, 1, 2];
    const D = root.App.deltaHTML;
    live.querySelectorAll(".sched[data-c]").forEach((n) => {
      const c = Number(n.dataset.c), rank = order.indexOf(c);
      n.style.order = rank;
      n.classList.toggle("vz-cmp", !!(st.phase === "sort" && st.sel && st.sel.cmp.includes(c)));
      n.classList.toggle("vz-sw", !!(st.phase === "sort" && st.sel && st.sel.swapped.includes(c)));
      n.classList.toggle("vz-tg", (st.phase === "sort" ? !!(st.sel && st.sel.done && st.sel.order[0] === c) : st.target === c && st.phase !== "init" && st.phase !== "final"));
      const h = n.querySelector("h5");
      const bs = badge(st, c, rank);
      h.innerHTML = `<span>${esc(CL(c))}${bs.map((b) => ` <em class="vz-badge">${esc(b)}</em>`).join("")}</span><span class="muted">${ev.classScores[c]}점 ${D(ev.classScores[c], ev0.classScores[c])}</span>`;
    });

    // 후보 칸 표시 (큐에서 꺼낸 두 칸)
    if (st.cur && st.target != null && ["queue", "stack", "judge", "swap", "dstack"].includes(st.phase)) {
      const sc = live.querySelector(`.sched[data-c="${st.target}"]`);
      [st.cur.a, st.cur.b].forEach((i) => { const td = sc && sc.querySelector(`td[data-i="${i}"]`); if (td) td.classList.add(st.kind === "skip" ? "cand-bad" : "cand"); });
    }

    // 요일별 스택 (개선 대상 학급 시간표 아래, 시간표 표 자체는 그대로)
    if (st.dst && st.target != null && st.phase !== "init" && st.phase !== "final") {
      const sc = live.querySelector(`.sched[data-c="${st.target}"]`);
      if (sc) {
        const op = st.dst.op;
        const col = (arr, label, d, isTemp) => {
          const top = arr.length - 1;
          const hit = op && ((isTemp && op.on === "temp") || (!isTemp && op.on === "day" && op.d === d));
          const cells = arr.map((s, i) => `<div class="vz-it${i === top ? " top" : ""}${hit && i === top && op.op === "append" ? " vz-in" : ""}">${esc(s)}${i === top ? '<b class="vz-top">TOP</b>' : ""}</div>`).reverse().join("");
          const ghost = hit && op.op === "pop" ? `<div class="vz-it vz-out">${esc(op.subj)}</div>` : "";
          return `<div class="vz-col${isTemp ? " tmp" : ""}${hit ? " act" : ""}"><div class="vz-cap">${label} <span class="muted">(${arr.length})</span></div>${ghost}${cells || '<div class="vz-empty">비어 있음</div>'}</div>`;
        };
        const html = `<div class="vz-stacks"><div class="vz-stt small"><b>요일별 스택</b> · 아래가 1교시, TOP이 맨 위 &nbsp;|&nbsp; <b>임시 스택</b>은 교환 중 과목을 잠시 보관</div><div class="vz-cols">${st.dst.days.map((a, d) => col(a, S.DAYS[d], d, false)).join("")}${col(st.dst.temp, "임시", -1, true)}</div></div>`;
        sc.insertAdjacentHTML("beforeend", html);
      }
    }

    if (!animate || !live.animate) return;
    const dur = Math.max(160, Math.min(900, speed() * 0.8));
    // 학급 시간표 블록 이동 (선택 정렬 교환)
    live.querySelectorAll(".sched[data-c]").forEach((n) => {
      const o = oldRects[n.dataset.c];
      if (!o) return;
      const r = n.getBoundingClientRect(), dx = o.left - r.left, dy = o.top - r.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) n.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 5 }, { transform: "none", zIndex: 5 }], { duration: dur, easing: "ease-in-out" });
    });
    // 과목 칸이 직접 날아가 자리 교환 (스택으로 저장해 둔 상태에서 수정 / 복원)
    if (st.phase === "swap" && st.moved && st.moved.length === 2) {
      const sc = live.querySelector(`.sched[data-c="${st.target}"]`);
      const A = sc.querySelector(`td[data-i="${st.moved[0]}"]`), B = sc.querySelector(`td[data-i="${st.moved[1]}"]`);
      if (A && B) {
        const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
        const fly = (td, from, to) => {
          td.style.position = "relative"; td.style.zIndex = 6;
          const a = td.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(1.12)`, boxShadow: "0 6px 14px rgba(0,0,0,.3)" }, { transform: "none", boxShadow: "0 0 0 rgba(0,0,0,0)" }], { duration: dur * 1.2, easing: "ease-in-out" });
          a.onfinish = () => { td.style.zIndex = ""; };
        };
        fly(A, rb, ra); fly(B, ra, rb);
      }
    }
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
  // 결과 영역이 다시 그려진 뒤 제어줄과 현재 단계를 복구
  function attach() {
    const host = document.querySelector("#viz4");
    if (!host) return;
    const was = playing;
    clearTimeout(timer);
    mount(host);
    if (ctx.getChecklist) ctx.chk = ctx.getChecklist();
    if (steps.length) { render(steps[idx], false); if (was) play(); else pause(); }
  }
  function init(opts) { ctx = Object.assign({}, opts); }
  function reset() { pause(); steps = []; idx = 0; }
  root.Viz4 = { init, load, attach, reset, play, pause, hasSteps: () => steps.length > 1, _build: build };
  if (typeof module !== "undefined" && module.exports) module.exports = root.Viz4;
})(typeof window !== "undefined" ? window : globalThis);
