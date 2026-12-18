const S = require("../public/js/schedule.js");
globalThis.Sched = S;
const SC = require("../public/js/scenarios.js");
for (const p of SC.POOL) {
  const t = Date.now();
  const ok = S.generate({ constraints: p.cons() });
  console.log(p.key, p.level, ok ? "feasible" : "INFEASIBLE", Date.now() - t, "ms");
}
const base = S.generate();
const n = SC.next([], [], "기본", base);
console.log(n && n.title);
const n2 = SC.next(n.constraints, [n.key], null, base);
console.log(n2 && n2.title);
