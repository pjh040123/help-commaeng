const S = require("../public/js/schedule.js");
globalThis.Sched = S;
require("../public/js/pycode.js");
const PyRunner = require("../public/js/pyrunner.js");
const SC = require("../public/js/scenarios.js");
const { loadPyodide } = require("pyodide");
const path = require("path");

const checklist = [
  { name: "분산", importance: 5, metric: "hard_spread" },
  { name: "연속", importance: 4, metric: "hard_consecutive" },
  { name: "균형", importance: 3, metric: "day_balance" },
  { name: "반복", importance: 2, metric: "repeat" },
  { name: "이동", importance: 3, metric: "mobile_consecutive" },
];

(async () => {
  const runner = PyRunner.create({ loadPyodide, indexURL: path.join(__dirname, "../node_modules/pyodide/") + path.sep });
  let t = Date.now();
  await runner.load();
  console.log("load ms", Date.now() - t);
  const init = S.generate();
  const before = S.evaluate(init, checklist);
  console.log("before", before.classScores, before.avg, before.sd);

  let r = await runner.run({ code: PyCode.TEMPLATE4, mode: "4", init, checklist });
  console.log("blank run:", r.ok, r.error && PyRunner.explainError(r.error, PyCode.TEMPLATE4));
  r = await runner.run({ code: "def evaluate_schedule(:\n  pass", mode: "4", init, checklist });
  console.log("syntax:", r.error);

  t = Date.now();
  r = await runner.run({ code: PyCode.SOLUTION4, mode: "4", init, checklist });
  console.log("solution run ms", Date.now() - t, r.ok, r.error, r.validation);
  if (r.ok) {
    const after = S.evaluate(r.schedules, checklist);
    console.log("after", after.classScores, after.avg, after.sd);
    console.log(r.log.join("\n"));
  }
  r = await runner.run({ code: "def solve(s,c):\n    while True:\n        pass\n", mode: "5", init, checklist, seconds: 2 });
  console.log("timeout:", r.error && r.error.kind);

  const sc = SC.next([], [], "도전", init);
  console.log(sc.title);
  t = Date.now();
  r = await runner.run({ code: PyCode.DEFAULT5, mode: "5", init, checklist, constraints: sc.constraints });
  console.log("default5 ms", Date.now() - t, r.ok, r.error, r.validation, r.constraintResults && r.constraintResults.map((x) => x.ok), r.stdout);
})();
