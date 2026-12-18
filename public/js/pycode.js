/* 파이썬 코드 모음: 실행 환경(prelude), 4차시 빈칸 코드, 5차시 기본 코드 */
(function (root) {
  const PRELUDE = String.raw`
import json, random, io, sys, time, traceback
from collections import deque
from contextlib import redirect_stdout
from js import SchedBridge as _B

DAYS = ["월", "화", "수", "목", "금"]
PERIODS = [6, 5, 7, 5, 5]
SLOTS = [(d, p) for d in range(5) for p in range(PERIODS[d])]   # 28개 칸: (요일, 교시)
FIXED = {0: "창체", 16: "동아리", 17: "동아리"}                  # 고정된 칸 번호
HARD = ["공국1", "공수1", "공영1", "통사1", "통과1"]

def is_hard(subject):
    return subject in HARD

def slot_name(i):
    d, p = SLOTS[i]
    return DAYS[d] + "요일 " + str(p + 1) + "교시"

def metric(schedule, metric_id):
    """한 학급 시간표(28칸 리스트)의 평가 지표 점수(0~100)"""
    return _B.metricScore(json.dumps(schedule, ensure_ascii=False), metric_id)

def can_swap(schedules, ci, a, b):
    """ci번 학급(0부터)의 a칸과 b칸을 바꿔도 모든 편성 규칙을 지키는지 검사"""
    return bool(_B.canSwap(json.dumps(schedules, ensure_ascii=False), ci, a, b))

def violations(schedules):
    """편성 규칙 + 돌발상황 조건을 어긴 횟수 (0이면 모두 만족)"""
    return int(_B.countViolations(json.dumps(schedules, ensure_ascii=False)))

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

def _guard(seconds):
    end = time.time() + seconds
    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<학생코드>":
            return None
        def local(frame, event, arg):
            if time.time() > end:
                raise TimeoutError("실행 시간이 너무 오래 걸립니다. 무한 반복이 아닌지 확인하세요.")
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
        t = ns["select_schedule"]([list(s) for s in schedules], checklist)
        if isinstance(t, bool) or not isinstance(t, int) or not 0 <= t < 3:
            raise ValueError("select_schedule 은 0~2 사이의 정수(학급 번호)를 반환해야 합니다. 지금은 " + repr(t) + " 입니다.")
        new = ns["improve_schedule"]([list(s) for s in schedules], t, checklist)
        _check_list(new, "improve_schedule 의 반환값")
        trial = [list(s) for s in schedules]
        trial[t] = list(new)
        check = json.loads(_B.validateAll(json.dumps(trial, ensure_ascii=False)))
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
    out["stdout"] = buf.getvalue()
    return json.dumps(out, ensure_ascii=False)

_BASE = dict(globals())
`;

  const BLANK = "______________________________";

  const TEMPLATE4 = String.raw`# 1. 과목별 시수 정보 (참고용)
subjects = {
    "공국1": 4, "공수1": 4, "공영1": 4,
    "통사1": 3, "통과1": 3, "정보": 3,
    "체육": 2, "미술": 2, "동아리": 2, "창체": 1
}


# 2. 체크리스트에 따른 시간표 평가  (schedule: 한 학급의 28칸 과목 리스트)
def evaluate_schedule(schedule, checklist):
    score = 0
    total = sum(item["importance"] for item in checklist)   # 중요도의 합

    for item in checklist:
        # [빈칸 1] 이 항목의 점수(0~100)에 중요도 비율을 곱해 score에 더하세요.
        ${BLANK}

    return score


# 3. 시간표 개선 대상 선택  (schedules: 1~3반 시간표 3개)
def select_schedule(schedules, checklist):
    scores = [evaluate_schedule(s, checklist) for s in schedules]
    order = [0, 1, 2]                      # 학급 번호(0=1반, 1=2반, 2=3반)

    # 선택정렬: 점수가 낮은 학급이 앞에 오도록 정렬합니다.
    for i in range(len(order)):
        min_idx = i
        for j in range(i + 1, len(order)):
            # [빈칸 2] order[j]의 점수가 order[min_idx]의 점수보다 낮으면 min_idx를 j로 바꾸세요.
            ${BLANK}
        order[i], order[min_idx] = order[min_idx], order[i]

    target = order[0]                      # 점수가 가장 낮은 학급을 개선 대상으로
    return target


# 4. 시간표 개선  (target: 개선할 학급 번호)
def improve_schedule(schedules, target, checklist):
    current = [list(s) for s in schedules]
    new_schedule = current[target]
    best = evaluate_schedule(new_schedule, checklist)
    queue = make_swap_queue()              # 큐: 서로 바꿔 볼 (칸 a, 칸 b) 후보들
    moves = []                             # 스택: 실제로 적용한 교환 기록

    tries = 0
    while len(queue) > 0 and tries < 80:
        tries += 1
        # [빈칸 3-1] 큐의 맨 앞에서 후보 하나를 꺼내 a, b에 저장하세요.
        a, b = ${BLANK}

        if not can_swap(current, target, a, b):   # 교사 중복 등 규칙 위반이면 건너뜀
            continue
        candidate = swapped(new_schedule, a, b)
        candidate_score = evaluate_schedule(candidate, checklist)

        # [빈칸 3-2] 점수가 더 높아졌다면 교환을 적용하세요.
        #   (best, new_schedule, current[target]을 갱신하고, 스택 moves에 (a, b)를 push)
        ${BLANK}

    print("적용한 교환(스택):", moves)
    return new_schedule
`;

  const BLANKS = [
    { id: "빈칸 1", title: "체크리스트 평가 기준 반영",
      explain: "체크리스트의 각 항목은 평가 지표(metric)와 중요도(importance)를 가집니다. 지표 점수에 중요도 비율을 곱해 더하면 '가중 평균' 점수가 됩니다.",
      hint: "metric(schedule, item[\"metric\"]) 는 0~100점을 돌려줍니다. 여기에 item[\"importance\"] / total 을 곱해 score에 += 하세요.",
      answer: "score += metric(schedule, item[\"metric\"]) * item[\"importance\"] / total" },
    { id: "빈칸 2", title: "선택정렬로 개선할 학급 선택",
      explain: "선택정렬은 '남은 것 중 가장 작은 값의 위치(min_idx)'를 찾아 앞으로 보내는 정렬입니다. 점수가 가장 낮은 학급을 먼저 개선하면 학급 간 점수 편차가 줄어듭니다.",
      hint: "if 조건문 안에서 scores[order[j]] 와 scores[order[min_idx]] 를 비교하고, 참이면 min_idx = j 로 바꿉니다(들여쓰기 주의!).",
      answer: "if scores[order[j]] < scores[order[min_idx]]:\n                min_idx = j" },
    { id: "빈칸 3-1", title: "큐에서 교환 후보 꺼내기",
      explain: "큐(queue)는 먼저 들어온 것이 먼저 나오는(FIFO) 자료구조입니다. deque의 popleft()는 맨 앞 원소를 꺼냅니다.",
      hint: "queue.popleft() 는 (a, b) 형태의 튜플을 돌려줍니다.",
      answer: "queue.popleft()" },
    { id: "빈칸 3-2", title: "점수가 좋아지면 교환 적용 + 스택에 기록",
      explain: "스택(stack)은 나중에 들어온 것이 먼저 나오는(LIFO) 자료구조입니다. 파이썬 리스트의 append()가 push, pop()이 pop입니다. 기록해 두면 나중에 교환을 되돌릴 수 있어요.",
      hint: "if candidate_score > best: 아래에 best, new_schedule, current[target] 을 갱신하고 moves.append((a, b)) 를 하세요.",
      answer: "if candidate_score > best:\n            best = candidate_score\n            new_schedule = candidate\n            current[target] = candidate\n            moves.append((a, b))" },
  ];

  const SOLUTION4 = TEMPLATE4
    .replace("# [빈칸 1] 이 항목의 점수(0~100)에 중요도 비율을 곱해 score에 더하세요.\n        " + BLANK, "# [빈칸 1] 완료\n        " + BLANKS[0].answer)
    .replace("# [빈칸 2] order[j]의 점수가 order[min_idx]의 점수보다 낮으면 min_idx를 j로 바꾸세요.\n            " + BLANK, "# [빈칸 2] 완료\n            " + BLANKS[1].answer)
    .replace("a, b = " + BLANK, "a, b = " + BLANKS[2].answer)
    .replace("#   (best, new_schedule, current[target]을 갱신하고, 스택 moves에 (a, b)를 push)\n        " + BLANK, "#   (완료)\n        " + BLANKS[3].answer);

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

  root.PyCode = { PRELUDE, TEMPLATE4, BLANKS, SOLUTION4, DEFAULT5, BLANK };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PyCode;
})(typeof window !== "undefined" ? window : globalThis);
