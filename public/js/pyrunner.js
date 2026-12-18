/* Pyodide(브라우저용 파이썬) 실행기 */
(function (root) {
  function create(opts) {
    let py = null, loading = null;
    let constraints = [];
    const S = root.Sched;

    root.SchedBridge = {
      metricScore: (j, id) => S.metricScore(JSON.parse(j), id),
      canSwap: (j, c, a, b) => S.canSwap(JSON.parse(j), c, a, b),
      countViolations: (j) => S.countViolations(JSON.parse(j), constraints),
      validateAll: (j) => JSON.stringify(S.validate(JSON.parse(j))),
      generateWithConstraints: () => { const g = S.generate({ constraints }); return g ? JSON.stringify(g) : ""; },
    };

    function load() {
      if (py) return Promise.resolve(py);
      if (!loading) {
        loading = opts.loadPyodide({ indexURL: opts.indexURL }).then((p) => { p.runPython(root.PyCode.PRELUDE); py = p; return p; });
        loading.catch(() => { loading = null; });
      }
      return loading;
    }

    // mode: "4" | "5". 결과: { ok, schedules, log, stdout, error?, validation? }
    async function run({ code, mode, init, checklist, rounds, constraints: cons, seconds }) {
      const p = await load();
      constraints = cons || [];
      p.globals.set("_CODE", code);
      p.globals.set("_MODE", mode);
      p.globals.set("_INIT", JSON.stringify(init));
      p.globals.set("_CHK", JSON.stringify(checklist));
      p.globals.set("_ROUNDS", rounds || 12);
      p.globals.set("_SEC", seconds || 20);
      const raw = p.runPython("_run(_CODE, _MODE, _INIT, _CHK, _ROUNDS, _SEC)");
      const out = JSON.parse(raw);
      if (out.error) return { ok: false, error: out.error, stdout: out.stdout };
      // 파이썬에서 나온 결과도 항상 규칙 기반으로 다시 검증한다
      const v = S.validate(out.schedules);
      if (!v.ok) return { ok: false, validation: v.errors, stdout: out.stdout, log: out.log, schedules: out.schedules };
      return { ok: true, schedules: out.schedules, log: out.log, stdout: out.stdout, trace: out.trace, constraintResults: S.checkConstraints(out.schedules, constraints) };
    }

    // 코드 문법만 검사 (AI 제안 코드 사전 검증용)
    async function syntaxCheck(code) {
      const p = await load();
      p.globals.set("_CODE", code);
      return JSON.parse(p.runPython([
        "import json as _j",
        "try:",
        "    compile(_CODE, '<학생코드>', 'exec')",
        "    _r = {'ok': True}",
        "except SyntaxError as e:",
        "    _r = {'ok': False, 'line': e.lineno, 'msg': e.msg}",
        "_j.dumps(_r, ensure_ascii=False)",
      ].join("\n")));
    }

    return { load, run, syntaxCheck, isLoaded: () => !!py };
  }

  // 한국어 오류 안내
  function explainError(err, code) {
    const lines = (code || "").split("\n");
    const lineText = err.line && lines[err.line - 1] !== undefined ? lines[err.line - 1].trim() : "";
    let tip = "코드를 다시 확인해 보세요.";
    const k = err.kind, m = err.msg || "";
    if (/_{4,}/.test(lineText)) tip = "빈칸(______)이 채워지지 않았습니다. 힌트를 참고해 빈칸을 코드로 바꿔 주세요.";
    else if (k === "SyntaxError") tip = "문법 오류입니다. 괄호 ( ) 짝, 콜론(:), 따옴표가 빠지지 않았는지 확인하세요.";
    else if (k === "IndentationError" || /indent/i.test(m)) tip = "들여쓰기가 맞지 않습니다. 같은 블록의 줄은 같은 칸 수로 맞춰 주세요(보통 공백 4칸).";
    else if (k === "NameError") tip = "정의되지 않은 이름입니다. 변수 이름의 철자를 확인하거나, 사용하기 전에 먼저 만들었는지 확인하세요.";
    else if (k === "TypeError") tip = "자료형이 맞지 않습니다. 숫자·리스트·문자열을 올바른 곳에 사용했는지 확인하세요.";
    else if (k === "IndexError") tip = "리스트 범위를 벗어났습니다. 학급은 0~2, 칸은 0~27 번호입니다.";
    else if (k === "KeyError") tip = "딕셔너리에 없는 키입니다. 키 이름을 확인하세요.";
    else if (k === "TimeoutError") tip = "반복문이 끝나지 않는 것 같습니다. 반복 횟수 제한이나 종료 조건을 확인하세요.";
    else if (k === "ValueError") tip = "반환값 형식을 확인하세요.";
    return { title: `${k}${err.line ? ` (${err.line}번째 줄)` : ""}`, message: m, lineText, tip };
  }

  root.PyRunner = { create, explainError };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PyRunner;
})(typeof window !== "undefined" ? window : globalThis);
