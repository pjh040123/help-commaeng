/* 시간표 핵심 로직: 편성 규칙, 검증, 랜덤 생성(백트래킹), 체크리스트 평가 (규칙 기반) */
(function (root) {
  const DAYS = ["월", "화", "수", "목", "금"];
  const PERIODS = [6, 5, 7, 5, 5];
  const SLOTS = [];
  PERIODS.forEach((n, d) => { for (let p = 0; p < n; p++) SLOTS.push({ d, p }); });
  const N = SLOTS.length; // 28
  const CLASSES = ["1반", "2반", "3반"];

  // h: 주당 시수, t: 교사 수(0은 교사 배정 없음)
  const SUBJECTS = {
    "공국1": { h: 4, t: 2 }, "공수1": { h: 4, t: 2 }, "공영1": { h: 4, t: 2 },
    "통사1": { h: 3, t: 1 }, "통과1": { h: 3, t: 1 },
    "정보": { h: 3, t: 1, mobile: true }, "체육": { h: 2, t: 1, mobile: true }, "미술": { h: 2, t: 1, mobile: true },
    "동아리": { h: 2, t: 0 }, "창체": { h: 1, t: 0 },
  };
  const SUBJECT_NAMES = Object.keys(SUBJECTS);
  const HARD = ["공국1", "공수1", "공영1", "통사1", "통과1"];
  const MOBILE = SUBJECT_NAMES.filter((s) => SUBJECTS[s].mobile);
  const MAX_PER_DAY = 2;

  function slotIdx(d, p) { let i = 0; for (let k = 0; k < d; k++) i += PERIODS[k]; return i + p; }
  const FIXED = {};
  FIXED[slotIdx(0, 0)] = "창체";
  FIXED[slotIdx(2, 5)] = "동아리";
  FIXED[slotIdx(2, 6)] = "동아리";
  const isFixed = (i) => FIXED[i] !== undefined;
  const slotLabel = (i) => `${DAYS[SLOTS[i].d]}요일 ${SLOTS[i].p + 1}교시`;
  const isHard = (s) => HARD.includes(s);

  function byDay(f) {
    const r = []; let i = 0;
    PERIODS.forEach((n) => { r.push(f.slice(i, i + n)); i += n; });
    return r;
  }

  /* ---------- 돌발상황 제약조건 ---------- */
  // teacher_off {subject, days, periods?}, room_closed {subject, days},
  // slot_restrict {days, periods, forbid: "core" | [과목]}, max_hard_per_day {max}, no_hard_run {len}
  function capAt(subj, i, cons) {
    const info = SUBJECTS[subj];
    if (!info.t) return 3;
    let cap = info.t;
    const { d, p } = SLOTS[i];
    for (const c of cons || []) {
      if (c.subject !== subj) continue;
      if (c.type === "teacher_off" && c.days.includes(d) && (!c.periods || c.periods.includes(p))) cap -= 1;
      if (c.type === "room_closed" && c.days.includes(d)) cap = 0;
    }
    return Math.max(0, cap);
  }
  function forbiddenAt(subj, i, cons) {
    const { d, p } = SLOTS[i];
    for (const c of cons || []) {
      if (c.type !== "slot_restrict" || !c.days.includes(d) || !c.periods.includes(p)) continue;
      const list = c.forbid === "core" ? HARD : c.forbid;
      if (list.includes(subj)) return true;
    }
    return false;
  }

  /* ---------- 검증 ---------- */
  function assignTeachers(S) {
    const T = S.map(() => Array(N).fill(null));
    for (let i = 0; i < N; i++) {
      const used = {};
      S.forEach((f, c) => {
        const s = f[i], t = SUBJECTS[s] && SUBJECTS[s].t;
        if (!t) return;
        const k = used[s] || 0; used[s] = k + 1;
        T[c][i] = t === 1 ? s : `${s}-${"AB"[k] || "?"}`;
      });
    }
    return T;
  }

  function validate(S) {
    const errors = [];
    if (!Array.isArray(S) || S.length !== 3) return { ok: false, errors: ["학급 수는 3개여야 합니다."] };
    S.forEach((f, c) => {
      const cn = CLASSES[c];
      if (!Array.isArray(f) || f.length !== N) { errors.push(`${cn}: 슬롯이 ${N}개가 아닙니다.`); return; }
      const cnt = {};
      f.forEach((s, i) => {
        if (!SUBJECTS[s]) errors.push(`${cn}: ${slotLabel(i)}에 알 수 없는 과목(${s})이 있습니다.`);
        cnt[s] = (cnt[s] || 0) + 1;
      });
      for (const s of SUBJECT_NAMES) {
        if ((cnt[s] || 0) !== SUBJECTS[s].h) errors.push(`${cn}: ${s} 시수가 ${cnt[s] || 0}시간입니다(필요 ${SUBJECTS[s].h}시간).`);
      }
      for (const k in FIXED) if (f[k] !== FIXED[k]) errors.push(`${cn}: ${slotLabel(+k)}은(는) ${FIXED[k]} 고정 시간입니다.`);
      byDay(f).forEach((row, d) => {
        const dc = {};
        row.forEach((s) => { if (s !== "동아리") dc[s] = (dc[s] || 0) + 1; });
        for (const s in dc) if (dc[s] > MAX_PER_DAY) errors.push(`${cn}: ${DAYS[d]}요일에 ${s}이(가) ${dc[s]}시간 있습니다(하루 최대 ${MAX_PER_DAY}시간).`);
      });
    });
    if (errors.length) return { ok: false, errors };
    for (let i = 0; i < N; i++) {
      const use = {};
      S.forEach((f, c) => { (use[f[i]] = use[f[i]] || []).push(CLASSES[c]); });
      for (const s in use) {
        const t = SUBJECTS[s].t;
        if (t && use[s].length > t) {
          const kind = SUBJECTS[s].mobile ? "이동수업 공간·교사 충돌" : "교사 중복";
          errors.push(`${slotLabel(i)}: ${s} ${kind} (${use[s].join(", ")} 동시 배정, 교사 ${t}명)`);
        }
      }
    }
    return { ok: errors.length === 0, errors };
  }

  function checkConstraints(S, cons) {
    const out = [];
    (cons || []).forEach((c) => {
      const v = [];
      if (c.type === "teacher_off" || c.type === "room_closed") {
        for (let i = 0; i < N; i++) {
          const n = S.filter((f) => f[i] === c.subject).length;
          if (n > capAt(c.subject, i, [c])) v.push(`${slotLabel(i)} ${c.subject} ${n}개 학급`);
        }
      } else if (c.type === "slot_restrict") {
        for (let i = 0; i < N; i++) S.forEach((f, k) => { if (forbiddenAt(f[i], i, [c])) v.push(`${CLASSES[k]} ${slotLabel(i)} ${f[i]}`); });
      } else if (c.type === "max_hard_per_day") {
        S.forEach((f, k) => byDay(f).forEach((row, d) => {
          const n = row.filter(isHard).length;
          if (n > c.max) v.push(`${CLASSES[k]} ${DAYS[d]}요일 어려운 과목 ${n}개`);
        }));
      } else if (c.type === "no_hard_run") {
        S.forEach((f, k) => byDay(f).forEach((row, d) => {
          let run = 0;
          row.forEach((s, p) => {
            run = isHard(s) ? run + 1 : 0;
            if (run === c.len) v.push(`${CLASSES[k]} ${DAYS[d]}요일 ${p - c.len + 2}~${p + 1}교시 어려운 과목 연속`);
          });
        }));
      }
      out.push({ id: c.id, text: c.text, ok: v.length === 0, violations: v });
    });
    return out;
  }

  function countViolations(S, cons) {
    const base = validate(S);
    let n = base.ok ? 0 : base.errors.length;
    checkConstraints(S, cons).forEach((r) => { n += r.violations.length; });
    return n;
  }

  function canSwap(S, c, a, b) {
    if (a === b || isFixed(a) || isFixed(b) || S[c][a] === S[c][b]) return false;
    const T = S.map((f) => f.slice());
    [T[c][a], T[c][b]] = [T[c][b], T[c][a]];
    return validate(T).ok;
  }

  /* ---------- 랜덤 생성 (백트래킹 + 가지치기) ---------- */
  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function tryGenerate(rng, cons, limit) {
    const S = CLASSES.map(() => Array(N).fill(null));
    const rem = CLASSES.map(() => { const r = {}; SUBJECT_NAMES.forEach((s) => (r[s] = SUBJECTS[s].h)); return r; });
    const dayCnt = CLASSES.map(() => PERIODS.map(() => ({})));
    for (const k in FIXED) CLASSES.forEach((_, c) => {
      S[c][k] = FIXED[k]; rem[c][FIXED[k]]--;
    });
    const order = [];
    for (let i = 0; i < N; i++) if (!isFixed(i)) order.push(i);
    // 남은 슬롯에서 각 과목이 받을 수 있는 최대 학급 수의 누적합
    const suffix = order.map(() => ({}));
    SUBJECT_NAMES.forEach((s) => {
      let acc = 0;
      for (let k = order.length - 1; k >= 0; k--) { acc += forbiddenAt(s, order[k], cons) ? 0 : Math.min(3, capAt(s, order[k], cons)); suffix[k][s] = acc; }
    });
    let nodes = 0;
    const use = {};
    function localViolation(c, i, s) {
      if (!isHard(s)) return false;
      const { d, p } = SLOTS[i];
      const start = i - p;
      for (const k of cons) {
        if (k.type === "max_hard_per_day") {
          let n = 1;
          for (let j = start; j < i; j++) if (isHard(S[c][j])) n++;
          for (let j = i + 1; j < start + PERIODS[d]; j++) if (S[c][j] && isHard(S[c][j])) n++;
          if (n > k.max) return true;
        } else if (k.type === "no_hard_run" && p >= k.len - 1) {
          let all = true;
          for (let j = i - k.len + 1; j < i; j++) if (!isHard(S[c][j])) all = false;
          if (all) return true;
        }
      }
      return false;
    }

    function recClass(k, c) {
      if (c === 3) return recSlot(k + 1);
      const i = order[k], d = SLOTS[i].d;
      const opts = SUBJECT_NAMES.filter((s) => rem[c][s] > 0 && (s === "동아리" ? false : true) && s !== "창체"
        && (dayCnt[c][d][s] || 0) < MAX_PER_DAY && (use[s] || 0) < capAt(s, i, cons) && !forbiddenAt(s, i, cons)
        && !localViolation(c, i, s));
      shuffle(opts, rng);
      opts.sort((x, y) => (rem[c][y] + rng() * 2) - (rem[c][x] + rng() * 2));
      for (const s of opts) {
        if (++nodes > limit) return false;
        S[c][i] = s; rem[c][s]--; dayCnt[c][d][s] = (dayCnt[c][d][s] || 0) + 1; use[s] = (use[s] || 0) + 1;
        if (recClass(k, c + 1)) return true;
        S[c][i] = null; rem[c][s]++; dayCnt[c][d][s]--; use[s]--;
        if (nodes > limit) return false;
      }
      return false;
    }
    function recSlot(k) {
      if (k === order.length) return true;
      if (k > 0) {
        for (const s of SUBJECT_NAMES) {
          let need = 0; for (let c = 0; c < 3; c++) need += rem[c][s];
          if (need > (suffix[k][s] || 0)) return false;
        }
      }
      for (const s in use) delete use[s];
      return recClass(k, 0);
    }
    return recSlot(0) ? S : null;
  }

  function generate(opts) {
    const o = opts || {};
    const rng = o.rng || Math.random, cons = o.constraints || [];
    for (let t = 0; t < 150; t++) {
      const S = tryGenerate(rng, cons, 3000);
      if (S && validate(S).ok && checkConstraints(S, cons).every((r) => r.ok)) return S;
    }
    return null; // 조건을 만족하지 못하면 시간표를 출력하지 않는다
  }

  /* ---------- 체크리스트 평가 지표 ---------- */
  const clamp = (x) => Math.max(0, Math.min(100, Math.round(x * 10) / 10));
  const METRICS = {
    hard_spread: { label: "어려운 과목 분산", desc: "하루에 어려운 과목(공통 국·수·영·통사·통과)이 4개를 넘지 않도록 분산",
      fn(f) { const pr = []; let ex = 0; byDay(f).forEach((r, d) => { const n = r.filter(isHard).length; if (n > 4) { ex += n - 4; pr.push(`${DAYS[d]}요일에 어려운 과목이 ${n}개 몰려 있습니다`); } }); return { score: clamp(100 - 25 * ex), problems: pr }; } },
    hard_consecutive: { label: "어려운 과목 연속 방지", desc: "어려운 과목이 3교시 이상 연속되지 않도록 함",
      fn(f) { const pr = []; let pen = 0; byDay(f).forEach((r, d) => { let run = 0; r.forEach((s, p) => { run = isHard(s) ? run + 1 : 0; if (run >= 3) { pen += 20; if (run === 3) pr.push(`${DAYS[d]}요일 ${p - 1}~${p + 1}교시에 어려운 과목이 연속 배치되어 있습니다`); } }); }); return { score: clamp(100 - pen), problems: pr }; } },
    day_balance: { label: "요일별 부담 균형", desc: "요일별 어려운 과목 수의 편차가 작을수록 높은 점수",
      fn(f) { const c = byDay(f).map((r) => r.filter(isHard).length); const m = c.reduce((a, b) => a + b, 0) / 5; const sd = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / 5); const mx = c.indexOf(Math.max(...c)); return { score: clamp(100 - 60 * Math.max(0, sd - 0.5)), problems: sd > 1 ? [`수업 부담이 ${DAYS[mx]}요일에 집중되어 있습니다(요일별 어려운 과목 ${c.join("/")}개)`] : [] }; } },
    mon_fri: { label: "월·금 부담 완화", desc: "월요일과 금요일의 어려운 과목이 3개 이하",
      fn(f) { const r = byDay(f); const pr = []; let pen = 0; [0, 4].forEach((d) => { const n = r[d].filter(isHard).length; if (n > 3) { pen += 20 * (n - 3); pr.push(`${DAYS[d]}요일의 어려운 과목이 ${n}개로 많습니다`); } }); return { score: clamp(100 - pen), problems: pr }; } },
    repeat: { label: "같은 과목 하루 반복 방지", desc: "같은 과목이 하루에 두 번 이상 나오지 않도록 함",
      fn(f) { const pr = []; let pen = 0; byDay(f).forEach((r, d) => { const c = {}; r.forEach((s) => { if (s !== "동아리") c[s] = (c[s] || 0) + 1; }); for (const s in c) if (c[s] > 1) { pen += 12 * (c[s] - 1); pr.push(`${DAYS[d]}요일에 ${s}이(가) 반복됩니다`); } }); return { score: clamp(100 - pen), problems: pr }; } },
    rest: { label: "휴식·활동 과목 분산", desc: "체육·미술·동아리 같은 활동 과목이 매일 한 번씩 들어가도록 함",
      fn(f) { const pr = []; let n = 0; byDay(f).forEach((r, d) => { if (!r.some((s) => ["체육", "미술", "동아리"].includes(s))) { n++; pr.push(`${DAYS[d]}요일에는 휴식·활동 과목이 없습니다`); } }); return { score: clamp(100 - 25 * n), problems: pr }; } },
    mobile_consecutive: { label: "이동수업 연속 방지", desc: "이동수업(정보·체육·미술)이 연속 교시에 배치되지 않도록 함",
      fn(f) { const pr = []; let pen = 0; byDay(f).forEach((r, d) => { for (let p = 1; p < r.length; p++) if (MOBILE.includes(r[p]) && MOBILE.includes(r[p - 1])) { pen += 20; pr.push(`${DAYS[d]}요일 ${p}~${p + 1}교시에 이동수업이 연속입니다`); } }); return { score: clamp(100 - pen), problems: pr }; } },
    afternoon_hard: { label: "오후 어려운 과목 줄이기", desc: "5교시 이후 어려운 과목이 적을수록 높은 점수",
      fn(f) { const pr = []; let pen = 0; byDay(f).forEach((r, d) => r.forEach((s, p) => { if (p >= 4 && isHard(s)) { pen += 10; pr.push(`${DAYS[d]}요일 ${p + 1}교시에 어려운 과목(${s})이 있습니다`); } })); return { score: clamp(100 - pen), problems: pr }; } },
  };
  const METRIC_IDS = Object.keys(METRICS);

  function metricScore(f, id) { return METRICS[id] ? METRICS[id].fn(f).score : 0; }

  function evaluate(S, checklist) {
    const items = (checklist || []).filter((it) => METRICS[it.metric]);
    const total = items.reduce((a, it) => a + Number(it.importance || 1), 0);
    const per = items.map((it) => {
      const r = S.map((f) => METRICS[it.metric].fn(f));
      return { name: it.name, importance: Number(it.importance || 1), metric: it.metric, scores: r.map((x) => x.score), problems: r.map((x) => x.problems) };
    });
    const classScores = S.map((_, c) => (total ? clamp(per.reduce((a, p) => a + p.scores[c] * p.importance, 0) / total) : 0));
    const avg = classScores.reduce((a, b) => a + b, 0) / 3;
    const sd = Math.sqrt(classScores.reduce((a, b) => a + (b - avg) ** 2, 0) / 3);
    return { classScores, avg: Math.round(avg * 10) / 10, sd: Math.round(sd * 100) / 100, per, hasItems: items.length > 0 };
  }

  function feedback(ev, S) {
    const out = [];
    if (!ev.hasItems) return ["평가 항목이 없습니다. 체크리스트를 먼저 입력해 주세요."];
    ev.classScores.forEach((sc, c) => {
      const worst = ev.per.map((p) => ({ p, s: p.scores[c] })).filter((x) => x.s < 80).sort((a, b) => b.p.importance * (100 - b.s) - a.p.importance * (100 - a.s));
      if (!worst.length) { out.push(`${CLASSES[c]}은 모든 체크리스트 항목에서 양호합니다(${sc}점).`); return; }
      const w = worst[0];
      out.push(`${CLASSES[c]}(${sc}점): ${(w.p.problems[c][0] || w.p.name + " 점수가 낮습니다")} — '${w.p.name}' 항목 ${w.s}점. 개선이 필요합니다.`);
    });
    const low = ev.classScores.indexOf(Math.min(...ev.classScores));
    const high = ev.classScores.indexOf(Math.max(...ev.classScores));
    if (ev.sd >= 3) out.push(`세 학급의 점수 편차(표준편차 ${ev.sd})가 큽니다. 점수가 가장 낮은 ${CLASSES[low]}의 시간표를 우선 개선하고, ${CLASSES[high]}은(는) 유지하면 편차를 줄일 수 있습니다.`);
    else out.push(`세 학급의 점수 편차(표준편차 ${ev.sd})가 작습니다. 이제 평균 점수(${ev.avg})를 더 높이는 방법을 찾아보세요.`);
    return out;
  }

  /* 자연어 → 평가 지표 (규칙 기반 키워드 변환) */
  const KEYWORDS = [
    [/이동\s*수업|이동수업|교실\s*이동/, "mobile_consecutive"],
    [/연속|연달아|붙어/, "hard_consecutive"],
    [/반복|같은\s*과목|동일|중복/, "repeat"],
    [/월요일|금요일|월·금|주초|주말/, "mon_fri"],
    [/오후|점심|늦은\s*시간|마지막\s*교시/, "afternoon_hard"],
    [/휴식|활동|쉬|체육|여유/, "rest"],
    [/균형|요일별|골고루|편차/, "day_balance"],
    [/몰리|집중|분산|특정\s*과목|하루/, "hard_spread"],
  ];
  // 인식할 수 없는 문장은 임의의 기본값을 쓰지 않고 null을 돌려준다
  function guessMetric(text) { for (const [re, id] of KEYWORDS) if (re.test(text)) return id; return null; }

  /* ---------- 4차시 초기 시간표: 운영 규칙은 지키되 체크리스트 기준으로는 점수가 낮은 시간표 ---------- */
  function classScore(f, items) {
    const total = items.reduce((a, it) => a + it.importance, 0);
    return items.reduce((a, it) => a + METRICS[it.metric].fn(f).score * it.importance, 0) / total;
  }
  function initOk(ev) {
    return ev.hasItems && ev.avg <= 40 && Math.max(...ev.classScores) - Math.min(...ev.classScores) >= 10;
  }
  function makeInitial(checklist, start) {
    let items = (checklist || []).filter((it) => METRICS[it.metric]).map((it) => ({ metric: it.metric, importance: Number(it.importance) || 1 }));
    if (!items.length) items = METRIC_IDS.map((m) => ({ metric: m, importance: 1 }));
    const real = (checklist || []).filter((it) => METRICS[it.metric]);
    let best = null, bestScore = Infinity;
    for (let attempt = 0; attempt < 8; attempt++) {
      let T = start && attempt === 0 ? start.map((f) => f.slice()) : generate();
      if (!T) return null;
      const targets = shuffle([2 + Math.random() * 8, 20 + Math.random() * 8, 36 + Math.random() * 4], Math.random);
      for (let c = 0; c < 3; c++) {
        let cur = classScore(T[c], items);
        for (let it = 0; it < 2500; it++) {
          const a = Math.floor(Math.random() * N), b = Math.floor(Math.random() * N);
          if (!canSwap(T, c, a, b)) continue;
          const g = T[c].slice(); [g[a], g[b]] = [g[b], g[a]];
          const s = classScore(g, items);
          if (Math.abs(s - targets[c]) <= Math.abs(cur - targets[c]) || Math.random() < 0.01) { T[c] = g; cur = s; }
        }
      }
      const ev = evaluate(T, real.length ? real : items);
      const cost = Math.max(0, ev.avg - 40) * 10 + Math.max(0, 10 - (Math.max(...ev.classScores) - Math.min(...ev.classScores))) * 10 + ev.avg * 0.01;
      if (cost < bestScore) { best = T; bestScore = cost; }
      if (initOk(ev) && real.length) return T;
      if (!real.length && ev.avg <= 40) return T;
    }
    return best;
  }

  const api = { DAYS, PERIODS, SLOTS, N, CLASSES, SUBJECTS, SUBJECT_NAMES, HARD, MOBILE, FIXED, MAX_PER_DAY, METRICS, METRIC_IDS,
    makeInitial, initOk, DAYS, PERIODS, SLOTS, N, CLASSES, SUBJECTS, SUBJECT_NAMES, HARD, MOBILE, FIXED, MAX_PER_DAY, METRICS, METRIC_IDS,
    isFixed, isHard, slotIdx, slotLabel, byDay, capAt, forbiddenAt, assignTeachers, validate, checkConstraints, countViolations,
    canSwap, generate, metricScore, evaluate, feedback, guessMetric };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Sched = api;
})(typeof window !== "undefined" ? window : globalThis);
