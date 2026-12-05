// Binders Hub, the front page's motion. Everything here is extra: without it (no script, or reduced motion) the page
// shows its finished state. Clips play only while they're on screen; the hero's cards act out a question answered, a
// finding fixed and a change set merged, on a loop; the lifecycle rail fills step by step; state pills move on.
(function () {
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = "IntersectionObserver" in window;

  // Sections and cards rise in as they come into view.
  var risers = document.querySelectorAll(".reveal");
  if (!still && seen) {
    var rise = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rise.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    risers.forEach(function (el) { rise.observe(el); });
  } else {
    risers.forEach(function (el) { el.classList.add("in"); });
  }

  // Clips of the app: loaded when close, played while at least a third is in view, paused when not.
  var clips = document.querySelectorAll("video.clip[data-src]");
  function load(v) {
    if (v.getAttribute("src")) return;
    // The clip's own first frame, so it starts without a jump; until then (and for reduced motion) the picture.
    if (v.getAttribute("data-first")) v.poster = v.getAttribute("data-first");
    v.preload = "auto";
    v.src = v.getAttribute("data-src");
  }
  function want(v, on) {
    v._on = on;
    if (!on) { v.pause(); return; }
    load(v);
    var p = v.play();
    // A play that loses a race with loading is tried again once the clip can play.
    if (p && p.catch) p.catch(function () { v.addEventListener("canplay", function () { if (v._on && v.paused) v.play().catch(function () {}); }, { once: true }); });
  }
  if (!still && seen) {
    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { load(e.target); near.unobserve(e.target); } });
    }, { rootMargin: "600px 0px" });
    var play = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { want(e.target, e.isIntersecting); });
    }, { threshold: 0.33 });
    clips.forEach(function (v) {
      v.muted = true;
      v.addEventListener("playing", function () { v.classList.add("playing"); });
      near.observe(v);
      play.observe(v);
    });
    document.addEventListener("visibilitychange", function () {
      clips.forEach(function (v) { if (v._on) document.hidden ? v.pause() : want(v, true); });
    });
  }

  if (still) return;

  // Runs fn on a timer only while el is on screen and the tab is visible.
  function whileSeen(el, ms, fn) {
    var timer = null, inView = !seen;
    function start() { if (!timer && inView && !document.hidden) { fn(); timer = setInterval(fn, ms); } }
    function stop() { clearInterval(timer); timer = null; }
    if (seen) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; inView ? start() : stop(); }, { threshold: 0.2 }).observe(el);
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    start();
  }

  // The hero: a story told by its three cards, about thirteen seconds a turn.
  var stage = document.querySelector(".stage[data-story]");
  if (stage) {
    var typed = stage.querySelector("[data-typed]");
    var words = typed ? typed.getAttribute("data-typed") : "";
    var askPill = stage.querySelector(".float.ask .pill");
    var findPill = stage.querySelector(".float.finding [data-fix]");
    var setLine = stage.querySelector(".float.set small span");
    var setDot = stage.querySelector(".float.set small .dot");
    var approve = stage.querySelector(".float.set .approve");
    var timers = [];
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function reset() {
      timers.forEach(clearTimeout); timers = [];
      stage.setAttribute("data-beat", "0");
      if (typed) typed.textContent = "";
      if (askPill) { askPill.className = "pill waiting"; askPill.textContent = "Asks you"; }
      if (findPill) { findPill.className = "pill"; findPill.textContent = "Confirmed"; }
      if (setLine) setLine.textContent = "3 pull requests · 3 repos · merging together…";
      if (setDot) setDot.className = "dot working";
      if (approve) { approve.className = "approve"; approve.textContent = "Approve 3 and merge"; }
    }
    function turn() {
      reset();
      at(500, function () { stage.setAttribute("data-beat", "1"); });
      for (var i = 1; i <= words.length; i++) (function (n) { at(1100 + n * 38, function () { typed.textContent = words.slice(0, n); }); })(i);
      var done = 1100 + words.length * 38;
      at(done + 450, function () { stage.setAttribute("data-beat", "2"); });
      at(done + 750, function () { askPill.className = "pill ok"; askPill.textContent = "Answered"; });
      at(done + 1300, function () { stage.setAttribute("data-beat", "3"); });
      at(done + 3200, function () { findPill.className = "pill ok"; findPill.textContent = "Fixed"; });
      at(done + 3900, function () { stage.setAttribute("data-beat", "4"); });
      at(done + 5000, function () { setLine.textContent = "3 pull requests · 3 repos · merged together, checks passed"; setDot.className = "dot done"; });
      at(done + 6200, function () { approve.className = "approve pressed"; });
      at(done + 6500, function () { approve.className = "approve merged"; approve.textContent = "Merged"; });
      at(done + 8600, function () { stage.setAttribute("data-beat", "5"); });
    }
    whileSeen(stage, 13500, turn);
  }

  // The lifecycle rail: the work moves along it, step by step, then starts again.
  var rail = document.querySelector(".lifecycle[data-run]");
  if (rail) {
    var steps = rail.querySelectorAll("li");
    var at2 = 0;
    whileSeen(rail, 1500, function () {
      var n = steps.length;
      steps.forEach(function (li, i) {
        li.classList.toggle("done", i < at2);
        li.classList.toggle("working", i === at2);
        li.classList.remove("waiting");
      });
      rail.style.setProperty("--p", (n > 1 ? Math.min(at2, n - 1) / (n - 1) * 100 : 0) + "%");
      at2 = at2 >= n ? 0 : at2 + 1;
    });
  }

  // A step's state pill moves on through what that step goes through.
  document.querySelectorAll(".state[data-states]").forEach(function (pill) {
    var states;
    try { states = JSON.parse(pill.getAttribute("data-states")); } catch (e) { return; }
    var dot = pill.querySelector("i"), text = pill.querySelector("span");
    if (!dot || !text || !states.length) return;
    var k = 0;
    whileSeen(pill, 2300, function () {
      var s = states[k % states.length];
      pill.classList.add("swap");
      setTimeout(function () {
        dot.style.background = "var(--" + s[0] + ")";
        text.textContent = s[1];
        pill.classList.remove("swap");
      }, 180);
      k++;
    });
  });
})();
