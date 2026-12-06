// CampusConnect premium effects: pure visual polish, never touches app logic.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2500); };

  // 1. Dark / light theme (remembered in the browser)
  const root = document.documentElement;
  let saved = null; try { saved = localStorage.getItem("cc-theme"); } catch {}
  const btn = document.createElement("button");
  btn.className = "icon-btn"; btn.setAttribute("aria-label", "Toggle dark mode");
  const setTheme = t => {
    root.dataset.theme = t; btn.textContent = t === "dark" ? "☀️" : "🌙";
    try { localStorage.setItem("cc-theme", t); } catch {}
    const m = $('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#0a1020" : "#14213d";
  };
  btn.onclick = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark");
  $(".topbar").insertBefore(btn, $("#auth-area"));
  setTheme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  // 2. Stat numbers count up
  const statObs = new MutationObserver(ms => ms.forEach(m => countUp(m.target)));
  function countUp(el) {
    const to = parseInt(el.textContent, 10);
    if (isNaN(to) || reduce) return;
    const from = parseInt(el.dataset.shown || 0, 10);
    if (from === to) return;
    cancelAnimationFrame(el._raf);
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / 900), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      el.dataset.shown = v; el.textContent = v; statObs.takeRecords(); // ignore our own writes
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }
  ["#stat-active", "#stat-lost", "#stat-recovered"].forEach(s => statObs.observe($(s), { childList: true }));

  // 3. Scroll-reveal for sections
  const io = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  if (io) $$(".stat-card,.steps article,.section-heading,.page-intro,.report-form,.side-note").forEach((el, i) => {
    el.classList.add("reveal"); el.style.setProperty("--d", (i % 3) * 0.08 + "s"); io.observe(el);
  });

  // 4. 3D tilt on cards (mouse devices only)
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !reduce) {
    document.addEventListener("pointermove", e => {
      const c = e.target.closest?.(".listing-card"); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty("--ry", x * 8 + "deg"); c.style.setProperty("--rx", -y * 8 + "deg");
    });
    document.addEventListener("pointerout", e => {
      const c = e.target.closest?.(".listing-card");
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
    });
  }

  // 5. Button ripple
  document.addEventListener("click", e => {
    const b = e.target.closest?.(".btn"); if (!b || reduce) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), d = document.createElement("span");
    d.className = "ripple";
    d.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(d); setTimeout(() => d.remove(), 600);
  });

  // 6. Scroll progress bar
  const bar = document.createElement("div"); bar.id = "scroll-bar"; document.body.appendChild(bar);
  addEventListener("scroll", () => {
    const h = document.documentElement;
    bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) * 100 + "%";
  }, { passive: true });

  // 7. Press "/" to search
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
      e.preventDefault(); $('.nav-link[data-page="browse"]').click(); setTimeout(() => $("#search-input").focus(), 60);
    }
  });

  // 8. Share button on item detail page
  new MutationObserver(() => {
    const box = $("#detail-content"), panel = box.querySelector(".detail-panel");
    if (!panel || panel.querySelector(".share-btn")) return;
    const title = box.querySelector("h2")?.textContent || "an item";
    const b = document.createElement("button"); b.className = "btn btn-outline share-btn"; b.textContent = "Share ↗";
    b.onclick = async () => {
      const data = { title: "CampusConnect", text: `Campus lost & found: ${title}`, url: location.href };
      try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(`${data.text} — ${data.url}`); toast("Link copied!"); } } catch {}
    };
    panel.appendChild(b);
  }).observe($("#detail-content"), { childList: true });

  // 9. Confetti when an item is marked recovered
  function confetti() {
    if (reduce) return;
    const c = document.createElement("canvas"); c.id = "confetti"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const g = c.getContext("2d"), cols = ["#315ee8", "#a06bff", "#16865d", "#f5a623", "#ff6b6b"];
    const ps = Array.from({ length: 130 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.6, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 4, s: Math.random() * 8 + 4, c: cols[(Math.random() * 5) | 0], r: Math.random() * 6 }));
    let f = 0;
    (function tick() {
      g.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); g.restore(); });
      if (++f < 140) requestAnimationFrame(tick); else c.remove();
    })();
  }
  new MutationObserver(() => { if ($("#toast").textContent === "Marked as recovered.") confetti(); }).observe($("#toast"), { childList: true });
})();
