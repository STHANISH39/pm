/* Penta Minds — GSAP ScrollTrigger + API client */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  $("#year").textContent = new Date().getFullYear();

  /* ---------- tiny helpers ---------- */
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text; // textContent only: API data is never injected as HTML
    return n;
  };
  const api = async (path, opts) => {
    try {
      const r = await fetch(path, opts);
      const data = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data };
    } catch (e) {
      return { ok: false, status: 0, data: {} };
    }
  };
  const fmtDate = (d) => {
    if (!d) return "To be announced";
    const dt = new Date(d + "T00:00:00");
    return isNaN(dt) ? "To be announced" : dt.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  };
  const fmtTime = (t) => (t ? t.slice(0, 5) : "To be announced");

  /* ---------- nav / menu ---------- */
  const nav = $("#nav"), menuBtn = $("#menuToggle"), navPanel = $("#primaryNav");
  const setMenu = (open) => {
    navPanel.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  $$("a", navPanel).forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  /* ---------- dialogs & forms ---------- */
  $$("[data-open]").forEach((b) =>
    b.addEventListener("click", (e) => { e.preventDefault(); const d = document.getElementById(b.dataset.open); d && d.showModal(); })
  );
  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    $$("[data-close]", d).forEach((b) => b.addEventListener("click", () => d.close()));
  });

  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  function wireForm(form, url) {
    const msg = $(".form-msg", form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.className = "form-msg";
      const body = Object.fromEntries(new FormData(form).entries());
      for (const f of $$("[required]", form)) {
        if (!String(body[f.name] || "").trim()) { msg.textContent = "Please fill in all required fields."; msg.classList.add("err"); f.focus(); return; }
      }
      if (!emailOk(body.email || "")) { msg.textContent = "Enter a valid email address."; msg.classList.add("err"); return; }
      const submit = $("[type=submit]", form);
      submit.disabled = true; msg.textContent = "Sending…";
      const url2 = typeof url === "function" ? url(body) : url;
      const res = await api(url2, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      submit.disabled = false;
      if (res.ok) {
        msg.textContent = res.data.message || "Done. Thank you!"; msg.classList.add("ok");
        form.reset();
        setTimeout(() => form.closest("dialog").close(), 1800);
      } else {
        msg.textContent = res.data.error || (res.status === 0 ? "Could not reach the server. Check your connection and try again." : "Something went wrong. Try again.");
        msg.classList.add("err");
      }
    });
  }
  wireForm($("#joinForm"), "/api/applications");
  wireForm($("#eventForm"), (b) => `/api/events/${encodeURIComponent(b.event_id)}/register`);

  /* ---------- dynamic data (MySQL via Flask) ---------- */
  const refreshSoon = (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => hasGSAP && ScrollTrigger.refresh(), 120); }; })();

  async function loadStats() {
    const { data } = await api("/api/stats");
    const stats = data.stats || {};
    const keys = Object.keys(stats);
    const boxes = $$(".stat");
    if (!keys.length) { boxes.forEach((b) => b.classList.add("empty")); $("#statsEmpty").hidden = false; return; }
    boxes.forEach((box) => {
      const v = stats[box.dataset.key];
      const out = $("b", box);
      if (v == null) { box.hidden = true; return; }
      const target = Number(v);
      if (!hasGSAP || matchMedia("(prefers-reduced-motion: reduce)").matches) { out.textContent = target.toLocaleString(); return; }
      const o = { n: 0 };
      ScrollTrigger.create({
        trigger: box, start: "top 85%", once: true,
        onEnter: () => gsap.to(o, { n: target, duration: 1.6, ease: "power2.out", onUpdate: () => (out.textContent = Math.round(o.n).toLocaleString()) }),
      });
    });
  }

  async function loadAchievements() {
    const { data } = await api("/api/achievements");
    const box = $("#achievements");
    (data.achievements || []).forEach((a) => {
      const c = el("article", "card");
      if (a.year) c.appendChild(el("span", "tag", String(a.year)));
      c.appendChild(el("h4", null, a.title));
      if (a.description) c.appendChild(el("p", null, a.description));
      box.appendChild(c);
    });
  }

  async function loadChapters() {
    const { data } = await api("/api/chapters");
    const list = data.chapters || [];
    const box = $("#chapterList");
    $("#chaptersEmpty").hidden = list.length > 0;
    list.forEach((ch) => {
      const c = el("article", "card");
      if (ch.logo_url) { const i = el("img", "logo"); i.src = ch.logo_url; i.alt = `${ch.institution_name} logo`; i.loading = "lazy"; c.appendChild(i); }
      c.appendChild(el("span", "tag", ch.status || "Active"));
      c.appendChild(el("h4", null, ch.institution_name));
      c.appendChild(el("div", "meta")).textContent = [ch.city, ch.location].filter(Boolean).join(", ");
      if (ch.introduction) c.appendChild(el("p", null, ch.introduction));
      if (ch.activities) c.appendChild(el("p", null, "Activities: " + ch.activities));
      if (ch.leadership) c.appendChild(el("p", null, "Leadership: " + ch.leadership));
      box.appendChild(c);
    });
  }

  function eventCard(ev, sample = false) {
    const c = el("article", "card" + (sample ? " sample" : ""));
    c.appendChild(el("span", "tag", ev.category || "Event"));
    c.appendChild(el("h4", null, ev.title));
    if (ev.description) c.appendChild(el("p", null, ev.description));
    const m = el("div", "meta");
    m.appendChild(el("span", null, "Date: " + fmtDate(ev.event_date)));
    m.appendChild(el("span", null, "Time: " + fmtTime(ev.event_time)));
    m.appendChild(el("span", null, "Online / Venue: " + (ev.location || "To be announced")));
    if (ev.organizer) m.appendChild(el("span", null, "Organizer: " + ev.organizer));
    if (ev.registration_deadline) m.appendChild(el("span", null, "Register by: " + fmtDate(ev.registration_deadline)));
    c.appendChild(m);
    if (sample) {
      c.appendChild(el("p", "sample-note", "Sample event — not an officially scheduled event."));
    } else {
      const b = el("button", "btn btn-teal btn-sm", "Register for event");
      b.type = "button";
      b.addEventListener("click", () => {
        const d = $("#eventDialog");
        $("[name=event_id]", d).value = ev.id;
        $("#eventTitle", d).textContent = "Register: " + ev.title;
        d.showModal();
      });
      c.appendChild(b);
    }
    return c;
  }

  async function loadEvents() {
    const { data } = await api("/api/events");
    const list = data.events || [];
    const box = $("#eventList");
    if (!list.length) {
      box.appendChild(eventCard({
        category: "Research Workshop", title: "Introduction to Research Methodology",
        description: "Learn how to identify research questions, explore research methods, understand basic data collection and structure research ideas.",
      }, true));
      return;
    }
    list.forEach((ev) => box.appendChild(eventCard(ev)));
  }

  async function loadTestimonials() {
    const { data } = await api("/api/testimonials");
    const list = data.testimonials || [];
    const box = $("#quoteList");
    if (!list.length) {
      const q = el("article", "quote sample");
      q.appendChild(el("blockquote", null, "“Joining a research community can provide opportunities to collaborate, learn new skills, explore ideas and grow through practical experiences.”"));
      const who = el("div", "who"); const w = el("div");
      w.appendChild(el("strong", null, "Student Name"));
      w.appendChild(el("span", null, "Institution Name · Division Name"));
      who.appendChild(w); q.appendChild(who);
      q.appendChild(el("p", "sample-note", "Example placeholder only — replaced by approved student quotations."));
      box.appendChild(q);
      return;
    }
    list.forEach((t) => {
      const q = el("article", "quote");
      q.appendChild(el("blockquote", null, `“${t.quote}”`));
      const who = el("div", "who");
      if (t.photo_url) { const i = el("img"); i.src = t.photo_url; i.alt = ""; i.loading = "lazy"; who.appendChild(i); }
      const w = el("div");
      w.appendChild(el("strong", null, t.student_name));
      w.appendChild(el("span", null, [t.institution, t.division, t.role].filter(Boolean).join(" · ")));
      who.appendChild(w); q.appendChild(who);
      if (t.highlight) q.appendChild(el("p", "sample-note", t.highlight));
      box.appendChild(q);
    });
  }

  const dataReady = Promise.all([loadStats(), loadAchievements(), loadChapters(), loadEvents(), loadTestimonials()]).then(refreshSoon);

  if (!hasGSAP) return; // page stays fully usable without animation

  /* ---------- scroll progress + nav behaviour ---------- */
  gsap.to("#progressBar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.2 } });
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle("solid", y > 40);
      const hide = y > 400 && self.direction === 1 && menuBtn.getAttribute("aria-expanded") !== "true";
      nav.style.transform = hide ? "translateY(-110%)" : "none";
    },
  });

  /* ---------- hero network (built in JS from five points) ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const cx = 260, cy = 260, R = 180;
  const labels = ["Research", "Collaboration", "Learning", "Leadership", "Innovation"];
  const colors = ["var(--amber)", "var(--teal)", "#ffffff", "var(--teal)", "var(--amber)"];
  const pts = labels.map((_, i) => {
    const a = (-90 + i * 72) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const side = c > 0.3 ? 1 : c < -0.3 ? -1 : 0;           // right / left / centre
    return {
      x: cx + R * c, y: cy + R * sn, anchor: side > 0 ? "start" : side < 0 ? "end" : "middle",
      lx: cx + R * c + side * 22, ly: cy + R * sn + (side ? 5 : sn < 0 ? -22 : 36),
    };
  });
  const edgesG = $("#edges"), nodesG = $("#nodes");
  const mk = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.appendChild(n); return n; };
  const edgeEls = [], diagEls = [], nodeEls = [], labelEls = [];
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; edgeEls.push(mk("line", { x1: pts[i].x, y1: pts[i].y, x2: pts[j].x, y2: pts[j].y }, edgesG)); }
  for (let i = 0; i < 5; i++) { const j = (i + 2) % 5; diagEls.push(mk("line", { class: "diag", x1: pts[i].x, y1: pts[i].y, x2: pts[j].x, y2: pts[j].y }, edgesG)); }
  const core = mk("circle", { cx, cy, r: 6, fill: "var(--amber)" }, nodesG);
  pts.forEach((p, i) => {
    nodeEls.push(mk("circle", { cx: p.x, cy: p.y, r: 11, fill: colors[i] }, nodesG));
    const t = mk("text", { x: p.lx, y: p.ly, "text-anchor": p.anchor }, nodesG); t.textContent = labels[i]; labelEls.push(t);
  });

  /* ---------- split hero title into words/chars ---------- */
  const title = $("#heroTitle");
  const full = title.textContent;
  title.setAttribute("aria-label", full);
  title.textContent = "";
  full.split(" ").forEach((word, wi, arr) => {
    const w = el("span", "w"); w.setAttribute("aria-hidden", "true");
    [...word].forEach((c) => w.appendChild(el("span", "ch", c)));
    title.appendChild(w);
    if (wi < arr.length - 1) title.appendChild(document.createTextNode(" "));
  });

  /* ---------- reveal words for "Why we started" ---------- */
  const rt = $("#revealText");
  const rtWords = rt.textContent.trim().split(/\s+/);
  rt.textContent = "";
  rtWords.forEach((w, i) => { rt.appendChild(el("span", "rw", w)); if (i < rtWords.length - 1) rt.appendChild(document.createTextNode(" ")); });

  const mm = gsap.matchMedia();

  /* ===== Motion enabled ===== */
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    // 1. hero entrance: one orchestrated sequence
    edgeEls.concat(diagEls).forEach((l) => { const len = l.getTotalLength(); gsap.set(l, { strokeDasharray: len, strokeDashoffset: len }); });
    const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
    intro
      .from(".tagline span", { yPercent: 120, opacity: 0, stagger: 0.12, duration: 0.7 })
      .from(".hero h1 .ch", { yPercent: 110, rotate: 6, opacity: 0, stagger: 0.018, duration: 0.8 }, "-=0.4")
      .from(".hero .lede, .hero .support, .hero .cta-row", { y: 24, opacity: 0, stagger: 0.12, duration: 0.7 }, "-=0.5")
      .to(edgeEls, { strokeDashoffset: 0, duration: 1.1, stagger: 0.1 }, 0.3)
      .from(nodeEls, { scale: 0, svgOrigin: undefined, transformOrigin: "50% 50%", stagger: 0.1, duration: 0.6, ease: "back.out(2)" }, 0.5)
      .from(labelEls, { opacity: 0, stagger: 0.1, duration: 0.6 }, 0.8)
      .to(diagEls, { strokeDashoffset: 0, duration: 1.4, stagger: 0.12 }, 1)
      .from(core, { scale: 0, transformOrigin: "50% 50%", duration: 0.6, ease: "back.out(3)" }, 1.4);

    // hero scrub: pentagon turns, labels stay upright, copy drifts away
    const heroTl = gsap.timeline({ scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 0.8 } });
    heroTl
      .to("#netGroup", { rotation: 72, svgOrigin: `${cx} ${cy}`, ease: "none" }, 0)
      .to("#network", { scale: 0.82, opacity: 0.35, ease: "none", transformOrigin: "50% 50%" }, 0)
      .to(".hero-copy", { yPercent: -14, opacity: 0.15, ease: "none" }, 0)
      .to(".scroll-cue", { opacity: 0 }, 0);
    labelEls.forEach((t, i) => heroTl.to(t, { rotation: -72, svgOrigin: `${pts[i].lx} ${pts[i].ly}`, ease: "none" }, 0));

    // section headings: masked rise (one consistent treatment)
    $$(".section h2, .divisions h2, .join h2").forEach((h) => {
      gsap.from(h, { yPercent: 40, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: h, start: "top 88%", once: true } });
    });

    // about: focus items cascade in
    gsap.from(".focus", { x: 40, opacity: 0, stagger: 0.12, duration: 0.7, ease: "power2.out", scrollTrigger: { trigger: "#focusList", start: "top 75%", once: true } });

    // why: words light up as you scroll
    gsap.to("#revealText .rw", { opacity: 1, stagger: 0.5, ease: "none", scrollTrigger: { trigger: "#revealText", start: "top 80%", end: "bottom 45%", scrub: true } });
    gsap.from(".mv-card.mission", { xPercent: -12, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: ".mv", start: "top 80%", once: true } });
    gsap.from(".mv-card.vision", { xPercent: 12, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: ".mv", start: "top 80%", once: true } });
    gsap.from(".why-points li", { scaleX: 0, transformOrigin: "0 50%", stagger: 0.1, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: ".why-points", start: "top 85%", once: true } });
  });

  /* ===== Desktop only ===== */
  mm.add("(min-width: 961px) and (prefers-reduced-motion: no-preference)", () => {
    // opportunities: cards stack and recede
    const cards = $$(".stack-card");
    cards.forEach((card, i) => {
      if (i === cards.length - 1) return;
      gsap.to(card, {
        scale: 0.94, filter: "brightness(.93)", ease: "none",
        scrollTrigger: { trigger: cards[i + 1], start: "top bottom-=120", end: () => `top ${88 + (i + 1) * 22}px`, scrub: true },
      });
    });

    // divisions: pinned horizontal scroll
    const track = $("#divTrack"), meter = $("#divMeter"), sec = $("#divisions");
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.to(track, {
      x: () => -dist(), ease: "none",
      scrollTrigger: {
        trigger: sec, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (s) => gsap.set(meter, { scaleX: s.progress }),
      },
    });
    gsap.from(".div-card", { opacity: 0.35, scale: 0.94, stagger: 0.1, duration: 0.6, scrollTrigger: { trigger: sec, start: "top 60%", once: true } });
  });

  /* ===== Mobile: simple, short reveals instead of pinning ===== */
  mm.add("(max-width: 960px) and (prefers-reduced-motion: no-preference)", () => {
    $$(".div-card, .stack-card").forEach((c) => gsap.from(c, { y: 40, opacity: 0, duration: 0.7, ease: "power2.out", scrollTrigger: { trigger: c, start: "top 90%", once: true } }));
  });

  /* ===== Desktop pinned scroll needs native scroll if motion is reduced ===== */
  mm.add("(min-width: 961px) and (prefers-reduced-motion: reduce)", () => {
    $("#divisions").classList.add("native");
    return () => $("#divisions").classList.remove("native");
  });

  /* ===== Chapter process line (works everywhere motion is allowed) ===== */
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    gsap.to("#stepsFill", { scaleY: 1, ease: "none", scrollTrigger: { trigger: "#steps", start: "top 70%", end: "bottom 60%", scrub: true } });
    $$("#steps li").forEach((li) => ScrollTrigger.create({ trigger: li, start: "top 68%", toggleClass: { targets: li, className: "on" } }));
    gsap.to(".join-bg", { yPercent: 14, ease: "none", scrollTrigger: { trigger: "#join", start: "top bottom", end: "bottom top", scrub: true } });
    // cards that arrive from the database
    dataReady.then(() => {
      ScrollTrigger.batch(".cards-grid .card, .quote", {
        start: "top 90%", once: true,
        onEnter: (b) => gsap.from(b, { y: 30, opacity: 0, stagger: 0.1, duration: 0.6, ease: "power2.out" }),
      });
    });
  });

  mm.add("(prefers-reduced-motion: reduce)", () => {
    $("#progressBar").style.transform = "scaleX(1)";
    $$("#steps li").forEach((li) => li.classList.add("on"));
    $("#stepsFill").style.transform = "scaleY(1)";
  });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
