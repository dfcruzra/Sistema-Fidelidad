const paths = {
  Caja: "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M3 12h18",
  QR: "M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 14v3m-6 4h3m3 0h.1",
  Historial: "M3 4v5h5M3 9a9 9 0 1 1 1 9M12 7v5l3 2",
  Editor:
    "M4 7h7m4 0h5M4 17h3m4 0h9M11 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  Salir: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  girar: "M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6m6 4a8 8 0 0 1-14 3l-2-3m0 6v-6h6",
  cam: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  flecha: "M4 12h16m-6-6 6 6-6 6",
  tarjeta: "M2 5h20v14H2zM2 9h20M6 15h3",
};
function icon(k) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
function brandMark() {
  const letters = b.negocio
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
  return b.hasLogo
    ? `<img class="mark" alt="" src="${esc(b.localLogo || "/art/" + s + "/logo")}">`
    : `<span class="mark monogram" aria-hidden="true"><span>${esc(letters)}</span></span>`;
}
function header(sub) {
  return `<header>${brandMark()}<div><small>${esc(sub)}</small><b>${esc(b.negocio)}</b></div></header>`;
}
function card(c, back = false) {
  const n = c?.sellos || 0,
    m = b.meta,
    columns = m <= 10 ? Math.min(5, m) : Math.ceil(m / (m <= 18 ? 3 : 4));
  const rows = Math.ceil(m / columns);
  const coins = Array.from(
    { length: m },
    (_, i) =>
      `<i class="${i < n ? "earned" : ""}">${i < n ? "★" : i == m - 1 ? "♛" : i + 1}</i>`,
  ).join("");
  const logo = brandMark();
  const photo = b.hasStrip
    ? `<img alt="" class="texture" src="${esc(b.localStrip || "/art/" + s + "/strip")}">`
    : "";
  const name = esc(b.negocio),
    reward = esc(c?.premio || b.reward);
  const label = esc(c?.nombre || "Club de fidelidad");
  return `<div class="pass${back ? " flipped" : ""}" style="--bg:${b.fondo};--fg:${b.texto};--ac:${b.acento}">
 <div class="perspective"><div class="tilt"><button class="plastic" type="button" aria-label="Voltear tarjeta de ${name}" aria-pressed="${back}">
 <span class="face front" aria-hidden="${back}">${photo}<span class="identity">${logo}
 <strong style="font-size:${Math.min(7.6, 103 / Math.max(1, b.negocio.length))}cqw">${name}</strong>
 <span class="strap">${label}</span></span><span class="gleam"></span></span>
 <span class="face back" aria-hidden="${!back}">${photo}
 <span class="reverseTitle">Tarjeta de fidelidad</span>
 <span class="coins" style="--size:${Math.min(10, 29 / rows, 68 / columns)}cqw;grid-template-columns:repeat(${columns},1fr)">${coins}</span>
 <span class="prize">${n >= m ? "¡Premio disponible! · " : ""}${reward}</span>
 <span class="gleam"></span></span>
 </button></div></div>
 <div class="flipline"><button type="button" class="turn">${icon("girar")} <span>${back ? "Ver frente" : "Ver sellos"}</span></button><span>${n} / ${m} sellos</span></div>
 </div>`;
}
function flip(pass) {
  const showBack = pass.classList.toggle("flipped");
  pass.querySelector(".plastic").setAttribute("aria-pressed", showBack);
  pass.querySelector(".front").setAttribute("aria-hidden", showBack);
  pass.querySelector(".back").setAttribute("aria-hidden", !showBack);
  pass.querySelector(".turn span").textContent = showBack
    ? "Ver frente"
    : "Ver sellos";
}
document.addEventListener("click", (e) => {
  const trigger = e.target.closest(".plastic,.turn");
  if (trigger) flip(trigger.closest(".pass"));
});
// Native button click also handles tap, Enter and Space.
document.addEventListener("pointermove", (e) => {
  if (
    e.pointerType !== "mouse" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const zone = e.target.closest(".perspective");
  if (!zone) return;
  const box = zone.getBoundingClientRect();
  let x = (e.clientX - box.left) / box.width,
    y = (e.clientY - box.top) / box.height;
  zone.style.setProperty("--ry", (x - 0.5) * 14 + "deg");
  zone.style.setProperty("--rx", (0.5 - y) * 14 + "deg");
  zone.style.setProperty("--shine", x * 100 + "%");
});
document.addEventListener("pointerout", (e) => {
  const zone = e.target.closest(".perspective");
  if (zone && !zone.contains(e.relatedTarget)) zone.removeAttribute("style");
});
