const S = require("../public/js/schedule.js");
const cons = [
  { id: "a", type: "teacher_off", subject: "공수1", days: [2], text: "" },
  { id: "b", type: "room_closed", subject: "미술", days: [1, 3], text: "" },
  { id: "c", type: "slot_restrict", days: [3], periods: [0, 1], forbid: "core", text: "" },
  { id: "d", type: "max_hard_per_day", max: 4, text: "" },
  { id: "e", type: "no_hard_run", len: 3, text: "" },
];
const run = (name, cs) => {
  const t = Date.now(); let f = 0;
  for (let i = 0; i < 5; i++) if (!S.generate({ constraints: cs })) f++;
  console.log(name, "fails", f, Date.now() - t, "ms");
};
cons.forEach((c) => run(c.type, [c]));
run("a+c+d+e", [cons[0], cons[2], cons[3], cons[4]]);
