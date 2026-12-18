/* 5李⑥떆: ?뚮컻?곹솴 + 9媛???ぉ ?꾨＼?꾪듃 ?묒꽦(諛붿씠釉뚯퐫?? */
(function (root) {
  const App = root.App, S = root.Sched, SC = root.Scenarios;
  const { $, esc, state, save } = App;
  const ALLOWED_IMPORTS = ["random", "math", "itertools", "collections", "copy", "json"];
  const s5 = { init: null, cur: null, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: false, busy: false, lastLog: "", rounds: [], submitted: null };
  // ?덈줈怨좎묠?대룄 ?쒕룞 湲곕줉(?쒓컙?쑣룸?寃??대젰쨌?쒖텧 寃곌낵)???좎??섎룄濡?localStorage(state.t5)?????
  const persist = () => { state.t5 = { init: s5.init, cur: s5.cur, scenarios: s5.scenarios, used: s5.used, rounds: s5.rounds, submitted: s5.submitted }; save(); };

  /* {{???덈궡}} 媛 鍮덉뭏?낅땲?? ?숈깮??梨꾩슫 媛믪씠 洹몃?濡??꾨＼?꾪듃媛 ?⑸땲?? */
  const CARDS = [
    { id: "role", title: "????븷 遺?ъ? ?곹솴 ?쒖떆",
      need: "AI????븷, ?숆툒 ?? ?숆툒蹂?怨쇰ぉ쨌二쇰떦 ?쒖닔, 援먯궗 ?? ?붿씪蹂?援먯떆, ?ш뎄??紐⑹쟻, ?꾩옱 ?뚮컻?곹솴",
      guide: "?? ?덈뒗 怨좊벑?숆탳???쒓컙???몄꽦???대떦?섎뒗 AI?? ?꾩옱 1?숇뀈 3媛??숆툒???쒓컙?쒕? ?ш뎄?깊빐???? 媛??숆툒? 二쇰떦 28?쒖닔濡??댁쁺?섎ŉ, 援먭낵蹂?援먯궗 ?섏? 怨좎젙 援먯떆瑜?以?섑빐????",
      base: "?덈뒗 {{role|AI?먭쾶 以???븷}}?? ?꾩옱 1?숇뀈 {{n|?숆툒 ??}媛??숆툒???쒓컙?쒕? ?ш뎄?깊빐???? 媛??숆툒? 二쇰떦 {{hours|珥??쒖닔}}?쒖닔濡??댁쁺?섍퀬, ?붿씪蹂?援먯떆??{{periods|??湲?援먯떆 ??}?댁빞. ?대쾲???ш뎄?깊븯??紐⑹쟻? {{goal|紐⑹쟻}}?댁빞. 吏湲?諛쒖깮???뚮컻?곹솴? {{event|?뚮컻?곹솴 ?붿빟}}?댁빞." },
    { id: "ds", title: "???먮즺援ъ“",
      need: "?쒓컙?쒕? ?숆툒쨌?붿씪쨌援먯떆 ?⑥쐞濡??ㅼ감??由ъ뒪?몃줈 愿由ы븯??諛⑸쾿",
      guide: "?? ?쒓컙?쒕뒗 ?숆툒, ?붿씪, 援먯떆??3李⑥썝 援ъ“瑜?媛뽯뒗 ?ㅼ감??由ъ뒪?몃줈 愿由ы빐以? ?대? ?듯빐 ?뱀젙 ?숆툒???뱀젙 ?붿씪怨?援먯떆瑜??좏깮?섏뿬 ?섏젙?????덈룄濡??댁쨾.",
      base: "?쒓컙?쒕뒗 {{dim|紐?李⑥썝 援ъ“}} ?ㅼ감??由ъ뒪?몃줈 愿由ы빐以? 媛??諛붽묑 由ъ뒪?몄쓽 ?몃뜳?ㅻ뒗 {{i1|泥?踰덉㎏ ?몃뜳??}, 洹몃떎?뚯? {{i2|??踰덉㎏ ?몃뜳??}, 留덉?留됱? {{i3|??踰덉㎏ ?몃뜳??}?댁빞. 洹몃옒??{{access|?뱀젙 移몄쓣 ?섏젙?섎뒗 諛⑸쾿}} 諛⑹떇?쇰줈 ?뱀젙 ?숆툒???뱀젙 ?붿씪쨌援먯떆瑜?諛붾줈 ?섏젙?????덉뼱???? 媛??숆툒 ?쒓컙?쒕뒗 ?쒕줈 ?낅┰?곸쑝濡??묎렐?댁빞 ??" },
    { id: "target", title: "???섏젙 ???,
      need: "?섏젙???숆툒쨌怨쇰ぉ, ?꾩옱 ?붿씪쨌援먯떆, 蹂寃??щ쭩 ?붿씪쨌援먯떆",
      guide: "?? 1諛섏쓽 怨듭닔1 ?섏뾽???붿슂??3援먯떆?먯꽌 紐⑹슂??2援먯떆濡?蹂寃쏀빐以?",
      base: "{{cls|?숆툒}}??{{subj|怨쇰ぉ}} ?섏뾽??{{fd|?꾩옱 ?붿씪}}?붿씪 {{fp|?꾩옱 援먯떆}}援먯떆?먯꽌 {{td|?щ쭩 ?붿씪}}?붿씪 {{tp|?щ쭩 援먯떆}}援먯떆濡?蹂寃쏀빐以?" },
    { id: "cons", title: "???쒖빟 議곌굔",
      need: "??긽 吏耳쒖빞 ??湲곕낯 議곌굔, ???뚮컻?곹솴, ?뺤떊嫄닿컯 泥댄겕由ъ뒪??(?꾩껜 議곌굔? ?꾨＼?꾪듃???먮룞 泥⑤??⑸땲??",
      guide: "湲곗〈 議곌굔??AI媛 ?딆? ?딅룄濡??꾩껜 ?쒖빟議곌굔???꾨옒 '?먮룞 泥⑤?'???ы븿?⑸땲?? 洹?諛뽰뿉 ?밸퀎??媛뺤“??議곌굔??吏곸젒 ?곸뼱 蹂댁꽭??",
      base: "怨쇰ぉ蹂?二쇰떦 ?쒖닔??{{hours|吏耳쒖빞 ???쒖닔 議곌굔}}?섍퀬, 援먯궗??{{teacher|援먯궗 議곌굔}}?댁뼱???? ?대룞?섏뾽 怨듦컙? {{room|?대룞?섏뾽 議곌굔}}, ?붿슂??1援먯떆??{{mon|怨좎젙 怨쇰ぉ}}, ?섏슂??6~7援먯떆??{{wed|怨좎젙 怨쇰ぉ}}濡?怨좎젙?? ?덈줈 諛쒖깮???뚮컻?곹솴? {{newev|?뚮컻?곹솴 議곌굔}}??諛섏쁺?섍퀬, ?뺤떊嫄닿컯 泥댄겕由ъ뒪?몃뒗 {{chk|泥댄겕由ъ뒪??諛섏쁺 諛⑸쾿}}." },
    { id: "search", title: "???먯깋 諛⑸쾿",
      need: "蹂寃?媛?ν븳 援먯떆쨌?대룞 媛?ν븳 怨쇰ぉ ?먯깋, ?꾨낫 踰붿쐞, ????먯깋",
      guide: "?? ?꾩옱 ?쒓컙?쒖뿉??蹂寃?媛?ν븳 援먯떆瑜??먯깋?섍퀬, 援먯궗 諛곗젙怨?怨좎젙 議곌굔???꾨같?섏? ?딅뒗 怨쇰ぉ???곗꽑?곸쑝濡??꾨낫???ы븿?댁쨾.",
      base: "?꾩옱 ?쒓컙?쒖뿉??{{slots|蹂寃?媛?ν븳 援먯떆 ?먯깋 湲곗?}}???먯깋?섍퀬, {{subjects|?대룞 媛?ν븳 怨쇰ぉ 湲곗?}}???꾨낫???곗꽑 ?ы븿?댁쨾. ?꾨낫 踰붿쐞??{{range|?먯깋 踰붿쐞}}?닿퀬, ?꾨낫媛 留됲엳硫?{{alt|????먯깋 諛⑸쾿}}." },
    { id: "algo", title: "???뚭퀬由ъ쬁",
      need: "?ㅽ깮(?섏젙 ????Β룸났??, ???먯깋 ?쒖꽌), ?좏깮?뺣젹(?숆툒 ?먯닔쨌媛쒖꽑 ?곗꽑?쒖쐞 ?뺣젹)",
      guide: "?? ?ㅽ깮? ?섏젙 吏곸쟾 ?쒓컙?쒕? push?섍퀬 ?ㅻ쪟媛 ?섎㈃ pop?댁꽌 蹂듭썝, ?먮뒗 癒쇱? ?ㅼ뼱??媛쒖꽑 ??곷????먯깋, ?좏깮?뺣젹? ?먯닔媛 媛????? ?숆툒遺??泥섎━.",
      base: "?ㅽ깮? {{stack|?ㅽ깮 ?ъ슜 諛⑸쾿}}???ъ슜?댁쨾(留덉?留됱뿉 ?ｌ? 寃껋쓣 癒쇱? 爰쇰궡??LIFO). ?먮뒗 {{queue|???ъ슜 諛⑸쾿}}???ъ슜?댁쨾(癒쇱? ?ｌ? 寃껋쓣 癒쇱? 爰쇰궡??FIFO). ?좏깮?뺣젹? {{sort|?뺣젹?????}??{{order|?뺣젹 諛⑺뼢}}?쇰줈 ?뺣젹??{{use|?뺣젹 寃곌낵 ?쒖슜}}???ъ슜?댁쨾." },
    { id: "order", title: "???ㅽ뻾 ?쒖꽌",
      need: "?꾩옱 遺꾩꽍 ??????먯깋 ???꾨낫 ?좎젙 ??蹂寃???寃利???痍⑥냼 ???ы깘?????뺤젙 ???됯?쨌異쒕젰",
      guide: "9?④퀎 ?쒖꽌瑜??먯떊??留먮줈 援ъ껜?뷀빐 蹂댁꽭?? ?대뼡 ?먮즺援ъ“瑜??대뒓 ?④퀎?먯꽌 ?곕뒗吏 ?곸쑝硫???醫뗭븘??",
      base: "?ㅼ쓬 ?쒖꽌濡?吏꾪뻾?댁쨾. 1) ?꾩옱 ?쒓컙??{{s1|遺꾩꽍???댁슜}} 2) ?섏젙???꾩슂??{{s2|?먯깋 ???} ?먯깋 3) 蹂寃?媛?ν븳 援먯떆 ?꾨낫 {{s3|?꾨낫 ?좎젙 湲곗?}} 4) ?쒓컙??{{s4|蹂寃?諛⑸쾿}} 5) ?쒖빟議곌굔 {{s5|寃利??댁슜}} 6) ?ㅻ쪟媛 ?섎㈃ {{s6|痍⑥냼 諛⑸쾿}} 7) {{s7|?ㅻⅨ ?꾨낫 ?먯깋 諛⑸쾿}} 8) 理쒖쥌 ?쒓컙??{{s8|?뺤젙 議곌굔}} 9) ?숆툒蹂?{{s9|?됯?쨌異쒕젰 ?댁슜}}" },
    { id: "except", title: "???덉쇅 泥섎━",
      need: "援먯궗 以묐났쨌怨좎젙 援먯떆 ?꾨컲쨌?쒖닔 遺덉씪移샕룹씠?숈닔??以묐났 ??蹂寃?痍⑥냼, 蹂듭썝, ?꾨낫 ?ы깘?? ?닿껐 遺덇? ?덈궡",
      guide: "?? 援먯궗 以묐났???앷린硫?蹂寃쎌쓣 痍⑥냼?섍퀬 ?ㅽ깮?먯꽌 ?댁쟾 ?쒓컙?쒕? 蹂듭썝?????ㅻⅨ ?꾨낫瑜??먯깋?댁쨾. ?꾨낫媛 ?놁쑝硫??닿껐 遺덇??ν븳 議곌굔???뚮젮以?",
      base: "援먯궗 以묐났??諛쒖깮?섎㈃ {{e1|泥섎━ 諛⑸쾿}}. 怨좎젙 援먯떆瑜??꾨컲?섎㈃ {{e2|泥섎━ 諛⑸쾿}}. 怨쇰ぉ蹂??쒖닔媛 留욎? ?딆쑝硫?{{e3|泥섎━ 諛⑸쾿}}. ?대룞?섏뾽 怨듦컙??寃뱀튂硫?{{e4|泥섎━ 諛⑸쾿}}. 痍⑥냼???뚮뒗 {{restore|蹂듭썝 諛⑸쾿}}?섍퀬, ?댄썑 {{retry|?ㅼ쓬 ?됰룞}}. 媛?ν븳 ?꾨낫媛 ?놁쑝硫?{{none|?덈궡 諛⑸쾿}}." },
    { id: "out", title: "???됯? 諛?異쒕젰",
      need: "1쨌2쨌3諛??쒓컙?? ?숆툒蹂?泥댄겕由ъ뒪???먯닔, ?됯퇏쨌?쒖??몄감, 蹂寃??꾪썑 鍮꾧탳, ?닿껐 ?щ?, ?⑥? 臾몄젣",
      guide: "AI??泥댄겕由ъ뒪?몃? 湲곗??쇰줈 ?됯퇏? ?믪씠怨??숆툒蹂??쒖??몄감????텛??諛⑺뼢?쇰줈 媛쒖꽑?댁빞 ?⑸땲??",
      base: "寃곌낵??{{fmt|異쒕젰 ?뺤떇}}?쇰줈 異쒕젰?댁쨾. 1諛샕?諛샕?諛??쒓컙?쒖? 媛??숆툒??{{score|?먯닔 醫낅쪟}}, ???숆툒???됯퇏怨?{{sd|?몄감 吏??}瑜?蹂댁뿬以? 蹂寃??꾪썑??{{cmp|鍮꾧탳 諛⑸쾿}}?섍퀬, ?뚮컻?곹솴 ?닿껐 ?щ?? ?⑥? 臾몄젣?먯쓣 {{left|異쒕젰 諛⑸쾿}}. ?됯퇏 ?먯닔??{{avg|紐⑺몴}}, ?숆툒 媛??몄감??{{dev|紐⑺몴}} 諛⑺뼢?쇰줈 媛쒖꽑?댁쨾." },
  ];
  const BLANK_RE = /\{\{(\w+)\|([^}]*)\}\}/g;
  const blanksOf = (c) => Array.from(c.base.matchAll(BLANK_RE)).map((m) => ({ key: m[1], hint: m[2] }));
  const store = (id) => (state.prompt5[id] = state.prompt5[id] || { b: {}, extra: "" });
  const isDone = (c) => blanksOf(c).every((b) => (store(c.id).b[b.key] || "").trim());
  const fillBase = (c) => c.base.replace(BLANK_RE, (_, k, h) => ((store(c.id).b[k] || "").trim() || `(誘몄옉?? ${h})`));

  const allCons = () => s5.scenarios.reduce((a, s) => a.concat(s.constraints), []);
  const consStatus = (sch) => S.checkConstraints(sch || s5.cur, allCons());
  const evalOf = (sch) => S.evaluate(sch, App.activeChecklist());
  const scenarioSolved = (sc, res) => sc.constraints.every((c) => (res.find((r) => r.id === c.id) || {}).ok);

  function changes(a, b) {
    const out = [];
    S.CLASSES.forEach((c, ci) => { for (let i = 0; i < S.N; i++) if (a[ci][i] !== b[ci][i]) out.push({ c, slot: S.slotLabel(i), from: a[ci][i], to: b[ci][i] }); });
    return out;
  }
  const fmt = (v) => (Number.isFinite(v) ? v : "-");
  const dcls = (d, lower) => (d === 0 ? "flat" : (lower ? d < 0 : d > 0) ? "up" : "down");
  const dtxt = (d) => (d === 0 ? "짹0" : (d > 0 ? "?? : "??) + Math.abs(Math.round(d * 100) / 100));

  /* ?뚯감蹂??쒓컙??蹂寃??댁뿭(?ㅼ젣濡?諛붾?移몃쭔 湲곕줉) */
  function changeLogHTML(rounds) {
    if (!rounds.length) return "<p class='muted small'>?꾩쭅 ?쒓컙?쒓? ?ㅼ젣濡?蹂寃쎈맂 ?뚯감媛 ?놁뒿?덈떎. ?꾨＼?꾪듃瑜??ㅽ뻾???쒓컙?쒓? 諛붾뚮㈃ ?먮룞?쇰줈 湲곕줉?⑸땲??</p>";
    let rows = "";
    rounds.forEach((r) => r.changes.forEach((x, i) => {
      rows += `<tr>${i === 0 ? `<td rowspan="${r.changes.length}">${r.n}?뚯감<br><small class="muted">${esc(r.time || "")}</small></td>` : ""}<td>${esc(x.c)}</td><td>${esc(x.fromSlot)}</td><td>${esc(x.fromSubj)}</td><td>${esc(x.toSlot)}</td><td>${esc(x.toSubj)}${x.replaced ? `<br><small class="muted">(?먮옒 洹??먮━: ${esc(x.replaced)})</small>` : ""}</td>${i === 0 ? `<td rowspan="${r.changes.length}" class="notes"><b>${esc(r.source)}</b><br>${esc(r.prompt || "")}${r.reason ? `<br><small class="muted">${esc(r.reason)}</small>` : ""}</td><td rowspan="${r.changes.length}">${r.valid.base ? "???꾩닔 ?댁쁺 議곌굔 ?듦낵" : "??}<br><small>?뚮컻?곹솴 議곌굔 ${r.valid.scnOk}/${r.valid.scnTotal} 異⑹”</small>${r.valid.scnBad.length ? `<br><small class="muted">${esc(r.valid.scnBad.join(" / "))}</small>` : ""}</td>` : ""}</tr>`;
    }));
    return `<div class='table-wrap'><table class='data chg'><thead><tr><th>蹂寃??뚯감</th><th>????숆툒</th><th>蹂寃????붿씪쨌援먯떆</th><th>蹂寃???怨쇰ぉ</th><th>蹂寃????붿씪쨌援먯떆</th><th>蹂寃???怨쇰ぉ</th><th>蹂寃??댁쑀 / ?꾨＼?꾪듃</th><th>?쒖빟議곌굔 寃利?/th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class='small muted'>??移몄뿉??怨쇰ぉ??諛붾뚮㈃ 媛숈? ?숆툒???ㅻⅨ 移몄뿉?쒕룄 諛섎?濡?諛붾앸땲??留욊탳??. 珥?${rounds.length}?? ${rounds.reduce((a, r) => a + r.changes.length, 0)}移?蹂寃?/p>`;
  }
  /* ?뚯감蹂??먯닔 蹂?? ??λ맂 ?쒓컙?쒕? ?꾩옱 泥댄겕由ъ뒪?몃줈 ?ㅼ떆 怨꾩궛?섎?濡???긽 ?됯? ?뚭퀬由ъ쬁怨??쇱튂 */
  function scoreHistHTML(init, rounds, checklist) {
    const ev0 = S.evaluate(init, checklist);
    if (!ev0.hasItems) return "<p class='muted small'>泥댄겕由ъ뒪?몃? ?묒꽦?섍퀬 '?됯? ??ぉ?쇰줈 蹂???섎㈃ ?먯닔媛 怨꾩궛?⑸땲??</p>";
    const row = (label, ev, prev) => `<tr><td>${label}</td>${ev.classScores.map((v, i) => `<td class="num">${v}${prev ? ` <span class="delta ${dcls(v - prev.classScores[i])}">${dtxt(v - prev.classScores[i])}</span>` : ""}</td>`).join("")}<td class="num">${ev.avg}${prev ? ` <span class="delta ${dcls(ev.avg - prev.avg)}">${dtxt(ev.avg - prev.avg)}</span>` : ""}</td><td class="num">${ev.sd}${prev ? ` <span class="delta ${dcls(ev.sd - prev.sd, true)}">${dtxt(ev.sd - prev.sd)}</span>` : ""}</td></tr>`;
    let prev = ev0, body = row("珥덇린", ev0, null);
    rounds.forEach((r) => { const ev = S.evaluate(r.after, checklist); body += row(r.n + "?뚯감", ev, prev); prev = ev; });
    return `<div class='table-wrap'><table class='data'><thead><tr><th>?뚯감</th>${S.CLASSES.map((c) => `<th>${esc(c)} ?먯닔</th>`).join("")}<th>?됯퇏</th><th>?쒖??몄감</th></tr></thead><tbody>${body}</tbody></table></div><p class="small muted">愿꾪샇 ???꿎뼹??吏곸쟾 ?뚯감 ?鍮?蹂?붿씠硫? ?됯퇏? ?믪쓣?섎줉, ?쒖??몄감????쓣?섎줉 醫뗭뒿?덈떎.</p>`;
  }
  /* ?숆툒蹂꾨줈 諛붾?移몄쓣 '?섏뾽 ?대룞'(蹂寃????꾩튂 ??蹂寃????꾩튂)?쇰줈 吏앹???湲곕줉 */
  const cellChanges = (a, b) => {
    const out = [];
    S.CLASSES.forEach((c, ci) => {
      const diff = []; for (let i = 0; i < S.N; i++) if (a[ci][i] !== b[ci][i]) diff.push(i);
      const used = new Set();
      diff.forEach((dst) => {
        const subj = b[ci][dst];
        const src = diff.find((s) => !used.has(s) && a[ci][s] === subj);
        if (src === undefined) return;
        used.add(src);
        out.push({ c, ci, fromSlot: S.slotLabel(src), fromSubj: subj, toSlot: S.slotLabel(dst), toSubj: subj, replaced: a[ci][dst] });
      });
    });
    return out;
  };

  /* ---------- ?쒖옉 ---------- */
  function start() {
    s5.init = S.generate();
    if (!s5.init) { $("#result5").innerHTML = "<div class='errbox'>議곌굔??留뚯”?섎뒗 ?쒓컙?쒕? 留뚮뱾吏 紐삵뻽?듬땲?? ?ㅼ떆 ?쒕룄??二쇱꽭??</div>"; return; }
    Object.assign(s5, { cur: s5.init, code: root.PyCode.DEFAULT5, scenarios: [], used: [], pending: null, history: [], started: true, lastLog: "", rounds: [], submitted: null });
    $("#err5").hidden = true; $("#aiReply").innerHTML = "";
    addScenario("湲곕낯");
    renderCards(); refresh();
  }
  function restore() {
    const t = state.t5;
    if (!t || !t.init || !t.cur || !Array.isArray(t.init) || !S.validate(t.cur).ok) return false;
    Object.assign(s5, { init: t.init, cur: t.cur, scenarios: t.scenarios || [], used: t.used || [], rounds: t.rounds || [], submitted: t.submitted || null, code: root.PyCode.DEFAULT5, pending: null, history: [], started: true, lastLog: "" });
    renderCards(); refresh();
    return true;
  }

  function addScenario(level) {
    const sc = SC.next(allCons(), s5.used, level || $("#level5").value || (s5.scenarios.length === 0 ? "湲곕낯" : s5.scenarios.length === 1 ? "?ы솕" : "?꾩쟾"), s5.cur)
      || SC.next(allCons(), s5.used, null, s5.cur);
    if (!sc) { $("#scnNote").textContent = "???댁긽 異붽??????덈뒗 ?뚮컻?곹솴???녾굅??議곌굔???쒕줈 異⑸룎???닿껐 遺덇??ν빀?덈떎."; return false; }
    sc.source = "?쒖뒪??洹쒖튃 湲곕컲) ?앹꽦";
    pushScenario(sc);
    return true;
  }
  function pushScenario(sc) {
    s5.scenarios.push(sc); s5.used.push(sc.key);
    $("#scnNote").textContent = `???뚮컻?곹솴 異붽?: [${sc.level}] ${sc.title}. 湲곗〈 議곌굔??紐⑤몢 ?④퍡 吏耳쒖빞 ?⑸땲??` + (sc.conflicts && sc.conflicts.length ? " 湲곗〈 議곌굔怨?寃뱀튂??遺遺꾩씠 ?덉뼱??" : "");
    renderCards(); refresh();
  }

  function context() {
    const res = consStatus(), ev = evalOf(s5.cur);
    const sch = {}; S.CLASSES.forEach((c, i) => (sch[c] = s5.cur[i]));
    return {
      checklist: App.activeChecklist(), schedules: sch, 移몃쾲?몄븞?? "??-5 ??-10 ??1-17 紐?8-22 湲?3-27",
      evaluation: { classScores: ev.classScores, avg: ev.avg, sd: ev.sd, perItem: ev.per.map((p) => ({ name: p.name, scores: p.scores })) },
      scenarios: s5.scenarios.map((sc) => ({ title: sc.title, level: sc.level, solved: scenarioSolved(sc, res), conditions: sc.constraints.map((c) => ({ text: c.text, ok: (res.find((r) => r.id === c.id) || {}).ok, violations: (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 4) })) })),
      currentCode: s5.code.slice(0, 9000),
    };
  }

  function staticCheck(code) {
    const p = [];
    if (!/def\s+solve\s*\(\s*schedules\s*,\s*checklist\s*\)/.test(code)) p.push("solve(schedules, checklist) ?⑥닔媛 ?덉뼱???⑸땲??");
    code.split("\n").forEach((l, i) => {
      const m = l.match(/^\s*(?:from\s+(\w+)|import\s+(\w+))/);
      if (m && !ALLOWED_IMPORTS.includes(m[1] || m[2])) p.push(`${i + 1}踰덉㎏ 以? ?덉슜?섏? ?딆? import (${m[1] || m[2]})`);
    });
    if (/\b(open|eval|exec|compile|__import__|globals|locals|getattr|setattr|delattr|input|breakpoint)\s*\(/.test(code)) p.push("?뚯씪 ?묎렐쨌eval ???꾪뿕???⑥닔???ъ슜?????놁뒿?덈떎.");
    if (/\b(os|sys|subprocess|js|pyodide|importlib)\s*\./.test(code) || /__\w+__/.test(code) || /\b_B\b|\b_run\b|\b_BASE\b/.test(code)) p.push("?쒖뒪?쒖뿉 ?묎렐?섎뒗 肄붾뱶???ъ슜?????놁뒿?덈떎.");
    return p;
  }

  /* ---------- ?꾨＼?꾪듃 ---------- */
  function constraintText() {
    const base = ["媛??숆툒??怨쇰ぉ蹂?二쇰떦 ?쒖닔 ?좎?(怨듦뎅1 4, 怨듭닔1 4, 怨듭쁺1 4, ?듭궗1 3, ?듦낵1 3, ?뺣낫 3, 泥댁쑁 2, 誘몄닠 2, ?숈븘由?2, 李쎌껜 1 = 28)",
      "援먯궗 以묐났 湲덉?(援먯궗 1紐?怨쇰ぉ? 媛숈? 援먯떆?????숆툒留? 2紐?怨쇰ぉ? 理쒕? ???숆툒)", "?대룞?섏뾽(?뺣낫쨌泥댁쑁쨌誘몄닠) 怨듦컙 以묐났 湲덉?",
      "?붿슂??1援먯떆 李쎌껜 怨좎젙", "?섏슂??6~7援먯떆 ?숈븘由?怨좎젙", "?붿씪蹂?援먯떆 ??以???? ?? ?? 紐? 湲?)"];
    const chk = App.activeChecklist();
    return "[湲곕낯 議곌굔]\n" + base.map((t) => "- " + t).join("\n") +
      "\n[?뚮컻?곹솴 議곌굔]\n" + (allCons().map((c) => "- " + c.text).join("\n") || "- (?놁쓬)") +
      "\n[?뺤떊嫄닿컯 泥댄겕由ъ뒪??\n" + (chk.length ? chk.map((c) => `- ${c.name}(以묒슂??${c.importance}): ${c.description || ""}`).join("\n") : "- (?꾩쭅 蹂?섎맂 泥댄겕由ъ뒪???놁쓬)");
  }
  function buildPrompt() {
    return CARDS.map((c) => {
      const ex = (store(c.id).extra || "").trim();
      return `## ${c.title}\n${fillBase(c)}${ex ? "\n" + ex : ""}${c.id === "cons" ? "\n" + constraintText() : ""}`;
    }).join("\n\n");
  }

  function renderCards() {
    const box = $("#pcards"); if (!box) return;
    // ?낅젰 以묒씤 移몄씠 ?щ씪吏吏 ?딅룄濡? ?대? 留뚮뱾?댁졇 ?덉쑝硫??곹깭留?媛깆떊
    if (box.dataset.built) { updatePrompt(); return; }
    box.dataset.built = "1";
    box.innerHTML = CARDS.map((c) => {
      const base = esc(c.base).replace(/\{\{(\w+)\|([^}]*)\}\}/g, (_, k, h) => `<input class="pb" data-c="${c.id}" data-k="${k}" placeholder="${h}" size="${Math.max(8, h.length * 1.6)}">`);
      return `<div class="pcard" id="pc-${c.id}"><h5><span>${c.title}</span><span class="pstat">?묒꽦 以?/span></h5>
        <div class="need"><b>?묒꽦 ?댁슜:</b> ${esc(c.need)}</div>
        <div class="guide">?뮕 ${esc(c.guide)}</div>
        <div class="pbase">${base}</div>
        ${c.id === "cons" ? "<div class='small muted'>?뱨 ?먮룞 泥⑤?: 湲곕낯 議곌굔 + ?뚮컻?곹솴 議곌굔 + 泥댄겕由ъ뒪???꾨＼?꾪듃 誘몃━蹂닿린?먯꽌 ?뺤씤)</div>" : ""}
        <textarea class="extra" data-c="${c.id}" placeholder="臾몄옣????異붽??섍굅??怨좎퀜 ?곌퀬 ?띕떎硫??ш린???곸뼱 二쇱꽭???좏깮)"></textarea></div>`;
    }).join("");
    box.querySelectorAll("input.pb").forEach((el) => {
      el.value = store(el.dataset.c).b[el.dataset.k] || "";
      el.oninput = () => { store(el.dataset.c).b[el.dataset.k] = el.value; el.size = Math.max(el.placeholder.length * 1.6, el.value.length + 2, 8); save(); updatePrompt(); };
      el.size = Math.max(el.placeholder.length * 1.6, el.value.length + 2, 8);
    });
    box.querySelectorAll("textarea.extra").forEach((el) => {
      el.value = store(el.dataset.c).extra || "";
      el.oninput = () => { store(el.dataset.c).extra = el.value; save(); updatePrompt(); };
    });
    updatePrompt();
  }
  function updatePrompt() {
    let done = 0;
    CARDS.forEach((c) => {
      const d = isDone(c); if (d) done++;
      const el = $("#pc-" + c.id); if (!el) return;
      el.classList.toggle("done", d);
      el.querySelector(".pstat").textContent = d ? "?묒꽦 ?꾨즺 ?? : `?묒꽦 以?(${blanksOf(c).filter((b) => (store(c.id).b[b.key] || "").trim()).length}/${blanksOf(c).length})`;
      el.querySelectorAll("input.pb").forEach((i) => i.classList.toggle("filled", !!i.value.trim()));
    });
    $("#pprog").textContent = `?묒꽦 ?꾨즺 ${done}/9`;
    $("#promptPreview").textContent = buildPrompt();
  }

  async function send() {
    if (s5.busy) return;
    if (!App.ai.configured) { $("#aiReply").innerHTML = "<div class='errbox'>AI媛 ?곌껐?섏뼱 ?덉? ?딆븘 ?꾨＼?꾪듃瑜?蹂대궪 ???놁뒿?덈떎. ?쒕쾭??AI_API_KEY瑜??ㅼ젙??二쇱꽭?? (AI ?놁씠 ?쒓컙??湲곕뒫留??뺤씤?섎젮硫?'湲곕낯 ?뚭퀬由ъ쬁 ?ㅽ뻾(?뚯뒪?몄슜)'???????덉뼱??)</div>"; return; }
    const open = CARDS.filter((c) => !isDone(c));
    if (open.length && !confirm(`?꾩쭅 ?묒꽦???앸굹吏 ?딆? ??ぉ???덉뼱??\n${open.map((c) => c.title).join("\n")}\n\n?대?濡?AI?먭쾶 蹂대궪源뚯슂?`)) return;
    const text = buildPrompt();
    const tgt = CARDS.find((c) => c.id === "target"), tx = (store("target").extra || "").trim();
    s5.promptMeta = (fillBase(tgt) + (tx ? " " + tx : "")).slice(0, 300);
    s5.busy = true; $("#sendPrompt").disabled = true;
    $("#aiReply").innerHTML = "<span class='spinner'></span>AI媛 ?꾨＼?꾪듃瑜?遺꾩꽍?섎뒗 以?..";
    try {
      const msgs = s5.history.concat([{ role: "user", content: text }]);
      const r = await App.callAI("chat", msgs, context());
      s5.history.push({ role: "user", content: text }, { role: "assistant", content: (r.reply || "") + (r.code ? "\n[肄붾뱶 ?섏젙???쒖떆?? " + (r.codeReason || "") + "]" : "") });
      s5.history = s5.history.slice(-6);
      await renderAIReply(r);
    } catch (e) { $("#aiReply").innerHTML = `<div class='errbox'>AI ?ㅻ쪟: ${esc(e.message)}</div>`; }
    s5.busy = false; $("#sendPrompt").disabled = false;
  }

  async function renderAIReply(r) {
    let h = "<div class='banner ok'><b>?쨼 AI ?묐떟</b></div>" + App.md(r.reply || "");
    const alts = (r.alternatives || []).filter((a) => a && a.title);
    if (alts.length) h += "<div class='cap small'><b>媛?ν븳 ???鍮꾧탳</b></div><ul>" + alts.map((a) => `<li><b>${esc(a.title)}</b> ???μ젏: ${esc(a.pros || "-")} / 二쇱쓽: ${esc(a.cons || "-")}</li>`).join("") + "</ul>";
    if ((r.risks || []).length) h += "<div class='small'><b>???덈줈 ?앷만 ???덈뒗 臾몄젣</b></div><ul>" + r.risks.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if ((r.questions || []).length) h += "<div class='small'><b>?쨺 ?앷컖??蹂?吏덈Ц</b></div><ul>" + r.questions.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>";
    if (r.newScenarioHint) h += `<div class="small">?뮕 ?ㅼ쓬 ?뚮컻?곹솴 ?꾩씠?붿뼱: ${esc(r.newScenarioHint)}</div>`;
    s5.pending = null;
    if (r.code && typeof r.code === "string") {
      const problems = staticCheck(r.code);
      let syntax = { ok: true };
      if (!problems.length) { try { syntax = await App.runner.syntaxCheck(r.code); } catch (e) { syntax = { ok: false, msg: "臾몃쾿 寃?щ? ?섏? 紐삵뻽?듬땲?? " + e.message }; } }
      s5.pending = { code: r.code, reason: r.codeReason || "", problems, syntax };
      const ok = !problems.length && syntax.ok, d = App.diffHTML(s5.code, r.code);
      h += `<div class="proposal"><b>AI 肄붾뱶 ?섏젙??/b> <span class="tag ${ok ? "ok" : "bad"}">${ok ? "?ъ쟾 寃利??듦낵" : "?ъ쟾 寃利??ㅽ뙣"}</span>
        <p class="small">${esc(r.codeReason || "")}</p>
        ${problems.length ? `<ul class="small">${problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${!syntax.ok ? `<p class="small">臾몃쾿 ?ㅻ쪟${syntax.line ? ` (${syntax.line}踰덉㎏ 以?` : ""}: ${esc(syntax.msg || "")}</p>` : ""}
        <p class="small muted">蹂寃쎈맂 以?${d.changed}媛?쨌 ?뱀씤?섍린 ?꾩뿉??肄붾뱶媛 諛붾뚯? ?딄퀬, ?ㅽ뻾 寃곌낵??洹쒖튃 寃利앹쓣 ?듦낵?댁빞 諛섏쁺?⑸땲??</p>${d.html}
        <div class="row gap wrap"><button class="btn primary" id="approve5" ${ok ? "" : "disabled"}>?뱀씤?섍퀬 ?ㅽ뻾</button><button class="btn ghost" id="reject5">嫄곗젅</button></div></div>`;
    }
    $("#aiReply").innerHTML = h;
    const a = $("#approve5"), rj = $("#reject5");
    if (a) a.onclick = () => { const meta = { source: "AI ?꾨＼?꾪듃", prompt: s5.promptMeta || "", reason: s5.pending.reason }; s5.code = s5.pending.code; s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>???뱀씤??肄붾뱶瑜??곸슜?섍퀬 ?ㅽ뻾?덉뒿?덈떎.</p>"); run(undefined, meta); };
    if (rj) rj.onclick = () => { s5.pending = null; $("#aiReply").insertAdjacentHTML("beforeend", "<p class='small'>?쒖븞??嫄곗젅?덉뒿?덈떎. ?꾨＼?꾪듃瑜?怨좎퀜 ?ㅼ떆 蹂대궡 蹂댁꽭??</p>"); };
  }

  /* ---------- ?ㅽ뻾 ---------- */
  async function run(code, meta) {
    code = typeof code === "string" ? code : s5.code;
    meta = meta || { source: "肄붾뱶 ?ㅽ뻾", prompt: "", reason: "" };
    const err = $("#err5"); err.hidden = true; err.classList.remove("info");
    $("#status5").innerHTML = "<span class='spinner'></span>" + (App.runner.isLoaded() ? "?ㅽ뻾 以?.." : "?뚯씠???ㅽ뻾 ?섍꼍??遺덈윭?ㅻ뒗 以?..");
    try {
      const r = await App.runner.run({ code, mode: "5", init: s5.cur, checklist: App.activeChecklist(), constraints: allCons(), seconds: 30 });
      if (r.error) { err.hidden = false; err.innerHTML = App.errorHTML(r.error, code) + (r.stdout ? `<div class="log">${esc(r.stdout)}</div>` : "") + "<p class='small'>?ㅻ쪟媛 ?섏꽌 湲곗〈 ?쒓컙?쒕? 洹몃?濡??좎??덉뒿?덈떎.</p>"; }
      else if (!r.ok) { err.hidden = false; err.innerHTML = "<b>?몄꽦 洹쒖튃(?쒖닔쨌援먯궗 以묐났쨌怨좎젙 ?쒓컙쨌?대룞?섏뾽)???꾨컲??寃곌낵瑜?諛섏쁺?섏? ?딆븯?듬땲?? 湲곗〈 ?쒓컙?쒕? ?좎??⑸땲??</b><ul>" + r.validation.slice(0, 6).map((v) => `<li>${esc(v)}</li>`).join("") + "</ul>"; }
      else {
        const mv = cellChanges(s5.cur, r.schedules);
        s5.lastLog = r.stdout || "";
        if (!mv.length) { err.hidden = false; err.classList.add("info"); err.innerHTML = "?대쾲 ?ㅽ뻾?먯꽌???쒓컙?쒓? ?ㅼ젣濡?諛붾뚯? ?딆븯?듬땲?? 洹몃옒??蹂寃??댁뿭怨??먯닔 湲곕줉??異붽??섏? ?딆븯?댁슂. ?꾨＼?꾪듃???섏젙 ??겶룹젣??議곌굔????援ъ껜?곸쑝濡???蹂댁꽭??"; }
        else {
          const res = S.checkConstraints(r.schedules, allCons());
          const bad = res.filter((x) => !x.ok);
          s5.rounds.push({
            n: s5.rounds.length + 1, time: new Date().toLocaleString("ko-KR"), source: meta.source, prompt: meta.prompt, reason: meta.reason,
            changes: mv, after: r.schedules,
            valid: { base: true, scnOk: res.length - bad.length, scnTotal: res.length, scnBad: bad.map((x) => x.text || "").slice(0, 3) },
          });
          s5.cur = r.schedules; persist();
        }
      }
    } catch (e) { err.hidden = false; err.innerHTML = "?ㅽ뻾 ?섍꼍 ?ㅻ쪟: " + esc(e.message || e); }
    refresh();
  }

  /* ---------- ?붾㈃ ---------- */
  function problemsNow(sc, res) {
    const out = [];
    sc.constraints.forEach((c) => { const r = res.find((x) => x.id === c.id) || {}; if (!r.ok) out.push(`${c.text} ??${(r.violations || []).slice(0, 2).join(" / ")}`); });
    const ev = evalOf(s5.cur);
    ev.per.forEach((p) => p.scores.forEach((v, i) => { if (v < 60 && p.problems[i] && p.problems[i][0]) out.push(`${S.CLASSES[i]} 쨌 ${p.name}: ${p.problems[i][0]}`); }));
    return out.slice(0, 6);
  }
  function scenariosHTML(res) {
    const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join("");
    return s5.scenarios.map((sc, i) => {
      const solved = scenarioSolved(sc, res), story = sc.story || [], pr = problemsNow(sc, res);
      return `<div class="scn ${solved ? "solved" : ""}"><span class="tag lv">${esc(sc.level)}</span><span class="tag ${solved ? "ok" : "bad"}">${solved ? "?닿껐?? : "誘명빐寃?}</span><span class="tag">${esc(sc.source || "")}</span>
        <h4>${i + 1}. ${esc(sc.title)}</h4>
        ${sc.conflicts && sc.conflicts.length ? `<div class="sec warn"><h6>??湲곗〈 議곌굔怨쇱쓽 異⑸룎쨌以묐났</h6><ul>${li(sc.conflicts)}</ul></div>` : ""}
        <div class="sec"><h6>1. 臾몄젣 諛쒖깮 諛곌꼍</h6>${esc(story[0] || "")}</div>
        <div class="sec"><h6>2. ?꾩옱 ?숆탳???곹솴</h6>${story.slice(1).map((t) => `<p>${esc(t)}</p>`).join("") || "-"}${sc.stakeholders ? `<p class="small muted">?댄빐愿怨꾩옄: ${esc(sc.stakeholders)}</p>` : ""}</div>
        <div class="sec"><h6>3. 臾몄젣瑜??닿껐?댁빞 ?섎뒗 ?댁쑀</h6>${esc(sc.why || "?숈깮?ㅼ쓽 嫄닿컯???숆탳?앺솢怨??뺤긽?곸씤 ?숆탳 ?댁쁺???꾪빐 ?닿껐???꾩슂?⑸땲??")}</div>
        <div class="sec"><h6>4. 諛섎뱶??吏耳쒖빞 ?섎뒗 議곌굔</h6><ul>${li(sc.keep)}</ul>
          <ul>${sc.constraints.map((c) => { const r = res.find((x) => x.id === c.id) || {}; return `<li>${r.ok ? "?? : "??} ${esc(c.text)}</li>`; }).join("")}</ul></div>
        <div class="sec"><h6>5. 蹂寃?媛?ν븳 議곌굔</h6><ul>${li(sc.change)}</ul></div>
        <div class="sec"><h6>6. ?닿껐 紐⑺몴</h6><ul>${li(sc.tasks)}</ul></div>
        <div class="sec ${pr.length ? "bad" : ""}"><h6>7. ?꾩옱 ?쒓컙?쒖뿉 諛쒖깮??臾몄젣</h6>${pr.length ? `<ul>${pr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "諛쒓껄??臾몄젣媛 ?놁뒿?덈떎."}</div></div>`;
    }).join("");
  }

  function refresh() {
    if (!s5.started) return;
    const res = consStatus();
    $("#scenarios5").innerHTML = scenariosHTML(res);
    $("#aiState").textContent = App.ai.configured ? `AI ?곌껐??(${App.ai.model})` : "AI 誘몄뿰寃?;
    const bn = $("#aiBanner");
    bn.hidden = false; bn.className = "banner" + (App.ai.configured ? " ok" : "");
    bn.innerHTML = App.ai.configured ? "AI媛 ?곌껐?섏뼱 ?덉뒿?덈떎. ?먯닔쨌寃利앹? AI媛 ?꾨땶 洹쒖튃 湲곕컲 ?뚭퀬由ъ쬁?쇰줈 怨꾩궛?⑸땲??" : "??AI媛 ?곌껐?섏뼱 ?덉? ?딆뒿?덈떎. ?꾨＼?꾪듃瑜?蹂대궡??AI???듯븯吏 ?딆뒿?덈떎. ?쒓컙???앹꽦쨌?먯닔 怨꾩궛쨌?먮룞 寃利앸쭔 ?숈옉?⑸땲?? (?쒕쾭 ?섍꼍蹂??<code>AI_API_KEY</code> ?ㅼ젙 ?꾩슂)";
    $("#addScnAI").disabled = !App.ai.configured;
    const unsolved = res.filter((r) => !r.ok).length;
    $("#status5").textContent = unsolved ? `誘명빐寃?議곌굔 ${unsolved}媛? : "紐⑤뱺 議곌굔 異⑹” ??;
    $("#codeWrap").hidden = false; $("#codeView").textContent = s5.code;

    const ck = App.activeChecklist();
    const evI = evalOf(s5.init), evC = evalOf(s5.cur);
    // 吏곸쟾 ?곹깭(?섏젙 ??: 留덉?留??뚯감 ?댁쟾???쒓컙?? ?꾩쭅 ?섏젙???놁쑝硫?珥덇린 ?쒓컙??
    const prevSch = s5.rounds.length > 1 ? s5.rounds[s5.rounds.length - 2].after : s5.init;
    const evP = evalOf(prevSch), changed = s5.rounds.length > 0;
    const hi = changed ? prevSch : null;
    let scoreHTML;
    if (!evC.hasItems) scoreHTML = "<div class='banner'>泥댄겕由ъ뒪???묒꽦 ???됯? 媛?ν빀?덈떎. 4李⑥떆?먯꽌 泥댄겕由ъ뒪?몃? ?묒꽦?섍퀬 '?됯? ??ぉ?쇰줈 蹂?????뚮윭 二쇱꽭??蹂??寃곌낵??5李⑥떆? 怨듯넻?쇰줈 ?ъ슜?⑸땲??.</div>";
    else {
      const r = (label, b, a, i0, lower) => `<tr><td>${label}</td><td class="num">${fmt(b)}</td><td class="num">${fmt(a)}</td><td class="num"><span class="delta ${dcls(a - b, lower)}">${dtxt(a - b)}</span></td><td class="num">${fmt(i0)} ??${fmt(a)} <span class="delta ${dcls(a - i0, lower)}">${dtxt(a - i0)}</span></td></tr>`;
      scoreHTML = `<div class='table-wrap'><table class='data'><thead><tr><th>援щ텇</th><th>?섏젙 ??/th><th>?섏젙 ??/th><th>?먯닔 蹂??/th><th>珥덇린 ?鍮?/th></tr></thead><tbody>` +
        S.CLASSES.map((c, i) => r(c + " ?먯닔", evP.classScores[i], evC.classScores[i], evI.classScores[i])).join("") +
        r("???숆툒 ?됯퇏", evP.avg, evC.avg, evI.avg) + r("?먯닔 ?쒖??몄감 (??쓣?섎줉 醫뗭쓬)", evP.sd, evC.sd, evI.sd, true) + `</tbody></table></div>
        <p class="small muted">${changed ? `?섏젙 ??= ${s5.rounds.length - 1 >= 1 ? (s5.rounds.length - 1) + "?뚯감" : "珥덇린"} ?쒓컙?? ?섏젙 ??= ${s5.rounds.length}?뚯감 ?쒓컙??(媛??理쒓렐 ?ㅽ뻾)` : "?꾩쭅 ?섏젙???놁뼱 ?섏젙 ?꽷룻썑媛 媛숈뒿?덈떎."} ?됯퇏? ?믪븘吏덉닔濡? ?쒖??몄감????븘吏덉닔濡?湲띿젙?곸엯?덈떎.</p>
        <h4>泥댄겕由ъ뒪????ぉ蹂??됯? 寃곌낵</h4>${App.evalTableHTML(evC, evP)}`;
    }
    $("#result5").innerHTML =
      `<h4>1諛?쨌 2諛?쨌 3諛??쒓컙??${changed ? `<span class="tag ok">${s5.rounds.length}?뚯감 諛섏쁺??/span>` : ""}</h4>
      <p class="small muted">${changed ? "?뚮? ?뚮몢由ш? 諛⑷툑 ?ㅽ뻾(留덉?留??뚯감)?먯꽌 諛붾?移몄엯?덈떎." : "?쒕룞 ?쒖옉 ??臾댁옉?꾨줈 留뚮뱺 珥덇린 ?쒓컙?쒖엯?덈떎. ?꾨＼?꾪듃瑜??ㅽ뻾?섎㈃ ??3媛??쒓컙???덉쓽 怨쇰ぉ 諛곗튂媛 吏곸젒 諛붾앸땲??"}</p>
      ${App.schedulesHTML(s5.cur, evC, hi)}${s5.lastLog && changed ? `<details><summary class="small">?ㅽ뻾 濡쒓렇</summary><div class="log">${esc(s5.lastLog)}</div></details>` : ""}
      <h4>?쒓컙???섏젙 寃곌낵 諛??먯닔 ?됯?</h4>${scoreHTML}
      <h4>?쒓컙??蹂寃??댁뿭</h4>${changeLogHTML(s5.rounds)}
      <h4>?뚯감蹂??먯닔 蹂??湲곕줉</h4>${scoreHistHTML(s5.init, s5.rounds, ck)}`;
    renderSubmit();
    persist();
  }

  async function addScenarioAI() {
    $("#scnNote").innerHTML = "<span class='spinner'></span>AI媛 ?덈줈???뚮컻?곹솴??留뚮뱶??以?..";
    try {
      const r = await App.callAI("scenario", [{ role: "user", content: `?꾩옱 ?쒓컙?쒖? 吏湲덇퉴吏???뚮컻?곹솴??遺꾩꽍???ㅼ쓬 ?뚮컻?곹솴??留뚮뱾??二쇱꽭?? ?쒖씠?? ${$("#level5").value || "?먮룞"}` }], context());
      const cons = (r.constraints || []).map((c) => normalizeCons(c)).filter(Boolean);
      if (!cons.length || !r.title) throw new Error("AI媛 ?щ컮瑜??뺤떇??議곌굔??留뚮뱾吏 紐삵뻽?듬땲?? ?ㅼ떆 ?쒕룄??二쇱꽭??");
      if (!S.generate({ constraints: allCons().concat(cons) })) throw new Error("AI媛 留뚮뱺 ?곹솴??湲곗〈 議곌굔怨?異⑸룎???닿껐 遺덇??ν빀?덈떎. ?ㅼ떆 ?쒕룄??二쇱꽭??");
      pushScenario({ key: "ai-" + Date.now(), level: ["湲곕낯", "?ы솕", "?꾩쟾"].includes(r.level) ? r.level : "?ы솕", title: r.title, story: r.story || [], why: r.why, stakeholders: r.stakeholders, keep: r.keep, change: r.change, tasks: r.tasks, constraints: cons, conflicts: SC.conflicts(cons, allCons()), source: "AI ?앹꽦" });
    } catch (e) { $("#scnNote").textContent = e.message; }
  }
  function normalizeCons(c) {
    if (!c || typeof c !== "object") return null;
    const id = SC.cid("ai"), text = String(c.text || "AI 議곌굔");
    const days = Array.isArray(c.days) ? c.days.filter((d) => Number.isInteger(d) && d >= 0 && d < 5) : null;
    if (c.type === "teacher_off" && S.SUBJECTS[c.subject] && S.SUBJECTS[c.subject].t && days && days.length) return { id, type: c.type, subject: c.subject, days, text };
    if (c.type === "room_closed" && S.MOBILE.includes(c.subject) && days && days.length && days.length < 4) return { id, type: c.type, subject: c.subject, days, text };
    if (c.type === "slot_restrict" && days && days.length && Array.isArray(c.periods) && c.periods.length && (c.forbid === "core" || (Array.isArray(c.forbid) && c.forbid.every((s) => S.SUBJECTS[s]))))
      return { id, type: c.type, days, periods: c.periods.filter((p) => Number.isInteger(p) && p >= 0 && p < 7), forbid: c.forbid, text };
    if (c.type === "max_hard_per_day" && Number(c.max) >= 4 && Number(c.max) <= 5) return { id, type: c.type, max: Number(c.max), text };
    if (c.type === "no_hard_run" && Number(c.len) >= 3 && Number(c.len) <= 4) return { id, type: c.type, len: Number(c.len), text };
    return null;
  }

  /* ---------- 理쒖쥌 寃곌낵 ?쒖텧 쨌 蹂닿퀬??---------- */
  function renderSubmit() {
    const box = $("#finalBody"); if (!box) return;
    const sub = s5.submitted;
    $("#submitBtn").textContent = sub ? "?ㅼ떆 ?쒖텧?섍린 (??뼱?곌린)" : "理쒖쥌 寃곌낵 ?쒖텧";
    if (!sub) {
      box.innerHTML = "<p class='muted small'>?쒕룞??留덉튂硫?'理쒖쥌 寃곌낵 ?쒖텧'???꾨Ⅴ?몄슂. ?꾩옱 1쨌2쨌3諛??쒓컙?쒖? ?먯닔, 洹몃룞?덉쓽 蹂寃??댁뿭쨌?먯닔 蹂?붽? ?먮룞?쇰줈 ?뺣━?섏뼱 理쒖쥌 蹂닿퀬?쒓? 留뚮뱾?댁쭛?덈떎. ?쒖텧 ?꾧퉴吏???먯쑀濡?쾶 ?섏젙?????덇퀬, ?쒖텧 ?꾩뿉???쒖텧 ?뱀떆??寃곌낵媛 ?곕줈 蹂댁〈?⑸땲??</p>";
      return;
    }
    renderReport(sub, box);
  }

  function submitFinal() {
    const err = $("#submitMsg"); err.hidden = true;
    const v = S.validate(s5.cur);
    if (!v.ok) { err.hidden = false; err.innerHTML = "?꾩닔 ?댁쁺 議곌굔???꾨컲???쒓컙?쒕뒗 ?뺤젙?????놁뒿?덈떎.<ul>" + v.errors.slice(0, 5).map((e) => `<li>${esc(e)}</li>`).join("") + "</ul>"; return; }
    const ck = App.activeChecklist();
    if (!S.evaluate(s5.cur, ck).hasItems) { err.hidden = false; err.textContent = "泥댄겕由ъ뒪???묒꽦 ???됯? 媛?ν빀?덈떎. 4李⑥떆?먯꽌 泥댄겕由ъ뒪?몃? '?됯? ??ぉ?쇰줈 蹂???????쒖텧??二쇱꽭??"; return; }
    if (!s5.rounds.length && !confirm("?꾩쭅 ?쒓컙?쒕? 蹂寃쏀븳 湲곕줉???놁뒿?덈떎. 洹몃옒???쒖텧?좉퉴??")) return;
    if (s5.submitted && !confirm("?대? ?쒖텧??寃곌낵媛 ?덉뒿?덈떎. ?꾩옱 ?곹깭濡???뼱?멸퉴??")) return;
    const res = consStatus();
    s5.submitted = JSON.parse(JSON.stringify({
      at: new Date().toLocaleString("ko-KR"), checklist: ck, init: s5.init, final: s5.cur, rounds: s5.rounds,
      scenarios: s5.scenarios.map((sc) => ({ title: sc.title, level: sc.level, solved: scenarioSolved(sc, res), bad: sc.constraints.map((c) => (res.find((r) => r.id === c.id) || { violations: [] }).violations.slice(0, 2).join(", ")).filter(Boolean).join(" / ") })),
    }));
    persist(); renderSubmit();
    $("#finalCard").scrollIntoView({ behavior: "smooth" });
  }

  function renderReport(sub, box) {
    const evI = S.evaluate(sub.init, sub.checklist), evF = S.evaluate(sub.final, sub.checklist);
    const solved = sub.scenarios.filter((s) => s.solved), unsolved = sub.scenarios.filter((s) => !s.solved);
    const base = S.validate(sub.final).ok;
    const goals = [
      [evF.avg > evI.avg, `?됯퇏 ?먯닔 ?μ긽: ${evI.avg} ??${evF.avg}`],
      [evF.sd < evI.sd, `?숆툒 媛??먯닔 ?몄감(?쒖??몄감) 媛먯냼: ${evI.sd} ??${evF.sd}`],
      [unsolved.length === 0, `?뚮컻?곹솴 紐⑤몢 ?닿껐 (${solved.length}/${sub.scenarios.length})`],
      [base, "?꾩닔 ?댁쁺 議곌굔(?쒖닔쨌援먯궗쨌怨좎젙 援먯떆쨌?대룞?섏뾽) 異⑹”"],
    ];
    const achieved = goals.every((g) => g[0]);
    const stale = s5.rounds.length !== sub.rounds.length || JSON.stringify(s5.cur) !== JSON.stringify(sub.final);
    box.innerHTML = `<div class="banner ${achieved ? "ok" : ""}"><b>?쒖텧 ?꾨즺</b> 쨌 ${esc(sub.at)} ${stale ? "<br>???쒖텧 ?댄썑 ?쒓컙?쒓? ??諛붾뚯뿀?듬땲?? ?꾨옒 蹂닿퀬?쒕뒗 ?쒖텧 ?뱀떆??寃곌낵?대ŉ, 理쒖떊 寃곌낵瑜?諛섏쁺?섎젮硫?'?ㅼ떆 ?쒖텧?섍린'瑜??꾨Ⅴ?몄슂." : ""}</div>
      <h4>1. 理쒖쥌 1諛?쨌 2諛?쨌 3諛??쒓컙??/h4>${App.schedulesHTML(sub.final, evF, sub.init)}<p class="small muted">?뚮? ?뚮몢由? 珥덇린 ?쒓컙???鍮?諛붾?移?/p>
      <h4>2. 珥덇린 ?먯닔? 理쒖쥌 ?먯닔 鍮꾧탳 / 3. ?됯퇏 / 4. ?쒖??몄감 蹂??/h4>
      <div class='table-wrap'><table class='data'><thead><tr><th>援щ텇</th><th>珥덇린</th><th>理쒖쥌</th><th>蹂??/th></tr></thead><tbody>
      ${S.CLASSES.map((c, i) => `<tr><td>${c}</td><td class="num">${evI.classScores[i]}</td><td class="num">${evF.classScores[i]}</td><td class="num"><span class="delta ${dcls(evF.classScores[i] - evI.classScores[i])}">${dtxt(evF.classScores[i] - evI.classScores[i])}</span></td></tr>`).join("")}
      <tr><td><b>???숆툒 ?됯퇏</b></td><td class="num">${evI.avg}</td><td class="num">${evF.avg}</td><td class="num"><span class="delta ${dcls(evF.avg - evI.avg)}">${dtxt(evF.avg - evI.avg)}</span></td></tr>
      <tr><td><b>?쒖??몄감</b> (??쓣?섎줉 醫뗭쓬)</td><td class="num">${evI.sd}</td><td class="num">${evF.sd}</td><td class="num"><span class="delta ${dcls(evF.sd - evI.sd, true)}">${dtxt(evF.sd - evI.sd)}</span></td></tr></tbody></table></div>
      <h4>5. ?꾩껜 ?쒓컙??蹂寃??댁뿭</h4>${changeLogHTML(sub.rounds)}
      <h4>6. ?뚯감蹂??먯닔 蹂??湲곕줉</h4>${scoreHistHTML(sub.init, sub.rounds, sub.checklist)}
      <h4>7. 泥댄겕由ъ뒪????ぉ蹂?媛쒖꽑 寃곌낵</h4>${App.evalTableHTML(evF, evI)}
      <h4>8. 理쒖쥌 紐⑺몴 ?ъ꽦 ?щ? ??${achieved ? "<span class='ok-t'>?ъ꽦 ??/span>" : "<span class='mid-t'>?쇰? 誘몃떖??/span>"}</h4>
      <ul>${goals.map((g) => `<li>${g[0] ? "?? : "??} ${esc(g[1])}</li>`).join("")}</ul>
      <div class="split"><div><h4>?닿껐???뚮컻?곹솴 (${solved.length})</h4><ul>${solved.map((s) => `<li>??[${esc(s.level)}] ${esc(s.title)}</li>`).join("") || "<li class='muted'>?놁쓬</li>"}</ul></div>
      <div><h4>?꾩쭅 ?닿껐?섏? ?딆? 臾몄젣 (${unsolved.length})</h4><ul>${unsolved.map((s) => `<li>??[${esc(s.level)}] ${esc(s.title)}<br><span class="small muted">${esc(s.bad)}</span></li>`).join("") || "<li class='muted'>?놁쓬</li>"}</ul></div></div>
      <h4>洹쒖튃 湲곕컲 ?쇰뱶諛?/h4><ul class="fb">${S.feedback(evF, sub.final).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <button class="btn" id="finalAI" ${App.ai.configured ? "" : "disabled title='AI ?곌껐???꾩슂?⑸땲??"}>AI 理쒖쥌 ?쇰뱶諛?諛쏄린</button><div id="finalAIout"></div>`;
    const b = $("#finalAI");
    if (b) b.onclick = async () => {
      $("#finalAIout").innerHTML = "<span class='spinner'></span>AI媛 理쒖쥌 ?쇰뱶諛깆쓣 ?묒꽦?섎뒗 以?..";
      try {
        const r = await App.callAI("feedback", [{ role: "user", content: "5李⑥떆 ?쒕룞??理쒖쥌 寃곌낵瑜??됯??섍퀬 ?쇰뱶諛깊빐 二쇱꽭??" }], Object.assign(context(), { initialEvaluation: { classScores: evI.classScores, avg: evI.avg, sd: evI.sd }, solved: solved.map((s) => s.title), unsolved: unsolved.map((s) => s.title) }));
        $("#finalAIout").innerHTML = `<div class="banner ok"><b>AI 理쒖쥌 ?쇰뱶諛?/b><br>${App.md(r.reply || "")}</div>`;
      } catch (e) { $("#finalAIout").innerHTML = `<div class="errbox">${esc(e.message)}</div>`; }
    };
  }

  function init() {
    $("#sendPrompt").onclick = send;
    $("#runDefault").onclick = () => { s5.code = root.PyCode.DEFAULT5; run(undefined, { source: "湲곕낯 ?뚭퀬由ъ쬁(AI ?꾨떂, ?뚯뒪?몄슜)", prompt: "?ㅽ깮쨌?먃룹꽑?앹젙??湲곕낯 ?뚭퀬由ъ쬁 ?ㅽ뻾", reason: "" }); };
    $("#addScn").onclick = () => addScenario();
    $("#addScnAI").onclick = addScenarioAI;
    $("#submitBtn").onclick = submitFinal;
    $("#restart5").onclick = () => { if (confirm("5李⑥떆瑜?泥섏쓬遺???ㅼ떆 ?쒖옉?좉퉴?? (???쒓컙?쒖? ???뚮컻?곹솴?쇰줈 諛붾뚮ŉ, 蹂寃??댁뿭쨌?먯닔 湲곕줉쨌?쒖텧??寃곌낵??紐⑤몢 吏?뚯쭛?덈떎. ?묒꽦???꾨＼?꾪듃???좎??⑸땲??")) start(); };
    renderCards();
  }

  function enter() {
    if (s5.started) return;
    App.checkAI().then(() => { if (!restore()) start(); });
  }
  root.Tab5 = { init, enter, refresh };
})(window);
