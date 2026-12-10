/* Three sleds, one runner — deck engine.
   Slides are HTML laid over a live scene (js/world.js). This file does navigation, steps,
   the equation flights, the animated beam diagrams, photographs, result slots and the lights.
   Keys: see the help overlay (press ?).

   URL switches
     ?short            start with the extras skipped
     ?nogl             pretend WebGL is missing (rendered frames instead of the live scene)
     ?still=1[&step=N][&t=S]   freeze: all steps (or step N), scene at time S; for screenshots
     ?bgonly=1         scene only, no text; scripts/render-stills.sh uses it
     ?print=1          the layout the PDF export prints */
(function () {
  "use strict";
  var W = 1920, H = 1080;
  var stage = document.getElementById("stage");
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var q = new URLSearchParams(location.search);
  var PRINT = q.has("print"), BG = q.has("bgonly"), STILL = PRINT || BG || q.has("still");
  var STILL_STEP = q.has("step") ? +q.get("step") : 99;
  var cur = 0, step = 0, short = false, GL = false;
  var SECTION_COLOR = { intro: "#ffc531", santa: "#ff6a57", explorer: "#7fd0ff", kids: "#72e0a8", compare: "#ffc531", backup: "#aab6c9" };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var html = document.documentElement;

  /* ---------- maths ---------- */
  var MACROS = {
    "\\fv": "\\htmlClass{fv}{#1}",          // free variable, stays gold
    "\\fw": "\\htmlClass{fv was}{#1}",      // free variable, struck out once eliminated
    "\\fx": "\\htmlClass{fx}{#1}",
    "\\mat": "\\htmlClass{mat}{\\boxed{#1}}",        // the material group
    "\\se": "\\sigma_{e}", "\\sf": "\\sigma_{f}", "\\KIc": "K_{\\mathrm{Ic}}", "\\Cm": "C_{m}"
  };
  function renderMath(root) {
    if (!window.katex) return;
    each(root.querySelectorAll(".tex"), function (el) {
      var src = el.getAttribute("data-tex") || el.textContent;
      el.setAttribute("data-tex", src);
      try { katex.render(src, el, { displayMode: el.hasAttribute("data-display"), throwOnError: false, trust: true, strict: false, macros: Object.assign({}, MACROS) }); }
      catch (e) { el.textContent = src; }
    });
  }

  /* ---------- the beam diagram, the same drawing on every sled ----------
     <div class="fbd" data-kind="ridge|bridge" data-free="both|h|none" data-support="word"
          data-delta="1" data-gift="1" data-section="0" data-still="1"> */
  var fbds = [];
  function buildFBD(el) {
    var kind = el.getAttribute("data-kind"), free = el.getAttribute("data-free") || "none", sup = el.getAttribute("data-support") || "";
    var withSec = el.getAttribute("data-section") !== "0", delta = el.hasAttribute("data-delta"), gift = el.hasAttribute("data-gift");
    var y0 = 132, s = [];
    s.push('<svg viewBox="0 0 ' + (withSec ? 980 : 690) + ' 300">');
    if (delta) s.push('<path class="guide" d="M40 ' + y0 + ' H640"/>');
    s.push('<path class="bm"/><path class="bm2"/>');
    if (kind === "ridge") {
      s.push('<use href="#arw" class="load a0"/><use href="#arw" class="load a1"/><use href="#pin" transform="translate(320 ' + (y0 + 15) + ')"/>');
      s.push('<text class="v" x="120" y="44" font-size="40">F/2</text><text class="v" x="520" y="44" font-size="40" text-anchor="end">F/2</text>');
      if (sup) s.push('<text class="lbl" x="320" y="' + (y0 + 100) + '" text-anchor="middle">' + sup + "</text>");
      if (gift) s.push('<g transform="translate(278 ' + (y0 - 97) + ')"><rect x="0" y="22" width="84" height="62" fill="#ff6a57"/><path d="M42 22 V84 M0 52 H84" stroke="#f6f0e3" stroke-width="8"/><path d="M42 22 C26 -2 6 8 42 22 C78 8 58 -2 42 22" fill="#f6f0e3"/></g>');
    } else {
      s.push('<use href="#arw" class="load a0"/><use href="#pin" transform="translate(96 ' + (y0 + 15) + ')"/><use href="#roller" transform="translate(544 ' + (y0 + 15) + ')"/>');
      s.push('<text class="v" x="346" y="44" font-size="40">F</text>');
      if (sup) s.push('<text class="lbl" x="96" y="' + (y0 + 100) + '" text-anchor="middle">' + sup + '</text><text class="lbl" x="544" y="' + (y0 + 100) + '" text-anchor="middle">' + sup + "</text>");
    }
    var lx = kind === "ridge" ? 200 : 320;
    s.push('<path class="dim" d="M96 274 H' + (lx - 26) + " M" + (lx + 26) + ' 274 H544 M96 262 V286 M544 262 V286"/><text class="v" x="' + lx + '" y="287" font-size="40" text-anchor="middle">L</text>');
    if (delta) s.push('<path class="dim dl"/><text class="v dt" x="668" font-size="42" text-anchor="middle">δ</text>');
    if (withSec) {
      if (kind === "ridge" || free === "none") {
        var gold = free === "both";
        s.push('<g transform="translate(730 70)"><rect class="beam" x="0" y="40" width="130" height="78"/>' +
          '<path class="dim' + (gold ? " free" : "") + '" d="M0 146 H130 M0 136 V156 M130 136 V156 M156 40 V118 M146 40 H166 M146 118 H166"/>' +
          (gold ? '<rect class="chipfree" x="43" y="162" width="44" height="46"/>' : "") + '<text class="v" x="65" y="198" font-size="40" text-anchor="middle">b</text>' +
          (gold ? '<rect class="chipfree" x="176" y="56" width="44" height="46"/>' : "") + '<text class="v" x="198" y="92" font-size="40" text-anchor="middle">h</text>' +
          '<text class="lbl" x="65" y="18" font-size="22" text-anchor="middle">' + (gold ? "both free" : "section") + "</text></g>");
      } else {
        s.push('<g transform="translate(700 70)"><rect class="beam" x="0" y="52" width="170" height="52"/>' +
          '<path class="dim" d="M0 132 H170 M0 122 V142 M170 122 V142"/><path class="dim free" d="M196 52 V104 M186 52 H206 M186 104 H206"/>' +
          '<rect class="chipfix" x="50" y="148" width="70" height="46"/><text class="v" x="72" y="184" font-size="40" text-anchor="middle">b</text><use href="#lock" transform="translate(101 170)"/>' +
          '<rect class="chipfree" x="216" y="56" width="44" height="46"/><text class="v" x="238" y="92" font-size="40" text-anchor="middle">h</text>' +
          '<text class="lbl" x="85" y="28" font-size="22" text-anchor="middle">snow sets the width</text></g>');
      }
    }
    s.push("</svg>");
    el.innerHTML = s.join("");
    var o = { el: el, kind: kind, y0: y0, amp: el.hasAttribute("data-still") ? 0 : (kind === "ridge" ? 20 : 17), bm: el.querySelector(".bm"), bm2: el.querySelector(".bm2"),
      a0: el.querySelector(".a0"), a1: el.querySelector(".a1"), dl: el.querySelector(".dl"), dt: el.querySelector(".dt") };
    fbds.push(o); drawFBD(o, q.has("t") ? .5 - .5 * Math.cos(+q.get("t") * 2.4) : 1);
  }
  function drawFBD(o, p) {              // p: 0 released, 1 pressed
    var d = o.amp * (.3 + .7 * p), y0 = o.y0;
    function defl(x) { var u = (x - 320) / 224, a = Math.abs(u); return o.kind === "ridge" ? d * u * u : (a <= 1 ? d * (1 - u * u) : -2 * d * (a - 1)); }
    function path(x0, x1) { var pts = []; for (var i = 0; i <= 28; i++) { var x = x0 + (x1 - x0) * i / 28; pts.push((i ? "L" : "M") + x.toFixed(1) + " " + (y0 + defl(x)).toFixed(2)); } return pts.join(" "); }
    o.bm.setAttribute("d", path(40, 600)); o.bm2.setAttribute("d", path(45, 595));
    if (o.kind === "ridge") {
      o.a0.setAttribute("transform", "translate(96 " + (y0 - 15 + defl(96)).toFixed(2) + ") scale(.9)");
      o.a1.setAttribute("transform", "translate(544 " + (y0 - 15 + defl(544)).toFixed(2) + ") scale(.9)");
    } else o.a0.setAttribute("transform", "translate(320 " + (y0 - 15 + defl(320)).toFixed(2) + ") scale(.9)");
    if (o.dl) { var ye = y0 + defl(600); o.dl.setAttribute("d", "M628 " + y0 + " V" + ye.toFixed(1) + " M618 " + y0 + " H638 M618 " + ye.toFixed(1) + " H638"); o.dt.setAttribute("y", (ye + 44).toFixed(1)); }
  }
  var t0 = performance.now();
  function tickFBD(now) {
    requestAnimationFrame(tickFBD);
    var p = .5 - .5 * Math.cos((now - t0) / 1000 * 2.4);
    fbds.forEach(function (o) { if (o.amp && o.el.closest(".slide") === slides[cur]) drawFBD(o, p); });
  }

  /* ---------- photographs: plates fill the frame, exhibits are pinned on it ---------- */
  function fillPhotos() {
    var C = window.CREDITS || { picks: {}, images: {} };
    each(document.querySelectorAll("[data-photo]"), function (fig) {
      var slot = fig.getAttribute("data-photo"), file = (C.picks || {})[slot], info = file && (C.images || {})[file];
      if (!info) { fig.remove(); return; }
      var img = new Image(); img.alt = info.title || slot; img.src = "assets/archive/web/" + file;
      if (info.focus) fig.style.setProperty("--focus", info.focus);
      fig.appendChild(img);
      if (fig.classList.contains("plate")) { var sh = document.createElement("div"); sh.className = "shade"; fig.appendChild(sh); }
      var cap = document.createElement("figcaption");
      cap.innerHTML = fig.classList.contains("plate") ? (info.caption || info.title) + " " + (info.short || "") : "<b>" + (info.caption || info.title) + "</b>" + (info.short || "");
      fig.appendChild(cap);
    });
    var box = document.getElementById("credits-photos");
    if (box) {
      var used = {}; Object.keys(C.picks || {}).forEach(function (k) { used[C.picks[k]] = 1; });
      Object.keys(used).forEach(function (f) { var i = C.images[f]; if (!i) return; var p = document.createElement("p"); p.innerHTML = i.creditLine; box.appendChild(p); });
      if (!Object.keys(used).length) box.remove();
    }
  }

  /* ---------- results: fill slots and charts when the data arrives ---------- */
  function lookup(path) { return path.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, window.RESULTS || {}); }
  function refreshPlaceholderState(slide) {
    if (!slide || !slide.hasAttribute("data-placeholder")) return;
    slide.classList.toggle("all-filled", slide.querySelectorAll(".slot.empty, .ph:not(.filled)").length === 0);
  }
  function fillSlots() {
    each(document.querySelectorAll("[data-slot]"), function (el) {
      var v = lookup(el.getAttribute("data-slot"));
      el.classList.add("slot");
      if (v == null || v === "") {
        if (el.hasAttribute("data-hide-empty")) { el.style.display = "none"; return; }
        el.classList.add("empty");
        if (!el.textContent.trim()) el.textContent = el.getAttribute("data-ph") || "waiting for data";
      } else { el.classList.remove("empty"); el.innerHTML = String(v); }
    });
    each(document.querySelectorAll(".ph[data-fill='slots']"), function (box) { if (!box.querySelector(".slot.empty")) box.classList.add("filled"); });
    each(document.querySelectorAll(".ph[data-chart]"), function (box) {
      var name = box.getAttribute("data-chart"), exts = ["svg", "png"], i = 0;
      if (window.CHARTS && CHARTS[name]) { box.innerHTML = CHARTS[name]; box.classList.add("filled"); return; }
      (function next() {
        if (i >= exts.length) return;
        var img = new Image();
        img.onload = function () { box.innerHTML = ""; box.appendChild(img); box.classList.add("filled"); refreshPlaceholderState(box.closest(".slide")); };
        img.onerror = function () { i++; next(); };
        img.alt = name; img.src = "assets/charts/" + name + "." + exts[i] + "?v=" + Date.now();
      })();
    });
    slides.forEach(refreshPlaceholderState);
  }

  /* ---------- the string of lights ---------- */
  function buildLights() {
    slides.forEach(function (s, i) {
      var bar = document.createElement("div"); bar.className = "lights";
      slides.forEach(function (t, j) {
        var b = document.createElement("span");
        b.className = "bulb" + (j <= i ? " lit" : "") + (j === i ? " now" : "") + (t.hasAttribute("data-optional") ? " opt" : "");
        b.style.setProperty("--c", SECTION_COLOR[t.getAttribute("data-section")] || "#ffc531");
        bar.appendChild(b);
      });
      s.appendChild(bar);
      var f = s.querySelector(".foot .n"); if (f) f.textContent = (i + 1) + " / " + slides.length;
      s.style.setProperty("--still", "url(\"" + new URL("assets/stills/slide-" + ("0" + (i + 1)).slice(-2) + ".jpg", location.href).href + "\")");
    });
  }

  /* ---------- steps ---------- */
  function maxStep(s) { var m = 0; each(s.querySelectorAll("[data-step]"), function (el) { m = Math.max(m, +el.getAttribute("data-step")); }); return m; }
  function stepOf(el) { var p = el.closest("[data-step]"); return p ? +p.getAttribute("data-step") : 0; }
  function applyStep(s, n) {
    each(s.querySelectorAll("[data-step]"), function (el) { var k = +el.getAttribute("data-step"); el.classList.toggle("on", k <= n); el.classList.toggle("past", k < n && n < 99); });
    each(s.querySelectorAll("[data-until]"), function (el) { el.classList.toggle("gone", n >= +el.getAttribute("data-until")); });
    var e = s.getAttribute("data-elim"); s.classList.toggle("eliminated", e != null && n >= +e);
    s.setAttribute("data-at", n);
  }
  /* A term that was derived earlier flies from where it stood to where it is used. */
  function flights(slide, n) {
    var frozen = q.has("flight") ? +q.get("flight") : null;      // ?still=1&step=4&flight=.5 shows a flight half way
    if ((STILL && frozen == null) || !document.body.animate) return;
    var st = stage.getBoundingClientRect(), k = st.width / W;
    each(slide.querySelectorAll('[data-step="' + n + '"] [class*="mk-"]'), function (target) {
      var key = Array.prototype.filter.call(target.classList, function (c) { return c.indexOf("mk-") === 0; })[0];
      var srcs = Array.prototype.filter.call(slide.querySelectorAll("." + key), function (e) { return e !== target && !e.contains(target) && !target.contains(e) && stepOf(e) < n; });
      var src = srcs[srcs.length - 1]; if (!src) return;
      var a = src.getBoundingClientRect(), b = target.getBoundingClientRect(); if (!a.width || !b.width) return;
      var cs = getComputedStyle(src), ghost = document.createElement("span");
      ghost.className = "katex flight"; ghost.style.cssText = "left:" + ((a.left - st.left) / k) + "px;top:" + ((a.top - st.top) / k) + "px;font-size:" + cs.fontSize + ";color:" + cs.color + ";line-height:" + cs.lineHeight;
      ghost.appendChild(src.cloneNode(true)); slide.appendChild(ghost);
      var sc = Math.max(.6, Math.min(1.7, b.height / a.height)), dx = (b.left - a.left) / k, dy = (b.top - a.top) / k, D = 820;
      var ga = ghost.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: "translate(" + dx * .55 + "px," + (dy * .55 - 26) + "px) scale(" + (1 + (sc - 1) * .55) + ")", opacity: 1, offset: .55 }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + sc + ")", opacity: 0 }],
        { duration: D, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" });
      ga.onfinish = function () { ghost.remove(); };
      var ta = target.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: D, easing: "ease-out", fill: "both" });
      if (frozen != null) { ga.pause(); ta.pause(); ga.currentTime = ta.currentTime = D * frozen; }
    });
  }

  /* ---------- the scene behind ---------- */
  function scene(immediate) {
    if (!GL) return;
    var s = slides[cur], n = STILL ? Math.min(STILL_STEP, maxStep(s)) : step;
    World.go(s.getAttribute("data-shot") || "board", n, immediate, +(s.getAttribute("data-start") || 0));
    World.setBaubles(Array.prototype.slice.call(s.querySelectorAll(".bauble")));
  }

  /* ---------- navigation ---------- */
  function skippable(i) { return short && slides[i].hasAttribute("data-optional"); }
  function show(i, st, quiet) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    var changed = i !== cur, old = slides[cur];
    old.classList.remove("active", "enter");
    if (changed && !STILL && !document.body.classList.contains("overview")) { old.classList.add("leaving"); setTimeout(function () { old.classList.remove("leaving"); }, 240); }
    cur = i; step = Math.max(0, Math.min(maxStep(slides[cur]), st == null ? 0 : st));
    var s = slides[cur];
    s.classList.remove("leaving"); s.classList.add("active");
    if (changed && !STILL) { void s.offsetWidth; s.classList.add("enter"); }
    applyStep(s, STILL ? STILL_STEP : step);
    if (!quiet) history.replaceState(null, "", location.pathname + location.search + "#" + (cur + 1));
    var n = s.querySelector("aside.notes");
    document.getElementById("notes-h").textContent = (cur + 1) + ". " + (s.getAttribute("data-title") || "");
    var nb = document.getElementById("notes-body"); if (document.activeElement !== nb) nb.innerHTML = n ? n.innerHTML : "";
    if (document.body.classList.contains("overview")) s.scrollIntoView({ block: "center" });
    scene(!changed);
  }
  function setStep(n, forward) { step = n; applyStep(slides[cur], step); if (forward) flights(slides[cur], step); scene(false); }
  function next(whole) {
    if (!whole && step < maxStep(slides[cur])) { setStep(step + 1, true); return; }
    var i = cur + 1; while (i < slides.length && skippable(i)) i++;
    if (i < slides.length) show(i, 0);
  }
  function prev(whole) {
    if (!whole && step > 0) { setStep(step - 1, false); return; }
    var i = cur - 1; while (i >= 0 && skippable(i)) i--;
    if (i >= 0) show(i, whole ? 0 : 99);
  }

  function fit() {
    if (document.body.classList.contains("overview") || PRINT) return;
    var k = STILL ? 1 : Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = "scale(" + k + ") translate(-50%, -50%)";
    if (GL) World.resize();
  }

  /* ---------- timer: amber at 4:00, red at 5:00 (the teacher's limit) ---------- */
  var tStart = null, tick = null, timerEl = document.querySelector("#hud .timer");
  function toggleTimer() {
    if (tick) { clearInterval(tick); tick = null; timerEl.classList.remove("run", "warn", "over"); return; }
    tStart = Date.now(); timerEl.classList.add("run"); timerEl.textContent = "0:00";
    tick = setInterval(function () {
      var s = Math.floor((Date.now() - tStart) / 1000);
      timerEl.textContent = Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
      timerEl.classList.toggle("warn", s >= 240 && s < 300); timerEl.classList.toggle("over", s >= 300);
    }, 250);
  }
  function toggleOverview(on) {
    var b = document.body; on = on == null ? !b.classList.contains("overview") : on;
    b.classList.toggle("overview", on);
    if (on) { slides.forEach(function (s) { applyStep(s, 99); }); slides[cur].scrollIntoView({ block: "center" }); }
    else { slides.forEach(function (s, i) { if (i !== cur) applyStep(s, 0); }); fit(); show(cur, 0); }
  }
  function setShort(on) {
    short = on; stage.classList.toggle("short", on); document.querySelector("#hud .mode").classList.toggle("on", on);
    try { sessionStorage.setItem("deck-short", on ? "1" : ""); } catch (e) {}
  }

  var typed = "";
  document.addEventListener("keydown", function (e) {
    var tg = e.target; if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA)$/.test(tg.tagName))) { if (e.key === "Escape") tg.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (/^[0-9]$/.test(k)) { typed += k; return; }
    if (k === "Enter" && typed) { show(parseInt(typed, 10) - 1, 0); typed = ""; e.preventDefault(); return; }
    typed = "";
    switch (k) {
      case "ArrowRight": case " ": case "PageDown": case "Enter": next(); break;
      case "ArrowLeft": case "PageUp": case "Backspace": prev(); break;
      case "ArrowDown": next(true); break;
      case "ArrowUp": prev(true); break;
      case "Home": show(0, 0); break;
      case "End": show(slides.length - 1, 0); break;
      case "f": case "F": if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); break;
      case "o": case "O": toggleOverview(); break;
      case "Escape": if (document.getElementById("help").classList.contains("on")) document.getElementById("help").classList.remove("on"); else toggleOverview(); break;
      case "s": case "S": setShort(!short); break;
      case "n": case "N": document.getElementById("notes").classList.toggle("on"); break;
      case "t": case "T": toggleTimer(); break;
      case "q": case "Q": if (GL) World.setQuality((World.quality + 2) % 3); break;
      case "?": case "h": case "H": document.getElementById("help").classList.toggle("on"); break;
      default: return;
    }
    e.preventDefault();
  });
  stage.addEventListener("click", function (e) {
    if (!document.body.classList.contains("overview")) return;
    var s = e.target.closest(".slide"); if (!s) return;
    cur = slides.indexOf(s); toggleOverview(false);
  });
  var tx = null;
  document.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", function (e) { if (tx == null) return; var d = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(d) > 40) { if (d < 0) next(); else prev(); } });
  addEventListener("resize", fit);
  addEventListener("hashchange", function () { var n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) show(n - 1, 0, true); });
  addEventListener("beforeprint", function () { html.classList.add("printing"); slides.forEach(function (s) { applyStep(s, 99); }); });
  addEventListener("afterprint", function () { html.classList.remove("printing"); slides.forEach(function (s, i) { applyStep(s, i === cur ? step : 0); }); });

  /* ---------- go ---------- */
  if (STILL) html.classList.add("still");
  if (PRINT) html.classList.add("printing");
  if (BG) html.classList.add("bgonly");
  fillSlots(); fillPhotos();
  each(document.querySelectorAll(".fbd"), buildFBD);
  renderMath(document);
  buildLights();

  /* ---------- editable speaker notes (saved to data/notes.json by scripts/serve.py) ---------- */
  (function () {
    var nb = document.getElementById("notes-body"), st = document.getElementById("notes-status"), timer;
    function key(s) { return s.getAttribute("data-title") || String(slides.indexOf(s) + 1); }
    fetch("data/notes.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (o) {
      slides.forEach(function (s) { var k = key(s), a = s.querySelector("aside.notes"); if (o[k] != null) { if (!a) { a = document.createElement("aside"); a.className = "notes"; s.appendChild(a); } a.innerHTML = o[k]; } });
      var a = slides[cur].querySelector("aside.notes"); if (document.activeElement !== nb) nb.innerHTML = a ? a.innerHTML : "";
    }).catch(function () {});
    function save() {
      var o = {}; slides.forEach(function (s) { var a = s.querySelector("aside.notes"); if (a) o[key(s)] = a.innerHTML; });
      fetch("save-notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) })
        .then(function (r) { st.textContent = r.ok ? "Saved to data/notes.json" : "Not saved (start scripts/serve.py)"; })
        .catch(function () { st.textContent = "Not saved (start scripts/serve.py)"; });
    }
    nb.addEventListener("input", function () {
      var s = slides[cur], a = s.querySelector("aside.notes");
      if (!a) { a = document.createElement("aside"); a.className = "notes"; s.appendChild(a); }
      a.innerHTML = nb.innerHTML; st.textContent = "Editing..."; clearTimeout(timer); timer = setTimeout(save, 600);
    });
  })();
  slides.forEach(function (s) { applyStep(s, STILL ? STILL_STEP : 0); });
  try { if (sessionStorage.getItem("deck-short")) setShort(true); } catch (e) {}
  if (q.has("short")) setShort(true);
  var start = parseInt(location.hash.slice(1), 10);
  function boot() {
    if (!PRINT && !q.has("nogl") && window.World && World.init) {
      try { GL = World.init(document.getElementById("gl"), { still: STILL, t: q.has("t") ? +q.get("t") : null, bgOnly: BG }); } catch (e) { console.warn(e); GL = false; }
    }
    html.classList.add(GL ? "gl" : "no-gl");
    if (GL) World.onGiveUp = function () { GL = false; html.classList.remove("gl"); html.classList.add("no-gl"); };
    fit(); cur = 0; show(start ? start - 1 : 0, 0, true); scene(true);
    if (GL && STILL) World.renderNow();
    if (STILL && q.has("flight")) flights(slides[cur], Math.min(STILL_STEP, maxStep(slides[cur])));
    if (!STILL) requestAnimationFrame(tickFBD);
    html.setAttribute("data-ready", "1");
  }
  var M = window.SledModels || {};
  Promise.all([M.sledsReady, M.propsReady, document.fonts && document.fonts.ready]).then(boot, boot);
  window.DECK = { show: show, slides: slides };
})();
