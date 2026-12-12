// Video testimonials: silent 3.5 s loops play like GIFs while on screen; tap = full video with sound in a modal.
(function () {
  var loops = document.querySelectorAll("video.vt-loop");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else { v.pause(); }
      });
    }, { rootMargin: "200px" });
    loops.forEach(function (v) { io.observe(v); });
  } else {
    loops.forEach(function (v) { v.src = v.dataset.src; });
  }
  var modal = document.getElementById("vt-modal");
  if (!modal) return;
  var player = modal.querySelector("video"), cap = modal.querySelector(".vt-cap");
  function close() { player.pause(); player.removeAttribute("src"); player.load(); modal.hidden = true; document.body.style.overflow = ""; }
  document.querySelectorAll("[data-vt-full]").forEach(function (b) {
    b.addEventListener("click", function () {
      player.src = b.dataset.vtFull; cap.textContent = b.dataset.vtCap || "";
      modal.hidden = false; document.body.style.overflow = "hidden";
      var p = player.play(); if (p && p.catch) p.catch(function () {});
      try { if (window.fbq) fbq("trackCustom", "TestimonialPlay", { video: b.dataset.vtId }); } catch (e) {}
    });
  });
  modal.addEventListener("click", function (e) { if (e.target === modal || e.target.closest(".vt-close")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) close(); });
})();
