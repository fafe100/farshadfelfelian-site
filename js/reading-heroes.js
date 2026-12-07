// Behaviour for the Reading header designs. Clicking any cover opens that book's card (built in site.js).
(() => {
  const hero = document.querySelector(".rh");
  if (!hero) return;
  const n = +hero.dataset.rh;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const open = i => { const b = document.querySelectorAll(".book")[i]; if (b) b.click(); };
  let pick = null;   // a design can take over what a click does; return false to stop the card opening
  hero.addEventListener("click", e => {
    const t = e.target.closest("[data-book]");
    if (!t || t.dataset.moved) return;
    if (pick && pick(t) === false) return;
    open(+t.dataset.book);
  });
  const frame = fn => { let q = false; return (...a) => { if (!q) { q = true; requestAnimationFrame(() => { q = false; fn(...a); }); } }; };

  // 3. On the table: drag covers around
  if (n === 3) {
    let z = 60;
    hero.querySelectorAll(".sc").forEach(t => {
      let sx = null, sy, ox, oy, moved;
      t.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; ox = t.offsetLeft; oy = t.offsetTop; moved = false; t.setPointerCapture(e.pointerId); t.style.zIndex = ++z; });
      t.addEventListener("pointermove", e => {
        if (sx === null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
        if (moved) { t.style.left = ox + dx + "px"; t.style.top = oy + dy + "px"; }
      });
      const end = () => { if (moved) { t.dataset.moved = 1; setTimeout(() => delete t.dataset.moved, 60); } sx = null; };
      t.addEventListener("pointerup", end); t.addEventListener("pointercancel", end);
    });
  }

  // 4. Every title: the cover follows the cursor
  if (n === 4) {
    const float = hero.querySelector(".float");
    hero.querySelectorAll(".tp").forEach(t => {
      t.addEventListener("mouseenter", () => { float.src = t.dataset.img; float.classList.add("on"); });
      t.addEventListener("mouseleave", () => float.classList.remove("on"));
    });
    hero.addEventListener("mousemove", frame(e => {
      const r = hero.getBoundingClientRect();
      const x = Math.min(r.width - 230, e.clientX - r.left + 24), y = Math.min(r.height - 330, Math.max(10, e.clientY - r.top - 150));
      float.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }));
  }

  // 6. Cover flow
  if (n === 6) {
    const items = [...hero.querySelectorAll(".cf-item")], cap = hero.querySelector(".cf-cap");
    let cur = 2, timer;
    const lay = () => {
      const u = hero.clientWidth / 1440;
      items.forEach((el, i) => {
        const d = i - cur, a = Math.abs(d), s = Math.sign(d);
        el.style.transform = d === 0 ? "translate(-50%, -50%) scale(1.12)"
          : `translate(-50%, -50%) translateX(${s * (190 + (a - 1) * 62) * u}px) translateZ(${-240 - a * 24}px) rotateY(${-s * 62}deg)`;
        el.style.zIndex = 100 - a; el.style.opacity = a > 8 ? 0 : 1;
        el.classList.toggle("on", d === 0);
      });
      cap.querySelector("b").textContent = items[cur].dataset.title;
      cap.querySelector("span").textContent = items[cur].dataset.author;
    };
    const go = i => { cur = (i + items.length) % items.length; lay(); };
    pick = t => { if (!t.classList.contains("on")) { go(items.indexOf(t)); return false; } };
    hero.querySelector(".cf-nav.prev").onclick = () => go(cur - 1);
    hero.querySelector(".cf-nav.next").onclick = () => go(cur + 1);
    const play = () => { if (!still) timer = setInterval(() => go(cur + 1), 3200); };
    hero.addEventListener("mouseenter", () => clearInterval(timer));
    hero.addEventListener("mouseleave", play);
    addEventListener("keydown", e => {
      if (document.querySelector("dialog[open]") || scrollY > hero.offsetHeight) return;
      if (e.key === "ArrowLeft") go(cur - 1); if (e.key === "ArrowRight") go(cur + 1);
    });
    addEventListener("resize", lay); lay(); play();
  }

  // 8. One at a time
  if (n === 8) {
    const slides = [...hero.querySelectorAll(".sl")], ticks = [...hero.querySelectorAll(".ticks button")];
    let cur = 0, timer;
    const go = i => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle("on", k === cur));
      ticks.forEach((t, k) => t.classList.toggle("on", k === cur));
    };
    ticks.forEach((t, k) => t.addEventListener("click", () => go(k)));
    const play = () => { if (!still) timer = setInterval(() => go(cur + 1), 4200); };
    hero.addEventListener("mouseenter", () => clearInterval(timer));
    hero.addEventListener("mouseleave", play);
    go(0); play();
  }

  // 9. Timeline: arrows scroll the track
  if (n === 9) {
    const tl = hero.querySelector(".tl");
    hero.querySelector(".tl-nav.prev").onclick = () => tl.scrollBy({ left: -560, behavior: "smooth" });
    hero.querySelector(".tl-nav.next").onclick = () => tl.scrollBy({ left: 560, behavior: "smooth" });
  }

  // 10. Reading lamp: covers near the cursor light up
  if (n === 10 && matchMedia("(hover: hover)").matches) {
    const tiles = [...hero.querySelectorAll(".lm")];
    let cs = [], mx, my;
    const measure = () => {
      const r = hero.getBoundingClientRect();
      cs = tiles.map(t => { const b = t.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; });
      if (mx === undefined) { mx = r.width * .62; my = r.height * .42; }
      paint();
    };
    const paint = () => tiles.forEach((t, i) => {
      const d = Math.hypot(cs[i][0] - mx, cs[i][1] - my);
      t.style.opacity = (.07 + .93 * Math.pow(Math.max(0, 1 - d / 470), 1.4)).toFixed(3);
    });
    hero.addEventListener("mousemove", frame(e => { const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; paint(); }));
    addEventListener("resize", measure); addEventListener("load", measure); measure();
  }
})();
