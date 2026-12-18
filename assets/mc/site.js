/* Wires the Mission Control pages: the hero, the card thumbnails and the copy button. */
(function () {
  "use strict";
  var MC = window.MissionControl, doc = document;
  if (!MC) return;

  /* The hero sets --page-ink from its photo; the page already carries the same ink inline. */
  var hero = doc.querySelector(".mc-hero");
  if (hero) MC.mountHero(hero);

  /* The cover hero fills the screen under the NavBar. */
  var navEl = doc.querySelector(".mc-nav");
  function navHeight() { if (navEl) doc.documentElement.style.setProperty("--nav-h", navEl.offsetHeight + "px"); }
  navHeight();
  window.addEventListener("resize", navHeight);

  /* True-colour halftone: one dot screen in which every dot takes the picture's own colour.
     On paper, a dot of colour C covering a share a of its cell reads as a*C + (1-a)*paper.
     The dot grows with the darkness of the picture there (the halftone), but never below the share
     the colour needs; C is then the colour that, at that size, gives back the picture's colour.
     Dots stay close to the real colour instead of turning black, and light parts stay open paper. */
  function printTrueColour(canvas, img) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    canvas.width = w; canvas.height = h;
    var cs = getComputedStyle(doc.documentElement);
    var cell = (parseFloat(canvas.getAttribute("data-cell")) || parseFloat(cs.getPropertyValue("--cell-hero")) || 6) * dpr;
    var paper = hex(cs.getPropertyValue("--paper").trim() || "#f6f3ec");
    var focus = (canvas.getAttribute("data-focus") || "50% 50%").split(" ").map(function (v) { return parseFloat(v) / 100; });

    /* The picture, scaled to cover the canvas around its focus point. */
    var src = doc.createElement("canvas"); src.width = w; src.height = h;
    var sctx = src.getContext("2d"), iw = img.naturalWidth, ih = img.naturalHeight;
    var k = Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k;
    /* soften at a third of a dot, so compression blocks in a small source do not print as squares */
    sctx.filter = "blur(" + Math.round(cell / 3) + "px)";
    sctx.drawImage(img, (w - dw) * focus[0], (h - dh) * focus[1], dw, dh);
    sctx.filter = "none";
    var px = sctx.getImageData(0, 0, w, h).data;

    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgb(" + paper.join(",") + ")"; ctx.fillRect(0, 0, w, h);
    var ang = (parseFloat(cs.getPropertyValue("--angle-ink")) || 15) * Math.PI / 180, cos = Math.cos(ang), sin = Math.sin(ang);
    var half = Math.ceil(Math.hypot(w, h) / 2 / cell) + 1, cx = w / 2, cy = h / 2, s = Math.max(1, Math.round(cell / 4));
    for (var j = -half; j <= half; j++) {
      for (var i = -half; i <= half; i++) {
        var gx = (i + 0.5) * cell, gy = (j + 0.5) * cell;
        var x = cx + gx * cos - gy * sin, y = cy + gx * sin + gy * cos;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        /* the picture's colour around the dot */
        var r = 0, g = 0, b = 0, n = 0;
        for (var dy = -s; dy <= s; dy += s) for (var dx = -s; dx <= s; dx += s) {
          var xx = Math.min(w - 1, Math.max(0, Math.round(x + dx))), yy = Math.min(h - 1, Math.max(0, Math.round(y + dy))), q = (yy * w + xx) * 4;
          r += px[q]; g += px[q + 1]; b += px[q + 2]; n++;
        }
        var c = [r / n, g / n, b / n], need = 0;
        for (var t = 0; t < 3; t++) need = Math.max(need, (paper[t] - c[t]) / paper[t]);
        if (need <= 0.03) continue;
        var dark = 1 - (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
        var a = Math.min(1, Math.max(need, 0.22 + 0.78 * Math.sqrt(dark)));
        var col = [0, 1, 2].map(function (t) { return Math.round(Math.min(255, Math.max(0, paper[t] + (c[t] - paper[t]) / a))); });
        /* the radius that covers a share a of the cell; past a quarter-circle fit the dots overlap */
        var rad = a <= Math.PI / 4 ? cell * Math.sqrt(a / Math.PI) : cell * (0.5 + 0.21 * (a - Math.PI / 4) / (1 - Math.PI / 4));
        ctx.fillStyle = "rgb(" + col.join(",") + ")";
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      }
    }
    canvas.dataset.halftone = "ok";
  }
  function hex(v) { v = v.replace("#", ""); return [0, 2, 4].map(function (i) { return parseInt(v.substr(i, 2), 16); }); }

  [].forEach.call(doc.querySelectorAll("canvas[data-print]"), function (canvas) {
    var img = new Image(), t = 0;
    function draw() { if (img.naturalWidth) printTrueColour(canvas, img); }
    img.onload = draw; img.src = canvas.getAttribute("data-print");
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(t); t = setTimeout(draw, 120); }).observe(canvas);
  });

  /* Project art: each project's photo, printed in the page ink (or its own, with data-ink). */
  [].forEach.call(doc.querySelectorAll("canvas[data-photo]"), function (canvas) {
    var src = canvas.getAttribute("data-photo");
    var img = new Image(), t = 0;
    function draw() { MC.Halftone.render(canvas, src ? img : MC.Halftone.placeholder(600, 450), { cell: 5, misregister: 2, ink: canvas.getAttribute("data-ink") || undefined, levels: canvas.getAttribute("data-levels") !== "off" }); }
    if (src) { img.onload = draw; img.src = src; } else draw();
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(t); t = setTimeout(draw, 120); }).observe(canvas);
  });

  /* Project poster: the picture as a duotone of the poster's darker shade and black. */
  /* With data-fx="drift" the colour plate is its own canvas: it starts out of register and
     steps into place at 12 frames a second (on twos), as the CSS for .mc-poster__plate says. */
  [].forEach.call(doc.querySelectorAll("canvas[data-poster]"), function (canvas) {
    var img = new Image(), t = 0, drift = canvas.getAttribute("data-fx") === "drift", plateCanvas = null;
    if (drift) {
      plateCanvas = doc.createElement("canvas");
      plateCanvas.className = "mc-poster__print mc-poster__plate";
      plateCanvas.setAttribute("aria-hidden", "true");
      canvas.parentNode.insertBefore(plateCanvas, canvas);
      /* dark dots multiply over the colour plate; light dots (Iris) sit on top as they are */
      if (!canvas.getAttribute("data-key")) canvas.classList.add("mc-poster__key");
    }
    function draw() {
      var o = { cell: 5, misregister: 2, ink: canvas.getAttribute("data-shade"), key: canvas.getAttribute("data-key") || undefined, levels: canvas.getAttribute("data-levels") !== "off" };
      if (!drift) { MC.Halftone.render(canvas, img, o); return; }
      MC.Halftone.render(plateCanvas, img, Object.assign({}, o, { mode: "mono", misregister: 0 }));
      MC.Halftone.render(canvas, img, Object.assign({}, o, { ink: "rgba(0,0,0,0)", misregister: 0 }));
      plateCanvas.classList.add("is-printed");
    }
    img.onload = draw; img.src = canvas.getAttribute("data-poster");
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(t); t = setTimeout(draw, 120); }).observe(canvas);
  });

  /* Copy the address, with a short note. */
  var toast = doc.getElementById("toast"), tid = 0;
  function say(text) {
    if (!toast) return;
    toast.textContent = text; toast.hidden = false;
    clearTimeout(tid); tid = setTimeout(function () { toast.hidden = true; }, 2400);
  }
  [].forEach.call(doc.querySelectorAll("[data-copy]"), function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { say("Address copied."); }, function () { say(text); });
      } else { say(text); }
    });
  });
})();
