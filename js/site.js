document.documentElement.classList.add("js");

// Menu items stagger in
document.querySelectorAll(".menu li").forEach((li, i) => li.style.setProperty("--i", i));

// Phone: the Menu button opens the blurred menu over the photo
const hero = document.querySelector(".hero"), toggle = document.querySelector(".menu-toggle");
if (toggle) toggle.addEventListener("click", () => {
  const open = hero.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
  toggle.textContent = open ? "Close" : "Menu";
});

// Section parts rise in once as they enter
const parts = [...document.querySelectorAll("main h2, main .lead, main .intro p, main .prose, main .tiles a, main .proj, main figure, main .facts div, main .steps div, main .points, .pager a, .contact h2, .contact p, .contact .btns")].filter(el => !el.closest("#explode"));   // the scroll story moves its own text
parts.forEach(el => {
  el.classList.add("reveal");
  el.style.setProperty("--i", Math.min(6, [...el.parentElement.children].indexOf(el)));
});
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { rootMargin: "0px 0px -6% 0px" });
parts.forEach(el => io.observe(el));

// Lightbox: links marked data-lb open the full picture; arrows step through the set
const links = [...document.querySelectorAll("a[data-lb]")];
if (links.length) {
  const box = document.createElement("dialog");
  box.className = "lightbox";
  box.innerHTML = '<img alt=""><p></p><button class="btn lb-close">Close</button><button class="btn lb-prev">Previous</button><button class="btn lb-next">Next</button>';
  document.body.append(box);
  const img = box.querySelector("img"), cap = box.querySelector("p");
  let at = 0;
  const show = i => {
    at = (i + links.length) % links.length;
    const a = links[at], thumb = a.querySelector("img");
    img.src = a.href; img.alt = thumb ? thumb.alt : "";
    cap.textContent = a.dataset.lb || "";
  };
  links.forEach((a, i) => a.addEventListener("click", e => { e.preventDefault(); show(i); box.showModal(); }));
  box.querySelector(".lb-close").onclick = () => box.close();
  box.querySelector(".lb-prev").onclick = () => show(at - 1);
  box.querySelector(".lb-next").onclick = () => show(at + 1);
  box.addEventListener("click", e => { if (e.target === box) box.close(); });
  box.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "ArrowRight") show(at + 1);
  });
}

// Contact form: sends to a Google Form in the background so visitors stay on the page.
// Google doesn't let the page read its reply, so a finished request counts as sent.
document.querySelectorAll("form.form").forEach(f => f.addEventListener("submit", async e => {
  e.preventDefault();
  const status = f.querySelector(".form-status"), button = f.querySelector("button");
  if (f.dataset.ready !== "yes") {
    status.textContent = "The contact form isn't connected yet. Please reach out on LinkedIn for now.";
    return;
  }
  const data = new URLSearchParams(new FormData(f));
  if (data.get("company")) return;           // filled only by spam bots
  data.delete("company");
  button.disabled = true;
  status.textContent = "Sending…";
  try {
    await fetch(f.action, { method: "POST", mode: "no-cors", body: data });
    f.reset();
    status.textContent = "Thank you. Your message is on its way.";
  } catch {
    status.textContent = "That didn't go through. Please try again, or reach out on LinkedIn.";
  }
  button.disabled = false;
}));

// About: grow the text so it ends level with the bottom of the portrait beside it (desktop only)
const fitText = () => document.querySelectorAll(".fit-text").forEach(el => {
  const side = document.querySelector(el.dataset.match);
  el.style.fontSize = "";
  if (!side || innerWidth <= 860) return;
  const target = side.getBoundingClientRect().height;
  let lo = 16, hi = 34;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    el.style.fontSize = mid + "px";
    el.getBoundingClientRect().height > target ? hi = mid : lo = mid;
  }
  el.style.fontSize = lo + "px";
});
addEventListener("load", fitText);
addEventListener("resize", fitText);
document.querySelectorAll(".about-side img").forEach(img => img.complete || img.addEventListener("load", fitText));

// Themed pages: reveal parts as they scroll in
document.querySelectorAll(".ag-head span, .ag-copy > *, .ag-venture, .ag-principles > div, .cl-h1, .cl-h2, .cl-lede, .cl-card, .cl-stats > div, .cl-fig, .cl-goals > div, .cl-person, .cl-logo, .cl-timeline li").forEach((el, i) => {
  el.classList.add("reveal");
  el.style.setProperty("--i", Math.min(6, [...el.parentElement.children].indexOf(el)));
  io.observe(el);
});

