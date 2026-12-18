/* 파이썬 코드 모음: 실행 환경(prelude), 4차시 빈칸 코드, 5차시 기본 코드 */
(function (root) {
  const PRELUDE = String.raw`
import json, random, io, sys, time, traceback
from collections import deque
from contextlib import redirect_stdout
from js import SchedBridge as _B

DAYS = ["월", "화", "수", "목", "금"]
DAY_KEYS = ["월요일", "화요일", "수요일", "목요일", "금요일"]   # 시간표(dict)의 키: 요일별 스택 5개
PERIODS = [6, 5, 7, 5, 5]
SLOTS = [(d, p) for d in range(5) for p in range(PERIODS[d])]   # 28개 칸: (요일, 교시)
FIXED = {0: "창체", 16: "동아리", 17: "동아리"}                  # 고정된 칸 번호
HARD = ["공국1", "공수1", "공영1", "통사1", "통과1"]

def _flat(x):
    """요일별 스택 dict 시간표를 28칸 리스트로 읽기 전용 변환 (평가·검사용). 리스트는 그대로"""
    if isinstance(x, dict):
        out = []
        for k in DAY_KEYS:
            out.extend(x[k])
        return out
    return x

def _flat_all(xs):
    return [_flat(x) for x in xs]

def _tt(flat):
    """엔진이 학급마다 시간표를 만들 때 사용: 1교시부터 차례로 append → 마지막 교시가 TOP"""
    tt, k = {}, 0
    for d, key in enumerate(DAY_KEYS):
        st = []
        for p in range(PERIODS[d]):
            st.append(flat[k])
            k += 1
        tt[key] = st
    return tt

def is_hard(subject):
    return subject in HARD

def subject_at(timetable, i):
    """i번 칸(0~27)의 과목을 읽기만 함 (수정하지 않음)"""
    d, p = SLOTS[i]
    return timetable[DAY_KEYS[d]][p]

def slot_name(i):
    d, p = SLOTS[i]
    return DAYS[d] + "요일 " + str(p + 1) + "교시"

def metric(schedule, metric_id):
    """한 학급 시간표(요일별 스택 dict)의 평가 지표 점수(0~100)"""
    return _B.metricScore(json.dumps(_flat(schedule), ensure_ascii=False), metric_id)

def can_swap(schedules, ci, a, b):
    """ci번 학급(0부터)의 a칸과 b칸을 바꿔도 모든 편성 규칙을 지키는지 검사"""
    return bool(_B.canSwap(json.dumps(_flat_all(schedules), ensure_ascii=False), ci, a, b))

def violations(schedules):
    """편성 규칙 + 돌발상황 조건을 어긴 횟수 (0이면 모두 만족)"""
    return int(_B.countViolations(json.dumps(_flat_all(schedules), ensure_ascii=False)))

def regenerate():
    """모든 조건을 만족하는 새 시간표를 랜덤 생성 (못 찾으면 None)"""
    s = _B.generateWithConstraints()
    return json.loads(s) if s else None

def swapped(schedule, a, b):
    new = list(schedule)
    new[a], new[b] = new[b], new[a]
    return new

def make_swap_queue():
    """바꿔 볼 후보 (a, b)를 섞어서 담은 큐(deque)"""
    pairs = [(a, b) for a in range(28) for b in range(a + 1, 28) if a not in FIXED and b not in FIXED]
    random.shuffle(pairs)
    return deque(pairs)

def swap_pairs():
    """바꿔 볼 후보 (a, b)를 무작위로 섞은 리스트"""
    pairs = [(a, b) for a in range(28) for b in range(a + 1, 28) if a not in FIXED and b not in FIXED]
    random.shuffle(pairs)
    return pairs

_TR = {"rec": False, "ev": [], "days": {}}   # 4차시 시각화용 실행 기록 (실제 실행 중에 쌓임)
_DETAIL = 1                       # 앞의 몇 라운드를 자세히 기록할지

def _emit(**kw):
    if len(_TR["ev"]) < 40000:
        _TR["ev"].append(kw)

def _plain(x):
    if isinstance(x, (tuple, list)):
        return [_plain(v) for v in x]
    if isinstance(x, (bool, int, float, str)) or x is None:
        return x
    return str(x)

def _qdiff(old, new):
    if len(new) > len(old):
        k = len(new) - len(old)
        if new[:len(old)] == old:
            return ("push", "back", new[len(old):])
        if new[k:] == old:
            return ("push", "front", new[:k])
        return ("push", "back", new[len(old):])
    k = len(old) - len(new)
    if old[k:] == new:
        return ("pop", "front", old[:k])
    if old[:len(new)] == new:
        return ("pop", "back", old[len(new):])
    return ("pop", "front", old[:k])

def _mk_sel():
    st = {"last": None}
    def f(frame, event):
        L = frame.f_locals
        if "order" not in L or "scores" not in L:
            return
        order = _plain(list(L["order"]))
        scores = [round(float(x), 1) for x in L["scores"]]
        if event == "return":
            _emit(t="sel_end", order=order, scores=scores)
            return
        key = (repr(L.get("i")), repr(L.get("j")), repr(L.get("min_idx")), repr(order))
        if key != st["last"]:
            st["last"] = key
            _emit(t="sel", i=_plain(L.get("i")), j=_plain(L.get("j")), min_idx=_plain(L.get("min_idx")), order=order, scores=scores)
    return f

def _mk_cls():
    st = {"q": [], "o": False}
    def f(frame, event):
        L = frame.f_locals
        if not st["o"] and "order" in L:
            st["o"] = True
            _emit(t="order", order=_plain(list(L["order"])))
        q = L.get("queue")
        if q is None:
            return
        new = [_plain(x) for x in q]
        if new != st["q"]:
            kind, side, items = _qdiff(st["q"], new)
            for it in items:
                _emit(t="cq_" + kind, side=side, cls=it, qlen=len(new))
            st["q"] = new
    return f

def _mk_imp():
    st = {"init": False, "hlen": 0, "htop": None, "cur": None, "judge": False, "ab": None}
    def f(frame, event):
        L = frame.f_locals
        tt = L.get("current")
        if not isinstance(tt, dict):
            return
        for d, key in enumerate(DAY_KEYS):
            if isinstance(tt.get(key), list):
                _TR["days"][id(tt[key])] = d
        tgt = L.get("target")
        flat = list(_flat(tt))
        if not st["init"]:
            st["init"] = True
            st["cur"] = list(flat)
            _emit(t="imp_start", target=tgt, cur=list(flat))
        pending = st["judge"]
        st["judge"] = False
        ab = (L.get("a"), L.get("b"))
        if ab != st["ab"] and ab[0] is not None and ab[1] is not None:
            st["ab"] = ab
            _emit(t="cand", a=_plain(ab[0]), b=_plain(ab[1]))
        restored = False
        h = L.get("history")
        if h is not None and len(h) != st["hlen"]:
            if len(h) > st["hlen"]:
                _emit(t="s_push", item=list(_flat(h[-1])), size=len(h))
            else:
                _emit(t="s_pop", item=st["htop"], size=len(h))
                restored = True
            st["hlen"] = len(h)
            st["htop"] = list(_flat(h[-1])) if len(h) else None
        if flat != st["cur"]:
            _emit(t="cur", before=st["cur"], after=flat, reason="restore" if restored else "swap", a=_plain(L.get("a")), b=_plain(L.get("b")))
            st["cur"] = flat
            if not restored:
                st["judge"] = True
        if pending and "score" in L:
            _emit(t="judge", score=round(float(L["score"]), 1), best=round(float(L.get("best", 0)), 1))
        if event == "return":
            _emit(t="imp_end", reason="tries" if (L.get("tries") or 0) >= 80 else "pairs", tries=_plain(L.get("tries")))
    return f

def _mk_swp():
    st = {"s": None, "t": None}
    def f(frame, event):
        L = frame.f_locals
        stack = L.get("stack")
        if stack is None:
            return
        temp = L.get("temp")
        s1 = _plain(list(stack))
        t1 = _plain(list(temp)) if temp is not None else []
        if st["s"] is None:
            st["s"], st["t"] = s1, t1
            return
        s0, t0 = st["s"], st["t"]
        d, p = _TR["days"].get(id(stack)), _plain(L.get("p"))
        if len(s1) < len(s0):
            _emit(t="d_op", op="pop", on="day", subj=s0[-1], d=d, p=p, size=len(s1), tsize=len(t1))
        if len(t1) < len(t0):
            _emit(t="d_op", op="pop", on="temp", subj=t0[-1], d=d, p=p, size=len(s1), tsize=len(t1))
        if len(t1) > len(t0):
            _emit(t="d_op", op="append", on="temp", subj=t1[-1], d=d, p=p, size=len(s1), tsize=len(t1))
        if len(s1) > len(s0):
            _emit(t="d_op", op="append", on="day", subj=s1[-1], d=d, p=p, size=len(s1), tsize=len(t1))
        st["s"], st["t"] = s1, t1
    return f

def _guard(seconds):
    end = time.time() + seconds
    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<학생코드>":
            return None
        rec = None
        if _TR["rec"]:
            name = frame.f_code.co_name
            rec = _mk_sel() if name == "select_schedule" else _mk_cls() if name == "improve_all" else _mk_imp() if name == "improve_schedule" else _mk_swp() if name == "replace_in_stack" else None
        def local(frame, event, arg):
            if time.time() > end:
                raise TimeoutError("실행 시간이 너무 오래 걸립니다. 무한 반복이 아닌지 확인하세요.")
            if rec is not None:
                try:
                    rec(frame, event)
                except Exception:
                    pass
            return local
        return local
    return tracer

def _check_list(x, what):
    if not isinstance(x, list) or len(x) != 28:
        raise ValueError(what + "은(는) 28칸짜리 리스트여야 합니다. 지금은 " + type(x).__name__ + " 입니다.")

def _entry4(ns, init, checklist, rounds):
    schedules = [list(s) for s in init]
    log = []
    for r in range(1, rounds + 1):
        _TR["rec"] = r <= _DETAIL
        _emit(t="round_start", r=r, schedules=[list(s) for s in schedules])
        res = ns["improve_all"]([_tt(s) for s in schedules], checklist)
        if not isinstance(res, list) or len(res) != 3 or any(not isinstance(x, dict) or any(k not in x for k in DAY_KEYS) for x in res):
            raise ValueError("improve_all 은 3개 학급의 시간표(요일별 스택 dict)를 담은 리스트를 반환해야 합니다.")
        new = [list(_flat(x)) for x in res]
        for t in range(3):
            _check_list(new[t], str(t + 1) + "반 시간표")
            trial = [list(s) for s in schedules]
            trial[t] = list(new[t])
            check = json.loads(_B.validateAll(json.dumps(trial, ensure_ascii=False)))
            _emit(t="round_end", r=r, target=t, ok=bool(check["ok"]), changed=trial[t] != schedules[t],
                  error=(check["errors"][0] if not check["ok"] else ""), schedules=trial if check["ok"] else [list(s) for s in schedules])
            if check["ok"]:
                log.append(str(r) + "라운드: " + str(t + 1) + "반 " + ("개선 적용" if trial[t] != schedules[t] else "변화 없음"))
                schedules = trial
            else:
                log.append(str(r) + "라운드: " + str(t + 1) + "반 수정안이 편성 규칙을 위반해 취소했습니다 → " + check["errors"][0])
    return {"schedules": schedules, "log": log}

def _entry5(ns, init, checklist, rounds):
    res = ns["solve"]([list(s) for s in init], checklist)
    if not isinstance(res, list) or len(res) != 3:
        raise ValueError("solve 는 3개 학급 시간표(리스트 3개)를 반환해야 합니다.")
    for s in res:
        _check_list(s, "각 학급 시간표")
    return {"schedules": [list(s) for s in res], "log": []}

def _run(code, mode, init_json, checklist_json, rounds, seconds):
    buf = io.StringIO()
    ns = dict(_BASE)
    out = {}
    _TR["ev"] = []
    _TR["days"] = {}
    _TR["rec"] = False
    try:
        with redirect_stdout(buf):
            sys.settrace(_guard(seconds))
            try:
                exec(compile(code, "<학생코드>", "exec"), ns)
                entry = _entry4 if mode == "4" else _entry5
                out = entry(ns, json.loads(init_json), json.loads(checklist_json), rounds)
            finally:
                sys.settrace(None)
    except SyntaxError as e:
        out = {"error": {"kind": type(e).__name__, "line": e.lineno, "msg": e.msg or str(e), "text": (e.text or "").strip()}}
    except BaseException as e:
        line = None
        for fr in traceback.extract_tb(e.__traceback__):
            if fr.filename == "<학생코드>":
                line = fr.lineno
        out = {"error": {"kind": type(e).__name__, "line": line, "msg": str(e), "text": ""}}
    _TR["rec"] = False
    if mode == "4":
        out["trace"] = _TR["ev"]
    out["stdout"] = buf.getvalue()
    return json.dumps(out, ensure_ascii=False)

_BASE = dict(globals())
`;

  const DEFAULT5 = String.raw`# 5차시: 시간표 재구성 프로그램
# 이 코드는 AI와 대화하며 함께 고쳐 나갈 수 있습니다.
# solve(schedules, checklist) 는 3개 학급의 시간표를 받아 조건을 만족하도록 바꾼 새 시간표를 돌려줍니다.
#   schedules[0] = 1반, schedules[1] = 2반, schedules[2] = 3반  (각각 28칸 과목 리스트)
# 사용할 수 있는 함수: violations, can_swap, swapped, metric, regenerate, make_swap_queue, slot_name

def solve(schedules, checklist):
    current = [list(s) for s in schedules]
    best_v = violations(current)           # 편성 규칙 + 돌발상황 조건을 어긴 횟수

    for step in range(3000):
        if best_v == 0:
            break
        c = random.randrange(3)            # 바꿀 학급을 무작위로 고름
        a, b = random.sample(range(28), 2) # 바꿀 두 칸을 무작위로 고름
        if a in FIXED or b in FIXED or current[c][a] == current[c][b]:
            continue
        if not can_swap(current, c, a, b): # 시수·교사 중복 등 편성 규칙을 깨는 교환은 건너뜀
            continue
        trial = [list(s) for s in current]
        trial[c] = swapped(trial[c], a, b)
        v = violations(trial)
        if v <= best_v:                    # 위반이 늘지 않으면 받아들임
            current, best_v = trial, v

    print("남은 위반 수:", best_v)
    return current
`;

  root.PyCode = { PRELUDE, DEFAULT5 };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PyCode;
})(typeof window !== "undefined" ? window : globalThis);
