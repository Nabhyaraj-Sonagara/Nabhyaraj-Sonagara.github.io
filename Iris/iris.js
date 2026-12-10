/* Iris site: the glass rainbow (intro and hero mark), the "Iris delivers"
   demo, and the small pieces of glass behaviour. No dependencies. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  doc.classList.remove("no-js");

  // ---------- Colour ----------

  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function tone(hex, amount, alpha) {
    // amount > 0 mixes toward white, < 0 toward black.
    var c = rgb(hex), t = amount > 0 ? 255 : 0, a = Math.abs(amount);
    return "rgba(" + c.map(function (v) { return Math.round(v + (t - v) * a); }).join(",") + "," + (alpha == null ? 1 : alpha) + ")";
  }

  var MARK = { bands: [[52, "#f07a93"], [34, "#f2a93b"], [16, "#3fbfc4"]], width: 14, foot: [64, 100], dot: 7, dotColor: "#5a3fd6" };

  // ---------- Springs ----------

  function Spring(x, k, c) { this.x = x; this.v = 0; this.to = x; this.k = k; this.c = c; }
  Spring.prototype.step = function (dt) {
    var n = Math.ceil(dt / (1 / 240)), h = dt / n;
    for (var i = 0; i < n; i++) {
      this.v += (-this.k * (this.x - this.to) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  };
  Spring.prototype.still = function () { return Math.abs(this.x - this.to) < 0.0008 && Math.abs(this.v) < 0.004; };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // ---------- Drawing liquid glass ----------

  function arcPath(ctx, cx, cy, r, a0, a1, amp, phase) {
    var span = a1 - a0;
    var n = Math.max(6, Math.min(140, Math.ceil(Math.abs(span) * r / 5)));
    ctx.beginPath();
    for (var i = 0; i <= n; i++) {
      var th = a0 + span * (i / n);
      // The wobble is pinned at both feet so the band stays planted.
      var pin = Math.sin((th - Math.PI) );
      var rr = r + amp * Math.sin(3 * th + phase) * Math.abs(pin);
      var x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
  }

  // One band of glass: shadow, a tube-shaded body, caustic, highlight, rims.
  function band(ctx, cx, cy, r, w, a0, a1, hex, amp, phase, cap, dark) {
    if (a1 - a0 < 0.004 || r <= 0 || w <= 0) return;
    ctx.lineCap = cap;
    ctx.lineJoin = "round";

    ctx.save();
    ctx.beginPath(); ctx.rect(-1e5, -1e5, 2e5, 1e5 + cy + w * 0.05); ctx.clip();
    ctx.translate(0, w * 0.16);
    arcPath(ctx, cx, cy, r, a0, a1, amp, phase);
    ctx.strokeStyle = dark ? "rgba(0,0,0,0.35)" : "rgba(60,36,150,0.13)";
    ctx.lineWidth = w * 1.04;
    ctx.stroke();
    ctx.restore();

    var inner = Math.max(0.1, r - w / 2), outer = r + w / 2;
    var g = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    g.addColorStop(0, tone(hex, -0.22, 0.96));
    g.addColorStop(0.22, tone(hex, 0, 0.88));
    g.addColorStop(0.62, tone(hex, 0.38, 0.74));
    g.addColorStop(0.86, tone(hex, 0.05, 0.9));
    g.addColorStop(1, tone(hex, -0.16, 0.97));
    arcPath(ctx, cx, cy, r, a0, a1, amp, phase);
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.stroke();

    // Light bent through the glass collects along the inner edge.
    arcPath(ctx, cx, cy, r - w * 0.3, a0, a1, amp, phase);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = w * 0.09;
    ctx.stroke();

    // The specular streak, upper left, like light from a window.
    var s0 = a0 + (a1 - a0) * 0.1, s1 = a0 + (a1 - a0) * Math.min(0.55, 1);
    if (s1 > s0) {
      ctx.lineCap = "round";
      arcPath(ctx, cx, cy, r + w * 0.2, s0, s1, amp, phase);
      ctx.strokeStyle = "rgba(255,255,255,0.62)";
      ctx.lineWidth = w * 0.15;
      ctx.stroke();
      ctx.lineCap = cap;
    }

    ctx.lineWidth = Math.max(0.8, w * 0.035);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    arcPath(ctx, cx, cy, outer - ctx.lineWidth / 2, a0, a1, amp, phase);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    arcPath(ctx, cx, cy, inner + ctx.lineWidth / 2, a0, a1, amp, phase);
    ctx.stroke();
  }

  function glassDot(ctx, x, y, d, squash, hex) {
    if (d <= 0) return;
    var rx = d * (1 + squash), ry = d * (1 - squash * 0.8);
    var cy = y + (d - ry); // stays sitting on the same floor while squashed
    ctx.save();
    ctx.fillStyle = "rgba(60,36,150,0.18)";
    ctx.beginPath(); ctx.ellipse(x, y + d * 1.05, rx * 0.9, d * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    var g = ctx.createRadialGradient(x - rx * 0.35, cy - ry * 0.4, d * 0.1, x, cy, Math.max(rx, ry));
    g.addColorStop(0, tone(hex, 0.55, 1));
    g.addColorStop(0.45, tone(hex, 0.05, 0.95));
    g.addColorStop(1, tone(hex, -0.3, 1));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.ellipse(x - rx * 0.3, cy - ry * 0.45, rx * 0.32, ry * 0.18, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function isDark() { return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches; }

  function fitCanvas(canvas, w, h) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  // ---------- The mark as a rubber object ----------
  // Each band has a spring x (1 = at rest). Radius and width follow
  // rest * exp(stretch * (1 - x)), so the spring can overshoot without
  // the band ever turning inside out.

  function Jelly() {
    this.bands = MARK.bands.map(function (b, i) { return { s: new Spring(1, 120 + i * 18, 11), r: b[0], hex: b[1] }; });
    this.dot = { y: 0, vy: 0, falling: false, squash: new Spring(0, 320, 13) };
    this.ripples = [];
    this.t = 0;
  }
  Jelly.prototype.kick = function (amount) {
    this.bands.forEach(function (b, i) { b.s.v += amount * (1 + i * 0.35); });
  };
  Jelly.prototype.hop = function (height) {
    this.dot.falling = true;
    this.dot.vy = -Math.sqrt(2 * 2600 * height);
  };
  Jelly.prototype.step = function (dt, unit, onLand) {
    this.t += dt;
    this.bands.forEach(function (b) { b.s.step(dt); });
    var d = this.dot;
    if (d.falling) {
      d.vy += 2600 * dt;
      d.y += d.vy * dt / unit;
      if (d.y >= 0) {
        d.y = 0;
        var impact = d.vy;
        d.squash.v += Math.min(12, impact / 120);
        if (onLand) onLand(impact);
        if (impact < 160) { d.falling = false; d.vy = 0; }
        else d.vy = -impact * 0.42;
      }
    }
    d.squash.step(dt);
    for (var i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age > 0.9) this.ripples.splice(i, 1);
    }
  };
  Jelly.prototype.still = function () {
    return !this.dot.falling && this.dot.squash.still() && !this.ripples.length && this.bands.every(function (b) { return b.s.still(); });
  };
  Jelly.prototype.draw = function (ctx, fx, fy, unit, stretch, dark, sweep) {
    var self = this;
    // Outermost first so the inner bands sit on top.
    this.bands.forEach(function (b, i) {
      var x = b.s.x, k = stretch || 0.6;
      var grow = Math.exp(k * (1 - x));
      var r = b.r * unit * grow;
      // Squash and stretch: thinner while flying inward, fatter on the rebound.
      var w = MARK.width * unit * Math.exp(k * 0.92 * (1 - x)) * (1 - 0.2 * Math.tanh(b.s.v * 0.35));
      var amp = Math.min(w * 0.55, r * 0.22) * Math.tanh(b.s.v * 0.25);
      var end = sweep ? Math.PI + Math.PI * sweep[i] : 2 * Math.PI;
      band(ctx, fx, fy, r, w, Math.PI, end, b.hex, amp, self.t * 13 + i * 1.7, sweep && sweep[i] < 1 ? "round" : "butt", dark);
      if (sweep && sweep[i] > 0 && sweep[i] < 1) {
        var hx = fx + Math.cos(end) * r, hy = fy + Math.sin(end) * r;
        var glint = ctx.createRadialGradient(hx, hy, 0, hx, hy, w * 0.7);
        glint.addColorStop(0, "rgba(255,255,255,0.65)");
        glint.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glint;
        ctx.beginPath(); ctx.arc(hx, hy, w * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    });
    this.ripples.forEach(function (rp) {
      var p = rp.age / 0.9, rr = (MARK.dot + 70 * (1 - Math.pow(1 - p, 3))) * unit;
      ctx.beginPath();
      ctx.ellipse(fx, fy + MARK.dot * unit * 0.6, rr, rr * 0.28, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255," + (0.7 * (1 - p)) + ")";
      ctx.lineWidth = 3 * unit * (1 - p) + 0.5;
      ctx.stroke();
      ctx.strokeStyle = tone(MARK.dotColor, 0.3, 0.35 * (1 - p));
      ctx.lineWidth = 1.2 * unit * (1 - p) + 0.3;
      ctx.stroke();
    });
    if (this.dot.y > -1e6) glassDot(ctx, fx, fy + this.dot.y * unit, MARK.dot * unit, this.dot.squash.x * 0.3, MARK.dotColor);
  };

  // ---------- Hero mark ----------

  var hero = document.querySelector(".hero-mark");
  var heroJelly = null, heroDraw = null;

  if (hero) {
    var hc = document.createElement("canvas");
    hc.setAttribute("aria-hidden", "true");
    heroJelly = new Jelly();
    var running = false, last = 0;
    heroDraw = function () {
      var size = hero.clientWidth;
      if (!size) return;
      var ctx = fitCanvas(hc, size, size);
      ctx.clearRect(0, 0, size, size);
      var u = size / 128;
      heroJelly.draw(ctx, MARK.foot[0] * u, MARK.foot[1] * u, u, 0.6, isDark());
    };
    var loop = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var u = hero.clientWidth / 128;
      heroJelly.step(dt, u, function (impact) {
        heroJelly.kick(-impact / 260);
        heroJelly.ripples.push({ age: 0 });
      });
      heroDraw();
      if (heroJelly.still()) { running = false; return; }
      requestAnimationFrame(loop);
    };
    var wake = function () { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
    var img = hero.querySelector("img");
    if (img) img.remove();
    hero.appendChild(hc);
    heroDraw();
    window.addEventListener("resize", heroDraw);
    if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", heroDraw);
    var poke = function () {
      if (reduced) return;
      heroJelly.kick(1.6 + Math.random() * 0.8);
      heroJelly.hop(28 + Math.random() * 22);
      wake();
    };
    hero.addEventListener("pointerdown", poke);
    hero.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poke(); } });
    hero.addEventListener("pointerenter", function () { if (!reduced) { heroJelly.kick(0.7); wake(); } });
  }

  // ---------- Intro: the rainbow sweeps the screen, then snaps into the mark ----------

  function playIntro(done) {
    var el = document.createElement("div");
    el.className = "intro";
    el.setAttribute("aria-hidden", "true");
    var canvas = document.createElement("canvas");
    var skip = document.createElement("button");
    skip.className = "skip-intro glass jelly";
    skip.type = "button";
    skip.textContent = "Skip";
    skip.tabIndex = -1;
    el.appendChild(canvas); el.appendChild(skip);
    document.body.appendChild(el);
    doc.classList.add("intro-on");
    if (hero) hero.classList.add("waiting");

    var jelly = new Jelly();
    jelly.bands.forEach(function (b, i) { b.s.x = 0; b.s.to = 0; b.s.k = 64 + i * 14; b.s.c = 7.5; });
    jelly.dot.y = -1e7; // not yet in play
    var t = 0, last = performance.now(), ending = false, finished = false, dotStarted = false;
    var collapse = [false, false, false];

    function target() {
      var r = hero ? hero.getBoundingClientRect() : null;
      var W = window.innerWidth, H = window.innerHeight;
      if (!r || !r.width || r.bottom < 0 || r.top > H) {
        var s = Math.min(W, H) * 0.32;
        return { x: W / 2 - s / 2, y: H / 2 - s / 2, size: s };
      }
      return { x: r.left, y: r.top, size: r.width };
    }

    function finish(fast) {
      if (finished) return;
      finished = true;
      el.classList.add("leaving");
      doc.classList.remove("intro-on");
      setTimeout(function () {
        if (hero) { hero.classList.remove("waiting"); if (heroDraw) heroDraw(); }
        el.style.transition = "opacity 0.35s";
        el.style.opacity = "0";
        setTimeout(function () { el.remove(); if (done) done(); }, 360);
      }, fast ? 150 : 650);
    }

    function stop() { if (!ending) { ending = true; finish(true); } }
    el.addEventListener("click", stop);
    skip.addEventListener("click", function (e) { e.stopPropagation(); stop(); });
    window.addEventListener("keydown", function k(e) { window.removeEventListener("keydown", k); stop(); });

    function frame(now) {
      if (finished && el.style.opacity === "0") return;
      var dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      var W = window.innerWidth, H = window.innerHeight;
      var ctx = fitCanvas(canvas, W, H);
      ctx.clearRect(0, 0, W, H);

      var tg = target(), u = tg.size / 128;
      var fx = tg.x + MARK.foot[0] * u, fy = tg.y + MARK.foot[1] * u;
      // The big rainbow: wide enough to cross the whole screen.
      var bigOuter = Math.max(W * 0.56, H * 0.62);
      var stretch = Math.log(bigOuter / (MARK.bands[0][0] * u));
      var bigFootY = H * 1.04;

      var sweep = jelly.bands.map(function (b, i) { return easeInOut(clamp((t - 0.13 * i) / 0.8, 0, 1)); });
      jelly.bands.forEach(function (b, i) {
        if (!collapse[i] && t > 0.98) { collapse[i] = true; b.s.to = 1; }
      });
      jelly.step(dt, u, function (impact) {
        jelly.kick(-impact / 520);
        jelly.ripples.push({ age: 0 });
      });

      // The foot follows the outer band's progress so all three move as one jelly.
      var m = clamp(jelly.bands[0].s.x, -0.2, 1.3);
      var footX = W / 2 + (fx - W / 2) * m;
      var footY = bigFootY + (fy - bigFootY) * m;

      if (!dotStarted && t > 1.75) {
        dotStarted = true;
        jelly.dot.y = -(fy + 40) / u;
        jelly.dot.vy = 0;
        jelly.dot.falling = true;
      }
      jelly.draw(ctx, footX, footY, u, stretch, isDark(), sweep.some(function (s) { return s < 1; }) ? sweep : null);

      if (!ending && dotStarted && !jelly.dot.falling && t > 2.6) { ending = true; finish(false); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  var wantIntro = doc.classList.contains("intro-on");
  if (wantIntro) {
    if (reduced) { doc.classList.remove("intro-on"); }
    else {
      try { sessionStorage.setItem("iris-intro", "1"); } catch (e) {}
      window.scrollTo(0, 0);
      playIntro();
    }
  }

  var replay = document.querySelector("[data-replay]");
  if (replay) replay.addEventListener("click", function () {
    if (reduced) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    playIntro();
  });

  // ---------- Iris delivers (demo) ----------

  var demo = document.querySelector(".demo");
  if (demo) (function () {
    var canvas = demo.querySelector("canvas");
    var threads = demo.querySelectorAll(".thread");
    var script = [
      [0, "Are you at the hackathon?"],
      [1, "Table 12, by the windows"],
      [0, "Bringing you a coffee"],
      [1, "Iris got here before you did"],
      [0, "She always does"],
      [1, "Oat milk please"]
    ];
    var PR = ["#ff8fa6", "#ffbf5e", "#a7dd74", "#62d6da", "#8eb2ff", "#b39bff"];
    var step = 0, flight = null, visible = false, timer = null;

    function add(thread, text, mine) {
      var b = document.createElement("div");
      b.className = "bubble " + (mine ? "me" : "them");
      b.textContent = text;
      thread.appendChild(b);
      var bubbles = thread.querySelectorAll(".bubble:not(.out)");
      if (bubbles.length > 4) {
        var old = bubbles[0];
        old.classList.add("out");
        setTimeout(function () { old.remove(); }, 400);
      }
      return b;
    }

    function quad(a, c, b, t) { var v = 1 - t; return [v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1]]; }
    function tan(a, c, b, t) {
      var dx = 2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), dy = 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
      var l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l];
    }

    function wing(c, beat, reach) {
      var tip = [-15 * reach, -15 - beat * 6];
      c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(-3, -17 - beat * 4, tip[0], tip[1]);
      var last = tip;
      for (var i = 1; i <= 3; i++) {
        var f = i / 3, nx = tip[0] * (1 - f) + 0.5 * f, ny = tip[1] * (1 - f) - 1.5 * f + 2 * (1 - f) * f * 6;
        c.quadraticCurveTo((last[0] + nx) / 2 - 1.5, (last[1] + ny) / 2 + 3.2, nx, ny); last = [nx, ny];
      }
      c.closePath();
    }
    function prism(c) { var g = c.createLinearGradient(-15, -21, 0, -2); PR.forEach(function (p, i) { g.addColorStop(i / 5, p); }); return g; }

    // The winged messenger, drawn about 34 px tall.
    function iris(c, x, y, right, tilt, time, carry, sc, alpha) {
      var robe = "#9d86ff";
      c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(right ? 1 : -1, 1); c.rotate(tilt); c.scale(sc, sc);
      var halo = c.createRadialGradient(0, -2, 0, 0, -2, 16);
      halo.addColorStop(0, "rgba(255,255,255,0.55)"); halo.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = halo; c.beginPath(); c.arc(0, -2, 16, 0, Math.PI * 2); c.fill();
      c.save(); c.globalAlpha = alpha * 0.55; wing(c, Math.sin(time * 17 - 0.6), 0.8); c.fillStyle = prism(c); c.fill(); c.restore();
      var sway = Math.sin(time * 9) * 1.2;
      c.beginPath(); c.moveTo(-1.5, -3.5); c.lineTo(2.5, -3.5); c.quadraticCurveTo(4.5, 2, 2, 7); c.quadraticCurveTo(-5, 10, -15, 7 + sway); c.quadraticCurveTo(-6, 1, -1.5, -3.5); c.closePath();
      var g = c.createLinearGradient(0, -4, -10, 12); g.addColorStop(0, robe); g.addColorStop(1, "rgba(157,134,255,.55)");
      c.fillStyle = g; c.fill(); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 0.6; c.stroke();
      wing(c, Math.sin(time * 17), 1); c.fillStyle = prism(c); c.fill(); c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 0.5; c.stroke();
      c.fillStyle = "rgba(120,70,30,.85)"; c.beginPath(); c.ellipse(-0.8, -8.6, 1.8, 1.8, 0, 0, 7); c.fill();
      c.fillStyle = "#f5cc85"; c.beginPath(); c.ellipse(1.9, -7.5, 2.5, 2.5, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(2, -2.5); c.quadraticCurveTo(5, -1, 8.5, -3); c.strokeStyle = "#f5cc85"; c.lineWidth = 1.4; c.lineCap = "round"; c.stroke();
      if (carry) {
        c.fillStyle = "#fff"; c.fillRect(7.5, -6.5, 8, 5.6); c.strokeStyle = robe; c.lineWidth = 0.7; c.strokeRect(7.5, -6.5, 8, 5.6);
        c.beginPath(); c.moveTo(8.1, -5.9); c.lineTo(11.5, -3.3); c.lineTo(14.9, -5.9); c.lineWidth = 0.6; c.stroke();
      }
      c.restore();
    }

    function rainbow(c, a, b, end, alpha, scale) {
      var d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var ctl = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - d * 0.62];
      var n = Math.max(2, Math.floor(70 * end));
      var spacing = 3.4 * scale, width = 4 * scale;
      c.save(); c.globalAlpha = alpha; c.lineCap = "round"; c.lineJoin = "round";
      // A soft glass glow under the bands.
      c.beginPath();
      for (var k = 0; k <= n; k++) { var p0 = quad(a, ctl, b, k / n * end); if (k) c.lineTo(p0[0], p0[1]); else c.moveTo(p0[0], p0[1]); }
      c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = spacing * 7.5; c.stroke();
      PR.forEach(function (col, i) {
        var off = (2.5 - i) * spacing;
        c.beginPath();
        for (var k = 0; k <= n; k++) {
          var t = k / n * end, p = quad(a, ctl, b, t), dd = tan(a, ctl, b, t);
          var w = Math.sqrt(Math.max(0, Math.sin(Math.PI * t))) * Math.min(1, (end - t) / 0.06 + 0.25);
          var x = p[0] + dd[1] * off * w, y = p[1] - dd[0] * off * w;
          if (k) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.strokeStyle = col; c.lineWidth = width; c.stroke();
      });
      c.restore();
      return [quad(a, ctl, b, end), tan(a, ctl, b, end)];
    }

    function burst(c, p, age) {
      var q = clamp(age / 0.55, 0, 1);
      for (var i = 0; i < 12; i++) {
        var ang = i / 12 * Math.PI * 2, r = 6 + 30 * (1 - Math.pow(1 - q, 3));
        c.fillStyle = PR[i % 6]; c.globalAlpha = 1 - q;
        c.beginPath(); c.arc(p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r, 3 * (1 - q) + 0.5, 0, Math.PI * 2); c.fill();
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
      var sr = rel(sent), tr = rel(threads[to]);
      var a = from === 0 ? [sr.r - 6, sr.t + 4] : [sr.l + 6, sr.t + 4];
      var b = to === 1 ? [tr.l + 44, tr.b - 22] : [tr.l + 44, tr.b - 22];
      flight = { a: a, b: b, start: performance.now(), text: line[1], to: to, arrived: false, right: b[0] >= a[0] };
      if (reduced) { add(threads[to], line[1], false); flight = null; }
    }

    function frame(now) {
      if (!visible) return;
      var W = demo.clientWidth, H = demo.clientHeight;
      var c = fitCanvas(canvas, W, H);
      c.clearRect(0, 0, W, H);
      if (flight) {
        var f = flight, age = (now - f.start) / 1000, fly = 1.25;
        var sc = W < 640 ? 0.75 : 1.1;
        var end = easeInOut(clamp(age / fly, 0, 1));
        var fade = 1 - clamp((age - fly - 0.35) / 0.7, 0, 1);
        var tip = rainbow(c, f.a, f.b, end, fade, sc);
        if (age >= fly && !f.arrived) {
          f.arrived = true;
          add(threads[f.to], f.text, false);
        }
        if (!f.arrived) {
          var tilt = clamp(Math.atan2(tip[1][1], Math.abs(tip[1][0])) * 0.6, -0.45, 0.45);
          iris(c, tip[0][0], tip[0][1] - 8 * sc, f.right, tilt, age, true, 1.8 * sc, 1);
        } else {
          var away = age - fly;
          burst(c, f.b, away);
          iris(c, f.b[0], f.b[1] - 8 * sc - 110 * away * away - 10 * away, f.right, -0.3, age, false, 1.8 * sc, 1 - clamp(away / 0.9, 0, 1));
        }
        if (fade <= 0) flight = null;
      }
      requestAnimationFrame(frame);
    }

    function start() {
      if (visible) return;
      visible = true;
      requestAnimationFrame(frame);
      send();
      timer = setInterval(send, 3000);
    }
    function pause() { visible = false; clearInterval(timer); }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && !doc.classList.contains("intro-on")) start(); else if (!e.isIntersecting) pause(); });
      }, { threshold: 0.35 }).observe(demo);
      // If the demo was already in view under the intro, start once the page shows.
      var mo = new MutationObserver(function () {
        if (!doc.classList.contains("intro-on")) {
          var r = demo.getBoundingClientRect();
          if (r.top < innerHeight && r.bottom > 0) setTimeout(start, 500);
        }
      });
      mo.observe(doc, { attributes: true, attributeFilter: ["class"] });
    } else start();
    document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
  })();

  // ---------- Glass behaviour ----------

  document.addEventListener("pointermove", function (e) {
    var g = e.target.closest && e.target.closest(".shine");
    if (!g) return;
    var r = g.getBoundingClientRect();
    g.style.setProperty("--mx", (e.clientX - r.left) + "px");
    g.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  function jiggle(el) {
    if (reduced) return;
    el.classList.remove("wobble"); void el.offsetWidth; el.classList.add("wobble");
  }
  document.addEventListener("click", function (e) {
    var j = e.target.closest && e.target.closest("[data-jiggle]");
    if (j) jiggle(j);
  });

  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (r) { io.observe(r); });
  } else reveals.forEach(function (r) { r.classList.add("in"); });

  // Tabs
  document.querySelectorAll("[role=tablist]").forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[role=tab]"));
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      jiggle(tab);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); }
      });
    });
  });

  // Copy buttons
  document.querySelectorAll(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var code = btn.parentNode.querySelector("code");
      var text = (code.getAttribute("data-copy") || code.textContent).replace(/^\$ /, "");
      var ok = function () {
        btn.textContent = "Copied"; btn.classList.add("done"); jiggle(btn);
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () {});
    });
  });

  // Docs: highlight the section you're reading.
  var toc = document.querySelector(".toc");
  if (toc && "IntersectionObserver" in window) {
    var links = {};
    toc.querySelectorAll("a[href^='#']").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].classList.toggle("on", k === e.target.id); });
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    document.querySelectorAll(".prose h2[id]").forEach(function (h) { spy.observe(h); });
  }
})();
