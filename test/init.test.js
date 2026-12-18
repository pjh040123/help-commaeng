const S = require("../public/js/schedule.js");
let fail = 0;
const cases = [
  ["전체 6항목", S.METRIC_IDS.slice(0, 6)],
  ["전체 8항목", S.METRIC_IDS],
  ...S.METRIC_IDS.map((m) => ["단일 " + m, [m]]),
];
for (const [name, ms] of cases) {
  const chk = ms.map((m, i) => ({ name: m, importance: 1 + (i % 5), metric: m }));
  for (let k = 0; k < 3; k++) {
    const t0 = Date.now();
    const T = S.makeInitial(chk, null);
    const ev = S.evaluate(T, chk);
    const ok = S.validate(T).ok && S.initOk(ev);
    if (!ok) fail++;
    console.log(ok ? "ok  " : "FAIL", name, ev.classScores.join("/"), "avg", ev.avg, Date.now() - t0 + "ms");
  }
}
process.exit(fail ? 1 : 0);
