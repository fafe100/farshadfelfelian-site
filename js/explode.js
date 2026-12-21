// Clot-Less page: the payload pulled apart by scrolling, played from frames rendered ahead of time in Blender (Cycles).
// Built for a steady 60 fps:
//  - frames arrive as compressed bytes and are decoded off the main thread (createImageBitmap), ahead of the scroll,
//    in the direction it is moving; only a small window stays decoded, so memory stays bounded;
//  - the canvas is drawn every display frame from a position that eases toward the scroll position, blending the two
//    frames either side, so motion is continuous even between frames and when the page jumps;
//  - the canvas is never larger than the frames themselves, so drawing does no extra upscaling work.
// Frames: payload/frames/{d,p}/fNNN.webp; labels.json holds each frame's scroll position (u) and label positions.
(() => {
  const sec = document.getElementById("explode"); if (!sec) return;
  const stage = sec.querySelector(".stage"), cv = stage.querySelector("canvas"), ctx = cv.getContext("2d", { alpha: true });
  const beats = [...sec.querySelectorAll(".beat")], rail = [...sec.querySelectorAll(".rail li")], LAST = beats.length - 1;
  const layer = stage.querySelector(".callouts"), svg = layer.querySelector("svg");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let set = null, data = null, U = null, blobs = [], bm = new Map(), decoding = new Set(), started = false, near = false;
  let F = -1, target = 0, dir = 1, vel = 0, raf = 0, last = 0, dirty = true, fw = 0, fh = 0;
  const stats = /[?&]fps=1/.test(location.search) ? (window.__explode = { paints: 0, fallback: 0, blended: 0, maxLag: 0, lagSum: 0 }) : null;   // test only

  const progress = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  const which = () => innerWidth <= 900 ? "p" : "d";
  const align = r => set !== "d" || r <= 1.0001 ? .5 : Math.min(1, Math.max(0, (.86 * r - .97) / (r - 1)));   // desktop: keep the model clear of the text and on screen
  const KEEP = () => set === "d" ? 32 : 40;              // frames kept decoded at once
  const V = "240";                                       // frame set version (names were reused when the set grew, so caches must not mix sets)
  const STRIDE = 5;                                      // far ahead only every 5th frame is decoded; every frame close to the current position
  // Decoding runs in two background workers, so it can never hold up drawing (Safari decodes on the main thread otherwise).
  const pending = new Map(); let wid = 0, workers = [];
  try {
    const src = "onmessage=async e=>{const{id,blob,w,h}=e.data;try{const b=await createImageBitmap(blob,w?{resizeWidth:w,resizeHeight:h,resizeQuality:'high'}:{});postMessage({id,b},[b]);}catch(x){postMessage({id,b:null});}}";
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    workers = [new Worker(url), new Worker(url)];
    for (const w of workers) w.onmessage = e => { const cb = pending.get(e.data.id); pending.delete(e.data.id); if (cb) cb(e.data.b); };
  } catch (e) { workers = []; }
  const decode = (blob, w, h) => workers.length
    ? new Promise(res => { const id = ++wid; pending.set(id, res); workers[id % workers.length].postMessage({ id, blob, w, h }); })
    : createImageBitmap(blob, w ? { resizeWidth: w, resizeHeight: h, resizeQuality: "high" } : {}).catch(() => null);

  function frameAt(p) {                                  // scroll fraction -> fractional frame index (frames may be spaced unevenly)
    if (!U) return p * data.N;
    let lo = 0, hi = U.length - 1;
    if (p <= U[0]) return 0; if (p >= U[hi]) return hi;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (U[m] <= p) lo = m; else hi = m; }
    return lo + (p - U[lo]) / (U[hi] - U[lo]);
  }
  function load(s) {
    set = s; data = null; U = null; blobs = []; for (const b of bm.values()) b.close && b.close(); bm.clear(); decoding.clear(); F = -1;
    fetch(`payload/frames/${s}/labels.json?v=${V}`).then(r => r.json()).then(d => { if (set !== s) return; data = d; U = d.u || null; blobs = new Array(d.N + 1); size(); fetchAll(s); kick(); });
  }
  function fetchAll(s) {                                 // compressed frames: coarse ones first, then the rest nearest the scroll first
    const N = data.N, cur = Math.round(frameAt(progress())), save = navigator.connection && navigator.connection.saveData;
    const tier = i => i % 60 === 0 ? 1 : i % 20 === 0 ? 2 : i % 5 === 0 ? 4 : 10;   // coarse frames count as nearer, so the whole range is usable early
    const order = [...Array(N + 1).keys()].filter(i => !save || i % 5 === 0);
    order.sort((a, b) => Math.abs(a - cur) * tier(a) - Math.abs(b - cur) * tier(b));
    let k = 0, inflight = 0;
    const next = () => {
      while (inflight < 8 && k < order.length) {
        const i = order[k++]; inflight++;
        fetch(`payload/frames/${s}/f${String(i).padStart(3, "0")}.webp?v=${V}`).then(r => r.ok ? r.blob() : null).then(b => { if (set === s && b) { blobs[i] = b; decodeAround(); } })
          .catch(() => {}).finally(() => { inflight--; if (stats) stats.have = (stats.have || 0) + 1; next(); });
      }
    };
    next();
  }
  function decodeAround() {                              // keep the frames around the current position decoded, ahead in the scroll direction
    if (!data) return;
    const c = Math.max(0, F < 0 ? frameAt(progress()) : F), f0 = Math.floor(c), keep = KEEP(), cand = [];
    const fineR = vel < 30 ? 9 : vel < 90 ? 4 : 0;       // frames per second: when moving fast the in-between frames would be passed before they are ready
    for (let i = Math.max(0, f0 - 120); i <= Math.min(data.N, f0 + 240); i++) {   // rank: ahead before behind, every 5th frame far out, every frame near
      const ahead = (i - c) * dir, fine = i % (vel > 250 ? 2 * STRIDE : STRIDE) !== 0;   // a very fast fling: every 10th
      if (fine && Math.abs(i - c) > fineR) continue;
      cand.push([i, (ahead >= -1 ? Math.abs(ahead) : 2 * -ahead) * (fine ? 4 : 1)]);
    }
    const want = cand.sort((a, b) => a[1] - b[1]).slice(0, keep).map(x => x[0]);
    for (const i of bm.keys()) if (!want.includes(i)) { const b = bm.get(i); bm.delete(i); b.close && b.close(); }
    const s = set, tw = Math.min(cv.width, fw), th = Math.round(tw * fh / fw);
    for (const i of want) {
      if (decoding.size >= 6) break;
      if (bm.has(i) || decoding.has(i) || !blobs[i]) continue;
      decoding.add(i);
      decode(blobs[i], tw && tw < fw ? tw : 0, th).then(b => { decoding.delete(i); if (!b) return; if (set !== s) return b.close && b.close(); bm.set(i, b); dirty = true; decodeAround(); kick(); });
    }
  }
  function size() {                                      // canvas pixels: the stage at screen resolution, but never more than the frame itself
    if (!data) return;
    fw = set === "d" ? 1920 : 900; fh = set === "d" ? 1080 : 1600;
    const w = stage.clientWidth, h = stage.clientHeight, sc = Math.max(w / fw, h / fh), pr = Math.min(devicePixelRatio || 1, 2, 1 / sc);
    cv.width = Math.round(w * pr); cv.height = Math.round(h * pr); cv.style.width = w + "px"; cv.style.height = h + "px";
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; dirty = true;
  }
  const nearest = (i) => { for (let d = 0; d <= 240; d++) { if (bm.has(i - d)) return i - d; if (bm.has(i + d)) return i + d; } return -1; };
  function paint() {                                     // blend the closest decoded frames either side (adjacent when scrolling slowly, 5 apart when fast)
    const W = cv.width, H = cv.height, i0 = Math.floor(F);
    let lo = -1, hi = -1;
    for (let i = i0; i >= Math.max(0, i0 - 24); i--) if (bm.has(i)) { lo = i; break; }
    if (lo === i0 && F - i0 < .001) hi = lo; else for (let i = i0 + 1; i <= Math.min(data.N, lo + 25); i++) if (bm.has(i)) { hi = i; break; }
    let a, b = null, ta = 0;
    if (lo >= 0 && hi >= 0) { a = bm.get(lo); if (hi > lo) { b = bm.get(hi); ta = (F - lo) / (hi - lo); } if (stats && hi - lo > 1) stats.wide = (stats.wide || 0) + 1; }
    else { const n = nearest(Math.round(F)); if (n < 0) return false; a = bm.get(n); if (stats) stats.fallback++; }
    if (stats) { stats.paints++; if (b && ta > .002) stats.blended++; const lag = Math.abs(target - F); stats.lagSum += lag; stats.maxLag = Math.max(stats.maxLag, lag); }
    const iw = fw, ih = fh, s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s, ox = (W - dw) * align(dw / W), oy = (H - dh) / 2;
    ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.drawImage(a, ox, oy, dw, dh);
    if (b && ta > .002) { ctx.globalAlpha = ta; ctx.drawImage(b, ox, oy, dw, dh); ctx.globalAlpha = 1; }
    sec.classList.add("ready"); labels(F); return true;
  }
  function frame(now) {                                  // every display frame while on screen and moving
    raf = 0; const dt = last ? Math.min(64, now - last) : 16; last = now;
    if (!data) return;
    target = frameAt(progress());
    if (F < 0) F = target;
    const gap = target - F;
    const F0 = F;
    if (Math.abs(gap) > .0005) { dir = gap > 0 ? 1 : -1; F = calm ? target : F + gap * (1 - Math.exp(-dt / 70)); if (Math.abs(target - F) < .002) F = target; dirty = true; }
    vel += (Math.abs(F - F0) * 1000 / dt - vel) * Math.min(1, dt / 120);
    if (dirty) { if (paint()) dirty = false; decodeAround(); }
    if (near && (Math.abs(target - F) > .0005 || dirty)) raf = requestAnimationFrame(frame); else last = 0;
  }
  function kick() { if (!raf && near) raf = requestAnimationFrame(frame); }

  const tags = new Map();
  function labels(f) {                                   // positions saved in the recording viewport, mapped through the same crop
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
        el = { tag, line, dot, tw: 0 }; tags.set(txt, el);
      }
      if (!el.tw) el.tw = el.tag.offsetWidth;
      const x1 = ox + m(2) * s, y1 = oy + m(3) * s, y2 = oy + m(5) * s, tw = el.tw;
      let x2 = ox + m(4) * s, left = (a || b)[6];
      if (!left && x2 + tw > w - 8) { left = true; x2 = Math.min(x1 - 24, w - 8); }
      if (left && x2 - tw < 8) { left = false; x2 = Math.max(x1 + 24, 8); }
      el.tag.style.opacity = o; el.tag.style.transform = `translate3d(${x2}px, ${y2}px, 0) translate(${left ? "-100%" : "0"}, -50%)`;
      el.line.setAttribute("x1", x1); el.line.setAttribute("y1", y1); el.line.setAttribute("x2", x2); el.line.setAttribute("y2", y2);
      el.dot.setAttribute("cx", x1); el.dot.setAttribute("cy", y1); el.line.style.opacity = el.dot.style.opacity = o;
    }
    for (const [txt, el] of tags) if (!seen.has(txt)) { el.tag.style.opacity = 0; el.line.style.opacity = el.dot.style.opacity = 0; }
  }
  function update() {
    const p = progress(), u = p * LAST;
    beats.forEach((b, k) => b.style.setProperty("--on", Math.max(0, 1 - Math.abs(u - k) * 1.5).toFixed(3)));
    rail.forEach((li, k) => li.classList.toggle("on", u > k + 1.5 && u < k + 2.5));
    kick();
  }
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", () => { if (started) { if (which() !== set) load(which()); else size(); } update(); });
  new IntersectionObserver(([e], io) => {               // start loading when the section comes within two screens
    if (!e.isIntersecting) return; io.disconnect(); started = true; load(which()); update();
  }, { rootMargin: "200% 0px" }).observe(sec);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) kick(); }, { rootMargin: "100px 0px" }).observe(sec);
  update();
})();
