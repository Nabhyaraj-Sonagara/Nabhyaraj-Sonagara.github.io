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

  // ---------- The mark in liquid glass ----------
  // Three frosted bands and a glass bead. Each band is a box that blurs
  // whatever is behind it, cut to the band's shape with a clip path, with
  // a soft tint and light catching its edges. The same drawing serves the
  // intro (fixed, full screen) and the mark in the hero (resting).

  var BANDS = [[52, "240,122,147"], [34, "242,169,59"], [16, "63,191,196"]];
  var SVGNS = "http://www.w3.org/2000/svg";

  function ringPath(cx, cy, r, w, a1, cap, ox, oy) {
    var ro = r + w / 2, ri = Math.max(0.5, r - w / 2), A = Math.PI;
    function pt(rad, a) { return (cx + Math.cos(a) * rad - ox).toFixed(2) + " " + (cy + Math.sin(a) * rad - oy).toFixed(2); }
    var d = "M" + pt(ro, A) + " A" + ro.toFixed(2) + " " + ro.toFixed(2) + " 0 0 1 " + pt(ro, a1);
    if (cap) d += " A" + (w / 2).toFixed(2) + " " + (w / 2).toFixed(2) + " 0 0 1 " + pt(ri, a1);
    else d += " L" + pt(ri, a1);
    d += " A" + ri.toFixed(2) + " " + ri.toFixed(2) + " 0 0 0 " + pt(ri, A) + " Z";
    return d;
  }
  function arcD(cx, cy, r, a0, a1) {
    if (a1 - a0 < 0.002 || r <= 0) return "";
    function pt(a) { return (cx + Math.cos(a) * r).toFixed(2) + " " + (cy + Math.sin(a) * r).toFixed(2); }
    return "M" + pt(a0) + " A" + r.toFixed(2) + " " + r.toFixed(2) + " 0 0 1 " + pt(a1);
  }

  function GlassArch(host, fixed) {
    this.host = host;
    this.fixed = fixed;
    var self = this;
    this.bands = BANDS.map(function () {
      var el = document.createElement("div");
      el.className = "gband";
      el.setAttribute("aria-hidden", "true");
      host.appendChild(el);
      return el;
    });
    this.svg = document.createElementNS(SVGNS, "svg");
    this.svg.setAttribute("class", "grims");
    this.svg.setAttribute("aria-hidden", "true");
    this.rims = BANDS.map(function () {
      var g = document.createElementNS(SVGNS, "g");
      ["outer", "inner", "sheen"].forEach(function (k) {
        var p = document.createElementNS(SVGNS, "path"); p.setAttribute("class", k); p.setAttribute("fill", "none"); g.appendChild(p);
      });
      self.svg.appendChild(g);
      return g;
    });
    host.appendChild(this.svg);
    this.dot = document.createElement("div");
    this.dot.className = "gdot";
    this.dot.setAttribute("aria-hidden", "true");
    host.appendChild(this.dot);
  }
  // cx, cy: the rainbow's foot; u: px per mark unit (the mark is 128 units);
  // sweep: how far each band has formed (0..1); dot: the bead's scale.
  GlassArch.prototype.render = function (cx, cy, u, sweep, dot) {
    var self = this, w = 14 * u;
    var blur = Math.max(3, Math.min(16, w * 0.12));
    this.bands.forEach(function (el, i) {
      var r = BANDS[i][0] * u, rgb = BANDS[i][1], p = sweep ? sweep[i] : 1;
      if (p <= 0.001) { el.style.display = "none"; self.rims[i].style.display = "none"; return; }
      el.style.display = ""; self.rims[i].style.display = "";
      var a1 = Math.PI + Math.PI * p, cap = p < 1;
      var ro = r + w / 2, left = cx - ro - 2, top = cy - ro - 2;
      el.style.left = left + "px"; el.style.top = top + "px";
      el.style.width = (2 * ro + 4) + "px"; el.style.height = (ro + w / 2 + 4) + "px";
      el.style.clipPath = "path('" + ringPath(cx, cy, r, w, a1, cap, left, top) + "')";
      var fx = (cx - left).toFixed(1) + "px " + (cy - top).toFixed(1) + "px";
      el.style.background = "radial-gradient(circle at " + fx + ", rgba(" + rgb + ",0.72) " + (r - w / 2).toFixed(1) + "px, rgba(" + rgb + ",0.44) " + r.toFixed(1) + "px, rgba(" + rgb + ",0.68) " + (r + w / 2).toFixed(1) + "px)";
      var f = "blur(" + blur.toFixed(1) + "px) saturate(170%)";
      el.style.webkitBackdropFilter = f; el.style.backdropFilter = f;
      var g = self.rims[i].childNodes, edge = Math.max(0.8, w * 0.035);
      var end = cap ? a1 : 2 * Math.PI;
      g[0].setAttribute("d", arcD(cx, cy, ro - edge / 2, Math.PI, end)); g[0].setAttribute("stroke-width", edge);
      g[1].setAttribute("d", arcD(cx, cy, r - w / 2 + edge / 2, Math.PI, end)); g[1].setAttribute("stroke-width", edge * 0.8);
      var s0 = Math.PI + 0.12 * Math.PI * p, s1 = Math.PI + Math.min(0.5, p * 0.5) * Math.PI;
      g[2].setAttribute("d", arcD(cx, cy, r + w * 0.24, s0, s1)); g[2].setAttribute("stroke-width", Math.max(1, w * 0.07));
    });
    var d = 14 * u * (dot == null ? 1 : Math.max(0, dot));
    this.dot.style.display = d > 0.5 ? "" : "none";
    this.dot.style.width = this.dot.style.height = d + "px";
    this.dot.style.left = (cx - d / 2) + "px"; this.dot.style.top = (cy - d / 2) + "px";
  };
  GlassArch.prototype.remove = function () {
    this.bands.forEach(function (b) { b.remove(); }); this.svg.remove(); this.dot.remove();
  };

  var hero = document.querySelector(".hero-mark");
  var heroArch = null;
  function drawHero() {
    if (!heroArch) return;
    var s = hero.clientWidth, u = s / 128;
    heroArch.svg.setAttribute("viewBox", "0 0 " + s + " " + s);
    heroArch.render(64 * u, 100 * u, u, null, 1);
  }
  if (hero) {
    var flat = hero.querySelector("svg.mark");
    if (flat) flat.style.display = "none";
    heroArch = new GlassArch(hero, false);
    drawHero();
    window.addEventListener("resize", drawHero);
    var jiggle = function () {
      if (reduced) return;
      hero.classList.remove("boing"); void hero.offsetWidth; hero.classList.add("boing");
    };
    hero.addEventListener("click", jiggle);
    hero.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jiggle(); } });
  }

  // ---------- Intro: the rainbow forms across the screen, then zooms out ----------

  function intro() {
    if (!hero) { doc.classList.remove("intro-on"); return; }
    window.__irisIntro = true;
    doc.classList.add("intro-on");
    window.scrollTo(0, 0);
    var layer = document.createElement("div");
    layer.className = "intro-layer";
    document.body.appendChild(layer);
    var arch = new GlassArch(layer, true);
    var zoom = new Spring(95, 15), pop = new Spring(260, 13);
    var t = 0, last = performance.now(), finished = false, zooming = false, popping = false;

    function finish() {
      if (finished) return;
      finished = true;
      doc.classList.remove("intro-on");
      drawHero();
      layer.remove();
      window.removeEventListener("keydown", finish);
      window.removeEventListener("pointerdown", finish);
    }
    window.addEventListener("keydown", finish);
    window.addEventListener("pointerdown", finish);

    function frame(now) {
      if (finished) return;
      var dt = Math.min(0.04, (now - last) / 1000); last = now; t += dt;
      var W = window.innerWidth, H = window.innerHeight;
      arch.svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var r = hero.getBoundingClientRect(), u1 = r.width / 128;
      var fx1 = r.left + 64 * u1, fy1 = r.top + 100 * u1;
      // Across the screen: the outer band nearly touches both edges.
      var fy0 = H * 0.9;
      var outer0 = Math.min(W * 0.45, (fy0 - 24) / 1.14);
      var u0 = outer0 / 52;
      var sweep = BANDS.map(function (_, i) { return easeInOut(clamp((t - 0.16 * i) / 1.05, 0, 1)); });
      if (!zooming && t > 1.45) { zooming = true; zoom.v = 0; }
      if (zooming) zoom.step(dt, 1);
      if (!popping && zooming && zoom.x > 0.8) { popping = true; }
      if (popping) pop.step(dt, 1);
      var z = zoom.x;
      var u = u0 * Math.pow(u1 / u0, z);
      var cx = W / 2 + (fx1 - W / 2) * z, cy = fy0 + (fy1 - fy0) * z;
      arch.render(cx, cy, u, sweep, pop.x);
      if (popping && t > 1.45 + 1.1 && Math.abs(zoom.x - 1) < 0.002 && Math.abs(pop.x - 1) < 0.01) { finish(); return; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (doc.classList.contains("intro-on")) {
    if (reduced) doc.classList.remove("intro-on");
    else {
      try { sessionStorage.setItem("iris-intro", "1"); } catch (e) {}
      intro();
    }
  }
  var replay = document.querySelector("[data-replay]");
  if (replay) replay.addEventListener("click", function (e) {
    if (reduced) return;
    e.stopPropagation();
    window.scrollTo(0, 0);
    setTimeout(intro, 80);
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
