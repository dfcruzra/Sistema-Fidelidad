const paths = {
  scissors:
    "M24 37 52 9Q54 14 32 32L12 52M40 37 12 9Q10 14 32 32L52 52M26 46a9 9 0 1 1-18 0 9 9 0 1 1 18 0M56 46a9 9 0 1 1-18 0 9 9 0 1 1 18 0M53 52q1 7 7 7",
  razor:
    "M11 49 42 6 55 14 28 43 18 43M10 49q-4 6 4 7l43-8-2-7zM26 38l21-26M16 50h1",
  brush:
    "M21 31 13 13Q32-1 51 13L43 31ZM21 31v6h22v-6M22 37q6 10-2 16v4h24v-4q-8-6-2-16M26 29l-4-13m9 11V10m6 19 4-14",
  spray:
    "M27 22h14v9q10 4 10 13v12H17V44q0-9 10-13zM30 22V12h8v10M26 12V7h17v5ZM19 9h-4M20 5 15 2M20 13l-5 3M23 44h21",
  chair:
    "M14 10h25v7H14zM18 17v6m16-6v6M10 23h31v17H14zM14 40h36v6H14zM44 31h10v9M21 31h22M31 46v10m-13 1h26m6-11 5 7h6",
  stamp:
    "M9 32a23 23 0 1 1 46 0 23 23 0 1 1-46 0M14 32a18 18 0 1 1 36 0 18 18 0 1 1-36 0M23 32l6 6 13-14",
  arrow: "M13 51 50 14M14 14h36v36",
  user: "M20 19a12 12 0 1 1 24 0 12 12 0 1 1-24 0M9 55c0-23 46-23 46 0",
  calendar: "M9 15h46v40H9zM8 26h48M20 9v11M44 9v11M19 36h7m7 0h7M19 45h7",
};
export const icon = (k) =>
  `<svg viewBox="0 0 64 64" class="ico" aria-hidden="true"><path d="${paths[k] || paths.stamp}"/></svg>`;
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function logo(c, mini = false) {
  return `<img class="logo" src="${esc(mini ? c.symbol || "/isotipo.svg" : c.logo || "/escudo.svg")}" alt="">`;
}
export const style = (c, el = document.documentElement) => {
  el.dataset.theme = c.theme;
  el.dataset.font = c.font;
  for (const k of ["card", "edge", "ink", "columns", "radius", "brightness"])
    el.style.setProperty(
      "--" + k,
      c[k] + (k === "radius" ? "px" : k === "brightness" ? "%" : ""),
    );
};
export function card(c, u = {}, impact = false) {
  const balance = u.balance || 0,
    n = c.goal,
    cols =
      n <= 10
        ? Math.min(5, n)
        : n <= 12
          ? 6
          : n <= 18
            ? 6
            : n <= 21
              ? 7
              : n <= 24
                ? 8
                : 8;
  const size = Math.min(10.9, 25 / Math.ceil(n / cols), 68 / cols);
  return `<div class="member ${c.texture} ${impact ? "impact" : ""}" style="--cols:${cols};--size:${size}cqw">
 <button type="button" class="flip" aria-pressed="${impact}" aria-label="${esc(c.name)} · ${balance} de ${n} sellos · ${esc(c.reward)}. Voltear tarjeta">
 <span class="turn">
 <span class="face obverse">${logo(c, c.variant === "mark")}<strong style="font-size:${Math.min(7.5, 123 / c.name.length)}cqw">${esc(c.name)}</strong><span>◆　 Club de fidelidad 　◆</span></span>
 <span class="face reverse"><b>Tarjeta de fidelidad</b>
 <span class="coins">${Array.from({ length: n }, (_, i) => `<i class="${i < balance ? "done" : ""}">${i < balance ? icon("stamp") : i === n - 1 ? "★" : i + 1}</i>`).join("")}</span>
 <span class="prize" style="font-size:${Math.min(3.25, 91 / c.reward.length)}cqw">${esc(c.reward)}</span></span>
 </span></button>
 <span class="flipNote"><span>⟳　${impact ? "Ver portada" : "Ver sellos"}</span> ${balance} / ${n} sellos</span></div>`;
}
// Centre x, y and size in percent of the bench, then resting angle.
const kit = [
  [0, [40, 48, 39, -4], [50, 24, 57, -4]],
  [1, [24, 40, 32, 5], [80, 23, 48, 6]],
  [2, [57, 34, 25, 3], [18, 23, 39, -6]],
  [6, [9, 49, 29, -7], [19, 57, 48, -5]],
  [4, [74, 34, 23, -5], [50, 54, 38, 5]],
  [3, [92, 49, 27, 8], [81, 60, 47, -6]],
  [5, [60, 69, 22, 88], [43, 94, 59, 92]],
  [7, [79, 80, 18, 4], [56, 77, 28, 4]],
  [8, [24, 83, 14, -7], [21, 81, 18, 6]],
];
export function craft() {
  const layout = (prefix, [x, y, size, angle]) =>
    `--${prefix}x:${x}%;--${prefix}y:${y}%;--${prefix}s:${size}%;--${prefix}a:${angle}deg`;
  return `<div class="flatlay" role="img" aria-label="Máquina, perfiladora, afeitadora, atomizador, brocha, tijeras, peine, navaja y guía sobre la mesa de trabajo">${kit
    .map(
      ([id, wide, tall]) =>
        `<div style="${layout("w", wide)};${layout("t", tall)}"><img src="/tool-${id}.webp" width="512" height="512" alt="" draggable="false"></div>`,
    )
    .join("")}</div>`;
}
