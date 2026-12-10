/* Iris site. The page stays still; only content moves: the mark bounds
   across the screen into place, Iris carries messages in the demo, and the
   controls answer when pressed. No dependencies. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function Spring(k, c) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  Spring.prototype.step = function (dt, to) {
    var n = Math.ceil(dt * 240), h = dt / n;
    for (var i = 0; i < n; i++) { this.v += (-this.k * (this.x - (to || 0)) - this.c * this.v) * h; this.x += this.v * h; }
  };
  Spring.prototype.quiet = function () { return Math.abs(this.x) < 0.001 && Math.abs(this.v) < 0.01; };

  // ---------- The mark: a matte rubber arch ----------

  var hero = document.querySelector(".hero-mark");
  var Mark = null;

  if (hero) Mark = (function () {
    var svg = hero.querySelector("svg");
    var shadow = hero.querySelector(".shadow");
    var bands = Array.prototype.slice.call(svg.querySelectorAll(".band"));
    var drop = svg.querySelector(".drop");
    // Outer band stiffest; the inner ones lag and wobble after it, like jelly.
    var springs = bands.map(function (_, i) { return new Spring(260 - i * 55, 9 - i); });
    var dropSquash = new Spring(420, 14);
    var G = 4200; // px/s²

    var st = { x: 0, y: 0, stretch: 0, tilt: 0, dropY: 0, dropShown: true };

    function render() {
      var size = hero.clientWidth;
      svg.style.transformOrigin = "50% 78.125%";
      svg.style.transform = "translate(" + st.x + "px," + (-st.y) + "px) rotate(" + st.tilt + "deg) scale(" + (1 - st.stretch * 0.45) + "," + (1 + st.stretch) + ")";
      bands.forEach(function (b, i) {
        var s = clamp(springs[i].x, -0.35, 0.45);
        b.setAttribute("transform", "translate(64 100) scale(" + (1 + s * 0.55) + " " + (1 - s) + ") translate(-64 -100)");
      });
      var q = clamp(dropSquash.x, -0.3, 0.5);
      drop.setAttribute("transform", "translate(0 " + (-st.dropY / size * 128) + ") translate(64 107) scale(" + (1 + q * 0.6) + " " + (1 - q) + ") translate(-64 -107)");
      drop.style.opacity = st.dropShown ? 1 : 0;
      var lift = clamp(st.y / Math.max(1, window.innerHeight * 0.4), 0, 1);
      shadow.style.transform = "translateX(" + st.x + "px) scale(" + (1 - 0.65 * lift) + ")";
      shadow.style.opacity = 1 - 0.75 * lift;
    }

    function land(speed) {
      var k = speed / 2600;
      springs.forEach(function (s, i) { s.v += k * (9 + i * 3); });
    }

    // Runs a list of hops: each {dx: horizontal travel, h: height}.
    var running = null;
    function hops(list, opts) {
      opts = opts || {};
      var startX = opts.fromX || 0;
      var plan = [], x = startX, t = 0;
      list.forEach(function (hp) {
        var dur = 2 * Math.sqrt(2 * hp.h / G);
        plan.push({ t0: t, dur: dur, x0: x, x1: x + hp.dx, h: hp.h });
        t += dur + (hp.pause == null ? 0.08 : hp.pause);
        x += hp.dx;
      });
      var dropAt = opts.drop ? t + 0.1 : -1;
      var dropFall = opts.drop ? Math.max(200, hero.getBoundingClientRect().top + hero.clientWidth) : 0;
      st.dropY = 0; st.dropShown = !opts.drop;
      var dropV = 0, dropActive = false, dropDone = !opts.drop;
      var clock = 0, last = performance.now(), idx = 0, done = false;
      var token = {};
      running = token;

      function frame(now) {
        if (running !== token) return;
        var dt = Math.min(0.04, (now - last) / 1000); last = now; clock += dt;
        while (idx < plan.length && clock > plan[idx].t0 + plan[idx].dur) {
          var p0 = plan[idx];
          land(G * p0.dur / 2);
          st.x = p0.x1; st.y = 0; st.stretch = 0; st.tilt = 0;
          idx++;
        }
        if (idx < plan.length && clock >= plan[idx].t0) {
          var p = plan[idx], f = (clock - p.t0) / p.dur, v = 1 - 2 * f;
          st.x = p.x0 + (p.x1 - p.x0) * f;
          st.y = 4 * p.h * f * (1 - f);
          var strength = clamp(p.h / 300, 0.25, 1);
          st.stretch = 0.14 * Math.abs(v) * strength;
          st.tilt = (p.x1 > p.x0 ? 1 : 0) * 7 * v * strength;
        }
        if (dropAt >= 0 && clock >= dropAt && !dropActive && !dropDone) {
          dropActive = true; st.dropShown = true; st.dropY = dropFall; dropV = 0;
        }
        if (dropActive) {
          dropV += G * dt; st.dropY -= dropV * dt;
          if (st.dropY <= 0) {
            st.dropY = 0;
            dropSquash.v += Math.min(14, dropV / 140);
            springs.forEach(function (s, i) { s.v += dropV / 2600 * (3 + i * 2); });
            if (dropV < 380) { dropActive = false; dropDone = true; dropV = 0; }
            else dropV = -dropV * 0.38;
          }
        }
        springs.forEach(function (s) { s.step(dt); });
        dropSquash.step(dt);
        render();
        var hopsDone = idx >= plan.length;
        var still = springs.every(function (s) { return s.quiet(); }) && dropSquash.quiet();
        if (hopsDone && dropDone && !done) { done = true; if (opts.onSettle) setTimeout(opts.onSettle, 120); }
        if (hopsDone && dropDone && still) { st.x = 0; st.y = 0; render(); running = null; return; }
        requestAnimationFrame(frame);
      }
      st.x = startX; render();
      requestAnimationFrame(frame);
    }

    return { hops: hops, render: render, el: hero };
  })();

  if (Mark) {
    var poke = function () {
      if (reduced) return;
      var s = hero.clientWidth;
      Mark.hops([{ h: s * 0.45, dx: 0, pause: 0 }]);
    };
    hero.addEventListener("click", poke);
    hero.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poke(); } });
  }

  // ---------- Intro: the arch bounds in from the left edge ----------

  function intro() {
    if (!Mark) { doc.classList.remove("intro-on"); return; }
    window.__irisIntro = true;
    doc.classList.add("intro-on");
    window.scrollTo(0, 0);
    var r = hero.getBoundingClientRect();
    var H = window.innerHeight;
    var startX = -(r.right + 40);
    var dist = -startX;
    var cap = Math.max(80, r.top + r.height * 0.2);
    var heights = [0.42, 0.3, 0.18, 0.08].map(function (f) { return Math.min(cap, f * H); });
    var parts = [0.36, 0.3, 0.22, 0.12];
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      doc.classList.remove("intro-on");
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    }
    function skip() { Mark.hops([], {}); finish(); }
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    Mark.hops(heights.map(function (h, i) { return { h: h, dx: dist * parts[i] }; }), { fromX: startX, drop: true, onSettle: finish });
  }

  if (doc.classList.contains("intro-on")) {
    if (reduced) doc.classList.remove("intro-on");
    else {
      try { sessionStorage.setItem("iris-intro", "1"); } catch (e) {}
      intro();
    }
  }
  var replay = document.querySelector("[data-replay]");
  if (replay) replay.addEventListener("click", function () {
    if (reduced) return;
    window.scrollTo(0, 0);
    setTimeout(intro, 60);
  });

  // ---------- Iris delivers ----------

  var demo = document.querySelector(".demo");
  if (demo) (function () {
    var canvas = demo.querySelector("canvas");
    var macs = demo.querySelectorAll(".mac");
    var threads = demo.querySelectorAll(".thread");
    var script = [
      [0, "Are you at the hackathon?"], [1, "Table 12, by the windows"], [0, "Bringing you a coffee"],
      [1, "Iris got here before you did"], [0, "She always does"], [1, "Oat milk please"]
    ];
    var PR = ["#f07a93", "#f2a93b", "#8cc45a", "#3fbfc4", "#6f9cf2", "#9a7cf0"];
    var step = 0, flight = null, visible = false, timer = null;

    function add(thread, text, mine) {
      var b = document.createElement("div");
      b.className = "bubble " + (mine ? "me" : "them");
      b.textContent = text;
      thread.appendChild(b);
      var all = thread.querySelectorAll(".bubble");
      for (var i = 0; i < all.length - 4; i++) all[i].remove();
      return b;
    }

    function fit(w, h) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); return c;
    }
    function quad(a, k, b, t) { var v = 1 - t; return [v * v * a[0] + 2 * v * t * k[0] + t * t * b[0], v * v * a[1] + 2 * v * t * k[1] + t * t * b[1]]; }
    function tan(a, k, b, t) {
      var dx = 2 * (1 - t) * (k[0] - a[0]) + 2 * t * (b[0] - k[0]), dy = 2 * (1 - t) * (k[1] - a[1]) + 2 * t * (b[1] - k[1]);
      var l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l];
    }

    function wing(c, beat, reach) {
      var tip = [-15 * reach, -15 - beat * 6], last;
      c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(-3, -17 - beat * 4, tip[0], tip[1]); last = tip;
      for (var i = 1; i <= 3; i++) {
        var f = i / 3, nx = tip[0] * (1 - f) + 0.5 * f, ny = tip[1] * (1 - f) - 1.5 * f + 12 * (1 - f) * f;
        c.quadraticCurveTo((last[0] + nx) / 2 - 1.5, (last[1] + ny) / 2 + 3.2, nx, ny); last = [nx, ny];
      }
      c.closePath();
    }
    function prism(c) { var g = c.createLinearGradient(-15, -21, 0, -2); PR.forEach(function (p, i) { g.addColorStop(i / 5, p); }); return g; }

    function iris(c, x, y, right, tilt, time, carry, sc, alpha) {
      var robe = "#7b63e6";
      c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(right ? 1 : -1, 1); c.rotate(tilt); c.scale(sc, sc);
      c.save(); c.globalAlpha = alpha * 0.5; wing(c, Math.sin(time * 17 - 0.6), 0.8); c.fillStyle = prism(c); c.fill(); c.restore();
      var sway = Math.sin(time * 9) * 1.2;
      c.beginPath(); c.moveTo(-1.5, -3.5); c.lineTo(2.5, -3.5); c.quadraticCurveTo(4.5, 2, 2, 7); c.quadraticCurveTo(-5, 10, -15, 7 + sway); c.quadraticCurveTo(-6, 1, -1.5, -3.5); c.closePath();
      c.fillStyle = robe; c.fill();
      wing(c, Math.sin(time * 17), 1); c.fillStyle = prism(c); c.fill();
      c.fillStyle = "#7a4a28"; c.beginPath(); c.arc(-0.8, -8.6, 1.8, 0, 7); c.fill();
      c.fillStyle = "#f0c27e"; c.beginPath(); c.arc(1.9, -7.5, 2.5, 0, 7); c.fill();
      c.beginPath(); c.moveTo(2, -2.5); c.quadraticCurveTo(5, -1, 8.5, -3); c.strokeStyle = "#f0c27e"; c.lineWidth = 1.4; c.lineCap = "round"; c.stroke();
      if (carry) {
        c.fillStyle = "#fff"; c.fillRect(7.5, -6.5, 8, 5.6); c.strokeStyle = robe; c.lineWidth = 0.7; c.strokeRect(7.5, -6.5, 8, 5.6);
        c.beginPath(); c.moveTo(8.1, -5.9); c.lineTo(11.5, -3.3); c.lineTo(14.9, -5.9); c.lineWidth = 0.6; c.stroke();
      }
      c.restore();
    }

    // A matte rainbow: six flat bands, tapered at both feet.
    function rainbow(c, a, k, b, end, alpha, scale) {
      var n = Math.max(2, Math.floor(60 * end)), spacing = 3.2 * scale, width = 3.4 * scale;
      c.save(); c.globalAlpha = alpha; c.lineCap = "round"; c.lineJoin = "round";
      PR.forEach(function (col, i) {
        var off = (2.5 - i) * spacing;
        c.beginPath();
        for (var j = 0; j <= n; j++) {
          var t = j / n * end, p = quad(a, k, b, t), d = tan(a, k, b, t);
          var w = Math.sqrt(Math.max(0, Math.sin(Math.PI * t))) * Math.min(1, (end - t) / 0.06 + 0.25);
          var x = p[0] + d[1] * off * w, y = p[1] - d[0] * off * w;
          if (j) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.strokeStyle = col; c.lineWidth = width; c.stroke();
      });
      c.restore();
      return [quad(a, k, b, end), tan(a, k, b, end)];
    }

    function burst(c, p, age) {
      var q = clamp(age / 0.5, 0, 1);
      for (var i = 0; i < 10; i++) {
        var ang = i / 10 * Math.PI * 2, r = 5 + 22 * (1 - Math.pow(1 - q, 3));
        c.globalAlpha = 1 - q; c.fillStyle = PR[i % 6];
        c.beginPath(); c.arc(p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r, 2.6 * (1 - q) + 0.4, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }

    function rel(el) {
      var a = el.getBoundingClientRect(), b = demo.getBoundingClientRect();
      return { l: a.left - b.left, t: a.top - b.top, r: a.right - b.left, b: a.bottom - b.top };
    }

    function send() {
      var line = script[step % script.length]; step++;
      var from = line[0], to = 1 - from;
      var sent = add(threads[from], line[1], true);
      if (reduced) { add(threads[to], line[1], false); return; }
      // From the sender's window edge to the receiver's, across the gap.
      var sr = rel(sent), fm = rel(macs[from]), tm = rel(macs[to]), tt = rel(threads[to]);
      var y0 = (sr.t + sr.b) / 2, y1 = tt.b - 24;
      var a = [from === 0 ? fm.r : fm.l, y0], b = [to === 1 ? tm.l : tm.r, y1];
      var d = Math.abs(b[0] - a[0]);
      var k = [(a[0] + b[0]) / 2, Math.min(y0, y1) - Math.max(36, d * 0.7)];
      flight = { a: a, b: b, k: k, start: performance.now(), text: line[1], to: to, arrived: false, right: b[0] > a[0] };
    }

    function frame(now) {
      if (!visible) return;
      var W = demo.clientWidth, H = demo.clientHeight, c = fit(W, H);
      c.clearRect(0, 0, W, H);
      if (flight) {
        var f = flight, age = (now - f.start) / 1000, fly = 1.1, sc = W < 640 ? 0.7 : 1;
        var end = easeInOut(clamp(age / fly, 0, 1));
        var fade = 1 - clamp((age - fly - 0.3) / 0.6, 0, 1);
        var tip = rainbow(c, f.a, f.k, f.b, end, fade, sc);
        if (age >= fly && !f.arrived) { f.arrived = true; add(threads[f.to], f.text, false); }
        if (!f.arrived) {
          var tilt = clamp(Math.atan2(tip[1][1], Math.abs(tip[1][0])) * 0.6, -0.45, 0.45);
          iris(c, tip[0][0], tip[0][1] - 9 * sc, f.right, tilt, age, true, 1.7 * sc, 1);
        } else {
          var away = age - fly;
          burst(c, f.b, away);
          iris(c, f.b[0], f.b[1] - 9 * sc - 90 * away * away - 14 * away, f.right, -0.3, age, false, 1.7 * sc, 1 - clamp(away / 0.8, 0, 1));
        }
        if (fade <= 0) flight = null;
      }
      requestAnimationFrame(frame);
    }

    function start() {
      if (visible || doc.classList.contains("intro-on")) return;
      visible = true; requestAnimationFrame(frame); send(); timer = setInterval(send, 2800);
    }
    function pause() { visible = false; clearInterval(timer); }

    var inView = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { inView = e.isIntersecting; if (inView) start(); else pause(); });
      }, { threshold: 0.3 }).observe(demo);
      new MutationObserver(function () { if (inView && !doc.classList.contains("intro-on")) setTimeout(start, 400); })
        .observe(doc, { attributes: true, attributeFilter: ["class"] });
    } else start();
    document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); else if (inView) start(); });
  })();

  // ---------- Tabs, copy, docs contents ----------

  document.querySelectorAll("[role=tablist]").forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[role=tab]"));
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); }
      });
    });
  });

  document.querySelectorAll(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.parentNode.querySelector("code").textContent.replace(/^\$ /, "");
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = "Copied"; btn.classList.add("done");
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1600);
      }, function () {});
    });
  });

  var toc = document.querySelector(".toc");
  if (toc && "IntersectionObserver" in window) {
    var links = {};
    toc.querySelectorAll("a[href^='#']").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) Object.keys(links).forEach(function (k) { links[k].classList.toggle("on", k === e.target.id); });
      });
    }, { rootMargin: "-15% 0px -75% 0px" });
    document.querySelectorAll(".prose h2[id]").forEach(function (h) { spy.observe(h); });
  }
})();
