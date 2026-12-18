/* 4차시 빈칸 코드: 스택 · 큐 · 선택정렬. 정답은 이 파일에 없습니다(학생 화면에 공개하지 않음). */
(function (root) {
  const TEMPLATE4 = String.raw`# 1. 과목별 시수 정보 (참고용)
subjects = {
    "공국1": 4, "공수1": 4, "공영1": 4,
    "통사1": 3, "통과1": 3, "정보": 3,
    "체육": 2, "미술": 2, "동아리": 2, "창체": 1
}


# 2. 체크리스트에 따른 시간표 평가 (schedule: 한 학급의 28칸 과목 리스트)
def evaluate_schedule(schedule, checklist):
    score = 0
    total = sum(item["importance"] for item in checklist)   # 중요도의 합

    for item in checklist:
        score += metric(schedule, item["metric"]) * item["importance"] / total

    return score


# 3. 시간표 개선 대상 선택 (schedules: 1~3반 시간표 3개) - 선택정렬
def select_schedule(schedules, checklist):
    scores = [evaluate_schedule(s, checklist) for s in schedules]
    order = [0, 1, 2]                      # 학급 번호 (0=1반, 1=2반, 2=3반)

    # 점수가 낮은 학급이 앞에 오도록 order를 정렬합니다.
    for i in range(len(order)):
        min_idx = i
        for j in range(i + 1, len(order)):
{{B1}}
{{B2}}

    return order                           # 점수가 낮은 순서의 학급 번호 (order[0]이 가장 낮은 학급)


# 4. 시간표 개선 - 큐로 후보를 관리하고, 스택으로 수정 전 상태를 보관
def improve_schedule(schedules, target, checklist):
    current = [list(s) for s in schedules]
    best = evaluate_schedule(current[target], checklist)

    queue = deque()                        # 큐: 바꿔 볼 (칸 a, 칸 b) 후보
    for a, b in swap_pairs():
{{B3}}

    history = []                           # 스택: 수정하기 전 시간표를 쌓아 둠
    tries = 0
    while len(queue) > 0 and tries < 80:   # 후보는 최대 80번까지 탐색
        tries += 1
{{B4}}

        if not can_swap(current, target, a, b):   # 교사 중복 등 규칙 위반이면 건너뜀
            continue

{{B5}}
        current[target] = swap_by_stack(current[target], a, b)
        score = evaluate_schedule(current[target], checklist)

        if score > best:
            best = score                   # 좋아졌으니 수정을 유지
        else:
{{B6}}

    return current[target]


# 5. 요일별 스택으로 두 칸의 과목 교환 (to_stacks, from_stacks는 미리 만들어 둔 함수)
#    stacks[0]~stacks[4] = 월~금 스택 (맨 아래가 1교시, 맨 위가 TOP)
def swap_by_stack(schedule, a, b):
    stacks = to_stacks(schedule)
    da, pa = SLOTS[a]                      # a칸의 (요일 번호, 교시 번호)
    db, pb = SLOTS[b]
    sb = stacks[db][pb]
    sa = replace_in_stack(stacks[da], pa, sb)   # a칸에 b의 과목을 넣고, 원래 a의 과목을 돌려받음
    replace_in_stack(stacks[db], pb, sa)        # b칸에 a의 과목을 넣음
    return from_stacks(stacks)


# 6. 스택 한 개에서 p번째(0부터) 교시의 과목을 new_subject로 바꾸고, 원래 과목을 돌려줌
def replace_in_stack(stack, p, new_subject):
    temp = []                              # 임시 스택
    while len(stack) > p + 1:              # 목표 교시 위에 쌓인 과목을 모두 꺼내 임시 스택에 보관
{{B7}}
{{B8}}
    while len(temp) > 0:                   # 임시 스택에서 꺼내 원래 순서대로 쌓아 복원
{{B9}}
    return old
`;

  const BLANKS = [
    { n: 1, title: "선택정렬: 최솟값 위치 찾기", concept: "선택정렬 (Selection Sort) - 최솟값 탐색",
      role: "아직 정렬하지 않은 구간(i~끝)에서 점수가 가장 낮은 학급의 위치를 min_idx에 기억합니다.",
      think: "order[j]는 학급 번호이고, 그 학급의 점수는 scores[학급 번호]입니다. 지금까지의 최솟값(order[min_idx])보다 더 낮은 점수를 만나면 min_idx를 갱신해야 해요. 조건문의 들여쓰기에 주의하세요.",
      principle: "선택정렬은 '남은 것 중 가장 작은 것의 위치'를 찾는 과정을 반복합니다. 처음에는 i번째를 최솟값이라 가정하고 j를 한 칸씩 늘려 가며 비교합니다.",
      rows: 2,
      answer: "if scores[order[j]] < scores[order[min_idx]]:\n    min_idx = j" },
    { n: 2, title: "선택정렬: 최솟값과 자리 교환", concept: "선택정렬 (Selection Sort) - 교환",
      role: "찾은 최솟값(min_idx)을 정렬 구간의 맨 앞(i)으로 보냅니다. 이 줄이 있어야 order[0]이 가장 점수가 낮은 학급이 됩니다.",
      think: "order 리스트의 i번째 원소와 min_idx번째 원소의 자리를 서로 바꿉니다. 파이썬은 임시 변수 없이 'a, b = b, a' 형태로 두 값을 한 번에 맞바꿀 수 있어요.",
      principle: "한 바퀴가 끝날 때마다 앞쪽 구간이 정렬 완료되므로, 교환 한 번이 정렬을 한 칸 전진시킵니다.",
      rows: 1,
      answer: "order[i], order[min_idx] = order[min_idx], order[i]" },
    { n: 3, title: "큐: 개선 후보를 줄 세우기", concept: "큐 (Queue, FIFO)",
      role: "바꿔 볼 후보 (a, b)를 큐의 뒤쪽에 차례대로 넣습니다. 먼저 넣은 후보가 먼저 검토됩니다.",
      think: "queue는 deque입니다. deque에서 '오른쪽 끝에 추가'하는 메서드를 떠올려 보세요. 넣을 값은 (a, b) 한 쌍(튜플)입니다. 어려운 과목이 있는 칸 a만 후보로 삼도록 if 조건을 붙이면 더 효율적이에요. (is_hard(과목) 사용)",
      principle: "큐는 줄서기와 같습니다. 들어온 순서대로 나가므로(First In, First Out) 먼저 발견한 개선 대상부터 탐색합니다.",
      rows: 2,
      answer: "if is_hard(current[target][a]):\n    queue.append((a, b))" },
    { n: 4, title: "큐: 맨 앞 후보 꺼내기", concept: "큐 (Queue, FIFO)",
      role: "큐 맨 앞(가장 먼저 들어온) 후보를 꺼내 a, b에 저장합니다. 꺼낸 후보는 큐에서 사라져 같은 후보를 두 번 검토하지 않아요.",
      think: "deque에는 왼쪽 끝에서 꺼내는 메서드가 있습니다(pop 앞에 '왼쪽'을 뜻하는 말이 붙어요). 꺼낸 튜플 (a, b)를 두 변수 a, b에 한 번에 풀어서 저장하세요.",
      principle: "FIFO는 큐의 앞에서 꺼내고 뒤에 넣는 구조입니다. 리스트의 맨 앞을 꺼내는 것보다 deque가 훨씬 빠릅니다.",
      rows: 1,
      answer: "a, b = queue.popleft()" },
    { n: 5, title: "스택: 수정 전 상태 저장 (push)", concept: "스택 (Stack, LIFO)",
      role: "시간표를 바꾸기 직전의 상태를 history 스택 맨 위에 쌓아 둡니다. 나중에 결과가 나쁘면 이 상태로 돌아갑니다.",
      think: "파이썬 리스트에서 '맨 뒤에 추가'하는 메서드가 스택의 push입니다. 쌓을 값은 현재 학급 시간표(current[target])의 복사본이어야 해요. 복사하지 않으면 나중에 같이 바뀌어 버립니다. 힌트: list(...)로 복사할 수 있어요.",
      principle: "스택은 접시 쌓기와 같습니다. 가장 나중에 쌓은 것이 가장 먼저 나옵니다(Last In, First Out).",
      rows: 1,
      answer: "history.append(list(current[target]))" },
    { n: 6, title: "스택: 이전 상태로 복원 (pop)", concept: "스택 (Stack, LIFO)",
      role: "수정 결과 점수가 좋아지지 않았을 때, history 맨 위에 있는 '수정 전 상태'를 꺼내 시간표를 원래대로 되돌립니다.",
      think: "리스트에서 맨 마지막 원소를 꺼내 돌려주는 메서드를 쓰면 방금 쌓은 상태가 나옵니다. 꺼낸 값을 current[target]에 다시 넣어야 복원이 완성돼요. 꺼내지 않고 보기만 하면 스택이 계속 커집니다.",
      principle: "LIFO이므로 pop은 가장 최근에 push한 상태를 돌려줍니다. 그래서 '직전의 수정'만 정확히 취소할 수 있습니다.",
      rows: 1,
      answer: "current[target] = history.pop()" },
    { n: 7, title: "요일 스택: 위에 쌓인 과목을 임시 스택으로 (pop → append)", concept: "스택 (Stack, LIFO) - 요일별 스택",
      role: "목표 교시(p) 위에 쌓인 과목을 TOP부터 하나씩 pop 해서 temp 스택에 append 합니다. 목표 과목이 스택의 맨 위(TOP)로 드러납니다.",
      think: "stack.pop()은 맨 위(TOP) 과목을 꺼내 돌려주고, temp.append(값)은 temp의 맨 위에 올립니다. 두 연산을 한 줄에 합쳐 쓸 수 있어요. 과목 이름을 직접 쓰지 않아도 pop이 돌려주는 값이 그대로 temp에 쌓입니다. 변수 이름을 바꾸고 싶다면 아래 줄과 이름이 서로 맞아야 합니다.",
      principle: "LIFO라서 temp에는 원래와 거꾸로 쌓입니다. 이 성질 덕분에 나중에 temp에서 꺼내 다시 쌓으면 원래 순서가 복원됩니다.",
      rows: 1,
      answer: "temp.append(stack.pop())" },
    { n: 8, title: "요일 스택: 목표 과목 꺼내고 새 과목 쌓기 (pop, append)", concept: "스택 (Stack, LIFO) - 과목 교환",
      role: "이제 TOP에 있는 목표 교시 과목을 pop 해서 old에 저장하고, 그 자리에 new_subject를 append 합니다. 꺼낸 old는 함수가 돌려주어 반대쪽 칸에 쓰입니다.",
      think: "두 줄이 필요해요. ① TOP의 과목을 꺼내 변수에 저장(이 변수 이름은 맨 아래 'return old'와 같아야 해요) ② 그 자리에 쌓을 과목(new_subject)을 append. new_subject 자리에 \"공수1\" 같은 과목 이름을 직접 써 보면 결과가 어떻게 달라지는지 확인할 수 있어요(시수가 깨지면 라운드가 취소됩니다).",
      principle: "스택은 TOP에서만 넣고 뺄 수 있으므로, 중간 과목을 바꾸려면 위를 걷어 내고(pop) 바꾼 뒤 다시 쌓아야 합니다.",
      rows: 2,
      answer: "old = stack.pop()\nstack.append(new_subject)" },
    { n: 9, title: "요일 스택: 임시 스택에서 원래 순서로 복원", concept: "스택 (Stack, LIFO) - 복원",
      role: "temp에 보관했던 과목을 TOP부터 pop 해서 원래 스택에 다시 append 합니다. 교환 후에도 나머지 교시의 순서가 그대로 유지됩니다.",
      think: "7번과 반대 방향입니다. temp.pop()으로 꺼낸 값을 stack에 append 하세요. 두 번 거꾸로 뒤집었으니 원래 순서가 됩니다.",
      principle: "스택 두 개를 이용해 순서를 두 번 뒤집으면 원래 순서로 돌아옵니다(LIFO × LIFO).",
      rows: 1,
      answer: "stack.append(temp.pop())" },
  ];

  // 템플릿을 코드 줄과 빈칸으로 분해
  function parse() {
    return TEMPLATE4.split("\n").map((text) => {
      const m = text.match(/^\{\{B(\d+)\}\}$/);
      return m ? { blank: Number(m[1]) } : { text };
    });
  }
  // 빈칸마다 들여쓰기 (빈칸 앞의 코드 줄에서 계산)
  const INDENT = { 1: 12, 2: 8, 3: 8, 4: 8, 5: 8, 6: 12, 7: 8, 8: 4, 9: 8 };

  // answers: { 1: "코드", ... } -> { code, map, empty }
  function assemble(answers) {
    const out = [], map = [], empty = [];
    parse().forEach((seg) => {
      if (!seg.blank) { out.push(seg.text); map.push(null); return; }
      const raw = String(answers[seg.blank] || "").replace(/\t/g, "    ").replace(/\s+$/, "");
      if (!raw.trim()) { empty.push(seg.blank); out.push(" ".repeat(INDENT[seg.blank]) + "pass  # 빈칸 " + seg.blank + " 비어 있음"); map.push(seg.blank); return; }
      raw.split("\n").forEach((l, k) => { out.push(" ".repeat(INDENT[seg.blank]) + (k === 0 ? l.trimStart() : l)); map.push(seg.blank); });
    });
    return { code: out.join("\n"), map, empty };
  }

  root.Template4 = { TEMPLATE4, BLANKS, INDENT, parse, assemble };
  if (typeof module !== "undefined" && module.exports) module.exports = root.Template4;
})(typeof window !== "undefined" ? window : globalThis);
