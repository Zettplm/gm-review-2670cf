(function () {
  const configNode = document.getElementById("page-config");
  const config = configNode ? JSON.parse(configNode.textContent) : {};
  const destination = config.destination;
  const pageOpenedAt = new Date();
  const pageSessionId = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const advertorialId = config.advertorialId || "advertorial";
  // Cod scurt de brand pentru cockpit: "mentor" / "bac".
  const BRAND_CODES = { "genius-mentor": "mentor", "genius-bac": "bac" };
  const brandCode = BRAND_CODES[config.brand] || config.brand || "unknown";
  // Lățime zero = fără fereastră reală (headless, prerender): raportăm "unknown", nu "mobile".
  const viewportWidth = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
  const viewportClass = viewportWidth === 0 ? "unknown" : viewportWidth < 768 ? "mobile" : "desktop";
  const allowedParams = [
    "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
    "fbclid", "gclid", "ttclid", "click_id"
  ];
  const sourceParams = new URLSearchParams(window.location.search);
  const isPdfExport = sourceParams.get("export") === "pdf";
  if (isPdfExport) document.documentElement.classList.add("pdf-export");

  let target = null;
  if (destination) {
    target = new URL(destination, window.location.href);
    allowedParams.forEach((name) => {
      if (sourceParams.has(name)) target.searchParams.set(name, sourceParams.get(name));
    });
    // Legătura cu comenzile din magazin (Shopify landingPage): pagina și sesiunea.
    target.searchParams.set("adv", advertorialId);
    target.searchParams.set("advs", pageSessionId);
  }

  window.dataLayer = window.dataLayer || [];
  const emittedScrollDepths = new Set();

  function emit(event) {
    const payload = Object.assign({
      advertorial_id: advertorialId,
      brand: brandCode,
      page_session_id: pageSessionId,
      timestamp: new Date().toISOString()
    }, event);
    window.dataLayer.push(payload);
    if (config.trackingEndpoint) {
      const body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        // text/plain evită preflight-ul CORS; receptorul acceptă ambele tipuri.
        navigator.sendBeacon(config.trackingEndpoint, new Blob([body], { type: "text/plain" }));
      } else {
        fetch(config.trackingEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: true
        }).catch(function () {});
      }
    }
    // Pixelul Meta, dacă este încărcat: evenimente personalizate, ca să nu se amestece cu evenimentele standard ale magazinului.
    // PageView pleacă din codul pixelului din <head>. O eroare aici nu are voie să oprească restul paginii.
    try {
      if (typeof window.fbq === "function") {
        if (payload.event === "advertorial_cta_click") {
          window.fbq("trackCustom", "AdvertorialCTAClick", {
            advertorial_id: advertorialId,
            cta_id: payload.cta_id,
            cta_kind: payload.cta_kind,
            cta_index: payload.cta_index
          });
        } else if (payload.event === "advertorial_scroll_depth") {
          window.fbq("trackCustom", "AdvertorialScroll" + payload.depth_percent, { advertorial_id: advertorialId });
        }
      }
    } catch (error) {}
  }

  emit({
    event: "advertorial_page_view",
    landing_url: window.location.href,
    destination: target ? target.toString() : null,
    referrer: document.referrer || null,
    viewport: viewportClass,
    opened_at: pageOpenedAt.toISOString()
  });

  const ctaLinks = Array.from(document.querySelectorAll("[data-cta-id]"));
  ctaLinks.forEach((link, position) => {
    if (target) link.href = target.toString();
    const ctaId = link.dataset.ctaId;
    const ctaKind = ctaId === "sticky" ? "sticky" : ctaId === "offer-final" ? "offer" : "contextual";
    link.addEventListener("click", () => emit({
      event: "advertorial_cta_click",
      cta_id: ctaId,
      cta_kind: ctaKind,
      cta_index: position + 1,
      cta_total: ctaLinks.length,
      destination: target ? target.toString() : link.href
    }));
  });

  const sticky = document.getElementById("sticky-row");
  const stickyThreshold = Number(config.stickyThresholdPercent || 50);
  function updateScrollState() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
    if (sticky) {
      sticky.classList.toggle("sticky-visible", !isPdfExport && percent >= stickyThreshold);
    }
    [25, 50, 75, 90].forEach((depth) => {
      if (percent >= depth && !emittedScrollDepths.has(depth)) {
        emittedScrollDepths.add(depth);
        emit({ event: "advertorial_scroll_depth", depth_percent: depth });
      }
    });
  }
  updateScrollState();
  window.addEventListener("scroll", updateScrollState, { passive: true });
  window.addEventListener("resize", updateScrollState);

  function bucharestCalendarParts(date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit",
      timeZone: config.publicationTimezone || "Europe/Bucharest"
    }).formatToParts(date);
    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
  }

  function publicationDate(now) {
    const publication = config.publication || {};
    if (publication.mode === "fixed" && publication.date) return publication.date;
    if (publication.mode === "current_day") {
      return new Intl.DateTimeFormat("ro-RO", {
        day: "numeric", month: "long", year: "numeric",
        timeZone: publication.timezone || "Europe/Bucharest"
      }).format(now);
    }
    const parts = bucharestCalendarParts(now);
    const relativeDays = Number(publication.relativeDays == null ? 1 : publication.relativeDays);
    const calendarDate = new Date(Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day) - relativeDays
    ));
    return new Intl.DateTimeFormat("ro-RO", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
    }).format(calendarDate);
  }

  function updateDynamicDateTime() {
    const now = new Date();
    const publication = config.publication || {};
    document.querySelectorAll("[data-dynamic-date]").forEach((node) => {
      node.textContent = publicationDate(now);
    });
    document.querySelectorAll("[data-dynamic-time]").forEach((node) => {
      node.textContent = publication.time || "21:47";
    });
    const offerUpdate = new Intl.DateTimeFormat("ro-RO", {
      day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false,
      timeZone: publication.timezone || "Europe/Bucharest"
    }).format(now);
    document.querySelectorAll("[data-offer-update]").forEach((node) => {
      node.textContent = `${offerUpdate}, ora României`;
    });
    document.querySelectorAll("[data-dynamic-year]").forEach((node) => {
      node.textContent = String(now.getFullYear());
    });
  }
  updateDynamicDateTime();
  window.setInterval(updateDynamicDateTime, 30000);
})();
