/* Interests: one pinned scene per interest, drawn as ASCII objects over a halftone dot field
   in the scene's own colour. Scroll drives the animation: p runs 0 to 1 while the scene is
   pinned, so scrolling back rewinds it. With reduced motion each scene shows its last frame. */
(function () {
  "use strict";
  var doc = document;
  var scenes = [].slice.call(doc.querySelectorAll(".mc-scene"));
  if (!scenes.length) return;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var RAMP = " .:-=+*#%@";

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function soft(d, w) { return clamp(1 - d / w, 0, 1); }
  function dseg(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    var t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    var x = ax + dx * t - px, y = ay + dy * t - py;
    return Math.sqrt(x * x + y * y);
  }
  function dpoly(u, v, pts, n) { /* distance to the first n segments of a polyline */
    var d = 9;
    for (var i = 0; i < n && i < pts.length - 1; i++) d = Math.min(d, dseg(u, v, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    return d;
  }

  /* Each scene: obj(u, v, p, A) is the ASCII tone (0..1), field(u, v, p, A) the dot size (0..1).
     u runs -A..A left to right (A = width / height), v runs -1..1 top to bottom. */
  var SCENES = {
    /* Two protons meet in the middle and spray curved particle tracks; detector rings behind. */
    physics: (function () {
      var N = 24, tr = [];
      for (var i = 0; i < N; i++) tr.push({ a: rnd(i) * Math.PI * 2, k: (rnd(i + 50) - 0.5) * 1.8, L: 0.45 + rnd(i + 90) * 0.75 });
      return {
        obj: function (u, v, p, A) {
          var s = 0, t = ease(seg(p, 0, 0.45)), x = (1 - t) * A * 0.85;
          if (p < 0.47) {
            var pr = 0.21;
            s = Math.max(soft(Math.hypot(u + x, v), pr), soft(Math.hypot(u - x, v), pr));
            if (Math.abs(v) < 0.03) { /* the beam behind each proton */
              if (u < -x - pr || u > x + pr) s = Math.max(s, 0.25);
            }
          }
          var q = seg(p, 0.45, 1);
          if (q > 0) {
            var r = Math.hypot(u, v), ang = Math.atan2(v, u), grow = ease(q);
            s = Math.max(s, soft(r, 0.3 * (1 - q) + 0.02) * (1 - q * 0.7));
            for (var i = 0; i < N; i++) {
              var T = tr[i], len = T.L * grow * A * 0.8;
              if (r > len || r < 0.03) continue;
              var d = Math.abs(((ang - (T.a + T.k * r) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * r;
              s = Math.max(s, soft(d, 0.06) * (0.5 + 0.5 * (1 - r / len)));
            }
          }
          return s;
        },
        field: function (u, v, p) {
          var r = Math.hypot(u, v);
          var rings = Math.pow(Math.abs(Math.cos(r * Math.PI * 3)), 6) * 0.18;
          var glow = Math.exp(-r * r * 5) * Math.sin(Math.PI * seg(p, 0.38, 0.9));
          return clamp(0.05 + rings + glow * 0.75, 0, 1);
        },
        label: "Two protons fly in from either side, collide in the middle and spray curved particle tracks."
      };
    })(),

    /* A small network: nodes and their links light up layer by layer, with a wave of dots behind. */
    ai: (function () {
      var layers = [3, 4, 4, 2];
      function nodes(A) {
        var out = [];
        for (var k = 0; k < layers.length; k++) {
          var x = -A * 0.75 + (A * 1.5) * k / (layers.length - 1);
          for (var j = 0; j < layers[k]; j++) out.push({ k: k, x: x, y: (j - (layers[k] - 1) / 2) * 0.42 });
        }
        return out;
      }
      return {
        obj: function (u, v, p, A) {
          var ns = nodes(A), f = p * (layers.length + 0.4), s = 0;
          for (var a = 0; a < ns.length; a++) {
            var n = ns[a], lit = clamp(f - n.k, 0, 1);
            s = Math.max(s, soft(Math.hypot(u - n.x, v - n.y), 0.12) * (0.3 + 0.7 * lit));
            if (Math.abs(u - n.x) > A * 0.4 + 0.1) continue;
            for (var b = 0; b < ns.length; b++) {
              var m = ns[b];
              if (m.k !== n.k + 1) continue;
              var e = clamp(f - n.k - 0.6, 0, 1);
              if (e <= 0) continue;
              s = Math.max(s, soft(dseg(u, v, n.x, n.y, m.x, m.y), 0.014) * 0.55 * e);
            }
          }
          return s;
        },
        field: function (u, v, p, A) {
          var front = -A * 0.9 + p * A * 2;
          return clamp(0.03 + Math.exp(-Math.pow((u - front) * 3, 2)) * 0.32, 0, 1);
        },
        label: "A small neural network whose nodes and links light up layer by layer."
      };
    })(),

    /* A circle turns and its point draws a sine curve, on graph-paper dots. */
    maths: {
      obj: function (u, v, p, A) {
        var cx = -A * 0.55, R = 0.42, th = p * Math.PI * 4, w = 5.5;
        var px = cx + R * Math.cos(th), py = -R * Math.sin(th);
        var xs = cx + R + 0.18, xe = Math.min(xs + th / w, A * 0.95);
        var s = soft(Math.abs(Math.hypot(u - cx, v) - R), 0.035) * 0.6;
        s = Math.max(s, soft(dseg(u, v, cx, 0, px, py), 0.022));
        s = Math.max(s, soft(Math.hypot(u - px, v - py), 0.065));
        s = Math.max(s, soft(dseg(u, v, px, py, xs, py), 0.012) * 0.35);
        if (u >= xs && u <= xe) s = Math.max(s, soft(Math.abs(v + R * Math.sin(th - (u - xs) * w)), 0.05));
        return s;
      },
      field: function (u, v) {
        var g = Math.pow(Math.abs(Math.cos(u * Math.PI * 2.5)), 60) + Math.pow(Math.abs(Math.cos(v * Math.PI * 2.5)), 60);
        return clamp(0.03 + 0.14 * g, 0, 1);
      },
      label: "A turning circle whose point draws a sine curve across graph paper."
    },

    /* A line of the Writing text types out on ruled paper, with a block cursor. */
    writing: {
      text: "It can readily be seen that a man who drives while drunk is an idiot, but a man that flies a spaceship after drinking is a hero.",
      by: "\u2014 probably Ford Prefect",
      obj: function () { return 0; },
      field: function (u, v, p, A) {
        var ruled = Math.pow(Math.abs(Math.cos((v + 0.04) * Math.PI * 3)), 40) * 0.3;
        var margin = Math.abs(u + A * 0.78) < 0.012 ? 0.45 : 0;
        return clamp(0.03 + ruled + margin, 0, 1);
      },
      label: "A quote typed out letter by letter on ruled paper: It can readily be seen that a man who drives while drunk is an idiot, but a man that flies a spaceship after drinking is a hero. Probably Ford Prefect."
    },

    /* Scattered shapes turn and snap onto a layout grid, which appears as they land. */
    design: (function () {
      var N = 15, sh = [];
      for (var i = 0; i < N; i++) sh.push({ type: i % 3, sx: rnd(i + 7) * 2 - 1, sy: rnd(i + 13) * 1.6 - 0.8, rot: (rnd(i + 21) - 0.5) * 3, d: i * 0.025 });
      function sdf(type, x, y, r) {
        if (type === 0) return Math.max(Math.abs(x), Math.abs(y)) - r;
        if (type === 1) return Math.hypot(x, y) - r * 1.1;
        var k = Math.sqrt(3); x = Math.abs(x) - r; y = y + r / k; /* equilateral triangle */
        if (x + k * y > 0) { var nx = (x - k * y) / 2, ny = (-k * x - y) / 2; x = nx; y = ny; }
        x -= clamp(x, -2 * r, 0);
        return -Math.hypot(x, y) * Math.sign(y);
      }
      return {
        obj: function (u, v, p, A) {
          var s = 0;
          for (var i = 0; i < N; i++) {
            var S = sh[i], t = ease(seg(p, 0.05 + S.d, 0.6 + S.d));
            var gx = -A * 0.7 + (i % 5) * (A * 1.4 / 4), gy = -0.55 + Math.floor(i / 5) * 0.55;
            var x0 = S.sx * A * 0.85, y0 = S.sy;
            var cx = x0 + (gx - x0) * t, cy = y0 + (gy - y0) * t, a = S.rot * (1 - t);
            var dx = u - cx, dy = v - cy, c = Math.cos(-a), sn = Math.sin(-a);
            var d = sdf(S.type, dx * c - dy * sn, dx * sn + dy * c, 0.14);
            s = Math.max(s, d < 0 ? 0.35 + soft(-d, 0.035) * 0.65 : soft(d, 0.02));
          }
          return s;
        },
        field: function (u, v, p, A) {
          var g = Math.pow(Math.abs(Math.cos((u / (A * 1.4)) * Math.PI * 4 + Math.PI / 2)), 30);
          return clamp(0.03 + 0.18 * g * seg(p, 0.45, 0.9), 0, 1);
        },
        label: "Scattered squares, circles and triangles turn and snap onto a layout grid."
      };
    })(),

    /* A price line climbs left to right with a pair of bull's horns at its tip; the area under it fills with dots. */
    fintech: (function () {
      var N = 48, pts = [], y = 0.7;
      function line(A) {
        if (pts.A === A) return pts;
        pts = []; pts.A = A; y = 0.7;
        for (var i = 0; i <= N; i++) {
          y += -0.025 + (rnd(i + 3) - 0.5) * 0.11;
          pts.push([-A * 0.85 + (A * 1.5) * i / N, clamp(y, -0.35, 0.8)]);
        }
        return pts;
      }
      function tip(P, n) {
        var i = Math.floor(n), f = n - i, a = P[Math.min(i, N)], b = P[Math.min(i + 1, N)];
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      }
      return {
        obj: function (u, v, p, A) {
          var P = line(A), n = p * N, T = tip(P, n), s = 0;
          var cut = P.slice(0, Math.floor(n) + 1); cut.push(T);
          s = soft(dpoly(u, v, cut, cut.length - 1), 0.04);
          var hx = T[0], hy = T[1] - 0.05, k = 0.6 + 0.4 * seg(p, 0, 0.15);
          var L = [[hx - 0.03 * k, hy], [hx - 0.13 * k, hy - 0.04 * k], [hx - 0.19 * k, hy - 0.13 * k], [hx - 0.15 * k, hy - 0.22 * k]];
          var R = [[hx + 0.03 * k, hy], [hx + 0.13 * k, hy - 0.04 * k], [hx + 0.19 * k, hy - 0.13 * k], [hx + 0.15 * k, hy - 0.22 * k]];
          s = Math.max(s, soft(dpoly(u, v, L, 3), 0.035), soft(dpoly(u, v, R, 3), 0.035));
          return s;
        },
        field: function (u, v, p, A) {
          var P = line(A), n = p * N, T = tip(P, n);
          if (u > T[0] || u < P[0][0]) return 0.03;
          var f = (u - P[0][0]) / (A * 1.5) * N, i = Math.floor(f), fr = f - i;
          var a = P[Math.min(i, N)], b = P[Math.min(i + 1, N)], ly = a[1] + (b[1] - a[1]) * fr;
          return v > ly + 0.04 ? clamp(0.12 + (v - ly) * 0.25, 0, 0.45) : 0.03;
        },
        label: "A price line climbs from left to right with a pair of bull's horns at its tip."
      };
    })()
  };

  /* The canvas fills the whole screen. The object is drawn in the open area beside the words (above them on a phone);
     the dot field runs across the whole screen and clears softly around the words so they stay legible. */
  function layout(sc, W, H, dpr) {
    var c = sc.canvas.getBoundingClientRect(), t = sc.text.getBoundingClientRect();
    var tx0 = (t.left - c.left) * dpr, ty0 = (t.top - c.top) * dpr, tx1 = (t.right - c.left) * dpr, ty1 = (t.bottom - c.top) * dpr;
    var gap = 32 * dpr, box;
    if (tx1 - tx0 > W * 0.6) box = [0, 0, W, Math.max(H * 0.3, ty0 - gap)];             /* phone: words below */
    else if (tx0 > W / 2) box = [0, 0, tx0 - gap, H];                                    /* words on the right */
    else box = [tx1 + gap, 0, W - tx1 - gap, H];                                         /* words on the left */
    var pad = Math.min(box[2], box[3]) * 0.06;
    return { bx: box[0] + pad, by: box[1] + pad, bw: box[2] - 2 * pad, bh: box[3] - 2 * pad,
             t: [tx0 - 24 * dpr, ty0 - 24 * dpr, tx1 + 24 * dpr, ty1 + 24 * dpr], soft: 56 * dpr };
  }
  function clear(Lt, x, y) {
    var t = Lt.t, dx = Math.max(t[0] - x, 0, x - t[2]), dy = Math.max(t[1] - y, 0, y - t[3]);
    return clamp(Math.hypot(dx, dy) / Lt.soft, 0, 1);
  }

  function paint(sc) {
    var canvas = sc.canvas, def = sc.def, p = sc.p;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext("2d"), colour = sc.colour, Lt = layout(sc, W, H, dpr);
    var bx = Lt.bx, by = Lt.by, bw = Lt.bw, bh = Lt.bh, A = bw / bh;
    function U(x) { return ((x - bx) / bw * 2 - 1) * A; }
    function V(y) { return (y - by) / bh * 2 - 1; }
    ctx.clearRect(0, 0, W, H);

    /* the dot field, on the site's rotated halftone grid, across the whole screen */
    var cell = 10 * dpr, ang = 15 * Math.PI / 180, cos = Math.cos(ang), sin = Math.sin(ang);
    var half = Math.ceil(Math.hypot(W, H) / 2 / cell) + 1, cx = W / 2, cy = H / 2;
    ctx.beginPath();
    for (var j = -half; j <= half; j++) for (var i = -half; i <= half; i++) {
      var gx = (i + 0.5) * cell, gy = (j + 0.5) * cell;
      var x = cx + gx * cos - gy * sin, y = cy + gx * sin + gy * cos;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      var f = Math.max(0.05, def.field(U(x), V(y), p, A)) * clear(Lt, x, y);
      if (f <= 0.02) continue;
      var r = cell * 0.5 * Math.sqrt(f) * 1.1;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.globalAlpha = 0.38; ctx.fillStyle = colour; ctx.fill(); ctx.globalAlpha = 1;

    /* the ASCII layer: each cell's tone picks a character; the dots under it are knocked out */
    var fs = Math.max(14, Math.round(Math.min(bw, bh) / dpr / 34)) * dpr;
    ctx.font = "700 " + fs + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    var cw = Math.ceil(ctx.measureText("M").width), ch = Math.ceil(fs * 1.15);
    var cols = Math.floor(W / cw), rows = Math.floor(H / ch);
    var ox = (W - cols * cw) / 2, oy = (H - rows * ch) / 2;
    ctx.fillStyle = colour;
    for (var rr = 0; rr < rows; rr++) for (var cc = 0; cc < cols; cc++) {
      var px = ox + (cc + 0.5) * cw, py = oy + (rr + 0.5) * ch;
      var s = def.obj(U(px), V(py), p, A) * clear(Lt, px, py);
      if (s < 0.06) continue;
      ctx.clearRect(px - cw / 2, py - ch / 2, cw, ch);
      ctx.fillText(RAMP.charAt(Math.min(9, Math.ceil(Math.pow(s, 0.65) * 9))), px, py);
    }
    cols = Math.floor(bw / cw);

    /* Writing types its line out in the same characters, a few at a time, with a block cursor. */
    if (def.text) {
      /* Writing types a quote out, then who probably said it, with a block cursor that follows the typing. */
      var mono = "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", total = def.text.length + (def.by ? def.by.length : 0);
      var n = Math.round(clamp(p * 1.15, 0, 1) * total), tf, tw, lines, lh, big;
      function wrap(text, per) {
        var out = [], all = text.split(" "), line = "";
        for (var w = 0; w < all.length; w++) { /* wrap the full text, then show only what is typed */
          var next = line ? line + " " + all[w] : all[w];
          if (next.length > per && line) { out.push(line); line = all[w]; } else line = next;
        }
        out.push(line);
        return out;
      }
      for (big = Math.min(3.5, Math.max(1, (bw * 0.86) / (16 * cw))); ; big -= 0.125) { /* the largest size whose wrapped quote fits the open area */
        tf = fs * Math.max(1, big);
        ctx.font = "700 " + tf + mono;
        tw = ctx.measureText("M").width;
        lines = wrap(def.text, Math.max(8, Math.floor((bw * 0.86) / tw)));
        lh = tf * 1.3;
        if (big <= 1 || (lines.length + 1.6) * lh <= bh * 0.8) break;
      }
      var bf = Math.max(fs, tf * 0.6), blockH = lines.length * lh + (def.by ? bf * 2.2 : 0);
      var top = by + bh / 2 - blockH / 2 + lh / 2, left = bx + bw * 0.07, left2 = n, cur = null;
      ctx.textAlign = "left";
      for (var L = 0; L < lines.length; L++) {
        var shown = lines[L].slice(0, Math.max(0, left2)), y0 = top + L * lh;
        left2 -= lines[L].length + 1;
        ctx.clearRect(left, y0 - lh / 2, tw * (shown.length + 1), lh);
        ctx.fillText(shown, left, y0);
        cur = [left + tw * shown.length + tw * 0.1, y0 - tf * 0.5, tw * 0.8, tf];
        if (left2 < 0) break;
      }
      left2 = n - def.text.length;
      if (def.by && left2 > 0) {
        ctx.font = "700 " + bf + mono;
        var bw2 = ctx.measureText("M").width, bshown = def.by.slice(0, left2);
        var bx2 = left + tw * 4, by2 = top + (lines.length - 1) * lh + lh / 2 + bf * 1.4;
        ctx.clearRect(bx2, by2 - bf * 0.65, bw2 * (bshown.length + 1), bf * 1.3);
        ctx.fillText(bshown, bx2, by2);
        cur = [bx2 + bw2 * bshown.length + bw2 * 0.1, by2 - bf * 0.5, bw2 * 0.8, bf];
      }
      if (cur) ctx.fillRect(cur[0], cur[1], cur[2], cur[3]);
      ctx.textAlign = "center";
    }
  }

  var list = scenes.map(function (el) {
    var canvas = el.querySelector(".mc-scene__art"), def = SCENES[el.getAttribute("data-scene")];
    if (!canvas || !def) return null;
    return { el: el, canvas: canvas, text: el.querySelector(".mc-scene__text"), def: def, colour: getComputedStyle(el).getPropertyValue("--scene").trim() || "#161514", p: reduce ? 1 : 0, drawn: -1 };
  }).filter(Boolean);

  var queued = false;
  function frame() {
    queued = false;
    var vh = window.innerHeight;
    list.forEach(function (sc) {
      var r = sc.el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      if (!reduce) {
        var span = Math.max(1, r.height - vh);
        sc.p = clamp(-r.top / span, 0, 1);
      }
      var key = Math.round(sc.p * 400) + ":" + sc.canvas.clientWidth + "x" + sc.canvas.clientHeight;
      if (key === sc.drawn) return;
      sc.drawn = key;
      paint(sc);
    });
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  queue();
})();
