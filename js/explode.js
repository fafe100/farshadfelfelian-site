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
  stage.style.setProperty("--vis", Math.min(1, Math.max(0, 1 - r.top / (vh * .5)), Math.max(0, (r.bottom - vh * .55) / (vh * .4))).toFixed(3));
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
      if (w.payload && w.payload.scrub) { P = w.payload; P.jump(progress()); P.setActive(near); sec.classList.add("ready"); update(); }
      else if (n < 200) setTimeout(() => wait(n + 1), 100);
    })();
  });
  new IntersectionObserver(([e], io) => {           // start loading the model when the section comes within 1.5 screens
    if (!e.isIntersecting) return; io.disconnect();
    const pass = new URLSearchParams(location.search).get("still") === "1" ? "&still=1" : "";
    frame.src = frame.dataset.src + pass;
  }, { rootMargin: "150% 0px" }).observe(sec);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (P) P.setActive(near); }, { rootMargin: "300px 0px" }).observe(sec);
}
update();
})();
