// Clot-Less page: drives the 3D payload (payload/model.html) from the scroll position. From the pull-apart kit's template.
(() => {
// The scroll position of the section, 0 at its top to 1 at its end, is passed to the model on every scroll. The model eases
// toward it on its own, so a flick of the trackpad still moves smoothly. The model only draws while the section is on screen.
const sec = document.getElementById("explode"), stage = sec.querySelector(".stage"), frame = sec.querySelector("iframe");
const beats = [...sec.querySelectorAll(".beat")], rail = [...sec.querySelectorAll(".rail li")], LAST = beats.length - 1;
let P = null, near = false, still = null;
const progress = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
const phone = innerWidth <= 900, pick = name => (phone && sec.dataset[name + "Phone"]) || sec.dataset[name] || "";
const picture = (src, cls) => { const img = document.createElement("img"); img.className = "still " + cls; img.alt = ""; img.decoding = "async"; img.src = src; img.onerror = () => img.remove(); stage.prepend(img); return img; };
function update() {
  const p = progress(), u = p * LAST;
  const r = sec.getBoundingClientRect(), vh = innerHeight;   // the model fades in as the section arrives and is gone before the next section shows
  stage.style.setProperty("--vis", Math.min(1, Math.max(0, (1 - r.top / vh) * 1.6), Math.max(0, (r.bottom - vh * .55) / (vh * .4))).toFixed(3));
  if (P) P.scrub(p);
  if (still) { const k = Math.round(u); if (still.dataset.k !== String(k)) { still.dataset.k = k; still.src = pick("stills").replace("{k}", k); } }
  beats.forEach((b, k) => b.style.setProperty("--on", Math.max(0, 1 - Math.abs(u - k) * 1.5).toFixed(3)));
  rail.forEach((li, k) => li.classList.toggle("on", u > k + 1.5 && u < k + 2.5));
}
addEventListener("scroll", update, { passive: true });
addEventListener("resize", update);
// No WebGL 2, or the visitor asked to save data: one still picture per beat, and the model never loads.
const gl2 = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; } })();
const lite = !gl2 || (navigator.connection && navigator.connection.saveData);
if (lite) {                                          // the model can't run here: stills if there are any, else the poster, else just the text
  frame.remove(); sec.classList.add("ready");
  if (pick("stills")) { still = picture(pick("stills").replace("{k}", 0), "beat"); still.dataset.k = 0; }
  else if (pick("poster")) picture(pick("poster"), "beat");
} else {
  if (pick("poster")) picture(pick("poster"), "poster");
  frame.addEventListener("load", () => {
    const w = frame.contentWindow; if (!frame.getAttribute("src")) return;
    (function wait(n = 0) {
      if (w.payload && w.payload.scrub) {             // draw two frames now, off screen, so the shaders are built before the visitor arrives
        P = w.payload; P.jump(progress()); try { P.step(); P.step(); } catch (e) {}
        P.setActive(near); requestAnimationFrame(() => { sec.classList.add("ready"); update(); });
      }
      else if (n < 200) setTimeout(() => wait(n + 1), 100);
    })();
  });
  // The model loads as soon as the page itself has finished loading (it used to wait until the section was near, and was still
  // loading when the visitor got there). Scrolling close to the section first starts it at once.
  let asked = false;
  const start = () => { if (asked) return; asked = true; frame.src = frame.dataset.src + (new URLSearchParams(location.search).get("still") === "1" ? "&still=1" : ""); };
  const soon = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 300));
  if (document.readyState === "complete") soon(); else addEventListener("load", soon, { once: true });
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); start(); } }, { rootMargin: "250% 0px" }).observe(sec);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (P) P.setActive(near); }, { rootMargin: "300px 0px" }).observe(sec);
}
update();
})();
