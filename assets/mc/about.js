/* About: a halftone portrait that zooms into the right eye as the page scrolls. The white of the eye reads
   "soul.md"; the zoom holds there for a moment, then dives through the word into the file below.
   The picture prints in two plates, one ink picked from the photo and black, like the other heroes. */
(function () {
  var section = document.querySelector(".mc-soulhero");
  if (!section) return;
  var canvas = section.querySelector(".mc-soulhero__art");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nums = function (s) { return s.split(",").map(Number); };
  var EYE = nums(canvas.dataset.eye), IRIS = nums(canvas.dataset.iris), WORD = nums(canvas.dataset.word);
  var INK = canvas.dataset.ink, KEY = "#161514", PAPER = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#f6f3ec";

  /* the monospace face's real proportions, so the dive goes exactly through the hole of the "o" */
  var MONO = "700 100px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", CW = 0.6;
  (function () { var m = document.createElement("canvas").getContext("2d"); m.font = MONO; CW = m.measureText("soul.md").width / 700; })();

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }

  /* the picture's tones, worked out once: how much ink and how much black each pixel takes */
  var img = new Image(), IW = 0, IH = 0, inkT, keyT, alphaT;
  img.onload = function () {
    IW = img.naturalWidth; IH = img.naturalHeight;
    var c = document.createElement("canvas"); c.width = IW; c.height = IH;
    var x = c.getContext("2d"); x.drawImage(img, 0, 0);
    var d = x.getImageData(0, 0, IW, IH).data, n = IW * IH, L = new Float32Array(n), S = new Float32Array(n);
    alphaT = new Float32Array(n); inkT = new Float32Array(n); keyT = new Float32Array(n);
    var seen = [];
    for (var i = 0; i < n; i++) {
      var r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, a = d[i * 4 + 3] / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      L[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b; S[i] = mx > 0 ? (mx - mn) / mx : 0; alphaT[i] = a;
      if (a > 0.5 && i % 7 === 0) seen.push(L[i]);
    }
    seen.sort(function (p, q) { return p - q; }); /* stretch the subject's own range, as the design system does */
    var lo = seen[Math.floor(seen.length * 0.02)], hi = seen[Math.floor(seen.length * 0.98)];
    for (var k = 0; k < n; k++) {
      var dark = 1 - clamp((L[k] - lo) / (hi - lo), 0, 1);
      inkT[k] = Math.pow(dark, 1.5) * (0.45 + 0.55 * S[k]) * alphaT[k];
      keyT[k] = Math.pow(smooth(0.5, 1, dark), 1.2) * (1 - 0.5 * S[k]) * alphaT[k];
    }
    drawn = ""; queue();
  };
  img.src = canvas.dataset.src;

  function sample(T, x, y) { /* bilinear, so a deep zoom stays smooth under the dots */
    if (x < 0 || y < 0 || x > IW - 1 || y > IH - 1) return 0;
    var x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * IW + x0;
    var x1 = x0 < IW - 1 ? 1 : 0, y1 = y0 < IH - 1 ? IW : 0;
    return (T[i] * (1 - fx) + T[i + x1] * fx) * (1 - fy) + (T[i + y1] * (1 - fx) + T[i + y1 + x1] * fx) * fy;
  }
  /* the white of the eye: inside the opening, outside the iris, with soft edges */
  function sclera(x, y) {
    var ex = (x - EYE[0]) / EYE[2], ey = (y - EYE[1]) / EYE[3], e = Math.sqrt(ex * ex + ey * ey);
    var inside = 1 - smooth(0.86, 1, e);
    var di = Math.hypot(x - IRIS[0], y - IRIS[1]);
    return inside * smooth(IRIS[2], IRIS[2] + 1.6, di);
  }

  /* where the view is, as the page scrolls: the whole face, then the eye, then the word, a held moment, then the dive */
  function view(p, W, H) {
    var face = { x: IW / 2, y: IH / 2, s: Math.min(0.88 * H / IH, 0.94 * W / IW) };
    var eye = { x: EYE[0], y: EYE[1], s: Math.min(W / (EYE[2] * 2.7), H / (EYE[3] * 4.2)) };
    var wordW = WORD[2] * CW * 7, word = { x: WORD[0], y: WORD[1], s: Math.min(0.62 * W / wordW, 0.5 * H / (WORD[2] * 2)) };
    var o = { x: WORD[0] - 2 * WORD[2] * CW, y: WORD[1] + WORD[2] * 0.08 }; /* the hole of the "o", which the dive goes through */
    function mix(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: a.s * Math.pow(b.s / a.s, t) }; }
    var v;
    if (p < 0.42) v = mix(face, eye, ease(seg(p, 0.05, 0.42)));
    else if (p < 0.56) v = mix(eye, word, ease(seg(p, 0.42, 0.56)));
    else if (p < 0.76) v = mix(word, { x: word.x, y: word.y, s: word.s * 1.06 }, 1 - Math.pow(1 - seg(p, 0.56, 0.76), 3)); /* the resistance */
    else {
      /* zoom about the "o": it slides to the centre of the screen while everything grows around it */
      var held = { x: word.x, y: word.y, s: word.s * 1.06 }, t = seg(p, 0.76, 0.97);
      var sc = held.s * Math.pow(90, Math.pow(t, 2)), u = ease(Math.min(1, t * 1.6));
      var px = (o.x - held.x) * held.s * (1 - u), py = (o.y - held.y) * held.s * (1 - u); /* where the "o" sits, from the centre */
      v = { x: o.x - px / sc, y: o.y - py / sc, s: sc };
    }
    v.white = smooth(0.36, 0.5, p);
    v.typed = Math.round(7 * seg(p, 0.46, 0.56));
    v.ground = 1 - smooth(0.05, 0.2, p);
    v.fade = smooth(0.93, 0.99, p);
    return v;
  }

  function plate(ctx, W, H, v, cell, angle, off, colour, tone) {
    var ang = angle * Math.PI / 180, cos = Math.cos(ang), sin = Math.sin(ang);
    var half = Math.ceil(Math.hypot(W, H) / 2 / cell) + 1, cx = W / 2, cy = H / 2;
    ctx.beginPath();
    for (var j = -half; j <= half; j++) for (var i = -half; i <= half; i++) {
      var gx = (i + 0.5) * cell, gy = (j + 0.5) * cell;
      var x = cx + gx * cos - gy * sin, y = cy + gx * sin + gy * cos;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      var t = tone((x - off - cx) / v.s + v.x, (y - off - cy) / v.s + v.y, x, y);
      if (t <= 0.015) continue;
      var r = Math.min(cell * 0.72, cell * 0.5 * Math.sqrt(t) * 1.2);
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = colour; ctx.fill();
  }

  var p = 0, drawn = "";
  function paint() {
    if (!IW) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext("2d"), v = view(p, W, H), cell = 7 * dpr;
    ctx.clearRect(0, 0, W, H);
    if (v.fade >= 1) { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H); return; } /* the page's paper, which soul.md is printed on */
    var cxs = W / 2, cys = H / 2, rg = Math.min(W, H) * 0.5;
    function white(sx, sy) { return v.white > 0 ? 1 - v.white * sclera(sx, sy) : 1; }
    /* the ink plate, with a dot ground behind the face that fades as the zoom starts */
    plate(ctx, W, H, v, cell, 15, 1.4 * dpr, INK, function (sx, sy, x, y) {
      var t = sample(inkT, sx, sy) * white(sx, sy);
      if (v.ground > 0) {
        var g = (1 - sample(alphaT, sx, sy)) * v.ground * 0.16 * clamp(1.1 - Math.hypot((x - cxs) / (rg * 1.5), (y - cys) / rg), 0, 1);
        t = Math.max(t, g);
      }
      return t;
    });
    plate(ctx, W, H, v, cell, 45, 0, KEY, function (sx, sy) { return sample(keyT, sx, sy) * white(sx, sy); });

    /* the word in the white of the eye, typed out as the zoom arrives */
    if (v.typed > 0) {
      var fs = WORD[2] * v.s;
      ctx.font = "700 " + fs + "px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textBaseline = "middle"; ctx.textAlign = "left";
      var wx = (WORD[0] - v.x) * v.s + cxs - ctx.measureText("soul.md").width / 2, wy = (WORD[1] - v.y) * v.s + cys;
      ctx.fillStyle = KEY;
      ctx.fillText("soul.md".slice(0, v.typed), wx, wy);
    }
    if (v.fade > 0) { ctx.globalAlpha = v.fade; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  var queued = false;
  function frame() {
    queued = false;
    if (!reduce) {
      var r = section.getBoundingClientRect(), span = Math.max(1, r.height - window.innerHeight);
      p = clamp(-r.top / span, 0, 1);
    }
    var key = Math.round(p * 1000) + ":" + canvas.clientWidth + "x" + canvas.clientHeight;
    if (key === drawn) return;
    drawn = key; paint();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", function () { drawn = ""; queue(); });
  queue();
})();
