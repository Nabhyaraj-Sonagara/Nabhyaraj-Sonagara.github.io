/* @ds-bundle: {"format":4,"namespace":"MissionControl","components":[{"name":"HalftoneHero"},{"name":"DotGround"},{"name":"NavBar"},{"name":"SectionHeader"},{"name":"Button"},{"name":"ProjectCard"},{"name":"Tag"},{"name":"Folio"}]} */
(function () {
  "use strict";

  var DEFAULT_KEY = "#161514";
  var CMY = { cyan: "#00a0dc", magenta: "#e4007c", yellow: "#ffd100" };

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function px(name, fallback) {
    var v = parseFloat(cssVar(name, ""));
    return isNaN(v) ? fallback : v;
  }

  /* ---------- colour helpers ---------- */
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    var a = s * Math.min(l, 1 - l);
    function f(n) {
      var k = (n + h / 30) % 12;
      var c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, "0");
    }
    return "#" + f(0) + f(8) + f(4);
  }
  function hueDist(a, b) { var d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; }

  /* Draw any source into a canvas of w x h, "contain" fit, centred. */
  function rasterize(source, w, h, fit) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    var sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
    if (!sw || !sh) return c;
    var scale = fit === "cover" ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
    var dw = sw * scale, dh = sh * scale;
    ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return c;
  }

  /* ---------- pickInk: the page ink from the hero photo ---------- */
  function pickInk(source, opts) {
    opts = opts || {};
    var snap = opts.snap || "none"; /* "none" = the photo's own colour, "cmy" = nearest process ink */
    var c = rasterize(source, 48, 48, "contain");
    var data;
    try { data = c.getContext("2d").getImageData(0, 0, 48, 48).data; }
    catch (e) { return opts.fallback || CMY.cyan; }
    var bins = new Array(36).fill(0), sums = [], total = 0;
    for (var q = 0; q < 36; q++) sums.push([0, 0, 0]);
    for (var i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      var hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      var w = hsl[1] * (1 - Math.abs(hsl[2] - 0.5) * 2); /* saturated mid tones count most */
      var bi = Math.floor(hsl[0] / 10) % 36;
      bins[bi] += w; total += w;
      sums[bi][0] += data[i] * w; sums[bi][1] += data[i + 1] * w; sums[bi][2] += data[i + 2] * w;
    }
    if (total < 48 * 48 * 0.04) return opts.fallback || CMY.cyan; /* a grey photo: default ink */
    var best = 0;
    for (var b = 1; b < 36; b++) if (bins[b] + bins[(b + 35) % 36] + bins[(b + 1) % 36] > bins[best] + bins[(best + 35) % 36] + bins[(best + 1) % 36]) best = b;
    var hue = best * 10 + 5;
    if (snap === "cmy") {
      var opts3 = [["cyan", 196], ["magenta", 327], ["yellow", 49]];
      opts3.sort(function (a, z) { return hueDist(hue, a[1]) - hueDist(hue, z[1]); });
      return CMY[opts3[0][0]];
    }
    /* the photo's own colour (weighted mean of its main hue), made printable:
       saturation at least 0.55, lightness between 0.32 and 0.5 */
    var r = 0, g = 0, bl = 0, wt = 0;
    [(best + 35) % 36, best, (best + 1) % 36].forEach(function (k) { r += sums[k][0]; g += sums[k][1]; bl += sums[k][2]; wt += bins[k]; });
    var own = rgbToHsl(r / wt, g / wt, bl / wt);
    return hslToHex(own[0], Math.max(0.55, own[1]), Math.min(0.5, Math.max(0.32, own[2])));
  }

  /* ---------- the halftone plates ---------- */
  function plate(ctx, src, w, h, o) {
    var rad = o.angle * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    var cx = w / 2, cy = h / 2, cell = o.cell, half = Math.ceil(Math.hypot(w, h) / 2 / cell) + 1;
    ctx.beginPath();
    for (var j = -half; j <= half; j++) {
      for (var i = -half; i <= half; i++) {
        var gx = (i + 0.5) * cell, gy = (j + 0.5) * cell;
        var x = cx + gx * cos - gy * sin, y = cy + gx * sin + gy * cos;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        var v = o.value(x, y);
        if (v <= 0.02) continue;
        var r = cell * 0.5 * Math.sqrt(Math.min(v, 1)) * 1.18;
        var px2 = x + o.dx, py2 = y + o.dy;
        ctx.moveTo(px2 + r, py2);
        ctx.arc(px2, py2, r, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = o.color;
    ctx.fill();
  }

  /* Reads the photo. Levels: the 4th and 97th percentile of the subject's lightness
     become white and black. Sharpen: an unsharp mask at the scale of one dot, so edges
     smaller than a dot (chips, pins, ports) survive the screen. */
  function sampler(src, w, h, opts) {
    opts = opts || {};
    var d = src.getContext("2d").getImageData(0, 0, w, h).data;
    var N = w * h, L = new Float32Array(N), C = new Float32Array(N), A = new Float32Array(N);
    var hist = new Array(256).fill(0), n = 0;
    for (var i = 0, k = 0; i < N; i++, k += 4) {
      var a = d[k + 3] / 255, l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
      var mx = Math.max(d[k], d[k + 1], d[k + 2]), mn = Math.min(d[k], d[k + 1], d[k + 2]);
      L[i] = l / 255; C[i] = (mx - mn) / (mx + 1); A[i] = a;
      if (a > 0.5 && (i & 3) === 0) { hist[Math.round(l)]++; n++; }
    }
    var lo = 0, hi = 1;
    if (opts.levels !== false && n) {
      var acc = 0, got = false;
      for (var v = 0; v < 256; v++) { acc += hist[v]; if (!got && acc >= n * 0.04) { lo = v / 255; got = true; } if (acc >= n * 0.97) { hi = v / 255; break; } }
      if (hi - lo < 0.2) { lo = 0; hi = 1; }
    }
    var amt = opts.sharpen != null ? opts.sharpen : 1.2, r = Math.max(1, Math.round(opts.radius || 4));
    if (amt > 0) {
      /* box blur via an integral image */
      var I = new Float64Array((w + 1) * (h + 1));
      for (var y = 0; y < h; y++) { var row = 0; for (var x = 0; x < w; x++) { row += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
      var S = new Float32Array(N);
      for (var y2 = 0; y2 < h; y2++) {
        var y0 = Math.max(0, y2 - r), y1 = Math.min(h, y2 + r + 1);
        for (var x2 = 0; x2 < w; x2++) {
          var x0 = Math.max(0, x2 - r), x1 = Math.min(w, x2 + r + 1);
          var sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
          var j = y2 * w + x2; S[j] = L[j] + amt * (L[j] - sum / ((x1 - x0) * (y1 - y0)));
        }
      }
      L = S;
    }
    return function (x, y) {
      var xi = Math.max(0, Math.min(w - 1, x | 0)), yi = Math.max(0, Math.min(h - 1, y | 0)), j = yi * w + xi;
      var lum = Math.max(0, Math.min(1, (L[j] - lo) / (hi - lo))), a = A[j];
      return { dark: (1 - lum) * a, chroma: C[j] * a, a: a };
    };
  }

  function sizeCanvas(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    canvas.width = w; canvas.height = h;
    return { w: w, h: h, dpr: dpr };
  }

  /* render(canvas, source, opts): the photo as two plates, page ink and key, misregistered. */
  function render(canvas, source, opts) {
    opts = opts || {};
    var s = sizeCanvas(canvas), w = s.w, h = s.h, dpr = s.dpr;
    var cell = (opts.cell || px("--cell-hero", 8)) * dpr;
    var off = (opts.misregister != null ? opts.misregister : px("--misregister", 3)) * dpr;
    var ink = opts.ink || cssVar("--page-ink", CMY.cyan);
    var key = opts.key || cssVar("--ink", DEFAULT_KEY);
    var keyFrom = opts.keyFrom != null ? opts.keyFrom : 0.5;
    var gamma = opts.gamma != null ? opts.gamma : 1.5; /* above 1 opens the mid-tones */
    var src = rasterize(source, w, h, opts.fit || "contain");
    var sample;
    try { sample = sampler(src, w, h, { levels: opts.levels, sharpen: opts.sharpen, radius: cell * 0.6 }); }
    catch (e) { canvas.dataset.halftone = "blocked"; return false; } /* a cross-origin photo */
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    plate(ctx, src, w, h, {
      angle: opts.angleInk != null ? opts.angleInk : 15, cell: cell, color: ink, dx: off, dy: off,
      value: function (x, y) {
        var p = sample(x, y);
        /* colour plate: the coloured parts of the photo, plus some of its darks */
        return Math.pow(p.dark, gamma) * (0.45 + 0.55 * Math.min(1, p.chroma * 1.6)) + (opts.fillInk ? p.a * 0.12 : 0);
      }
    });
    if (opts.mode !== "mono") {
      ctx.globalCompositeOperation = "multiply";
      plate(ctx, src, w, h, {
        angle: opts.angleKey != null ? opts.angleKey : 45, cell: cell * 0.9, color: key, dx: 0, dy: 0,
        value: function (x, y) {
          var p = sample(x, y);
          /* key plate: dark AND neutral parts only (chips, holes, shadows) */
          var v = Math.max(0, (p.dark - keyFrom) / (1 - keyFrom)) * (1 - Math.min(1, p.chroma * 1.4));
          return Math.pow(v, 1.1);
        }
      });
      ctx.globalCompositeOperation = "source-over";
    }
    canvas.dataset.halftone = "ok";
    return true;
  }

  /* ground(canvas, opts): the dot gradient ground. shape: "radial" (from the centre) or "rise" (from the bottom). */
  function ground(canvas, opts) {
    opts = opts || {};
    var s = sizeCanvas(canvas), w = s.w, h = s.h, dpr = s.dpr;
    var cell = (opts.cell || px("--cell-ground", 14)) * dpr;
    var ink = opts.ink || cssVar("--page-ink", CMY.cyan);
    var shape = opts.shape || "radial", strength = opts.strength != null ? opts.strength : 0.6;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    plate(ctx, null, w, h, {
      angle: opts.angle != null ? opts.angle : 0, cell: cell, color: ink, dx: 0, dy: 0,
      value: function (x, y) {
        var t;
        if (shape === "rise") t = y / h;
        else { var dx = (x - w / 2) / (w / 2), dy = (y - h * 0.55) / (h / 2); t = 1 - Math.min(1, Math.hypot(dx * 0.8, dy)); }
        return Math.pow(Math.max(0, t), 1.6) * strength;
      }
    });
    /* knockout: no ground dots under the subject, as on a press */
    var ko = opts.knockout;
    if (ko && ko.source) {
      var kx = ko.x * dpr, ky = ko.y * dpr, kw = ko.w * dpr, kh = ko.h * dpr;
      var m = rasterize(ko.source, Math.max(1, Math.round(kw)), Math.max(1, Math.round(kh)), ko.fit || "contain");
      ctx.globalCompositeOperation = "destination-out";
      ctx.filter = "blur(" + Math.round(cell * 0.25) + "px)";
      for (var pass = 0; pass < 3; pass++) ctx.drawImage(m, kx, ky); /* builds the mask up to solid */
      ctx.filter = "none";
      ctx.globalCompositeOperation = "source-over";
    }
    return true;
  }

  /* placeholder(w, h): a lit 3D sphere on a transparent ground, until a real photo is supplied. */
  function placeholder(w, h) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d"), r = Math.min(w, h) * 0.36, cx = w / 2, cy = h * 0.46;
    var sh = ctx.createRadialGradient(cx, cy + r * 1.08, 0, cx, cy + r * 1.08, r * 1.1);
    sh.addColorStop(0, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.scale(1, 0.18); ctx.fillStyle = sh;
    ctx.beginPath(); ctx.arc(cx, (cy + r * 1.08) / 0.18, r * 1.1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    var g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.05, cx, cy, r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, "#9a9a9a"); g.addColorStop(0.85, "#2a2a2a"); g.addColorStop(1, "#555555");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  /* mountHero(root): wires a .mc-hero element. Reads its img[data-hero] (or opts.source),
     picks the page ink, sets --page-ink on the page, renders the ground and the photo, and
     re-renders on resize. */
  function mountHero(root, opts) {
    opts = opts || {};
    var img = opts.source || root.querySelector("img[data-hero]");
    var photo = root.querySelector("canvas.mc-hero__photo");
    var dots = root.querySelector("canvas.mc-hero__ground");
    function go() {
      var ink = root.getAttribute("data-ink");
      if (!ink || ink === "auto") ink = pickInk(img, { snap: root.getAttribute("data-snap") || "none" });
      else if (CMY[ink]) ink = CMY[ink];
      if (root.getAttribute("data-scope") === "self") root.style.setProperty("--page-ink", ink);
      else document.documentElement.style.setProperty("--page-ink", ink);
      var mis = root.getAttribute("data-misregister");
      var cellAttr = root.getAttribute("data-cell");
      var ko = null;
      if (dots && photo) {
        var gr = dots.getBoundingClientRect(), pr = photo.getBoundingClientRect();
        ko = { source: img, x: pr.left - gr.left, y: pr.top - gr.top, w: pr.width, h: pr.height };
      }
      if (dots) ground(dots, { ink: ink, shape: root.getAttribute("data-ground") || "radial", knockout: ko });
      if (photo) {
        var ok = render(photo, img, { ink: ink, misregister: mis != null ? parseFloat(mis) : undefined, mode: root.getAttribute("data-mode") || "duotone", cell: cellAttr ? parseFloat(cellAttr) : undefined });
        root.classList.toggle("mc-hero--fallback", !ok);
      }
      root.dataset.pageInk = ink;
    }
    var t = 0;
    function later() { clearTimeout(t); t = setTimeout(go, 120); }
    if (img.tagName === "IMG" && !img.complete) img.addEventListener("load", go, { once: true });
    else go();
    if (window.ResizeObserver) new ResizeObserver(later).observe(root);
    return { refresh: go };
  }

  window.MissionControl = {
    version: "6.0.0",
    inks: CMY,
    Halftone: { render: render, ground: ground, pickInk: pickInk, placeholder: placeholder },
    mountHero: mountHero
  };
})();
