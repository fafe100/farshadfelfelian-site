// Clot-Less page: the payload pulled apart by scrolling, played from frames rendered ahead of time in Blender (Cycles).
// Nothing is drawn live, so nothing can flicker: the scroll position picks a frame, and neighbouring frames are blended
// for smooth motion. Labels are real text, placed from positions saved with each frame. Frames: payload/frames/{d,p}/.
(() => {
  const sec = document.getElementById("explode"); if (!sec) return;
  const stage = sec.querySelector(".stage"), cv = stage.querySelector("canvas"), ctx = cv.getContext("2d");
  const beats = [...sec.querySelectorAll(".beat")], rail = [...sec.querySelectorAll(".rail li")], LAST = beats.length - 1;
  const layer = stage.querySelector(".callouts"), svg = layer.querySelector("svg");
  let set = null, imgs = [], data = null, started = false, want = 0, drawn = -1;

  const progress = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  const which = () => innerWidth <= 900 ? "p" : "d";
  // How much of the cropped width comes off the left. Desktop frames: as little as possible, so the model stays clear of the
  // text, but enough that its right edge (86% across the frame) stays on screen when the window is squarer than 16:9.
  const align = r => set !== "d" || r <= 1.0001 ? .5 : Math.min(1, Math.max(0, (.86 * r - .97) / (r - 1)));

  function load(s) {                                   // the right set for this screen shape, nearest frames first
    set = s; imgs = []; data = null; drawn = -1;
    fetch(`payload/frames/${s}/labels.json`).then(r => r.json()).then(d => { data = d; imgs = new Array(d.N + 1); queue(); draw(); });
  }
  function queue() {
    const N = data.N, cur = Math.round(progress() * N), save = navigator.connection && navigator.connection.saveData;
    const order = [];
    for (const step of [24, 8, 4, 2, 1]) for (let i = 0; i <= N; i += step) order.push(i);
    order.sort((a, b) => (a % 24 ? 1 : 0) - (b % 24 ? 1 : 0) || Math.abs(a - cur) - Math.abs(b - cur));
    const list = [...new Set(order)].filter(i => !save || i % 4 === 0);
    let inflight = 0, k = 0, mySet = set;
    const next = () => {
      while (inflight < 6 && k < list.length) {
        const i = list[k++]; if (imgs[i]) continue;
        const im = new Image(); im.decoding = "async"; inflight++;
        im.onload = () => { inflight--; if (mySet !== set) return; imgs[i] = im; if (Math.abs(i - want) < 3 || drawn < 0) draw(); next(); };
        im.onerror = () => { inflight--; next(); };
        im.src = `payload/frames/${mySet}/f${String(i).padStart(3, "0")}.webp`;
      }
    };
    next();
  }
  const nearest = (i, dir) => { for (let d = 0; d <= data.N; d++) { const a = imgs[i - d * dir], b = imgs[i + d * dir]; if (a) return [a, i - d * dir]; if (b) return [b, i + d * dir]; } return [null, -1]; };

  function size() {
    const pr = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight;
    cv.width = Math.round(w * pr); cv.height = Math.round(h * pr); cv.style.width = w + "px"; cv.style.height = h + "px"; drawn = -1;
  }
  function draw() {
    if (!data) return;
    const f = progress() * data.N, i0 = Math.floor(f), t = f - i0; want = Math.round(f);
    const [a, ia] = nearest(i0, -1), [b, ib] = nearest(Math.min(data.N, i0 + 1), 1);
    if (!a) return;
    const W = cv.width, H = cv.height, s = Math.max(W / a.naturalWidth, H / a.naturalHeight), dw = a.naturalWidth * s, dh = a.naturalHeight * s, ox = (W - dw) * align(dw / W), oy = (H - dh) / 2;   // desktop: crop from the right only, so the model stays clear of the text on the left
    ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.drawImage(a, ox, oy, dw, dh);
    if (b && ib !== ia && ia === i0 && ib === i0 + 1 && t > .001) { ctx.globalAlpha = t; ctx.drawImage(b, ox, oy, dw, dh); ctx.globalAlpha = 1; }   // blend the two frames either side
    drawn = f; sec.classList.add("ready");
    labels(f);
  }
  const tags = new Map();
  function labels(f) {                                 // positions saved in the recording viewport, mapped through the same cover crop
    const N = data.N, i0 = Math.min(N, Math.floor(f)), i1 = Math.min(N, i0 + 1), t = f - i0, A = data.frames[i0], B = data.frames[i1];
    const w = stage.clientWidth, h = stage.clientHeight, s = Math.max(w / data.W, h / data.H), ox = (w - data.W * s) * align(data.W * s / w), oy = (h - data.H * s) / 2;
    const seen = new Set(), get = (L, txt) => L.find(l => l[0] === txt);
    for (const l of A.concat(B)) {
      const txt = l[0]; if (seen.has(txt)) continue; seen.add(txt);
      const a = get(A, txt), b = get(B, txt), m = (k) => a && b ? a[k] + (b[k] - a[k]) * t : (a || b)[k];
      const o = (a ? a[1] : 0) * (1 - t) + (b ? b[1] : 0) * t;
      let el = tags.get(txt);
      if (!el) {
        const tag = document.createElement("div"); tag.className = "co"; tag.textContent = txt; layer.append(tag);
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line"), dot = document.createElementNS("http://www.w3.org/2000/svg", "circle"); dot.setAttribute("r", "3.5"); svg.append(line, dot);
        el = { tag, line, dot }; tags.set(txt, el);
      }
      const x1 = ox + m(2) * s, y1 = oy + m(3) * s, y2 = oy + m(5) * s, tw = el.tag.offsetWidth;
      let x2 = ox + m(4) * s, left = (a || b)[6];
      if (!left && x2 + tw > w - 8) { left = true; x2 = Math.min(x1 - 24, w - 8); }      // would run off the right edge: put it on the other side
      if (left && x2 - tw < 8) { left = false; x2 = Math.max(x1 + 24, 8); }
      el.tag.style.opacity = o; el.tag.style.transform = `translate(${x2}px, ${y2}px) translate(${left ? "-100%" : "0"}, -50%)`;
      el.line.setAttribute("x1", x1); el.line.setAttribute("y1", y1); el.line.setAttribute("x2", x2); el.line.setAttribute("y2", y2);
      el.dot.setAttribute("cx", x1); el.dot.setAttribute("cy", y1); el.line.style.opacity = el.dot.style.opacity = o;
    }
    for (const [txt, el] of tags) if (!seen.has(txt)) { el.tag.style.opacity = 0; el.line.style.opacity = el.dot.style.opacity = 0; }
  }
  function update() {
    const p = progress(), u = p * LAST;
    beats.forEach((b, k) => b.style.setProperty("--on", Math.max(0, 1 - Math.abs(u - k) * 1.5).toFixed(3)));
    rail.forEach((li, k) => li.classList.toggle("on", u > k + 1.5 && u < k + 2.5));
    if (started) requestAnimationFrame(draw);
  }
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", () => { if (started) { size(); if (which() !== set) load(which()); } update(); });
  new IntersectionObserver(([e], io) => {               // start loading when the section comes within two screens
    if (!e.isIntersecting) return; io.disconnect(); started = true; size(); load(which()); update();
  }, { rootMargin: "200% 0px" }).observe(sec);
  update();
})();
