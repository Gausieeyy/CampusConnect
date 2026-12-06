// CampusConnect effects: visuals only, never touches app logic.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2500); };

  // 1. Particle network background (green / gold / peach)
  const cv = $("#stars"), g = cv.getContext("2d"), cols = ["#3dff9a", "#f4e75f", "#ffb48a", "#e8b94a"];
  let W, H, mouse = { x: -999, y: -999 }, ps = [];
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; ps = Array.from({ length: Math.min(80, (W * H) / 20000 | 0) }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, r: Math.random() * 1.6 + .6, c: cols[Math.random() * 4 | 0] })); };
  addEventListener("resize", size); size();
  addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  (function draw() {
    g.clearRect(0, 0, W, H);
    ps.forEach((p, i) => {
      if (!reduce) { p.x += p.vx; p.y += p.vy; }
      if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
      g.globalAlpha = .75; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill();
      for (let j = i + 1; j < ps.length; j++) { const q = ps[j], d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 120) { g.globalAlpha = (1 - d / 120) * .18; g.strokeStyle = "#3dff9a"; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); } }
      const m = Math.hypot(p.x - mouse.x, p.y - mouse.y); if (m < 160) { g.globalAlpha = (1 - m / 160) * .5; g.strokeStyle = "#f4e75f"; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(mouse.x, mouse.y); g.stroke(); }
    });
    if (!reduce && !document.hidden) requestAnimationFrame(draw); else if (!reduce) setTimeout(() => requestAnimationFrame(draw), 500);
  })();

  // 2. Stat numbers count up
  const statObs = new MutationObserver(ms => ms.forEach(m => countUp(m.target)));
  function countUp(el) {
    const to = parseInt(el.textContent, 10); if (isNaN(to) || reduce) return;
    const from = parseInt(el.dataset.shown || 0, 10); if (from === to) return;
    cancelAnimationFrame(el._raf); const t0 = performance.now();
    const step = now => { const p = Math.min(1, (now - t0) / 900), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); el.dataset.shown = v; el.textContent = v; statObs.takeRecords(); if (p < 1) el._raf = requestAnimationFrame(step); };
    el._raf = requestAnimationFrame(step);
  }
  ["#stat-active", "#stat-lost", "#stat-recovered"].forEach(s => statObs.observe($(s), { childList: true }));

  // 3. Scroll reveal
  const io = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
  if (io) $$(".stat-card,.steps article,.section-heading,.page-intro,.report-form,.side-note").forEach((el, i) => { el.classList.add("reveal"); el.style.setProperty("--d", (i % 3) * .08 + "s"); io.observe(el); });

  // 4. Card spotlight + 3D tilt
  if (fine && !reduce) {
    document.addEventListener("pointermove", e => {
      const c = e.target.closest?.(".listing-card"); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--cx", x * 100 + "%"); c.style.setProperty("--cy", y * 100 + "%");
      c.style.setProperty("--ry", (x - .5) * 8 + "deg"); c.style.setProperty("--rx", -(y - .5) * 8 + "deg");
    });
    document.addEventListener("pointerout", e => { const c = e.target.closest?.(".listing-card"); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); } });
  }

  // 5. Button ripple
  document.addEventListener("click", e => {
    const b = e.target.closest?.(".btn"); if (!b || reduce) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), d = document.createElement("span");
    d.className = "ripple"; d.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(d); setTimeout(() => d.remove(), 600);
  });

  // 6. Warp sweep on every page change
  const warp = $("#warp");
  new MutationObserver(ms => {
    if (reduce || !ms.some(m => m.target.classList.contains("page") && !m.target.hidden)) return;
    warp.classList.remove("go"); void warp.offsetWidth; warp.classList.add("go");
  }).observe($(".container"), { subtree: true, attributes: true, attributeFilter: ["hidden"] });

  // 7. Scroll progress bar
  const bar = document.createElement("div"); bar.id = "scroll-bar"; document.body.appendChild(bar);
  addEventListener("scroll", () => { const h = document.documentElement; bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) * 100 + "%"; }, { passive: true });

  // 8. Press "/" to search
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('.nav-link[data-page="browse"]').click(); setTimeout(() => $("#search-input").focus(), 80); }
  });

  // 9. Share button on item page
  new MutationObserver(() => {
    const box = $("#detail-content"), panel = box.querySelector(".detail-panel");
    if (!panel || panel.querySelector(".share-btn")) return;
    const title = box.querySelector("h2")?.textContent || "an item";
    const b = document.createElement("button"); b.className = "btn btn-outline share-btn"; b.textContent = "Share ↗";
    b.onclick = async () => {
      const d = { title: "CampusConnect", text: `Campus lost & found: ${title}`, url: location.href };
      try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(`${d.text} — ${d.url}`); toast("Link copied!"); } } catch {}
    };
    panel.appendChild(b);
  }).observe($("#detail-content"), { childList: true });

  // 10. Confetti when an item is marked recovered
  function confetti() {
    if (reduce) return;
    const c = document.createElement("canvas"); c.id = "confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext("2d"), ps2 = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * .6, vx: (Math.random() - .5) * 17, vy: -Math.random() * 16 - 4, s: Math.random() * 8 + 4, c: cols[Math.random() * 4 | 0], r: Math.random() * 6 }));
    let f = 0;
    (function tick() { x.clearRect(0, 0, c.width, c.height); ps2.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); x.restore(); }); if (++f < 140) requestAnimationFrame(tick); else c.remove(); })();
  }
  new MutationObserver(() => { if ($("#toast").textContent === "Marked as recovered.") confetti(); }).observe($("#toast"), { childList: true });
})();