// Menu blur tuner: open any page with ?tune to adjust the blur live. Settings are remembered in this browser.
(() => {
  const KEY = "ff-haze", root = document.documentElement.style;
  const controls = [
    ["--haze-rest-blur", "Blur at rest", 0, 40, 1, "px"],
    ["--haze-rest-dark", "Shade at rest", 0, 0.9, 0.01, ""],
    ["--haze-hover-blur", "Blur on hover", 0, 40, 1, "px"],
    ["--haze-hover-dark", "Shade on hover", 0, 0.9, 0.01, ""],
    ["--haze-width", "Reach to the right", 20, 100, 1, "vw"],
    ["--haze-fade", "Sideways fade starts at", 10, 95, 1, "%"],
    ["--haze-height", "Reach down", 20, 100, 1, "%"],
    ["--haze-vfade", "Downward fade starts at", 10, 100, 1, "%"],
  ];
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
  for (const [v] of controls) if (saved[v] != null) root.setProperty(v, saved[v]);
  if (!/[?&]tune/.test(location.search)) return;
  const cur = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const box = document.createElement("div");
  box.className = "tuner";
  box.innerHTML = "<h4>Menu blur</h4>" + controls.map(([v, label, min, max, step, unit]) =>
    `<label>${label}<output data-for="${v}"></output><input type="range" data-v="${v}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${parseFloat(cur(v))}"></label>`).join("") +
    '<label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" class="hold"> Preview hover look</label>' +
    '<div class="row"><button class="copy">Copy settings</button><button class="ghost reset">Reset</button></div><div class="msg"></div>';
  document.body.append(box);
  const show = i => box.querySelector(`output[data-for="${i.dataset.v}"]`).textContent = i.value + i.dataset.u;
  box.querySelectorAll("input[type=range]").forEach(i => {
    show(i);
    i.addEventListener("input", () => {
      root.setProperty(i.dataset.v, i.value + i.dataset.u); show(i);
      saved[i.dataset.v] = i.value + i.dataset.u;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
    });
  });
  const haze = document.querySelector(".hero .haze");
  box.querySelector(".hold").addEventListener("change", e => {
    if (!haze) return;
    haze.style.setProperty("--b", e.target.checked ? "var(--haze-hover-blur)" : "");
    haze.style.setProperty("--d", e.target.checked ? "var(--haze-hover-dark)" : "");
  });
  box.querySelector(".copy").addEventListener("click", async () => {
    const text = controls.map(([v, label]) => `${label}: ${cur(v)}`).join("\n");
    try { await navigator.clipboard.writeText(text); box.querySelector(".msg").textContent = "Copied. Paste it to me in chat."; }
    catch (e) { box.querySelector(".msg").textContent = text.replace(/\n/g, " · "); }
  });
  box.querySelector(".reset").addEventListener("click", () => {
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.reload();
  });
})();

// Reading: click a cover for its card; the header collage drifts with the mouse and its covers open their book
(() => {
  const books = [...document.querySelectorAll(".book")];
  if (!books.length) return;
  const box = document.createElement("dialog");
  box.className = "bookbox";
  box.innerHTML = '<img alt=""><div class="info"><small></small><h3></h3><span class="by"></span><p></p><div class="nav"><button class="btn prev" type="button">‹ Previous</button><button class="btn next" type="button">Next ›</button></div><button class="btn close" type="button">Close</button></div>';
  document.body.append(box);
  let at = 0;
  const show = i => {
    at = (i + books.length) % books.length;
    const b = books[at], img = box.querySelector("img");
    img.src = b.dataset.img; img.alt = "Cover of " + b.dataset.title;
    box.querySelector("small").textContent = b.closest(".shelf").querySelector("h2").textContent;
    box.querySelector("h3").textContent = b.dataset.title;
    box.querySelector(".by").textContent = b.dataset.author;
    box.querySelector("p").textContent = b.dataset.blurb;
  };
  books.forEach((b, i) => b.addEventListener("click", () => { show(i); box.showModal(); }));
  box.querySelector(".close").onclick = () => box.close();
  box.querySelector(".prev").onclick = () => show(at - 1);
  box.querySelector(".next").onclick = () => show(at + 1);
  box.addEventListener("click", e => { if (e.target === box) box.close(); });
  box.addEventListener("keydown", e => { if (e.key === "ArrowLeft") show(at - 1); if (e.key === "ArrowRight") show(at + 1); });

  // Rolling header: turn the drum with the scroll, one frame at a time
  const roll = document.querySelector(".roll-hero");
  if (!roll) return;
  roll.querySelectorAll(".ctile").forEach(t => t.addEventListener("click", () => { show(+t.dataset.book % books.length); box.showModal(); }));
  const stack = roll.querySelector(".drum"), stage = roll.querySelector(".stage"), rowEls = [...stack.querySelectorAll(".roll-row")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let queued = false;
  const update = () => {
    queued = false;
    const r = roll.getBoundingClientRect(), span = r.height - innerHeight, h = stage.clientHeight;
    const p = Math.min(1, Math.max(0, -r.top / span));
    const travel = Math.max(0, stack.offsetHeight - h * .62);
    const shift = -p * travel;
    stack.style.setProperty("--shift", shift.toFixed(1) + "px");
    // tip and fade each row as it crosses the top of the screen
    rowEls.forEach(row => {
      const top = row.offsetTop + shift, bottom = top + row.offsetHeight;
      const k = Math.min(1, Math.max(0, (h * .12 - bottom + row.offsetHeight * .35) / (row.offsetHeight * .8)));
      row.style.setProperty("--tip", (k * 75).toFixed(1) + "deg");
      row.style.setProperty("--fade", (1 - k).toFixed(3));
    });
    roll.classList.toggle("rolled", p > .02);
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update); update();
})();
