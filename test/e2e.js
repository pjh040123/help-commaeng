const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push("PAGEERR " + e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  await p.goto("http://localhost:3000/");
  await p.click("#startBtn");
  console.log("tab4 tables:", await p.locator("#result4 table.tt").count());
  // 빈칸 실행 -> 오류 안내
  await p.click("#run4");
  console.log("blank err:", (await p.locator("#err4").innerText()).slice(0, 60));
  // 정답 채우기
  const sol = await p.evaluate(() => PyCode.SOLUTION4);
  await p.fill("#code4", sol);
  await p.click("#run4");
  await p.waitForFunction(() => /실행 결과/.test(document.querySelector("#result4").innerText), null, { timeout: 60000 });
  console.log("kpi4:", (await p.locator("#result4 .kpis").innerText()).replace(/\n/g, " "));
  // 5차시
  await p.click('.tab-btn[data-tab="tab5"]');
  await p.waitForSelector("#scenarios5 .scn");
  console.log("scn:", await p.locator("#scenarios5 .scn h4").allInnerTexts());
  await p.click("#run5");
  await p.waitForFunction(() => /실행 결과/.test(document.querySelector("#result5").innerText) || !document.querySelector("#err5").hidden, null, { timeout: 60000 });
  console.log("err5:", (await p.locator("#err5").innerText()).slice(0, 400));
  console.log("err5:", (await p.locator("#err5").innerHTML()).slice(0, 600), await p.locator("#err5").getAttribute("hidden"));
  console.log("status5:", await p.locator("#status5").innerText(), "| err:", await p.locator("#err5").isVisible());
  console.log("result5 head:", (await p.locator("#result5 h4").first().innerText()), (await p.locator("#result5 .kpis").innerText()).replace(/\n/g, " "));
  await p.click("#addScn");
  await p.click("#ruleCheck");
  await p.click("#finalBtn");
  console.log("final:", (await p.locator("#finalBody").innerText()).slice(0, 80).replace(/\n/g, " "));
  await p.screenshot({ path: "shot5.png", fullPage: true });
  console.log("errors:", errs);
  await b.close();
})();
