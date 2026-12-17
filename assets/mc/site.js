/* Wires the Mission Control pages: the hero, the card thumbnails and the copy button. */
(function () {
  "use strict";
  var MC = window.MissionControl, doc = document;
  if (!MC) return;

  /* The hero sets --page-ink from its photo; the page already carries the same ink inline. */
  var hero = doc.querySelector(".mc-hero");
  if (hero) MC.mountHero(hero);

  /* Card thumbnails: each project's photo, printed small in the page ink. */
  [].forEach.call(doc.querySelectorAll("canvas[data-photo]"), function (canvas) {
    var src = canvas.getAttribute("data-photo");
    var img = new Image(), t = 0;
    function draw() { MC.Halftone.render(canvas, src ? img : MC.Halftone.placeholder(600, 450), { cell: 5, misregister: 2, levels: canvas.getAttribute("data-levels") !== "off" }); }
    if (src) { img.onload = draw; img.src = src; } else draw();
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
