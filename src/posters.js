import { esc as e } from "./art.js";

// Bespoke clipping paths for the two original square portraits.
// Keep image data out of the source tree. New uploads use the full poster.
const contours = {
  "b1-23931":
    "0 74%,14% 69%,33% 62%,35.6% 60%,32% 50%,30.5% 49%,27.5% 40%,28.5% 35%,30% 35%,28% 26%,28.5% 19%,30% 14%,33% 10%,39% 5%,46% 2.5%,53% 2.5%,59% 4.5%,64% 7%,68.5% 12%,71% 19%,71% 26%,70% 34%,72.5% 33.5%,74% 38%,73% 42%,71% 48%,68% 49%,66% 57%,70% 61%,74% 63%,100% 74%,100% 100%,0 100%",
  "b2-17147":
    "30% 100%,32% 85%,30% 68%,31% 61%,34% 56%,43.5% 44%,44% 40%,40% 39%,37% 35%,35% 30%,34% 22%,35% 17%,33.5% 14%,36% 9%,39% 6%,44% 4%,53% 6%,57% 9%,59% 16%,59% 22%,60% 24%,59% 28%,56% 31%,56.5% 33%,61% 39%,71% 50%,75% 59%,75% 65%,72% 83%,73.5% 84%,71% 91%,68% 94%,68% 100%",
};
export function poster(b, i = 0) {
  const key = b.id + "-" + b.photo.length;
  const path = contours[key],
    words = b.name.trim().split(/\s+/);
  const first = words.shift(),
    last = words.join(" ");
  const line = (word, y, w) =>
    `<text x="50" y="${y}" textLength="${Math.min(w, word.length * 16)}" lengthAdjust="spacingAndGlyphs">${e(word)}</text>`;
  const idx = String(i + 1).padStart(2, "0");
  return `<span class="frame tone${i % 3}">
 <span class="aura"></span>
 <span class="edition">Nº ${idx}　 /　 BARBERÍA</span>
 <svg class="bill" aria-hidden="true" viewBox="0 0 100 57">${line(first, 24, 90)}${last ? line(last, 48, 90) : ""}</svg>
 <span class="subject ${path ? (b.id === "b1" ? "closeup" : "sideview") : b.photo ? "custom" : "standin"}"><img draggable="false" alt="" src="${e(b.photo || "/barber-sample.webp")}" ${path ? `style="clip-path:polygon(${path})"` : ""}></span>
 <span class="glaze"></span>
 <span class="caption">${b.photo ? "" : "<small>Retrato ilustrativo</small>"}<strong>${e(b.name)}</strong><span class="choose">Elegir barbero <span>↗</span></span></span></span>`;
}
export function team(c, service = "") {
  const active = c.barbers.filter((b) => b.active);
  return active.length
    ? `<div class="lineup">${active.map((b, i) => `<button class="poster" data-book="${e(service)}" data-person="${e(b.id)}" aria-label="Reservar con ${e(b.name)}">${poster(b, i)}</button>`).join("")}</div>`
    : "<p>No hay barberos disponibles.</p>";
}

export function tilt() {
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  document.addEventListener("pointermove", (ev) => {
    const card = ev.target.closest(".poster");
    if (!card || reduced.matches) return;
    const box = card.getBoundingClientRect(),
      x = (ev.clientX - box.left) / box.width - 0.5,
      y = (ev.clientY - box.top) / box.height - 0.5;
    card.style.setProperty("--fx", x);
    card.style.setProperty("--fy", y);
    card.onpointerleave = () => {
      card.style.removeProperty("--fx");
      card.style.removeProperty("--fy");
    };
  });
}
