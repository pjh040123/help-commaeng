const S = require("../public/js/schedule.js");
globalThis.Sched = S;
require("../public/js/pycode.js");
const T4 = require("../public/js/template4.js");
const SOL = require("./solution4.js");
const PyRunner = require("../public/js/pyrunner.js");
const SC = require("../public/js/scenarios.js");
const { loadPyodide } = require("pyodide");
const path = require("path");

const checklist = [
  { name: "a", importance: 5, metric: "hard_spread" },
  { name: "b", importance: 4, metric: "hard_consecutive" },
  { name: "c", importance: 3, metric: "day_balance" },
  { name: "d", importance: 2, metric: "repeat" },
  { name: "e", importance: 3, metric: "mobile_consecutive" },
];

(async () => {
  const runner = PyRunner.create({ loadPyodide, indexURL: path.join(__dirname, "../node_modules/pyodide/") + path.sep });
  await runner.load();
  const init = S.makeInitial(checklist, null);
  const before = S.evaluate(init, checklist);
  console.log("before", before.classScores, before.avg, before.sd);

  const empty = T4.assemble({});
  console.log("empty blanks:", empty.empty.join(","));
  let r = await runner.run({ code: empty.code, mode: "4", init, checklist });
  console.log("blank run ok?", r.ok, r.error && r.error.kind);

  const bad = T4.assemble(Object.assign({}, SOL, { 1: "order[i] = (" }));
  r = await runner.run({ code: bad.code, mode: "4", init, checklist });
  console.log("syntax err line->blank:", r.error && r.error.line, bad.map[r.error.line - 1]);

  const good = T4.assemble(SOL);
  console.log("good empty:", good.empty.length);
  const t = Date.now();
  r = await runner.run({ code: good.code, mode: "4", init, checklist, rounds: 12, seconds: 20 });
  console.log("solution ms", Date.now() - t, r.ok, r.error, r.validation);
  if (r.ok) {
    const after = S.evaluate(r.schedules, checklist);
    console.log("after", after.classScores, after.avg, after.sd);
    console.log(r.log.join("\n"));
  }

  r = await runner.run({ code: "def solve(s,c):\n    while True:\n        pass\n", mode: "5", init, checklist, seconds: 2 });
  console.log("timeout:", r.error && r.error.kind);

  const sc = SC.next([], [], "도전", init);
  r = await runner.run({ code: PyCode.DEFAULT5, mode: "5", init, checklist, constraints: sc.constraints });
  console.log("default5", r.ok, r.constraintResults && r.constraintResults.map((x) => x.ok));
})();
