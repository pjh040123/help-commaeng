/* 5차시 돌발상황 풀 (규칙 기반 생성; AI 연결 시에는 AI가 만든 상황도 같은 구조로 추가됨) */
(function (root) {
  const S = root.Sched || require("./schedule.js");
  let seq = 0;
  const cid = (p) => `${p}-${++seq}`;

  const POOL = [
    {
      key: "teacher_sick", level: "기본", title: "갑작스러운 교사 부재",
      why: "수업을 취소하면 시수가 부족해져 학생의 학습권이 침해되고, 한 학급에 공수1이 몰리면 학업 부담이 커집니다. 교사 중복 없이 수업을 이어 가야 합니다.",
      story: [
        "수요일 오전, 공수1을 담당하는 두 교사 중 한 명이 갑작스럽게 병가를 신청했습니다. 교무부장 선생님은 수요일 하루 동안 공수1 수업을 맡을 수 있는 교사가 한 명뿐이라고 알려 왔습니다.",
        "학교에서는 대체 교사를 구하기 어려운 상황이고, 수업을 무작정 취소할 수도 없습니다. 학생과 학부모는 학업 부담이 특정 요일에 몰리지 않기를 바라고 있습니다.",
      ],
      stakeholders: "교무부장, 공수1 교사, 1·2·3반 학생, 학부모",
      keep: ["과목별 주당 시수 유지", "월 1교시 창체 · 수 6~7교시 동아리 고정", "기존 체크리스트 기준 최대한 유지"],
      change: ["공수1 수업의 요일·교시", "다른 과목과의 교환"],
      tasks: ["수요일에는 공수1을 한 번에 한 학급만 배정하세요.", "다른 과목의 교사 중복이 새로 생기지 않게 하세요."],
      cons: () => [{ id: cid("off"), type: "teacher_off", subject: "공수1", days: [2], text: "수요일에는 공수1을 한 번에 최대 1개 학급만 수업할 수 있다(교사 1명 부재)." }],
    },
    {
      key: "thu_program", level: "기본", title: "특정 교시 수업 제한",
      why: "공동 프로그램은 학년 전체가 참여해야 의미가 있으므로 정규 교과를 비워야 합니다. 비운 시수는 다른 시간에 보충해야 하며, 그 과정에서 학업 부담이 늘 수 있습니다.",
      story: [
        "학교는 목요일 1~2교시에 학년 전체 공동 프로그램(강당 특강 및 진로 활동)을 운영하기로 결정했습니다. 강의식 핵심 교과(공국1·공수1·공영1·통사1·통과1)는 그 시간에 배치할 수 없고, 체육·미술·정보처럼 활동형 수업만 가능합니다.",
        "다만 전체 과목의 주당 시수는 반드시 유지해야 하며, 기존 시간표의 학업 부담이 다른 요일로 지나치게 몰리지 않아야 합니다.",
      ],
      stakeholders: "학년 부장, 진로 담당 교사, 체육·미술·정보 교사",
      keep: ["과목별 주당 시수", "이동수업 교사·공간 중복 금지"],
      change: ["목요일 1~2교시 수업 배치", "핵심 교과의 요일·교시"],
      tasks: ["목요일 1~2교시에는 핵심 교과를 배치하지 마세요.", "이동수업(체육·미술·정보)이 겹치지 않게 세 학급을 함께 조정하세요."],
      cons: () => [{ id: cid("slot"), type: "slot_restrict", days: [3], periods: [0, 1], forbid: "core", text: "목요일 1~2교시에는 핵심 교과(공국1·공수1·공영1·통사1·통과1)를 배치할 수 없다." }],
    },
    {
      key: "art_room", level: "기본", title: "이동수업 공간 사용 제한",
      why: "미술은 전용 공간이 필요한 이동수업이라 시설이 막히면 수업 자체가 불가능합니다. 시수를 채우려면 다른 요일로 옮겨야 하고, 교사가 한 명뿐이라 학급 간 시간 충돌에 주의해야 합니다.",
      story: [
        "학교 시설 점검으로 이번 주 화요일과 목요일에는 미술실을 사용할 수 없게 되었습니다. 미술 수업은 일반 교실에서 진행할 수 없고, 미술 교사는 한 명뿐입니다.",
        "3개 학급의 미술 수업을 월·수·금요일로 옮겨야 합니다. 이 과정에서 다른 교과의 교사 중복이나 시간표 충돌이 생기지 않아야 합니다.",
      ],
      stakeholders: "시설 담당자, 미술 교사, 3개 학급 학생",
      keep: ["미술 주당 2시간", "다른 교과의 교사 중복 금지"],
      change: ["미술 수업의 요일·교시", "교환 대상 과목"],
      tasks: ["화·목요일에는 미술 수업이 없어야 합니다.", "3개 학급의 미술이 같은 시간에 겹치지 않게 하세요."],
      cons: () => [{ id: cid("room"), type: "room_closed", subject: "미술", days: [1, 3], text: "화·목요일에는 미술실을 사용할 수 없다(미술 배치 금지)." }],
    },
    {
      key: "stress", level: "기본", title: "학생들의 학업 부담 증가",
      why: "과도한 학업 부담은 스트레스와 휴식 부족으로 이어져 학생의 정신건강에 영향을 줍니다. 시간표가 학생 부담을 줄이는 방향으로 설계되어야 합니다.",
      story: [
        "최근 설문조사에서 학생들이 특정 요일의 시험·수행평가 준비와 어려운 과목의 연속 수업 때문에 큰 스트레스를 느낀다는 결과가 나왔습니다. 학생회는 시간표 개선을 공식 요청했습니다.",
        "교과 시수와 교사 배정은 유지하면서 세 학급의 요일별 부담을 균형 있게 조정해야 합니다.",
      ],
      stakeholders: "학생회, 보건교사, 담임교사",
      keep: ["교과 시수", "교사 배정 조건"],
      change: ["어려운 과목의 요일·교시"],
      tasks: ["어려운 과목은 하루에 최대 4개까지만 두세요.", "어려운 과목이 3교시 연속되지 않게 하세요."],
      cons: () => [
        { id: cid("max"), type: "max_hard_per_day", max: 4, text: "모든 학급은 하루에 어려운 과목을 최대 4개까지만 배치한다." },
        { id: cid("run"), type: "no_hard_run", len: 3, text: "어려운 과목을 3교시 연속 배치하지 않는다." },
      ],
    },
    {
      key: "sick_art", level: "심화", title: "교사 부재 + 이동수업 제한",
      why: "두 제약이 동시에 걸리면 옮길 수 있는 칸이 크게 줄어듭니다. 한쪽을 해결하다 다른 쪽을 어기기 쉬워서 전체를 함께 보고 해결해야 합니다.",
      story: [
        "수요일에 공수1 교사 한 명이 병가를 냈고, 같은 주 화요일에는 미술실 도색 공사가 시작되었습니다. 두 가지 문제가 동시에 발생해 교무실이 혼란스럽습니다.",
        "한 문제를 해결하려고 수업을 옮기면 다른 문제가 다시 생길 수 있습니다. 두 조건을 함께 고려해 세 학급을 동시에 조정해야 합니다.",
      ],
      stakeholders: "교무부장, 시설 담당자, 공수1·미술 교사, 3개 학급",
      keep: ["과목별 주당 시수", "고정 시간", "교사·공간 중복 금지"],
      change: ["공수1과 미술 수업의 위치", "교환 가능한 다른 과목"],
      tasks: ["수요일 공수1은 한 학급씩만 배정하세요.", "화요일에는 미술을 배치하지 마세요."],
      cons: () => [
        { id: cid("off"), type: "teacher_off", subject: "공수1", days: [2], text: "수요일에는 공수1을 한 번에 최대 1개 학급만 수업할 수 있다(교사 1명 부재)." },
        { id: cid("room"), type: "room_closed", subject: "미술", days: [1], text: "화요일에는 미술실을 사용할 수 없다." },
      ],
    },
    {
      key: "career_info", level: "심화", title: "진로체험 시간 신설 + 정보실 점검",
      why: "진로체험은 학생의 진로 탐색을 위한 활동이고 정보실 점검은 미루기 어렵습니다. 두 조건이 겹치면 활동형 교과 배치가 서로 부딪칩니다.",
      story: [
        "금요일 4~5교시에 학년 전체 진로체험 프로그램이 신설되었고, 같은 시기에 월요일 정보실의 네트워크 점검이 예정되어 정보 수업을 할 수 없게 되었습니다.",
        "진로체험 시간에는 활동형 교과(체육·미술·정보)만 가능합니다. 금요일의 활동형 수업과 월요일 정보 수업이 서로 충돌하지 않도록 조정해야 합니다.",
      ],
      stakeholders: "진로 담당 교사, 정보 교사, 학년 부장",
      keep: ["과목별 주당 시수", "이동수업 교사·공간 중복 금지"],
      change: ["금요일 4~5교시 배치", "정보 수업의 요일"],
      tasks: ["금요일 4~5교시에 핵심 교과를 배치하지 마세요.", "월요일에는 정보 수업을 배치하지 마세요."],
      cons: () => [
        { id: cid("slot"), type: "slot_restrict", days: [4], periods: [3, 4], forbid: "core", text: "금요일 4~5교시에는 핵심 교과를 배치할 수 없다(진로체험)." },
        { id: cid("room"), type: "room_closed", subject: "정보", days: [0], text: "월요일에는 정보실을 사용할 수 없다." },
      ],
    },
    {
      key: "complex", level: "도전", title: "복합적인 학교 운영 문제",
      why: "세 가지 제약이 동시에 걸려 단순 이동으로는 해결되지 않고, 학급별 학업 부담과 체크리스트까지 함께 만족해야 하는 복합 문제입니다.",
      story: [
        "교육청 지침으로 목요일 1~2교시에 학년 전체 진로체험이 편성되었고, 동시에 공영1 담당 교사 한 명이 화요일에 외부 연수를 가게 되었습니다. 설상가상으로 화요일에는 미술실도 사용할 수 없습니다.",
        "단순히 수업을 다른 시간으로 옮기는 것만으로는 해결되지 않습니다. 학급별 학업 부담과 기존 체크리스트까지 함께 고려하면서 세 가지 조건을 모두 만족하는 시간표를 설계해야 합니다.",
      ],
      stakeholders: "교육청, 교무부장, 공영1·미술 교사, 학생회",
      keep: ["과목별 주당 시수", "월 1교시 창체 · 수 6~7교시 동아리", "교사·공간 중복 금지", "체크리스트 기준"],
      change: ["거의 모든 교과의 요일·교시"],
      tasks: ["목요일 1~2교시에 핵심 교과 배치 금지", "화요일 공영1은 한 번에 한 학급만", "화요일 미술 배치 금지"],
      cons: () => [
        { id: cid("slot"), type: "slot_restrict", days: [3], periods: [0, 1], forbid: "core", text: "목요일 1~2교시에는 핵심 교과를 배치할 수 없다." },
        { id: cid("off"), type: "teacher_off", subject: "공영1", days: [1], text: "화요일에는 공영1을 한 번에 최대 1개 학급만 수업할 수 있다(교사 1명 연수)." },
        { id: cid("room"), type: "room_closed", subject: "미술", days: [1], text: "화요일에는 미술실을 사용할 수 없다." },
      ],
    },
  ];

  // 새 조건이 기존 조건과 겹치거나 충돌하는 부분을 학생에게 알려 주기 위한 설명
  function conflicts(newCons, oldCons) {
    const out = [], inter = (a, b) => (a || []).filter((x) => (b || []).includes(x));
    newCons.forEach((n) => oldCons.forEach((o) => {
      const dd = inter(n.days, o.days);
      if ((n.type === "teacher_off" || n.type === "room_closed") && n.subject === o.subject && o.type !== "slot_restrict" && dd.length)
        out.push(`[${n.subject}] 같은 요일에 제한이 겹칩니다. 기존 조건: ${o.text}`);
      if (n.type === "slot_restrict" && o.type === "slot_restrict" && dd.length && inter(n.periods, o.periods).length)
        out.push(`수업 제한 시간이 기존 조건과 겹칩니다. 기존 조건: ${o.text}`);
      if (n.type === "slot_restrict" && o.type === "slot_restrict" && !dd.length)
        out.push(`기존 수업 제한(${o.text})에 이어 핵심 교과를 둘 수 있는 칸이 더 줄어듭니다.`);
      if ((n.type === "max_hard_per_day" || n.type === "no_hard_run") && o.type === "slot_restrict")
        out.push(`어려운 과목 상한과 기존 수업 제한(${o.text})이 함께 걸려 배치 가능한 칸이 좁아집니다.`);
      if (n.type === "slot_restrict" && (o.type === "max_hard_per_day" || o.type === "no_hard_run"))
        out.push(`새 수업 제한이 기존 조건(${o.text})과 함께 걸려 배치 가능한 칸이 좁아집니다.`);
    }));
    return Array.from(new Set(out));
  }

  function feasible(cons) { return !!S.generate({ constraints: cons }); }

  // 학급별 요일 부담을 분석해 후속 돌발상황을 만든다(규칙 기반)
  function dynamicFollowUp(schedules, existing) {
    let best = null;
    schedules.forEach((f, c) => S.byDay(f).forEach((row, d) => {
      const n = row.filter(S.isHard).length;
      if (!best || n > best.n) best = { c, d, n };
    }));
    if (!best) return null;
    const lastP = S.PERIODS[best.d] === 7 ? 4 : S.PERIODS[best.d] - 1;
    const text = `${S.DAYS[best.d]}요일 ${lastP + 1}교시에는 핵심 교과를 배치할 수 없다(학년 공동 프로그램).`;
    if (existing.some((c) => c.type === "slot_restrict" && c.days.includes(best.d) && c.periods.includes(lastP))) return null;
    return {
      key: "dyn", level: "심화", title: `${S.DAYS[best.d]}요일 ${lastP + 1}교시 학년 공동 프로그램`,
      story: [
        `현재 시간표를 분석해 보니 ${S.CLASSES[best.c]}의 ${S.DAYS[best.d]}요일에 어려운 과목이 ${best.n}개로 가장 많이 집중되어 있습니다.`,
        `그런데 학교가 ${S.DAYS[best.d]}요일 ${lastP + 1}교시에 학년 공동 프로그램을 진행하기로 했습니다. 그 시간에는 핵심 교과를 배치할 수 없어 기존 시간표를 다시 조정해야 합니다.`,
      ],
      why: "특정 요일에 어려운 과목이 몰린 학급은 학업 부담과 피로가 커집니다. 공동 프로그램이 추가되면 남은 시간에 수업을 다시 배치해야 하므로 기존 조건과 함께 조정해야 합니다.",
      stakeholders: "학년 부장, 3개 학급 담임",
      keep: ["앞서 발생한 모든 돌발상황의 조건", "과목별 주당 시수"],
      change: ["해당 교시에 있던 수업의 위치"],
      tasks: [text],
      cons: () => [{ id: cid("slot"), type: "slot_restrict", days: [best.d], periods: [lastP], forbid: "core", text }],
    };
  }

  // used: 이미 사용한 key 목록, level: 원하는 난이도(없으면 자동)
  function next(existingCons, used, level, schedules) {
    const cands = [];
    if (schedules && used.length && (!level || level === "심화")) {
      const dyn = dynamicFollowUp(schedules, existingCons);
      if (dyn) cands.push(dyn);
    }
    POOL.filter((p) => !used.includes(p.key) && (!level || p.level === level)).forEach((p) => cands.push(p));
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
    for (const p of cands) {
      const cons = p.cons();
      if (feasible(existingCons.concat(cons))) return Object.assign({}, p, { constraints: cons, id: `sc-${++seq}`, conflicts: conflicts(cons, existingCons) });
    }
    return null;
  }

  const api = { POOL, next, cid, conflicts };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Scenarios = api;
})(typeof window !== "undefined" ? window : globalThis);
