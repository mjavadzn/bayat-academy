/* منطق مشترک سایت: تم، هدر، رندر کارت‌ها، کپی، فیلتر، جستجو */
(function () {
  "use strict";

  // ---- Theme (before paint handled by inline script; here just toggle) ----
  document.documentElement.dataset.theme =
    document.documentElement.dataset.theme || localStorage.getItem("theme") || "light";
  document.querySelectorAll(".theme-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("theme", next);
    });
  });

  // ---- Header ----
  const header = document.querySelector(".site-header");
  if (header) {
    addEventListener("scroll", function () {
      header.classList.toggle("scrolled", scrollY > 8);
    }, { passive: true });
  }
  const menuBtn = document.querySelector(".menu-btn");
  const mobileNav = document.querySelector(".mobile-nav");
  if (menuBtn && mobileNav) menuBtn.addEventListener("click", function () { mobileNav.classList.toggle("open"); });

  // mark active nav
  const path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("a[data-nav]").forEach(function (a) {
    const page = a.getAttribute("href").split("?")[0];
    if (page === path || (page === "prompts.html" && path === "" )) {
      if (a.dataset.nav === "always" || true) a.classList.add("active");
    }
  });

  // ---- Reveal on scroll ----
  const io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: .08 });
  document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

  // ---- Copy ----
  window.copyText = function (text, btn) {
    function done() {
      if (!btn) return;
      const old = btn.innerHTML;
      btn.classList.add("copied");
      btn.innerHTML = "✓ کپی شد";
      setTimeout(function () { btn.classList.remove("copied"); btn.innerHTML = old; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); done();
    }
    const toast = document.querySelector(".toast");
    if (toast) { toast.classList.add("show"); setTimeout(function () { toast.classList.remove("show"); }, 1600); }
  };

  // ---- Prompt card renderer ----
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function badgeType(t) {
    return '<span class="badge badge-type-' + t + '">' + ({ image: "🖼 تصویری", video: "🎬 ویدیویی", text: "📝 متنی" }[t]) + "</span>";
  }
  window.renderCard = function (p) {
    let visual;
    if (p.type === "image") visual = '<div class="ph" style="--pv1:' + p.pv[0] + ';--pv2:' + p.pv[1] + '">✦</div>';
    else if (p.type === "video") visual = '<div class="ph" style="--pv1:' + p.pv[0] + ';--pv2:' + p.pv[1] + '">▶</div><div class="play-overlay"><span>▶</span></div>';
    else visual = '<div class="ph-txt"><span></span><span></span><span></span><span></span></div>';
    const pv = p.prompt_fa.slice(0, 120);
    return '' +
      '<article class="p-card" data-id="' + p.id + '">' +
        '<div class="p-card-head">' +
          '<span class="badge badge-model">' + esc(p.models[0]) + '</span>' + badgeType(p.type) +
          (p.featured ? '<span class="badge badge-featured">★ منتخب</span>' : '') +
          '<button class="bookmark" title="ذخیره" aria-label="ذخیره">♡</button>' +
        '</div>' +
        '<a href="prompt.html?id=' + p.id + '" class="p-visual" aria-label="' + esc(p.title_fa) + '">' + visual + '</a>' +
        '<a href="prompt.html?id=' + p.id + '" class="p-card-body">' +
          '<h3>' + esc(p.title_fa) + '</h3>' +
          '<p class="desc">' + esc(p.desc_fa) + '</p>' +
          '<div class="p-meta"><span class="cat">' + esc(p.category) + '</span>' +
            '<span><i class="diff-dot diff-' + p.difficulty + '"></i>' + p.difficulty + '</span>' +
            '<span>🕐 ' + esc(p.updated) + '</span></div>' +
        '</a>' +
        '<div class="p-preview fa" dir="rtl">' + esc(pv) + '</div>' +
        '<div class="p-card-foot">' +
          '<button class="copy-btn" data-copy="' + esc(p.id) + '">⧉ کپی پرامپت</button>' +
          '<a class="details-btn" href="prompt.html?id=' + p.id + '">جزئیات ←</a>' +
          '<span class="uses">' + p.uses + ' کپی</span>' +
        '</div>' +
      '</article>';
  };
  document.addEventListener("click", function (e) {
    const btn = e.target.closest(".copy-btn[data-copy]");
    if (!btn) return;
    const p = PROMPTS.find(function (x) { return x.id === btn.dataset.copy; });
    if (p) copyText(p.prompt_fa, btn);
  });
  document.addEventListener("click", function (e) {
    const b = e.target.closest(".bookmark");
    if (!b) return;
    const id = b.dataset.id || b.closest("[data-id]")?.dataset.id;
    if (!id) return;
    const on = toggleBookmark(id);
    b.classList.toggle("on", on);
    b.textContent = on ? "♥" : "♡";
    b.title = on ? "حذف از ذخیره‌شده‌ها" : "ذخیره پرامپت";
  });

  // ---- Bookmarks (localStorage) ----
  const BM_KEY = "bayat_bookmarks";
  function getBookmarks() {
    try { return JSON.parse(localStorage.getItem(BM_KEY)) || []; } catch (e) { return []; }
  }
  function toggleBookmark(id) {
    const list = getBookmarks();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    localStorage.setItem(BM_KEY, JSON.stringify(list));
    // sync every bookmark button for this prompt on the page
    document.querySelectorAll('.bookmark').forEach(function (b) {
      const bid = b.dataset.id || b.closest("[data-id]")?.dataset.id;
      if (bid === id) { b.classList.toggle("on", i < 0); b.textContent = i < 0 ? "♥" : "♡"; }
    });
    return i < 0;
  }
  window.getBookmarks = getBookmarks;
  // reflect saved state on every bookmark button after render
  window.syncBookmarkButtons = function () {
    const saved = getBookmarks();
    document.querySelectorAll(".bookmark").forEach(function (b) {
      const id = b.dataset.id || b.closest("[data-id]")?.dataset.id;
      const on = id && saved.includes(id);
      if (!b.dataset.id && id) b.dataset.id = id;
      const want = on ? "♥" : "♡";
      const wasOn = b.classList.contains("on");
      if (b.textContent !== want) b.textContent = want;
      if (wasOn !== !!on) b.classList.toggle("on", !!on);
      const wantTitle = on ? "حذف از ذخیره‌شده‌ها" : "ذخیره پرامپت";
      if (b.title !== wantTitle) b.title = wantTitle;
      if (b.getAttribute("aria-label") !== wantTitle) b.setAttribute("aria-label", wantTitle);
    });
  };
  window.syncBookmarkButtons();
  // run after any dynamic re-render of cards, without reacting to our own writes
  let _syncing = false;
  new MutationObserver(function () {
    if (_syncing) return;
    _syncing = true;
    setTimeout(function () { window.syncBookmarkButtons(); _syncing = false; }, 0);
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });

  // ---- Banner slider ----
  const slider = document.querySelector(".banner-slider");
  if (slider) {
    const slides = slider.querySelectorAll(".slide");
    const dots = slider.querySelectorAll(".banner-dots button");
    let i = 0, timer;
    function show(n) {
      slides.forEach(function (s, k) { s.classList.toggle("active", k === n); });
      dots.forEach(function (d, k) { d.classList.toggle("active", k === n); });
      i = n;
    }
    function auto() { timer = setInterval(function () { show((i + 1) % slides.length); }, 5000); }
    dots.forEach(function (d, k) { d.addEventListener("click", function () { clearInterval(timer); show(k); auto(); }); });
    auto();
  }
})();
