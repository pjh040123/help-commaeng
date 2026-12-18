/* 화면 전환 및 초기화 */
(function (root) {
  const { $ } = root.App;
  const landing = $("#landing"), app = $("#app");

  function showTab(name) {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on);
    });
    $("#tab4").hidden = name !== "tab4";
    $("#tab5").hidden = name !== "tab5";
    if (name === "tab5") root.Tab5.enter();
    window.scrollTo(0, 0);
  }

  function enterApp() {
    landing.hidden = true; app.hidden = false;
    showTab("tab4");
    setTimeout(() => root.App.runner.load().catch(() => {}), 300);
  }

  document.querySelectorAll(".tab-btn").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  $("#startBtn").onclick = enterApp;
  const home = () => { app.hidden = true; landing.hidden = false; };
  $("#logoBtn").onclick = home;
  $("#homeBtn").onclick = home;
  $("#guideBtn").onclick = () => $("#guide").showModal();

  root.Tab4.init();
  root.Tab5.init();
})(window);
