// en-sp1 v3 extras. The measurement runtime is Alexian's script.js (untouched); this file adds the sales-page UI:
// carousels (swipe + scroll-snap, arrows on desktop, dots), the gallery thumbnails, and the mobile sticky bar.
(function () {
  var isPdf = /[?&]export=pdf/.test(location.search);
  if (isPdf) document.documentElement.style.scrollBehavior = "auto";  // full-page captures scroll to 0 instantly
  var offer = document.getElementById("oferta");
  var price = offer ? Number(offer.getAttribute("data-offer-price")) : 0;
  try { if (window.fbq) fbq("track", "ViewContent", { content_name: "pachet-evaluarea-nationala", content_type: "product", value: price, currency: "RON" }); } catch (e) {}
  document.querySelectorAll("[data-scroll-cta]").forEach(function (a) {
    a.addEventListener("click", function () { try { if (window.fbq) fbq("trackCustom", "ScrollToOffer", { cta: a.dataset.scrollCta }); } catch (e) {} });
  });
  var buy = document.querySelector('[data-cta-id="offer-final"]');
  if (buy) buy.addEventListener("click", function () { try { if (window.fbq) fbq("trackCustom", "ClickToStore", {}); } catch (e) {} });

  var SVG = { prev: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
              next: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' };

  function step(c) {
    var items = c.querySelectorAll(".ctrack > *");
    return items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : c.clientWidth;
  }
  function index(c) { return Math.round(c.scrollLeft / Math.max(step(c), 1)); }

  document.querySelectorAll("[data-carousel]").forEach(function (c) {
    var items = c.querySelectorAll(".ctrack > *");
    if (items.length < 2) return;
    var wrap = document.createElement("div"); wrap.className = "cwrap";
    c.parentNode.insertBefore(wrap, c); wrap.appendChild(c);
    ["prev", "next"].forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "cnav " + k;
      b.setAttribute("aria-label", k === "prev" ? "Înapoi" : "Înainte"); b.innerHTML = SVG[k];
      b.addEventListener("click", function () { c.scrollBy({ left: (k === "prev" ? -1 : 1) * step(c), behavior: "smooth" }); });
      wrap.appendChild(b);
    });
    var dots = null;
    if (!c.hasAttribute("data-nodots")) {
      dots = document.createElement("div"); dots.className = "cdots";
      items.forEach(function (_, i) { var d = document.createElement("i"); if (!i) d.className = "on"; dots.appendChild(d); });
      wrap.after(dots);
    }
    function upd() {
      var i = index(c), max = c.scrollWidth - c.clientWidth - 2;
      wrap.querySelector(".prev").disabled = c.scrollLeft <= 2;
      wrap.querySelector(".next").disabled = c.scrollLeft >= max;
      if (dots) dots.querySelectorAll("i").forEach(function (d, k) { d.className = k === i ? "on" : ""; });
      c.dispatchEvent(new CustomEvent("slide", { detail: i }));
    }
    c.addEventListener("scroll", function () { window.requestAnimationFrame(upd); }, { passive: true });
    upd();
  });

  // gallery thumbnails <-> main carousel
  document.querySelectorAll("[data-gallery]").forEach(function (g) {
    var c = g.querySelector("[data-carousel]"), thumbs = g.querySelectorAll(".gthumb"), strip = g.querySelector(".gthumbs");
    thumbs.forEach(function (t) {
      t.addEventListener("click", function () { c.scrollTo({ left: Number(t.dataset.i) * step(c), behavior: "smooth" }); });
    });
    c.addEventListener("slide", function (ev) {
      thumbs.forEach(function (t, k) {
        var on = k === ev.detail; t.classList.toggle("on", on);
        if (on) strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.clientWidth / 2, behavior: "smooth" });
      });
    });
  });

  // mobile sticky bar: visible once S5 has scrolled past, hidden while any part of #oferta is on screen
  var bar = document.getElementById("buybar"), s5 = document.getElementById("s5");
  if (!bar || !s5 || !offer || isPdf || !("IntersectionObserver" in window)) return;
  var past = false, onOffer = false;
  function sync() { bar.classList.toggle("show", past && !onOffer); }
  // position check on scroll (an IntersectionObserver misses jumps that skip over S5 entirely)
  var ticking = false;
  function check() { ticking = false; past = s5.getBoundingClientRect().bottom < 0; sync(); }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  window.addEventListener("resize", check);
  check();
  new IntersectionObserver(function (es) { onOffer = es[0].isIntersecting; sync(); }, { threshold: 0 }).observe(offer);
})();
